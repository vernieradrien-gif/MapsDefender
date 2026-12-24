// Captures d'écran automatiques (Playwright, viewport Pixel 7) et mesure de
// fluidité avec 150 robots. Construit le site, le sert localement, joue les
// scènes demandées et enregistre les images dans docs/captures/.
//
//   npm run captures                      # toutes les scènes
//   npx tsx scripts/captures.ts menus     # une scène (après npm run build)
//   npm run captures-store                # images 1080 × 1920 de la fiche Play Store (store/captures/)

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, type BrowserContextOptions, type Page } from 'playwright';
import { preview } from 'vite';
import type { DebugHooks } from '../src/app';
import { loadConfig } from '../src/config';
import { NOMINATIM_URL, OVERPASS_MIRRORS } from '../src/geo/osmClient';
import { placeQuery } from '../src/geo/osmMap';
import { dedupePlaces, placeFromNominatim, placeKey, placeMapId, type NominatimResult } from '../src/geo/places';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Fiche Play Store : format 9:16 (le Pixel 7 est trop haut pour elle) et choix d'écrans. */
const forStore = process.argv.includes('--store');
const outDir = forStore ? join(root, 'store', 'captures') : join(root, 'docs', 'captures');
const device = forStore
  ? { ...devices['Pixel 7'], viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 }
  : { ...devices['Pixel 7'], deviceScaleFactor: 2 };
const STORE_SHOTS: Record<string, string> = {
  '39-robots': '1-robots',
  '9-zoom': '2-quartier',
  '23-construire': '3-dispositifs',
  '14-choix-du-lieu': '4-choix-du-lieu',
  '17-carte-creee': '5-carte-creee',
  '36-bestiaire': '6-bestiaire',
  '37-fiche-robot': '7-fiche-robot',
  '29-carriere-etape-6': '8-carriere',
};
const STORE_SCENES = ['robots', 'bestiaire', 'zoom', 'dispositifs', 'lieu', 'carriere'];
const PORT = 4174;
const base = `http://localhost:${PORT}/`;

interface HookWindow {
  streetDefense: DebugHooks;
}

/** Appelle une commande de test dans la page (mode ?debug). */
async function hook<T>(page: Page, fn: (h: DebugHooks) => T): Promise<T> {
  return page.evaluate(`(${fn.toString()})(window.streetDefense)`) as Promise<T>;
}

async function shot(page: Page, name: string): Promise<void> {
  const file = forStore ? STORE_SHOTS[name] : name;
  if (!file) return;
  await page.screenshot({ path: join(outDir, `${file}.jpg`), type: 'jpeg', quality: forStore ? 92 : 78 });
  console.log(`  ✓ ${file}.jpg`);
}

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`${base}${query}`);
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await page.waitForTimeout(400);
}

async function tap(page: Page, x: number, y: number): Promise<void> {
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(350);
}

/** Joue vite (le joueur automatique construit) jusqu'à la condition, ou la fin de partie. */
async function playUntil(page: Page, until: string, options: { maxSteps?: number; early?: boolean } = {}): Promise<void> {
  const { maxSteps = 400, early = true } = options;
  for (let i = 0; i < maxSteps; i++) {
    const done = (await page.evaluate(`(() => { const h = window.streetDefense; const g = h.game(); return g.isOver || (${until}); })()`)) as boolean;
    if (done) return;
    // early : on appelle les vagues en avance pour aller vite (elles se chevauchent alors).
    await page.evaluate(`(() => { const h = window.streetDefense; h.autoBuild(); ${early ? 'h.callNextWave();' : ''} h.fastForward(2); })()`);
  }
}

const sha1 = (text: string) => createHash('sha1').update(text).digest('hex').slice(0, 16);
const placesCache = join(root, 'scripts', '.cache', 'places');

async function cachedResponse(url: string): Promise<string | null> {
  try {
    return await readFile(join(placesCache, `${sha1(url)}.json`), 'utf8');
  } catch {
    return null;
  }
}

