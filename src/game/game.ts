import type { DifficultyConfig, EnemyConfig, GameConfig, TowerConfig } from '../config';
import { canAfford, killScore, victoryScore, waveBonus, waveClearScore } from './economy';
import type { GameEvent } from './events';
import { PreparedPath, type PathSample } from './path';
import { Rng } from './rng';
import { mapFactor, scaledStartMoney } from './scaling';
import { NO_BONUSES, type GameBonuses } from './progression';
import { candidatesInRadius, selectTarget } from './targeting';
import { heightBonus, sellValue, towerStats, upgradeCost } from './towers';
import type { GameMap, TowerSlot } from './types';
import { buildWavePlan, scaledHp } from './waves';

export type GamePhase = 'running' | 'victory' | 'defeat';

/** Dispositif que l'amélioration permanente « offert » rend gratuit. */
const FREE_TOWER = 'pulverisateur';

export type PlaceTowerResult =
  | 'ok'
  | 'game-over'
  | 'invalid-slot'
  | 'occupied'
  | 'unknown-tower'
  | 'locked'
  | 'insufficient-funds';

/** Partie libre sur une carte, ou étape d'une carrière. */
export type GameMode = 'classic' | 'career';

/** Dispositif gardé d'une étape de carrière à la suivante (repéré par son bâtiment, ou sa position sur un socle). */
export interface CarriedTower {
  type: string;
  level: number;
  invested: number;
  buildingId: number | null;
  x: number;
  y: number;
}

export type UpgradeTowerResult = 'ok' | 'game-over' | 'unknown-tower' | 'max-level' | 'insufficient-funds';

export interface Enemy {
  id: number;
  config: EnemyConfig;
  wave: number;
  pathIndex: number;
  /** Distance parcourue depuis l'entrée (m). */
  distance: number;
  /** Distance restant jusqu'à la base (m). */
  remaining: number;
  /** Décalage latéral par rapport à l'axe de la rue (m). */
  offset: number;
  hp: number;
  maxHp: number;
  /** Ralentissement subi à ce pas (0 = aucun, 0,4 = 40 % plus lent). */
  slow: number;
  x: number;
  y: number;
  /** Position au pas précédent (interpolation du rendu). */
  prevX: number;
  prevY: number;
  dirX: number;
  dirY: number;
  alive: boolean;
}

export interface Tower {
  id: number;
  config: TowerConfig;
  slotId: number;
  x: number;
  y: number;
  /** Niveau d'amélioration (0 = juste posée). */
  level: number;
  /** Total dépensé pour cette tourelle (pose + améliorations). */
  invested: number;
  /** Bonus de portée dû à la hauteur du toit (0 sur un socle). */
  heightBonus: number;
  /** Caractéristiques effectives (niveau et bonus de hauteur compris). */
  range: number;
  damage: number;
  fireInterval: number;
  slow: number;
  /** Renfort donné aux voisins (relais), et renfort reçu du meilleur relais à portée (compris dans `damage`). */
  boost: number;
  boosted: number;
  /** Secondes avant le prochain tir possible. */
  cooldown: number;
  /** Orientation de la tourelle (radians). */
  angle: number;
  /** Virus visé ; pour un champ, 0 tant qu'au moins un virus s'y trouve. */
  targetId: number | null;
}

export interface Projectile {
  id: number;
  towerId: number;
  /** Identifiant du type de tourelle (pour le rendu : gouttelette, capsule…). */
  towerType: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  targetId: number;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  splashRadius: number;
  /** Distance déjà parcourue (m), pour l'animation en cloche. */
  traveled: number;
  alive: boolean;
}

/** Partie sauvegardée (données simples, JSON). */
/**
 * Empreinte d'une carte : nombre d'emplacements et d'itinéraires, position de
 * la base. Une sauvegarde faite sur une autre version de la carte (base
 * déplacée, emplacements refaits) n'est pas reprise.
 */
export function mapSignature(map: GameMap): string {
  return `${map.slots.length}:${map.paths.length}:${map.baseBuildingId ?? '-'}:${Math.round(map.base.x)},${Math.round(map.base.y)}`;
}

export interface GameSnapshot {
  version: 2;
  mapId: string;
  mapSignature: string;
  mapFactor: number;
  startMoney: number;
  phase: GamePhase;
  money: number;
  baseHp: number;
  score: number;
  kills: number;
  wavesLaunched: number;
  wavesCleared: number;
  countdown: number | null;
  time: number;
  rng: number;
  nextId: number;
  spawnCount: number;
  freeTowers: number;
  boostedWave: number | null;
  revived: boolean;
  /** Absents des sauvegardes d'avant la version 1.0. */
  lastSupplyWave?: number | null;
  repairs?: number;
  damageTaken?: number;
  /** Absents des sauvegardes d'avant la version 1.1. */
  mode?: GameMode;
  difficulty?: string;
  firstWave?: number;
  lastWave?: number;
  endless?: boolean;
  baseMaxHp?: number;
  towers: { id: number; type: string; slotId: number; level: number; invested: number; cooldown: number; angle: number }[];
  enemies: { id: number; type: string; wave: number; pathIndex: number; distance: number; offset: number; hp: number; maxHp: number }[];
  projectiles: Omit<Projectile, 'prevX' | 'prevY' | 'alive'>[];
  waves: ActiveWave[];
}

