// Prépare la carte du monde de l'écran « Carte du monde » (src/geo/world/world.json).
//
//   npm run import-world               # interroge Overpass une fois (villes et pays)
//   npm run import-world -- --offline  # rejoue la dernière réponse (scripts/.cache/world)
//
// Contours des terres et frontières : Natural Earth (domaine public), par le
// paquet npm world-atlas. Villes et noms de pays : © OpenStreetMap contributors (ODbL).

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { douglasPeucker } from '../src/geo/geometry';
import { OVERPASS_MIRRORS } from '../src/geo/osmClient';
import { WORLD_UNIT, type WorldData, type WorldPlaceRow } from '../src/geo/world/world';

const USER_AGENT = 'StreetDefense/0.1 (+https://github.com/vernieradrien-gif/MapsDefender; import de carte)';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cacheFile = join(root, 'scripts', '.cache', 'world', 'places.json');
const outFile = join(root, 'src', 'geo', 'world', 'world.json');
/** Finesse des contours (degrés) et plus petite île gardée. */
const TOLERANCE = 0.03;
const MIN_ISLAND = 0.08;
const MIN_POPULATION = 80_000;

const QUERY = `[out:json][timeout:180];(node[place=city][population](if:number(t["population"])>=${MIN_POPULATION});node[place=country];);out body;`;

interface Topology {
  transform: { scale: [number, number]; translate: [number, number] };
  arcs: [number, number][][];
  objects: Record<'countries' | 'land', { geometries: { type: 'Polygon' | 'MultiPolygon'; arcs: number[][] | number[][][] }[] }>;
}

interface OsmNode {
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

async function places(): Promise<OsmNode[]> {
  if (!process.argv.includes('--offline')) {
    const res = await fetch(OVERPASS_MIRRORS[0]!, { method: 'POST', headers: { 'User-Agent': USER_AGENT }, body: new URLSearchParams({ data: QUERY }) });
    if (!res.ok) throw new Error(`Overpass : HTTP ${res.status}`);
    await mkdir(dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, await res.text());
  }
  return (JSON.parse(await readFile(cacheFile, 'utf8')) as { elements: OsmNode[] }).elements;
}

const latin = (text: string | undefined) => (text && /^[\u0000-\u024f\u1e00-\u1eff\u2010-\u2027]+$/.test(text) ? text : undefined);
const round = (v: number, digits: number) => Number(v.toFixed(digits));
const polygonsOf = (g: { type: string; arcs: unknown }) => (g.type === 'Polygon' ? [g.arcs] : g.arcs) as number[][][];

function row(node: OsmNode, value: number): WorldPlaceRow | null {
  const { tags } = node;
  const name = tags['name:fr'] ?? latin(tags.name) ?? latin(tags['name:en']) ?? latin(tags.int_name);
  return name ? [name, round(node.lat, 3), round(node.lon, 3), value] : null;
}

async function main(): Promise<void> {
  const topology = JSON.parse(await readFile(join(root, 'node_modules', 'world-atlas', 'countries-50m.json'), 'utf8')) as Topology;
  const { scale, translate } = topology.transform;
  const arcs = topology.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    const points = arc.map(([dx, dy]) => ({ x: (x += dx) * scale[0] + translate[0], y: (y += dy) * scale[1] + translate[1] }));
    const closed = points.length > 3 && points[0]!.x === points.at(-1)!.x && points[0]!.y === points.at(-1)!.y;
    // Un contour fermé est simplifié en deux moitiés : ses extrémités sont confondues.
    const middle = Math.floor(points.length / 2);
    return closed
      ? [...douglasPeucker(points.slice(0, middle + 1), TOLERANCE), ...douglasPeucker(points.slice(middle), TOLERANCE).slice(1)]
      : douglasPeucker(points, TOLERANCE);
  });
  const arcOf = (i: number) => arcs[i < 0 ? ~i : i]!;

  const land = topology.objects.land.geometries.flatMap(polygonsOf).flatMap((polygon) => {
    const spans = polygon.map((ring) => {
      const points = ring.flatMap(arcOf);
      const xs = points.map((p) => p.x);
      const ys = points.map((p) => p.y);
      return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    });
    // Sans l'Antarctique : aucune rue, et son contour fait le tour du monde.
    if (polygon[0]!.flatMap(arcOf).every((p) => p.y < -60)) return [];
    return spans[0]! < MIN_ISLAND ? [] : [polygon.filter((_, i) => spans[i]! >= MIN_ISLAND)];
  });
  // Frontière : un arc partagé par deux pays.
  const uses = new Map<number, number>();
  for (const i of topology.objects.countries.geometries.flatMap(polygonsOf).flat(2)) uses.set(i < 0 ? ~i : i, (uses.get(i < 0 ? ~i : i) ?? 0) + 1);
  const borders = [...uses].filter(([, n]) => n > 1).map(([i]) => i);

  // Seuls les arcs utiles, renumérotés.
  const kept = [...new Set([...land.flat(2).map((i) => (i < 0 ? ~i : i)), ...borders])].sort((a, b) => a - b);
  const index = new Map(kept.map((i, n) => [i, n]));
  const renumber = (i: number) => (i < 0 ? ~index.get(~i)! : index.get(i)!);
  const encode = (points: { x: number; y: number }[]) => {
    let px = 0;
    let py = 0;
    return points.flatMap((p) => {
      const x = Math.round(p.x / WORLD_UNIT);
      const y = Math.round(p.y / WORLD_UNIT);
      const delta = [x - px, y - py];
      px = x;
      py = y;
      return delta;
    });
  };

  const nodes = await places();
  const population = (n: OsmNode) => Number(n.tags.population?.replace(/[^\d.]/g, '')) || 0;
  const cities = nodes
    .filter((n) => n.tags.place === 'city')
    // Capitale d'un pays : visible de plus loin.
    .map((n) => row(n, Math.round((population(n) * (n.tags.capital === 'yes' ? 3 : 1)) / 1000)))
    .filter((r) => r !== null)
    .sort((a, b) => b[3] - a[3]);
  const countries = nodes
    .filter((n) => n.tags.place === 'country')
    .map((n) => row(n, Math.round(population(n) / 1000)))
    .filter((r) => r !== null)
    .sort((a, b) => b[3] - a[3]);

  const data: WorldData = { arcs: kept.map((i) => encode(arcs[i]!)), land: land.map((p) => p.map((r) => r.map(renumber))), borders: borders.map((i) => index.get(i)!), cities, countries };
  await mkdir(dirname(outFile), { recursive: true });
  const json = JSON.stringify(data);
  await writeFile(outFile, `${json}\n`);
  console.log(`${cities.length} villes, ${countries.length} pays, ${kept.length} contours : ${Math.round(json.length / 1024)} Kio`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
