import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../events';
import type { Enemy, Game } from '../game';
import { countersOf, recordRobots, traitsOf } from '../bestiary';
import { currentId } from '../legacy';
import { newGame, run, straightMap, testConfig } from './helpers';

const config = testConfig();
const robot = (id: string) => config.enemies.find((e) => e.id === id)!;

/** Partie où toutes les vagues ne contiennent qu'un robot du type demandé, sur une rue de 600 m. */
function duel(id: string, towers: string[] = [], count = 1): Game {
  const cfg = testConfig((c) => {
    c.waves.composition = [{ enemy: id, fromWave: 1, weight: 1 }];
    Object.assign(c.waves, { countBase: count, countPerWave: 0, laneOffsetMax: 0, bossEvery: 1000 });
  });
  const map = straightMap();
  map.paths = [{ id: 'p', points: [{ x: 0, y: 0 }, { x: 600, y: 0 }] }];
  map.base = { x: 600, y: 0 };
  map.slots = [40, 52].map((x, i) => ({ id: i + 1, x, y: 12, kind: 'pad' as const, elevation: 0.6, buildingId: null }));
  const game = newGame(map, cfg, { startMoney: 5000 });
  towers.forEach((tower, i) => expect(game.placeTower(i + 1, tower)).toBe('ok'));
  game.callNextWave();
  return game;
}

/** Avance jusqu'à ce que `done` soit vrai (60 s au plus) ; renvoie les événements. */
function until(game: Game, done: (events: GameEvent[]) => boolean): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 3600 && !done(events); i++) {
    game.step(1 / 60);
    events.push(...game.drainEvents());
  }
  expect(done(events)).toBe(true);
  return events;
}
const first = (game: Game): Enemy => game.enemies[0]!;

describe('capacités des robots', () => {
  it('le bouclier encaisse d’abord, puis se recharge après un répit', () => {
    const game = duel('egide', ['impulseur']);
    until(game, () => (first(game)?.shield ?? 1e9) < (first(game)?.maxShield ?? 0));
    const e = first(game);
    expect(e.hp).toBe(e.maxHp);
    game.sellTower(game.towers[0]!.id);
    run(game, config.effects.shieldDelay + 5);
    expect(e.shield).toBeCloseTo(e.maxShield);
  });

  it('le blindage réduit les dégâts, sauf ceux du Perceur', () => {
    const lost = (id: string) => {
      const game = duel('titan', [id]);
      until(game, () => (first(game)?.hp ?? 1e9) < (first(game)?.maxHp ?? 0));
      return first(game).maxHp - first(game).hp;
    };
    expect(lost('perceur')).toBeCloseTo(75);
    expect(lost('laser')).toBeCloseTo(85 * (1 - robot('titan').armor!));
  });

  it('le Miroir renvoie une partie des rayons', () => {
    const game = duel('miroir', ['laser']);
    until(game, () => (first(game)?.hp ?? 1e9) < (first(game)?.maxHp ?? 0));
    expect(first(game).maxHp - first(game).hp).toBeCloseTo(85 * 0.3);
  });

  it('les robots volants échappent au Mortier, pas à l’Intercepteur', () => {
    const mortar = duel('drone', ['mortier']);
    run(mortar, 6);
    expect(mortar.kills).toBe(0);
    const anti = duel('drone', ['intercepteur']);
    run(anti, 6);
    expect(anti.kills).toBe(1);
  });

  it('le Spectre n’est visé que de près, sauf avec un Radar', () => {
    const seenAt = (towers: string[]) => {
      const game = duel('spectre', towers);
      until(game, (events) => events.some((e) => e.type === 'shot'));
      return first(game).x;
    };
    expect(seenAt(['impulseur', 'radar'])).toBeLessThan(seenAt(['impulseur']) - 10);
  });

  it('le Phénix redémarre une seule fois', () => {
    const game = duel('phenix', ['impulseur', 'laser']);
    const events = until(game, (list) => list.some((e) => e.type === 'enemyDefeated'));
    expect(events.filter((e) => e.type === 'enemyRevived')).toHaveLength(1);
  });

  it('le Pilleur vole des crédits sans abîmer la base', () => {
    const game = duel('pilleur');
    const { money, baseHp } = game;
    const stolen = until(game, (list) => list.some((e) => e.type === 'stolen')).find((e) => e.type === 'stolen');
    expect(stolen).toMatchObject({ amount: robot('pilleur').steal });
    expect(game.baseHp).toBe(baseHp);
    expect(game.money).toBeLessThan(money + 100);
  });

  it('la Ruche fabrique des Fourmis, sans dépasser son maximum ; la vague attend les dernières', () => {
    const game = duel('ruche');
    // Les Fourmis vont vite et sortent en route : on compte toutes celles de la première vague.
    const made = new Set<number>();
    for (let i = 0; i < 22 * 60; i++) {
      game.step(1 / 60);
      for (const e of game.enemies) if (e.config.id === 'fourmi' && e.wave === 1) made.add(e.id);
    }
    expect(made.size).toBe(robot('ruche').spawn!.max);
    expect(game.wavesCleared).toBe(0);
  });

  it('le Sauteur bondit en avant ; le Tout-terrain ignore le froid', () => {
    const jumper = duel('sauteur');
    const blink = until(jumper, (list) => list.some((e) => e.type === 'enemyBlinked')).find((e) => e.type === 'enemyBlinked');
    expect(blink?.type === 'enemyBlinked' && blink.toX - blink.fromX).toBeCloseTo(35);
    const cold = duel('toutterrain', ['cryo']);
    until(cold, () => (first(cold)?.x ?? 0) > 40);
    expect(first(cold).slow).toBe(0);
  });

  it('le Lance-filet immobilise, le Repousseur fait reculer', () => {
    const net = duel('titan', ['filet']);
    until(net, () => (first(net)?.stunned ?? 0) > 0);
    const push = duel('titan', ['repousseur']);
    let back = false;
    let last = 0;
    until(push, () => {
      const x = first(push)?.x ?? 0;
      back ||= x < last - 5;
      last = x;
      return back;
    });
  });

  it('le Pirate continue d’agir après le coup, malgré le blindage', () => {
    const game = duel('titan', ['pirate']);
    until(game, () => (first(game)?.dot.left ?? 0) > 0);
    const before = first(game).hp;
    game.sellTower(game.towers[0]!.id);
    run(game, 1);
    expect(before - first(game).hp).toBeCloseTo(10, 0);
  });

  it('le Recycleur augmente les crédits gagnés', () => {
    const reward = (towers: string[]) => {
      const game = duel('rouleur', towers);
      const e = until(game, (list) => list.some((x) => x.type === 'enemyDefeated')).find((x) => x.type === 'enemyDefeated');
      return e?.type === 'enemyDefeated' ? e.reward : 0;
    };
    expect(reward(['impulseur', 'recycleur'])).toBeGreaterThan(reward(['impulseur']));
  });

  it('l’aperçu annonce exactement la vague suivante', () => {
    const game = newGame(straightMap(), testConfig(), { startMoney: 0 });
    for (let wave = 1; wave <= 3; wave++) {
      const total = [...game.nextWave().values()].reduce((a, b) => a + b, 0);
      expect(total).toBeGreaterThan(0);
      expect([...game.nextWave().keys()].every((id) => robot(id))).toBe(true);
      expect(game.nextWave()).toEqual(game.nextWave());
      game.callNextWave();
      run(game, 12);
    }
  });
});

