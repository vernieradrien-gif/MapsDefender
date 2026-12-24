import type { Game, Projectile } from '../game/game';
import type { Building, GameMap, TowerSlot, Vec2 } from '../game/types';
import { distanceToSegment, uniqueSegments, type PathSample } from '../game/path';
import { interiorPoint } from '../geo/geometry';
import { Camera, type ViewRect } from './camera';
import { buildingTopHeight, drawCity, entryScreen, liftPx, padTopPx } from './cityLayer';
import type { Effects } from './effects';
import { buildingAtScreen } from './picking';

/** Flèches de sens de marche dessinées au plus par image. */
const FLOW_MAX_ARROWS = 700;
/** Portée du doigt (px CSS) pour désigner un bâtiment trop petit à l'écran. */
const PICK_TOLERANCE_PX = 18;
import { drawEnemy } from './robots';
import { drawBaseGauge, drawBolt, drawCapsule, drawSlotMarker } from './sprites';
import { theme } from './theme';
import { drawTower, towerMuzzleHeight, type TowerLook } from './towers';

export interface RenderState {
  /** Emplacement dont le menu de construction est ouvert. */
  selectedSlotId: number | null;
  /** Toit montré par le tutoriel. */
  hintSlotId?: number | null;
  /** Tourelle dont la portée est affichée. */
  selectedTowerId: number | null;
  /** Portée après la prochaine amélioration (cercle en pointillés), si le menu est ouvert. */
  nextRange: number | null;
  /** Choix de la base : elle est montrée, les toits libres sont cachés. */
  pickingBase?: boolean;
  /** Temps réel (s), pour les animations d'interface. */
  realTime: number;
}

/**
 * Dessine la partie. Le décor de la ville est précalculé dans un calque hors
 * écran ; chaque image ne redessine que ce qui bouge.
 */
