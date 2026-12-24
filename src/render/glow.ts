// Lueurs du décor nocturne : un dégradé dessiné une fois par couleur, puis
// étiré. Bien moins coûteux qu'un flou ou qu'un dégradé refait à chaque image.

const SIZE = 64;
const sprites = new Map<string, HTMLCanvasElement>();

function sprite(color: string): HTMLCanvasElement {
  let canvas = sprites.get(color);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  g.addColorStop(0, '#000000ff');
  g.addColorStop(0.35, '#0000008c');
  g.addColorStop(0.7, '#00000026');
  g.addColorStop(1, '#00000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  // La couleur prend la transparence du dégradé.
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SIZE, SIZE);
  sprites.set(color, canvas);
  return canvas;
}

/** Lueur ronde (ou aplatie) de rayon `r`, d'intensité 0 à 1. */
export function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, strength = 1, flat = 1): void {
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * Math.min(1, Math.max(0, strength));
  ctx.drawImage(sprite(color), x - r, y - r * flat, r * 2, r * 2 * flat);
  ctx.globalAlpha = before;
}
