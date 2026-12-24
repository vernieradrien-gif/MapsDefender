import type { GameConfig } from '../config';
import { validateMap } from '../game/mapValidation';
import type { Building, GameMap, Vec2 } from '../game/types';
import { clipPolygonToRect, clipPolylineToRect, interiorPoint, polygonArea } from './geometry';
import { assembleMap, expand, roundMap, type MapSource } from './mapBuilder';
import type { OverpassResponse } from './osm';
import { osmMapSource, playZone, type OsmPlace } from './osmMap';
import { placeKey, placeSeedOf, type PlaceTarget } from './places';
import { districtSource } from './procedural';
import type { LatLon } from './projection';

// Cartes du mode Carrière : le même quartier, de plus en plus grand. Un seul
// téléchargement, au plus grand rayon, sert à toutes les étapes ; la base et
// les bâtiments gardent leur place et leur numéro d'une étape à l'autre, ce qui
// permet de laisser les dispositifs du joueur où ils sont.

/** Version du générateur de carrières (cartes gardées sur l'appareil). */
export const CAREER_MAP_VERSION = 2;

export interface CareerStageMap {
  radius: number;
  map: GameMap;
}

/** Cartes d'une carrière, de la plus petite à la plus grande. */
export interface CareerMaps {
  version: number;
  id: string;
  /** Forme de la zone (voir screenAspect) ; absent : portrait. */
  aspect?: number;
  stages: CareerStageMap[];
}

/** De quoi construire une carrière : un lieu réel et ses données, ou une graine (quartier imaginaire). */
export type CareerRequest =
  | { kind: 'place'; id: string; place: OsmPlace; responseText: string }
  | { kind: 'imaginary'; id: string; name: string; seed: number; aspect?: number };

export type CareerResult = { ok: true; career: CareerMaps; skipped: string[] } | { ok: false; error: string };

export const careerMaxRadius = (config: GameConfig) => Math.max(...config.career.stages.map((s) => s.radius));

/** Identifiant d'une carrière : le lieu (coordonnées arrondies) ou la graine. */
export const careerIdOf = (center: LatLon | null, seed: number) =>
  center ? placeKey(center, 0).replace(/,0$/, '') : `imaginaire-${seed}`;

const MAP_PREFIX = 'career:';
export const careerMapId = (careerId: string, stage: number) => `${MAP_PREFIX}${careerId}:${stage}`;

/** Carrière et étape (à partir de 0) d'un identifiant de carte, ou null. */
export function parseCareerMapId(mapId: string): { careerId: string; stage: number } | null {
  if (!mapId.startsWith(MAP_PREFIX)) return null;
  const cut = mapId.lastIndexOf(':');
  return { careerId: mapId.slice(MAP_PREFIX.length, cut), stage: Number(mapId.slice(cut + 1)) };
}

/** Lieu à télécharger pour une carrière (au plus grand rayon). */
export function careerPlace(target: PlaceTarget, config: GameConfig, aspect?: number): OsmPlace {
  const radius = careerMaxRadius(config);
  return {
    id: careerIdOf(target.center, 0),
    name: target.name,
    center: target.center,
    radius,
    ...(aspect === undefined ? {} : { aspect }),
    seedKey: `carriere|${placeSeedOf(target, 0)}`,
    precise: target.precise,
  };
}

/** Partie centrale d'un grand quartier : mêmes bâtiments (et mêmes numéros), rues et surfaces découpées. */
export function stageSource(
  full: MapSource,
  radius: number,
  config: GameConfig,
  centers: ReadonlyMap<number, Vec2>,
  aspect?: number,
): MapSource {
  const zone = playZone(config, radius, aspect);
  // Le décor grandit avec la carte : à l'écran, il garde la même largeur autour de la zone de jeu.
  const decor = expand(zone, config.osm.decorMargin * Math.max(1, radius / config.places.defaultRadius));
  const inDecor = (b: Building) => {
    const p = centers.get(b.id)!;
    return p.x >= decor.minX && p.x <= decor.maxX && p.y >= decor.minY && p.y <= decor.maxY;
  };
  return {
    ...full,
    zone,
    decor,
    streets: full.streets.flatMap((s) => clipPolylineToRect(s.points, decor).map((points) => ({ points, width: s.width }))),
    network: full.network ?? full.streets,
    buildings: full.buildings.filter(inDecor),
    areas: full.areas.flatMap((a) => {
      const polygon = clipPolygonToRect(a.polygon, decor);
      return polygon.length >= 3 && polygonArea(polygon) >= 20 ? [{ kind: a.kind, polygon }] : [];
    }),
  };
}

