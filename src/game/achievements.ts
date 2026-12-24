import type { AchievementConfig, GameConfig, StatId } from '../config';
import { STAT_IDS } from '../config';
import type { GameEvent } from './events';
import type { GameMode } from './game';

// Succès : des compteurs qui ne font que monter, tirés des événements de la
// simulation, et une liste d'objectifs (balance.json) qui rapportent des gemmes.

export type PlayerStats = Record<StatId, number>;

export function emptyStats(): PlayerStats {
  return Object.fromEntries(STAT_IDS.map((id) => [id, 0])) as PlayerStats;
}

/** État de la partie utile aux compteurs. */
export interface StatContext {
  wavesCleared: number;
  /** PV perdus par la base depuis le début de la partie. */
  damageTaken: number;
  mode: GameMode;
}

/** Ajoute les événements d'une partie aux compteurs (modifie `stats`). */
export function countEvents(
  stats: PlayerStats,
  events: readonly GameEvent[],
  game: StatContext,
  config: Pick<GameConfig, 'enemies' | 'upgrades'>,
): void {
  for (const e of events) {
    switch (e.type) {
      case 'enemyDefeated':
        stats.kills++;
        if (config.enemies.some((c) => c.boss && c.id === e.enemyType)) stats.bosses++;
        break;
      case 'waveCleared':
        stats.bestWave = Math.max(stats.bestWave, game.wavesCleared);
        if (game.damageTaken === 0 && game.mode === 'classic') stats.perfectWaves = Math.max(stats.perfectWaves, game.wavesCleared);
        break;
      case 'waveStarted':
        if (e.called) stats.calledWaves++;
        break;
      case 'towerPlaced':
        stats.towers++;
        break;
      case 'towerUpgraded':
        stats.upgrades++;
        if (e.level >= config.upgrades.maxLevel) stats.maxedTowers++;
        break;
      case 'gameOver':
        // Une étape de carrière a son propre compteur (careerStages).
        if (e.victory && game.mode === 'classic') stats.victories++;
        break;
      default:
        break;
    }
  }
}

/** Succès atteints qui ne sont pas encore débloqués. */
export function newlyUnlocked(
  stats: PlayerStats,
  unlocked: readonly string[],
  achievements: readonly AchievementConfig[],
): AchievementConfig[] {
  return achievements.filter((a) => stats[a.stat] >= a.goal && !unlocked.includes(a.id));
}

export interface AchievementProgress {
  config: AchievementConfig;
  done: boolean;
  /** Valeur du compteur, bornée à l'objectif. */
  value: number;
}

/** Liste affichée : les plus proches d'aboutir d'abord, les succès obtenus à la fin. */
export function achievementProgress(
  stats: PlayerStats,
  unlocked: readonly string[],
  achievements: readonly AchievementConfig[],
): AchievementProgress[] {
  const list = achievements.map((config) => {
    const done = unlocked.includes(config.id);
    return { config, done, value: done ? config.goal : Math.min(config.goal, stats[config.stat]) };
  });
  const ratio = (a: AchievementProgress) => a.value / a.config.goal;
  return list
    .map((a, i) => ({ a, i }))
    .sort((x, y) => Number(x.a.done) - Number(y.a.done) || ratio(y.a) - ratio(x.a) || x.i - y.i)
    .map(({ a }) => a);
}
