import { loadConfig, STAT_IDS } from '../config';
import { emptyStats, type PlayerStats } from '../game/achievements';
import { newCareer, type CareerProgress } from '../game/career';
import { countStars, starsFor, type StarRecord } from '../game/difficulty';
import type { CarriedTower, GameSnapshot } from '../game/game';
import type { RobotRecords } from '../game/bestiary';
import { currentId } from '../game/legacy';
import type { UpgradeLevels } from '../game/progression';
import { readJSON, removeKey, writeJSON } from './index';

// Progression du joueur (§ 7) : un JSON versionné dans localStorage, migré
// depuis les versions précédentes, exportable en code texte. La partie en
// cours est sauvegardée à part à chaque fin de vague.

export const PROGRESS_VERSION = 1;

export interface MapRecord {
  bestWave: number;
  bestScore: number;
  plays: number;
  /** Date de la dernière partie (AAAA-MM-JJ). */
  lastPlayed: string;
  /** Étoiles gagnées, par difficulté. */
  stars: StarRecord;
}

/** Carrière commencée : le lieu (pour refaire ses cartes au besoin) et l'avancement. */
export interface CareerEntry {
  id: string;
  name: string;
  detail: string;
  /** Centre du lieu ; null pour un quartier imaginaire (refait à partir de la graine). */
  center: { lat: number; lon: number } | null;
  seed: number;
  precise: boolean;
  /** Rayon de chaque étape jouable (m). */
  radii: number[];
  lastPlayed: number;
  progress: CareerProgress;
}

export interface Settings {
  /** Difficulté choisie (ramenée à une difficulté ouverte sur la carte jouée). */
  difficulty: string;
  speedIndex: number;
  mapId: string;
  sound: boolean;
  vibration: boolean;
  /** L'histoire du début a été lue (ou passée). */
  storySeen: boolean;
  /** Le tutoriel de la première partie est terminé ou passé. */
  tutorialDone: boolean;
}

export interface Progress {
  version: typeof PROGRESS_VERSION;
  gems: number;
  upgrades: UpgradeLevels;
  /** Records par lieu (identifiant de carte). */
  records: Record<string, MapRecord>;
  /** Compteurs et succès débloqués (identifiants). */
  stats: PlayerStats;
  achievements: string[];
  /** Dispositifs débloqués (en plus de ceux du départ). */
  towers: string[];
  careers: CareerEntry[];
  /** Bestiaire : robots rencontrés et nombre neutralisé. */
  robots: RobotRecords;
  settings: Settings;
  /**
   * Rythme des interstitiels (dernier affiché en ms, parties du jour) et
   * gemmes offertes contre une pub sur l'accueil (jour et nombre de fois).
   */
  ads: { lastInterstitialAt: number; day: string; gamesToday: number; gamesSinceAd: number; dailyDay: string; dailyCount: number };
}

export interface SavedGame {
  savedAt: number;
  snapshot: GameSnapshot;
  /** Gemmes déjà versées et partie déjà comptée (« Continuer », mode sans fin). */
  awarded?: { gems: number; starGems: number };
}

const KEY = 'progress';
const SAVE_KEY = 'savedGame';
/** Clé du jalon 1 (vitesse choisie), reprise par la migration. */
const LEGACY_SPEED_KEY = 'speedIndex';

