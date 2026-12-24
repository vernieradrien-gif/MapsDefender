import type { CareerStageConfig, DifficultyConfig, GameConfig } from '../config';
import { Game, type CarriedTower } from './game';
import type { GameBonuses } from './progression';
import type { GameMap } from './types';

// Mode Carrière : des étapes sur le même quartier, de plus en plus grand. On
// garde ses dispositifs et ses crédits d'une étape à l'autre ; un échec fait
// recommencer l'étape comme elle avait commencé, avec un renfort de crédits.

/** Avancement d'une carrière (données simples, enregistrées avec la progression). */
export interface CareerProgress {
  /** Étape à jouer (à partir de 0) ; égale au nombre d'étapes quand la carrière est terminée. */
  stage: number;
  /** Échecs sur l'étape en cours. */
  failures: number;
  /** Crédits et dispositifs gardés de l'étape précédente. */
  money: number;
  towers: CarriedTower[];
}

export const newCareer = (): CareerProgress => ({ stage: 0, failures: 0, money: 0, towers: [] });

/**
 * Règles de l'étape `stage` : une carrière dont les premières cartes étaient
 * injouables a moins d'étapes et saute les premières règles seulement pour la
 * taille ; les vagues, elles, commencent toujours à 1.
 */
export function stageRules(stage: number, config: GameConfig): CareerStageConfig & { firstWave: number; lastWave: number } {
  const stages = config.career.stages;
  const rules = stages[Math.min(stage, stages.length - 1)]!;
  const firstWave = 1 + stages.slice(0, stage).reduce((sum, s) => sum + s.waves, 0);
  return { ...rules, firstWave, lastWave: firstWave + rules.waves - 1 };
}

/** Renfort de crédits après des échecs sur la même étape. */
export const retryHelp = (career: CareerProgress, config: GameConfig) =>
  stageRules(career.stage, config).retryMoney * Math.min(career.failures, config.career.retryMax);

/** Configuration des parties de carrière : les PV des robots montent moins vite, mais plus longtemps. */
export const careerConfig = (config: GameConfig): GameConfig => ({
  ...config,
  waves: { ...config.waves, hpGrowth: config.career.hpGrowth, bosses: config.career.bosses },
});

export interface StageOptions {
  bonuses?: GameBonuses;
  unlocked?: readonly string[];
  difficulty?: DifficultyConfig;
  prepSeconds?: number;
  startMoney?: number;
}

/** Partie de l'étape en cours. `config` est la configuration normale. */
export function createStageGame(map: GameMap, career: CareerProgress, config: GameConfig, options: StageOptions = {}): Game {
  const rules = stageRules(career.stage, config);
  const own = careerConfig(config);
  const help = retryHelp(career, config);
  const first = career.stage === 0;
  const { startMoney, bonuses, ...rest } = options;
  const start = first ? config.economy.startMoney + (bonuses?.startMoney ?? 0) : career.money + rules.money;
  return new Game(map, own, {
    ...rest,
    mode: 'career',
    firstWave: rules.firstWave,
    lastWave: rules.lastWave,
    startMoney: startMoney ?? start + help,
    // Les Pulvérisateurs offerts ne le sont qu'au début de la carrière.
    ...(bonuses ? { bonuses: first ? bonuses : { ...bonuses, freeTowers: 0 } } : {}),
    carried: career.towers,
  });
}

/** Étape réussie : la suivante commence avec les dispositifs et les crédits de celle-ci. */
export const afterSuccess = (career: CareerProgress, game: Game): CareerProgress => ({
  stage: career.stage + 1,
  failures: 0,
  money: game.money,
  towers: game.carryTowers(),
});

export const afterFailure = (career: CareerProgress): CareerProgress => ({ ...career, failures: career.failures + 1 });
