import { drawGlow } from './glow';
import { drawSprite } from './spriteCache';
import { drawCapsule, roundRect } from './sprites';
import { shade, theme } from './theme';

// Dispositifs de défense, dessinés en code (aucune image externe) : coques
// blanches qui lévitent au-dessus d'une plateforme de graphite, cœur et liserés
// lumineux à la couleur du dispositif. Une silhouette nette pour chacun.
// Les positions sont en pixels écran ; `u` est le facteur de taille.

type Ctx = CanvasRenderingContext2D;

export interface TowerLook {
  type: string;
  angle: number;
  /** Niveau d'amélioration (éclats en orbite et segments allumés). */
  level: number;
  /** 0 = vient de tirer, 1 = prête à tirer. */
  readiness: number;
  /** Animation d'apparition (0 à 1). */
  appear: number;
  /** Champ actif (cryo, radar). */
  active: boolean;
  time: number;
}

interface TowerColors {
  main: string;
  dark: string;
  accent: string;
}

interface TowerArt {
  ctx: Ctx;
  x: number;
  /** Haut de la plateforme. */
  top: number;
  s: number;
  cos: number;
  sin: number;
  colors: TowerColors;
  look: TowerLook;
  /** Lévitation (px) de la partie flottante. */
  bob: number;
}

/** Les cercles horizontaux sont vus un peu de biais. */
const FLAT = 0.62;

const MUZZLE: Readonly<Record<string, number>> = { laser: 19, arc: 19, mortier: 12, perceur: 13, prisme: 17, satellite: 16, intercepteur: 14, relais: 16 };

/** Hauteur (px, à u = 1) du point d'où partent les tirs, au-dessus du support. */
export function towerMuzzleHeight(type: string): number {
  return MUZZLE[type] ?? 12;
}

/** Dispositif sur sa plateforme ; (x, y) = haut du support (toit ou socle). */
export function drawTower(ctx: Ctx, x: number, y: number, u: number, look: TowerLook): void {
  const colors = theme.towers[look.type] ?? { main: '#ffffff', dark: '#8c98b4', accent: theme.towerBody };
  const s = u * (0.6 + 0.4 * easeOutBack(look.appear));
  drawSprite(ctx, `deck|${look.type}|${look.level}`, x, y, s, { half: 20, up: 17, down: 14 }, (own, size) => platform(own, 0, 0, size, colors.accent, look.level));
  orbit(ctx, x, y - 1.5 * s, s, colors.accent, look, false);
  const art: TowerArt = {
    ctx,
    x,
    top: y - 3 * s,
    s,
    cos: Math.cos(look.angle),
    sin: Math.sin(look.angle) * 0.75,
    colors,
    look,
    bob: Math.sin(look.time * 2.2) * 0.7 * s,
  };
  (TOWERS[look.type] ?? TOWERS.impulseur!)(art);
  orbit(ctx, x, y - 1.5 * s, s, colors.accent, look, true);
}

// --- Matière et lumière --------------------------------------------------

function disc(ctx: Ctx, x: number, y: number, r: number, color: string, flat = 1): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * flat, 0, 0, Math.PI * 2);
  ctx.fill();
}

const glow = (ctx: Ctx, x: number, y: number, r: number, color: string, strength = 1, flat = 1) => drawGlow(ctx, x, y, r * 2.4, color, strength * 0.8, flat);

/** Cœur d'énergie : halo, couleur, centre blanc. */
function orb(ctx: Ctx, x: number, y: number, r: number, color: string, strength = 1): void {
  glow(ctx, x, y, r, color, strength);
  disc(ctx, x, y, r, color);
  disc(ctx, x, y, r * 0.52, '#ffffff');
}

/** Trait lumineux : large et pâle, puis net, puis cœur clair. */
function neon(ctx: Ctx, color: string, width: number, trace: () => void): void {
  const before = ctx.globalAlpha;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  trace();
  ctx.strokeStyle = color;
  ctx.globalAlpha = before * 0.3;
  ctx.lineWidth = width * 2.8;
  ctx.stroke();
  ctx.globalAlpha = before;
  ctx.lineWidth = width;
  ctx.stroke();
}

function ring(ctx: Ctx, x: number, y: number, r: number, color: string, width: number, from = 0, to = Math.PI * 2): void {
  neon(ctx, color, width, () => ctx.ellipse(x, y, r, r * FLAT, 0, from, to));
}