interface ActiveWave {
  number: number;
  queue: string[];
  nextIndex: number;
  spawnTimer: number;
  spawnInterval: number;
  hpMultiplier: number;
  /** Ennemis pas encore résolus (à faire apparaître + vivants). */
  pending: number;
}

export interface GameOptions {
  /** Remplace l'argent de départ (mode debug). */
  startMoney?: number;
  /** Remplace la graine de la carte. */
  seed?: number;
  /** Remplace le facteur de carte (longueur des itinéraires / référence). */
  mapFactor?: number;
  /** Effets des améliorations permanentes. */
  bonuses?: GameBonuses;
  /** Remplace la préparation avant la vague 1 (s) : plus longue pour la première partie. */
  prepSeconds?: number;
  mode?: GameMode;
  /** Difficulté (par défaut la première). */
  difficulty?: DifficultyConfig;
  /** Première et dernière vagues (étapes de carrière) ; par défaut 1 et waves.total. */
  firstWave?: number;
  lastWave?: number;
  /** Dispositifs que le joueur peut poser ; tous par défaut. */
  unlocked?: readonly string[];
  /** Dispositifs déjà en place (étape de carrière précédente). */
  carried?: readonly CarriedTower[];
}

/**
 * Simulation complète d'une partie. Aucune dépendance au DOM ni au canvas :
 * on l'avance par pas fixes avec `step(dt)` et on lit son état.
 */
export class Game {
  readonly map: GameMap;
  readonly config: GameConfig;
  readonly paths: readonly PreparedPath[];
  readonly totalWaves: number;
  readonly baseMaxHp: number;
  /** Facteur de carte : multiplie le nombre de virus par vague et l'argent de départ. */
  readonly mapFactor: number;
  readonly startMoney: number;
  readonly bonuses: GameBonuses;
  readonly mode: GameMode;
  readonly difficulty: DifficultyConfig;
  /** Numéro de la première vague de la partie (1, sauf dans une carrière). */
  readonly firstWave: number;

  readonly enemies: Enemy[] = [];
  readonly towers: Tower[] = [];
  readonly projectiles: Projectile[] = [];

  private _phase: GamePhase = 'running';
  private _money: number;
  private _baseHp: number;
  private _score = 0;
  private _kills = 0;
  private _wavesLaunched = 0;
  private _wavesCleared = 0;
  private _countdown: number | null;
  private _time = 0;

  private rng: Rng;
  private readonly enemyConfigs = new Map<string, EnemyConfig>();
  private readonly towerConfigs = new Map<string, TowerConfig>();
  private readonly slotsById = new Map<number, TowerSlot>();
  private readonly towerBySlot = new Map<number, Tower>();
  private readonly towerById = new Map<number, Tower>();
  private readonly enemyById = new Map<number, Enemy>();
  private readonly activeWaves: ActiveWave[] = [];
  private _endless = false;
  private readonly unlocked: Set<string>;
  private events: GameEvent[] = [];
  private nextId = 1;
  private spawnCount = 0;
  private _freeTowers: number;
  /** Vague dont les gains sont multipliés (pub récompensée), ou null. */
  private _boostedWave: number | null = null;
  private _revived = false;
  /** Vagues lancées au dernier ravitaillement (pub récompensée), ou null. */
  private _lastSupplyWave: number | null = null;
  private _repairs = 0;
  private _damageTaken = 0;
  /** Virus qui a fait tomber la base : sa vague sera soldée si la partie continue. */
  private pendingResolve: Enemy | null = null;
  private readonly sample: PathSample = { x: 0, y: 0, dirX: 1, dirY: 0 };

  constructor(map: GameMap, config: GameConfig, options: GameOptions = {}) {
    if (map.paths.length === 0) throw new Error('La carte doit contenir au moins un chemin');
    this.map = map;
    this.config = config;
    this.paths = map.paths.map((p) => new PreparedPath(p.points));
    this.mode = options.mode ?? 'classic';
    this.difficulty = options.difficulty ?? config.difficulties[0]!;
    this.firstWave = options.firstWave ?? 1;
    this._wavesLaunched = this.firstWave - 1;
    this.totalWaves = options.lastWave ?? config.waves.total;
    this.mapFactor = options.mapFactor ?? mapFactor(map.paths, config.mapScaling);
    this.bonuses = options.bonuses ?? NO_BONUSES;
    this.baseMaxHp = config.base.hp + this.bonuses.baseHp;
    this._baseHp = this.baseMaxHp;
    this.startMoney = options.startMoney ?? scaledStartMoney(config, this.mapFactor) + this.bonuses.startMoney;
    this._freeTowers = this.bonuses.freeTowers;
    this._money = this.startMoney;
    this._countdown = options.prepSeconds ?? config.waves.prepSeconds;
    this.rng = new Rng(options.seed ?? map.seed);
    for (const e of config.enemies) this.enemyConfigs.set(e.id, e);
    for (const t of config.towers) this.towerConfigs.set(t.id, t);
    for (const s of map.slots) this.slotsById.set(s.id, s);
    this.unlocked = new Set(options.unlocked ?? config.towers.map((t) => t.id));
    if (options.carried) this.placeCarried(options.carried);
  }

