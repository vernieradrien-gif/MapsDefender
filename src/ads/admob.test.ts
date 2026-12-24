import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
const listeners = new Map<string, () => void>();
let load: () => Promise<unknown> = async () => {};

vi.mock('@capacitor-community/admob', () => ({
  AdMob: {
    initialize: async () => {},
    requestConsentInfo: async () => ({ canRequestAds: true, isConsentFormAvailable: false }),
    addListener: async (event: string, listener: () => void) => {
      listeners.set(event, listener);
      return { remove: async () => void listeners.delete(event) };
    },
    prepareInterstitial: () => {
      calls.push('prepareInterstitial');
      return load();
    },
    showInterstitial: async () => {
      calls.push('showInterstitial');
      listeners.get('dismissed')?.();
    },
  },
  MaxAdContentRating: { ParentalGuidance: 'pg' },
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' },
  InterstitialAdPluginEvents: { Dismissed: 'dismissed', FailedToShow: 'failed' },
}));

const { createAdMobService } = await import('./admob');

describe('interstitiel AdMob', () => {
  beforeEach(() => {
    calls.length = 0;
    vi.useRealTimers();
  });

  it('vrai quand la publicité a été affichée puis fermée', async () => {
    load = async () => {};
    expect(await createAdMobService().showInterstitial()).toBe(true);
    expect(calls).toEqual(['prepareInterstitial', 'showInterstitial']);
    expect(listeners.size).toBe(0);
  });

  it("faux, sans rien afficher, si aucune publicité n'est disponible", async () => {
    load = async () => Promise.reject(new Error('aucune annonce'));
    expect(await createAdMobService().showInterstitial()).toBe(false);
    expect(calls).toEqual(['prepareInterstitial']);
  });

  it('chargé d’avance : un seul chargement', async () => {
    load = async () => {};
    const ads = createAdMobService();
    ads.prepareInterstitial();
    expect(await ads.showInterstitial()).toBe(true);
    expect(calls).toEqual(['prepareInterstitial', 'showInterstitial']);
  });

  it('ne bloque pas le joueur si la publicité tarde', async () => {
    vi.useFakeTimers();
    load = () => new Promise(() => {});
    const shown = createAdMobService().showInterstitial();
    await vi.advanceTimersByTimeAsync(6000);
    expect(await shown).toBe(false);
    expect(calls).toEqual(['prepareInterstitial']);
  });
});
