import { describe, expect, it } from 'vitest';
import { emptyStats } from '../achievements';
import { afterFailure, afterSuccess, createStageGame, newCareer, retryHelp, stageRules } from '../career';
import { availableTowers, isDifficultyOpen, newTowers, playableDifficulty, starsFor } from '../difficulty';
import { Game } from '../game';
import { newGame, run, straightMap, testConfig } from './helpers';

const config = testConfig();

describe('étoiles et difficultés', () => {
  it('une étoile par palier de vagues terminées', () => {
    expect([0, 9, 10, 25, 30, 44].map((w) => starsFor(w, config.starWaves))).toEqual([0, 0, 1, 2, 3, 3]);
  });

  it('une difficulté s’ouvre en gagnant la précédente sur la même carte', () => {
    expect(isDifficultyOpen('normal', {}, config)).toBe(true);
    expect(isDifficultyOpen('difficile', { normal: 2 }, config)).toBe(false);
    expect(isDifficultyOpen('difficile', { normal: 3 }, config)).toBe(true);
    expect(isDifficultyOpen('expert', { normal: 3 }, config)).toBe(false);
    expect(isDifficultyOpen('inconnue', { normal: 3 }, config)).toBe(false);
  });

  it('la difficulté choisie est ramenée à ce qui est ouvert sur la carte', () => {
    expect(playableDifficulty('expert', {}, config).id).toBe('normal');
    expect(playableDifficulty('expert', { normal: 3 }, config).id).toBe('difficile');
    expect(playableDifficulty('normal', { normal: 3, difficile: 3 }, config).id).toBe('normal');
  });

  it('les virus sont plus résistants et plus rapides en Difficile', () => {
    const first = (id: string) => {
      const game = newGame(straightMap(), config, { difficulty: config.difficulties.find((d) => d.id === id)! });
      game.callNextWave();
      run(game, 1);
      return game.enemies[0]!;
    };
    const [normal, hard] = [first('normal'), first('difficile')];
    expect(hard.maxHp / normal.maxHp).toBeCloseTo(config.difficulties[1]!.hp, 1);
    expect(hard.distance).toBeGreaterThan(normal.distance);
  });
});

describe('dispositifs à débloquer', () => {
  it('deux au départ, les autres selon les compteurs', () => {
    expect(availableTowers([], config.towers)).toEqual(['pulverisateur', 'diffuseur']);
    const stats = { ...emptyStats(), bestWave: 5 };
    expect(newTowers(stats, [], config.towers).map((t) => t.id)).toEqual(['purificateur']);
    expect(newTowers(stats, ['purificateur'], config.towers)).toEqual([]);
  });

  it('un dispositif fermé ne se pose pas, puis se pose dès qu’il est débloqué', () => {
    const game = newGame(straightMap(), config, { unlocked: ['pulverisateur'], startMoney: 1000 });
    expect(game.placeTower(1, 'laser')).toBe('locked');
    expect(game.money).toBe(1000);
    game.unlock('laser');
    expect(game.placeTower(1, 'laser')).toBe('ok');
  });

  it('l’ioniseur touche plusieurs virus d’une seule décharge', () => {
    const game = newGame(straightMap(), testConfig((c) => (c.waves.spawnIntervalStart = c.waves.spawnIntervalMin = 0.2)), { startMoney: 1000 });
    game.placeTower(1, 'ioniseur');
    game.callNextWave();
    let hurt = 0;
    for (let i = 0; i < 100 && hurt < 2; i++) {
      run(game, 0.1);
      hurt = Math.max(hurt, game.enemies.filter((e) => e.hp < e.maxHp).length);
    }
    expect(hurt).toBeGreaterThanOrEqual(2);
    expect(game.drainEvents().some((e) => e.type === 'beam' && e.jump)).toBe(true);
  });

  it('le relais renforce ses voisins, tant qu’il est là', () => {
    const game = newGame(straightMap(), config, { startMoney: 1000 });
    game.placeTower(1, 'pulverisateur');
    game.placeTower(2, 'relais');
    const tower = game.towerAt(1)!;
    expect(tower.boosted).toBeGreaterThan(0);
    game.sellTower(game.towerAt(2)!.id);
    expect(tower.boosted).toBe(0);
  });
});

describe('mode sans fin', () => {
  it('continue après la victoire, sans total, et se reprend après une sauvegarde', () => {
    const game = newGame(straightMap(), testConfig((c) => (c.base.hp = 1e6)));
    expect(game.continueEndless()).toBe(false);
    game.skipToVictory();
    run(game, 0.1);
    expect(game.phase).toBe('victory');
    expect(game.continueEndless()).toBe(true);
    expect(game.phase).toBe('running');
    game.callNextWave();
    expect(game.wavesLaunched).toBe(config.waves.total + 1);
    const again = Game.restore(straightMap(), config, game.snapshot());
    expect(again.endless).toBe(true);
    expect(again.wavesLaunched).toBe(game.wavesLaunched);
  });
});

describe('carrière', () => {
  it('les vagues se suivent d’une étape à l’autre', () => {
    const rules = config.career.stages.map((_, i) => stageRules(i, config));
    expect(rules[0]!.firstWave).toBe(1);
    for (let i = 1; i < rules.length; i++) expect(rules[i]!.firstWave).toBe(rules[i - 1]!.lastWave + 1);
  });

  it('étape réussie : dispositifs (niveau compris) et crédits gardés', () => {
    let career = newCareer();
    const game = createStageGame(straightMap(), career, config, { startMoney: 500 });
    game.placeTower(1, 'pulverisateur');
    game.upgradeTower(game.towerAt(1)!.id);
    game.skipToVictory();
    run(game, 0.1);
    expect(game.phase).toBe('victory');
    career = afterSuccess(career, game);
    expect(career).toMatchObject({ stage: 1, failures: 0, money: game.money });
    const next = createStageGame(straightMap(), career, config);
    expect(next.towerAt(1)).toMatchObject({ level: 1 });
    expect(next.money).toBe(career.money + config.career.stages[1]!.money);
    next.callNextWave();
    expect(next.wavesLaunched).toBe(stageRules(1, config).firstWave);
  });

  it('échec : on recommence l’étape avec un renfort, plafonné', () => {
    let career = { ...newCareer(), stage: 1, money: 40 };
    const before = createStageGame(straightMap(), career, config).money;
    career = afterFailure(career);
    const gain = config.career.stages[1]!.retryMoney;
    expect(createStageGame(straightMap(), career, config).money).toBe(before + gain);
    for (let i = 0; i < 20; i++) career = afterFailure(career);
    expect(retryHelp(career, config)).toBe(gain * config.career.retryMax);
  });
});
