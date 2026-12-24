import { shade, theme } from './theme';

// Projectiles, jauges et repères, dessinés en code (aucune image externe).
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
  ctx.fillStyle = 'rgba(8, 14, 34, 0.85)';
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
