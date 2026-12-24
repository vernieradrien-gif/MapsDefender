import { describe, expect, it } from 'vitest';
import { Game } from '../game';
import { newGame, run, straightMap, testConfig } from './helpers';

/** Base solide et robots fragiles : on ne teste que l'enchaînement. */
const config = testConfig((c) => {
  c.waves.breakEvery = 2;
  c.waves.breakSeconds = 20;
  c.base.hp = 1000;
});

/** Avance jusqu'à ce que `until` soit vrai. */
function until(game: Game, condition: () => boolean, maxSeconds = 300): void {
  for (let i = 0; i < maxSeconds * 60 && !condition(); i++) game.step(1 / 60);
  expect(condition()).toBe(true);
}

describe('pauses entre les vagues', () => {
  it('après une série, la vague suivante attend que le quartier soit dégagé', () => {
    const game = newGame(straightMap(), config);
    until(game, () => game.wavesLaunched === 2);
    until(game, () => game.nextWaveCountdown !== null);
    expect(game.isCalm).toBe(true);
    expect(game.nextWaveCountdown).toBeCloseTo(20, 1);
    expect(game.drainEvents().filter((e) => e.type === 'breakStarted')).toHaveLength(1);
    until(game, () => game.wavesLaunched === 3);
  });

  it('une sauvegarde faite pendant la pause reprend au même point', () => {
    const game = newGame(straightMap(), config);
    until(game, () => game.wavesLaunched === 2 && game.nextWaveCountdown !== null);
    run(game, 5);
    game.supply();
    const copy = Game.restore(straightMap(), config, JSON.parse(JSON.stringify(game.snapshot())));
    expect(copy.nextWaveCountdown).toBe(game.nextWaveCountdown);
    expect(copy.canSupply()).toBe(false);
    expect(copy.damageTaken).toBe(game.damageTaken);
  });

  it('reprend une sauvegarde d’avant la version 1.0', () => {
    const { lastSupplyWave: _s, repairs: _r, damageTaken: _d, ...old } = newGame(straightMap(), config).snapshot();
    const game = Game.restore(straightMap(), config, old);
    expect(game.canSupply()).toBe(true);
    expect(game.damageTaken).toBe(0);
  });
});

describe('bonus entre deux vagues', () => {
  it('ravitaillement : jamais pendant une vague, puis toutes les N vagues', () => {
    const game = newGame(straightMap(), config);
    const before = game.money;
    expect(game.supply()).toBe(config.ads.supplyBase);
    expect(game.money).toBe(before + config.ads.supplyBase);
    expect(game.supply()).toBeNull();
    game.callNextWave();
    run(game, 1);
    expect(game.canSupply()).toBe(false);
    until(game, () => game.wavesLaunched === 6 && game.isCalm);
    expect(game.supply()).toBe(config.ads.supplyBase + 6 * config.ads.supplyPerWave);
  });

  it('réparation : seulement si la base est abîmée, un nombre limité de fois', () => {
    const game = newGame(straightMap(), config);
    expect(game.canRepair()).toBe(false);
    until(game, () => game.wavesLaunched === 2 && game.isCalm);
    const damaged = game.baseHp;
    expect(damaged).toBeLessThan(1000);
    for (let i = 0; i < config.ads.repairMax; i++) expect(game.repairBase()).toBe(true);
    expect(game.baseHp).toBe(Math.min(1000, damaged + config.ads.repairMax * config.ads.repairHp));
    expect(game.repairBase()).toBe(false);
  });
});
