import pkg from '../package.json';
import { createAdService, type AdService, type RewardedPlacement } from './ads';
import { canShowInterstitial, dailyGemsLeft, dayOf } from './ads/policy';
import { Feedback } from './audio/feedback';
import { loadConfig, type AchievementConfig, type DifficultyConfig, type GameConfig, type TowerConfig } from './config';
import { achievementProgress, countEvents, newlyUnlocked } from './game/achievements';
import { createBot } from './game/bots';
import { afterFailure, afterSuccess, careerConfig, createStageGame, newCareer, retryHelp, stageRules } from './game/career';
import { availableTowers, countStars, isDifficultyOpen, newTowers, playableDifficulty, starsFor } from './game/difficulty';
import type { GameEvent } from './game/events';
import { Game, type Tower } from './game/game';
import { FixedStepLoop } from './game/loop';
import { bonusesFrom, buyUpgrade, canBuy, gemsForScore, levelOf, nextCost } from './game/progression';
import type { GameMap, TowerSlot } from './game/types';
import { createHttp } from './geo/http';
import {
  CAREER_MAP_VERSION,
  careerIdOf,
  careerPlace,
  parseCareerMapId,
  type CareerMaps,
  type CareerRequest,
} from './geo/career';
import type { MovedBase } from './geo/mapBuilder';
import { createMapWorker, type MapWorker } from './geo/mapBuilderClient';
import { loadGameMap, MAP_IDS } from './geo/maps';
import { OsmClient, OsmError, type OverpassProgress } from './geo/osmClient';
import {
  generatePlaceMap,
  imaginaryMap,
  PLACE_MAP_VERSION,
  withMovedBase,
  type PlaceMap,
  type PlaceMapInfo,
} from './geo/placeMap';
import { placeQuery, playZone, screenAspect } from './geo/osmMap';
import { placeKey, type PlaceTarget } from './geo/places';
import type { LatLon } from './geo/projection';
import { fetchServers } from './geo/servers';
import { formatNumber, t } from './i18n';
import type { ViewRect } from './render/camera';
import { Effects } from './render/effects';
import { Renderer } from './render/renderer';
import { readJSON, writeJSON } from './storage';
import { openMapCache, type MapCache } from './storage/mapCache';
import {
  clearSavedGame,
  defaultProgress,
  exportProgress,
  importProgress,
  loadProgress,
  loadSavedGame,
  recordGame,
  recordStars,
  saveGame,
  saveProgress,
  type CareerEntry,
  type Progress,
} from './storage/progress';
import { AchievementBanner, achievementName, AchievementsScreen } from './ui/achievementsScreen';
import { BonusScreen, type BonusId, type BonusView } from './ui/bonusScreen';
import { CareerScreen, stageTrack } from './ui/careerScreen';
import { Coach, coachStep } from './ui/coach';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { attachGestures, findSlotAt } from './ui/input';
import { LoadingScreen } from './ui/loadingScreen';
import { HelpScreen, HomeScreen, SettingsScreen, UpgradesScreen, type MapChoice, type UpgradeView } from './ui/menus';
import { PickBanner } from './ui/pickBanner';
import { PlaceScreen } from './ui/placeScreen';
import { WorldScreen } from './ui/worldScreen';
import { BuildPanel } from './ui/buildPanel';
import { BestiaryScreen, StoryScreen, type TowerSheet } from './ui/bestiaryScreen';
import { recordRobots } from './game/bestiary';
import { heightBonus } from './game/towers';
import { EndScreen, PauseScreen, Toast, type EndNext } from './ui/screens';
import { TowerMenu, type TowerMenuInfo } from './ui/towerMenu';

/** `ad` : une publicité est affichée, le jeu est figé. */
/** `bonus` : choix d'un bonus entre deux vagues, le jeu est figé. */
/** `pickBase` : le joueur touche sur la carte le bâtiment qui sera la base. */
type AppState = 'home' | 'playing' | 'paused' | 'ended' | 'ad' | 'bonus' | 'pickBase';

/** D'où le mode « Choisir la base » a été ouvert. */
type PickFrom = 'start' | 'game' | 'pause';

/** Choix de la base en cours : partie mise de côté, carte à l'essai, calcul en cours. */
interface PickSession {
  from: PickFrom;
  heldGame: Game;
  moved: MovedBase | null;
  busy: boolean;
  /** Le toucher qui ouvre le mode ne choisit rien. */
  openedAt: number;
}

/** Comment la carte prête a été obtenue (notes de l'aperçu). */
interface ReadyHow {
  cached: boolean;
  fallback: boolean;
}

export interface AppOptions {
  /** Mode test (`?debug` dans l'adresse) : argent de départ augmenté, commandes de test. */
  debug: boolean;
  /** Carte de démonstration au lieu de la carte réelle (`?demo`). */
  demo: boolean;
}

/** Commandes de test exposées en mode debug (captures automatiques). */
export interface DebugHooks {
  game(): Game;
  start(): void;
  /** Avance la simulation de `seconds` secondes d'un coup. */
  fastForward(seconds: number): void;
  /** Laisse le joueur automatique « bon » construire et améliorer. */
  autoBuild(): void;
  callNextWave(): boolean;
  /** Test de charge : base increvable et `count` robots d'un coup. */
  stress(count: number): void;
  /** Coût moyen (ms) d'une image dessinée, sur `frames` images. */
  renderCost(frames: number): number;
  /** Termine tout de suite la partie en cours (victoire). */
  win(): void;
  /** Emplacement libre le plus proche de la base et sa position à l'écran (px CSS). */
  slotNearBase(): { id: number; x: number; y: number } | null;
  /** Carte du monde : va à cet endroit, vue haute de `km`. */
  lookAt(lat: number, lon: number, km: number): void;
}

const SELECTION_SECONDS = 3;
const END_SCREEN_DELAY_MS = 900;
/** Facteur de zoom des boutons + et −. */
const ZOOM_STEP = 1.5;
const SHARE_URL = 'https://vernieradrien-gif.github.io/MapsDefender/';
/** Cartes fournies avec le jeu (les autres viennent du cache des lieux). */
const BUILT_IN = new Set<string>(MAP_IDS);
/** Nombre de cartes récentes sur l'accueil. */
const HOME_MAPS = 3;
/** Clé de stockage : l'astuce « pincer pour zoomer » a déjà été montrée. */
const ZOOM_HINT_KEY = 'zoomHintShown';
/** Délai (ms) pendant lequel un toucher n'est pas pris en compte en entrant dans « Choisir la base ». */
const PICK_GRACE_MS = 400;
/** Le tutoriel montre un toit proche de la base, mais pas caché sous sa jauge (m). */
const HINT_MIN_DISTANCE = 45;

/** Lieu demandé (pour « Réessayer ») : un résultat de recherche ou la position du joueur. */
type PlaceRequest = { kind: 'target'; target: PlaceTarget } | { kind: 'position'; center: LatLon; label?: string };

/**
 * Chef d'orchestre : accueil et menus, parties (boucle à pas fixe, sauvegarde,
 * fin de partie et gemmes), publicités, et transmission de l'état au rendu.
 */
export class App {
  private readonly config: GameConfig;
  private readonly ads: AdService;
  private readonly startMoney: number | undefined;
  private progress: Progress;
  private map: GameMap;
  private mapFallback = false;
  private game: Game;
  private state: AppState = 'home';
  /** Gemmes déjà versées pour la partie en cours, partie déjà comptée, gemmes déjà doublées. */
  private gemsAwarded = 0;
  /** Gemmes d'étoiles ou d'étape comprises dans `gemsAwarded`. */
  private starGems = 0;
  private recorded = false;
  private doubled = false;
  /** Pour l'écran de fin : record battu, succès de la partie ; pubs regardées (pas d'interstitiel ensuite). */
  private newRecord = false;
  private gameAchievements: AchievementConfig[] = [];
  private gameTowers: string[] = [];
  /** La partie vient d'ouvrir une difficulté (écran de fin), et l'échec de l'étape de carrière est déjà compté. */
  private openedDifficulty: string | null = null;
  private failureCounted = false;
  /** Carrière en cours de jeu, ses cartes, et la carte à retrouver sur l'accueil. */
  private career: { entry: CareerEntry; maps: CareerMaps } | null = null;
  private homeMap: GameMap | null = null;
  /** Le choix du lieu sert à commencer une carrière ; carrière prête à commencer. */
  private placeCareer = false;
  private readyCareer: CareerEntry | null = null;
  /** Difficulté fermée que le joueur vient de toucher : l'accueil dit comment l'ouvrir. */
  private closedDifficulty: string | null = null;
  private adsWatched = 0;
  /** Tutoriel en cours, et toit montré par la flèche. */
  private tutorial = false;
  private hintSlotId: number | null = null;
  private wakeLock: WakeLockSentinel | null = null;
  private serversRequested = false;

  private readonly root: HTMLElement;
  private readonly loop: FixedStepLoop;
  private readonly renderer: Renderer;
  private readonly effects = new Effects();
  private readonly feedback = new Feedback();
  private readonly hud: Hud;
  private readonly buildPanel: BuildPanel;
  private readonly towerMenu: TowerMenu;
  private readonly home: HomeScreen;
  private readonly upgrades: UpgradesScreen;
  private readonly achievements: AchievementsScreen;
  private readonly careers: CareerScreen;
  private readonly achievementBanner: AchievementBanner;
  private readonly bonus: BonusScreen;
  private readonly coach: Coach;
  private readonly settings: SettingsScreen;
  private readonly help: HelpScreen;
  private readonly bestiary: BestiaryScreen;
  private readonly story: StoryScreen;
  private readonly pauseScreen: PauseScreen;
  private readonly endScreen: EndScreen;
  private readonly placeScreen: PlaceScreen;
  private readonly world: WorldScreen;
  /** Le lieu a été choisi sur la carte du monde : « Retour » y ramène. */
  private fromWorld = false;
  private readonly loading: LoadingScreen;
  private readonly toast: Toast;
  private readonly pickBanner: PickBanner;

  /** Lieux : cache des cartes générées, service OSM, construction, état de l'écran de choix. */
  private mapCache: MapCache | null = null;
  /** Cache des cartes ouvert : à attendre avant d'y chercher une carte (le joueur peut toucher « Reprendre » avant). */
  private placesReady: Promise<void> = Promise.resolve();
  private placeInfos: PlaceMapInfo[] = [];
  private readonly osm: OsmClient;
  private worker: MapWorker | null = null;
  private generation: AbortController | null = null;
  private placeRadius: number;
  private placeResults: PlaceTarget[] = [];
  private placeBusy: 'search' | 'locate' | null = null;
  private placeMessage: { text: string; error: boolean } | null = null;
  private lastRequest: PlaceRequest | null = null;
  private retryCareerId: string | null = null;
  private readyPlace: PlaceMap | null = null;
  /** Mode « Choisir la base » en cours. */
  private pick: PickSession | null = null;

  private selectedTowerId: number | null = null;
  private selectionExpiresAt = 0;
  private realTime = 0;
  private lastFrame: number | null = null;
  private endTimer: ReturnType<typeof setTimeout> | null = null;
  private view: ViewRect = { x: 0, y: 0, width: 1, height: 1 };

