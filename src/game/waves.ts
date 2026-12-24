import type { WaveCompositionEntry, WavesConfig } from '../config';
import { Rng } from './rng';

export interface WavePlan {
  number: number;
  /** Identifiants des ennemis, dans l'ordre d'apparition. */
  enemies: string[];
  /** Secondes entre deux apparitions. */
  spawnInterval: number;
  hpMultiplier: number;
}

/** Multiplicateur de PV : hpGrowth^(vague − 1). */
export function hpMultiplier(wave: number, waves: WavesConfig): number {
  return Math.pow(waves.hpGrowth, wave - 1);
}

/** PV d'un ennemi à une vague donnée : PV de base × hpGrowth^(vague − 1), arrondi. */
export function scaledHp(baseHp: number, multiplier: number): number {
  return Math.max(1, Math.round(baseHp * multiplier));
}

/** Nombre d'ennemis ordinaires : (countBase + countPerWave × (vague − 1)) × facteur de carte. */
export function waveEnemyCount(wave: number, waves: WavesConfig, factor = 1): number {
  return Math.max(1, Math.round((waves.countBase + waves.countPerWave * (wave - 1)) * factor));
}

/** Une vague de boss toutes les `bossEvery` vagues. */
export function isBossWave(wave: number, waves: WavesConfig): boolean {
  return wave % waves.bossEvery === 0;
}

/** Boss de cette vague (ils se succèdent), ou null. */
export const bossOf = (wave: number, waves: WavesConfig): string | null =>
  isBossWave(wave, waves) ? waves.bosses[(wave / waves.bossEvery - 1) % waves.bosses.length]! : null;

/**
 * Types de robots d'une vague : peu à la fois, pour rester lisible. Celui qui
 * fait ses débuts y est toujours ; les autres sont tirés selon leur poids.
 */
export function waveTypes(wave: number, waves: WavesConfig, rng: Rng): WaveCompositionEntry[] {
  const pool = waves.composition.filter((c) => c.fromWave <= wave);
  if (pool.length <= waves.typesPerWave) return pool;
  const chosen = pool.filter((c) => c.fromWave === wave);
  const rest = pool.filter((c) => c.fromWave !== wave);
  while (chosen.length < waves.typesPerWave && rest.length > 0) {
    let r = rng.next() * rest.reduce((sum, c) => sum + c.weight, 0);
    const i = rest.findIndex((c) => (r -= c.weight) < 0);
    chosen.push(...rest.splice(i < 0 ? rest.length - 1 : i, 1));
  }
  return chosen;
}

export function waveSpawnInterval(wave: number, waves: WavesConfig): number {
  return Math.max(
    waves.spawnIntervalMin,
    waves.spawnIntervalStart + waves.spawnIntervalPerWave * (wave - 1),
  );
}

/**
 * Répartit `count` ennemis entre les types de la vague,
 * proportionnellement à leur poids (méthode du plus fort reste).
 */
export function waveComposition(count: number, eligible: readonly WaveCompositionEntry[]): Map<string, number> {
  const totalWeight = eligible.reduce((sum, c) => sum + c.weight, 0);
  const result = new Map<string, number>();
  if (eligible.length === 0 || totalWeight <= 0) return result;

  const shares = eligible.map((c, index) => {
    const exact = (count * c.weight) / totalWeight;
    return { enemy: c.enemy, index, floor: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let remaining = count - shares.reduce((sum, s) => sum + s.floor, 0);
  const byRest = [...shares].sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const share of byRest) {
    if (remaining <= 0) break;
    share.floor += 1;
    remaining -= 1;
  }
  for (const share of shares) {
    result.set(share.enemy, (result.get(share.enemy) ?? 0) + share.floor);
  }
  return result;
}

/**
 * Plan complet d'une vague, déterminé par la graine de la partie et le numéro
 * de la vague (on peut donc l'annoncer à l'avance). Le boss, s'il y en a un,
 * ferme la marche.
 */
export function buildWavePlan(wave: number, waves: WavesConfig, seed: number, factor = 1): WavePlan {
  const rng = new Rng((seed ^ Math.imul(wave, 0x9e3779b1)) >>> 0);
  const count = waveEnemyCount(wave, waves, factor);
  const enemies: string[] = [];
  for (const [enemy, n] of waveComposition(count, waveTypes(wave, waves, rng))) {
    for (let i = 0; i < n; i++) enemies.push(enemy);
  }
  rng.shuffle(enemies);
  const boss = bossOf(wave, waves);
  if (boss) enemies.push(boss);
  return {
    number: wave,
    enemies,
    spawnInterval: waveSpawnInterval(wave, waves),
    hpMultiplier: hpMultiplier(wave, waves),
  };
}
