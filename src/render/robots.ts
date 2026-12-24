import type { EnemyConfig } from '../config';
import { theme } from './theme';

// Robots de service pilotés par l'IA, dessinés en code (aucune image externe).
// Une allure par famille (roues, pattes, chenilles, vol, sphère), et un signe
// distinctif par capacité, pour les reconnaître d'un coup d'œil.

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

  // Ombre au sol, plus petite et plus pâle pour un robot qui vole.
  ctx.fillStyle = look.flying ? 'rgba(41, 64, 90, 0.16)' : 'rgba(41, 64, 90, 0.26)';
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.15, s * (look.flying ? 0.75 : 1), s * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  if (look.hidden) ctx.globalAlpha = 0.35;
  ctx.translate(x, cy);
  if (look.facing < 0) ctx.scale(-1, 1);
  if (look.boss) aura(ctx, s, look.time);
  const eye = look.hacked ? theme.robot.hackedEye : theme.robot.eye;
  switch (style.shape) {
    case 'swarm': {
      const n = look.type === 'trio' ? 3 : 4;
      for (let k = 0; k < n; k++) {
        const a = (k * Math.PI * 2) / n + (look.flying ? beat * 1.2 : 0.5);
        ctx.save();
        ctx.translate(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.42);
        if (look.flying) flyer(ctx, s * 0.5, style.body, style.dark, eye, beat + k);
        else roller(ctx, s * 0.55, style.body, style.dark, eye, beat);
        ctx.restore();
      }
      break;
    }
    case 'flyer':
      flyer(ctx, s, style.body, style.dark, eye, beat);
      break;
    case 'tank':
      tank(ctx, s, style.body, style.dark, eye, beat);
      break;
    case 'legs':
      walker(ctx, s, style.body, style.dark, eye, beat * 9 + look.phase);
      break;
    case 'ball':
      ball(ctx, s, style.body, style.dark, eye, beat);
      break;
    default:
      roller(ctx, s, style.body, style.dark, eye, beat);
  }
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

/** Visière sombre et œil lumineux : la signature des robots de l'IA. */
function visor(ctx: Ctx, x: number, y: number, w: number, h: number, eye: string): void {
  box(ctx, x, y, w, h, h / 2, theme.robot.visor);
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(x + w * 0.68, y + h / 2, h * 0.36, 0, Math.PI * 2);
  ctx.fill();
}

function shell(ctx: Ctx, w: number, top: number, h: number, r: number, body: string, dark: string): void {
  box(ctx, -w / 2, top, w, h, r, dark);
  box(ctx, -w / 2, top, w, h * 0.8, r, body);
  box(ctx, -w * 0.36, top + h * 0.09, w * 0.5, h * 0.1, h * 0.05, 'rgba(255, 255, 255, 0.5)');
}

function wheel(ctx: Ctx, x: number, y: number, r: number, turn: number): void {
  ctx.fillStyle = theme.robot.wheel;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.robot.metal;
  ctx.lineWidth = r * 0.35;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(turn) * r * 0.6, y - Math.sin(turn) * r * 0.6);
  ctx.lineTo(x + Math.cos(turn) * r * 0.6, y + Math.sin(turn) * r * 0.6);
  ctx.stroke();
}

function antenna(ctx: Ctx, s: number, eye: string): void {
  ctx.strokeStyle = theme.robot.metal;
  ctx.lineWidth = Math.max(1, s * 0.12);
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, -s * 0.7);
  ctx.lineTo(-s * 0.5, -s * 1.15);
  ctx.stroke();
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(-s * 0.5, -s * 1.2, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function roller(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  antenna(ctx, s, eye);
  shell(ctx, s * 1.8, -s * 0.8, s * 1.35, s * 0.45, body, dark);
  visor(ctx, -s * 0.35, -s * 0.5, s * 1.15, s * 0.45, eye);
  wheel(ctx, -s * 0.55, s * 0.6, s * 0.32, time * 9);
  wheel(ctx, s * 0.55, s * 0.6, s * 0.32, time * 9);
}

function walker(ctx: Ctx, s: number, body: string, dark: string, eye: string, step: number): void {
  ctx.strokeStyle = theme.robot.wheel;
  ctx.lineWidth = Math.max(1, s * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = -1; k <= 1; k++) {
    const swing = Math.sin(step + k * 2.1) * s * 0.22;
    ctx.moveTo(k * s * 0.5, s * 0.1);
    ctx.lineTo(k * s * 0.75 + swing, s * 0.85);
  }
  ctx.stroke();
  shell(ctx, s * 1.9, -s * 0.6, s * 0.95, s * 0.46, body, dark);
  visor(ctx, -s * 0.05, -s * 0.4, s * 0.95, s * 0.4, eye);
}

function tank(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  box(ctx, -s * 1.1, s * 0.05, s * 2.2, s * 0.8, s * 0.4, theme.robot.wheel);
  for (let k = -1; k <= 1; k++) wheel(ctx, k * s * 0.65, s * 0.45, s * 0.24, time * 5);
  shell(ctx, s * 2, -s * 0.85, s * 1.15, s * 0.3, body, dark);
  visor(ctx, -s * 0.3, -s * 0.6, s * 1.15, s * 0.4, eye);
}

function flyer(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  // Deux rotors flous de part et d'autre.
  ctx.strokeStyle = theme.robot.metal;
  ctx.lineWidth = Math.max(1, s * 0.14);
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.45);
  ctx.lineTo(s, -s * 0.45);
  ctx.stroke();
  ctx.fillStyle = theme.robot.rotor;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * s, -s * 0.55, s * (0.45 + 0.12 * Math.sin(time * 30)), s * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.85, s * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.05, s * 0.82, s * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  visor(ctx, -s * 0.2, -s * 0.2, s * 0.9, s * 0.38, eye);
}

function ball(ctx: Ctx, s: number, body: string, dark: string, eye: string, time: number): void {
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(0, s * 0.08, s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, -s * 0.03, s * 0.94, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = s * 0.12;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * (0.35 + 0.25 * Math.sin(time * 3)), s * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();
  visor(ctx, -s * 0.35, -s * 0.35, s * 1.1, s * 0.45, eye);
}

/** Halo d'un boss. */
function aura(ctx: Ctx, s: number, time: number): void {
  ctx.fillStyle = `rgba(232, 72, 85, ${0.18 + 0.08 * Math.sin(time * 4)})`;
  ctx.beginPath();
  ctx.arc(0, 0, s * 1.6, 0, Math.PI * 2);
  ctx.fill();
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
  // Médaillon sur le flanc arrière.
  const x = -s * 0.55;
  const y = -s * 0.2;
  const r = s * 0.36;
  const colors: Record<string, string> = { cross: '#2f9e5b', coin: '#ffc93c', core: '#ff8a1f', hex: '#f6d13b', arrow: '#4f7dff', mirror: '#dff3ff', eye: '#8f7bff', crown: '#ffc93c' };
  ctx.fillStyle = colors[kind] ?? theme.robot.metal;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = kind === 'mirror' || kind === 'coin' || kind === 'hex' || kind === 'crown' ? '#5a4a10' : '#ffffff';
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
  } else if (kind === 'crown') {
    ctx.moveTo(x - d, y + d);
    ctx.lineTo(x - d, y - d * 0.6);
    ctx.lineTo(x, y + d * 0.2);
    ctx.lineTo(x + d, y - d * 0.6);
    ctx.lineTo(x + d, y + d);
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