  // --- Lecture de l'état -------------------------------------------------

  get phase(): GamePhase {
    return this._phase;
  }
  get money(): number {
    return this._money;
  }
  get baseHp(): number {
    return this._baseHp;
  }
  get score(): number {
    return this._score;
  }
  get kills(): number {
    return this._kills;
  }
  /** Nombre de vagues lancées (= numéro de la vague en cours). */
  get wavesLaunched(): number {
    return this._wavesLaunched;
  }
  get wavesCleared(): number {
    return this._wavesCleared;
  }
  /** PV perdus par la base depuis le début (les réparations ne les effacent pas). */
  get damageTaken(): number {
    return this._damageTaken;
  }
  /** Secondes avant le lancement automatique de la prochaine vague, ou null. */
  get nextWaveCountdown(): number | null {
    return this._countdown;
  }
  /** Temps de jeu écoulé (s). */
  get time(): number {
    return this._time;
  }
  /** Partie prolongée après la victoire, jusqu'à la chute de la base. */
  get endless(): boolean {
    return this._endless;
  }
  /** Reste-t-il des vagues à lancer ? */
  private get hasMoreWaves(): boolean {
    return this._endless || this._wavesLaunched < this.totalWaves;
  }

  get isOver(): boolean {
    return this._phase !== 'running';
  }

  towerAt(slotId: number): Tower | undefined {
    return this.towerBySlot.get(slotId);
  }

  getTower(id: number): Tower | undefined {
    return this.towerById.get(id);
  }

  /** Pulvérisateurs encore offerts (amélioration permanente). */
  get freeTowers(): number {
    return this._freeTowers;
  }

  /** Prix réel d'un dispositif : 0 pour un Pulvérisateur offert. */
  costOf(towerId: string): number {
    const config = this.towerConfigs.get(towerId);
    if (!config) return Infinity;
    return this._freeTowers > 0 && towerId === FREE_TOWER ? 0 : config.cost;
  }

  get boostedWave(): number | null {
    return this._boostedWave;
  }

  /** Plus aucun virus en jeu ni à venir dans la vague en cours. */
  get isCalm(): boolean {
    return this.activeWaves.length === 0 && this.enemies.length === 0;
  }

  towerConfig(id: string): TowerConfig | undefined {
    return this.towerConfigs.get(id);
  }

  slot(id: number): TowerSlot | undefined {
    return this.slotsById.get(id);
  }

  /** Portée qu'aurait ce type de tourelle posé sur cet emplacement (niveau 0, bonus de hauteur compris). */
  previewRange(slotId: number, towerId: string): number {
    const slot = this.slotsById.get(slotId);
    const config = this.towerConfigs.get(towerId);
    if (!slot || !config) return 0;
    return towerStats(config, 0, heightBonus(slot, this.config.heightBonus), this.bonuses).range;
  }

  /** Coût de la prochaine amélioration, ou null au niveau maximal. */
  nextUpgradeCost(tower: Tower): number | null {
    if (tower.level >= this.config.upgrades.maxLevel) return null;
    return upgradeCost(tower.config, tower.level + 1, this.config.upgrades);
  }

  /** Caractéristiques qu'aurait la tourelle après la prochaine amélioration. */
  nextLevelStats(tower: Tower) {
    if (tower.level >= this.config.upgrades.maxLevel) return null;
    return towerStats(tower.config, tower.level + 1, tower.heightBonus, this.bonuses);
  }

  sellValue(tower: Tower): number {
    return sellValue(tower.invested, this.config.economy);
  }

  /** Renvoie les événements survenus depuis le dernier appel. */
  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // --- Commandes du joueur -------------------------------------------------

  placeTower(slotId: number, towerId: string): PlaceTowerResult {
    if (this._phase !== 'running') return 'game-over';
    const slot = this.slotsById.get(slotId);
    if (!slot) return 'invalid-slot';
    if (this.towerBySlot.has(slotId)) return 'occupied';
    const config = this.towerConfigs.get(towerId);
    if (!config) return 'unknown-tower';
    if (!this.unlocked.has(towerId)) return 'locked';
    const cost = this.costOf(towerId);
    if (!canAfford(this._money, cost)) return 'insufficient-funds';

    this._money -= cost;
    if (cost === 0) this._freeTowers--;
    const tower = this.addTower({ id: this.nextId++, config, slot, level: 0, invested: cost, cooldown: 0, angle: -Math.PI / 2 });
    this.refreshBoosts();
    this.events.push({ type: 'towerPlaced', towerId: tower.id, slotId, towerType: config.id });
    return 'ok';
  }

  private addTower(t: { id: number; config: TowerConfig; slot: TowerSlot; level: number; invested: number; cooldown: number; angle: number }): Tower {
    const { config, slot } = t;
    const bonus = heightBonus(slot, this.config.heightBonus);
    const tower: Tower = {
      id: t.id,
      config,
      slotId: slot.id,
      x: slot.x,
      y: slot.y,
      level: t.level,
      invested: t.invested,
      heightBonus: bonus,
      ...towerStats(config, t.level, bonus, this.bonuses),
      boosted: 0,
      cooldown: t.cooldown,
      angle: t.angle,
      targetId: null,
    };
    this.towers.push(tower);
    this.towerBySlot.set(slot.id, tower);
    this.towerById.set(tower.id, tower);
    return tower;
  }

