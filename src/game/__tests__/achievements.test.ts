import { describe, expect, it } from 'vitest';
import { achievementProgress, countEvents, emptyStats, newlyUnlocked } from '../achievements';
import { createBot } from '../bots';
import { newGame, run, testConfig } from './helpers';

describe('succès', () => {
  const config = testConfig();

  it('compte ce qui arrive en partie', () => {
    const stats = emptyStats();
    const context = { wavesCleared: 3, damageTaken: 0, mode: 'classic' as const };
    countEvents(
      stats,
      [
        { type: 'enemyDefeated', enemyId: 1, enemyType: 'virus', x: 0, y: 0, reward: 1 },
        { type: 'enemyDefeated', enemyId: 2, enemyType: config.waves.boss, x: 0, y: 0, reward: 1 },
        { type: 'waveStarted', wave: 4, boss: false, called: true },
        { type: 'waveStarted', wave: 5, boss: false, called: false },
        { type: 'towerUpgraded', towerId: 1, level: 1, cost: 1 },
        { type: 'towerUpgraded', towerId: 1, level: config.upgrades.maxLevel, cost: 1 },
        { type: 'waveCleared', wave: 3, bonus: 1 },
      ],
      context,
      config,
    );
    expect(stats).toMatchObject({ kills: 2, bosses: 1, calledWaves: 1, upgrades: 2, maxedTowers: 1, bestWave: 3, perfectWaves: 3 });
    // La base a perdu des PV : la vague compte, mais pas comme « sans dégât ».
    countEvents(stats, [{ type: 'waveCleared', wave: 4, bonus: 1 }], { wavesCleared: 4, damageTaken: 1, mode: 'classic' }, config);
    expect(stats).toMatchObject({ bestWave: 4, perfectWaves: 3 });
    // Une partie moins bonne ne fait pas reculer le record.
    countEvents(stats, [{ type: 'waveCleared', wave: 1, bonus: 1 }], { wavesCleared: 1, damageTaken: 0, mode: 'classic' }, config);
    expect(stats.bestWave).toBe(4);
  });

  it('débloque chaque succès une seule fois', () => {
    const stats = { ...emptyStats(), kills: 60 };
    const first = newlyUnlocked(stats, [], config.achievements);
    expect(first.map((a) => a.id)).toEqual(['virus-50']);
    expect(newlyUnlocked(stats, ['virus-50'], config.achievements)).toEqual([]);
  });

  it('affiche d’abord les plus proches, puis les succès obtenus', () => {
    const list = achievementProgress({ ...emptyStats(), kills: 499 }, ['virus-50'], config.achievements);
    expect(list[0]!.config.id).toBe('virus-500');
    expect(list.at(-1)).toMatchObject({ done: true, value: 50, config: { id: 'virus-50' } });
  });

  it('au moins quatre succès dès la première partie d’un débutant', () => {
    const game = newGame(undefined, config, { startMoney: 400 });
    const stats = emptyStats();
    const act = createBot(game, 'bon');
    for (let i = 0; i < 400 && !game.isOver; i++) {
      act();
      run(game, 1);
      countEvents(stats, game.drainEvents(), game, config);
    }
    expect(newlyUnlocked(stats, [], config.achievements).length).toBeGreaterThanOrEqual(4);
  });
});