/** Réponse Overpass gardée pour cette requête, quel que soit le serveur qui l'a donnée. */
async function cachedOverpass(data: string): Promise<string | null> {
  for (const mirror of OVERPASS_MIRRORS) {
    const text = await cachedResponse(`${mirror}?data=${encodeURIComponent(data)}`);
    if (text) return text;
  }
  return null;
}

/** Même adresse de recherche que l'appli (OsmClient). */
const searchUrl = (q: string) =>
  `${NOMINATIM_URL}/search?${new URLSearchParams({ q, limit: '5', format: 'jsonv2', addressdetails: '1', 'accept-language': 'fr' })}`;

/** Lieu des captures : la place Bellecour si l'essai des 20 adresses l'a gardée, sinon Villagexpo. */
async function captureQuery(): Promise<string> {
  const config = loadConfig();
  const query = 'Place Bellecour, Lyon';
  const search = await cachedResponse(searchUrl(query));
  if (!search) return 'Villagexpo, Saint-Michel-sur-Orge';
  const target = dedupePlaces((JSON.parse(search) as NominatimResult[]).map((r) => placeFromNominatim(r, query)))[0]!;
  const radius = config.places.defaultRadius;
  const place = {
    id: placeMapId(placeKey(target.center, radius)),
    name: target.name,
    center: target.center,
    radius,
    precise: target.precise,
  };
  return (await cachedOverpass(placeQuery(place, config))) ? query : 'Villagexpo, Saint-Michel-sur-Orge';
}

/**
 * Rejoue Nominatim et Overpass depuis le disque (aucun appel réseau) : réponses de
 * l'essai des 20 adresses, sinon celles de l'import de Villagexpo. Overpass répond
 * en 2,5 s pour laisser voir l'écran de chargement.
 */
async function replayOsm(page: Page): Promise<void> {
  await page.route(/nominatim\.openstreetmap\.org|\/api\/interpreter/, async (route) => {
    const url = route.request().url();
    const overpass = url.includes('/api/interpreter');
    const fallback = join(root, 'scripts', '.cache', overpass ? 'villagexpo.overpass.json' : 'villagexpo.nominatim.json');
    // Overpass : requête dans le corps du POST (formulaire).
    const data = new URLSearchParams(route.request().postData() ?? '').get('data') ?? '';
    let body = overpass ? await cachedOverpass(data) : await cachedResponse(url);
    if (body === null) {
      // L'import de Villagexpo garde un seul résultat Nominatim ; l'appli attend une liste.
      const saved: unknown = JSON.parse(await readFile(fallback, 'utf8'));
      body = JSON.stringify(overpass || Array.isArray(saved) ? saved : [saved]);
    }
    if (overpass) await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body });
  });
}

/** « Commencer ici » : la partie démarre sur la base proposée. */
async function confirmBase(page: Page): Promise<void> {
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Commencer ici' }).click();
}

/** Progression déjà entamée (accueil, améliorations, succès). */
const PLAYER = {
  version: 1,
  settings: { storySeen: true, tutorialDone: true },
  robots: { rouleur: 214, fourmi: 96, trio: 41, drone: 33, blinde: 9, egide: 12, reparateur: 4, pilleur: 6, nerveux: 3, colosse: 1 },
  gems: 64,
  upgrades: { degats: 2, credits: 1 },
  records: { villagexpo: { bestWave: 17, bestScore: 52000, plays: 6, lastPlayed: '2026-10-25' } },
  stats: { kills: 412, bosses: 1, bestWave: 16, perfectWaves: 8, towers: 63, upgrades: 41, maxedTowers: 4, calledWaves: 13 },
  achievements: ['premier-dispositif', 'premiere-vague', 'premiere-amelioration', 'vague-5', 'virus-50', 'vague-10', 'vague-15', 'boss-1', 'sans-degat-5', 'niveau-max-1'],
};

type Report = Record<string, unknown>;
type Scene = (page: Page, report: Report) => Promise<void>;

