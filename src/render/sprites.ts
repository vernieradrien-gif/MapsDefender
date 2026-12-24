import { cylinder } from './cityLayer';
import { shade, theme } from './theme';

// Dispositifs, projectiles et repères, dessinés en code (aucune image externe).
// Les positions sont en pixels écran ; `u` est le facteur de taille.

type Ctx = CanvasRenderingContext2D;

/** Marqueur « + » d'un emplacement libre, posé sur un toit ou un socle. */
export function drawSlotMarker(ctx: Ctx, x: number, y: number, u: number, size: number, line: number): void {
  const r = 5.6 * u * size;
  ctx.fillStyle = theme.slotMarker.fill;
  ctx.strokeStyle = theme.slotMarker.ring;
  ctx.lineWidth = line * u;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = theme.slotMarker.plus;
  ctx.lineWidth = 2 * u;
  ctx.lineCap = 'round';
  const p = r * 0.45;
  ctx.beginPath();
  ctx.moveTo(x - p, y);
  ctx.lineTo(x + p, y);
  ctx.moveTo(x, y - p);
  ctx.lineTo(x, y + p);
  ctx.stroke();
}

export interface TowerLook {
  type: string;
  angle: number;
  /** Niveau d'amélioration (pastilles dorées). */
  level: number;
  /** 0 = vient de tirer, 1 = prête à tirer. */
  readiness: number;
  /** Animation d'apparition (0 à 1). */
  appear: number;
  /** Champ actif (cryo, radar). */
  active: boolean;
  time: number;
}

const MUZZLE: Readonly<Record<string, number>> = { laser: 16, arc: 16, mortier: 9, perceur: 13, prisme: 15, satellite: 14, intercepteur: 13 };

/** Hauteur (px, à u = 1) du point d'où partent les tirs, au-dessus du support. */
export function towerMuzzleHeight(type: string): number {
  return MUZZLE[type] ?? 10;
}