export function defaultProgress(): Progress {
  return {
    version: PROGRESS_VERSION,
    gems: 0,
    upgrades: {},
    records: {},
    stats: emptyStats(),
    achievements: [],
    towers: [],
    careers: [],
    robots: {},
    settings: { difficulty: 'normal', speedIndex: 0, mapId: 'villagexpo', sound: true, vibration: true, storySeen: false, tutorialDone: false },
    ads: { lastInterstitialAt: 0, day: '', gamesToday: 0, gamesSinceAd: 0, dailyDay: '', dailyCount: 0 },
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

/**
 * Lit une progression enregistrée, quelle que soit sa version : rien (jalon 1
 * ou 2, seule la vitesse était gardée) ou version 1. Les champs absents ou
 * abîmés reprennent leur valeur par défaut.
 */
export function migrateProgress(raw: unknown, legacySpeedIndex?: unknown): Progress {
  const p = defaultProgress();
  if (!isRecord(raw)) {
    p.settings.speedIndex = Math.max(0, Math.floor(num(legacySpeedIndex, 0)));
    return p;
  }
  p.gems = Math.max(0, Math.floor(num(raw.gems, 0)));
  if (isRecord(raw.upgrades)) {
    for (const [id, level] of Object.entries(raw.upgrades)) {
      const l = Math.floor(num(level, 0));
      if (l > 0) p.upgrades[id] = l;
    }
  }
  if (isRecord(raw.records)) {
    for (const [id, r] of Object.entries(raw.records)) {
      if (!isRecord(r)) continue;
      p.records[id] = {
        bestWave: Math.max(0, num(r.bestWave, 0)),
        bestScore: Math.max(0, num(r.bestScore, 0)),
        plays: Math.max(0, num(r.plays, 0)),
        lastPlayed: str(r.lastPlayed, ''),
        stars: readStars(r),
      };
    }
  }
  p.careers = Array.isArray(raw.careers) ? raw.careers.map(readCareer).filter((c) => c !== null) : [];
  if (isRecord(raw.robots)) for (const [id, n] of Object.entries(raw.robots)) p.robots[id] = Math.max(0, Math.floor(num(n, 0)));
  readStats(p, raw);
  readTowers(p, raw);
  if (isRecord(raw.settings)) {
    p.settings.speedIndex = Math.max(0, Math.floor(num(raw.settings.speedIndex, 0)));
    p.settings.difficulty = str(raw.settings.difficulty, p.settings.difficulty);
    p.settings.mapId = str(raw.settings.mapId, p.settings.mapId);
    p.settings.sound = raw.settings.sound !== false;
    p.settings.vibration = raw.settings.vibration !== false;
    p.settings.storySeen = raw.settings.storySeen === true;
    p.settings.tutorialDone = raw.settings.tutorialDone === true;
  }
  if (isRecord(raw.ads)) {
    p.ads.lastInterstitialAt = num(raw.ads.lastInterstitialAt, 0);
    p.ads.day = str(raw.ads.day, '');
    p.ads.gamesToday = Math.max(0, num(raw.ads.gamesToday, 0));
    p.ads.gamesSinceAd = Math.max(0, num(raw.ads.gamesSinceAd, 0));
    p.ads.dailyDay = str(raw.ads.dailyDay, '');
    p.ads.dailyCount = Math.max(0, num(raw.ads.dailyCount, 0));
  }
  // Un joueur qui a déjà des records connaît le jeu.
  if (Object.keys(p.records).length > 0) p.settings.tutorialDone = true;
  return p;
}

/** Étoiles d'un lieu ; avant la version 1.1, celles que le record permet de retrouver. */
function readStars(record: Record<string, unknown>): StarRecord {
  const { difficulties, starWaves } = loadConfig();
  const stars: StarRecord = {};
  if (isRecord(record.stars)) {
    for (const d of difficulties) {
      const n = Math.min(starWaves.length, Math.max(0, Math.floor(num(record.stars[d.id], 0))));
      if (n > 0) stars[d.id] = n;
    }
    return stars;
  }
  const n = starsFor(num(record.bestWave, 0) - 1, starWaves);
  if (n > 0) stars[difficulties[0]!.id] = n;
  return stars;
}

function readCareer(raw: unknown): CareerEntry | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !isRecord(raw.progress) || !Array.isArray(raw.radii)) return null;
  const center = isRecord(raw.center) ? { lat: num(raw.center.lat, NaN), lon: num(raw.center.lon, NaN) } : null;
  if (center && !(Number.isFinite(center.lat) && Number.isFinite(center.lon))) return null;
  const radii = raw.radii.filter((r): r is number => typeof r === 'number' && r > 0);
  const progress = newCareer();
  progress.stage = Math.min(radii.length, Math.max(0, Math.floor(num(raw.progress.stage, 0))));
  progress.failures = Math.max(0, Math.floor(num(raw.progress.failures, 0)));
  progress.money = Math.max(0, Math.floor(num(raw.progress.money, 0)));
  progress.towers = Array.isArray(raw.progress.towers) ? raw.progress.towers.filter(isCarriedTower).map((tower) => ({ ...tower, type: currentId(tower.type) })) : [];
  return {
    id: raw.id,
    name: str(raw.name, raw.id),
    detail: str(raw.detail, ''),
    center,
    seed: num(raw.seed, 0),
    precise: raw.precise === true,
    radii,
    lastPlayed: num(raw.lastPlayed, 0),
    progress,
  };
}

const isCarriedTower = (v: unknown): v is CarriedTower =>
  isRecord(v) &&
  typeof v.type === 'string' &&
  [v.level, v.invested, v.x, v.y].every((n) => typeof n === 'number' && Number.isFinite(n)) &&
  (v.buildingId === null || typeof v.buildingId === 'number');

/**
 * Dispositifs débloqués. Avant la version 1.1, tout le monde avait le
 * ralentisseur et le laser : un joueur qui a déjà joué les garde.
 */
function readTowers(p: Progress, raw: Record<string, unknown>): void {
  if (Array.isArray(raw.towers)) {
    p.towers = [...new Set(raw.towers.filter((id): id is string => typeof id === 'string').map(currentId))];
  } else if (p.stats.games > 0) {
    p.towers = ['cryo', 'laser'];
  }
}