  constructor(root: HTMLElement, options: AppOptions) {
    this.root = root;
    this.config = loadConfig();
    this.ads = createAdService(this.config.ads.fakeAdSeconds);
    this.progress = loadProgress();
    this.catchUpTowers();
    this.feedback.sound = this.progress.settings.sound;
    this.feedback.vibration = this.progress.settings.vibration;
    if (options.demo) this.progress.settings.mapId = 'fixed-demo';
    this.map = this.loadMap(this.progress.settings.mapId);
    this.startMoney = options.debug ? this.config.debug.startMoney : undefined;
    this.osm = new OsmClient(createHttp(pkg.version), this.config.places);
    this.placeRadius = this.config.places.defaultRadius;
    this.game = this.createGame();
    this.loop = new FixedStepLoop(this.config.simulation);

    root.classList.add('app');
    const canvas = el('canvas', 'game-canvas');
    root.append(canvas);
    this.renderer = new Renderer(canvas);
    this.renderer.setMap(this.map);

    this.hud = new Hud(root, {
      onNextWave: () => this.callNextWave(),
      onSpeed: () => this.cycleSpeed(),
      onPause: () => this.pause(),
      onZoomIn: () => this.zoomStep(ZOOM_STEP),
      onZoomOut: () => this.zoomStep(1 / ZOOM_STEP),
      onBonus: () => this.openBonus(),
      onMoveBase: () => {
        if (this.state === 'playing') this.startPickBase('game');
      },
    });
    this.buildPanel = new BuildPanel(
      root,
      this.config.towers.map((tower) => ({
        id: tower.id,
        name: t(`tower.${tower.id}.name`),
        short: t(`tower.${tower.id}.short`),
        cost: tower.cost,
      })),
      (towerId) => this.buildTower(towerId),
      () => this.closeMenus(),
    );
    this.towerMenu = new TowerMenu(root, {
      onUpgrade: () => this.upgradeSelected(),
      onSell: () => this.sellSelected(),
    });
    this.toast = new Toast(root);
    this.achievementBanner = new AchievementBanner(root);
    this.coach = new Coach(root, () => this.endTutorial());
    this.pickBanner = new PickBanner(root, {
      onCancel: () => this.cancelPickBase(),
      onConfirm: () => void this.confirmPick(),
    });
    this.home = new HomeScreen(root, {
      onPlay: () => this.startPickBase('start'),
      onResume: () => void this.resumeGame(),
      onSelectMap: (id) => void this.selectMap(id),
      onOtherPlace: () => this.openPlaces(false),
      onDifficulty: (id) => this.pickDifficulty(id),
      onCareer: () => this.openCareers(),
      onUpgrades: () => this.openMenu(this.upgrades, () => this.refreshUpgrades()),
      onBestiary: () => this.openMenu(this.bestiary, () => this.bestiary.update({ robots: this.progress.robots, towers: this.towerSheets() })),
      onAchievements: () => this.openMenu(this.achievements, () => this.refreshAchievements()),
      onDailyGems: () => void this.dailyGems(),
      onSettings: () => this.openMenu(this.settings),
      onHelp: () => this.openMenu(this.help),
    });
    this.upgrades = new UpgradesScreen(root, {
      onBuy: (id) => this.buyUpgrade(id),
      onBack: () => this.showHome(),
    });
    this.achievements = new AchievementsScreen(root, () => this.showHome());
    this.careers = new CareerScreen(root, {
      onContinue: (id) => void this.startCareer(id),
      onDelete: (id) => this.deleteCareer(id),
      onNew: () => this.openPlaces(true),
      onBack: () => this.showHome(),
    });
    this.bonus = new BonusScreen(
      root,
      (id) => void this.watchForBonus(id),
      () => this.closeBonus(),
    );
    this.settings = new SettingsScreen(
      root,
      {
        onExport: () => exportProgress(this.progress),
        onImport: (code) => this.importCode(code),
        onReset: () => this.resetProgress(),
        toggles: () => ({ sound: this.progress.settings.sound, vibration: this.progress.settings.vibration }),
        onToggle: (id, on) => this.toggleSetting(id, on),
        // Dans l'appli, la page s'ouvre dans le navigateur : il lui faut l'adresse du site.
        privacyUrl: `${this.ads.native ? SHARE_URL : ''}confidentialite.html`,
        onPrivacyOptions: this.ads.native ? () => void this.ads.showPrivacyOptions() : null,
        onBack: () => this.showHome(),
      },
      pkg.version,
    );
    this.help = new HelpScreen(
      root,
      this.config.towers.map((tower) => ({
        id: tower.id,
        name: t(`tower.${tower.id}.name`),
        role: this.towerRole(tower),
        cost: tower.cost,
      })),
      () => this.openMenu(this.story),
      () => this.showHome(),
    );
    this.bestiary = new BestiaryScreen(root, this.config, () => this.showHome());
    this.story = new StoryScreen(root, () => {
      this.progress.settings.storySeen = true;
      this.persist();
      this.showHome();
    });
    this.pauseScreen = new PauseScreen(
      root,
      () => this.resume(),
      () => this.startNewGame(),
      () => this.startPickBase('pause'),
      () => {
        this.saveCurrentGame();
        this.showHome();
      },
    );
    this.placeScreen = new PlaceScreen(root, {
      onSearch: (query) => void this.searchPlace(query),
      onPick: (index) => {
        const target = this.placeResults[index];
        if (target) void this.requestPlace({ kind: 'target', target });
      },
      onWorld: () => this.openWorld(),
      onMyPosition: () => void this.locate(),
      onRadius: (radius) => {
        this.placeRadius = radius;
        this.refreshPlaces();
      },
      onSelectMap: (id) => void this.selectMap(id),
      onImaginary: () => void (this.placeCareer ? this.imaginaryCareer() : this.imaginary()),
      onBack: () => (this.placeCareer ? this.openCareers() : this.showHome()),
    });
    this.world = new WorldScreen(root, {
      onChoose: ({ center, name }) =>
        void this.requestPlace(
          name === null
            ? { kind: 'position', center, label: t('world.point') }
            : { kind: 'target', target: { center, name, detail: '', precise: false, query: null } },
        ),
      onBack: () => this.openPlaces(this.placeCareer),
      // Un seul tour de serveurs : en cas d'échec, le joueur peut réessayer ou jouer sans attendre.
      fetchDetail: (query, signal) => this.osm.overpass(query, signal, undefined, 1),
    });
    this.loading = new LoadingScreen(root, {
      onCancel: () => this.cancelGeneration(),
      onRetry: () => {
        const id = this.retryCareerId;
        const saved = parseCareerMapId(loadSavedGame()?.snapshot.mapId ?? '');
        if (id) void (saved?.careerId === id ? this.resumeGame() : this.startCareer(id));
        else if (this.lastRequest) void this.requestPlace(this.lastRequest);
      },
      onPlay: () => (this.readyCareer ? this.beginReadyCareer() : this.playReadyPlace()),
      onBack: () => (this.retryCareerId ? this.openCareers() : this.backToPlaces()),
      onImaginary: () => void (this.placeCareer ? this.imaginaryCareer() : this.imaginary()),
    });
    this.endScreen = new EndScreen(root, {
      onNext: (action) => void this.afterEnd(action),
      onHome: () => void this.leaveEndScreen(),
      onRevive: () => void this.revive(),
      onDouble: () => void this.doubleGems(),
      onShare: () => void this.share(),
    });

    attachGestures(canvas, {
      tap: (x, y) => this.onCanvasTap(x, y),
      pan: (dx, dy) => {
        if (this.renderer.panBy(dx, dy)) this.closeMenus();
      },
      zoom: (factor, x, y) => {
        if (this.renderer.zoomAt(factor, x, y)) this.closeMenus();
      },
      end: () => this.renderer.settle(),
    });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('resize', () => this.layout());
    window.visualViewport?.addEventListener('resize', () => this.layout());
    new ResizeObserver(() => this.layout()).observe(root);
    // Pause automatique (et sauvegarde) quand l'application passe en arrière-plan.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      this.pause();
      this.saveCurrentGame();
      this.persist();
      this.feedback.suspend();
    });
    if (options.debug) this.exposeDebugHooks();
    if (this.ads.native) {
      void this.listenBackButton();
      // Fenêtre du système par-dessus le jeu (consentement affiché en retard, volet des notifications).
      // Événement envoyé par MainActivity : la WebView ne donne pas « blur » de façon fiable.
      window.addEventListener('gamecovered', () => this.pause());
    }

    this.layout();
    this.showHome();
    if (!this.progress.settings.storySeen) this.openMenu(this.story);
    this.placesReady = this.initPlaces().catch((error: unknown) => console.warn('Cartes enregistrées illisibles', error));
    // Consentement RGPD au premier lancement (Android).
    void this.ads.prepare();
    requestAnimationFrame(this.frame);
  }

  private get speed(): number {
    return this.config.simulation.speeds[this.progress.settings.speedIndex] ?? 1;
  }

  private loadMap(id: string): GameMap {
    const loaded = loadGameMap(this.config.mapRules, { id });
    if (loaded.fallback) console.warn(`Carte réelle invalide :\n- ${loaded.errors.join('\n- ')}`);
    this.mapFallback = loaded.fallback;
    return loaded.map;
  }

  private createGame(prepSeconds?: number): Game {
    const options = {
      ...(prepSeconds === undefined ? {} : { prepSeconds }),
      bonuses: bonusesFrom(this.progress.upgrades, this.config.progression),
      unlocked: this.unlockedTowers(),
      ...(this.startMoney === undefined ? {} : { startMoney: this.startMoney }),
    };
    if (this.career) return createStageGame(this.map, this.career.entry.progress, this.config, options);
    return new Game(this.map, this.config, { ...options, difficulty: this.difficulty() });
  }

  // --- Difficultés, étoiles et dispositifs à débloquer ---------------------------

  private starsOn(mapId: string): Record<string, number> {
    return this.progress.records[mapId]?.stars ?? {};
  }

  /** Difficulté de la prochaine partie : celle du joueur, si elle est ouverte sur cette carte. */
  private difficulty(): DifficultyConfig {
    return playableDifficulty(this.progress.settings.difficulty, this.starsOn(this.map.id), this.config);
  }

  private pickDifficulty(id: string): void {
    const open = isDifficultyOpen(id, this.starsOn(this.map.id), this.config);
    this.closedDifficulty = open ? null : id;
    if (open) {
      this.progress.settings.difficulty = id;
      this.persist();
      this.game = this.createGame();
    }
    this.refreshHome();
  }

  private difficultyNote(): string {
    const { difficulties, starWaves } = this.config;
    if (this.closedDifficulty) {
      const i = difficulties.findIndex((d) => d.id === this.closedDifficulty);
      return t('home.difficultyClosed', {
        name: t(`difficulty.${this.closedDifficulty}`),
        previous: t(`difficulty.${difficulties[i - 1]!.id}`),
      });
    }
    return t('home.difficultyStars', { waves: starWaves.join(', '), gems: formatNumber(this.difficulty().gems) });
  }

  private unlockedTowers(): string[] {
    return availableTowers(this.progress.towers, this.config.towers);
  }

  /** Dispositifs déjà mérités par les compteurs (mise à jour du jeu, progression importée) : sans annonce. */
  private catchUpTowers(): void {
    this.progress.towers.push(...newTowers(this.progress.stats, this.progress.towers, this.config.towers).map((tower) => tower.id));
  }

  private towerRole(tower: TowerConfig): string {
    return t(`tower.${tower.id}.role`, { slow: Math.round(tower.slow * 100), boost: Math.round((tower.boost ?? 0) * 100) });
  }

  /** Tous les dispositifs, avec ce qu'il reste à faire pour débloquer les autres. */
  private towerSheets(): TowerSheet[] {
    const available = this.unlockedTowers();
    return this.config.towers.map((config) => {
      const { unlock } = config;
      const goal =
        !unlock || available.includes(config.id)
          ? null
          : {
              text: t(`achievement.stat.${unlock.stat}${unlock.goal === 1 ? '.one' : ''}`, { goal: unlock.goal }),
              value: Math.min(unlock.goal, this.progress.stats[unlock.stat]),
              goal: unlock.goal,
            };
      return { config, role: this.towerRole(config), goal };
    });
  }

  private persist(): void {
    saveProgress(this.progress);
  }

  private mapName(id: string): string {
    const career = parseCareerMapId(id);
    if (career) return this.careerEntry(career.careerId)?.name ?? t('career.title');
    if (id === 'villagexpo') return 'Villagexpo';
    if (id === 'fixed-demo') return t('map.fixed.name');
    return this.placeInfos.find((i) => i.mapId === id)?.name ?? (this.map.id === id ? this.map.name : id);
  }

  /**
   * Carte par identifiant : enregistrée dans le cache (lieu, ou carte du jeu
   * dont le joueur a déplacé la base), sinon fournie avec le jeu.
   */
  private async mapById(id: string): Promise<GameMap | null> {
    await this.placesReady;
    const cached = (await this.mapCache?.byMapId(id))?.map;
    if (cached) return cached;
    return BUILT_IN.has(id) ? this.loadMap(id) : null;
  }

  /** Change la carte du jeu (nouvelle partie prête, vue recadrée). */
  private applyMap(map: GameMap): void {
    this.map = map;
    // La carte d'une carrière n'est pas celle de l'accueil.
    if (!this.career) {
      this.progress.settings.mapId = map.id;
      this.persist();
    }
    this.game = this.createGame();
    this.renderer.resetView();
    this.renderer.setMap(map);
  }

  /** Ouvre le cache des cartes, puis la dernière carte choisie si c'est un lieu enregistré. */
  private async initPlaces(): Promise<void> {
    this.mapCache = await openMapCache(this.config.places.cacheMaxMaps);
    this.placeInfos = await this.mapCache.list();
    const wanted = this.progress.settings.mapId;
    const place = await this.mapCache.byMapId(wanted);
    if (place && this.state === 'home') this.applyMap(place.map);
    else if (!place && !BUILT_IN.has(wanted)) {
      this.progress.settings.mapId = this.map.id;
      this.persist();
    }
    if (this.home.visible) this.showHome();
    else if (this.placeScreen.visible) this.refreshPlaces();
  }

  /** Clés des cartes à ne pas oublier (carte en cours, partie sauvegardée). */
  private keptPlaceKeys(): string[] {
    const ids = [this.map.id, this.progress.settings.mapId, loadSavedGame()?.snapshot.mapId];
    return this.placeInfos.filter((i) => ids.includes(i.mapId)).map((i) => i.key);
  }

  /** Cartes proposées : lieux enregistrés (le plus récent d'abord), puis cartes du jeu. */
  private mapChoices(): (MapChoice & { recency: number })[] {
    const record = (id: string) => this.progress.records[id] ?? null;
    const total = this.config.difficulties.length * this.config.starWaves.length;
    const stars = (id: string) => ({ won: countStars(this.starsOn(id)), total });
    // Une carte du jeu à la base déplacée garde sa place parmi les cartes du jeu.
    const places = this.placeInfos.filter((info) => !BUILT_IN.has(info.mapId)).map((info) => ({
      id: info.mapId,
      name: info.name,
      detail: info.imaginary
        ? t('map.imaginaryDetail')
        : info.detail
          ? t('map.placeDetail', { detail: info.detail, radius: info.requestedRadius })
          : t('place.radiusOption', { radius: info.requestedRadius }),
      record: record(info.mapId),
      stars: stars(info.mapId),
      recency: Math.max(info.lastPlayed, info.createdAt),
    }));
    const builtIns = MAP_IDS.map((id, i) => ({
      id,
      name: this.mapName(id),
      detail: t(`map.${id}.detail`),
      record: record(id),
      stars: stars(id),
      recency: (Date.parse(record(id)?.lastPlayed ?? '') || 0) - i,
    }));
    return [...places, ...builtIns];
  }

  // --- Boucle ----------------------------------------------------------------

  private readonly frame = (now: number): void => {
    const seconds = this.lastFrame === null ? 0 : (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    this.realTime += seconds;

    if (this.state === 'playing') {
      const steps = this.loop.advance(seconds, this.speed, (dt) => this.game.step(dt));
      this.effects.update(steps * this.loop.stepSeconds);
      this.handleEvents(this.game.drainEvents());
    }
    if (this.selectedTowerId !== null && !this.towerMenu.isOpen && this.realTime > this.selectionExpiresAt) {
      this.selectedTowerId = null;
    }

    // La carte du monde couvre tout : inutile de dessiner le quartier dessous.
    if (this.world.visible) return void requestAnimationFrame(this.frame);
    this.renderer.advanceTransition(seconds);
    this.hud.update(this.game, this.speed);
    this.updateTutorial();
    this.hud.setZoom(this.renderer.zoom);
    if (this.buildPanel.isOpen) this.buildPanel.updatePrices((id) => this.game.costOf(id), this.game.money);
    if (this.towerMenu.isOpen) this.towerMenu.updateMoney(this.game.money);
    const menuTower = this.towerMenu.towerId === null ? undefined : this.game.getTower(this.towerMenu.towerId);
    this.renderer.render(
      this.game,
      this.loop.alpha,
      {
        selectedSlotId: this.buildPanel.slotId,
        hintSlotId: this.hintSlotId,
        selectedTowerId: this.selectedTowerId,
        nextRange: menuTower ? (this.game.nextLevelStats(menuTower)?.range ?? null) : null,
        pickingBase: this.state === 'pickBase',
        realTime: this.realTime,
      },
      this.effects,
    );
    requestAnimationFrame(this.frame);
  };

  private handleEvents(events: GameEvent[]): void {
    for (const id of recordRobots(this.progress.robots, this.game.enemies, events)) {
      this.progress.stats.robots++;
      this.achievementBanner.pushRobot(id);
    }
    if (events.length === 0) return;
    this.effects.consume(events, (towerId) => this.towerElevation(towerId), this.renderer.baseAnchor);
    this.feedback.consume(events);
    countEvents(this.progress.stats, events, this.game, this.config);
    this.unlockAchievements();
    for (const e of events) {
      if (e.type === 'waveStarted') {
        this.toast.show(t(e.boss ? 'toast.bossWave' : 'toast.waveStarted', { wave: e.wave, name: t(`enemy.${e.boss}.name`) }), e.boss ? 2600 : 1600);
      } else if (e.type === 'waveCleared') {
        this.toast.show(t('toast.waveCleared', { wave: e.wave, bonus: e.bonus }));
        // Sauvegarde automatique à chaque fin de vague.
        this.saveCurrentGame();
        this.persist();
      } else if (e.type === 'breakStarted') {
        this.toast.show(t('toast.break', { seconds: e.seconds }), 3200);
      } else if (e.type === 'enemySplit') {
        if (this.config.enemies.some((c) => c.boss && c.id === e.enemyType)) this.toast.show(t('toast.split', { count: e.count, name: t(`enemy.${e.enemyType}.name`) }));
      } else if (e.type === 'gameOver') {
        this.onGameOver();
      }
    }
  }

  /** Hauteur (m) du support d'une tourelle, pour que ses effets partent du toit. */
  private towerElevation(towerId: number): number {
    const tower = this.game.getTower(towerId);
    const slot = tower && this.game.slot(tower.slotId);
    return slot?.elevation ?? 0;
  }

  /** Succès atteints : gemmes versées tout de suite, annonce discrète. */
  private unlockAchievements(): void {
    // Un nouveau dispositif sert tout de suite, dans la partie en cours.
    for (const tower of newTowers(this.progress.stats, this.progress.towers, this.config.towers)) {
      this.progress.towers.push(tower.id);
      this.game.unlock(tower.id);
      this.gameTowers.push(tower.id);
      this.achievementBanner.pushTower(tower.id);
      this.feedback.play('achievement');
      this.persist();
    }
    const unlocked = newlyUnlocked(this.progress.stats, this.progress.achievements, this.config.achievements);
    if (unlocked.length === 0) return;
    for (const a of unlocked) {
      this.progress.achievements.push(a.id);
      this.progress.gems += a.gems;
    }
    this.gameAchievements.push(...unlocked);
    this.persist();
    this.achievementBanner.push(unlocked);
    this.feedback.play('achievement');
  }

  // --- Tutoriel --------------------------------------------------------------

  /** Consigne du moment, d'après ce que le joueur a déjà fait. */
  private updateTutorial(): void {
    if (!this.tutorial) return;
    const step =
      this.state === 'playing'
        ? coachStep({ towers: this.game.towers.length, menuOpen: this.buildPanel.isOpen, wavesLaunched: this.game.wavesLaunched })
        : null;
    if (this.state === 'playing' && step === null) return this.endTutorial();
    this.coach.show(step);
    this.root.classList.toggle('tutoring', step !== null);
    this.hud.setWaveHint(step === 'launchWave');
    this.hintSlotId = step === 'pickRoof' ? (this.slotNearBase(HINT_MIN_DISTANCE, true)?.id ?? null) : null;
  }

  private endTutorial(): void {
    this.tutorial = false;
    this.hintSlotId = null;
    this.coach.show(null);
    this.root.classList.remove('tutoring');
    this.hud.setWaveHint(false);
    this.progress.settings.tutorialDone = true;
    this.persist();
    this.showZoomHint();
  }

  /** Une seule fois : rappeler qu'on peut zoomer et déplacer la carte. */
  private showZoomHint(): void {
    if (this.state !== 'playing' || readJSON<boolean>(ZOOM_HINT_KEY, false)) return;
    writeJSON(ZOOM_HINT_KEY, true);
    this.toast.show(t('help.zoomHint'), 4500);
  }

  /** Emplacement libre le plus proche de la base : tous les robots y passent. */
  private slotNearBase(minDistance = 0, visible = false): TowerSlot | undefined {
    const base = this.game.map.base;
    const distance = (s: TowerSlot) => Math.hypot(s.x - base.x, s.y - base.y);
    return this.game.map.slots
      .filter((slot) => !this.game.towerAt(slot.id) && distance(slot) >= minDistance && !(visible && this.renderer.behindGauge(slot)))
      .reduce<TowerSlot | undefined>((best, s) => (best && distance(best) <= distance(s) ? best : s), undefined);
  }

  // --- Écran allumé ------------------------------------------------------------

  /** En partie, l'écran ne s'éteint pas (on regarde souvent sans toucher). */
  private async keepAwake(on: boolean): Promise<void> {
    try {
      if (!on) {
        await this.wakeLock?.release();
        this.wakeLock = null;
      } else if (!this.wakeLock || this.wakeLock.released) {
        this.wakeLock = (await navigator.wakeLock?.request('screen')) ?? null;
      }
    } catch {
      // Refusé (batterie faible) ou indisponible : l'écran suit les réglages du téléphone.
    }
  }

  // --- Accueil et menus --------------------------------------------------------

  private hideOverlays(): void {
    const screens = [this.home, this.upgrades, this.achievements, this.careers, this.bonus, this.settings, this.help, this.bestiary, this.story, this.placeScreen, this.loading, this.pauseScreen, this.endScreen];
    for (const screen of screens) {
      screen.hide();
    }
    this.world.hide();
  }

  private showHome(): void {
    if (this.endTimer) clearTimeout(this.endTimer);
    this.endTimer = null;
    this.state = 'home';
    this.root.classList.add('at-home');
    this.coach.show(null);
    this.hintSlotId = null;
    void this.keepAwake(false);
    this.closeMenus();
    this.toast.hide();
    this.hideOverlays();
    this.leaveCareer();
    this.closedDifficulty = null;
    this.refreshHome();
    this.home.show();
  }

  private refreshHome(): void {
    const saved = loadSavedGame();
    const savedId = saved?.snapshot.mapId ?? '';
    const savedCareer = parseCareerMapId(savedId);
    const savedKnown = (savedCareer && this.careerEntry(savedCareer.careerId)) || BUILT_IN.has(savedId) || this.placeInfos.some((i) => i.mapId === savedId);
    // Cartes récentes : la carte choisie, puis les plus récemment utilisées.
    const choices = this.mapChoices();
    const selected = choices.filter((c) => c.id === this.map.id);
    const others = choices.filter((c) => c.id !== this.map.id).sort((a, b) => b.recency - a.recency);
    const stars = this.starsOn(this.map.id);
    const career = this.careerList().find((c) => c.progress.stage < c.radii.length);
    this.home.update({
      maps: [...selected, ...others].slice(0, HOME_MAPS),
      selectedMapId: this.map.id,
      difficulties: this.config.difficulties.map((d) => ({
        id: d.id,
        name: t(`difficulty.${d.id}`),
        stars: stars[d.id] ?? 0,
        total: this.config.starWaves.length,
        open: isDifficultyOpen(d.id, stars, this.config),
      })),
      difficulty: this.difficulty().id,
      difficultyNote: this.difficultyNote(),
      career: career ? { name: career.name, stage: career.progress.stage + 1, total: career.radii.length } : null,
      gems: this.progress.gems,
      daily: {
        gems: this.config.ads.dailyGems,
        // À la toute première visite, on découvre le jeu avant de parler de pub.
        left: this.progress.stats.games > 0 ? dailyGemsLeft(this.progress.ads, Date.now(), this.config.ads.dailyGemsMax) : 0,
      },
      achievements: { done: this.achievementsDone(), total: this.config.achievements.length },
      robots: { seen: Object.keys(this.progress.robots).length, total: this.config.enemies.length },
      saved: saved && savedKnown ? { mapName: this.mapName(savedId), wave: saved.snapshot.wavesLaunched } : null,
      debugMoney: this.startMoney ?? null,
      fallback: this.mapFallback,
    });
  }

  private openMenu(screen: { show(): void }, refresh?: () => void): void {
    this.hideOverlays();
    refresh?.();
    screen.show();
  }

  private async selectMap(id: string): Promise<void> {
    if (id !== this.map.id) {
      const map = await this.mapById(id);
      if (!map) {
        this.toast.show(t('toast.mapMissing'));
        this.placeInfos = (await this.mapCache?.list()) ?? [];
        return this.placeScreen.visible ? this.refreshPlaces() : this.showHome();
      }
      this.applyMap(map);
    }
    this.showHome();
  }

  private achievementsDone(): number {
    return this.config.achievements.filter((a) => this.progress.achievements.includes(a.id)).length;
  }

  private refreshAchievements(): void {
    this.achievements.update(achievementProgress(this.progress.stats, this.progress.achievements, this.config.achievements));
  }

  private toggleSetting(id: 'sound' | 'vibration', on: boolean): void {
    this.progress.settings[id] = on;
    this.feedback[id] = on;
    this.persist();
    // On entend ou on sent tout de suite le réglage.
    if (id === 'sound') {
      if (on) this.feedback.play('reward');
      else this.feedback.suspend();
    } else this.feedback.vibrate(30);
  }

  private refreshUpgrades(): void {
    const views: UpgradeView[] = this.config.progression.upgrades.map((u) => {
      const state = canBuy(u, this.progress.upgrades, this.progress.gems);
      const effect = ['credits', 'offert', 'solidite'].includes(u.id) ? u.effect : Math.round(u.effect * 100);
      return {
        id: u.id,
        name: t(`upgrade.${u.id}.name`),
        description: t(`upgrade.${u.id}.desc`, { effect }),
        level: levelOf(this.progress.upgrades, u.id),
        maxLevel: u.maxLevel,
        cost: nextCost(u, this.progress.upgrades),
        state,
        requires:
          state === 'locked' && u.requires
            ? t('upgrades.requires', { name: t(`upgrade.${u.requires.id}.name`), level: u.requires.level })
            : null,
      };
    });
    this.upgrades.update(this.progress.gems, views);
  }

  private buyUpgrade(id: string): void {
    const bought = buyUpgrade(id, this.progress.upgrades, this.progress.gems, this.config.progression);
    if (!bought) return;
    this.progress = { ...this.progress, upgrades: bought.levels, gems: bought.gems };
    this.persist();
    this.game = this.createGame();
    this.refreshUpgrades();
  }

  private importCode(code: string): boolean {
    const imported = importProgress(code, this.progress);
    if (!imported) return false;
    this.progress = imported;
    this.catchUpTowers();
    this.persist();
    this.game = this.createGame();
    return true;
  }

  private resetProgress(): void {
    const settings = this.progress.settings;
    for (const c of this.progress.careers) void this.mapCache?.removeCareer(c.id);
    this.progress = { ...defaultProgress(), settings };
    this.persist();
    clearSavedGame();
    this.game = this.createGame();
  }

  // --- Lieux : adresse, position, génération ------------------------------------

  private openPlaces(career: boolean): void {
    this.placeCareer = career;
    this.fromWorld = false;
    this.readyCareer = null;
    this.generation?.abort();
    this.generation = null;
    this.refreshServers();
    this.hideOverlays();
    this.refreshPlaces();
    this.placeScreen.show();
  }

  /** Liste des serveurs de cartes, relue une fois par session sur le site du jeu. */
  private refreshServers(): void {
    if (this.serversRequested) return;
    this.serversRequested = true;
    void fetchServers(createHttp(pkg.version), `${SHARE_URL}servers.json`).then((servers) => {
      this.osm.servers = servers;
    });
  }

  private refreshPlaces(): void {
    this.placeScreen.update({
      career: this.placeCareer,
      radius: this.placeRadius,
      radii: this.config.places.radii,
      busy: this.placeBusy,
      message: this.placeMessage,
      results: this.placeResults.map((r) => ({
        name: r.name,
        detail: r.detail,
        note: r.numberMissing ? t('place.numberMissing') : null,
      })),
      saved: this.mapChoices(),
      selectedMapId: this.map.id,
      volatileCache: this.mapCache !== null && !this.mapCache.persistent,
    });
  }

  /** Message d'erreur lisible pour le joueur. */
  private placeError(error: unknown): string {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (error instanceof OsmError) {
      if (error.code === 'notFound') return t('place.notFound');
      if (offline) return t('place.offline');
      if (error.code === 'overpass') return t('loading.errorOverpass');
      if (error.code === 'network') return t('loading.errorNetwork');
    }
    return t('loading.errorOther', { error: error instanceof Error ? error.message : String(error) });
  }

  private async searchPlace(query: string): Promise<void> {
    if (this.placeBusy) return;
    this.placeBusy = 'search';
    this.placeMessage = null;
    this.placeResults = [];
    this.refreshPlaces();
    try {
      this.placeResults = await this.osm.search(query, new AbortController().signal);
    } catch (error) {
      const notFound = error instanceof OsmError && error.code === 'notFound';
      this.placeMessage = {
        text: notFound ? t('place.notFound') : navigator.onLine === false ? t('place.offline') : t('place.network'),
        error: true,
      };
    }
    this.placeBusy = null;
    this.refreshPlaces();
  }

  /** Position GPS, demandée seulement à l'appui sur « Ma position ». */
  private async locate(): Promise<void> {
    if (this.placeBusy) return;
    if (!navigator.geolocation) {
      this.placeMessage = { text: t('place.gpsUnavailable'), error: true };
      return this.refreshPlaces();
    }
    this.placeBusy = 'locate';
    this.placeMessage = null;
    this.refreshPlaces();
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 15000, maximumAge: 60000 }),
      );
      this.placeBusy = null;
      await this.requestPlace({ kind: 'position', center: { lat: position.coords.latitude, lon: position.coords.longitude } });
    } catch (error) {
      const denied = typeof error === 'object' && error !== null && (error as GeolocationPositionError).code === 1;
      this.placeBusy = null;
      this.placeMessage = { text: denied ? t('place.gpsDenied') : t('place.gpsUnavailable'), error: true };
      this.refreshPlaces();
    }
  }

  /** Forme des nouvelles cartes : celle de la zone visible de cet écran. */
  private get aspect(): number | undefined {
    return screenAspect(this.view.width, this.view.height, this.config);
  }

  private mapWorker(): MapWorker {
    this.worker ??= createMapWorker(this.config);
    return this.worker;
  }

  private cancelGeneration(): void {
    if (!this.generation) return;
    this.generation.abort();
    this.generation = null;
    if (this.retryCareerId) return this.openCareers();
    this.backToPlaces();
  }

  /** Retour au choix du lieu, là où le joueur en était. */
  private backToPlaces(): void {
    if (this.fromWorld) this.openWorld();
    else this.openPlaces(this.placeCareer);
  }

  private openWorld(): void {
    this.readyCareer = null;
    this.refreshServers();
    this.hideOverlays();
    this.fromWorld = true;
    const zone = playZone(this.config, this.placeCareer ? this.config.career.stages[0]!.radius : this.placeRadius, this.aspect);
    void this.world.show({ width: zone.maxX - zone.minX, height: zone.maxY - zone.minY });
  }

  private requestPlace(request: PlaceRequest): Promise<void> {
    return this.placeCareer ? this.newCareerAt(request) : this.generate(request);
  }

  /** Lieu demandé ; pour la position du joueur, son nom est cherché d'abord. */
  private async resolveTarget(request: PlaceRequest, signal: AbortSignal): Promise<PlaceTarget> {
    if (request.kind === 'target') return request.target;
    this.loading.setStep('name', 'active');
    const named = await this.osm.reverse(request.center, signal).catch((error: unknown) => {
      if (signal.aborted) throw error;
      return null;
    });
    return (
      named ?? {
        center: request.center,
        name: request.label ?? t('place.myPositionName'),
        detail: `${request.center.lat.toFixed(4)}, ${request.center.lon.toFixed(4)}`,
        precise: false,
        query: null,
      }
    );
  }

  /** Carte d'un lieu : depuis le cache si elle y est, sinon téléchargée et construite. */
  private async generate(request: PlaceRequest): Promise<void> {
    this.generation?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    this.generation = controller;
    this.lastRequest = request;
    const radius = this.placeRadius;
    const { aspect } = this;
    const steps = [
      ...(request.kind === 'position' ? [{ id: 'name', label: t('loading.name') }] : []),
      { id: 'download', label: t('loading.download') },
      { id: 'build', label: t('loading.build') },
    ];
    this.hideOverlays();
    const title = request.kind === 'target' ? request.target.name : (request.label ?? t('place.myPositionName'));
    this.loading.start(title, steps);
    try {
      const target = await this.resolveTarget(request, signal);

      const cached = await this.mapCache?.get(placeKey(target.center, radius, aspect));
      if (cached && cached.info.version === PLACE_MAP_VERSION) {
        this.generation = null;
        return this.showReady(cached, target, { cached: true, fallback: false });
      }
      const outcome = await generatePlaceMap(target, radius, {
        config: this.config,
        signal,
        ...(aspect === undefined ? {} : { aspect }),
        build: this.mapWorker().build,
        overpass: (query, s) => this.osm.overpass(query, s, (p) => this.showDownload(p)),
        onProgress: (p) => {
          if (p.step === 'download') {
            this.loading.setStep('download', 'active', p.enlarged ? t('loading.enlarge', { radius: p.radius }) : t('loading.download'));
          } else if (p.step === 'build') this.loading.setStep('build', 'active');
          else this.loading.setStep('fallback', 'active', t('loading.fallback'));
        },
      });
      if (signal.aborted) return;
      this.generation = null;
      if (this.mapCache) {
        await this.mapCache.save(outcome.place, this.keptPlaceKeys());
        this.placeInfos = await this.mapCache.list();
      }
      this.showReady(outcome.place, target, { cached: false, fallback: outcome.fallbackReason !== null });
    } catch (error) {
      if (signal.aborted) return;
      this.generation = null;
      console.warn('Carte non créée', error);
      this.loading.showError(this.placeError(error), !(error instanceof OsmError && error.code === 'notFound'));
    }
  }

  /** Aperçu du tracé et « Jouer ici ». */
  private showReady(place: PlaceMap, target: PlaceTarget | null, how: ReadyHow): void {
    this.readyCareer = null;
    this.readyPlace = place;
    const info = place.info;
    const notes: string[] = [];
    if (how.fallback) notes.push(t('loading.fallbackNote'));
    if (how.cached) notes.push(t('loading.cached'));
    if (!info.imaginary && info.radius > info.requestedRadius) notes.push(t('loading.enlarged', { radius: info.radius }));
    if (info.baseChosen) notes.push(t('loading.baseChosen'));
    else if (!info.imaginary && target?.numberMissing) notes.push(t('loading.numberMissing'));
    else if (!info.imaginary && target?.precise) notes.push(t(info.baseAtAddress ? 'loading.baseAtAddress' : 'loading.noBuildingAtAddress'));
    this.hideOverlays();
    this.loading.showResult({
      map: place.map,
      title: info.name,
      stats: t('loading.stats', {
        entries: info.entries,
        routes: info.routes,
        length: info.averageRouteLength,
        slots: info.slots,
      }),
      notes,
      osm: !info.imaginary,
    });
  }

  /** Étape « Téléchargement » : serveur de secours, pause avant un nouveau tour. */
  private showDownload(p: OverpassProgress): void {
    if (p.kind === 'pause') {
      this.loading.setStep('download', 'active', t('loading.pause', { seconds: p.seconds }));
    } else if (p.round > 0) {
      this.loading.setStep('download', 'active', t('loading.mirrorRetry', { n: p.attempt + 1 }));
    } else if (p.attempt > 0) {
      this.loading.setStep('download', 'active', t('loading.mirror', { n: p.attempt }));
    }
  }

  // --- Choisir ou déplacer la base sur la carte ------------------------------------

  /**
   * Mode « Choisir la base » : la carte en plein écran, zoomable. Le joueur
   * touche le bâtiment à protéger autant de fois qu'il veut (les itinéraires
   * suivent), puis « Commencer ici ». Ouvert au début de chaque partie, et en
   * partie avant la première vague ou depuis la pause (la partie recommence).
   */
  private startPickBase(from: PickFrom): void {
    if (this.career && from !== 'start') return;
    this.pick = { from, heldGame: this.game, moved: null, busy: false, openedAt: performance.now() };
    this.hideOverlays();
    this.closeMenus();
    this.selectedTowerId = null;
    this.hintSlotId = null;
    this.state = 'pickBase';
    this.root.classList.add('picking');
    this.root.classList.remove('at-home');
    this.showPickMap(this.map);
    this.pickBanner.show();
  }

  /** Partie provisoire sur la carte à l'essai : le rendu montre ses entrées et ses itinéraires. */
  private showPickMap(map: GameMap): void {
    this.game = new Game(map, this.config);
    this.renderer.setMap(map);
  }

  /** Quitte le mode sans rien changer : retour à l'accueil, à la partie ou à la pause. */
  private cancelPickBase(): void {
    const { pick } = this;
    if (this.state !== 'pickBase' || !pick) return;
    this.closePick();
    this.game = pick.heldGame;
    this.renderer.setMap(this.map);
    if (pick.from === 'start') {
      this.renderer.resetView();
      this.renderer.setMap(this.map);
      if (this.career) this.openCareers();
      else this.showHome();
    } else if (pick.from === 'pause') {
      this.state = 'paused';
      this.pauseScreen.show();
    } else this.state = 'playing';
  }

  private closePick(): void {
    this.pick = null;
    this.pickBanner.hide();
    this.toast.hide();
    this.root.classList.remove('picking');
  }

  private pickBaseAt(x: number, y: number): void {
    const { pick } = this;
    if (!pick || pick.busy || performance.now() - pick.openedAt < PICK_GRACE_MS) return;
    const map = pick.moved?.map ?? this.map;
    const building = this.renderer.buildingAt(x, y);
    if (!building) return this.toast.show(t('pick.noBuilding'), 2200);
    if (building.id === map.baseBuildingId) return this.toast.show(t('pick.already'), 2200);
    if (building.kind === 'annex') return this.toast.show(t('pick.annex'), 2600);
    void this.tryBase(pick, building.id);
  }

  /** Refait la carte avec la base sur ce bâtiment (sans réseau) et la montre ; rien n'est encore enregistré. */
  private async tryBase(pick: PickSession, buildingId: number): Promise<void> {
    pick.busy = true;
    this.pickBanner.setBusy(true);
    this.toast.show(t('pick.building'), 4000);
    // Toujours à partir de la carte de départ : elle garde toutes les rues.
    const moved = await this.mapWorker().moveBase(this.map, buildingId);
    if (this.pick !== pick) return; // annulé entre-temps
    pick.busy = false;
    this.pickBanner.setBusy(false);
    if (!moved) return this.toast.show(t('pick.refused'), 3000);
    this.toast.hide();
    pick.moved = moved;
    this.showPickMap(moved.map);
    this.pickBanner.setMoved(true);
  }

  /** « Commencer ici » : la partie démarre autour de la base montrée. */
  private async confirmPick(): Promise<void> {
    const { pick } = this;
    if (this.state !== 'pickBase' || !pick || pick.busy) return;
    const { moved, from } = pick;
    // Base inchangée en pleine partie : elle continue, rien n'est perdu.
    if (!moved && from !== 'start') return this.cancelPickBase();
    if (moved) {
      pick.busy = true;
      this.pickBanner.setBusy(true);
      const ready = this.career ? await this.moveCareerBase(this.career, moved.map.baseBuildingId!) : (await this.saveMovedMap(moved)).map;
      if (this.pick !== pick) return;
      if (!ready) {
        pick.busy = false;
        this.pickBanner.setBusy(false);
        return this.toast.show(t('pick.refused'), 3000);
      }
      this.closePick();
      this.applyMap(ready);
    } else {
      this.closePick();
      this.renderer.resetView();
      this.renderer.setMap(this.map);
    }
    this.startNewGame();
    if (moved && from !== 'start') this.toast.show(t('toast.baseMoved'), 2600);
  }

  /** Carrière qui commence : toutes ses étapes sont refaites autour de la base choisie. */
  private async moveCareerBase(career: { entry: CareerEntry; maps: CareerMaps }, buildingId: number): Promise<GameMap | null> {
    this.toast.show(t('pick.career'), 20_000);
    const result = await this.mapWorker().moveCareerBase(career.maps, buildingId);
    if (!result.ok) return null;
    career.maps = result.career;
    career.entry.radii = result.career.stages.map((s) => s.radius);
    this.persist();
    await this.mapCache?.saveCareer(result.career);
    return result.career.stages[0]!.map;
  }

  /**
   * Garde la carte à la base déplacée : un lieu remplace son ancienne version ;
   * pour une carte fournie avec le jeu, c'est une version personnelle (même identifiant).
   */
  private async saveMovedMap(moved: MovedBase): Promise<PlaceMap> {
    const known = this.placeInfos.find((i) => i.mapId === moved.map.id);
    const place: PlaceMap = { info: withMovedBase(known ?? this.builtInInfo(moved.map), moved.report), map: moved.map };
    if (this.mapCache) {
      await this.mapCache.save(place, this.keptPlaceKeys());
      this.placeInfos = await this.mapCache.list();
    }
    return place;
  }

  /** Description d'une carte du jeu (Villagexpo, démo) dont le joueur déplace la base. */
  private builtInInfo(map: GameMap): PlaceMapInfo {
    const now = Date.now();
    const radius = this.config.places.defaultRadius;
    return {
      version: PLACE_MAP_VERSION,
      key: `base:${map.id}`,
      mapId: map.id,
      name: this.mapName(map.id),
      detail: '',
      center: null,
      requestedRadius: radius,
      radius,
      imaginary: false,
      createdAt: now,
      lastPlayed: now,
      averageRouteLength: 0,
      routes: 0,
      entries: 0,
      slots: 0,
      baseAtAddress: false,
      osmDate: null,
    };
  }

  private playReadyPlace(): void {
    const place = this.readyPlace;
    if (!place) return;
    this.readyPlace = null;
    this.applyMap(place.map);
    this.startPickBase('start');
  }

  /** Quartier imaginaire, sans réseau (hors connexion, ou pour le plaisir). */
  private async imaginary(): Promise<void> {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    const place = imaginaryMap(seed, this.placeRadius, t('place.imaginaryName', { n: seed % 1000 }), this.config, Date.now(), this.aspect);
    if (this.mapCache) {
      await this.mapCache.save(place, this.keptPlaceKeys());
      this.placeInfos = await this.mapCache.list();
    }
    this.showReady(place, null, { cached: false, fallback: false });
  }

  // --- Carrière ------------------------------------------------------------------

  private careerEntry(id: string): CareerEntry | undefined {
    return this.progress.careers.find((c) => c.id === id);
  }

  /** Carrières, la plus récemment jouée d'abord. */
  private careerList(): CareerEntry[] {
    return [...this.progress.careers].sort((a, b) => b.lastPlayed - a.lastPlayed);
  }

  private openCareers(): void {
    this.retryCareerId = null;
    this.leaveCareer();
    this.state = 'home';
    this.root.classList.add('at-home');
    this.openMenu(this.careers, () => this.refreshCareers());
  }

  private refreshCareers(): void {
    this.careers.update(
      this.careerList().map((c) => ({
        id: c.id,
        name: c.name,
        detail: c.detail,
        radii: c.radii,
        stage: c.progress.stage,
        towers: c.progress.towers.length,
        help: retryHelp(c.progress, this.config),
      })),
      this.config.career.maxSaved,
    );
  }

  private deleteCareer(id: string): void {
    this.progress.careers = this.progress.careers.filter((c) => c.id !== id);
    this.persist();
    const saved = parseCareerMapId(loadSavedGame()?.snapshot.mapId ?? '');
    if (saved?.careerId === id) clearSavedGame();
    void this.mapCache?.removeCareer(id);
    this.refreshCareers();
  }

  /** Télécharge et construit les cartes d'un lieu, de la plus petite à la plus grande. */
  private async newCareerAt(request: PlaceRequest): Promise<void> {
    this.retryCareerId = null;
    this.lastRequest = request;
    const title = request.kind === 'target' ? request.target.name : (request.label ?? t('place.myPositionName'));
    await this.runCareer(title, request.kind === 'position', async (signal) => {
      const target = await this.resolveTarget(request, signal);
      const id = careerIdOf(target.center, 0);
      if (this.careerEntry(id)) {
        this.openCareers();
        this.toast.show(t('career.exists'));
        return;
      }
      const maps = await this.careerMaps(target, signal);
      if (signal.aborted) return;
      if (maps) return this.showCareerReady(this.careerOf(maps, target.name, target.detail, target.center, 0, target.precise), maps, false);
      // Pas assez de rues ici : quartier imaginaire du même nom.
      this.loading.setStep('fallback', 'active', t('loading.fallback'));
      await this.buildImaginaryCareer(target.name, true, signal);
    });
  }

  private async imaginaryCareer(): Promise<void> {
    await this.runCareer(t('career.new'), false, (signal) => this.buildImaginaryCareer(null, false, signal), false);
  }

  private get careerShape(): { aspect?: number } {
    const { aspect } = this;
    return aspect === undefined ? {} : { aspect };
  }

  private async buildImaginaryCareer(name: string | null, fallback: boolean, signal: AbortSignal): Promise<void> {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    const label = name ?? t('place.imaginaryName', { n: seed % 1000 });
    const maps = await this.buildCareerMaps({ kind: 'imaginary', id: careerIdOf(null, seed), name: label, seed, ...this.careerShape }, signal);
    if (signal.aborted) return;
    if (!maps) throw new Error('quartier imaginaire injouable');
    this.showCareerReady(this.careerOf(maps, label, t('map.imaginaryDetail'), null, seed, false), maps, fallback);
  }

  /** Écran de chargement autour d'une construction de carrière (annulation, erreurs). */
  private async runCareer(
    title: string,
    withName: boolean,
    work: (signal: AbortSignal) => Promise<void>,
    download = true,
  ): Promise<void> {
    this.generation?.abort();
    const controller = new AbortController();
    this.generation = controller;
    this.hideOverlays();
    this.loading.start(title, [
      ...(withName ? [{ id: 'name', label: t('loading.name') }] : []),
      ...(download ? [{ id: 'download', label: t('loading.download') }] : []),
      { id: 'build', label: t('loading.build') },
    ]);
    try {
      await work(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      console.warn('Carrière non créée', error);
      this.loading.showError(this.placeError(error), !(error instanceof OsmError && error.code === 'notFound'));
    } finally {
      if (this.generation === controller) this.generation = null;
    }
  }

  /** Un seul téléchargement, au plus grand rayon ; null si le lieu ne donne pas assez d'étapes jouables. */
  private async careerMaps(target: PlaceTarget, signal: AbortSignal): Promise<CareerMaps | null> {
    const place = careerPlace(target, this.config, this.aspect);
    this.loading.setStep('download', 'active');
    const responseText = await this.osm.overpass(placeQuery(place, this.config), signal, (p) => this.showDownload(p));
    if (signal.aborted) return null;
    return this.buildCareerMaps({ kind: 'place', id: place.id, place, responseText }, signal);
  }

  private async buildCareerMaps(request: CareerRequest, signal: AbortSignal): Promise<CareerMaps | null> {
    this.loading.setStep('build', 'active');
    const result = await this.mapWorker().buildCareer(request, (done, total) => {
      if (!signal.aborted) this.loading.setStep('build', 'active', t('career.build', { stage: done + 1, total }));
    });
    if (signal.aborted) return null;
    if (!result.ok) {
      console.warn('Carrière injouable ici :', result.error);
      return null;
    }
    await this.placesReady;
    await this.mapCache?.saveCareer(result.career);
    return result.career;
  }

  private careerOf(maps: CareerMaps, name: string, detail: string, center: LatLon | null, seed: number, precise: boolean): CareerEntry {
    const radii = maps.stages.map((s) => s.radius);
    return { id: maps.id, name, detail, center, seed, precise, radii, lastPlayed: Date.now(), progress: newCareer() };
  }

  /** Aperçu de la plus grande carte, avec la frise des étapes. */
  private showCareerReady(entry: CareerEntry, maps: CareerMaps, fallback: boolean): void {
    this.readyPlace = null;
    this.readyCareer = entry;
    this.hideOverlays();
    this.loading.showResult({
      map: maps.stages.at(-1)!.map,
      title: entry.name,
      stats: t('career.ready', { count: entry.radii.length, from: entry.radii[0]!, to: entry.radii.at(-1)! }),
      notes: fallback ? [t('career.fallbackNote')] : [],
      osm: entry.center !== null,
      playLabel: t('career.start'),
      extra: stageTrack(entry.radii, 0),
    });
  }

  private beginReadyCareer(): void {
    const entry = this.readyCareer;
    if (!entry) return;
    this.readyCareer = null;
    if (!this.careerEntry(entry.id)) this.progress.careers.push(entry);
    this.persist();
    void this.startCareer(entry.id);
  }

  /** Cartes gardées sur l'appareil, ou refaites (nouvel appareil, cache vidé, nouvelle version du jeu). */
  private async loadCareerMaps(entry: CareerEntry, resuming: boolean): Promise<CareerMaps | null> {
    await this.placesReady;
    const kept = await this.mapCache?.career(entry.id);
    if (kept) {
      // Cartes d'avant la version 1.2, toujours en portrait : refaites si l'écran est large et le réseau présent.
      const narrow = kept.version < CAREER_MAP_VERSION && this.aspect !== undefined;
      if (resuming || !narrow || navigator.onLine === false) return kept;
    }
    let maps: CareerMaps | null = null;
    let cancelled = false;
    await this.runCareer(entry.name, false, async (signal) => {
      this.toast.show(t(kept ? 'career.widen' : 'career.rebuild'), 3000);
      const { center, seed, name, detail, precise } = entry;
      maps = center
        ? await this.careerMaps({ center, name, detail, precise, query: null }, signal)
        : await this.buildCareerMaps({ kind: 'imaginary', id: entry.id, name, seed, ...this.careerShape }, signal);
      cancelled = signal.aborted;
      if (!maps && !cancelled) throw new Error('carte injouable');
    }, entry.center !== null);
    // Pas de réseau : l'ancienne forme de la carte reste jouable.
    return maps ?? (cancelled ? null : (kept ?? null));
  }

  /** Prépare l'étape en cours d'une carrière ; faux si ses cartes manquent. */
  private async enterCareer(id: string, stage?: number): Promise<boolean> {
    const entry = this.careerEntry(id);
    if (!entry) return false;
    this.placeCareer = true;
    // « Réessayer » après une erreur de réseau relance cette carrière, pas la dernière recherche.
    this.lastRequest = null;
    this.retryCareerId = id;
    const maps = await this.loadCareerMaps(entry, stage !== undefined);
    if (!maps) return false;
    this.retryCareerId = null;
    entry.radii = maps.stages.map((s) => s.radius);
    const map = maps.stages[Math.min(stage ?? entry.progress.stage, maps.stages.length - 1)]!.map;
    this.homeMap ??= this.map;
    this.career = { entry, maps };
    this.applyMap(map);
    return true;
  }

  private async startCareer(id: string): Promise<void> {
    if (!(await this.enterCareer(id))) return;
    // Carrière neuve : le joueur choisit sa base ; ensuite les étapes en dépendent.
    const progress = this.careerEntry(id)?.progress;
    const fresh = progress !== undefined && progress.stage === 0 && progress.towers.length === 0 && progress.failures === 0;
    if (fresh) this.startPickBase('start');
    else this.startNewGame();
  }

  /** Étape suivante : la carte s'agrandit autour de la base, la vue part de l'ancienne et dézoome. */
  private growCareer(): void {
    const career = this.career;
    if (!career) return;
    const { stage } = career.entry.progress;
    const next = career.maps.stages[stage];
    if (!next) return this.openCareers();
    const old = this.map.bounds;
    this.applyMap(next.map);
    this.startNewGame();
    this.renderer.growFrom(old);
    this.toast.show(t('career.grow', { stage: stage + 1, radius: next.radius }), 3200);
  }

  /** Retour aux cartes de l'accueil. */
  private leaveCareer(): void {
    this.career = null;
    const map = this.homeMap;
    this.homeMap = null;
    if (map) this.applyMap(map);
  }

  /** Étape finie : avancement enregistré ; renvoie les gemmes gagnées en plus du score. */
  private recordStage(career: { entry: CareerEntry; maps: CareerMaps }): number {
    const { entry } = career;
    const game = this.game;
    if (game.endless) return 0;
    if (game.phase === 'victory') {
      const { gems } = stageRules(entry.progress.stage, this.config);
      entry.progress = afterSuccess(entry.progress, game);
      this.progress.stats.careerStages++;
      // Une étape réussie vaut une étoile.
      this.progress.stats.stars++;
      return gems;
    }
    if (!this.failureCounted) entry.progress = afterFailure(entry.progress);
    this.failureCounted = true;
    return 0;
  }

  // --- Parties -----------------------------------------------------------------

  private beginPlaying(game: Game): void {
    this.game = game;
    this.gemsAwarded = 0;
    this.starGems = 0;
    this.failureCounted = false;
    this.openedDifficulty = null;
    this.gameTowers = [];
    this.recorded = false;
    this.doubled = false;
    this.loop.reset();
    this.effects.clear();
    this.closeMenus();
    this.toast.hide();
    this.selectedTowerId = null;
    this.hideOverlays();
    this.state = 'playing';
    this.root.classList.remove('at-home');
    this.newRecord = false;
    this.gameAchievements = [];
    this.adsWatched = 0;
    // La publicité prévue après cette partie a le temps de se charger pendant qu'on joue.
    if (this.progress.ads.gamesSinceAd + 1 >= this.config.ads.interstitialEveryGames) this.ads.prepareInterstitial();
    void this.keepAwake(true);
    this.tutorial = !this.progress.settings.tutorialDone && game.wavesLaunched === 0;
    if (!this.tutorial) this.showZoomHint();
    const info = this.placeInfos.find((i) => i.mapId === game.map.id);
    if (this.career) {
      this.career.entry.lastPlayed = Date.now();
      this.persist();
    }
    if (info && this.mapCache) {
      const cache = this.mapCache;
      void cache.touch(info.key, Date.now()).then(async () => {
        this.placeInfos = await cache.list();
      });
    }
  }

  private startNewGame(): void {
    if (this.endTimer) clearTimeout(this.endTimer);
    this.endTimer = null;
    clearSavedGame();
    const first = !this.progress.settings.tutorialDone;
    this.beginPlaying(this.createGame(first ? this.config.waves.firstGamePrepSeconds : undefined));
  }

  private async resumeGame(): Promise<void> {
    const saved = loadSavedGame();
    if (!saved) return this.startNewGame();
    try {
      const { snapshot, awarded } = saved;
      const career = parseCareerMapId(snapshot.mapId);
      if (career) {
        // Cartes à refaire et réseau absent : l'écran de chargement le dit, la sauvegarde reste.
        if (!(await this.enterCareer(career.careerId, career.stage))) return;
      } else if (snapshot.mapId !== this.map.id) {
        const map = await this.mapById(snapshot.mapId);
        if (!map) throw new Error('carte absente');
        this.applyMap(map);
      }
      const bonuses = bonusesFrom(this.progress.upgrades, this.config.progression);
      const config = career ? careerConfig(this.config) : this.config;
      this.beginPlaying(Game.restore(this.map, config, snapshot, bonuses, this.unlockedTowers()));
      if (awarded) {
        this.gemsAwarded = awarded.gems;
        this.starGems = awarded.starGems;
        this.recorded = true;
        this.failureCounted = true;
      }
    } catch {
      clearSavedGame();
      this.startNewGame();
      this.toast.show(t('toast.saveLost'));
    }
  }

  private saveCurrentGame(): void {
    if ((this.state === 'playing' || this.state === 'paused' || this.state === 'bonus') && this.game.phase === 'running') {
      saveGame(this.game.snapshot(), Date.now(), this.recorded ? { gems: this.gemsAwarded, starGems: this.starGems } : undefined);
    }
  }

  private pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.closeMenus();
    this.persist();
    void this.keepAwake(false);
    this.pauseScreen.setCanMoveBase(this.career === null);
    this.pauseScreen.show();
  }

  private resume(): void {
    if (this.state !== 'paused') return;
    this.pauseScreen.hide();
    void this.keepAwake(true);
    this.state = 'playing';
  }

  /** Fin de partie : records, gemmes (la différence si la partie avait déjà fini avant « Continuer »). */
  private onGameOver(): void {
    this.state = 'ended';
    this.closeMenus();
    this.selectedTowerId = null;
    clearSavedGame();
    const game = this.game;
    const { career } = this;
    const best = career ? 0 : (this.progress.records[this.map.id]?.bestScore ?? 0);
    // « Continuer » : la partie a déjà pu battre le record avant de reprendre.
    this.newRecord = this.newRecord || (best > 0 && game.score > best);
    this.progress = recordGame(this.progress, career ? null : this.map.id, game.wavesLaunched, game.score, dayOf(Date.now()), !this.recorded);
    this.starGems += career ? this.recordStage(career) : this.recordStarsNow();
    const total = Math.floor(gemsForScore(game.score, this.config.progression) * game.difficulty.gems) + this.starGems;
    const earned = Math.max(0, total - this.gemsAwarded);
    this.gemsAwarded += earned;
    this.progress.gems += earned;
    if (!this.recorded) this.progress.stats.games++;
    this.progress.stats.places = Math.max(this.progress.stats.places, Object.keys(this.progress.records).length);
    this.unlockAchievements();
    this.recorded = true;
    void this.keepAwake(false);
    this.persist();
    // Rechargée si elle a échoué ou expiré pendant la partie.
    if (this.interstitialDue) this.ads.prepareInterstitial();
    this.endTimer = setTimeout(() => {
      this.endTimer = null;
      this.toast.hide();
      this.achievementBanner.clear();
      this.showEndScreen();
    }, END_SCREEN_DELAY_MS);
  }

  /** Étoiles de la partie sur cette carte ; renvoie leurs gemmes. */
  private recordStarsNow(): number {
    const { game, config } = this;
    const before = this.starsOn(this.map.id);
    const gained = recordStars(this.progress, this.map.id, game.difficulty.id, starsFor(game.wavesCleared, config.starWaves));
    const opened = config.difficulties.find(
      (d) => !isDifficultyOpen(d.id, before, config) && isDifficultyOpen(d.id, this.starsOn(this.map.id), config),
    );
    if (opened) this.openedDifficulty = opened.id;
    return gained * game.difficulty.starGems;
  }

  /** Titre, texte et suites proposées à la fin d'une partie. */
  private endTexts(): { title: string; subtitle: string; next: EndNext[] } {
    const { game, career } = this;
    const victory = game.phase === 'victory';
    if (game.endless) {
      return {
        title: t('end.endlessOver'),
        subtitle: t('end.endlessText', { wave: game.wavesLaunched }),
        next: [career ? 'career' : 'replay'],
      };
    }
    if (career) {
      const { entry } = career;
      const { stage } = entry.progress;
      if (!victory) {
        return {
          title: t('end.defeat'),
          subtitle: t('end.stageLostText', { money: retryHelp(entry.progress, this.config) }),
          next: ['retryStage'],
        };
      }
      const radius = entry.radii[stage];
      if (radius !== undefined) {
        return { title: t('end.stageWon', { stage }), subtitle: t('end.stageWonText', { radius }), next: ['nextStage'] };
      }
      return {
        title: t('end.careerWon'),
        subtitle: t('end.careerWonText', { radius: entry.radii.at(-1)!, name: entry.name }),
        next: ['endless', 'career'],
      };
    }
    if (!victory) return { title: t('end.defeat'), subtitle: t('end.defeatText', { wave: game.wavesLaunched }), next: ['replay'] };
    const opened = this.openedDifficulty ? ` ${t('end.victoryOpens', { name: t(`difficulty.${this.openedDifficulty}`) })}` : '';
    return { title: t('end.victory'), subtitle: t('end.victoryText', { total: game.totalWaves }) + opened, next: ['endless', 'replay'] };
  }

  private async afterEnd(action: EndNext): Promise<void> {
    // « Continuer sans fin » prolonge la même partie : pas de publicité.
    if (action === 'endless') return this.continueEndless();
    await this.adBetweenGames();
    if (action === 'nextStage') return this.growCareer();
    if (action === 'career') return this.openCareers();
    this.startNewGame();
  }

  private continueEndless(): void {
    if (!this.game.continueEndless()) return;
    void this.keepAwake(true);
    this.endScreen.hide();
    this.loop.reset();
    this.doubled = false;
    this.state = 'playing';
    this.toast.show(t('toast.endless'), 3000);
  }

  private showEndScreen(): void {
    const game = this.game;
    this.endScreen.showResult({
      victory: game.phase === 'victory',
      ...this.endTexts(),
      waveText: game.endless ? String(game.wavesLaunched) : t('hud.waveValue', { current: game.wavesLaunched, total: game.totalWaves }),
      stars: this.career
        ? null
        : {
            won: starsFor(game.wavesCleared, this.config.starWaves),
            total: this.config.starWaves.length,
            difficulty: t(`difficulty.${game.difficulty.id}`),
          },
      towers: this.gameTowers.map((id) => ({ id, name: t(`tower.${id}.name`) })),
      score: game.score,
      kills: game.kills,
      baseHp: game.baseHp,
      gems: this.gemsAwarded * (this.doubled ? this.config.ads.gemsMultiplier : 1),
      canRevive: game.canRevive(),
      canDouble: !this.doubled,
      reviveHp: this.config.ads.continueHp,
      gemsFactor: this.config.ads.gemsMultiplier,
      newRecord: this.newRecord,
      achievements: this.gameAchievements.map((config) => ({ name: achievementName(config), config })),
    });
  }

  /** Pub récompensée ; le jeu reste figé pendant qu'elle s'affiche. */
  private async rewarded(placement: RewardedPlacement): Promise<boolean> {
    const before = this.state;
    if (before === 'ad') return false;
    this.state = 'ad';
    this.feedback.suspend();
    if (this.ads.native) this.toast.show(t('toast.adLoading'), 8000);
    const result = await this.ads.showRewarded(placement);
    this.toast.hide();
    this.state = before;
    this.lastFrame = null;
    if (result === 'unavailable') this.toast.show(t('toast.adUnavailable'));
    if (result === 'rewarded') {
      this.adsWatched++;
      this.feedback.play('reward');
    }
    return result === 'rewarded';
  }

  private async revive(): Promise<void> {
    if (!this.game.canRevive() || !(await this.rewarded('continue'))) return;
    this.game.revive(this.config.ads.continueHp);
    void this.keepAwake(true);
    this.endScreen.hide();
    this.loop.reset();
    this.state = 'playing';
    this.toast.show(t('toast.revived', { hp: this.game.baseHp }));
  }

  private async doubleGems(): Promise<void> {
    if (this.doubled || !(await this.rewarded('double-gems'))) return;
    this.doubled = true;
    this.progress.gems += this.gemsAwarded * (this.config.ads.gemsMultiplier - 1);
    this.persist();
    this.showEndScreen();
  }

  // --- Bonus contre une publicité --------------------------------------------------

  /** Choix d'un bonus entre deux vagues ; le compte à rebours s'arrête. */
  private openBonus(): void {
    if (this.state !== 'playing' || !this.game.isCalm) return;
    this.state = 'bonus';
    this.closeMenus();
    this.bonus.update(this.bonusViews());
    this.bonus.show();
  }

  private closeBonus(): void {
    if (this.state !== 'bonus') return;
    this.bonus.hide();
    this.state = 'playing';
  }

  private bonusViews(): BonusView[] {
    const game = this.game;
    const ads = this.config.ads;
    const wave = game.wavesLaunched + 1;
    const [boost, supply, repair] = [game.canBoost(), game.canSupply(), game.canRepair()];
    const repairWhy =
      game.baseHp >= game.baseMaxHp ? t('bonus.repair.full') : t('bonus.repair.used', { max: ads.repairMax });
    return [
      {
        id: 'boost',
        available: boost,
        name: t('bonus.boost.name', { factor: ads.boostMultiplier }),
        description: boost ? t('bonus.boost.desc', { wave, factor: ads.boostMultiplier }) : t('bonus.boost.used', { wave }),
      },
      {
        id: 'supply',
        available: supply,
        name: t('bonus.supply.name'),
        description: supply
          ? t('bonus.supply.desc', { amount: game.supplyAmount })
          : t('bonus.supply.wait', { wave: game.nextSupplyWave }),
      },
      {
        id: 'repair',
        available: repair,
        name: t('bonus.repair.name'),
        description: repair ? t('bonus.repair.desc', { hp: ads.repairHp, left: game.repairsLeft }) : repairWhy,
      },
    ];
  }

  private async watchForBonus(id: BonusId): Promise<void> {
    if (this.state !== 'bonus' || !(await this.rewarded(id))) return;
    if (id === 'boost' && this.game.boostNextWave()) {
      this.toast.show(t('toast.boosted', { wave: this.game.wavesLaunched + 1 }), 2600);
    } else if (id === 'supply') {
      const amount = this.game.supply();
      if (amount !== null) this.toast.show(t('toast.supplied', { amount }), 2600);
    } else if (id === 'repair' && this.game.repairBase()) {
      this.toast.show(t('toast.repaired', { hp: this.game.baseHp }), 2600);
    }
    this.closeBonus();
    this.saveCurrentGame();
  }

  /** Gemmes offertes sur l'accueil, quelques fois par jour. */
  private async dailyGems(): Promise<void> {
    const now = Date.now();
    const { dailyGems, dailyGemsMax } = this.config.ads;
    const left = dailyGemsLeft(this.progress.ads, now, dailyGemsMax);
    if (this.state !== 'home' || left <= 0 || !(await this.rewarded('daily-gems'))) return;
    this.progress.ads.dailyDay = dayOf(now);
    this.progress.ads.dailyCount = dailyGemsMax - left + 1;
    this.progress.gems += dailyGems;
    this.persist();
    this.showHome();
    this.toast.show(t('toast.dailyGems', { gems: dailyGems }), 2200);
  }

  private async share(): Promise<void> {
    const game = this.game;
    const cleared = this.career?.entry.progress.stage ?? 0;
    const key = game.endless ? 'share.endless' : cleared > 0 ? 'share.career' : game.phase === 'victory' ? 'share.victory' : 'share.defeat';
    const text = t(key, {
      radius: this.career?.entry.radii[Math.max(0, cleared - 1)] ?? 0,
      wave: game.wavesLaunched,
      map: this.mapName(this.map.id),
      score: game.score,
    });
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: t('app.title'), text, url: SHARE_URL });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${SHARE_URL}`);
      this.toast.show(t('toast.shareCopied'));
    } catch {
      // Partage annulé : rien à faire.
    }
  }

  private async leaveEndScreen(): Promise<void> {
    await this.adBetweenGames();
    this.showHome();
  }

  private get interstitialDue(): boolean {
    const { ads } = this.config;
    // Pas après une partie où le joueur a déjà regardé une pub : ce sera pour la suivante.
    return this.adsWatched === 0 && canShowInterstitial(this.progress.ads, Date.now(), ads.interstitialEveryGames, ads.interstitialMinSeconds);
  }

  /** Publicité plein écran entre deux parties, si le rythme le permet. */
  private async adBetweenGames(): Promise<void> {
    if (!this.interstitialDue) return;
    this.endScreen.hide();
    this.state = 'ad';
    this.feedback.suspend();
    // Sans publicité disponible, le compte reste atteint : nouvel essai à la fin de la partie suivante.
    if (!(await this.ads.showInterstitial())) return;
    this.progress.ads.lastInterstitialAt = Date.now();
    this.progress.ads.gamesSinceAd = 0;
    this.persist();
  }

  // --- Commandes du joueur ---------------------------------------------------

  private callNextWave(): void {
    if (this.state === 'playing') this.game.callNextWave();
  }

  private cycleSpeed(): void {
    const count = this.config.simulation.speeds.length;
    this.progress.settings.speedIndex = (this.progress.settings.speedIndex + 1) % count;
    this.persist();
  }

  private zoomStep(factor: number): void {
    this.closeMenus();
    this.renderer.zoomStep(factor);
  }

  private closeMenus(): void {
    this.buildPanel.close();
    this.towerMenu.close();
  }

  /**
   * Emplacement touché : une tourelle d'abord (dessinée au-dessus des toits),
   * puis le bâtiment sous le doigt (chaque bâtiment a son emplacement), enfin
   * le repère ou le socle le plus proche.
   */
  private slotAt(x: number, y: number): TowerSlot | null {
    const slots = this.game.map.slots;
    const radius = this.renderer.slotTouchRadius;
    const screen = (s: TowerSlot) => this.renderer.slotScreen(s);
    const withTower = slots.filter((s) => this.game.towerAt(s.id));
    const tower = findSlotAt(withTower, x, y, radius, screen);
    if (tower) return tower;
    const building = this.renderer.buildingAt(x, y, false);
    if (building) return slots.find((s) => s.buildingId === building.id) ?? null;
    return findSlotAt(slots, x, y, radius, screen);
  }

  private onCanvasTap(x: number, y: number): void {
    if (this.state === 'pickBase') return this.pickBaseAt(x, y);
    if (this.state !== 'playing') return;
    const slot = this.slotAt(x, y);
    if (!slot) {
      this.closeMenus();
      this.selectedTowerId = null;
      return;
    }
    const tower = this.game.towerAt(slot.id);
    if (tower) {
      this.buildPanel.close();
      if (this.towerMenu.towerId === tower.id) {
        this.towerMenu.close();
        this.selectedTowerId = null;
        return;
      }
      this.selectedTowerId = tower.id;
      this.towerMenu.open(tower.id, this.renderer.slotScreen(slot), this.view, this.towerInfo(tower), this.game.money);
      return;
    }
    this.towerMenu.close();
    if (this.buildPanel.slotId === slot.id) {
      this.buildPanel.close();
      return;
    }
    this.selectedTowerId = null;
    const bonus = heightBonus(slot, this.config.heightBonus);
    const place = bonus > 0 ? t('tower.heightBonus', { height: Math.round(slot.elevation), percent: Math.round(bonus * 100) }) : t('tower.padNoBonus');
    this.buildPanel.open(slot.id, this.renderer.slotScreen(slot).y, place, (id) => this.game.isUnlocked(id));
    this.buildPanel.updatePrices((id) => this.game.costOf(id), this.game.money);
  }

  private towerInfo(tower: Tower): TowerMenuInfo {
    const slot = this.game.slot(tower.slotId);
    return {
      name: t(`tower.${tower.config.id}.name`),
      level: tower.level,
      maxLevel: this.config.upgrades.maxLevel,
      range: tower.range,
      roof: slot?.kind === 'roof' ? { bonus: tower.heightBonus, height: slot.elevation } : null,
      boost: { given: tower.boost, kind: tower.config.support ?? 'damage', received: tower.boosted },
      upgradeCost: this.game.nextUpgradeCost(tower),
      sellValue: this.game.sellValue(tower),
    };
  }

  private buildTower(towerId: string): void {
    const slotId = this.buildPanel.slotId;
    if (slotId === null || this.state !== 'playing') return;
    const result = this.game.placeTower(slotId, towerId);
    if (result === 'insufficient-funds') {
      this.toast.show(t('toast.notEnoughMoney'));
      return;
    }
    this.buildPanel.close();
    const tower = this.game.towerAt(slotId);
    if (result === 'ok' && tower) this.select(tower.id);
  }

  private upgradeSelected(): void {
    const towerId = this.towerMenu.towerId;
    const tower = towerId === null ? undefined : this.game.getTower(towerId);
    if (!tower || this.state !== 'playing') return;
    const result = this.game.upgradeTower(tower.id);
    if (result === 'insufficient-funds') this.toast.show(t('toast.notEnoughMoney'));
    else if (result === 'ok') this.toast.show(t('toast.upgraded', { name: t(`tower.${tower.config.id}.name`), level: tower.level }));
    this.towerMenu.update(this.towerInfo(tower), this.game.money);
  }

  private sellSelected(): void {
    const towerId = this.towerMenu.towerId;
    const tower = towerId === null ? undefined : this.game.getTower(towerId);
    if (!tower || this.state !== 'playing') return;
    const refund = this.game.sellTower(tower.id);
    this.towerMenu.close();
    this.selectedTowerId = null;
    if (refund !== null) this.toast.show(t('toast.sold', { name: t(`tower.${tower.config.id}.name`), refund }));
  }

  private select(towerId: number): void {
    this.selectedTowerId = towerId;
    this.selectionExpiresAt = this.realTime + SELECTION_SECONDS;
  }

  // --- Bouton « Retour » d'Android ----------------------------------------------

  private async listenBackButton(): Promise<void> {
    const { App: NativeApp } = await import('@capacitor/app');
    await NativeApp.addListener('backButton', () => {
      if (this.onBack() === 'exit') void NativeApp.exitApp();
    });
  }

  /** En partie : pause ; dans un menu : retour à l'accueil ; sur l'accueil : quitter. */
  private onBack(): 'handled' | 'exit' {
    if (this.buildPanel.isOpen || this.towerMenu.isOpen) {
      this.closeMenus();
      return 'handled';
    }
    switch (this.state) {
      case 'playing':
        this.pause();
        return 'handled';
      case 'paused':
        this.resume();
        return 'handled';
      case 'ended':
        void this.leaveEndScreen();
        return 'handled';
      case 'bonus':
        this.closeBonus();
        return 'handled';
      case 'pickBase':
        this.cancelPickBase();
        return 'handled';
      case 'home':
        if (this.loading.visible) {
          if (this.generation) this.cancelGeneration();
          else this.backToPlaces();
          return 'handled';
        }
        if (this.world.visible) {
          this.openPlaces(this.placeCareer);
          return 'handled';
        }
        if (this.placeScreen.visible && this.placeCareer) {
          this.openCareers();
          return 'handled';
        }
        if (this.bestiary.visible && this.bestiary.back()) return 'handled';
        if (this.bestiary.visible || this.story.visible || this.careers.visible || this.upgrades.visible || this.achievements.visible || this.settings.visible || this.help.visible || this.placeScreen.visible) {
          this.showHome();
          return 'handled';
        }
        return 'exit';
      default:
        return 'handled';
    }
  }

  // --- Mode debug --------------------------------------------------------------

  private exposeDebugHooks(): void {
    const hooks: DebugHooks = {
      game: () => this.game,
      start: () => this.startNewGame(),
      fastForward: (seconds) => {
        const dt = this.loop.stepSeconds;
        for (let i = 0; i < Math.round(seconds / dt) && !this.game.isOver; i++) {
          this.game.step(dt);
          this.handleEvents(this.game.drainEvents());
        }
      },
      autoBuild: () => createBot(this.game, 'bon')(),
      callNextWave: () => this.game.callNextWave(),
      stress: (count) => {
        const config = structuredClone(this.config);
        config.base.hp = 1_000_000;
        // Robots lents : ils restent tous à l'écran pendant la mesure.
        for (const enemy of config.enemies) enemy.speed = 6;
        Object.assign(config.waves, { countBase: count, countPerWave: 0, spawnIntervalStart: 0.04, spawnIntervalMin: 0.04 });
        this.beginPlaying(new Game(this.map, config, { startMoney: 0, mapFactor: 1 }));
        this.game.callNextWave();
      },
      renderCost: (frames) => {
        const state = { selectedSlotId: null, selectedTowerId: null, nextRange: null, realTime: this.realTime };
        const start = performance.now();
        for (let i = 0; i < frames; i++) this.renderer.render(this.game, 0.5, state, this.effects);
        return (performance.now() - start) / frames;
      },
      win: () => {
        this.game.skipToVictory();
        this.game.step(this.loop.stepSeconds);
        this.handleEvents(this.game.drainEvents());
      },
      lookAt: (lat, lon, km) => this.world.lookAt({ lat, lon }, km),
      slotNearBase: () => {
        const slot = this.slotNearBase();
        return slot ? { id: slot.id, ...this.renderer.slotScreen(slot) } : null;
      },
    };
    Object.assign(window, { streetDefense: hooks });
  }

  // --- Mise en page ----------------------------------------------------------

  private layout(): void {
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    const top = this.hud.top.getBoundingClientRect().bottom;
    const bottom = this.hud.bottom.getBoundingClientRect().top;
    this.view = { x: 0, y: top, width, height: Math.max(1, bottom - top) };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.resize(width, height, dpr, this.view);
    this.closeMenus();
  }
}
