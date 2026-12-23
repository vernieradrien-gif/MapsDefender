import type { DifficultyConfig, GameConfig, TowerConfig } from '../config';
import type { PlayerStats } from './achievements';

// Progression du joueur sur une carte (étoiles, difficultés) et dispositifs à débloquer.

/** Étoiles gagnées sur une carte, par difficulté. */
export type StarRecord = Record<string, number>;

/** Étoiles d'une partie : une par palier de vagues terminées (le dernier palier = victoire). */
export const starsFor = (wavesCleared: number, starWaves: readonly number[]): number =>
  starWaves.filter((w) => wavesCleared >= w).length;

/** Une difficulté s'ouvre en gagnant la précédente (toutes ses étoiles) sur la même carte. */
export function isDifficultyOpen(id: string, stars: StarRecord, config: Pick<GameConfig, 'difficulties' | 'starWaves'>): boolean {
  const index = config.difficulties.findIndex((d) => d.id === id);
  if (index <= 0) return index === 0;
  return (stars[config.difficulties[index - 1]!.id] ?? 0) >= config.starWaves.length;
}

/** Difficulté choisie si elle est ouverte sur cette carte, sinon la plus dure de celles qui la précèdent. */
export function playableDifficulty(
  wanted: string,
  stars: StarRecord,
  config: Pick<GameConfig, 'difficulties' | 'starWaves'>,
): DifficultyConfig {
  let best = config.difficulties[0]!;
  for (const d of config.difficulties) {
    if (!isDifficultyOpen(d.id, stars, config)) break;
    best = d;
    if (d.id === wanted) break;
  }
  return best;
}

export const countStars = (stars: StarRecord): number => Object.values(stars).reduce((sum, n) => sum + n, 0);

/** Dispositifs utilisables : ceux du départ et ceux que le joueur a débloqués. */
export const availableTowers = (earned: readonly string[], towers: readonly TowerConfig[]): string[] =>
  towers.filter((t) => !t.unlock || earned.includes(t.id)).map((t) => t.id);

/** Dispositifs dont la condition vient d'être remplie. */
export const newTowers = (stats: PlayerStats, earned: readonly string[], towers: readonly TowerConfig[]): TowerConfig[] =>
  towers.filter((t) => t.unlock && !earned.includes(t.id) && stats[t.unlock.stat] >= t.unlock.goal);
