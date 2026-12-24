import type { EnemyConfig } from '../config';
import { drawGlow } from './glow';
import { drawSprite } from './spriteCache';
import { shade, theme } from './theme';

// Robots de service détournés par Argos, dessinés en code (aucune image externe).
// Tous portent la marque de l'IA : châssis de graphite, visière noire, œil rouge
// et circuits rouges. Une coque à facettes de couleur par type, une allure par
// famille (roues, pattes, chenilles, vol, sphère) et un signe par capacité.

type Ctx = CanvasRenderingContext2D;

export interface EnemyLook {
  type: string;
  /** Phase d'animation propre à chaque robot. */
  phase: number;
  time: number;
  /** Sens de marche à l'écran (−1 = vers la gauche). */
  facing: number;
  hpRatio: number;
  /** Bouclier restant (0 à 1). */
  shield: number;
  /** Jauge toujours visible. */
  boss: boolean;
  flying: boolean;
  /** Presque invisible : furtif et non révélé. */
  hidden: boolean;
  slowed: boolean;
  stunned: boolean;
  hacked: boolean;
  /** Image d'une fiche : sans la lueur au sol, qui déborderait du cadre. */
  portrait?: boolean;
}

/** Allure d'un robot au repos (bestiaire, annonces). */
export const restingLook = (config: EnemyConfig): EnemyLook => ({
  type: config.id,
  phase: 0,
  time: 0.4,
  facing: 1,
  hpRatio: 1,
  shield: config.shield ? 1 : 0,
  boss: false,
  flying: config.flying === true,
  hidden: false,
  slowed: false,
  stunned: false,
  hacked: false,
  portrait: true,
});

/** Taille (px à u = 1) d'un robot, pour placer les effets au bon endroit. */
export const enemySize = (type: string): number => theme.enemies[type]?.size ?? 7;

/** Hauteur de vol (px à u = 1). */
const ALTITUDE = 13;

