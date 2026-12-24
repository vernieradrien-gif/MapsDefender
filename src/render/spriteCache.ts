// Dessins préparés : robots et plateformes sont riches en dégradés, trop chers à
// refaire à chaque image pour 180 robots. Chaque pose est dessinée une fois,
// dans une taille proche de celle de l'écran, puis copiée.

type Ctx = CanvasRenderingContext2D;

/** Emprise du dessin autour de son point (px à u = 1). */
export interface SpriteBox {
  half: number;
  up: number;
  down: number;
}

/** Écart entre deux tailles préparées : pendant un zoom, on étire la plus proche au-dessus. */
const STEP = 1.15;
const MAX_SPRITES = 900;
const cache = new Map<string, HTMLCanvasElement>();

/** Copie en (x, y) le dessin `key`, préparé par `paint` (origine au point, facteur de taille donné). */
export function drawSprite(ctx: Ctx, key: string, x: number, y: number, u: number, box: SpriteBox, paint: (ctx: Ctx, u: number) => void): void {
  const level = Math.ceil(Math.log(u * ctx.getTransform().d) / Math.log(STEP));
  const id = `${key}|${level}`;
  let canvas = cache.get(id);
  if (!canvas) {
    if (cache.size >= MAX_SPRITES) cache.clear();
    const size = STEP ** level;
    canvas = document.createElement('canvas');
    canvas.width = Math.ceil(box.half * 2 * size);
    canvas.height = Math.ceil((box.up + box.down) * size);
    const own = canvas.getContext('2d')!;
    own.translate(box.half * size, box.up * size);
    paint(own, size);
    cache.set(id, canvas);
  }
  const k = u / STEP ** level;
  ctx.drawImage(canvas, x - box.half * u, y - box.up * u, canvas.width * k, canvas.height * k);
}
