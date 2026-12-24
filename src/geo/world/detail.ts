import type { LatLon } from '../projection';
import { latToY, line, lonToX, type WorldLine, type WorldPlace } from './world';

// Détails de la carte du monde quand on zoome : villes et grands axes, puis
// toutes les rues. Demandés à Overpass pour la zone visible, une requête à la
// fois, quand le joueur s'arrête ; une zone déjà reçue n'est pas redemandée.

export type DetailLevel = 'region' | 'town' | 'street';

export interface DetailBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export type RoadKind = 'main' | 'road' | 'street' | 'water' | 'coast';

export interface WorldDetail {
  level: DetailLevel;
  box: DetailBox;
  roads: { kind: RoadKind; name: string | null; line: WorldLine }[];
  places: WorldPlace[];
}

/** Côté le plus long de la vue (km) en dessous duquel chaque niveau sert, du plus fin au plus large. */
const LEVELS: readonly { level: DetailLevel; maxKm: number }[] = [
  { level: 'street', maxKm: 4.5 },
  { level: 'town', maxKm: 20 },
  { level: 'region', maxKm: 160 },
];
/** Zone demandée autour de la vue : un petit déplacement ne recharge rien. */
const MARGIN = 0.2;
const QUERY_TIMEOUT = 25;

const KM_PER_DEGREE = 111.2;

/** Côté le plus long d'une zone (km). */
export function boxKm(box: DetailBox): number {
  const width = (box.east - box.west) * KM_PER_DEGREE * Math.cos((((box.south + box.north) / 2) * Math.PI) / 180);
  return Math.max(width, (box.north - box.south) * KM_PER_DEGREE);
}

export function levelFor(box: DetailBox): DetailLevel | null {
  const km = boxKm(box);
  return LEVELS.find((l) => km <= l.maxKm)?.level ?? null;
}

const contains = (a: DetailBox, b: DetailBox) => a.south <= b.south && a.west <= b.west && a.north >= b.north && a.east >= b.east;

export function widen(box: DetailBox): DetailBox {
  const dLat = (box.north - box.south) * MARGIN;
  const dLon = (box.east - box.west) * MARGIN;
  return { south: box.south - dLat, west: box.west - dLon, north: box.north + dLat, east: box.east + dLon };
}

/** Détail déjà reçu qui couvre toute la vue à ce niveau. */
export const coveringDetail = (details: readonly WorldDetail[], level: DetailLevel, view: DetailBox) =>
  details.find((d) => d.level === level && contains(d.box, view));

export function detailQuery(level: DetailLevel, box: DetailBox): string {
  const b = `(${[box.south, box.west, box.north, box.east].map((v) => v.toFixed(4)).join(',')})`;
  const parts = {
    region: `node[place~"^(city|town)$"]${b};way[highway~"^(motorway|trunk)$"]${b};`,
    town: `node[place~"^(city|town|village|suburb)$"]${b};way[highway~"^(motorway|trunk|primary|secondary)$"]${b};way[waterway=river]${b};way[natural=coastline]${b};`,
    street: `node[place~"^(town|village|suburb|quarter|neighbourhood)$"]${b};way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian)$"]${b};way[waterway=river]${b};way[natural=coastline]${b};`,
  }[level];
  return `[out:json][timeout:${QUERY_TIMEOUT}];(${parts});out tags geom;`;
}

interface RawElement {
  type?: string;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  geometry?: (LatLon | null)[];
}

const PLACE_WEIGHT: Record<string, number> = { city: 5, town: 4, village: 3, suburb: 2, quarter: 1, neighbourhood: 0 };

function roadKind(tags: Record<string, string>): RoadKind {
  if (tags.natural === 'coastline') return 'coast';
  if (tags.waterway) return 'water';
  if (/^(motorway|trunk|primary)$/.test(tags.highway ?? '')) return 'main';
  return /^(secondary|tertiary)$/.test(tags.highway ?? '') ? 'road' : 'street';
}

export function parseDetail(text: string, level: DetailLevel, box: DetailBox): WorldDetail {
  const { elements = [] } = JSON.parse(text) as { elements?: RawElement[] };
  const detail: WorldDetail = { level, box, roads: [], places: [] };
  for (const e of elements) {
    const tags = e.tags ?? {};
    const name = tags['name:fr'] ?? tags.name ?? null;
    if (e.type === 'node' && e.lat !== undefined && e.lon !== undefined) {
      const weight = PLACE_WEIGHT[tags.place ?? ''];
      if (name && weight !== undefined) detail.places.push({ name, lat: e.lat, lon: e.lon, weight, x: lonToX(e.lon), y: latToY(e.lat) });
    } else if (e.type === 'way' && (tags.highway || tags.waterway || tags.natural === 'coastline')) {
      const points = (e.geometry ?? []).filter((p) => p !== null);
      if (points.length >= 2) detail.roads.push({ kind: roadKind(tags), name, line: line(points.flatMap((p) => [p.lon, p.lat])) });
    }
  }
  detail.places.sort((a, b) => b.weight - a.weight);
  return detail;
}

/** Attente après le dernier geste, écart minimal entre deux requêtes (ms), et zones gardées en mémoire. */
const SETTLE_MS = 700;
const MIN_INTERVAL_MS = 2500;
const MAX_KEPT = 14;

export type DetailStatus = 'idle' | 'loading' | 'error';

/** Charge les détails de la vue, au plus une requête à la fois. */
export class DetailLoader {
  readonly details: WorldDetail[] = [];
  status: DetailStatus = 'idle';
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: { controller: AbortController; level: DetailLevel; box: DetailBox } | null = null;
  private lastRequest = -Infinity;

  constructor(
    private readonly fetchText: (query: string, signal: AbortSignal) => Promise<string>,
    private readonly onChange: () => void,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** La vue a bougé ; `force` : nouvel essai demandé par le joueur. */
  look(view: DetailBox, force = false): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const level = levelFor(view);
    if (!level || coveringDetail(this.details, level, view)) {
      this.stop();
      return this.setStatus('idle');
    }
    if (this.running && this.running.level === level && contains(this.running.box, view)) return;
    this.stop();
    if (this.status !== 'error') this.setStatus('idle');
    const delay = Math.max(force ? 0 : SETTLE_MS, this.lastRequest + MIN_INTERVAL_MS - this.now());
    this.timer = setTimeout(() => void this.load(level, widen(view)), delay);
  }

  /** L'écran se ferme : plus aucune requête. */
  close(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.stop();
    this.status = 'idle';
  }

  private stop(): void {
    this.running?.controller.abort();
    this.running = null;
  }

  private setStatus(status: DetailStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.onChange();
  }

  private async load(level: DetailLevel, box: DetailBox): Promise<void> {
    this.timer = null;
    const controller = new AbortController();
    const mine = { controller, level, box };
    this.running = mine;
    this.lastRequest = this.now();
    this.setStatus('loading');
    try {
      const text = await this.fetchText(detailQuery(level, box), controller.signal);
      if (this.running !== mine) return;
      this.details.push(parseDetail(text, level, box));
      if (this.details.length > MAX_KEPT) this.details.shift();
      this.running = null;
      this.status = 'idle';
      this.onChange();
    } catch {
      if (this.running !== mine) return;
      this.running = null;
      this.setStatus('error');
    }
  }
}