function line(ctx: Ctx, color: string, width: number, ...points: [number, number][]): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function shape(ctx: Ctx, fill: string | CanvasGradient, ...points: [number, number][]): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Reflet de métal poli, de gauche à droite. */
function metal(ctx: Ctx, x: number, r: number, light: string, dark: string): CanvasGradient {
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, shade(dark, -0.15));
  g.addColorStop(0.3, light);
  g.addColorStop(0.62, shade(dark, 0.45));
  g.addColorStop(1, shade(dark, -0.3));
  return g;
}

/** Tambour : flancs métalliques et dessus clair ; `taper` rétrécit le haut. Renvoie la hauteur du dessus. */
function drum(ctx: Ctx, x: number, y: number, r: number, h: number, light: string, dark: string, taper = 1): number {
  const t = r * taper;
  ctx.fillStyle = metal(ctx, x, r, light, dark);
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * FLAT, 0, 0, Math.PI);
  ctx.lineTo(x - t, y - h);
  ctx.ellipse(x, y - h, t, t * FLAT, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  disc(ctx, x, y - h, t, light, FLAT);
  disc(ctx, x, y - h, t * 0.78, shade(dark, 0.25), FLAT);
  return y - h;
}

/** Plateforme hexagonale de graphite, bord lumineux, segments allumés selon le niveau. */
function platform(ctx: Ctx, x: number, y: number, s: number, accent: string, level: number): void {
  const r = 10 * s;
  const h = 3 * s;
  const corner = (k: number, lift: number, size = r): [number, number] => [x + Math.cos((k * Math.PI) / 3) * size, y - lift + Math.sin((k * Math.PI) / 3) * size * FLAT];
  glow(ctx, x, y, r * 0.78, accent, 0.9, FLAT);
  shape(ctx, metal(ctx, x, r, theme.towerDeck.light, theme.towerDeck.side), corner(0, 0), corner(1, 0), corner(2, 0), corner(3, 0), corner(3, h), corner(0, h));
  shape(ctx, theme.towerDeck.top, ...[0, 1, 2, 3, 4, 5].map((k) => corner(k, h)));
  neon(ctx, accent, 0.9 * s, () => {
    for (let k = 0; k <= 6; k++) ctx[k === 0 ? 'moveTo' : 'lineTo'](...corner(k, h, r * 0.86));
  });
  // Niveau : segments dorés sur la face avant.
  for (let i = 0; i < level; i++) {
    const px = x + (i - (level - 1) / 2) * 3.7 * s;
    ctx.fillStyle = theme.levelPip;
    roundRect(ctx, px - 1.4 * s, y + r * FLAT * 0.87 - h * 0.62, 2.8 * s, 1.7 * s, 0.8 * s);
    ctx.fill();
  }
}

/** Éclats en orbite : un par niveau gagné, devant ou derrière le dispositif. */
function orbit(ctx: Ctx, x: number, y: number, s: number, accent: string, look: TowerLook, front: boolean): void {
  const count = Math.min(4, look.level - 1);
  for (let k = 0; k < count; k++) {
    const a = look.time * 0.9 + (k * Math.PI * 2) / count;
    if (Math.sin(a) > 0 !== front) continue;
    const px = x + Math.cos(a) * 11.5 * s;
    const py = y - 5 * s + Math.sin(a) * 6 * s;
    glow(ctx, px, py, 1.4 * s, accent);
    shape(ctx, '#ffffff', [px, py - 2 * s], [px + 1.2 * s, py], [px, py + 2 * s], [px - 1.2 * s, py]);
  }
}

/** Socle court et faisceau de lévitation ; renvoie le bas de la partie flottante. */
function hover({ ctx, x, top, s, colors, bob }: TowerArt, r = 4.6, gap = 2.6): number {
  const y = drum(ctx, x, top, r * s, 1.8 * s, theme.towerDeck.light, theme.towerDeck.side);
  const under = y - gap * s + bob;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * 0.45;
  shape(ctx, colors.accent, [x - r * 0.55 * s, y], [x + r * 0.55 * s, y], [x + r * 0.95 * s, under], [x - r * 0.95 * s, under]);
  ctx.globalAlpha = before;
  disc(ctx, x, y, r * 0.55 * s, '#ffffff', FLAT);
  return under;
}

