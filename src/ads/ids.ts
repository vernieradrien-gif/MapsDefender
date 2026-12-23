// Identifiants des blocs d'annonces AdMob. Le dépôt ne contient que les
// identifiants de TEST de Google. Les vrais ne sont donnés qu'au moment de
// construire la version publiée, par des variables d'environnement
// (VITE_ADMOB_*, voir docs/publication.md) : tous les trois, ou aucun.

export interface AdUnitIds {
  banner: string;
  interstitial: string;
  rewarded: string;
  /** Identifiants de test : AdMob n'affiche que des annonces « Test Ad ». */
  testing: boolean;
}

export const ADMOB_TEST_IDS: AdUnitIds = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  testing: true,
};

const AD_UNIT = /^ca-app-pub-\d{16}\/\d{10}$/;
const TEST_PUBLISHER = 'ca-app-pub-3940256099942544/';

/** Blocs à utiliser ; un jeu incomplet ou mal écrit donne les identifiants de test. */
export function adUnitIds(env: Record<string, unknown>): AdUnitIds {
  const [banner, interstitial, rewarded] = [env.VITE_ADMOB_BANNER, env.VITE_ADMOB_INTERSTITIAL, env.VITE_ADMOB_REWARDED];
  const real = (id: unknown): id is string => typeof id === 'string' && AD_UNIT.test(id) && !id.startsWith(TEST_PUBLISHER);
  if (!real(banner) || !real(interstitial) || !real(rewarded)) return ADMOB_TEST_IDS;
  return { banner, interstitial, rewarded, testing: false };
}

/** Ce qui empêche de construire la version publiée (liste vide : tout est bon). */
export function releaseIdProblems(env: Record<string, unknown>): string[] {
  const problems: string[] = [];
  const ids = adUnitIds(env);
  if (ids.testing) problems.push('blocs AdMob absents, mal écrits ou de test : VITE_ADMOB_BANNER, VITE_ADMOB_INTERSTITIAL, VITE_ADMOB_REWARDED');
  const app = env.ADMOB_APP_ID;
  if (typeof app !== 'string' || !/^ca-app-pub-\d{16}~\d{10}$/.test(app) || app.startsWith(TEST_PUBLISHER.slice(0, -1))) {
    problems.push("identifiant d'application AdMob absent, mal écrit ou de test : ADMOB_APP_ID");
  } else if (!ids.testing) {
    const account = app.split('~')[0]!;
    if (![ids.banner, ids.interstitial, ids.rewarded].every((id) => id.startsWith(`${account}/`))) {
      problems.push("les blocs d'annonces et l'application ne viennent pas du même compte AdMob");
    }
    if (new Set([ids.banner, ids.interstitial, ids.rewarded]).size < 3) problems.push("le même bloc d'annonces est utilisé pour deux formats");
  }
  return problems;
}