/** Ouvre le jeu avec cette progression (sans tutoriel). */
async function openAs(page: Page, query: string, progress: unknown = PLAYER): Promise<void> {
  await page.addInitScript((json) => localStorage.setItem('streetdefense:v1:progress', json), JSON.stringify(progress));
  await open(page, query);
}

const VETERAN = { version: 1, settings: { storySeen: true, tutorialDone: true } };

const scenes: Record<string, Scene> = {
  tutoriel: async (page) => {
    await open(page, '');
    await shot(page, '35-histoire');
    await page.getByRole('button', { name: 'Défendre le quartier' }).click();
    await page.waitForTimeout(300);
    await shot(page, '1-accueil');
    await page.getByRole('button', { name: /^Jouer/ }).click();
    await confirmBase(page);
    await page.waitForTimeout(500);
    await shot(page, '19-tutoriel');
  },

  poser: async (page) => {
    // Pose : toucher un toit près de la base, choisir l'Impulseur.
    await openAs(page, '?debug', VETERAN);
    await page.getByRole('button', { name: /^Jouer/ }).click();
    await confirmBase(page);
    await page.waitForTimeout(300);
    const slot = await hook(page, (h) => h.slotNearBase());
    if (!slot) throw new Error('aucun emplacement libre');
    await tap(page, slot.x, slot.y);
    await shot(page, '2-pose');
    await page.getByRole('button', { name: /^Impulseur/ }).click();
    await page.waitForTimeout(500);
    await shot(page, '20-succes-debloque');

    // Amélioration : toucher la tourelle, puis « Améliorer ».
    await tap(page, slot.x, slot.y);
    await page.getByRole('button', { name: /^Améliorer/ }).click();
    await page.waitForTimeout(250);
    await shot(page, '3-amelioration');

    // Revente.
    await page.getByRole('button', { name: /^Vendre/ }).click();
    await page.waitForTimeout(250);
    await shot(page, '4-revente');
  },

  boss: async (page, report) => {
    // On avance jusqu'à la vague 10 et l'arrivée du boss dans le quartier.
    await openAs(page, '?debug', VETERAN);
    await hook(page, (h) => h.start());
    await playUntil(page, "g.enemies.some((e) => e.config.id === 'colosse' && e.distance > 30)");
    await page.waitForTimeout(200);
    report.boss = await hook(page, (h) => ({ wave: h.game().wavesLaunched, baseHp: h.game().baseHp }));
    await shot(page, '5-boss');
  },

  defaite: async (page, report) => {
    await openAs(page, '?debug', VETERAN);
    await hook(page, (h) => h.start());
    await page.evaluate(`(() => { const h = window.streetDefense; for (let i = 0; i < 200 && !h.game().isOver; i++) { h.callNextWave(); h.fastForward(3); } })()`);
    await page.waitForTimeout(1300);
    report.defeat = await hook(page, (h) => ({ phase: h.game().phase, wave: h.game().wavesLaunched }));
    await shot(page, '6-defaite');
  },

  victoire: async (page, report) => {
    // Mode test (5 000 crédits) : le joueur automatique construit et améliore.
    await openAs(page, '?debug', VETERAN);
    await hook(page, (h) => h.start());
    await playUntil(page, 'false', { maxSteps: 2000, early: false });
    await page.waitForTimeout(1300);
    report.victory = await hook(page, (h) => ({ phase: h.game().phase, wave: h.game().wavesLaunched, baseHp: h.game().baseHp }));
    await shot(page, '7-victoire');
  },

  zoom: async (page) => {
    // Deux crans de « + » pendant une vague.
    await openAs(page, '?debug', VETERAN);
    await hook(page, (h) => h.start());
    await hook(page, (h) => h.autoBuild());
    await hook(page, (h) => h.fastForward(16));
    await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
    await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
    await page.waitForTimeout(300);
    await shot(page, '9-zoom');
  },

  menus: async (page) => {
    await openAs(page, '');
    await shot(page, '10-accueil-progression');
    for (const [name, file] of [['Améliorations', '11-ameliorations'], [/^Succès/, '21-succes']] as const) {
      await page.getByRole('button', { name }).click();
      await page.waitForTimeout(300);
      await shot(page, file);
      await page.getByRole('button', { name: 'Retour' }).click();
    }
    await page.getByRole('button', { name: 'Paramètres' }).click();
    await page.getByRole('button', { name: 'Copier mon code' }).click();
    await page.waitForTimeout(300);
    await shot(page, '12-parametres');
  },

  base: async (page, report) => {
    // Première partie d'un nouveau joueur : la base se choisit avant que le jeu commence.
    await openAs(page, '?debug', { version: 1, settings: { storySeen: true } });
    await page.getByRole('button', { name: /^Jouer/ }).click();
    await page.waitForTimeout(600);
    await shot(page, '18-choisir-la-base');
    const baseId = () => hook(page, (h) => h.game().map.baseBuildingId);
    const before = await baseId();
    // Quelques bâtiments au hasard de la carte, jusqu'à ce que l'un accepte la base.
    for (const [x, y] of [[120, 300], [290, 620], [110, 560], [300, 330]] as const) {
      await tap(page, x, y);
      await page.waitForTimeout(1500);
      if ((await baseId()) !== before) break;
    }
    const chosen = await baseId();
    if (chosen === before) throw new Error('la base n’a pas bougé');
    await shot(page, '41-base-choisie');
    await confirmBase(page);
    await page.waitForTimeout(700);
    const state = await hook(page, (h) => ({ base: h.game().map.baseBuildingId, wave: h.game().wavesLaunched }));
    if (state.base !== chosen) throw new Error('la partie n’a pas gardé la base choisie');
    report.base = { before, chosen, ...state };
  },

  monde: async (page, report) => {
    // Carte du monde : toucher une ville, s'approcher jusqu'aux rues, toucher un point, jouer.
    await replayOsm(page);
    await openAs(page, '?debug', VETERAN);
    await page.getByRole('button', { name: 'Choisir un lieu' }).click();
    await page.getByRole('button', { name: 'Carte du monde' }).click();
    await page.waitForTimeout(1200);
    await shot(page, '42-carte-du-monde');
    await page.evaluate(`window.streetDefense.lookAt(48.6298, 2.3249, 1500)`);
    await page.waitForTimeout(400);
    await shot(page, '43-carte-du-monde-pays');
    await tap(page, 206, 457);
    await page.evaluate(`window.streetDefense.lookAt(48.6298, 2.3249, 2.4)`);
    await page.waitForTimeout(4500);
    await tap(page, 206, 457);
    await page.waitForTimeout(300);
    await shot(page, '44-carte-du-monde-rues');
    await page.getByRole('button', { name: 'Jouer ici' }).click();
    await page.locator('.map-preview').waitFor({ timeout: 60_000 });
    report.world = await page.evaluate(() => document.querySelector('.loading-title, .title')?.textContent ?? '');
    await page.getByRole('button', { name: 'Jouer ici' }).click();
    await confirmBase(page);
    await page.waitForTimeout(500);
  },

  bestiaire: async (page) => {
    // Robots rencontrés et à découvrir, fiche d'un robot, dispositifs à débloquer.
    await openAs(page, '');
    await page.getByRole('button', { name: /^Bestiaire/ }).click();
    await page.waitForTimeout(300);
    await shot(page, '36-bestiaire');
    await page.getByRole('button', { name: /^Blindé/ }).click();
    await shot(page, '37-fiche-robot');
    await page.getByRole('button', { name: 'Toutes les fiches' }).click();
    await page.getByRole('tab', { name: 'Dispositifs' }).click();
    await shot(page, '34-dispositifs-a-debloquer');
    await page.getByRole('button', { name: /^Satellite|^Liaison/ }).click();
    await shot(page, '38-fiche-dispositif');
  },

  dispositifs: async (page) => {
    // Tous les dispositifs débloqués : panneau de construction, puis dessins sur les toits.
    const stats = { games: 9, bestWave: 30, stars: 15, kills: 900, bosses: 5, victories: 2, careerStages: 6 };
    await openAs(page, '?debug', { ...VETERAN, stats });
    await hook(page, (h) => h.start());
    const slot = await hook(page, (h) => h.slotNearBase());
    if (!slot) throw new Error('aucun emplacement libre');
    await tap(page, slot.x, slot.y);
    await page.waitForTimeout(300);
    await shot(page, '23-construire');
    await page.getByRole('button', { name: 'Fermer' }).click();
    await page.evaluate(`(() => { const g = window.streetDefense.game(); g.supply = null; const b = g.map.base; Object.defineProperty(g, '_money', { value: 99999, writable: true });
      const near = g.map.slots.filter((s) => !g.towerAt(s.id)).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y));
      g.config.towers.forEach((t, i) => g.placeTower(near[i * 2 + 1].id, t.id)); })()`);
    await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
    await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
    await page.waitForTimeout(500);
    await shot(page, '24-tous-les-dispositifs');
  },

  robots: async (page) => {
    // Une vague avancée : robots variés à l'écran.
    await openAs(page, '?debug', VETERAN);
    await hook(page, (h) => h.start());
    await page.evaluate(`(() => { const g = window.streetDefense.game(); g._baseHp = 1e6; g._wavesLaunched = 27; for (let i = 0; i < 3; i++) { window.streetDefense.callNextWave(); window.streetDefense.fastForward(9); } g._baseHp = 14; })()`);
    await page.waitForTimeout(300);
    await shot(page, '39-robots');
  },

  progression: async (page) => {
    // Victoire : étoiles, difficulté ouverte, « Continuer sans fin ».
    await openAs(page, '?debug', VETERAN);
    await hook(page, (h) => h.start());
    await hook(page, (h) => h.win());
    await page.waitForTimeout(1300);
    await shot(page, '25-etoiles');
    await page.getByRole('button', { name: 'Continuer sans fin' }).click();
    await page.waitForTimeout(400);
    const wave = (await page.evaluate('window.streetDefense.callNextWave(); window.streetDefense.game().wavesLaunched')) as number;
    if (wave !== 31) throw new Error(`mode sans fin : vague ${wave}`);
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: /accueil/i }).click();
    await page.getByRole('radio', { name: /^Difficile/ }).click();
    await page.waitForTimeout(300);
    await shot(page, '26-difficultes');
    await page.getByRole('button', { name: /^Reprendre/ }).click();
    await page.waitForTimeout(300);
    if (!(await page.evaluate('window.streetDefense.game().endless'))) throw new Error('sans fin non repris');
  },

  carriere: async (page, report) => {
    // Carrière place Bellecour : choix du lieu, étapes, agrandissement, fluidité de la plus grande carte.
    await replayOsm(page);
    const data = await readFile(join(root, 'scripts', '.cache', 'career', 'lyon-1000.json'), 'utf8').catch(() => null);
    if (data) {
      await page.route(/\/api\/interpreter/, (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data }),
      );
    }
    await openAs(page, '?debug', VETERAN);
    await page.getByRole('button', { name: /^Carrière/ }).click();
    await page.getByRole('button', { name: 'Nouvelle carrière' }).click();
    if (data) {
      await page.getByRole('searchbox', { name: 'Adresse, rue ou lieu' }).fill('Place Bellecour, Lyon');
      await page.getByRole('button', { name: 'Chercher' }).click();
      await page.locator('.place-result').first().click();
      await page.waitForTimeout(2500);
      await shot(page, '27-carriere-construction');
    } else await page.getByRole('button', { name: /imaginaire/i }).click();
    await page.locator('.map-preview').waitFor({ timeout: 60_000 });
    await page.waitForTimeout(400);
    await shot(page, '28-carriere-prete');
    await page.getByRole('button', { name: 'Commencer', exact: true }).click();
    await confirmBase(page);
    const costs: Record<string, number> = {};
    for (let stage = 1; ; stage++) {
      await page.waitForTimeout(2300);
      await hook(page, (h) => h.autoBuild());
      await hook(page, (h) => h.callNextWave());
      await hook(page, (h) => h.fastForward(12));
      costs[stage] = Math.round((await hook(page, (h) => h.renderCost(120))) * 100) / 100;
      if (stage === 1 || stage === 3 || stage === 6) await shot(page, `29-carriere-etape-${stage}`);
      await hook(page, (h) => h.win());
      await page.waitForTimeout(1300);
      if (stage === 1) await shot(page, '30-etape-reussie');
      const next = page.getByRole('button', { name: 'Agrandir le quartier' });
      if (!(await next.isVisible())) break;
      await next.click();
      if (stage === 1) {
        await page.waitForTimeout(700);
        await shot(page, '31-agrandissement');
      }
    }
    report.career = costs;
    await shot(page, '32-carriere-terminee');
    await page.getByRole('button', { name: 'Voir la carrière' }).click();
    await page.waitForTimeout(300);
    await shot(page, '33-carrieres');
  },

  bonus: async (page, report) => {
    // Pause après la vague 5 : les trois bonus, puis la publicité de test et la récompense.
    await openAs(page, '?debug', VETERAN);
    await hook(page, (h) => h.start());
    await playUntil(page, 'g.wavesLaunched >= 5 && g.isCalm', { early: false });
    await page.getByRole('button', { name: /^Bonus/ }).click();
    await page.waitForTimeout(400);
    await shot(page, '22-bonus');
    const before = await hook(page, (h) => ({ money: h.game().money, countdown: h.game().nextWaveCountdown }));
    await page.getByRole('button', { name: /Ravitaillement/ }).click();
    await page.waitForTimeout(400);
    await shot(page, '13-pub-test');
    await page.waitForTimeout(3300);
    await page.getByRole('button', { name: 'Fermer' }).click();
    const after = await hook(page, (h) => ({ money: h.game().money, countdown: h.game().nextWaveCountdown }));
    report.bonus = { before, after };
    if (after.money <= before.money) throw new Error('ravitaillement non reçu');
  },

  lieu: async (page, report) => {
    // Choisir un lieu, chargement, aperçu du tracé, partie sur la carte créée.
    const query = await captureQuery();
    console.log(`  (lieu des captures : ${query})`);
    await replayOsm(page);
    await openAs(page, '', VETERAN);
    await page.getByRole('button', { name: 'Choisir un lieu' }).click();
    await page.getByRole('searchbox', { name: 'Adresse, rue ou lieu' }).fill(query);
    await page.getByRole('button', { name: 'Chercher' }).click();
    await page.locator('.place-result').first().waitFor();
    await page.waitForTimeout(300);
    await shot(page, '14-choix-du-lieu');
    await page.locator('.place-result').first().click();
    await page.waitForTimeout(900);
    await shot(page, '15-chargement');
    await page.locator('.map-preview').waitFor({ timeout: 60_000 });
    await page.waitForTimeout(600);
    await shot(page, '16-apercu');
    report.place = await page.evaluate(() => document.querySelector('.preview-stats')?.textContent ?? '');
    await page.getByRole('button', { name: 'Jouer ici' }).click();
    await confirmBase(page);
    await page.waitForTimeout(800);
    await shot(page, '17-carte-creee');
  },
};

