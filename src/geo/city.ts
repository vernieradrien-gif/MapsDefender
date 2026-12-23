import { distanceToPolyline } from '../game/path';
import type { Rng } from '../game/rng';
import type { Area, Bounds, Building, Street, Tree, TowerSlot, Vec2 } from '../game/types';
import {
  convexOverlap,
  distanceToPolygon,
  orientedRect,
  pointInPolygon,
  polylineToPolygonDistance,
} from './geometry';
import { SpatialGrid } from './spatialGrid';

// Génère le décor d'un quartier (bâtiments alignés le long des rues, arbres)
// à partir d'un réseau de rues et de zones. Utilisé pour la carte fixe ;
// les cartes OSM (jalon 4) fourniront leurs vrais bâtiments.

export type Range = [number, number];

export interface CityStyle {
  /** Largeur des trottoirs (m). */
  sidewalk: number;
  /** Recul entre le trottoir et la façade (m). */
  frontYard: Range;
  /** Écart minimal entre deux bâtiments (m). */
  gap: number;
  house: { width: Range; depth: Range; height: Range; gableChance: number };
  apartment: { chance: number; width: Range; depth: Range; height: Range };
  paletteCount: number;
  trees: {
    attempts: number;
    parkAttempts: number;
    spacing: number;
    radius: Range;
    paletteCount: number;
  };
}

/** Taille des cases des index spatiaux de la construction (m). */
const GRID_CELL = 40;

const pick = (rng: Rng, [min, max]: Range) => rng.range(min, max);

/** Bâtiments posés lot après lot de chaque côté de chaque rue, sans chevauchement. */
export function generateBuildings(
  streets: readonly Street[],
  areas: readonly Area[],
  bounds: Bounds,
  style: CityStyle,
  rng: Rng,
): Building[] {
  const buildings: Building[] = [];
  const margin = 15;
  // Index spatiaux : mêmes tests qu'en parcourant tout, seulement sur les voisins.
  const streetGrid = new SpatialGrid<{ line: Vec2[]; clear: number }>(GRID_CELL);
  let maxClear = 0;
  for (const s of streets) {
    const clear = s.width / 2 + style.sidewalk - 0.01;
    maxClear = Math.max(maxClear, clear);
    for (let i = 1; i < s.points.length; i++) {
      const line = [s.points[i - 1]!, s.points[i]!];
      streetGrid.insertPoints({ line, clear }, line);
    }
  }
  const buildingGrid = new SpatialGrid<Building>(GRID_CELL);
  const inBounds = (p: Vec2) =>
    p.x > bounds.minX - margin && p.x < bounds.maxX + margin && p.y > bounds.minY - margin && p.y < bounds.maxY + margin;

  for (const street of streets) {
    for (let i = 1; i < street.points.length; i++) {
      const a = street.points[i - 1]!;
      const b = street.points[i]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length === 0) continue;
      const u = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
      for (const side of [-1, 1]) {
        const n = { x: -u.y * side, y: u.x * side };
        let t = rng.range(0, 4);
        while (t < length) {
          const apartment = rng.next() < style.apartment.chance;
          const spec = apartment ? style.apartment : style.house;
          const width = pick(rng, spec.width);
          const depth = pick(rng, spec.depth);
          const setback = street.width / 2 + style.sidewalk + pick(rng, style.frontYard);
          const along = t + width / 2;
          t += width + style.gap;
          if (along > length) break;
          const center = {
            x: a.x + u.x * along + n.x * (setback + depth / 2),
            y: a.y + u.y * along + n.y * (setback + depth / 2),
          };
          if (!inBounds(center)) continue;
          const footprint = orientedRect(center, u, width / 2, depth / 2);
          const reach = Math.hypot(width, depth) / 2;
          if (streetGrid.some(center, reach + maxClear, (s) => polylineToPolygonDistance(s.line, footprint) < s.clear)) continue;
          if (areas.some((area) => convexOverlap(footprint, area.polygon, 2))) continue;
          if (buildingGrid.some(center, reach + style.gap * 2, (other) => convexOverlap(footprint, other.footprint, style.gap))) continue;
          const building: Building = {
            id: buildings.length + 1,
            footprint,
            height: pick(rng, spec.height),
            roof: !apartment && rng.next() < style.house.gableChance ? 'gable' : 'flat',
            palette: Math.floor(rng.next() * style.paletteCount),
          };
          buildings.push(building);
          buildingGrid.insertPoints(building, footprint);
        }
      }
    }
  }
  return buildings;
}