  /** Renfort des relais : le meilleur à portée, sans cumul (après une pose, une amélioration ou une vente). */
  private refreshBoosts(): void {
    const relays = this.towers.filter((t) => t.config.attack === 'support');
    for (const tower of this.towers) {
      let best = 0;
      if (tower.config.attack !== 'support' && tower.config.damage > 0) {
        for (const r of relays) {
          if (r.boost > best && Math.hypot(r.x - tower.x, r.y - tower.y) <= r.range) best = r.boost;
        }
      }
      if (best === tower.boosted) continue;
      tower.boosted = best;
      tower.damage = towerStats(tower.config, tower.level, tower.heightBonus, this.bonuses).damage * (1 + best);
    }
  }

  /**
   * Remet en place les dispositifs d'une carte plus petite du même quartier.
   * Un dispositif dont l'emplacement n'existe plus est remboursé en entier.
   */
  private placeCarried(carried: readonly CarriedTower[]): void {
    const roofs = new Map(this.map.slots.filter((s) => s.buildingId !== null).map((s) => [s.buildingId, s]));
    const pads = this.map.slots.filter((s) => s.buildingId === null);
    for (const c of carried) {
      const config = this.towerConfigs.get(c.type);
      const slot = c.buildingId !== null ? roofs.get(c.buildingId) : pads.find((s) => Math.hypot(s.x - c.x, s.y - c.y) < 1);
      if (config && slot && !this.towerBySlot.has(slot.id)) {
        this.addTower({ id: this.nextId++, config, slot, level: c.level, invested: c.invested, cooldown: 0, angle: -Math.PI / 2 });
      } else this._money += c.invested;
    }
    this.refreshBoosts();
  }

  /** Dispositifs en place, à remettre sur la carte de l'étape suivante. */
  carryTowers(): CarriedTower[] {
    return this.towers.map((t) => ({
      type: t.config.id,
      level: t.level,
      invested: t.invested,
      buildingId: this.slotsById.get(t.slotId)?.buildingId ?? null,
      x: t.x,
      y: t.y,
    }));
  }

  isUnlocked(towerId: string): boolean {
    return this.unlocked.has(towerId);
  }

  /** Dispositif débloqué en cours de partie : utilisable tout de suite. */
  unlock(towerId: string): void {
    this.unlocked.add(towerId);
  }

  /** Mode test : toutes les vagues sont passées ; la victoire arrive au pas suivant. */
  skipToVictory(): void {
    this._wavesLaunched = this._wavesCleared = this.totalWaves;
    this.activeWaves.length = 0;
    this.enemies.length = 0;
  }

  /** Après la victoire : la partie continue sans fin, jusqu'à la chute de la base. */
  continueEndless(): boolean {
    if (this._phase !== 'victory' || this._endless) return false;
    this._endless = true;
    this._phase = 'running';
    this._countdown = this.config.waves.breakSeconds;
    return true;
  }

  upgradeTower(towerId: number): UpgradeTowerResult {
    if (this._phase !== 'running') return 'game-over';
    const tower = this.towerById.get(towerId);
    if (!tower) return 'unknown-tower';
    const cost = this.nextUpgradeCost(tower);
    if (cost === null) return 'max-level';
    if (!canAfford(this._money, cost)) return 'insufficient-funds';
    this._money -= cost;
    tower.level++;
    tower.invested += cost;
    Object.assign(tower, towerStats(tower.config, tower.level, tower.heightBonus, this.bonuses), { boosted: 0 });
    this.refreshBoosts();
    this.events.push({ type: 'towerUpgraded', towerId, level: tower.level, cost });
    return 'ok';
  }

  /** Revend une tourelle ; renvoie la somme rendue, ou null si impossible. */
  sellTower(towerId: number): number | null {
    if (this._phase !== 'running') return null;
    const tower = this.towerById.get(towerId);
    if (!tower) return null;
    const refund = this.sellValue(tower);
    this._money += refund;
    this.towers.splice(this.towers.indexOf(tower), 1);
    this.towerBySlot.delete(tower.slotId);
    this.towerById.delete(tower.id);
    this.refreshBoosts();
    this.events.push({ type: 'towerSold', towerId, slotId: tower.slotId, refund, x: tower.x, y: tower.y });
    return refund;
  }

  /** « Continuer » après une défaite (pub récompensée) : une seule fois par partie. */
  canRevive(): boolean {
    return this._phase === 'defeat' && !this._revived;
  }

  revive(hp: number): boolean {
    if (!this.canRevive()) return false;
    this._revived = true;
    this._baseHp = Math.min(this.baseMaxHp, hp);
    this._phase = 'running';
    if (this.pendingResolve) this.resolveEnemy(this.pendingResolve);
    this.pendingResolve = null;
    this.events.push({ type: 'revived', baseHp: this._baseHp });
    return true;
  }

