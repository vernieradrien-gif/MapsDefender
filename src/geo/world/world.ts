import type { LatLon } from '../projection';

// Carte du monde de l'écran de choix du lieu : contours et villes fournis avec
// le jeu (world.json, voir scripts/import-world.ts), projection de Mercator,
// recherche de la ville touchée. Aucune tuile : tout est dessiné par le jeu.

/** Pas des coordonnées enregistrées (degrés). */
export const WORLD_UNIT = 0.01;

/** Nom, latitude, longitude, importance (milliers d'habitants ; une capitale compte triple). */
export type WorldPlaceRow = [name: string, lat: number, lon: number, weight: number];

/** Fichier world.json. */
export interface WorldData {
  /** Tronçons de contour : écarts successifs x, y (longitude, latitude). */
  arcs: number[][];
  /** Terres : polygones faits d'anneaux de tronçons (~i : tronçon à l'envers). */
  land: number[][][];
  /** Tronçons qui sont des frontières. */
  borders: number[];
  cities: WorldPlaceRow[];
  countries: WorldPlaceRow[];
}

export interface WorldPlace extends LatLon {
  name: string;
  weight: number;
  /** Position dans le monde (0 à 1, Mercator). */
  x: number;
  y: number;
}

/** Ligne en coordonnées du monde : x, y, x, y… et sa boîte. */
export interface WorldLine {
  points: Float64Array;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface WorldMap {
  land: WorldLine[][];
  borders: WorldLine[];
  /** De la plus importante à la plus petite. */
  cities: WorldPlace[];
  countries: WorldPlace[];
}

/** Latitude extrême de la projection. */
export const MAX_LAT = 85;
/** Tour de la Terre à l'équateur (m). */
const EQUATOR = 40_075_017;
const DEG = Math.PI / 180;

export const lonToX = (lon: number) => lon / 360 + 0.5;
export function latToY(lat: number): number {
  const s = Math.sin(Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * DEG);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}
export const xToLon = (x: number) => ((((x % 1) + 1) % 1) - 0.5) * 360;
export const yToLat = (y: number) => Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) / DEG;

/** Mètres au sol pour une largeur du monde de 1, à cette latitude. */
export const metersPerWorld = (lat: number) => EQUATOR * Math.cos(lat * DEG);

export function line(coords: ArrayLike<number>): WorldLine {
  const points = new Float64Array(coords.length);
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (let i = 0; i < coords.length; i += 2) {
    const x = (points[i] = lonToX(coords[i]!));
    const y = (points[i + 1] = latToY(coords[i + 1]!));
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
  }
  return { points, ...box };
}

const placeOf = ([name, lat, lon, weight]: WorldPlaceRow): WorldPlace => ({ name, lat, lon, weight, x: lonToX(lon), y: latToY(lat) });

export function decodeWorld(data: WorldData): WorldMap {
  const arcs = data.arcs.map((deltas) => {
    let x = 0;
    let y = 0;
    return deltas.map((d, i) => (i % 2 === 0 ? (x += d) : (y += d)) * WORLD_UNIT);
  });
  const ring = (indexes: number[]) => {
    const coords: number[] = [];
    for (const index of indexes) {
      const arc = arcs[index < 0 ? ~index : index]!;
      const count = arc.length / 2;
      for (let k = 0; k < count; k++) {
        const at = index < 0 ? count - 1 - k : k;
        let lon = arc[at * 2]!;
        // Passage du 180e méridien (Sibérie, Fidji) : l'anneau continue au lieu de traverser la carte.
        const before = coords.at(-2);
        if (before !== undefined) lon -= Math.round((lon - before) / 360) * 360;
        coords.push(lon, arc[at * 2 + 1]!);
      }
    }
    return line(coords);
  };
  return {
    land: data.land.map((polygon) => polygon.map(ring)),
    borders: data.borders.map((i) => line(arcs[i]!)),
    cities: data.cities.map(placeOf),
    countries: data.countries.map(placeOf),
  };
}

/** Lieu le plus proche d'un point du monde, à moins de `radius` (largeurs de monde), ou null. */
export function nearestPlace(places: readonly WorldPlace[], x: number, y: number, radius: number): WorldPlace | null {
  let best: WorldPlace | null = null;
  let bestDistance = radius;
  for (const p of places) {
    let dx = Math.abs(p.x - x) % 1;
    if (dx > 0.5) dx = 1 - dx;
    const d = Math.hypot(dx, p.y - y);
    if (d < bestDistance) {
      best = p;
      bestDistance = d;
    }
  }
  return best;
}
