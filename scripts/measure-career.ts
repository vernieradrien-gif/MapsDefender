// Mesures du mode Carrière : une seule réponse Overpass, au plus grand rayon,
// sert à construire toutes les étapes (la même ville, de plus en plus large).
//
//   npx tsx scripts/measure-career.ts [--only lyon]    # réponses gardées dans scripts/.cache/career

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { loadConfig } from '../src/config';
import { USER_AGENT, fetchHttp } from '../src/geo/http';
import { OsmClient } from '../src/geo/osmClient';
import { buildPlaceMap } from '../src/geo/placeMap';
import { placeQuery, type OsmPlace } from '../src/geo/osmMap';

const PLACES = {
  lyon: { name: 'Lyon, place Bellecour (centre dense)', lat: 45.7578, lon: 4.832 },
  villagexpo: { name: 'Villagexpo (banlieue)', lat: 48.6298, lon: 2.3249 },
  gordes: { name: 'Gordes (village)', lat: 43.9115, lon: 5.2003 },
};
const RADII = [150, 200, 300, 400, 600, 800, 1000];
const only = process.argv[process.argv.indexOf('--only') + 1];
const cache = join(dirname(fileURLToPath(import.meta.url)), '.cache', 'career');
const config = loadConfig();
await mkdir(cache, { recursive: true });

for (const [id, p] of Object.entries(PLACES)) {
  if (process.argv.includes('--only') && only !== id) continue;
  const place: OsmPlace = { id, name: p.name, center: { lat: p.lat, lon: p.lon }, radius: Math.max(...RADII) };
  const file = join(cache, `${id}-${place.radius}.json`);
  let text = await readFile(file, 'utf8').catch(() => null);
  let seconds = 0;
  if (text === null) {
    const client = new OsmClient(fetchHttp({ 'User-Agent': USER_AGENT }), config.places);
    const started = Date.now();
    try {
      text = await client.overpass(placeQuery(place, config), new AbortController().signal);
    } catch (error) {
      console.log(`${p.name} : échec après ${Math.round((Date.now() - started) / 1000)} s (${String(error)})`);
      continue;
    }
    seconds = (Date.now() - started) / 1000;
    await writeFile(file, text);
  }
  console.log(`\n${p.name} : ${(text.length / 1e6).toFixed(1)} Mo (${(gzipSync(text).length / 1e6).toFixed(1)} Mo compressé)${seconds ? `, reçu en ${seconds.toFixed(0)} s` : ''}`);
  let before: Set<string> | null = null;
  for (const radius of RADII) {
    const started = Date.now();
    const built = buildPlaceMap({ place: { ...place, radius }, responseText: text }, config);
    const ms = Date.now() - started;
    if (!built.ok) {
      console.log(`  ${radius} m : ${built.error}`);
      continue;
    }
    const { map, report, problems } = built;
    const roofs = new Set(map.slots.filter((s) => s.kind === 'roof').map((s) => `${s.x},${s.y}`));
    const kept = before ? [...before].filter((k) => roofs.has(k)).length / before.size : 1;
    before = roofs;
    console.log(
      `  ${radius} m : ${ms} ms, ${map.buildings.length} bât., ${map.slots.length} empl., ${report.entries} entrées, ${report.routes} itin. de ${Math.round(report.averageRouteLength)} m, ` +
        `${(JSON.stringify(map).length / 1e6).toFixed(2)} Mo, base ${map.base.x},${map.base.y} (${report.baseName ?? '-'}), toits gardés ${Math.round(kept * 100)} %` +
        (problems.length ? ` ⚠ ${problems.join(' ; ')}` : ''),
    );
  }
}
