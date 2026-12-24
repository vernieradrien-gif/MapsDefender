// Équilibrage du mode Carrière : étapes jouées à la suite par les joueurs
// automatiques, avec reprise après un échec. Quartiers imaginaires, et vrais
// lieux si leurs données sont dans scripts/.cache/career (measure-career.ts).
//
//   npm run simulate-career                       # 2 quartiers imaginaires
//   npm run simulate-career -- --place lyon       # un vrai lieu gardé en cache
//   npm run simulate-career -- --upgrades 0.5     # joueur à moitié équipé
//   npm run simulate-career -- --towers all       # tous les dispositifs débloqués
//   npm run simulate-career -- --growth 1.09      # essai d'une autre montée des PV

import { readFileSync } from 'node:fs';
import { loadConfig } from '../src/config';
import { createBot, playGame, type BotLevel } from '../src/game/bots';
import { afterFailure, afterSuccess, createStageGame, newCareer } from '../src/game/career';
import { bonusesFrom } from '../src/game/progression';
import { buildCareerFrom, careerPlace, type CareerRequest } from '../src/geo/career';
import { CAREER_PLACES } from './career-places';

function option(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}
const config = structuredClone(loadConfig());
const place = option('place', '');
const share = Number(option('upgrades', '0'));
const only = option('player', '');
// Essai d'un autre réglage sans toucher à balance.json.
config.career.hpGrowth = Number(option('growth', String(config.career.hpGrowth)));
const bonuses = bonusesFrom(
  Object.fromEntries(config.progression.upgrades.map((u) => [u.id, Math.round(u.maxLevel * share)])),
  config.progression,
);
const unlocked = config.towers.filter((t) => option('towers', 'base') === 'all' || !t.unlock || (t.unlock.stat === 'bestWave' && t.unlock.goal <= 10)).map((t) => t.id);

const requests: CareerRequest[] = [];
if (place) {
  const p = CAREER_PLACES[place]!;
  const target = { center: { lat: p.lat, lon: p.lon }, name: p.name, detail: '', precise: false, query: place };
  const osm = careerPlace(target, config);
  requests.push({ kind: 'place', id: place, place: osm, responseText: readFileSync(`scripts/.cache/career/${place}-${osm.radius}.json`, 'utf8') });
} else for (const seed of [2, 5]) requests.push({ kind: 'imaginary', id: `imaginaire-${seed}`, name: `Imaginaire ${seed}`, seed });

const MAX_ATTEMPTS = 8;
for (const request of requests) {
  const built = Date.now();
  const result = buildCareerFrom(request, config);
  if (!result.ok) {
    console.log(`${request.id} : ${result.error}`);
    continue;
  }
  const { stages } = result.career;
  console.log(`\n${request.id} : ${stages.length} étapes en ${Date.now() - built} ms${result.skipped.length ? ` (sautées : ${result.skipped.join(' ; ')})` : ''}`);
  for (const s of stages) console.log(`   ${s.radius} m : ${s.map.slots.length} empl., ${s.map.entries.length} entrées, ${s.map.paths.length} itin.`);
  for (const level of ['moyen', 'bon'] as BotLevel[]) {
    if (only && only !== level) continue;
    let career = newCareer();
    let attempts = 1;
    const cells: string[] = [];
    while (career.stage < stages.length && attempts <= MAX_ATTEMPTS) {
      const game = createStageGame(stages[career.stage]!.map, career, config, { bonuses, unlocked });
      const start = game.towers.length;
      const act = createBot(game, level, attempts);
      let calls = 0;
      const played = playGame(game, () => {
        if (calls++ % 2 === 0) act();
      });
      if (played.victory) {
        cells.push(`${stages[career.stage]!.radius} m : ${attempts} essai(s), ${start}→${game.towers.length} disp., ${played.baseHp} PV, ${game.money} cr., ${Math.round(played.seconds / 60)} min, ${played.maxEnemies} robots max`);
        career = afterSuccess(career, game);
        attempts = 1;
      } else {
        career = afterFailure(career);
        attempts++;
      }
    }
    console.log(`  ${level} : ${career.stage}/${stages.length} étapes\n     ${cells.join('\n     ')}`);
  }
}
