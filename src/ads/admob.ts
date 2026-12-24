import { adUnitIds } from './ids';
import type { AdService, RewardedResult } from './index';

// AdMob sur Android, chargé seulement sur l'appli native. Les identifiants
// viennent de ids.ts : ceux de TEST de Google, sauf construction de publication.

const ids = adUnitIds(import.meta.env);
/** Une publicité préparée d'avance expire au bout d'une heure chez AdMob : on la recharge avant. */
const AD_MAX_AGE_MS = 50 * 60 * 1000;
/** Attente maximale d'un interstitiel, écran de fin déjà fermé. */
const INTERSTITIAL_WAIT_MS = 5000;

type AdMobModule = typeof import('@capacitor-community/admob');
type Listener = Promise<{ remove(): Promise<void> }>;

/**
 * Affiche une publicité plein écran et attend sa fermeture. `listen` reçoit la
 * fonction de fin (fermeture ou échec) ; tous les écouteurs sont retirés ensuite.
 */
async function untilClosed(
  extra: Listener[],
  listen: (done: (result: RewardedResult) => void) => Listener[],
  show: () => Promise<void>,
): Promise<RewardedResult> {
  let finish: (result: RewardedResult) => void = () => {};
  const closed = new Promise<RewardedResult>((resolve) => (finish = resolve));
  const handles = await Promise.all([...extra, ...listen((result) => finish(result))]);
  try {
    await show();
    return await closed;
  } catch {
    return 'unavailable';
  } finally {
    await Promise.all(handles.map((h) => h.remove()));
  }
}

/** Rejette si la promesse n'est pas tenue à temps. */
function within<T>(ms: number, promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('délai dépassé')), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** Publicité chargée d'avance : un seul chargement à la fois, refait après un échec, un affichage ou l'expiration. */
function preloaded(request: (mod: AdMobModule) => Promise<unknown>) {
  let ready: { at: number; done: Promise<unknown> } | null = null;
  return {
    load: (mod: AdMobModule): Promise<unknown> => {
      if (ready && Date.now() - ready.at < AD_MAX_AGE_MS) return ready.done;
      const current = { at: Date.now(), done: request(mod) };
      ready = current;
      current.done.catch(() => {
        if (ready === current) ready = null;
      });
      return current.done;
    },
    used: () => {
      ready = null;
    },
  };
}

export function createAdMobService(): AdService {
  let ready: Promise<AdMobModule> | null = null;
  let consent: Promise<void> | null = null;
  /** Selon le consentement : sans lui, aucune publicité n'est demandée. */
  let canRequestAds = false;

  // Initialisation une seule fois (un échec sera retenté).
  const initialize = () =>
    (ready ??= (async () => {
      const mod = await import('@capacitor-community/admob');
      await mod.AdMob.initialize({
        initializeForTesting: ids.testing,
        maxAdContentRating: mod.MaxAdContentRating.ParentalGuidance,
      });
      return mod;
    })().catch((error: unknown) => {
      ready = null;
      throw error;
    }));

  // Consentement (UMP), demandé une seule fois à la fois : le formulaire ne
  // s'affiche que s'il est requis (EEE). S'il n'a pas pu s'afficher (réseau
  // lent), on le redemandera avant la publicité suivante.
  const ensureConsent = (mod: AdMobModule) =>
    (consent ??= (async () => {
      try {
        let info = await mod.AdMob.requestConsentInfo();
        if (info.isConsentFormAvailable && info.status === mod.AdmobConsentStatus.REQUIRED) {
          info = await mod.AdMob.showConsentForm();
        }
        canRequestAds = info.canRequestAds;
        if (!canRequestAds) consent = null;
      } catch (error) {
        console.warn('Consentement publicitaire non obtenu', error);
        consent = null;
      }
    })());

  const load = async () => {
    const mod = await initialize();
    await ensureConsent(mod);
    if (!canRequestAds) throw new Error('Publicités non autorisées par le consentement');
    return mod;
  };

  // Publicités chargées d'avance, pour qu'elles s'ouvrent dès l'appui.
  const rewardedAd = preloaded((mod) => mod.AdMob.prepareRewardVideoAd({ adId: ids.rewarded, isTesting: ids.testing }));
  const interstitialAd = preloaded((mod) => mod.AdMob.prepareInterstitial({ adId: ids.interstitial, isTesting: ids.testing }));

  return {
    native: true,
    prepare: async () => {
      try {
        const mod = await load();
        void rewardedAd.load(mod).catch(() => {});
      } catch (error) {
        console.warn('AdMob indisponible', error);
      }
    },
    // On attend la fermeture de la publicité (« Dismissed ») : sur Android, l'appel
    // d'affichage se termine dès la récompense, pub encore à l'écran, et jamais si
    // le joueur la ferme avant la fin. Le jeu reste figé jusqu'à la fermeture.
    showRewarded: async (): Promise<RewardedResult> => {
      try {
        const mod = await load();
        const { AdMob, RewardAdPluginEvents } = mod;
        let rewarded = false;
        const result = await untilClosed(
          [
            AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
              rewarded = true;
            }),
          ],
          (done) => [
            AdMob.addListener(RewardAdPluginEvents.Dismissed, () => done(rewarded ? 'rewarded' : 'dismissed')),
            AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => done('unavailable')),
          ],
          async () => {
            await rewardedAd.load(mod);
            rewardedAd.used();
            void AdMob.showRewardVideoAd().catch(() => {});
          },
        );
        void rewardedAd.load(mod).catch(() => {});
        return result;
      } catch {
        return 'unavailable';
      }
    },
    prepareInterstitial: () => {
      void load().then(interstitialAd.load).catch(() => {});
    },
    showInterstitial: async () => {
      try {
        const mod = await load();
        const { AdMob, InterstitialAdPluginEvents } = mod;
        // Réseau lent : le joueur passe à la suite ; la publicité servira la prochaine fois.
        await within(INTERSTITIAL_WAIT_MS, interstitialAd.load(mod));
        interstitialAd.used();
        const result = await untilClosed(
          [],
          (done) => [
            AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => done('dismissed')),
            AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => done('unavailable')),
          ],
          async () => {
            void AdMob.showInterstitial().catch(() => {});
          },
        );
        return result !== 'unavailable';
      } catch {
        return false;
      }
    },
    showPrivacyOptions: async () => {
      try {
        const { AdMob } = await initialize();
        await AdMob.showPrivacyOptionsForm();
        canRequestAds = (await AdMob.requestConsentInfo()).canRequestAds;
        return true;
      } catch {
        return false;
      }
    },
  };
}