/** Écran d'ordinateur : la carte remplit aussi les côtés, à chaque étape de la carrière. */
const wideScene: Scene = async (page, report) => {
  await openAs(page, '?debug', VETERAN);
  await page.getByRole('button', { name: /^Carrière/ }).click();
  await page.getByRole('button', { name: 'Nouvelle carrière' }).click();
  await page.getByRole('button', { name: /imaginaire/i }).click();
  await page.locator('.map-preview').waitFor({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await confirmBase(page);
  const shapes: string[] = [];
  for (let stage = 1; stage <= 3; stage++) {
    await page.waitForTimeout(2300);
    shapes.push((await page.evaluate('(() => { const b = window.streetDefense.game().map.bounds; return Math.round(b.maxX - b.minX) + " × " + Math.round(b.maxY - b.minY); })()')) as string);
    await shot(page, `40-ecran-large-etape-${stage}`);
    await hook(page, (h) => h.win());
    await page.waitForTimeout(1300);
    await page.getByRole('button', { name: 'Agrandir le quartier' }).click();
  }
  report.wide = shapes;
};

/** Fluidité avec 150 robots : jouée seule, pour que la mesure reste fiable. */
const performanceScene: Scene = async (page, report) => {
  await openAs(page, '?debug', VETERAN);
  await hook(page, (h) => h.stress(150));
  await hook(page, (h) => h.fastForward(8));
  // Écrit en texte : tsx ajoute des fonctions auxiliaires absentes de la page.
  const measureFps = () => page.evaluate(
    'new Promise((resolve) => { let frames = 0; const start = performance.now(); ' +
      'const tick = () => { frames++; if (performance.now() - start < 5000) requestAnimationFrame(tick); ' +
      'else resolve((frames * 1000) / (performance.now() - start)); }; requestAnimationFrame(tick); })',
  ) as Promise<number>;
  const fps = await measureFps();
  const enemies = await hook(page, (h) => h.game().enemies.length);
  const renderMs = await hook(page, (h) => h.renderCost(120));
  // Même foule, avec trois exemplaires de chaque dispositif au niveau maximal.
  const towers = (await page.evaluate(`(() => { const g = window.streetDefense.game(); g.supply = null; Object.defineProperty(g, '_money', { value: 1e7, writable: true });
    let i = 0; for (let k = 0; k < 3; k++) for (const t of g.config.towers) { while (i < g.map.slots.length && !g.placeTower(g.map.slots[i].id, t.id)) i++; i++; }
    for (const t of g.towers) for (let n = 0; n < 2; n++) g.upgradeTower(t.id);
    return g.towers.length; })()`)) as number;
  // Après l'animation de pose, qui redessine chaque dispositif à chaque image.
  await page.waitForTimeout(1500);
  const fpsWithTowers = await measureFps();
  const withTowersMs = await hook(page, (h) => h.renderCost(120));
  report.towers = { towers, enemies: await hook(page, (h) => h.game().enemies.length), fps: Math.round(fpsWithTowers * 10) / 10, renderMs: Math.round(withTowersMs * 100) / 100 };
  report.performance = { enemies, fps: Math.round(fps * 10) / 10, renderMs: Math.round(renderMs * 100) / 100 };
  await shot(page, '8-perf-150-robots');
};

/** Scènes jouées en même temps (chacune dans son propre navigateur vierge). */
const PARALLEL = 3;

async function main(): Promise<void> {
  const asked = process.argv.slice(2).filter((name) => name in scenes || name === 'fluidite' || name === 'large');
  const only = asked.length === 0 && forStore ? STORE_SCENES : asked;
  const wanted = (name: string) => only.length === 0 || only.includes(name);
  await mkdir(outDir, { recursive: true });
  const server = await preview({ root, preview: { port: PORT, strictPort: true }, logLevel: 'silent' });
  const browser = await chromium.launch();
  const errors: string[] = [];
  const report: Report = { viewport: device.viewport };
  const play = async (name: string, scene: Scene, options: BrowserContextOptions = device) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    page.on('pageerror', (e) => errors.push(`${name} : ${e.message}`));
    try {
      await scene(page, report);
    } catch (error) {
      errors.push(`${name} : ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      await context.close();
    }
  };

  try {
    console.log('Captures (Pixel 7, 412 × 915) :');
    if (wanted('fluidite')) await play('fluidite', performanceScene);
    const wide: BrowserContextOptions = { viewport: { width: 1600, height: 900 }, locale: 'fr-FR' };
    const queue: Parameters<typeof play>[] = Object.entries(scenes).filter(([name]) => wanted(name));
    if (wanted('large')) queue.unshift(['large', wideScene, wide]);
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) await play(...next);
      }),
    );
    report.pageErrors = errors;
    if (only.length === 0) await writeFile(join(outDir, 'rapport.json'), `${JSON.stringify(report, null, 2)}\n`);
    console.log(JSON.stringify(report, null, 2));
    if (errors.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
    await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

export type { HookWindow };
