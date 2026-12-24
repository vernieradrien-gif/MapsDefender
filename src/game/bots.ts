import type { TowerConfig } from '../config';
import type { Game, Tower } from './game';
import { PreparedPath } from './path';
import { Rng } from './rng';
import { heightBonus, towerStats } from './towers';
import type { TowerSlot } from './types';

// Joueurs automatiques pour l'équilibrage (npm run simulate) et les tests.
// - « moyen » : pose dès qu'il peut, sur un bon emplacement pris un peu au
//   hasard parmi les meilleurs, alterne les tourelles sans réfléchir,
//   améliore de temps en temps ;
// - « bon » : choisit à chaque fois l'action la plus rentable (emplacement,
//   type de tourelle selon la vague, amélioration), quitte à économiser.

/** Emplacements étudiés au plus par le « bon » joueur. */
const MAX_BOT_SLOTS = 250;

export type BotLevel = 'moyen' | 'bon';

/** Mesure de la longueur d'itinéraire à portée d'un point (moyenne par itinéraire, en m). */
export class CoverageSampler {
  /** Points des itinéraires, regroupés par case de `step` m (les itinéraires se superposent), et leur nombre. */
  private readonly samples: { x: number; y: number; n: number }[];
  private readonly routes: number;
  private readonly cache = new Map<number, number>();

  constructor(game: Game, private readonly step = 4) {
    const cells = new Map<string, { x: number; y: number; n: number }>();
    for (const p of game.map.paths) {
      const path = new PreparedPath(p.points);
      for (let d = 0; d <= path.length; d += step) {
        const s = path.sample(d);
        const key = `${Math.floor(s.x / step)},${Math.floor(s.y / step)}`;
        const cell = cells.get(key);
        if (cell) cell.n++;
        else cells.set(key, { x: s.x, y: s.y, n: 1 });
      }
    }
    this.samples = [...cells.values()];
    this.routes = Math.max(1, game.map.paths.length);
  }

  at(x: number, y: number, range: number): number {
    // Clé numérique (au décimètre près) : cette fonction est appelée des millions de fois par partie.
    const key = ((Math.round(x * 10) + 50_000) * 100_000 + Math.round(y * 10) + 50_000) * 5_000 + Math.round(range * 10);
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    const r2 = range * range;
    let total = 0;
    for (const p of this.samples) if ((p.x - x) ** 2 + (p.y - y) ** 2 <= r2) total += p.n;
    const value = (total * this.step) / this.routes;
    this.cache.set(key, value);
    return value;
  }
}

export function createBot(game: Game, level: BotLevel, seed = 1): () => void {
  return level === 'bon' ? createGoodBot(game) : createAverageBot(game, seed);
}

/** Dégâts par seconde « utiles » d'un type de tourelle, selon la vague. */
function damageValue(config: TowerConfig, damage: number, fireInterval: number, wave: number): number {
  if (config.attack === 'field' || config.attack === 'support') return 0;
  // Un dispositif qui ne touche que le sol (ou que les airs) ne sert pas contre tout le monde.
  const share = config.targets === 'air' ? (wave >= 6 ? 0.3 : 0) : config.targets === 'ground' ? 0.85 : 1;
  const dps = (damage / fireInterval) * share;
  if (config.priority === 'strong') return dps * (wave >= 12 ? 0.6 : 0.2);
  if (config.attack === 'pulse') return dps * (config.knockback ? 3 : 2.2);
  if (config.ramp) return dps * (wave >= 12 ? 1 + (config.ramp.max - 1) * 0.5 : 0.7);
  if (config.dot) return dps * (1 + config.dot.factor * 0.6);
  if (config.stun) return dps * 3;
  if (config.attack === 'beam') return dps * (wave >= 8 ? 1.1 : 0.5); // trop puissant contre les petits robots
  if (config.chain) {
    let hits = 1;
    for (let i = 1; i <= config.chain.jumps; i++) hits += config.chain.falloff ** i * 0.5;
    return dps * hits;
  }
  return config.splashRadius > 0 ? dps * 2 : dps;
}

