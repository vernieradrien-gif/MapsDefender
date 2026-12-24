export interface TargetCandidate {
  x: number;
  y: number;
  alive: boolean;
  /** Distance restant à parcourir jusqu'à la base. */
  remaining: number;
}

/**
 * Parmi les ennemis vivants à portée, celui qui est le plus proche de la base
 * (plus petite distance restante sur son chemin), ou celui dont `rank` est le
 * plus petit. `reach` : part de la portée à laquelle ce robot est visible
 * (0 = jamais, 1 = toute la portée).
 */
export function selectTarget<T extends TargetCandidate>(
  x: number,
  y: number,
  range: number,
  candidates: readonly T[],
  reach: (c: T) => number = () => 1,
  rank: (c: T) => number = (c) => c.remaining,
): T | null {
  const range2 = range * range;
  let best: T | null = null;
  for (const c of candidates) {
    if (!c.alive) continue;
    const dx = c.x - x;
    const dy = c.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > range2 || d2 > range2 * reach(c) ** 2) continue;
    if (best === null || rank(c) < rank(best)) best = c;
  }
  return best;
}

/** Ennemis vivants dans un cercle (dégâts de zone). */
export function candidatesInRadius<T extends TargetCandidate>(
  x: number,
  y: number,
  radius: number,
  candidates: readonly T[],
): T[] {
  const r2 = radius * radius;
  return candidates.filter((c) => {
    if (!c.alive) return false;
    const dx = c.x - x;
    const dy = c.y - y;
    return dx * dx + dy * dy <= r2;
  });
}