  /** Boost de crédits (pub récompensée) : seulement entre deux vagues, jamais pendant une vague. */
  canBoost(): boolean {
    return (
      this._phase === 'running' &&
      this.isCalm &&
      this.hasMoreWaves &&
      (this._boostedWave === null || this._boostedWave <= this._wavesLaunched)
    );
  }

  /** Les gains de la prochaine vague sont multipliés. */
  boostNextWave(): boolean {
    if (!this.canBoost()) return false;
    this._boostedWave = this._wavesLaunched + 1;
    return true;
  }

  /** Crédits du prochain ravitaillement (pub récompensée) : ils suivent l'avancée de la partie. */
  get supplyAmount(): number {
    const { supplyBase, supplyPerWave } = this.config.ads;
    return supplyBase + supplyPerWave * this._wavesLaunched;
  }

  /** Vague après laquelle le ravitaillement sera de nouveau proposé. */
  get nextSupplyWave(): number {
    return this._lastSupplyWave === null ? this._wavesLaunched : this._lastSupplyWave + this.config.ads.supplyEvery;
  }

  get repairsLeft(): number {
    return Math.max(0, this.config.ads.repairMax - this._repairs);
  }

  /** Ravitaillement : entre deux vagues, puis à nouveau après `supplyEvery` vagues. */
  canSupply(): boolean {
    return (
      this._phase === 'running' &&
      this.isCalm &&
      this.hasMoreWaves &&
      (this._lastSupplyWave === null || this._wavesLaunched - this._lastSupplyWave >= this.config.ads.supplyEvery)
    );
  }

  /** Ajoute les crédits du ravitaillement ; renvoie la somme, ou null si impossible. */
  supply(): number | null {
    if (!this.canSupply()) return null;
    const amount = this.supplyAmount;
    this._lastSupplyWave = this._wavesLaunched;
    this._money += amount;
    return amount;
  }

  /** Réparation de la base (pub récompensée) : entre deux vagues, `repairMax` fois par partie. */
  canRepair(): boolean {
    return (
      this._phase === 'running' &&
      this.isCalm &&
      this._baseHp < this.baseMaxHp &&
      this._repairs < this.config.ads.repairMax
    );
  }

  repairBase(): boolean {
    if (!this.canRepair()) return false;
    this._repairs++;
    this._baseHp = Math.min(this.baseMaxHp, this._baseHp + this.config.ads.repairHp);
    return true;
  }

  /** La prochaine vague peut être appelée en avance pendant le compte à rebours. */
  canCallNextWave(): boolean {
    return (
      this._phase === 'running' &&
      this._countdown !== null &&
      this.hasMoreWaves
    );
  }

  callNextWave(): boolean {
    if (!this.canCallNextWave()) return false;
    this.launchNextWave(true);
    return true;
  }

  // --- Sauvegarde ------------------------------------------------------------

  /** État complet de la partie, en données simples (sauvegarde à chaque fin de vague). */
  snapshot(): GameSnapshot {
    return {
      version: 2,
      mapId: this.map.id,
      mapSignature: mapSignature(this.map),
      mapFactor: this.mapFactor,
      startMoney: this.startMoney,
      phase: this._phase,
      money: this._money,
      baseHp: this._baseHp,
      score: this._score,
      kills: this._kills,
      wavesLaunched: this._wavesLaunched,
      wavesCleared: this._wavesCleared,
      countdown: this._countdown,
      time: this._time,
      rng: this.rng.state,
      nextId: this.nextId,
      spawnCount: this.spawnCount,
      freeTowers: this._freeTowers,
      boostedWave: this._boostedWave,
      revived: this._revived,
      lastSupplyWave: this._lastSupplyWave,
      repairs: this._repairs,
      damageTaken: this._damageTaken,
      mode: this.mode,
      difficulty: this.difficulty.id,
      firstWave: this.firstWave,
      lastWave: this.totalWaves,
      endless: this._endless,
      baseMaxHp: this.baseMaxHp,
      towers: this.towers.map((t) => ({
        id: t.id,
        type: t.config.id,
        slotId: t.slotId,
        level: t.level,
        invested: t.invested,
        cooldown: t.cooldown,
        angle: t.angle,
      })),
      enemies: this.enemies
        .filter((e) => e.alive)
        .map((e) => ({
          id: e.id,
          type: e.config.id,
          wave: e.wave,
          pathIndex: e.pathIndex,
          distance: e.distance,
          offset: e.offset,
          hp: e.hp,
          maxHp: e.maxHp,
        })),
      projectiles: this.projectiles
        .filter((p) => p.alive)
        .map(({ prevX: _x, prevY: _y, alive: _a, ...p }) => p),
      waves: this.activeWaves.map((w) => ({ ...w, queue: [...w.queue] })),
    };
  }