function createGoodBot(game: Game): () => void {
  const sampler = new CoverageSampler(game);
  // Très grandes cartes : seulement les emplacements qui voient passer le plus de robots.
  const reference = game.config.towers[0]!.range;
  const slots = [...game.map.slots]
    .sort((a, b) => sampler.at(b.x, b.y, reference) - sampler.at(a.x, a.y, reference) || a.id - b.id)
    .slice(0, MAX_BOT_SLOTS);

  const value = (config: TowerConfig, slot: TowerSlot, level: number) => {
    const stats = towerStats(config, level, heightBonus(slot, game.config.heightBonus));
    const covered = sampler.at(slot.x, slot.y, stats.range);
    const wave = Math.max(1, game.wavesLaunched);
    if (config.support && config.support !== 'damage') return 0; // radar et recycleur : laissés au joueur
    if (config.attack === 'support') {
      // Un relais vaut les dégâts qu'il ajoute aux dispositifs voisins, moins ce qu'un autre relais donne déjà.
      let gain = 0;
      for (const t of game.towers) {
        if (t.slotId === slot.id || Math.hypot(t.x - slot.x, t.y - slot.y) > stats.range) continue;
        const already = level > 0 ? Math.min(t.boosted, stats.boost) : t.boosted;
        gain += (sampler.at(t.x, t.y, t.range) * damageValue(t.config, t.damage, t.fireInterval, wave) * Math.max(0, stats.boost - already)) / (1 + t.boosted);
      }
      return gain;
    }
    if (config.attack !== 'field') return covered * damageValue(config, stats.damage, stats.fireInterval, wave);
    // Un champ ralentisseur vaut par les tourelles qui tirent dans sa zone,
    // et presque rien là où un autre champ ralentit déjà (les ralentissements ne se cumulent pas).
    let support = 0;
    let overlap = 0;
    for (const t of game.towers) {
      const d = Math.hypot(t.x - slot.x, t.y - slot.y);
      if (t.config.attack === 'support') continue;
      if (t.config.attack === 'field') {
        if (t.slotId !== slot.id) overlap = Math.max(overlap, Math.max(0, 1 - d / (t.range + stats.range)));
        continue;
      }
      if (d < t.range + stats.range * 0.5) support += damageValue(t.config, t.damage, t.fireInterval, wave);
    }
    return covered * support * (stats.slow / (1 - stats.slow)) * 0.6 * (1 - overlap) ** 2;
  };

  return () => {
    for (let guard = 0; guard < 6; guard++) {
      let best: { score: number; cost: number; run: () => void } | null = null;
      // Il économise pour une bonne action, mais pas pendant plusieurs vagues.
      const limit = game.money + 60 + 15 * game.wavesLaunched;
      const consider = (score: number, cost: number, run: () => void) => {
        if (score > 0 && cost <= limit && (!best || score > best.score)) best = { score, cost, run };
      };
      for (const config of game.config.towers) {
        if (!game.isUnlocked(config.id)) continue;
        let bestSlot: TowerSlot | null = null;
        let bestValue = 0;
        for (const slot of slots) {
          if (game.towerAt(slot.id)) continue;
          const v = value(config, slot, 0);
          if (v > bestValue) {
            bestValue = v;
            bestSlot = slot;
          }
        }
        if (bestSlot) {
          const slot = bestSlot;
          consider(bestValue / config.cost, config.cost, () => game.placeTower(slot.id, config.id));
        }
      }
      for (const tower of game.towers) {
        const cost = game.nextUpgradeCost(tower);
        const slot = game.slot(tower.slotId);
        if (cost === null || !slot) continue;
        const gain = value(tower.config, slot, tower.level + 1) - value(tower.config, slot, tower.level);
        consider(gain / cost, cost, () => game.upgradeTower(tower.id));
      }
      const chosen = best as { score: number; cost: number; run: () => void } | null;
      if (!chosen || chosen.cost > game.money) return; // on économise pour la meilleure action
      chosen.run();
    }
  };
}

function createAverageBot(game: Game, seed: number): () => void {
  const rng = new Rng(seed);
  const sampler = new CoverageSampler(game);
  const cycle = ['impulseur', 'impulseur', 'mortier', 'impulseur', 'cryo', 'mortier', 'intercepteur', 'laser'];
  const typical = game.config.towers.find((t) => t.id === 'impulseur') ?? game.config.towers[0]!;
  const ranked = [...game.map.slots].sort(
    (a, b) => sampler.at(b.x, b.y, typical.range) - sampler.at(a.x, a.y, typical.range) || a.id - b.id,
  );
  let placed = 0;
  let calls = 0;

  return () => {
    // Un joueur moyen réagit moins vite : il agit une fois sur quatre.
    if (calls++ % 4 !== 0) return;
    const free = ranked.filter((s) => !game.towerAt(s.id));
    const planned = game.config.towers.find((t) => t.id === cycle[placed % cycle.length]);
    const want = planned && game.isUnlocked(planned.id) ? planned : typical;
    if (free.length > 0 && game.money >= want.cost) {
      // Il vise les rues proches de la base sans calculer : un emplacement au hasard parmi les meilleurs 35 %.
      const pool = free.slice(0, Math.max(1, Math.ceil(free.length * 0.35)));
      const slot = pool[Math.floor(rng.next() * pool.length)]!;
      if (game.placeTower(slot.id, want.id) === 'ok') placed++;
      return;
    }
    // De temps en temps, il améliore la tourelle la moins chère à améliorer.
    const upgradable = game.towers
      .map((t) => ({ t, cost: game.nextUpgradeCost(t) }))
      .filter((u): u is { t: Tower; cost: number } => u.cost !== null)
      .sort((a, b) => a.cost - b.cost);
    const cheapest = upgradable[0];
    const saving = free.length > 0 ? want.cost : 0;
    if (cheapest && game.money >= cheapest.cost + saving && rng.next() < 0.3) game.upgradeTower(cheapest.t.id);
  };
}

export interface PlayResult {
  victory: boolean;
  /** Vague atteinte (30 en cas de victoire). */
  wave: number;
  baseHp: number;
  maxEnemies: number;
  towers: number;
  upgrades: number;
  seconds: number;
}

/** Joue une partie jusqu'au bout, l'IA agissant toutes les 0,5 s de jeu. */
export function playGame(game: Game, act: () => void, maxSeconds = 4 * 3600): PlayResult {
  const dt = 1 / 60;
  let maxEnemies = 0;
  let steps = 0;
  while (!game.isOver && steps < maxSeconds * 60) {
    if (steps % 30 === 0) act();
    game.step(dt);
    game.drainEvents();
    steps++;
    if (game.enemies.length > maxEnemies) maxEnemies = game.enemies.length;
  }
  return {
    victory: game.phase === 'victory',
    wave: game.wavesLaunched,
    baseHp: game.baseHp,
    maxEnemies,
    towers: game.towers.length,
    upgrades: game.towers.reduce((s, t) => s + t.level, 0),
    seconds: game.time,
  };
}