/**
 * Construit toutes les étapes. Une étape injouable (itinéraires trop courts au
 * milieu d'un parc…) est sautée : la carrière commence simplement plus grand.
 */
export function buildCareer(
  full: MapSource,
  id: string,
  config: GameConfig,
  onStage: (done: number, total: number) => void = () => {},
  aspect?: number,
  /** Base choisie par le joueur (par défaut, celle que propose la première étape). */
  chosenBase?: number,
): CareerResult {
  const centers = new Map(full.buildings.map((b) => [b.id, interiorPoint(b.footprint)]));
  const stages: CareerStageMap[] = [];
  const skipped: string[] = [];
  let baseBuildingId = chosenBase;
  let keptPads: Vec2[] = [];
  config.career.stages.forEach(({ radius }, i) => {
    onStage(i, config.career.stages.length);
    try {
      const source = stageSource(full, radius, config, centers, aspect);
      const { map: raw, report } = assembleMap(
        {
          ...source,
          id: careerMapId(id, stages.length),
          seed: (full.seed + i * 7919) >>> 0,
          keptPads,
          ...(baseBuildingId === undefined ? {} : { baseBuildingId }),
        },
        config,
      );
      const map = roundMap(raw);
      const problems = validateMap(map, config.mapRules);
      if (map.baseBuildingId === null) problems.push('aucun bâtiment pour la base');
      if (report.averageRouteLength < config.career.minRouteLength) problems.push('itinéraires trop courts');
      if (problems.length > 0) {
        skipped.push(`${radius} m : ${problems.slice(0, 3).join(', ')}`);
        return;
      }
      stages.push({ radius, map });
      baseBuildingId = map.baseBuildingId!;
      keptPads = map.slots.filter((s) => s.kind === 'pad').map((s) => ({ x: s.x, y: s.y }));
    } catch (error) {
      skipped.push(`${radius} m : ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  if (stages.length < config.career.minStages) return { ok: false, error: skipped.join(' ; ') };
  return { ok: true, career: { version: CAREER_MAP_VERSION, id, ...(aspect === undefined ? {} : { aspect }), stages }, skipped };
}

/**
 * Mêmes étapes autour d'une autre base, sans réseau : la plus grande carte
 * contient toutes les rues et tous les bâtiments des autres.
 */
export function moveCareerBase(career: CareerMaps, buildingId: number, config: GameConfig): CareerResult {
  const largest = career.stages.at(-1)?.map;
  const first = career.stages[0]?.map;
  const building = first?.buildings.find((b) => b.id === buildingId);
  if (!largest || !first || !building || building.kind === 'annex') return { ok: false, error: 'bâtiment inconnu' };
  const source: MapSource = {
    id: career.id,
    name: largest.name,
    seed: first.seed,
    zone: largest.bounds,
    streets: largest.streets,
    buildings: largest.buildings,
    areas: largest.areas,
    trees: largest.trees.length > 0,
    ...(largest.attribution ? { attribution: largest.attribution } : {}),
  };
  try {
    return buildCareer(source, career.id, config, undefined, career.aspect, buildingId);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Quartier imaginaire au plus grand rayon (hors connexion, ou lieu sans assez de rues). */
export function imaginaryCareerSource(seed: number, name: string, config: GameConfig, aspect?: number): MapSource {
  const zone = playZone(config, careerMaxRadius(config), aspect);
  return districtSource(
    { id: 'career', kind: seed % 2 === 0 ? 'grille' : 'diagonales', entries: 20, seed, width: zone.maxX - zone.minX, height: zone.maxY - zone.minY },
    { name, trees: true },
  );
}

/** Construction pure d'une carrière à partir d'une demande (dans un worker de préférence). */
export function buildCareerFrom(
  request: CareerRequest,
  config: GameConfig,
  onStage?: (done: number, total: number) => void,
): CareerResult {
  try {
    const source =
      request.kind === 'place'
        ? osmMapSource(request.place, JSON.parse(request.responseText) as OverpassResponse, config)
        : imaginaryCareerSource(request.seed, request.name, config, request.aspect);
    return buildCareer(source, request.id, config, onStage, request.kind === 'place' ? request.place.aspect : request.aspect);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