  /** Reprend une partie sauvegardée sur la même carte. */
  static restore(map: GameMap, config: GameConfig, snap: GameSnapshot, bonuses?: GameBonuses, unlocked?: readonly string[]): Game {
    if (snap.version !== 2 || snap.mapId !== map.id || snap.mapSignature !== mapSignature(map)) {
      throw new Error('sauvegarde incompatible');
    }
    const game = new Game(map, config, {
      mapFactor: snap.mapFactor,
      startMoney: snap.startMoney,
      ...(bonuses ? { bonuses } : {}),
      ...(unlocked ? { unlocked } : {}),
      mode: snap.mode ?? 'classic',
      difficulty: config.difficulties.find((d) => d.id === snap.difficulty) ?? config.difficulties[0]!,
      firstWave: snap.firstWave ?? 1,
      lastWave: snap.lastWave ?? config.waves.total,
    });
    game._endless = snap.endless ?? false;
    game._phase = snap.phase;
    game._money = snap.money;
    game._baseHp = snap.baseHp;
    game._score = snap.score;
    game._kills = snap.kills;
    game._wavesLaunched = snap.wavesLaunched;
    game._wavesCleared = snap.wavesCleared;
    game._countdown = snap.countdown;
    game._time = snap.time;
    game.rng = new Rng(snap.rng);
    game.nextId = snap.nextId;
    game.spawnCount = snap.spawnCount;
    game._freeTowers = snap.freeTowers;
    game._boostedWave = snap.boostedWave;
    game._revived = snap.revived;
    game._lastSupplyWave = snap.lastSupplyWave ?? null;
    game._repairs = snap.repairs ?? 0;
    game._damageTaken = snap.damageTaken ?? game.baseMaxHp - snap.baseHp;
    for (const t of snap.towers) {
      const tc = game.towerConfigs.get(t.type);
      const slot = game.slotsById.get(t.slotId);
      if (!tc || !slot) continue;
      game.addTower({ id: t.id, config: tc, slot, level: t.level, invested: t.invested, cooldown: t.cooldown, angle: t.angle });
    }
    game.refreshBoosts();
    for (const e of snap.enemies) {
      const ec = game.enemyConfigs.get(e.type);
      if (!ec || e.pathIndex >= game.paths.length) continue;
      const enemy: Enemy = { ...e, config: ec, remaining: 0, slow: 0, x: 0, y: 0, prevX: 0, prevY: 0, dirX: 1, dirY: 0, alive: true };
      game.positionEnemy(enemy);
      enemy.prevX = enemy.x;
      enemy.prevY = enemy.y;
      game.enemies.push(enemy);
      game.enemyById.set(enemy.id, enemy);
    }
    for (const p of snap.projectiles) game.projectiles.push({ ...p, prevX: p.x, prevY: p.y, alive: true });
    for (const w of snap.waves) game.activeWaves.push({ ...w, queue: [...w.queue] });
    return game;
  }

  // --- Simulation ------------------------------------------------------------

  step(dt: number): void {
    if (this._phase !== 'running') return;
    this._time += dt;

    if (this._countdown !== null) {
      this._countdown -= dt;
      if (this._countdown <= 0) this.launchNextWave();
    }
    this.updateSpawns(dt);
    this.updateFields();
    this.updateEnemies(dt);
    if (this._phase !== 'running') return;
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.removeResolved();
    this.startBreak();

    if (
      this._phase === 'running' &&
      !this.hasMoreWaves &&
      this.activeWaves.length === 0
    ) {
      this._score += victoryScore(this._baseHp, this.config.score);
      this._phase = 'victory';
      this.events.push({ type: 'gameOver', victory: true, score: this._score });
    }
  }

  /** Pause prévue après cette vague : la suivante attend que le quartier soit dégagé. */
  private hasBreakAfter(wave: number): boolean {
    const every = this.config.waves.breakEvery;
    return every > 0 && wave % every === 0;
  }

  /** Vague de fin de série terminée : pause avant la suivante. */
  private startBreak(): void {
    if (this._phase !== 'running' || this._countdown !== null || !this.isCalm) return;
    if (this._wavesLaunched < this.firstWave || !this.hasMoreWaves) return;
    this._countdown = this.config.waves.breakSeconds;
    this.events.push({ type: 'breakStarted', wave: this._wavesLaunched, seconds: this._countdown });
  }

  private launchNextWave(called = false): void {
    if (!this.hasMoreWaves) {
      this._countdown = null;
      return;
    }
    const number = ++this._wavesLaunched;
    const plan = buildWavePlan(number, this.config.waves, this.rng, this.mapFactor);
    this.activeWaves.push({
      number,
      queue: plan.enemies,
      nextIndex: 0,
      spawnTimer: 0,
      spawnInterval: plan.spawnInterval,
      hpMultiplier: plan.hpMultiplier * this.difficulty.hp,
      pending: plan.enemies.length,
    });
    this._countdown = null;
    this.events.push({ type: 'waveStarted', wave: number, boss: plan.enemies.includes(this.config.waves.boss), called });
  }

  private updateSpawns(dt: number): void {
    for (const wave of this.activeWaves) {
      if (wave.nextIndex >= wave.queue.length) continue;
      wave.spawnTimer -= dt;
      while (wave.spawnTimer <= 0 && wave.nextIndex < wave.queue.length) {
        const config = this.enemyConfigs.get(wave.queue[wave.nextIndex]!);
        if (!config) throw new Error(`Ennemi inconnu : ${wave.queue[wave.nextIndex]}`);
        const pathIndex = this.spawnCount++ % this.paths.length;
        const enemy = this.spawnEnemy(wave, config, pathIndex, config.speed * -wave.spawnTimer);
        if (config.id === this.config.waves.boss) {
          this.events.push({ type: 'bossSpawned', enemyId: enemy.id, wave: wave.number });
        }
        wave.nextIndex++;
        wave.spawnTimer += wave.spawnInterval;
      }
      // Dernier ennemi de la vague apparu : on lance le compte à rebours de la suivante.
      if (
        wave.nextIndex >= wave.queue.length &&
        wave.number === this._wavesLaunched &&
        this.hasMoreWaves &&
        this._countdown === null &&
        !this.hasBreakAfter(wave.number)
      ) {
        this._countdown = this.config.waves.interWaveSeconds;
      }
    }
  }

