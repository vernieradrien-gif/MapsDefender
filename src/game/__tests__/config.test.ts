import { describe, expect, it } from 'vitest';
import { loadConfig, validateConfig } from '../../config';
import { testConfig } from './helpers';

describe('configuration (fidélité au cahier des charges)', () => {
  const config = loadConfig();
  const towers = Object.fromEntries(config.towers.map((t) => [t.id, t]));
  const enemies = Object.fromEntries(config.enemies.map((e) => [e.id, e]));

  it('est valide', () => {
    expect(validateConfig(config)).toEqual([]);
  });

  it('respecte les valeurs du cahier des charges', () => {
    expect(config.economy.startMoney).toBe(200);
    expect(config.base.hp).toBe(20);
    expect(config.waves.total).toBe(30);
    expect(config.waves.prepSeconds).toBe(10);
    expect(config.economy.waveBonusBase).toBe(10);
    expect(config.economy.waveBonusPerWave).toBe(2);
    expect(config.economy.sellRefund).toBe(0.7);
    expect(config.upgrades.maxLevel).toBe(3);
    expect(config.upgrades.costGrowth).toBe(1.6);
    expect(config.waves.bossEvery).toBe(10);
    expect(config.mapScaling.referenceRouteLength).toBe(600);
    expect(config.heightBonus.rangePerMeter).toBe(0.012);
    expect(config.heightBonus.maxBonus).toBe(0.25);
    expect(config.simulation.stepsPerSecond).toBe(60);
    expect(config.simulation.speeds).toEqual([1, 2, 3]);
  });

  it('contient de nombreux dispositifs, deux au départ, avec leurs rôles', () => {
    expect(config.towers.length).toBeGreaterThanOrEqual(15);
    expect(config.towers.filter((t) => !t.unlock).map((t) => t.id)).toEqual(['impulseur', 'mortier']);
    expect(towers.impulseur!.cost).toBe(50);
    expect(towers.mortier!.cost).toBe(100);
    expect(towers.laser!.cost).toBe(150);
    expect(towers.cryo!.cost).toBe(75);
    // Impulseur : cadence rapide, faible dégât, une cible.
    expect(towers.impulseur!.fireInterval).toBeLessThan(towers.mortier!.fireInterval);
    expect(towers.impulseur!.damage).toBeLessThan(towers.mortier!.damage);
    expect(towers.impulseur!.splashRadius).toBe(0);
    // Mortier : zone, lent.
    expect(towers.mortier!.splashRadius).toBeGreaterThan(0);
    // Laser : longue portée, gros dégâts, très lent.
    const laser = towers.laser!;
    for (const other of [towers.impulseur!, towers.mortier!]) {
      expect(laser.range).toBeGreaterThan(other.range);
      expect(laser.damage).toBeGreaterThan(other.damage);
      expect(laser.fireInterval).toBeGreaterThan(other.fireInterval);
    }
    expect(laser.attack).toBe('beam');
    // Cryo : champ qui ralentit de 40 %.
    expect(towers.cryo!.attack).toBe('field');
    expect(towers.cryo!.slow).toBe(0.4);
  });

  it('contient de nombreux robots avec leurs rôles', () => {
    expect(config.enemies.length).toBeGreaterThanOrEqual(24);
    expect(config.enemies.filter((e) => e.boss)).toHaveLength(4);
    expect(enemies.rouleur!.hp).toBe(20);
    expect(enemies.fourmi!.hp).toBe(12);
    expect(enemies.trio!.hp).toBe(60);
    expect(enemies.colosse!.hp).toBe(800);
    expect(enemies.fourmi!.speed).toBeGreaterThan(enemies.rouleur!.speed);
    expect(enemies.blinde!.speed).toBeLessThan(enemies.rouleur!.speed);
    expect(enemies.blinde!.baseDamage).toBeGreaterThan(enemies.trio!.baseDamage);
    expect(config.waves.bosses[0]).toBe('colosse');
    // Chaque robot apparaît quelque part : dans les vagues, comme boss, ou fabriqué par un autre.
    const met = new Set([
      ...config.waves.composition.map((c) => c.enemy),
      ...config.waves.bosses,
      ...config.career.bosses,
      ...config.enemies.flatMap((e) => [e.splitInto, e.spawn?.enemy]),
    ]);
    expect(config.enemies.filter((e) => !met.has(e.id)).map((e) => e.id)).toEqual([]);
    expect(enemies.colosse!.splitInto).toBe('trio');
    expect(enemies.colosse!.splitCount).toBe(3);
  });

  it('signale les erreurs', () => {
    const bad = testConfig((c) => {
      c.towers[0]!.cost = 0;
      c.waves.composition.push({ enemy: 'licorne', fromWave: 1, weight: 1 });
      c.waves.bosses = ['dragon'];
      c.economy.sellRefund = 1.5;
      c.enemies.find((e) => e.id === 'colosse')!.splitInto = 'inconnu';
    });
    const errors = validateConfig(bad).join('\n');
    expect(errors).toMatch(/cost/);
    expect(errors).toMatch(/licorne/);
    expect(errors).toMatch(/dragon/);
    expect(errors).toMatch(/sellRefund/);
    expect(errors).toMatch(/splitInto/);
  });
});
