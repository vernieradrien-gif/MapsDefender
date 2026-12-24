import { levelFor, type DetailBox, type RoadKind, type WorldDetail } from '../geo/world/detail';
import { MAX_LAT, latToY, lonToX, metersPerWorld, nearestPlace, xToLon, yToLat, type WorldLine, type WorldMap, type WorldPlace } from '../geo/world/world';
import type { LatLon } from '../geo/projection';
import { theme } from './theme';

// Dessin de la carte du monde (écran de choix du lieu) : une carte de
// surveillance, sombre et lumineuse. Redessinée seulement quand la vue change.

/** Lieu désigné par le joueur ; `name` : ville touchée, sinon un point quelconque. */
export interface WorldPin extends LatLon {
  name: string | null;
}

/** Zoom le plus fort : mètres par pixel. */
const MIN_METERS_PER_PX = 0.6;
/** Portée du doigt pour désigner une ville (px). */
const CITY_REACH = 26;
/** Côté de la vue (km) : en dessous, les contours embarqués sont trop grossiers et on touche un point précis. */
const PRECISE_KM = 25;
const MAX_LABELS = 46;

export class WorldView {
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private cx = lonToX(8);
  private cy = latToY(38);
  /** Pixels pour une largeur du monde. */
  private scale = 1;
  private world: WorldMap | null = null;
  private target: { x: number; y: number; scale: number } | null = null;
  pin: WorldPin | null = null;
  /** Zone de jeu (m) dessinée autour du lieu choisi. */
  zone: { width: number; height: number } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponible');
    this.ctx = ctx;
  }

  setWorld(world: WorldMap): void {
    this.world = world;
  }

  resize(width: number, height: number, dpr: number): void {
    const first = this.width === 1;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    if (first) this.scale = this.minScale * 1.35;
    this.clamp();
  }

  private get minScale(): number {
    return Math.max(this.width, this.height);
  }

  private clamp(): void {
    const maxScale = metersPerWorld(yToLat(this.cy)) / MIN_METERS_PER_PX;
    this.scale = Math.min(Math.max(this.scale, this.minScale), Math.max(maxScale, this.minScale));
    this.cx = ((this.cx % 1) + 1) % 1;
    const margin = this.height / 2 / this.scale;
    this.cy = Math.min(Math.max(this.cy, margin), 1 - margin);
  }

  pan(dx: number, dy: number): void {
    this.target = null;
    this.cx -= dx / this.scale;
    this.cy -= dy / this.scale;
    this.clamp();
  }

  zoomAt(factor: number, sx: number, sy: number): void {
    this.target = null;
    const before = this.toWorld(sx, sy);
    this.scale *= factor;
    this.clamp();
    const after = this.toWorld(sx, sy);
    this.cx += before.x - after.x;
    this.cy += before.y - after.y;
    this.clamp();
  }

  /** Vole jusqu'à un point ; `km` : hauteur de la vue à l'arrivée. */
  flyTo(center: LatLon, km: number): void {
    const scale = (this.height * metersPerWorld(center.lat)) / (km * 1000);
    this.target = { x: lonToX(center.lon), y: latToY(center.lat), scale: Math.max(scale, this.minScale) };
  }

  jumpTo(center: LatLon, km: number): void {
    this.flyTo(center, km);
    const { x, y, scale } = this.target!;
    this.target = null;
    this.scale = scale;
    this.cx = x;
    this.cy = y;
    this.clamp();
  }

  /** Avance le vol ; vrai tant qu'il faut redessiner. */
  animate(seconds: number): boolean {
    const { target } = this;
    if (!target) return false;
    const k = 1 - Math.exp(-Math.min(seconds, 0.05) * 7);
    let dx = target.x - this.cx;
    if (dx > 0.5) dx -= 1;
    if (dx < -0.5) dx += 1;
    // Le point visé garde le même rythme à l'écran que le zoom.
    const old = this.scale;
    this.scale *= Math.pow(target.scale / this.scale, k);
    const move = target.scale > old ? 1 - (1 - k) * (old / this.scale) : k;
    this.cx += dx * move;
    this.cy += (target.y - this.cy) * move;
    this.clamp();
    if (Math.abs(Math.log(target.scale / this.scale)) < 0.01 && Math.hypot(dx * (1 - move), target.y - this.cy) * this.scale < 1) this.target = null;
    return true;
  }

  get flying(): boolean {
    return this.target !== null;
  }

  private toWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.cx + (sx - this.width / 2) / this.scale, y: this.cy + (sy - this.height / 2) / this.scale };
  }

  private sx(x: number): number {
    let dx = x - this.cx;
    if (dx > 0.5) dx -= 1;
    if (dx < -0.5) dx += 1;
    return this.width / 2 + dx * this.scale;
  }

  private sy(y: number): number {
    return this.height / 2 + (y - this.cy) * this.scale;
  }

  /** Zone visible (degrés). */
  get box(): DetailBox {
    const a = this.toWorld(0, 0);
    const b = this.toWorld(this.width, this.height);
    const west = xToLon(a.x);
    return { south: yToLat(b.y), north: yToLat(a.y), west, east: west + ((b.x - a.x) * 360) };
  }

  /** Hauteur de la vue (km). */
  get km(): number {
    return (this.height / this.scale) * metersPerWorld(yToLat(this.cy)) / 1000;
  }

  /** Assez près pour choisir une rue. */
  get precise(): boolean {
    return this.km <= PRECISE_KM;
  }

  /** Lieu touché : de loin, la ville la plus proche du doigt ; de près, le point exact. */
  pinAt(sx: number, sy: number): WorldPin {
    const p = this.toWorld(sx, sy);
    if (!this.precise && this.world) {
      const shown = this.world.cities.filter((c) => this.shown.has(c));
      const city = nearestPlace(shown, p.x, p.y, CITY_REACH / this.scale);
      if (city) return { lat: city.lat, lon: city.lon, name: city.name };
    }
    return { lat: Math.max(-MAX_LAT, Math.min(MAX_LAT, yToLat(p.y))), lon: xToLon(p.x), name: null };
  }

  /** Villes dessinées à la dernière image (les seules qu'on puisse toucher). */
  private shown = new Set<WorldPlace>();

  draw(details: readonly WorldDetail[], time: number): void {
    const { ctx, world } = this;
    const c = theme.world;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const close = this.precise;
    // De près, les contours embarqués sont faux de quelques centaines de mètres : tout est terre, la côte vient d'OSM.
    ctx.fillStyle = close ? c.land : c.sea;
    ctx.fillRect(0, 0, this.width, this.height);
    this.drawGrid();
    if (world && !close) this.drawLand(world);
    const level = levelFor(this.box);
    const used = level === null ? [] : details.filter((d) => d.level === level || (level === 'street' && d.level === 'town') || (level === 'town' && d.level === 'region'));
    for (const d of used) if (d.level !== level) this.drawRoads(d, 0.45);
    for (const d of used) if (d.level === level) this.drawRoads(d, 1);
    this.drawPlaces(world, used, level === null);
    if (this.pin) this.drawPin(this.pin, time);
  }

  /** Quadrillage de surveillance : pas de 10° et plus fin quand on approche. */
  private drawGrid(): void {
    const { ctx } = this;
    let step = 1 / 36;
    while (step * this.scale > 160) step /= 2;
    ctx.strokeStyle = theme.world.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const a = this.toWorld(0, 0);
    for (let x = Math.ceil(a.x / step) * step; (x - a.x) * this.scale < this.width; x += step) {
      const at = Math.round((x - a.x) * this.scale) + 0.5;
      ctx.moveTo(at, 0);
      ctx.lineTo(at, this.height);
    }
    for (let y = Math.ceil(a.y / step) * step; (y - a.y) * this.scale < this.height; y += step) {
      const at = Math.round((y - a.y) * this.scale) + 0.5;
      ctx.moveTo(0, at);
      ctx.lineTo(this.width, at);
    }
    ctx.stroke();
  }

  /** Décalages (tours du monde) où une ligne est visible. */
  private turns(l: WorldLine): number[] {
    const a = this.toWorld(0, 0);
    const b = this.toWorld(this.width, this.height);
    if (l.maxY < a.y || l.minY > b.y) return [];
    return [-1, 0, 1].filter((t) => l.maxX + t >= a.x && l.minX + t <= b.x);
  }

  private trace(l: WorldLine, turn: number): void {
    const { ctx, scale } = this;
    const ox = this.width / 2 - (this.cx - turn) * scale;
    const oy = this.height / 2 - this.cy * scale;
    const p = l.points;
    let lastX = p[0]! * scale + ox;
    let lastY = p[1]! * scale + oy;
    ctx.moveTo(lastX, lastY);
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i]! * scale + ox;
      const y = p[i + 1]! * scale + oy;
      // Points confondus à l'écran : inutiles.
      if (i < p.length - 2 && Math.abs(x - lastX) + Math.abs(y - lastY) < 1) continue;
      ctx.lineTo(x, y);
      lastX = x;
      lastY = y;
    }
  }

  private drawLand(world: WorldMap): void {
    const { ctx } = this;
    ctx.beginPath();
    for (const polygon of world.land) {
      for (const turn of this.turns(polygon[0]!)) {
        for (const ring of polygon) {
          this.trace(ring, turn);
          ctx.closePath();
        }
      }
    }
    ctx.fillStyle = theme.world.land;
    ctx.fill('evenodd');
    ctx.lineJoin = 'round';
    ctx.strokeStyle = theme.world.coastGlow;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = theme.world.coast;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    for (const border of world.borders) for (const turn of this.turns(border)) this.trace(border, turn);
    ctx.strokeStyle = theme.world.border;
    ctx.stroke();
  }

  private drawRoads(detail: WorldDetail, alpha: number): void {
    const { ctx } = this;
    const metersPerPx = metersPerWorld(yToLat(this.cy)) / this.scale;
    const widths: Record<RoadKind, number> = {
      street: Math.min(9, Math.max(1.1, 7 / metersPerPx)),
      road: Math.min(12, Math.max(1.6, 9 / metersPerPx)),
      main: Math.min(16, Math.max(2.2, 13 / metersPerPx)),
      water: Math.min(40, Math.max(2, 25 / metersPerPx)),
      coast: 2.5,
    };
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    for (const kind of ['water', 'coast', 'street', 'road', 'main'] as const) {
      ctx.beginPath();
      for (const road of detail.roads) if (road.kind === kind) for (const turn of this.turns(road.line)) this.trace(road.line, turn);
      ctx.strokeStyle = theme.world.roads[kind];
      ctx.lineWidth = widths[kind];
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (detail.level === 'street' && metersPerPx < 2.2) this.drawStreetNames(detail);
  }

  private drawStreetNames(detail: WorldDetail): void {
    const { ctx } = this;
    ctx.font = `600 12px ${theme.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const taken: { x: number; y: number }[] = [];
    const named = new Set<string>();
    for (const { name, line } of detail.roads) {
      if (!name || named.has(name) || this.turns(line).length === 0) continue;
      const n = line.points.length / 2;
      const i = Math.max(1, Math.floor(n / 2));
      const x1 = this.sx(line.points[i * 2 - 2]!);
      const y1 = this.sy(line.points[i * 2 - 1]!);
      const x2 = this.sx(line.points[i * 2]!);
      const y2 = this.sy(line.points[i * 2 + 1]!);
      const x = (x1 + x2) / 2;
      const y = (y1 + y2) / 2;
      const length = Math.hypot(this.sx(line.maxX) - this.sx(line.minX), this.sy(line.maxY) - this.sy(line.minY));
      if (x < 0 || y < 0 || x > this.width || y > this.height || length < ctx.measureText(name).width) continue;
      if (taken.some((t) => Math.abs(t.x - x) < 90 && Math.abs(t.y - y) < 34)) continue;
      taken.push({ x, y });
      named.add(name);
      let angle = Math.atan2(y2 - y1, x2 - x1);
      if (Math.abs(angle) > Math.PI / 2) angle += Math.PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      this.outlined(name, 0, 0, theme.world.streetName);
      ctx.restore();
    }
  }

  private outlined(text: string, x: number, y: number, color: string): void {
    const { ctx } = this;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = theme.world.labelOutline;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  /** Noms de pays (de loin), villes et quartiers, sans chevauchement. */
  private drawPlaces(world: WorldMap | null, details: readonly WorldDetail[], far: boolean): void {
    const { ctx } = this;
    const boxes: [number, number, number, number][] = [];
    const free = (x: number, y: number, w: number, h: number) => {
      const box: [number, number, number, number] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (boxes.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) return false;
      boxes.push(box);
      return true;
    };
    const visible = (p: WorldPlace) => {
      const x = this.sx(p.x);
      const y = this.sy(p.y);
      return x > 4 && y > 4 && x < this.width - 4 && y < this.height - 4 ? { x, y } : null;
    };
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    this.shown = new Set();
    if (this.pin && !this.precise) boxes.push([this.sx(lonToX(this.pin.lon)) - 14, this.sy(latToY(this.pin.lat)) - 34, this.sx(lonToX(this.pin.lon)) + 14, this.sy(latToY(this.pin.lat)) + 4]);
    if (world && far) {
      ctx.font = `700 12px ${theme.font}`;
      let left = 16;
      for (const p of world.countries) {
        const at = visible(p);
        const name = p.name.toLocaleUpperCase('fr');
        if (!at || left === 0 || !free(at.x, at.y, ctx.measureText(name).width + 12, 20)) continue;
        left--;
        this.outlined(name, at.x, at.y, theme.world.country);
      }
    }
    // Villes embarquées, puis celles reçues avec les détails (quartiers compris).
    const names = new Set<string>();
    const places = [...(world?.cities ?? []), ...details.flatMap((d) => d.places)];
    const big = (world?.cities.length ?? 0) - 1;
    let left = MAX_LABELS;
    for (let i = 0; i < places.length && left > 0; i++) {
      const p = places[i]!;
      const at = visible(p);
      if (!at || names.has(p.name)) continue;
      const city = i <= big;
      ctx.font = `${city ? 700 : 600} ${city ? 14 : 12.5}px ${theme.font}`;
      const w = ctx.measureText(p.name).width + 14;
      if (!free(at.x, at.y + 6, Math.max(w, 24), 36)) continue;
      names.add(p.name);
      left--;
      if (city) this.shown.add(p);
      const r = city ? 3.6 : 2.4;
      ctx.fillStyle = theme.world.cityGlow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.world.city;
      ctx.beginPath();
      ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
      ctx.fill();
      this.outlined(p.name, at.x, at.y + 15, theme.world.label);
    }
  }

  private drawPin(pin: WorldPin, time: number): void {
    const { ctx, zone } = this;
    const x = this.sx(lonToX(pin.lon));
    const y = this.sy(latToY(pin.lat));
    const c = theme.world;
    if (zone) {
      const k = this.scale / metersPerWorld(pin.lat);
      const w = zone.width * k;
      const h = zone.height * k;
      if (w > 24) {
        ctx.fillStyle = c.zone;
        ctx.strokeStyle = c.pin;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - h / 2, w, h, 6);
        ctx.fill();
        ctx.stroke();
      }
    }
    const pulse = (time * 0.8) % 1;
    ctx.globalAlpha = 1 - pulse;
    ctx.strokeStyle = c.pin;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + 20 * pulse, (6 + 20 * pulse) * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.pin;
    ctx.strokeStyle = c.labelOutline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 4, y - 10, x - 12, y - 14, x - 12, y - 23);
    ctx.arc(x, y - 23, 12, Math.PI, 0);
    ctx.bezierCurveTo(x + 12, y - 14, x + 4, y - 10, x, y);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c.labelOutline;
    ctx.beginPath();
    ctx.arc(x, y - 23, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
