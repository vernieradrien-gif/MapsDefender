import { adUnitIds } from './ids';
import type { AdService, RewardedResult } from './index';

// AdMob sur Android, chargé seulement sur l'appli native. Les identifiants
// viennent de ids.ts : ceux de TEST de Google, sauf construction de publication.

const ids = adUnitIds(import.meta.env);
/** Une vidéo préparée d'avance expire au bout d'une heure chez AdMob : on la recharge avant. */
const REWARDED_MAX_AGE_MS = 50 * 60 * 1000;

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

export function createAdMobService(): AdService {
  let ready: Promise<AdMobModule> | null = null;
  let consent: Promise<void> | null = null;
  /** Selon le consentement : sans lui, aucune publicité n'est demandée. */
  let canRequestAds = false;
  let rewardedReady: { at: number; done: Promise<unknown> } | null = null;
  let bannerWanted = false;
  let bannerShown = false;

  // Initialisation une seule fois (un échec sera retenté).
  const initialize = () =>
    (ready ??= (async () => {
      const mod = await import('@capacitor-community/admob');
      await mod.AdMob.initialize({
        initializeForTesting: ids.testing,
        maxAdContentRating: mod.MaxAdContentRating.ParentalGuidance,
      });
      // Après un rechargement de la page, la bannière native de l'ancienne page est
      // toujours là, et cacherait les boutons du jeu : on repart sans bannière.
      await mod.AdMob.removeBanner().catch(() => {});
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

  // Vidéo récompensée chargée d'avance, pour qu'elle s'ouvre dès l'appui.
  const prepareRewarded = (mod: AdMobModule): Promise<unknown> => {
    if (rewardedReady && Date.now() - rewardedReady.at < REWARDED_MAX_AGE_MS) return rewardedReady.done;
    const done = mod.AdMob.prepareRewardVideoAd({ adId: ids.rewarded, isTesting: ids.testing });
    const ready = { at: Date.now(), done };
    rewardedReady = ready;
    done.catch(() => {
      if (rewardedReady === ready) rewardedReady = null;
    });
    return done;
  };

  // Hauteur de la bannière, pour que l'accueil lui laisse la place.
  const setBannerHeight = (px: number) => document.documentElement.style.setProperty('--ad-height', `${px}px`);

  const removeBanner = async (mod: AdMobModule) => {
    await mod.AdMob.removeBanner();
    bannerShown = false;
    setBannerHeight(0);
  };

  return {
    native: true,
    prepare: async () => {
      try {
        const mod = await load();
        void prepareRewarded(mod).catch(() => {});
        void mod.AdMob.addListener(mod.BannerAdPluginEvents.SizeChanged, (size) => setBannerHeight(bannerWanted ? size.height : 0));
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
            await prepareRewarded(mod);
            rewardedReady = null;
            void AdMob.showRewardVideoAd().catch(() => {});
          },
        );
        void prepareRewarded(mod).catch(() => {});
        return result;
      } catch {
        return 'unavailable';
      }
    },
    showInterstitial: async () => {
      try {
        const { AdMob, InterstitialAdPluginEvents } = await load();
        await untilClosed(
          [],
          (done) => [
            AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => done('dismissed')),
            AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => done('unavailable')),
          ],
          async () => {
            await AdMob.prepareInterstitial({ adId: ids.interstitial, isTesting: ids.testing });
            void AdMob.showInterstitial().catch(() => {});
          },
        );
      } catch {
        // Pas de publicité : on continue sans.
      }
    },
    // La dernière demande (afficher ou retirer) l'emporte, même si le chargement est lent.
    showBanner: () => {
      bannerWanted = true;
      void load()
        .then(async (mod) => {
          if (!bannerWanted || bannerShown) return;
          await mod.AdMob.showBanner({
            adId: ids.banner,
            isTesting: ids.testing,
            position: mod.BannerAdPosition.BOTTOM_CENTER,
            adSize: mod.BannerAdSize.ADAPTIVE_BANNER,
          });
          bannerShown = true;
          if (!bannerWanted) await removeBanner(mod);
        })
        .catch(() => {});
    },
    hideBanner: () => {
      bannerWanted = false;
      if (!bannerShown || !ready) return;
      void ready.then(removeBanner).catch(() => {});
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