describe('bestiaire', () => {
  it('note les robots rencontrés et compte les neutralisés', () => {
    const records = {};
    expect(recordRobots(records, [{ config: robot('drone') }], [])).toEqual(['drone']);
    const kill: GameEvent = { type: 'enemyDefeated', enemyId: 1, enemyType: 'drone', x: 0, y: 0, reward: 1 };
    expect(recordRobots(records, [{ config: robot('drone') }], [kill, kill])).toEqual([]);
    expect(records).toEqual({ drone: 2 });
  });

  it('chaque robot a au moins un dispositif conseillé, capable de l’atteindre', () => {
    for (const e of config.enemies) {
      const ids = countersOf(e, config.towers);
      expect(ids.length, e.id).toBeGreaterThan(0);
      for (const id of ids) {
        const tower = config.towers.find((t) => t.id === id)!;
        expect(tower.targets === undefined || (tower.targets === 'air') === Boolean(e.flying), `${e.id} / ${id}`).toBe(true);
      }
    }
    expect(countersOf(robot('drone'), config.towers)).toContain('intercepteur');
    expect(countersOf(robot('blinde'), config.towers)).toContain('perceur');
    expect(countersOf(robot('spectre'), config.towers)).toContain('radar');
    expect(traitsOf(robot('rouleur'))).toEqual([]);
  });

  it('tous les robots peuvent être rencontrés', () => {
    const { waves, career } = config;
    const met = new Set([...waves.composition.map((c) => c.enemy), ...waves.bosses, ...career.bosses]);
    for (const e of config.enemies) for (const id of [e.splitInto, e.spawn?.enemy]) if (id) met.add(id);
    expect(config.enemies.filter((e) => !met.has(e.id)).map((e) => e.id)).toEqual([]);
  });

  it('les anciens identifiants sont traduits vers des robots et dispositifs qui existent', () => {
    const ids = new Set([...config.enemies, ...config.towers].map((x) => x.id));
    for (const old of ['virus', 'variant', 'amas', 'megavirus', 'pulverisateur', 'diffuseur', 'purificateur', 'ioniseur']) {
      expect(ids.has(currentId(old)), old).toBe(true);
    }
    expect(currentId('laser')).toBe('laser');
  });
});
