import type { MapRulesConfig } from '../config';
import { PreparedPath, distanceToPolyline, distanceToSegment, uniqueSegments } from '../game/path';
import type { Area, Bounds, Building, MapPath, Street, TowerSlot, Vec2 } from '../game/types';
import { distanceToPolygon, interiorPoint } from './geometry';
import { SpatialGrid } from './spatialGrid';

export interface SlotInput {
  paths: readonly MapPath[];
  streets: readonly Street[];
  buildings: readonly Building[];
  /** Bâtiment à protéger : pas d'emplacement dessus, ni de socle dedans. */
  baseBuilding?: Building | null;
  areas: readonly Area[];
  bounds: Bounds;
  base: Vec2;
  /** Socles placés à la main par le concepteur de la carte (posés en premier s'ils sont valides). */
  designedPads?: readonly Vec2[];
}

/** Arrondi des coordonnées d'une carte (roundMap) : deux points peuvent se rapprocher d'autant (m). */
const ROUNDING_SLACK = 0.15;

/**
 * Place les emplacements de tourelles (§ 4 étape 8 du cahier des charges,
 * élargi à la demande du joueur : une tourelle possible sur chaque bâtiment) :
 * 0. les socles prévus par le concepteur de la carte, s'il y en a ;
 * 1. un emplacement sur le toit de chaque bâtiment de la zone, sauf la base
 *    (les plus proches d'un itinéraire d'abord : numéros stables) ;
 * 2. des socles au sol là où un tronçon du chemin n'a aucun emplacement à proximité ;
 * 3. encore des socles si le total reste sous le minimum.
 */
export function placeTowerSlots(input: SlotInput, rules: MapRulesConfig): TowerSlot[] {
  const slots: TowerSlot[] = [];
  const grid = new SpatialGrid<TowerSlot>(Math.max(rules.slotMinSpacing, rules.padCoverageRadius));
  const add = (slot: Omit<TowerSlot, 'id'>) => {
    const placed = { id: slots.length + 1, ...slot };
    slots.push(placed);
    grid.insert(placed, placed.x, placed.y, placed.x, placed.y);
  };
  const farFromSlots = (p: Vec2, slack: number) =>
    !grid.some(p, rules.slotMinSpacing + slack, (s) => Math.hypot(s.x - p.x, s.y - p.y) < rules.slotMinSpacing + slack);
  let pads = 0;
  const addPad = (p: Vec2) => {
    add({ x: p.x, y: p.y, kind: 'pad', elevation: rules.padElevation, buildingId: null });
    pads++;
  };
  // Les itinéraires partagent beaucoup de tronçons : chaque segment n'est mesuré qu'une fois.
  const segments = uniqueSegments(input.paths);
  const pathDistance = (p: Vec2) => {
    let best = Infinity;
    for (const [a, b] of segments) best = Math.min(best, distanceToSegment(p, a, b));
    return best;
  };
  const { minX, minY, maxX, maxY } = input.bounds;
  const inBounds = (p: Vec2) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;

  // Socle valable : au sol libre, assez loin des rues, de l'eau, de la base et des autres emplacements.
  // `slack` : la carte est ensuite arrondie au décimètre, le socle doit rester valable après.
  const obstacles = input.baseBuilding ? [...input.buildings, input.baseBuilding] : input.buildings;
  const padOk = (p: Vec2, slack = ROUNDING_SLACK) =>
    inBounds(p) &&
    farFromSlots(p, slack) &&
    Math.hypot(p.x - input.base.x, p.y - input.base.y) >= rules.slotMinSpacing &&
    input.streets.every((s) => distanceToPolyline(p, s.points) >= rules.slotMinDistanceFromPath + slack) &&
    obstacles.every((b) => distanceToPolygon(p, b.footprint) >= rules.padClearance) &&
    input.areas.every((a) => a.kind === 'park' || distanceToPolygon(p, a.polygon) >= rules.padClearance);

  // 0. Socles prévus à la main.
  for (const spot of input.designedPads ?? []) {
    if (padOk(spot, 0)) addPad(spot);
  }

  // 1. Toits : chaque bâtiment de la zone (au milieu du toit, même pour un bâtiment en L ou en U).
  const roofs = input.buildings
    .map((building) => ({ building, center: interiorPoint(building.footprint) }))
    .filter((r) => inBounds(r.center))
    .map((r) => ({ ...r, distance: pathDistance(r.center) }))
    .sort((a, b) => a.distance - b.distance || a.building.id - b.building.id);
  for (const { building, center } of roofs) {
    add({ x: center.x, y: center.y, kind: 'roof', elevation: building.height, buildingId: building.id });
  }

  const padCandidates = (path: MapPath) => {
    const prepared = new PreparedPath(path.points);
    const out: { at: Vec2; options: Vec2[] }[] = [];
    for (let d = rules.padStep / 2; d < prepared.length; d += rules.padStep) {
      const s = prepared.sample(d);
      const o = rules.padOffsetFromPath;
      out.push({
        at: { x: s.x, y: s.y },
        options: [
          { x: s.x - s.dirY * o, y: s.y + s.dirX * o },
          { x: s.x + s.dirY * o, y: s.y - s.dirX * o },
        ],
      });
    }
    return out;
  };

  // 2. Socles dans les trous de couverture.
  for (const path of input.paths) {
    for (const { at, options } of padCandidates(path)) {
      if (pads >= rules.maxPads) break;
      const covered = grid.some(at, rules.padCoverageRadius, (s) => Math.hypot(s.x - at.x, s.y - at.y) <= rules.padCoverageRadius);
      if (covered) continue;
      const spot = options.find((p) => padOk(p));
      if (spot) addPad(spot);
    }
  }

  // 3. Minimum garanti.
  for (const path of input.paths) {
    for (const { options } of padCandidates(path)) {
      for (const spot of options) {
        if (slots.length >= rules.minSlots) return slots;
        if (padOk(spot)) addPad(spot);
      }
    }
  }
  return slots;
}
