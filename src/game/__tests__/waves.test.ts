import { describe, expect, it } from 'vitest';
import { Rng } from '../rng';
import {
  bossOf,
  buildWavePlan,
  hpMultiplier,
  scaledHp,
  waveComposition,
  waveEnemyCount,
  waveSpawnInterval,
  waveTypes,
} from '../waves';
import { testConfig } from './helpers';

describe('vagues', () => {
  const config = testConfig();
  const waves = config.waves;

  it('PV = base × croissance^(vague − 1)', () => {
    const g = waves.hpGrowth;
    expect(hpMultiplier(1, waves)).toBe(1);
    expect(hpMultiplier(2, waves)).toBeCloseTo(g, 10);
    expect(hpMultiplier(30, waves)).toBeCloseTo(Math.pow(g, 29), 10);
    expect(scaledHp(20, hpMultiplier(1, waves))).toBe(20);
    expect(scaledHp(20, hpMultiplier(2, waves))).toBe(Math.round(20 * g));
    expect(scaledHp(60, hpMultiplier(10, waves))).toBe(Math.round(60 * Math.pow(g, 9)));
  });

  it('les PV ne descendent jamais sous 1', () => {
    expect(scaledHp(0.1, 1)).toBe(1);
  });

  it('le nombre d’ennemis croît avec la vague', () => {
    expect(waveEnemyCount(1, waves)).toBe(waves.countBase);
    expect(waveEnemyCount(10, waves)).toBe(Math.round(waves.countBase + waves.countPerWave * 9));
    for (let w = 2; w <= waves.total; w++) {
      expect(waveEnemyCount(w, waves)).toBeGreaterThanOrEqual(waveEnemyCount(w - 1, waves));
    }
  });

  it('l’intervalle d’apparition est borné par le minimum', () => {
    for (let w = 1; w <= 100; w++) {
      expect(waveSpawnInterval(w, waves)).toBeGreaterThanOrEqual(waves.spawnIntervalMin);
    }
    expect(waveSpawnInterval(1, waves)).toBe(waves.spawnIntervalStart);
  });

  it('la composition respecte le total et les vagues d’apparition', () => {
    for (let w = 1; w <= waves.total; w++) {
      const count = waveEnemyCount(w, waves);
      const composition = waveComposition(count, waveTypes(w, waves, new Rng(w)));
      let sum = 0;
      for (const [enemy, n] of composition) {
        const entry = waves.composition.find((c) => c.enemy === enemy)!;
        expect(entry.fromWave).toBeLessThanOrEqual(w);
        expect(n).toBeGreaterThanOrEqual(0);
        sum += n;
      }
      expect(sum).toBe(count);
    }
  });

  it('seuls les robots simples apparaissent à la vague 1', () => {
    const composition = waveComposition(10, waveTypes(1, waves, new Rng(1)));
    expect([...composition.keys()]).toEqual(['rouleur']);
  });

  it('répartit selon les poids (plus fort reste)', () => {
    const c = waveComposition(7, [
      { enemy: 'a', fromWave: 1, weight: 4 },
      { enemy: 'b', fromWave: 1, weight: 2 },
      { enemy: 'c', fromWave: 1, weight: 1 },
    ]);
    expect(c.get('a')).toBe(4);
    expect(c.get('b')).toBe(2);
    expect(c.get('c')).toBe(1);
  });

  it('un plan de vague est déterministe pour une même graine', () => {
    const a = buildWavePlan(12, waves, 7);
    const b = buildWavePlan(12, waves, 7);
    expect(a).toEqual(b);
    expect(a.enemies.length).toBe(waveEnemyCount(12, waves));
    expect(buildWavePlan(12, waves, 8).enemies).not.toEqual(a.enemies);
  });

  it('peu de types à la fois, et un nouveau robot est toujours présent à ses débuts', () => {
    for (let w = 1; w <= 60; w++) {
      const types = waveTypes(w, waves, new Rng(w * 31)).map((c) => c.enemy);
      expect(types.length).toBeLessThanOrEqual(waves.typesPerWave);
      expect(new Set(types).size).toBe(types.length);
      for (const c of waves.composition) if (c.fromWave === w) expect(types).toContain(c.enemy);
    }
  });

  it('les boss se succèdent', () => {
    expect([10, 20, 30, 40].map((w) => bossOf(w, waves))).toEqual(['colosse', 'reine', 'argos', 'colosse']);
    expect(bossOf(11, waves)).toBeNull();
  });
});