  private spawnEnemy(wave: ActiveWave, config: EnemyConfig, pathIndex: number, distance: number): Enemy {
    const hp = scaledHp(config.hp, wave.hpMultiplier);
    const max = this.config.waves.laneOffsetMax;
    const enemy: Enemy = {
      id: this.nextId++,
      config,
      wave: wave.number,
      pathIndex,
      distance,
      remaining: 0,
      offset: max > 0 ? this.rng.range(-max, max) : 0,
      hp,
      maxHp: hp,
      slow: 0,
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      dirX: 1,
      dirY: 0,
      alive: true,
    };
    this.positionEnemy(enemy);
    enemy.prevX = enemy.x;
    enemy.prevY = enemy.y;
    this.enemies.push(enemy);
    this.enemyById.set(enemy.id, enemy);
    return enemy;
  }

  private positionEnemy(enemy: Enemy): void {
    const path = this.paths[enemy.pathIndex]!;
    const s = path.sample(enemy.distance, this.sample);
    enemy.x = s.x - s.dirY * enemy.offset;
    enemy.y = s.y + s.dirX * enemy.offset;
    enemy.dirX = s.dirX;
    enemy.dirY = s.dirY;
    enemy.remaining = path.length - enemy.distance;
  }

  /** Champs des purificateurs : chaque virus subit le plus fort ralentissement qui le touche. */
  private updateFields(): void {
    for (const enemy of this.enemies) enemy.slow = 0;
    for (const tower of this.towers) {
      if (tower.config.attack !== 'field') continue;
      const r2 = tower.range * tower.range;
      let any = false;
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.x - tower.x;
        const dy = enemy.y - tower.y;
        if (dx * dx + dy * dy > r2) continue;
        if (tower.slow > enemy.slow) enemy.slow = tower.slow;
        any = true;
      }
      tower.targetId = any ? 0 : null;
    }
  }

  private updateEnemies(dt: number): void {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.prevX = enemy.x;
      enemy.prevY = enemy.y;
      enemy.distance += enemy.config.speed * this.difficulty.speed * (1 - enemy.slow) * dt;
      const path = this.paths[enemy.pathIndex]!;
      if (enemy.distance >= path.length) {
        this.enemyReachedBase(enemy);
        if (this._phase !== 'running') return;
        continue;
      }
      this.positionEnemy(enemy);
    }
  }

  private enemyReachedBase(enemy: Enemy): void {
    enemy.alive = false;
    this._damageTaken += enemy.config.baseDamage;
    this._baseHp = Math.max(0, this._baseHp - enemy.config.baseDamage);
    this.events.push({ type: 'baseHit', damage: enemy.config.baseDamage, baseHp: this._baseHp });
    if (this._baseHp <= 0) {
      this._phase = 'defeat';
      this.pendingResolve = enemy;
      this.events.push({ type: 'gameOver', victory: false, score: this._score });
      return;
    }
    this.resolveEnemy(enemy);
  }

  private updateTowers(dt: number): void {
    for (const tower of this.towers) {
      if (tower.config.attack === 'field' || tower.config.attack === 'support') continue;
      tower.cooldown -= dt;
      const target = selectTarget(tower.x, tower.y, tower.range, this.enemies);
      tower.targetId = target ? target.id : null;
      if (!target) {
        if (tower.cooldown < 0) tower.cooldown = 0;
        continue;
      }
      tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
      if (tower.cooldown > 0) continue;
      if (tower.config.attack === 'beam') this.fireBeam(tower, target);
      else if (tower.config.attack === 'chain') this.fireChain(tower, target);
      else this.fire(tower, target);
      tower.cooldown = Math.max(0, tower.cooldown + tower.fireInterval);
    }
  }

  /** Rayon instantané (laser UV). */
  private fireBeam(tower: Tower, target: Enemy): void {
    this.events.push({
      type: 'beam',
      towerId: tower.id,
      towerType: tower.config.id,
      fromX: tower.x,
      fromY: tower.y,
      toX: target.x,
      toY: target.y,
    });
    this.damageEnemy(target, tower.damage);
  }

  /** Décharge de l'ioniseur : la cible, puis de proche en proche, de plus en plus faible. */
  private fireChain(tower: Tower, target: Enemy): void {
    const { jumps, range, falloff } = tower.config.chain!;
    const hit = new Set<number>();
    let from: { x: number; y: number } = tower;
    let next: Enemy | null = target;
    let damage = tower.damage;
    for (let i = 0; i <= jumps && next; i++) {
      const enemy: Enemy = next;
      const { x, y } = enemy;
      hit.add(enemy.id);
      this.events.push({
        type: 'beam',
        towerId: tower.id,
        towerType: tower.config.id,
        fromX: from.x,
        fromY: from.y,
        toX: x,
        toY: y,
        ...(i > 0 ? { jump: true } : {}),
      });
      this.damageEnemy(enemy, damage);
      damage *= falloff;
      from = { x, y };
      next = null;
      let nearest = range;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (e.alive && !hit.has(e.id) && d <= nearest) {
          nearest = d;
          next = e;
        }
      }
    }
  }

  private fire(tower: Tower, target: Enemy): void {
    const config = tower.config;
    this.events.push({
      type: 'shot',
      towerId: tower.id,
      towerType: config.id,
      fromX: tower.x,
      fromY: tower.y,
      toX: target.x,
      toY: target.y,
    });
    this.projectiles.push({
      id: this.nextId++,
      towerId: tower.id,
      towerType: config.id,
      x: tower.x,
      y: tower.y,
      prevX: tower.x,
      prevY: tower.y,
      targetId: target.id,
      targetX: target.x,
      targetY: target.y,
      speed: config.projectileSpeed,
      damage: tower.damage,
      splashRadius: config.splashRadius,
      traveled: 0,
      alive: true,
    });
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.prevX = p.x;
      p.prevY = p.y;
      // Projectile à tête chercheuse : suit sa cible tant qu'elle vit, sinon finit sa course.
      const target = this.enemyById.get(p.targetId);
      if (target && target.alive) {
        p.targetX = target.x;
        p.targetY = target.y;
      }
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const travel = p.speed * dt;
      if (dist <= travel) {
        p.x = p.targetX;
        p.y = p.targetY;
        p.traveled += dist;
        p.alive = false;
        this.impact(p, target);
      } else {
        p.x += (dx / dist) * travel;
        p.y += (dy / dist) * travel;
        p.traveled += travel;
      }
    }
  }

  /** Arrivée d'un projectile : une cible (gouttelette) ou toute une zone (nuage du diffuseur). */
  private impact(p: Projectile, target: Enemy | undefined): void {
    this.events.push({ type: 'impact', towerType: p.towerType, x: p.x, y: p.y, radius: p.splashRadius });
    if (p.splashRadius > 0) {
      for (const enemy of candidatesInRadius(p.x, p.y, p.splashRadius, this.enemies)) {
        this.damageEnemy(enemy, p.damage);
      }
    } else if (target && target.alive) {
      this.damageEnemy(target, p.damage);
    }
  }

  private damageEnemy(enemy: Enemy, damage: number): void {
    if (!enemy.alive) return;
    enemy.hp -= damage;
    if (enemy.hp > 0) return;
    enemy.hp = 0;
    enemy.alive = false;
    const reward = enemy.config.reward * (enemy.wave === this._boostedWave ? this.config.ads.boostMultiplier : 1);
    this._money += reward;
    this._kills++;
    this._score += killScore(enemy.config, enemy.wave);
    this.events.push({
      type: 'enemyDefeated',
      enemyId: enemy.id,
      enemyType: enemy.config.id,
      x: enemy.x,
      y: enemy.y,
      reward,
    });
    this.split(enemy);
    this.resolveEnemy(enemy);
  }

  /** Le Méga-virus neutralisé se divise : ses fragments repartent de l'endroit où il était. */
  private split(enemy: Enemy): void {
    const childId = enemy.config.splitInto;
    const count = enemy.config.splitCount ?? 0;
    const config = childId === undefined ? undefined : this.enemyConfigs.get(childId);
    const wave = this.activeWaves.find((w) => w.number === enemy.wave);
    if (!config || count <= 0 || !wave) return;
    wave.pending += count;
    for (let i = 0; i < count; i++) {
      const child = this.spawnEnemy(wave, config, enemy.pathIndex, Math.max(0, enemy.distance - i * 4));
      child.offset = ((i - (count - 1) / 2) * this.config.waves.laneOffsetMax * 2) / Math.max(1, count - 1);
      this.positionEnemy(child);
      child.prevX = child.x;
      child.prevY = child.y;
    }
    this.events.push({ type: 'enemySplit', enemyType: enemy.config.id, x: enemy.x, y: enemy.y, count });
  }

  /** Un ennemi a quitté le jeu (neutralisé ou arrivé à la base) : on met à jour sa vague. */
  private resolveEnemy(enemy: Enemy): void {
    const index = this.activeWaves.findIndex((w) => w.number === enemy.wave);
    if (index < 0) return;
    const wave = this.activeWaves[index]!;
    wave.pending--;
    if (wave.pending > 0) return;

    this.activeWaves.splice(index, 1);
    const bonus = waveBonus(wave.number, this.config.economy);
    this._money += bonus;
    this._score += waveClearScore(wave.number, this.config.score);
    this._wavesCleared++;
    this.events.push({ type: 'waveCleared', wave: wave.number, bonus });
  }

  private removeResolved(): void {
    let write = 0;
    for (const enemy of this.enemies) {
      if (enemy.alive) this.enemies[write++] = enemy;
      else this.enemyById.delete(enemy.id);
    }
    this.enemies.length = write;

    write = 0;
    for (const p of this.projectiles) {
      if (p.alive) this.projectiles[write++] = p;
    }
    this.projectiles.length = write;
  }
}