/** Compteurs et succès ; avant la version 1.0, ce que les records permettent de retrouver. */
function readStats(p: Progress, raw: Record<string, unknown>): void {
  const saved = isRecord(raw.stats) ? raw.stats : {};
  for (const id of STAT_IDS) p.stats[id] = Math.max(0, Math.floor(num(saved[id], 0)));
  const records = Object.values(p.records);
  p.stats.places = Math.max(p.stats.places, records.length);
  p.stats.games = Math.max(p.stats.games, records.reduce((sum, r) => sum + r.plays, 0));
  p.stats.stars = Math.max(p.stats.stars, records.reduce((sum, r) => sum + countStars(r.stars), 0));
  // Le record compte la vague atteinte : les précédentes sont donc terminées.
  p.stats.bestWave = Math.max(p.stats.bestWave, ...records.map((r) => r.bestWave - 1));
  if (Array.isArray(raw.achievements)) {
    p.achievements = [...new Set(raw.achievements.filter((id): id is string => typeof id === 'string'))];
  }
}

export function loadProgress(): Progress {
  return migrateProgress(readJSON<unknown>(KEY, null), readJSON<unknown>(LEGACY_SPEED_KEY, undefined));
}

export function saveProgress(p: Progress): void {
  writeJSON(KEY, p);
}

/**
 * Enregistre une partie terminée : record du lieu et parties du jour.
 * `countPlay` faux : la même partie se termine à nouveau après « Continuer »,
 * seuls les records sont mis à jour. `mapId` null : étape de carrière, sans record de lieu.
 */
export function recordGame(p: Progress, mapId: string | null, wave: number, score: number, day: string, countPlay = true): Progress {
  const ads = countPlay ? { ...p.ads, day, gamesToday: p.ads.day === day ? p.ads.gamesToday + 1 : 1, gamesSinceAd: p.ads.gamesSinceAd + 1 } : p.ads;
  if (mapId === null) return { ...p, ads };
  const old = p.records[mapId] ?? { bestWave: 0, bestScore: 0, plays: 0, lastPlayed: '', stars: {} };
  return {
    ...p,
    records: {
      ...p.records,
      [mapId]: {
        bestWave: Math.max(old.bestWave, wave),
        bestScore: Math.max(old.bestScore, score),
        plays: old.plays + (countPlay ? 1 : 0),
        lastPlayed: day,
        stars: old.stars,
      },
    },
    ads,
  };
}

/** Étoiles d'une partie sur un lieu déjà enregistré ; renvoie le nombre de nouvelles étoiles (modifie `p`). */
export function recordStars(p: Progress, mapId: string, difficulty: string, stars: number): number {
  const record = p.records[mapId];
  if (!record) return 0;
  const gained = Math.max(0, stars - (record.stars[difficulty] ?? 0));
  if (gained > 0) {
    record.stars = { ...record.stars, [difficulty]: stars };
    p.stats.stars += gained;
  }
  return gained;
}

// --- Export / import en code texte ---------------------------------------------

const CODE_PREFIX = 'SD1';

function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (code: string) => {
  const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
};

/** Code texte à recopier sur un autre appareil (gemmes, améliorations, records, succès, dispositifs, carrières, bestiaire). */
export function exportProgress(p: Progress): string {
  const { gems, upgrades, records, stats, achievements, towers, careers, robots } = p;
  const body = toBase64Url(JSON.stringify({ version: p.version, gems, upgrades, records, stats, achievements, towers, careers, robots }));
  return `${CODE_PREFIX}.${body}.${checksum(body)}`;
}

/** Relit un code exporté ; null s'il est abîmé. Les réglages de l'appareil sont gardés. */
export function importProgress(code: string, current: Progress): Progress | null {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== CODE_PREFIX || checksum(parts[1]!) !== parts[2]) return null;
  try {
    const imported = migrateProgress(JSON.parse(fromBase64Url(parts[1]!)));
    return { ...imported, settings: current.settings, ads: current.ads };
  } catch {
    return null;
  }
}

// --- Partie en cours --------------------------------------------------------------

export function loadSavedGame(): SavedGame | null {
  const saved = readJSON<SavedGame | null>(SAVE_KEY, null);
  if (!saved || !isRecord(saved.snapshot)) return null;
  const snapshot = currentSnapshot(saved.snapshot);
  return snapshot ? { ...saved, snapshot } : null;
}

/** Sauvegarde au format actuel ; celles des versions 1.0 et 1.1 (format 2) ont d'autres identifiants. */
function currentSnapshot(snapshot: Omit<GameSnapshot, 'version'> & { version: number }): GameSnapshot | null {
  if (snapshot.version === 3) return { ...snapshot, version: 3 };
  if (snapshot.version !== 2) return null;
  return {
    ...snapshot,
    version: 3,
    towers: snapshot.towers.map((tower) => ({ ...tower, type: currentId(tower.type) })),
    enemies: snapshot.enemies.map((e) => ({ ...e, type: currentId(e.type) })),
    projectiles: snapshot.projectiles.map((shot) => ({ ...shot, towerType: currentId(shot.towerType) })),
    waves: snapshot.waves.map((w) => ({ ...w, queue: w.queue.map(currentId) })),
  };
}

export function saveGame(snapshot: GameSnapshot, now: number, awarded?: SavedGame['awarded']): void {
  writeJSON(SAVE_KEY, { savedAt: now, snapshot, ...(awarded ? { awarded } : {}) } satisfies SavedGame);
}

export function clearSavedGame(): void {
  removeKey(SAVE_KEY);
}