/** Plantation des arbres décoratifs. */
export interface TreePlanting {
  /** Largeur des trottoirs (m) : les arbres restent hors de la chaussée et du trottoir. */
  sidewalk: number;
  /** Tentatives au hasard dans toute la zone (jardins, bords de rue). */
  attempts: number;
  /** Tentatives dans un parc ou un bois. */
  attemptsIn: (area: Area) => number;
  spacing: number;
  radius: Range;
  paletteCount: number;
}

/** Plantation de la carte de démonstration (style du quartier généré). */
export const cityPlanting = (style: CityStyle): TreePlanting => ({
  sidewalk: style.sidewalk,
  attempts: style.trees.attempts,
  attemptsIn: (area) => (area.kind === 'park' ? style.trees.parkAttempts : 0),
  spacing: style.trees.spacing,
  radius: style.trees.radius,
  paletteCount: style.trees.paletteCount,
});

/** Taille des cellules des index spatiaux (m). */
const CELL = 16;

/** Arbres dans les jardins, les parcs et les bois, à l'écart des rues, bâtiments, eau et emplacements. */
export function generateTrees(
  streets: readonly Street[],
  areas: readonly Area[],
  buildings: readonly Building[],
  slots: readonly TowerSlot[],
  bounds: Bounds,
  cfg: TreePlanting,
  rng: Rng,
): Tree[] {
  const trees: Tree[] = [];
  const green = areas.filter((a) => a.kind === 'park' || a.kind === 'wood');
  const blocked = areas.filter((a) => a.kind === 'water' || a.kind === 'plaza');

  // Index spatiaux : mêmes tests qu'en parcourant tout, seulement sur les voisins.
  const streetGrid = new SpatialGrid<Street>(CELL);
  let halfWidth = 0;
  for (const street of streets) {
    halfWidth = Math.max(halfWidth, street.width / 2);
    for (let i = 1; i < street.points.length; i++) streetGrid.insertPoints(street, [street.points[i - 1]!, street.points[i]!]);
  }
  const buildingGrid = new SpatialGrid<Building>(CELL);
  for (const b of buildings) buildingGrid.insertPoints(b, b.footprint);
  const treeGrid = new SpatialGrid<Tree>(CELL);
  const slotGrid = new SpatialGrid<TowerSlot>(CELL);
  for (const s of slots) slotGrid.insert(s, s.x, s.y, s.x, s.y);

  const tryPlace = (p: Vec2, spacing: number) => {
    const radius = pick(rng, cfg.radius);
    const streetReach = halfWidth + cfg.sidewalk + radius * 0.6;
    if (streetGrid.some(p, streetReach, (s) => distanceToPolyline(p, s.points) < s.width / 2 + cfg.sidewalk + radius * 0.6)) return;
    if (buildingGrid.some(p, radius * 0.7, (b) => distanceToPolygon(p, b.footprint) < radius * 0.7)) return;
    // Les plans d'eau gardent une rive dégagée (allée du parc).
    if (blocked.some((a) => distanceToPolygon(p, a.polygon) < radius + (a.kind === 'water' ? 6 : 0))) return;
    if (slotGrid.some(p, 7, (s) => Math.hypot(s.x - p.x, s.y - p.y) < 7)) return;
    if (treeGrid.some(p, spacing, (t) => Math.hypot(t.x - p.x, t.y - p.y) < spacing)) return;
    const tree = { x: p.x, y: p.y, radius, palette: Math.floor(rng.next() * cfg.paletteCount) };
    trees.push(tree);
    treeGrid.insert(tree, tree.x, tree.y, tree.x, tree.y);
  };

  for (const area of green) {
    const xs = area.polygon.map((p) => p.x);
    const ys = area.polygon.map((p) => p.y);
    const attempts = cfg.attemptsIn(area);
    for (let i = 0; i < attempts; i++) {
      const p = { x: rng.range(Math.min(...xs), Math.max(...xs)), y: rng.range(Math.min(...ys), Math.max(...ys)) };
      if (pointInPolygon(p, area.polygon)) tryPlace(p, cfg.spacing * (area.kind === 'wood' ? 0.65 : 0.8));
    }
  }
  for (let i = 0; i < cfg.attempts; i++) {
    tryPlace({ x: rng.range(bounds.minX, bounds.maxX), y: rng.range(bounds.minY, bounds.maxY) }, cfg.spacing);
  }
  return trees;
}