/** Canon orienté : fourreau sombre, coque claire, filet lumineux. Renvoie la bouche. */
function barrel({ ctx, cos, sin, s, colors }: TowerArt, x: number, y: number, length: number, width: number): [number, number] {
  const tip: [number, number] = [x + cos * length * s, y + sin * length * s];
  const mid: [number, number] = [x + cos * length * 0.72 * s, y + sin * length * 0.72 * s];
  line(ctx, theme.towerDeck.side, width * s, [x, y], tip);
  line(ctx, colors.main, width * 0.72 * s, [x, y], mid);
  neon(ctx, colors.accent, width * 0.22 * s, () => {
    ctx.moveTo(x, y);
    ctx.lineTo(...tip);
  });
  return tip;
}

/** Coque arrondie flottante (tête de tourelle), ceinte d'un anneau lumineux. */
function pod({ ctx, x, s, colors }: TowerArt, y: number, r: number, h: number): number {
  const cy = drum(ctx, x, y, r * s, h * s, colors.main, colors.dark, 0.72);
  ring(ctx, x, y - h * 0.4 * s, r * 0.95 * s, colors.accent, 0.9 * s, 0.15, Math.PI - 0.15);
  return cy;
}

/** Bouclier de parabole vu de biais, avec son foyer. */
function dish({ ctx, s, colors }: TowerArt, x: number, y: number, size: number, angle: number): [number, number] {
  const width = size * (0.35 + 0.5 * Math.abs(Math.sin(angle)));
  const dir = Math.cos(angle) < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.35 * dir);
  disc(ctx, -dir * 1.1 * s, 0.6 * s, 0, colors.dark);
  ctx.fillStyle = colors.dark;
  ctx.beginPath();
  ctx.ellipse(-dir * 1.2 * s, 0.4 * s, width * s, size * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.main;
  ctx.beginPath();
  ctx.ellipse(0, 0, width * s, size * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(colors.dark, 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, width * 0.72 * s, size * 0.74 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  neon(ctx, colors.accent, 0.9 * s, () => ctx.ellipse(0, 0, width * s, size * s, 0, 0, Math.PI * 2));
  ctx.restore();
  return [x + dir * (width + 2.4) * s, y - 1.6 * s];
}

// --- Les seize dispositifs --------------------------------------------------

const TOWERS: Readonly<Record<string, (art: TowerArt) => void>> = {
  // Tête flottante à double rail ; la lumière court dans le canon avant le tir.
  impulseur: (art) => {
    const { ctx, x, s, cos, sin, colors, look } = art;
    const y = hover(art);
    const behind = sin < 0;
    const cy = y - 4.2 * s;
    const aim = () => {
      const [mx, my] = barrel(art, x + cos * 2 * s, cy + sin * 2 * s, 8.5, 3.6);
      orb(ctx, mx, my, (1 + look.readiness) * s, colors.accent);
    };
    if (behind) aim();
    const head = pod(art, y, 6, 5.6);
    orb(ctx, x, head, 1.9 * s, colors.accent, 0.6 + 0.4 * look.readiness);
    if (!behind) aim();
  },
  // Large obusier magnétique : anneaux de bobine autour du tube, charge visible.
  mortier: (art) => {
    const { ctx, x, top, s, cos, sin, colors, look } = art;
    const cy = drum(ctx, x, top, 7.4 * s, 5 * s, colors.main, colors.dark, 0.86);
    ring(ctx, x, top - 2.2 * s, 7 * s, colors.accent, 1.1 * s, 0.1, Math.PI - 0.1);
    const tip: [number, number] = [x + cos * 7 * s, cy - 6.5 * s + sin * 4 * s];
    line(ctx, theme.towerDeck.side, 7 * s, [x, cy], tip);
    line(ctx, colors.main, 5 * s, [x, cy], tip);
    for (const k of [0.4, 0.7]) disc(ctx, x + (tip[0] - x) * k, cy + (tip[1] - cy) * k, 3 * s, colors.accent, 0.85);
    disc(ctx, tip[0], tip[1], 3.5 * s, theme.towerDeck.side, 0.85);
    glow(ctx, tip[0], tip[1], 2.4 * s, colors.accent, look.readiness);
    if (look.readiness > 0.5) drawCapsule(ctx, tip[0], tip[1] - 1 * s, s * 0.8, look.angle);
  },
  // Pylône fendu ; une lentille flotte entre les deux branches et vise.
  laser: (art) => {
    const { ctx, x, top, s, cos, sin, colors, look, bob } = art;
    const base = drum(ctx, x, top, 5 * s, 2.6 * s, colors.main, colors.dark, 0.85);
    for (const side of [-1, 1]) {
      shape(ctx, side < 0 ? colors.main : shade(colors.dark, 0.2), [x + side * 1.4 * s, base + 1 * s], [x + side * 4.2 * s, base], [x + side * 5.6 * s, base - 15 * s], [x + side * 3.6 * s, base - 11 * s]);
      neon(ctx, colors.accent, 0.7 * s, () => {
        ctx.moveTo(x + side * 2.6 * s, base - 1 * s);
        ctx.lineTo(x + side * 4 * s, base - 10.5 * s);
      });
    }
    const cy = base - 12.5 * s + bob;
    const power = 0.45 + 0.55 * look.readiness;
    orb(ctx, x, cy, 3 * s, colors.accent, power);
    disc(ctx, x + cos * 1.7 * s, cy + sin * 1.7 * s, 1.1 * s, '#ffffff');
  },
  // Bobine : trois anneaux en lévitation, sphère qui se charge, petits éclairs.
  arc: (art) => {
    const { ctx, x, top, s, colors, look, bob } = art;
    const base = drum(ctx, x, top, 5.8 * s, 2.4 * s, colors.main, colors.dark, 0.8);
    drum(ctx, x, base, 1.9 * s, 9 * s, colors.main, colors.dark);
    for (let k = 0; k < 3; k++) {
      const y = base - (2.6 + k * 2.9) * s + bob * 0.5;
      ring(ctx, x, y, (5.4 - k * 0.9) * s, colors.accent, 1 * s, 0, Math.PI);
    }
    const cy = base - 13 * s;
    orb(ctx, x, cy, (2.7 + 0.9 * look.readiness) * s, colors.accent, 0.5 + 0.7 * look.readiness);
    if (look.readiness > 0.6) {
      const flick = Math.floor(look.time * 14);
      for (let k = 0; k < 2; k++) {
        const a = flick * 2.4 + k * 2.7;
        const r = 5.4 * s;
        line(ctx, '#ffffff', 0.7 * s, [x, cy], [x + Math.cos(a) * r * 0.6 + s, cy + Math.sin(a) * r * 0.5], [x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8]);
      }
    }
  },
  // Diamant en lévitation, ondes vers les voisins.
  relais: (art) => {
    const { ctx, x, s, colors, look, bob } = art;
    hover(art, 4.8, 2);
    const cy = art.top - 11.5 * s + bob;
    const wave = (look.time * 0.7) % 1;
    ctx.globalAlpha = 1 - wave;
    ring(ctx, x, cy, (4 + 8 * wave) * s, colors.accent, 1 * s);
    ctx.globalAlpha = 1;
    glow(ctx, x, cy, 4 * s, colors.accent);
    shape(ctx, colors.main, [x, cy - 6.5 * s], [x - 3.8 * s, cy], [x, cy + 5 * s]);
    shape(ctx, shade(colors.accent, 0.35), [x, cy - 6.5 * s], [x + 3.8 * s, cy], [x, cy + 5 * s]);
    ring(ctx, x, cy, 5.8 * s, colors.accent, 0.9 * s, look.time % 6.28, (look.time % 6.28) + 3.6);
  },
  // Turbine sous verre givré, cristaux autour.
  cryo: (art) => {
    const { ctx, x, top, s, colors, look } = art;
    const cy = drum(ctx, x, top, 7.4 * s, 4 * s, colors.main, colors.dark, 0.92);
    ring(ctx, x, top - 1.6 * s, 7.2 * s, colors.accent, 1 * s, 0.1, Math.PI - 0.1);
    disc(ctx, x, cy, 5.6 * s, theme.towerDeck.side, FLAT);
    const spin = look.time * (look.active ? 9 : 1.5);
    for (let k = 0; k < 4; k++) {
      const a = spin + (k * Math.PI) / 2;
      shape(ctx, shade(colors.accent, 0.3), [x, cy], [x + Math.cos(a) * 5 * s, cy + Math.sin(a) * 3 * s], [x + Math.cos(a + 0.6) * 4.4 * s, cy + Math.sin(a + 0.6) * 2.7 * s]);
    }
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = shade(colors.accent, 0.6);
    ctx.beginPath();
    ctx.ellipse(x, cy, 6 * s, 6 * s * FLAT, 0, 0, Math.PI);
    ctx.ellipse(x, cy, 6 * s, 6.4 * s, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    line(ctx, 'rgba(255, 255, 255, 0.85)', 0.9 * s, [x - 4 * s, cy - 2.4 * s], [x - 2.2 * s, cy - 4.8 * s]);
    if (look.active) glow(ctx, x, cy - 1 * s, 5 * s, colors.accent, 0.8);
    orb(ctx, x, cy - 1 * s, 1.3 * s, colors.accent);
  },
  // Bloc de quatre tubes dressés vers le ciel.
  intercepteur: (art) => {
    const { ctx, x, s, cos, sin, colors, look } = art;
    const y = hover(art, 4.8, 1.8) - 1 * s;
    const lean = cos * 3 * s;
    shape(ctx, metal(ctx, x, 7 * s, colors.main, colors.dark), [x - 5.6 * s, y], [x + 5.6 * s, y], [x + 6.4 * s + lean, y - 8 * s], [x - 6.4 * s + lean, y - 8 * s]);
    neon(ctx, colors.accent, 0.8 * s, () => {
      ctx.moveTo(x - 5.4 * s, y - 2 * s);
      ctx.lineTo(x + 5.4 * s, y - 2 * s);
    });
    const topY = y - 8 * s + sin * 0.8 * s;
    disc(ctx, x + lean, topY, 6.6 * s, colors.main, 0.6);
    [[-2.7, -1.3], [2.7, -1.3], [-2.7, 1.5], [2.7, 1.5]].forEach(([dx, dy], k) => {
      disc(ctx, x + lean + dx! * s, topY + dy! * s, 1.9 * s, theme.towerDeck.side, 0.7);
      if (look.readiness * 4 > k) disc(ctx, x + lean + dx! * s, topY + dy! * s, 1.1 * s, colors.accent, 0.7);
    });
  },
  // Projecteur d'un filet holographique hexagonal.
  filet: (art) => {
    const { ctx, x, s, cos, sin, colors, look } = art;
    const y = hover(art);
    pod(art, y, 5.6, 4.6);
    const mx = x + cos * 5.5 * s;
    const my = y - 5.5 * s + sin * 4 * s;
    const open = (0.75 + 0.25 * look.readiness) * s;
    glow(ctx, mx, my, 4.6 * open, colors.accent, 0.8);
    ctx.globalAlpha = 0.28;
    disc(ctx, mx, my, 5.2 * open, colors.accent);
    ctx.globalAlpha = 1;
    neon(ctx, colors.accent, 0.7 * s, () => {
      for (const r of [2.6, 5.2]) {
        for (let k = 0; k <= 6; k++) ctx[k === 0 ? 'moveTo' : 'lineTo'](mx + Math.cos((k * Math.PI) / 3) * r * open, my + Math.sin((k * Math.PI) / 3) * r * open);
      }
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.moveTo(mx - Math.cos(a) * 5.2 * open, my - Math.sin(a) * 5.2 * open);
        ctx.lineTo(mx + Math.cos(a) * 5.2 * open, my + Math.sin(a) * 5.2 * open);
      }
    });
    disc(ctx, mx, my, 1 * s, '#ffffff');
  },
  // Très long canon à rails, lumière qui court jusqu'au bout.
  perceur: (art) => {
    const { ctx, x, s, cos, sin, colors, look } = art;
    const y = hover(art, 4.4, 2) - 3.4 * s;
    const nx = -sin * 1.5 * s;
    const ny = cos * 1.1 * s;
    const from = (k: number): [number, number] => [x + cos * k * s, y + sin * k * s];
    line(ctx, colors.dark, 6 * s, from(-5), from(2));
    line(ctx, colors.main, 4 * s, from(-5), from(2));
    for (const side of [-1, 1]) {
      const [ax, ay] = from(-1);
      const [bx, by] = from(14);
      line(ctx, side < 0 ? colors.main : shade(colors.dark, 0.15), 1.7 * s, [ax + nx * side, ay + ny * side], [bx + nx * side, by + ny * side]);
    }
    neon(ctx, colors.accent, 0.9 * s, () => {
      ctx.moveTo(...from(-1));
      ctx.lineTo(...from(12.5 * look.readiness));
    });
    orb(ctx, x - cos * 3 * s, y - sin * 3 * s, 1.7 * s, colors.accent, look.readiness);
  },
  // Panneau courbe qui tourne, balayage lumineux.
  radar: (art) => {
    const { ctx, x, s, colors, look, bob } = art;
    hover(art, 4.6, 1.6);
    const spin = look.time * 1.3;
    const cy = art.top - 6 * s + bob;
    line(ctx, colors.dark, 1.8 * s, [x, art.top - 2 * s], [x, cy]);
    const [fx, fy] = dish(art, x, cy - 3.6 * s, 6.4, spin);
    line(ctx, colors.dark, 0.8 * s, [x, cy - 3.4 * s], [fx, fy]);
    orb(ctx, fx, fy, 1.2 * s, colors.accent);
    ctx.globalAlpha = 0.7;
    ring(ctx, x, art.top + 0.4 * s, 8 * s, colors.accent, 0.8 * s, spin % 6.28, (spin % 6.28) + 1.2);
    ctx.globalAlpha = 1;
  },
  // Grande antenne tournée vers le ciel, liaison verticale.
  satellite: (art) => {
    const { ctx, x, top, s, colors, look } = art;
    const y = drum(ctx, x, top, 6.8 * s, 3.4 * s, colors.main, colors.dark, 0.7);
    ring(ctx, x, top - 1.3 * s, 6.4 * s, colors.accent, 0.9 * s, 0.1, Math.PI - 0.1);
    const cy = y - 6 * s;
    const link = ctx.createLinearGradient(0, cy, 0, cy - 22 * s);
    link.addColorStop(0, colors.accent);
    link.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.globalAlpha = 0.25 + 0.4 * look.readiness;
    shape(ctx, link, [x - 1.2 * s, cy], [x + 1.2 * s, cy], [x + 3 * s, cy - 22 * s], [x - 3 * s, cy - 22 * s]);
    ctx.globalAlpha = 1;
    // Coupe vue de dessus : bord clair, creux sombre.
    ctx.fillStyle = metal(ctx, x, 8.6 * s, colors.main, colors.dark);
    ctx.beginPath();
    ctx.ellipse(x, cy, 8.6 * s, 6 * s, 0, 0, Math.PI);
    ctx.fill();
    disc(ctx, x, cy, 8.6 * s, colors.main, 0.42);
    disc(ctx, x, cy, 7.2 * s, shade(colors.dark, 0.1), 0.4);
    neon(ctx, colors.accent, 0.9 * s, () => ctx.ellipse(x, cy, 8.6 * s, 3.6 * s, 0, 0, Math.PI * 2));
    line(ctx, colors.main, 1 * s, [x, cy + 1 * s], [x, cy - 4.4 * s]);
    orb(ctx, x, cy - 5 * s, 1.5 * s, colors.accent, 0.5 + 0.5 * look.readiness);
  },
  // Écran holographique et lignes de code.
  pirate: (art) => {
    const { ctx, x, s, colors, look, bob } = art;
    const y = hover(art, 5, 1.4) - 1 * s;
    const h = 11 * s;
    const w = 14 * s;
    glow(ctx, x, y - h / 2, 6.6 * s, colors.accent, 0.7);
    ctx.fillStyle = 'rgba(8, 24, 30, 0.82)';
    roundRect(ctx, x - w / 2, y - h + bob, w, h - 1 * s, 2 * s);
    ctx.fill();
    neon(ctx, colors.accent, 0.8 * s, () => ctx.roundRect(x - w / 2, y - h + bob, w, h - 1 * s, 2 * s));
    const step = Math.floor(look.time * 3);
    for (let k = 0; k < 4; k++) {
      const length = 3 + ((step + k * 5) % 4) * 2;
      line(ctx, k === step % 4 ? '#ffffff' : colors.accent, 1 * s, [x - 5 * s, y - h + bob + (2 + k * 2.1) * s], [x + (length - 5) * s, y - h + bob + (2 + k * 2.1) * s]);
    }
  },
  // Anneaux empilés qui se chargent un à un.
  onde: (art) => {
    const { ctx, x, top, s, colors, look, bob } = art;
    const y = drum(ctx, x, top, 7.4 * s, 2 * s, colors.main, colors.dark, 0.85);
    for (let k = 0; k < 4; k++) {
      ctx.globalAlpha = look.readiness >= k / 4 ? 1 : 0.28;
      ring(ctx, x, y - (1 + k * 2.7) * s + bob * (k / 3), (7 - k * 1.4) * s, colors.accent, 1.3 * s);
    }
    ctx.globalAlpha = 1;
    orb(ctx, x, y - 11.5 * s + bob, 2.4 * s, colors.accent, look.readiness);
  },
  // Cristal qui tourne entre trois griffes.
  prisme: (art) => {
    const { ctx, x, top, s, colors, look, bob } = art;
    const y = drum(ctx, x, top, 5.8 * s, 2.4 * s, colors.main, colors.dark, 0.85);
    for (const side of [-1, 1]) line(ctx, side < 0 ? colors.main : colors.dark, 1.6 * s, [x + side * 3.6 * s, y], [x + side * 6.4 * s, y - 5 * s], [x + side * 4.6 * s, y - 9.5 * s]);
    const cy = y - 8.4 * s + bob;
    const turn = Math.sin(look.time * 1.6) * 2.4 * s;
    glow(ctx, x, cy, 4.6 * s, colors.accent, look.active ? 1.4 : 0.8);
    shape(ctx, shade(colors.accent, 0.55), [x, cy - 7 * s], [x - 4.2 * s, cy], [x + turn, cy + 1 * s]);
    shape(ctx, shade(colors.accent, 0.15), [x, cy - 7 * s], [x + 4.2 * s, cy], [x + turn, cy + 1 * s]);
    shape(ctx, shade(colors.accent, 0.3), [x, cy + 6 * s], [x - 4.2 * s, cy], [x + turn, cy + 1 * s]);
    shape(ctx, shade(colors.accent, -0.2), [x, cy + 6 * s], [x + 4.2 * s, cy], [x + turn, cy + 1 * s]);
    if (look.active) disc(ctx, x, cy, (1.4 + 0.7 * Math.sin(look.time * 9)) * s, '#ffffff');
  },
  // Réacteur : une pièce lumineuse tourne au-dessus de la cuve.
  recycleur: (art) => {
    const { ctx, x, top, s, colors, look, bob } = art;
    const y = drum(ctx, x, top, 7 * s, 4.6 * s, colors.main, colors.dark, 0.88);
    ring(ctx, x, top - 1.8 * s, 6.8 * s, colors.accent, 1 * s, 0.1, Math.PI - 0.1);
    disc(ctx, x, y, 4.8 * s, colors.accent, FLAT);
    disc(ctx, x, y, 3 * s, '#ffffff', FLAT);
    const cy = y - 6.4 * s + bob;
    const w = Math.max(0.18, Math.abs(Math.cos(look.time * 1.7)));
    glow(ctx, x, cy, 3.8 * s, colors.accent);
    ctx.fillStyle = shade(colors.accent, -0.25);
    ctx.beginPath();
    ctx.ellipse(x + 0.7 * s, cy, 4 * w * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(colors.accent, 0.25);
    ctx.beginPath();
    ctx.ellipse(x, cy, 4 * w * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (w > 0.4) line(ctx, '#ffffff', 1.1 * s, [x, cy - 1.8 * s], [x, cy + 1.8 * s]);
  },
  // Émetteur de champ : disques concentriques orientés.
  repousseur: (art) => {
    const { ctx, x, s, cos, sin, colors, look } = art;
    const y = hover(art, 4.8, 2);
    pod(art, y, 5, 4);
    const cy = y - 5 * s;
    for (let k = 0; k < 3; k++) {
      const push = (2 + k * 3) * s;
      const px = x + cos * push;
      const py = cy + sin * push;
      const lit = look.readiness > k / 3;
      disc(ctx, px, py, (3.6 + k * 1.1) * s, k === 2 ? colors.main : colors.dark);
      ctx.globalAlpha = lit ? 1 : 0.35;
      neon(ctx, colors.accent, 0.9 * s, () => ctx.arc(px, py, (3.6 + k * 1.1) * s, 0, Math.PI * 2));
      ctx.globalAlpha = 1;
    }
    orb(ctx, x + cos * 8 * s, cy + sin * 8 * s, 2.1 * s, colors.accent, look.readiness);
  },
};

function easeOutBack(t: number): number {
  const c = 1.7;
  const x = Math.min(Math.max(t, 0), 1) - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
}