export function drawEnemy(ctx: Ctx, x: number, y: number, u: number, look: EnemyLook): void {
  const style = theme.enemies[look.type] ?? theme.enemies.rouleur!;
  const s = style.size * u;
  const beat = look.stunned ? 0 : look.time;
  const lift = look.flying ? ALTITUDE * u + Math.sin(beat * 3 + look.phase) * 1.5 * u : Math.abs(Math.sin(beat * 7 + look.phase)) * s * 0.06;
  const cy = y - s * 0.7 - lift;

  const eye = look.hacked ? theme.robot.hackedEye : theme.robot.eye;
  ctx.save();
  if (look.hidden) ctx.globalAlpha = 0.35;
  // Ombre au sol (plus petite et plus pâle pour un robot qui vole) et lueur d'Argos :
  // on suit la vague d'un coup d'œil dans les rues sombres.
  const reach = look.portrait ? 1 : 1.8;
  drawSprite(ctx, `sol|${look.type}|${look.hacked ? 1 : 0}|${reach}`, x, y, u, { half: style.size * reach, up: style.size * reach * 0.6, down: style.size * reach * 0.6 }, (own, size) => {
    const r = style.size * size;
    own.fillStyle = look.flying ? 'rgba(4, 8, 22, 0.28)' : 'rgba(4, 8, 22, 0.45)';
    own.beginPath();
    own.ellipse(0, r * 0.15, r * (look.flying ? 0.75 : 1), r * 0.36, 0, 0, Math.PI * 2);
    own.fill();
    if (!look.portrait) drawGlow(own, 0, 0, r * 1.8, eye, look.flying ? 0.35 : 0.55, 0.6);
  });
  ctx.translate(x, cy);
  if (look.facing < 0) ctx.scale(-1, 1);
  if (look.boss) aura(ctx, s, look.time);
  // Pose préparée : l'animation est découpée en quelques images qui bouclent.
  const cycle = CYCLES[look.type === 'nuee' ? 'orbit' : style.shape];
  const turn = beat / cycle.seconds + look.phase;
  const pose = Math.floor((turn - Math.floor(turn)) * cycle.poses);
  drawSprite(ctx, `${look.type}|${pose}|${look.hacked ? 1 : 0}`, 0, 0, u, { half: style.size * 1.7, up: style.size * (style.shape === 'flyer' ? 0.8 : 1.6), down: style.size * 1.1 }, (own, size) =>
    paintBody(own, style, look, eye, style.size * size, (pose / cycle.poses) * cycle.seconds),
  );
  if (style.mark) mark(ctx, s, style.mark, look.time);
  ctx.restore();

  if (look.shield > 0) {
    ctx.strokeStyle = theme.robot.shield;
    ctx.fillStyle = theme.robot.shieldFill;
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.globalAlpha = 0.35 + 0.65 * look.shield;
    ctx.beginPath();
    ctx.arc(x, cy, s * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (look.slowed || look.stunned) {
    ctx.strokeStyle = look.stunned ? theme.robot.stun : theme.slowTint;
    ctx.lineWidth = Math.max(1.5, s * 0.14);
    ctx.setLineDash([s * 0.35, s * 0.25]);
    ctx.beginPath();
    ctx.arc(x, cy, s * 1.25, look.time, look.time + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (look.hpRatio < 1 || look.boss) healthBar(ctx, x, cy - s * 1.45 - 5 * u, Math.max(s * 2, 16 * u), Math.max(2.5, 3 * u), look.hpRatio);
}

type Style = (typeof theme.enemies)[string];

/** Durée d'une boucle d'animation (s) et nombre de poses préparées, par allure. */
const CYCLES: Record<Style['shape'] | 'orbit', { seconds: number; poses: number }> = {
  wheels: { seconds: (2 * Math.PI) / 9, poses: 8 },
  legs: { seconds: (2 * Math.PI) / 9, poses: 10 },
  swarm: { seconds: (2 * Math.PI) / 9, poses: 8 },
  tank: { seconds: (2 * Math.PI) / 5, poses: 10 },
  ball: { seconds: (2 * Math.PI) / 3, poses: 16 },
  flyer: { seconds: (2 * Math.PI) / 30, poses: 4 },
  // Quart de tour de la nuée : quatre drones identiques, la boucle est invisible.
  orbit: { seconds: Math.PI / 2 / 1.2, poses: 14 },
};

/** Corps du robot tourné vers la droite, centré sur l'origine. */
function paintBody(ctx: Ctx, style: Style, look: EnemyLook, eye: string, s: number, time: number): void {
  const { body, dark } = style;
  switch (style.shape) {
    case 'swarm': {
      const n = look.type === 'trio' ? 3 : 4;
      for (let k = 0; k < n; k++) {
        const a = (k * Math.PI * 2) / n + (look.flying ? time * 1.2 : 0.5);
        ctx.save();
        ctx.translate(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.42);
        if (look.flying) flyer(ctx, s * 0.5, body, dark, eye, time + k);
        else roller(ctx, s * 0.55, body, dark, eye, time);
        ctx.restore();
      }
      break;
    }
    case 'flyer':
      return flyer(ctx, s, body, dark, eye, time);
    case 'tank':
      return tank(ctx, s, body, dark, eye, time);
    case 'legs':
      return walker(ctx, s, body, dark, eye, time * 9);
    case 'ball':
      return ball(ctx, s, body, dark, eye, time);
    default:
      roller(ctx, s, body, dark, eye, time);
  }
}

function healthBar(ctx: Ctx, x: number, top: number, w: number, h: number, ratio: number): void {
  const r = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = theme.hpBar.back;
  ctx.fillRect(x - w / 2 - 1, top - 1, w + 2, h + 2);
  ctx.fillStyle = r > 0.6 ? theme.hpBar.good : r > 0.3 ? theme.hpBar.mid : theme.hpBar.low;
  ctx.fillRect(x - w / 2, top, w * r, h);
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Visière noire et œil d'Argos : fente lumineuse et iris qui brille. */
function visor(ctx: Ctx, x: number, y: number, w: number, h: number, eye: string): void {
  box(ctx, x, y, w, h, h * 0.35, theme.robot.visor);
  const ex = x + w * 0.66;
  const ey = y + h / 2;
  drawGlow(ctx, ex, ey, h * 1.25, eye, 0.9);
  box(ctx, x + w * 0.14, ey - h * 0.09, w * 0.72, h * 0.18, h * 0.09, eye);
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(ex, ey, h * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe3e0';
  ctx.beginPath();
  ctx.arc(ex, ey, h * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

/** Coque à pans coupés : `cut` est la taille des angles, `nose` avance l'avant (blindage). */
function plate(ctx: Ctx, w: number, top: number, h: number, cut: number, nose = 0): void {
  const l = -w / 2;
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(l + cut, top);
  ctx.lineTo(r - cut, top);
  ctx.lineTo(r + nose, top + cut);
  ctx.lineTo(r + nose * 0.6, top + h - cut * 0.6);
  ctx.lineTo(r - cut * 0.6, top + h);
  ctx.lineTo(l + cut * 0.6, top + h);
  ctx.lineTo(l, top + h - cut * 0.6);
  ctx.lineTo(l, top + cut);
  ctx.closePath();
}

function shell(ctx: Ctx, w: number, top: number, h: number, cut: number, body: string, dark: string, eye: string, nose = 0): void {
  // Châssis de graphite, coque de couleur éclairée par le haut, arête claire.
  plate(ctx, w, top + h * 0.12, h, cut, nose);
  ctx.fillStyle = theme.robot.frame;
  ctx.fill();
  const g = ctx.createLinearGradient(0, top, 0, top + h);
  g.addColorStop(0, shade(body, 0.35));
  g.addColorStop(0.45, body);
  g.addColorStop(1, dark);
  plate(ctx, w, top, h * 0.88, cut, nose);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(0.6, h * 0.05);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + cut, top + h * 0.03);
  ctx.lineTo(w / 2 - cut, top + h * 0.03);
  ctx.stroke();
  // Circuit d'Argos sur le flanc.
  ctx.strokeStyle = eye;
  ctx.lineWidth = Math.max(0.8, h * 0.08);
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, top + h * 0.76);
  ctx.lineTo(w * 0.1, top + h * 0.76);
  ctx.lineTo(w * 0.2, top + h * 0.64);
  ctx.lineTo(w * 0.44, top + h * 0.64);
  ctx.stroke();
}

function wheel(ctx: Ctx, x: number, y: number, r: number, turn: number): void {
  ctx.fillStyle = theme.robot.wheel;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.robot.metal;
  ctx.lineWidth = r * 0.28;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, turn, turn + 4.2);
  ctx.stroke();
}

function antenna(ctx: Ctx, s: number, eye: string): void {
  ctx.strokeStyle = theme.robot.metal;
  ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.7);
  ctx.lineTo(-s * 0.72, -s * 1.25);
  ctx.stroke();
  drawGlow(ctx, -s * 0.72, -s * 1.28, s * 0.4, eye, 0.9);
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(-s * 0.72, -s * 1.28, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

function roller(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  antenna(ctx, s, eye);
  wheel(ctx, -s * 0.55, s * 0.55, s * 0.36, time * 9);
  wheel(ctx, s * 0.6, s * 0.55, s * 0.36, time * 9);
  shell(ctx, s * 1.8, -s * 0.85, s * 1.3, s * 0.38, body, dark, eye, s * 0.12);
  visor(ctx, -s * 0.2, -s * 0.6, s * 1.15, s * 0.46, eye);
}

function walker(ctx: Ctx, s: number, body: string, dark: string, eye: string, step: number): void {
  // Pattes articulées, genou haut.
  ctx.strokeStyle = theme.robot.metal;
  ctx.lineWidth = Math.max(1, s * 0.15);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let k = -1; k <= 1; k++) {
    const swing = Math.sin(step + k * 2.1) * s * 0.22;
    const side = k === 0 ? 0.35 : k;
    ctx.moveTo(k * s * 0.5, s * 0.1);
    ctx.lineTo(side * s * 1.25 + swing * 0.4, -s * 0.3);
    ctx.lineTo(side * s * 1.5 + swing, s * 0.85);
  }
  ctx.stroke();
  shell(ctx, s * 1.8, -s * 0.7, s * 0.95, s * 0.34, body, dark, eye, s * 0.2);
  visor(ctx, -s * 0.05, -s * 0.52, s * 1, s * 0.4, eye);
}

function tank(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  box(ctx, -s * 1.15, s * 0.05, s * 2.3, s * 0.8, s * 0.32, theme.robot.wheel);
  for (let k = -1; k <= 1; k++) wheel(ctx, k * s * 0.7, s * 0.45, s * 0.27, time * 5);
  shell(ctx, s * 2, -s * 0.95, s * 1.2, s * 0.34, body, dark, eye, s * 0.2);
  // Tourelle d'observation.
  box(ctx, -s * 0.75, -s * 1.2, s * 0.8, s * 0.34, s * 0.1, dark);
  visor(ctx, -s * 0.25, -s * 0.7, s * 1.25, s * 0.42, eye);
}

function flyer(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  // Deux propulseurs annulaires de part et d'autre.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = theme.robot.metal;
    ctx.lineWidth = Math.max(1, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(side * s * 0.5, -s * 0.1);
    ctx.lineTo(side * s * 1.05, -s * 0.4);
    ctx.stroke();
    ctx.fillStyle = theme.robot.rotor;
    ctx.beginPath();
    ctx.ellipse(side * s * 1.1, -s * 0.45, s * 0.52, s * (0.2 + 0.03 * Math.sin(time * 30)), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(0.8, s * 0.09);
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, -s * 0.65, 0, s * 0.65);
  g.addColorStop(0, shade(body, 0.35));
  g.addColorStop(0.5, body);
  g.addColorStop(1, dark);
  // Fuselage en pointe de flèche.
  for (const [color, dy] of [[theme.robot.frame, 0.14], [g, 0]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(s * 1.05, dy * s);
    ctx.lineTo(s * 0.35, (dy - 0.6) * s);
    ctx.lineTo(-s * 0.6, (dy - 0.5) * s);
    ctx.lineTo(-s * 0.9, (dy + 0.05) * s);
    ctx.lineTo(-s * 0.45, (dy + 0.55) * s);
    ctx.lineTo(s * 0.45, (dy + 0.55) * s);
    ctx.closePath();
    ctx.fill();
  }
  visor(ctx, -s * 0.2, -s * 0.24, s * 1, s * 0.38, eye);
}

function ball(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  const g = ctx.createRadialGradient(-s * 0.3, -s * 0.45, s * 0.1, 0, 0, s);
  g.addColorStop(0, shade(body, 0.5));
  g.addColorStop(0.5, body);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.fill();
  // Joint tournant entre les deux demi-coques, veiné de rouge.
  ctx.beginPath();
  ctx.ellipse(0, 0, s * (0.35 + 0.25 * Math.sin(time * 3)), s * 0.95, 0, 0, Math.PI * 2);
  ctx.strokeStyle = theme.robot.frame;
  ctx.lineWidth = s * 0.2;
  ctx.stroke();
  ctx.strokeStyle = eye;
  ctx.lineWidth = s * 0.06;
  ctx.stroke();
  visor(ctx, -s * 0.3, -s * 0.36, s * 1.15, s * 0.46, eye);
}

/** Halo d'un boss. */
function aura(ctx: Ctx, s: number, time: number): void {
  drawGlow(ctx, 0, 0, s * 2.3, theme.robot.eye, 0.6 + 0.2 * Math.sin(time * 4));
  // Couronne de visée d'Argos, qui tourne lentement.
  ctx.strokeStyle = theme.robot.eye;
  ctx.lineWidth = Math.max(1, s * 0.07);
  for (let k = 0; k < 3; k++) {
    const a = time * 0.6 + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.6, a, a + 1.2);
    ctx.stroke();
  }
}

/** Signe distinctif d'une capacité. */
function mark(ctx: Ctx, s: number, kind: string, time: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, s * 0.15);
  if (kind === 'plates') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    for (const k of [-0.75, -0.45]) {
      ctx.moveTo(k * s, -s * 0.7);
      ctx.lineTo(k * s, -s * 0.05);
    }
    ctx.stroke();
    return;
  }
  if (kind === 'waves') {
    // Ondes au-dessus de la tête (brouilleur, commandant).
    ctx.strokeStyle = theme.robot.signal;
    for (let k = 0; k < 2; k++) {
      const w = (time * 0.9 + k * 0.5) % 1;
      ctx.globalAlpha *= 1 - w * 0.7;
      ctx.beginPath();
      ctx.arc(0, -s * 0.9, s * (0.3 + 0.6 * w), Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    return;
  }
  if (kind === 'crown') {
    // Boss : l'emblème d'Argos, un œil dans un triangle.
    const w = s * 0.5;
    const cx = -s * 0.58;
    const cy = -s * 0.18;
    ctx.fillStyle = theme.robot.visor;
    ctx.strokeStyle = theme.robot.eye;
    ctx.lineWidth = Math.max(1, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(cx, cy - w);
    ctx.lineTo(cx + w * 0.95, cy + w * 0.65);
    ctx.lineTo(cx - w * 0.95, cy + w * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.robot.eye;
    ctx.beginPath();
    ctx.arc(cx, cy + w * 0.12, w * 0.26, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Médaillon sur le flanc arrière.
  const x = -s * 0.55;
  const y = -s * 0.2;
  const r = s * 0.36;
  const colors: Record<string, string> = { cross: '#2f9e5b', coin: '#ffc93c', core: '#ff8a1f', hex: '#f6d13b', arrow: '#4f7dff', mirror: '#dff3ff', eye: '#8f7bff' };
  ctx.fillStyle = colors[kind] ?? theme.robot.metal;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = kind === 'mirror' || kind === 'coin' || kind === 'hex' ? '#5a4a10' : '#ffffff';
  ctx.beginPath();
  const d = r * 0.5;
  if (kind === 'cross') {
    ctx.moveTo(x - d, y);
    ctx.lineTo(x + d, y);
    ctx.moveTo(x, y - d);
    ctx.lineTo(x, y + d);
  } else if (kind === 'arrow') {
    ctx.moveTo(x - d, y - d);
    ctx.lineTo(x + d * 0.6, y);
    ctx.lineTo(x - d, y + d);
  } else if (kind === 'mirror') {
    ctx.moveTo(x - d, y + d);
    ctx.lineTo(x + d, y - d);
  } else if (kind === 'coin') {
    ctx.moveTo(x, y - d);
    ctx.lineTo(x, y + d);
  } else {
    ctx.arc(x, y, d * 0.7, 0, Math.PI * 2);
  }
  ctx.stroke();
}