/** Dispositif sur sa plateforme ; (x, y) = haut du support (toit ou socle). */
export function drawTower(ctx: Ctx, x: number, y: number, u: number, look: TowerLook): void {
  const colors = theme.towers[look.type] ?? { main: theme.fallback, dark: '#999', accent: '#2bb3a6' };
  const s = u * (0.6 + 0.4 * easeOutBack(look.appear));
  const cos = Math.cos(look.angle);
  const sin = Math.sin(look.angle);

  // Plateforme et niveau.
  cylinder(ctx, x, y, 9 * s, 3 * s, '#ffffff', '#cfd6e2');
  drawLevelPips(ctx, x, y + 1.2 * s, s, look.level);
  const top = y - 3 * s;

  if (look.type === 'mortier') {
    // Mortier : réservoir trapu et tube lanceur orienté vers la cible.
    cylinder(ctx, x, top, 6.5 * s, 4.5 * s, colors.main, colors.dark);
    band(ctx, x, top - 2.2 * s, 6.5 * s, colors.accent, s);
    const cy = top - 4.5 * s;
    const tx = x + cos * 7.5 * s;
    const ty = cy - 4 * s + sin * 5 * s;
    ctx.strokeStyle = theme.towerBodyDark;
    ctx.lineWidth = 4.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = colors.main;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    if (look.readiness > 0.5) drawCapsule(ctx, tx, ty - 1 * s, s * 0.8, look.angle);
    return;
  }

  if (look.type === 'laser') {
    // Laser : colonne blanche et lampe à lentille violette.
    cylinder(ctx, x, top, 4 * s, 9 * s, colors.main, colors.dark);
    band(ctx, x, top - 6 * s, 4 * s, theme.towerBody, s);
    const cy = top - 11 * s;
    const lx = x + cos * 4.5 * s;
    const ly = cy + sin * 3 * s;
    ctx.fillStyle = colors.main;
    ctx.strokeStyle = colors.dark;
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.ellipse(x, cy, 5.2 * s, 3.6 * s, look.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const glow = 0.35 + 0.65 * look.readiness;
    ctx.fillStyle = colors.accent;
    ctx.globalAlpha = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 2.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = glow * 0.35;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }

  if (look.type === 'arc') {
    // Arc électrique : colonne à anneaux et sphère qui se charge avant chaque décharge.
    cylinder(ctx, x, top, 5 * s, 4 * s, colors.main, colors.dark);
    cylinder(ctx, x, top - 4 * s, 2.6 * s, 6 * s, colors.main, colors.dark);
    for (const h of [5.5, 7.5, 9.5]) band(ctx, x, top - h * s, 3.4 * s, colors.accent, s * 0.7);
    const cy = top - 13 * s;
    ctx.globalAlpha = 0.2 + 0.35 * look.readiness;
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(x, cy, (4.6 + 1.6 * look.readiness) * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, cy, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(x - 1.1 * s, cy - 1.1 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (look.type === 'relais') {
    // Relais : mât et antenne, avec une onde qui rayonne vers les voisins.
    cylinder(ctx, x, top, 5.4 * s, 3.4 * s, colors.main, colors.dark);
    band(ctx, x, top - 1.8 * s, 5.4 * s, colors.accent, s);
    const tip = top - 13 * s;
    ctx.strokeStyle = '#8a8f9c';
    ctx.lineWidth = 1.5 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, top - 3.4 * s);
    ctx.lineTo(x, tip);
    ctx.stroke();
    const wave = (look.time * 0.8) % 1;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.3 * s;
    ctx.globalAlpha = 1 - wave;
    ctx.beginPath();
    ctx.arc(x, tip, (3 + 5 * wave) * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(x, tip, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (look.type === 'cryo') {
    // Cryo : bloc rond à grilles et hélice qui tourne quand le champ agit.
    cylinder(ctx, x, top, 6.8 * s, 5 * s, colors.main, colors.dark);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 0.9 * s;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 2.2 * s, top - 0.8 * s);
      ctx.lineTo(x + i * 2.2 * s, top - 4 * s);
      ctx.stroke();
    }
    const cy = top - 5 * s;
    ctx.fillStyle = shade(colors.accent, 0.55);
    ctx.beginPath();
    ctx.ellipse(x, cy, 5.2 * s, 3.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const spin = look.time * (look.active ? 9 : 1.5);
    ctx.fillStyle = colors.accent;
    for (let k = 0; k < 3; k++) {
      const a = spin + (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 2.4 * s, cy + Math.sin(a) * 1.6 * s, 2.3 * s, 1 * s, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, cy, 1 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const draw = EXTRA_TOWERS[look.type];
  if (draw) {
    draw({ ctx, x, top, s, cos, sin, colors, look });
    return;
  }

  // Impulseur : corps blanc à bande bleu-vert, buse orientée vers la cible.
  cylinder(ctx, x, top, 5.6 * s, 5 * s, colors.main, colors.dark);
  band(ctx, x, top - 2.4 * s, 5.6 * s, colors.accent, s);
  const cy = top - 5 * s;
  ctx.fillStyle = colors.main;
  ctx.beginPath();
  ctx.arc(x, cy, 4.6 * s, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = colors.dark;
  ctx.lineWidth = 0.8 * s;
  ctx.stroke();
  const nx = x + cos * 8 * s;
  const ny = cy - 2.5 * s + sin * 6 * s;
  ctx.strokeStyle = theme.towerBodyDark;
  ctx.lineWidth = 2.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, cy - 2.5 * s);
  ctx.lineTo(nx, ny);
  ctx.stroke();
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(nx, ny, 1.8 * s, 0, Math.PI * 2);
  ctx.fill();
}

interface TowerArt {
  ctx: Ctx;
  x: number;
  /** Haut de la plateforme. */
  top: number;
  s: number;
  cos: number;
  sin: number;
  colors: { main: string; dark: string; accent: string };
  look: TowerLook;
}

function dot(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx: Ctx, color: string, width: number, ...points: [number, number][]): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function body({ ctx, x, top, s, colors }: TowerArt, r = 5.6, h = 5): number {
  cylinder(ctx, x, top, r * s, h * s, colors.main, colors.dark);
  band(ctx, x, top - (h / 2) * s, r * s, colors.accent, s);
  return top - h * s;
}

/** Parabole orientée. */
function dish({ ctx, x, s, colors }: TowerArt, cy: number, size: number, angle: number): void {
  line(ctx, '#8a8f9c', 1.6 * s, [x, cy + 3 * s], [x, cy - 3 * s]);
  ctx.save();
  ctx.translate(x, cy - 5 * s);
  ctx.rotate(angle);
  ctx.fillStyle = colors.main;
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 1.3 * s;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.45 * s, size * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  dot(ctx, x + Math.cos(angle) * size * 0.75 * s, cy - 5 * s + Math.sin(angle) * size * 0.75 * s, 1.5 * s, colors.accent);
}

/** Dispositifs à débloquer : une silhouette nette pour chacun. */
const EXTRA_TOWERS: Readonly<Record<string, (art: TowerArt) => void>> = {
  // Deux tubes dressés vers le ciel.
  intercepteur: (art) => {
    const { ctx, x, s, cos, sin, colors } = art;
    const cy = body(art, 5.6, 4);
    for (const side of [-1, 1]) {
      const bx = x + side * 2.4 * s;
      const tip: [number, number] = [bx + cos * 3.5 * s, cy - 8 * s + sin * 2 * s];
      line(ctx, theme.towerBodyDark, 3.4 * s, [bx, cy], tip);
      line(ctx, colors.main, 1.8 * s, [bx, cy], tip);
      dot(ctx, tip[0], tip[1], 1.7 * s, colors.accent);
    }
  },
  // Canon large et maille du filet.
  filet: (art) => {
    const { ctx, x, s, cos, sin, colors } = art;
    const cy = body(art, 6.2, 5);
    const mx = x + cos * 5 * s;
    const my = cy - 3 * s + sin * 3.5 * s;
    dot(ctx, mx, my, 4.8 * s, colors.accent);
    dot(ctx, mx, my, 3.8 * s, '#ffffff');
    for (const k of [-1.6, 0, 1.6]) {
      line(ctx, colors.accent, 0.8 * s, [mx + k * s, my - 3.2 * s], [mx + k * s, my + 3.2 * s]);
      line(ctx, colors.accent, 0.8 * s, [mx - 3.2 * s, my + k * s], [mx + 3.2 * s, my + k * s]);
    }
  },
  // Longue aiguille.
  perceur: (art) => {
    const { ctx, x, s, cos, sin, colors, look } = art;
    const cy = body(art, 5, 6) - 1.5 * s;
    line(ctx, colors.dark, 4.4 * s, [x - cos * 4 * s, cy - sin * 3 * s], [x + cos * 5 * s, cy + sin * 4 * s]);
    line(ctx, colors.accent, 1.8 * s, [x, cy], [x + cos * 12 * s, cy + sin * 9 * s]);
    dot(ctx, x, cy, (1.6 + look.readiness) * s, colors.accent);
  },
  radar: (art) => {
    const cy = body(art, 5, 4);
    dish(art, cy - 1 * art.s, 5, art.look.time * 1.2);
  },
  satellite: (art) => {
    const cy = body(art, 6.8, 4.5);
    dish(art, cy, 7.5, -Math.PI / 2 + art.cos * 0.6);
  },
  // Écran et lignes de code.
  pirate: (art) => {
    const { ctx, x, s, colors, look } = art;
    const cy = body(art, 5.4, 3);
    ctx.fillStyle = '#23303f';
    ctx.strokeStyle = colors.main;
    ctx.lineWidth = 1.4 * s;
    roundRect(ctx, x - 6 * s, cy - 10 * s, 12 * s, 9 * s, 2 * s);
    ctx.fill();
    ctx.stroke();
    const blink = Math.floor(look.time * 3) % 3;
    for (let k = 0; k < 3; k++) line(ctx, colors.accent, 1.1 * s, [x - 4 * s, cy - (8 - k * 2.4) * s], [x + (k === blink ? 3.6 : 0.5) * s, cy - (8 - k * 2.4) * s]);
  },
  // Dôme à anneaux qui se charge.
  onde: (art) => {
    const { ctx, x, s, colors, look } = art;
    const cy = body(art, 6.8, 3);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = colors.accent;
      ctx.globalAlpha = 0.35 + 0.65 * (look.readiness > k / 3 ? 1 : 0);
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.ellipse(x, cy - k * 2.6 * s, (6 - k * 1.5) * s, (3 - k * 0.7) * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    dot(ctx, x, cy - 8 * s, 2.4 * s, colors.accent);
  },
  // Cristal à facettes.
  prisme: (art) => {
    const { ctx, x, s, colors, look } = art;
    const cy = body(art, 5, 4);
    const glow = look.active ? 0.5 + 0.5 * Math.sin(look.time * 9) : 0;
    const facet = (from: number, to: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, cy - 13 * s);
      ctx.lineTo(x + from * s, cy - 5 * s);
      ctx.lineTo(x, cy);
      ctx.lineTo(x + to * s, cy - 5 * s);
      ctx.fill();
    };
    facet(-5, 0, shade(colors.accent, 0.45));
    facet(5, 0, colors.accent);
    dot(ctx, x, cy - 6 * s, (1.4 + 1.4 * glow) * s, '#ffffff');
  },
  // Cuve et pièce.
  recycleur: (art) => {
    const { ctx, x, s, colors, look } = art;
    const cy = body(art, 6.6, 6.5);
    const bob = Math.sin(look.time * 2.5) * 0.8 * s;
    dot(ctx, x, cy - 4.5 * s + bob, 4 * s, shade(colors.accent, -0.2));
    dot(ctx, x, cy - 4.8 * s + bob, 3.4 * s, colors.accent);
    line(ctx, '#ffffff', 1.2 * s, [x, cy - 6.4 * s + bob], [x, cy - 3.2 * s + bob]);
  },
  // Pavillon qui repousse.
  repousseur: (art) => {
    const { ctx, x, s, cos, sin, colors, look } = art;
    const cy = body(art, 6, 4) - 3 * s;
    const mx = x + cos * 5.5 * s;
    const my = cy + sin * 4 * s;
    line(ctx, colors.dark, 5 * s, [x, cy], [mx, my]);
    dot(ctx, mx, my, 5 * s, colors.accent);
    dot(ctx, mx, my, 3.6 * s, colors.main);
    dot(ctx, mx, my, (1 + 1.6 * look.readiness) * s, colors.accent);
  },
};

/** Bande colorée autour d'un corps cylindrique (moitié visible). */
function band(ctx: Ctx, x: number, y: number, r: number, color: string, s: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.arc(x, y, r, 0.1, Math.PI - 0.1);
  ctx.stroke();
}

function drawLevelPips(ctx: Ctx, x: number, y: number, s: number, level: number): void {
  for (let i = 0; i < level; i++) {
    const px = x + (i - (level - 1) / 2) * 4.2 * s;
    ctx.fillStyle = theme.levelPip;
    ctx.strokeStyle = shade(theme.levelPip, -0.35);
    ctx.lineWidth = 0.7 * s;
    ctx.beginPath();
    ctx.arc(px, y, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** Impulsion lumineuse d'un dispositif, à sa couleur. */
export function drawBolt(ctx: Ctx, x: number, y: number, r: number, angle: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.5);
  ctx.beginPath();
  ctx.moveTo(r * 1.6, 0);
  ctx.quadraticCurveTo(0, -r, -r * 0.8, 0);
  ctx.quadraticCurveTo(0, r, r * 1.6, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Charge lancée en cloche (mortier, satellite). */
export function drawCapsule(ctx: Ctx, x: number, y: number, u: number, angle: number): void {
  const len = 4.2 * u;
  const r = 1.9 * u;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = theme.capsule.fill;
  ctx.strokeStyle = shade(theme.capsule.band, -0.2);
  ctx.lineWidth = Math.max(1, 0.5 * u);
  roundRect(ctx, -len / 2, -r, len, r * 2, r);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = theme.capsule.band;
  ctx.beginPath();
  ctx.roundRect(0, -r, len / 2, r * 2, [0, r, r, 0]);
  ctx.fill();
  ctx.restore();
}

/** Jauge de PV au-dessus du bâtiment à protéger. */
export function drawBaseGauge(
  ctx: Ctx,
  x: number,
  y: number,
  u: number,
  hp: number,
  maxHp: number,
  shake: number,
): void {
  const ox = x + Math.sin(shake * 60) * 2.5 * u * Math.min(1, shake * 3);
  const w = 66 * u;
  const h = 11 * u;
  const left = ox - w / 2 + 6 * u;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  // Pastille à bouclier.
  ctx.fillStyle = 'rgba(40, 50, 70, 0.75)';
  roundRect(ctx, left - 1.5 * u, y - h / 2 - 1.5 * u, w + 3 * u, h + 3 * u, h);
  ctx.fill();
  ctx.fillStyle = ratio > 0.5 ? theme.hpBar.good : ratio > 0.25 ? theme.hpBar.mid : theme.hpBar.low;
  roundRect(ctx, left, y - h / 2, w * ratio, h, h / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(left - 3 * u, y, 9 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.base.roof;
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  ctx.fillStyle = theme.base.roof;
  shieldPath(ctx, left - 3 * u, y, 5.4 * u);
  ctx.fill();
  ctx.font = `700 ${Math.round(9.5 * u)}px ${theme.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${hp}/${maxHp}`, left + w / 2 + 2 * u, y + 0.5 * u);
}

/** Bouclier : l'emblème du centre de contrôle. */
export function shieldPath(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.85, y - r * 0.6);
  ctx.quadraticCurveTo(x + r * 0.85, y + r * 0.6, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.85, y + r * 0.6, x - r * 0.85, y - r * 0.6);
  ctx.closePath();
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w), h, Math.min(r, h / 2, Math.max(0, w) / 2));
}

function easeOutBack(t: number): number {
  const c = 1.7;
  const x = Math.min(Math.max(t, 0), 1) - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
}
