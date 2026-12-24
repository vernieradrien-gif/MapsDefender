// Règles d'affichage des publicités (§ 6), pures et testables.
// - Jamais de publicité pendant une vague : les pubs récompensées ne sont
//   proposées qu'entre deux vagues (boost) ou sur l'écran de fin de partie ;
// - interstitiel seulement en quittant l'écran de fin, toutes les 5 parties
//   terminées, au plus toutes les 3 minutes, jamais à la première partie du jour ;
// - aucune bannière.

export interface AdPacing {
  /** Dernier interstitiel affiché (ms depuis 1970). */
  lastInterstitialAt: number;
  /** Jour (AAAA-MM-JJ) auquel se rapporte `gamesToday`. */
  day: string;
  /** Parties terminées ce jour-là, celle qui vient de finir comprise. */
  gamesToday: number;
  /** Parties terminées depuis le dernier interstitiel. */
  gamesSinceAd: number;
}

/** Date locale au format AAAA-MM-JJ. */
export function dayOf(time: number): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Gemmes offertes contre une pub sur l'accueil : combien de fois encore aujourd'hui. */
export function dailyGemsLeft(ads: { dailyDay: string; dailyCount: number }, now: number, max: number): number {
  return ads.dailyDay === dayOf(now) ? Math.max(0, max - ads.dailyCount) : max;
}

export function canShowInterstitial(pacing: AdPacing, now: number, everyGames: number, minSeconds: number): boolean {
  if (pacing.gamesSinceAd < everyGames) return false;
  if (pacing.day !== dayOf(now) || pacing.gamesToday <= 1) return false;
  return now - pacing.lastInterstitialAt >= minSeconds * 1000;
}