export class Renderer {
  readonly camera = new Camera();
  private readonly ctx: CanvasRenderingContext2D;
  private readonly staticLayer: HTMLCanvasElement;
  private readonly shadowLayer: HTMLCanvasElement;
  private width = 1;
  private height = 1;
  private dpr = 1;
  /** Facteur de taille des objets selon l'échelle de la carte à l'écran. */
  private unit = 1;
  private map: GameMap | null = null;
  private view: ViewRect = { x: 0, y: 0, width: 1, height: 1 };
  /** Hauteur à l'écran (px) du haut de chaque support d'emplacement. */
  private slotLift = new Map<number, number>();
  /** Hauteur (m) du support de chaque emplacement. */
  private slotTop = new Map<number, number>();
  /** Emplacements dont le repère reste visible sans zoom (sélection espacée près des itinéraires, et socles). */
  private nearSlots = new Set<number>();
  /** Haut du bâtiment à protéger (monde) et sa hauteur (m), pour la jauge de PV. */
  private baseTop: { at: Vec2; height: number } = { at: { x: 0, y: 0 }, height: 0 };
  /** Caméra avec laquelle le calque du décor a été dessiné (pour l'agrandir pendant un geste). */
  private layerCamera = { scale: 1, offsetX: 0, offsetY: 0 };
  /** Taille de la carte par rapport à la carte de référence (au moins 1). */
  private mapSize = 1;
  private readonly markers = new SlotMarkers();
  private readonly towerImages = new TowerImages();
  /** Dézoom animé en cours (la carte vient de s'agrandir). */
  private transition: { from: number; elapsed: number } | null = null;
  /** Le décor doit être redessiné net (après un zoom ou un déplacement). */
  private layerStale = false;
  private readonly sample: PathSample = { x: 0, y: 0, dirX: 1, dirY: 0 };

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = get2d(canvas);
    this.staticLayer = document.createElement('canvas');
    this.shadowLayer = document.createElement('canvas');
    this.camera.maxZoom = theme.camera.maxZoom;
    this.camera.overscroll = theme.camera.overscroll;
  }

  resize(width: number, height: number, dpr: number, view: ViewRect): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = dpr;
    this.view = view;
    for (const c of [this.canvas, this.staticLayer, this.shadowLayer]) {
      c.width = Math.round(this.width * dpr);
      c.height = Math.round(this.height * dpr);
    }
    this.layout();
  }

  setMap(map: GameMap): void {
    this.map = map;
    this.transition = null;
    // Grande carte : on peut zoomer davantage, pour retrouver la même taille de maisons.
    this.mapSize = Math.max(1, Math.sqrt(((map.bounds.maxX - map.bounds.minX) * (map.bounds.maxY - map.bounds.minY)) / theme.camera.referenceArea));
    this.camera.maxZoom = theme.camera.maxZoom * this.mapSize;
    // ... et les repères des toits libres s'espacent d'autant, pour rester lisibles à l'écran.
    const spacing = theme.slotMarker.spacing * this.mapSize;
    // Les emplacements sont numérotés du plus proche d'un itinéraire au plus loin.
    const shown: TowerSlot[] = [];
    const segments = uniqueSegments(map.paths);
    for (const s of map.slots) {
      const spaced = shown.every((o) => Math.hypot(o.x - s.x, o.y - s.y) >= spacing);
      if (!spaced && (s.kind !== 'pad' || this.mapSize > 1)) continue;
      if (s.kind === 'pad' || segments.some(([a, b]) => distanceToSegment(s, a, b) <= theme.slotMarker.nearRoute)) shown.push(s);
    }
    this.nearSlots = new Set(shown.map((s) => s.id));
    const buildings = new Map(map.buildings.map((b) => [b.id, b]));
    this.slotLift.clear();
    this.slotTop = new Map(
      map.slots.map((s) => {
        const b = s.buildingId === null ? undefined : buildings.get(s.buildingId);
        return [s.id, b ? buildingTopHeight(b) : s.elevation];
      }),
    );
    const building = map.buildings.find((b) => b.id === map.baseBuildingId);
    this.baseTop = building
      ? { at: interiorPoint(building.footprint), height: buildingTopHeight(building) }
      : { at: map.base, height: 0 };
    this.layout();
  }

  /** Point (monde) et hauteur (m) du bâtiment à protéger. */
  get baseAnchor(): { x: number; y: number; height: number } {
    return { x: this.baseTop.at.x, y: this.baseTop.at.y, height: this.baseTop.height };
  }

  private layout(): void {
    const map = this.map;
    if (!map) return;
    this.camera.fit(map.bounds, this.view, 4);
    this.cameraMoved();
    this.redrawStatic();
  }

  // --- Zoom et déplacement -------------------------------------------------

  /** Zoome autour d'un point de l'écran (geste en cours : le décor est redessiné à la fin). */
  zoomAt(factor: number, x: number, y: number): boolean {
    this.transition = null;
    const changed = this.camera.zoomAt(factor, x, y);
    if (changed) this.cameraMoved();
    return changed;
  }

  /** Zoom par les boutons : autour du centre de la zone visible, décor redessiné aussitôt. */
  zoomStep(factor: number): void {
    if (this.zoomAt(factor, this.view.x + this.view.width / 2, this.view.y + this.view.height / 2)) this.settle();
  }

  panBy(dx: number, dy: number): boolean {
    this.transition = null;
    const changed = this.camera.panBy(dx, dy);
    if (changed) this.cameraMoved();
    return changed;
  }

  /** Revient à la carte entière (changement de carte). */
  resetView(): void {
    this.camera.reset();
    this.cameraMoved();
  }

  /** La carte vient de s'agrandir : on part de l'ancienne vue, puis on dézoome en douceur. */
  growFrom(old: { minY: number; maxY: number }): void {
    const bounds = this.map?.bounds;
    if (!bounds) return;
    this.transition = { from: (bounds.maxY - bounds.minY) / Math.max(1, old.maxY - old.minY), elapsed: 0 };
    this.advanceTransition(0);
  }

  /** Avance l'animation de dézoom (secondes réelles). */
  advanceTransition(seconds: number): void {
    const t = this.transition;
    if (!t) return;
    // Pas plus de 50 ms à la fois : le chargement de la carte ne doit pas avaler l'animation.
    t.elapsed += Math.min(seconds, 0.05);
    const k = Math.min(1, t.elapsed / theme.camera.growSeconds);
    const eased = k * k * (3 - 2 * k);
    this.camera.centerAt(Math.pow(t.from, 1 - eased));
    this.cameraMoved();
    if (k >= 1) {
      this.transition = null;
      this.camera.reset();
      this.cameraMoved();
      this.redrawStatic();
    }
  }

  get zoom(): number {
    return this.camera.zoom;
  }

  /** Fin d'un geste : le décor est redessiné net. */
  settle(): void {
    if (this.layerStale) this.redrawStatic();
  }

  /** La caméra a changé : tailles et hauteurs à l'écran à recalculer, décor à redessiner. */
  private cameraMoved(): void {
    const map = this.map;
    if (!map) return;
    this.layerStale = true;
    this.unit = clamp(this.camera.scale / theme.referenceScale, theme.minUnit, theme.maxUnit);
    for (const s of map.slots) {
      this.slotLift.set(s.id, s.kind === 'pad' ? padTopPx(this.camera, s.elevation) : liftPx(this.camera, this.slotTop.get(s.id)!));
    }
  }

  private redrawStatic(): void {
    const map = this.map;
    if (!map) return;
    const ctx = get2d(this.staticLayer);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    drawCity(
      {
        ctx,
        cam: this.camera,
        unit: this.unit,
        width: this.width,
        height: this.height,
        shadowCanvas: this.shadowLayer,
        dpr: this.dpr,
        visible: this.camera.worldRect(this.width, this.height),
      },
      map,
    );
    this.layerCamera = { scale: this.camera.scale, offsetX: this.camera.offsetX, offsetY: this.camera.offsetY };
    this.layerStale = false;
  }

  /**
   * Bâtiment dessiné sous ce point de l'écran (px CSS), ou null. `tolerant` :
   * à défaut, le plus proche à portée de doigt (petites maisons sans zoom).
   */
  buildingAt(x: number, y: number, tolerant = true): Building | null {
    const map = this.map;
    if (!map) return null;
    const cam = this.camera;
    const project = (p: Vec2, h: number) => ({ x: cam.sx(p.x), y: cam.sy(p.y) - liftPx(cam, h) });
    return buildingAtScreen(map.buildings, project, buildingTopHeight, { x, y }, tolerant ? PICK_TOLERANCE_PX : 0);
  }

  /** Point de l'écran où se trouve le haut du support d'un emplacement. */
  slotScreen(slot: TowerSlot): { x: number; y: number } {
    return { x: this.camera.sx(slot.x), y: this.camera.sy(slot.y) - (this.slotLift.get(slot.id) ?? 0) };
  }

  /** Un dispositif posé ici serait-il caché par la jauge de la base ? */
  behindGauge(slot: TowerSlot): boolean {
    const b = this.baseTop;
    const u = this.unit;
    const gaugeY = this.camera.sy(b.at.y) - liftPx(this.camera, b.height) - 16 * u;
    const { x, y } = this.slotScreen(slot);
    // Jauge : 80 × 20 px ; dispositif : 28 px de large, 30 au-dessus de son support, 8 en dessous (à u = 1).
    return Math.abs(x - this.camera.sx(b.at.x)) < 54 * u && y - 30 * u < gaugeY + 10 * u && y + 8 * u > gaugeY - 10 * u;
  }

  /** Rayon de toucher d'un emplacement, en pixels CSS. */
  get slotTouchRadius(): number {
    return 24 * this.unit;
  }

  render(game: Game, alpha: number, state: RenderState, effects: Effects): void {
    const ctx = this.ctx;
    const cam = this.camera;
    const u = this.unit;
    const time = state.realTime;
    this.drawStaticLayer();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.drawEntryPulses(game.map, time);
    if (game.canCallNextWave() && game.enemies.length === 0) this.drawFlow(game, time);
    this.drawFields(game);
    effects.drawGround(ctx, cam);
    this.drawSelectedRange(game, state);

    const showAll = cam.zoom >= theme.slotMarker.allFromZoom * this.mapSize;
    this.markers.prepare(u, this.dpr);
    for (const slot of state.pickingBase ? [] : game.map.slots) {
      const selected = slot.id === state.selectedSlotId;
      if ((!selected && !showAll && !this.nearSlots.has(slot.id)) || game.towerAt(slot.id)) continue;
      const p = this.slotScreen(slot);
      if (p.x < -20 || p.y < -20 || p.x > this.width + 20 || p.y > this.height + 20) continue;
      if (selected) drawSlotMarker(ctx, p.x, p.y, u, 1.35, 2.4);
      else this.markers.draw(ctx, p.x, p.y, time);
    }
    const hint = state.hintSlotId == null ? undefined : game.map.slots.find((s) => s.id === state.hintSlotId);
    if (hint) this.drawHint(this.slotScreen(hint), time);

    this.towerImages.nextFrame(game);
    const towers = [...game.towers].sort((a, b) => a.y - b.y);
    const towerTop = new Map<number, number>();
    for (const tower of towers) {
      const slot = game.slot(tower.slotId);
      const p = slot ? this.slotScreen(slot) : { x: cam.sx(tower.x), y: cam.sy(tower.y) };
      towerTop.set(tower.id, cam.sy(tower.y) - p.y + towerMuzzleHeight(tower.config.id) * u);
      if (p.x < -40 || p.y < -40 || p.x > this.width + 40 || p.y > this.height + 60) continue;
      this.towerImages.draw(ctx, tower.id, p.x, p.y, u, this.dpr, {
        type: tower.config.id,
        angle: tower.angle,
        level: tower.level,
        readiness: tower.fireInterval > 0 ? 1 - Math.max(0, tower.cooldown) / tower.fireInterval : 1,
        appear: effects.appearProgress(tower.id),
        active: tower.targetId !== null,
        time: time + tower.id * 0.37,
      });
    }

    const enemies = game.enemies.filter((e) => e.alive).sort((a, b) => a.y - b.y);
    for (const e of enemies) {
      drawEnemy(ctx, cam.sx(lerp(e.prevX, e.x, alpha)), cam.sy(lerp(e.prevY, e.y, alpha)), u, {
        type: e.config.id,
        phase: e.id * 1.37,
        time,
        hpRatio: e.hp / e.maxHp,
        facing: e.dirX < -0.05 ? -1 : 1,
        shield: e.maxShield > 0 ? e.shield / e.maxShield : 0,
        boss: e.config.boss === true,
        flying: e.config.flying === true,
        hidden: e.config.stealth !== undefined && !e.revealed,
        slowed: e.slow > 0,
        stunned: e.stunned > 0,
        hacked: e.dot.left > 0,
      });
    }

    for (const p of game.projectiles) this.drawProjectile(p, alpha, towerTop.get(p.towerId) ?? 0);
    effects.draw(ctx, cam, u);

    const b = this.baseTop;
    if (state.pickingBase) this.drawHint({ x: cam.sx(b.at.x), y: cam.sy(b.at.y) - liftPx(cam, b.height) }, time);
    else drawBaseGauge(ctx, cam.sx(b.at.x), cam.sy(b.at.y) - liftPx(cam, b.height) - 16 * u, u, game.baseHp, game.baseMaxHp, effects.baseShake);
  }

  /** Décor : tel quel, ou agrandi et décalé pendant un geste (redessiné net à la fin). */
  private drawStaticLayer(): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.layerStale) {
      ctx.drawImage(this.staticLayer, 0, 0);
      return;
    }
    const cam = this.camera;
    const k = cam.scale / this.layerCamera.scale;
    ctx.fillStyle = theme.ground;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, this.dpr * (cam.offsetX - this.layerCamera.offsetX * k), this.dpr * (cam.offsetY - this.layerCamera.offsetY * k));
    ctx.drawImage(this.staticLayer, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Les entrées des robots pulsent pour rester repérables d'un coup d'œil. */
  private drawEntryPulses(map: GameMap, time: number): void {
    const ctx = this.ctx;
    const u = this.unit;
    for (const e of map.entries) {
      const k = (time * 0.7) % 1;
      const { x, y } = entryScreen(this.camera, e, u);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = theme.entry.pulse;
      ctx.lineWidth = 3 * u;
      ctx.beginPath();
      ctx.arc(x, y, (11 + 12 * k) * u, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Entre deux vagues : des flèches montrent par où les robots passeront, et dans quel sens. */
  private drawFlow(game: Game, time: number): void {
    const ctx = this.ctx;
    const cam = this.camera;
    const length = game.paths.reduce((sum, p) => sum + p.length, 0);
    // Espacées d'environ 60 px à l'écran, sans dépasser un nombre raisonnable par image.
    const step = Math.max(60 / cam.scale, length / FLOW_MAX_ARROWS);
    const r = 3.4 * this.unit;
    const seen = new Set<number>();
    ctx.strokeStyle = theme.flow;
    ctx.lineWidth = 2.2 * this.unit;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const path of game.paths) {
      // Comptées depuis la base : les itinéraires qui se rejoignent gardent les mêmes flèches.
      for (let left = step - ((time * 22) % step); left < path.length; left += step) {
        path.sample(path.length - left, this.sample);
        const x = cam.sx(this.sample.x);
        const y = cam.sy(this.sample.y);
        if (x < 0 || y < 0 || x > this.width || y > this.height) continue;
        const cell = Math.round(x / 12) * 10_000 + Math.round(y / 12);
        if (seen.has(cell)) continue;
        seen.add(cell);
        const { dirX, dirY } = this.sample;
        ctx.moveTo(x - (dirX + dirY) * r, y - (dirY - dirX) * r);
        ctx.lineTo(x, y);
        ctx.lineTo(x - (dirX - dirY) * r, y - (dirY + dirX) * r);
      }
    }
    ctx.stroke();
  }

  /** Tutoriel : un anneau et une flèche montrent où toucher. */
  private drawHint(p: { x: number; y: number }, time: number): void {
    const ctx = this.ctx;
    const u = this.unit;
    const k = 0.5 + 0.5 * Math.sin(time * 4);
    const tip = p.y - (24 + 8 * k) * u;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(p.x, p.y, (17 + 4 * k) * u, 0, Math.PI * 2);
    ctx.moveTo(p.x, tip - 26 * u);
    ctx.lineTo(p.x, tip);
    ctx.moveTo(p.x - 9 * u, tip - 9 * u);
    ctx.lineTo(p.x, tip);
    ctx.lineTo(p.x + 9 * u, tip - 9 * u);
    for (const [color, width] of [['#ffffff', 9], [theme.hint, 5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * u;
      ctx.stroke();
    }
  }

  /** Champs actifs, zones des dispositifs d'aide. */
  private drawFields(game: Game): void {
    const ctx = this.ctx;
    for (const tower of game.towers) {
      const support = tower.config.attack === 'support';
      if (!support && (tower.config.attack !== 'field' || tower.targetId === null)) continue;
      const r = tower.range * this.camera.scale;
      const colors = support ? theme.support : theme.field;
      ctx.fillStyle = colors.fill;
      ctx.strokeStyle = colors.ring;
      ctx.lineWidth = 1.5 * this.unit;
      ctx.beginPath();
      ctx.arc(this.camera.sx(tower.x), this.camera.sy(tower.y), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawProjectile(p: Projectile, alpha: number, startLift: number): void {
    const ctx = this.ctx;
    const cam = this.camera;
    const u = this.unit;
    const x = cam.sx(lerp(p.prevX, p.x, alpha));
    const y = cam.sy(lerp(p.prevY, p.y, alpha));
    const remaining = Math.hypot(p.targetX - p.x, p.targetY - p.y);
    const k = p.traveled / Math.max(0.001, p.traveled + remaining);
    const angle = Math.atan2(p.targetY - p.y, p.targetX - p.x);
    if (p.splashRadius > 0) {
      // Capsule lancée en cloche, avec son ombre au sol.
      const z = startLift * (1 - k) + 4 * 34 * u * k * (1 - k) + 6 * u * (1 - k);
      ctx.fillStyle = 'rgba(4, 8, 22, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, 3.5 * u, 2.2 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      drawCapsule(ctx, x, y - z, u, angle + k * 6);
    } else {
      const z = startLift * (1 - k) + 6 * u * k;
      drawBolt(ctx, x, y - z, 2.2 * u, angle, theme.towers[p.towerType]?.accent ?? theme.towerBody);
    }
  }

  private drawSelectedRange(game: Game, state: RenderState): void {
    if (state.selectedTowerId === null) return;
    const tower = game.getTower(state.selectedTowerId);
    if (!tower) return;
    const ctx = this.ctx;
    const x = this.camera.sx(tower.x);
    const y = this.camera.sy(tower.y);
    ctx.fillStyle = theme.range.fill;
    ctx.beginPath();
    ctx.arc(x, y, tower.range * this.camera.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.range.stroke;
    ctx.lineWidth = 2 * this.unit;
    ctx.setLineDash([6 * this.unit, 5 * this.unit]);
    ctx.stroke();
    if (state.nextRange !== null && state.nextRange > tower.range + 0.5) {
      ctx.strokeStyle = theme.range.next;
      ctx.setLineDash([3 * this.unit, 4 * this.unit]);
      ctx.beginPath();
      ctx.arc(x, y, state.nextRange * this.camera.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}

/**
 * Dispositifs : chacun garde son image, refaite une image sur trois (à tour de
 * rôle, soit 20 fois par seconde). Une quarantaine de dessins détaillés à chaque
 * image coûterait trop cher.
 */
class TowerImages {
  /** Emprise d'un dispositif autour de son support (px à u = 1). */
  private static readonly HALF = 24;
  private static readonly UP = 42;
  private static readonly DOWN = 17;
  private static readonly EVERY = 3;
  private readonly images = new Map<number, { canvas: HTMLCanvasElement; key: string }>();
  private frame = 0;
  private game: Game | null = null;

  nextFrame(game: Game): void {
    this.frame++;
    if (game !== this.game) this.images.clear();
    this.game = game;
    if (this.images.size > game.towers.length) for (const id of this.images.keys()) if (!game.getTower(id)) this.images.delete(id);
  }

  draw(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, u: number, dpr: number, look: TowerLook): void {
    const { HALF, UP, DOWN, EVERY } = TowerImages;
    const key = `${u.toFixed(3)}|${dpr}|${look.level}`;
    let image = this.images.get(id);
    const stale = !image || image.key !== key || look.appear < 1 || (this.frame + id) % EVERY === 0;
    if (!image) this.images.set(id, (image = { canvas: document.createElement('canvas'), key: '' }));
    const { canvas } = image;
    if (stale) {
      if (image.key.split('|', 2).join() !== key.split('|', 2).join()) {
        canvas.width = Math.ceil(HALF * 2 * u * dpr);
        canvas.height = Math.ceil((UP + DOWN) * u * dpr);
      }
      const own = get2d(canvas);
      own.setTransform(dpr, 0, 0, dpr, 0, 0);
      own.clearRect(0, 0, canvas.width, canvas.height);
      drawTower(own, HALF * u, UP * u, u, look);
      image.key = key;
    }
    ctx.drawImage(canvas, x - HALF * u, y - UP * u, canvas.width / dpr, canvas.height / dpr);
  }
}

/**
 * Repères des emplacements libres, dessinés d'avance à quelques tailles (ils
 * battent doucement) : une grande carte en montre des centaines par image.
 */
class SlotMarkers {
  private static readonly STEPS = 8;
  private key = '';
  private images: HTMLCanvasElement[] = [];
  private half = 0;

  prepare(u: number, dpr: number): void {
    const key = `${u.toFixed(3)}|${dpr}`;
    if (key === this.key) return;
    this.key = key;
    this.half = Math.ceil(5.6 * u * 1.08 + 1.5 * u) + 1;
    this.images = Array.from({ length: SlotMarkers.STEPS }, (_, i) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.ceil(this.half * 2 * dpr);
      const ctx = get2d(canvas);
      ctx.scale(dpr, dpr);
      drawSlotMarker(ctx, this.half, this.half, u, 0.92 + (0.16 * i) / (SlotMarkers.STEPS - 1), 1.5);
      return canvas;
    });
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    const wave = 0.5 + 0.5 * Math.sin(time * 4 + x * 0.05);
    const image = this.images[Math.round(wave * (SlotMarkers.STEPS - 1))]!;
    ctx.drawImage(image, x - this.half, y - this.half, this.half * 2, this.half * 2);
  }
}

function get2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return ctx;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
