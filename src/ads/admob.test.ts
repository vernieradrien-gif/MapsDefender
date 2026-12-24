import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
const record = (name: string, result?: unknown) => async () => {
  calls.push(name);
  return result;
};

vi.mock('@capacitor-community/admob', () => ({
  AdMob: {
    initialize: record('initialize'),
    requestConsentInfo: record('requestConsentInfo', { canRequestAds: true, isConsentFormAvailable: false }),
    showBanner: record('showBanner'),
    removeBanner: record('removeBanner'),
  },
  MaxAdContentRating: { ParentalGuidance: 'pg' },
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' },
  BannerAdPosition: { BOTTOM_CENTER: 'bottom' },
  BannerAdSize: { ADAPTIVE_BANNER: 'adaptive' },
}));

const { createAdMobService } = await import('./admob');

describe('bannière AdMob', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("retire la bannière laissée par la page précédente avant d'en afficher une", async () => {
    createAdMobService().showBanner();
    await vi.waitFor(() => expect(calls).toContain('showBanner'));
    expect(calls.indexOf('removeBanner')).toBeGreaterThan(calls.indexOf('initialize'));
    expect(calls.indexOf('removeBanner')).toBeLessThan(calls.indexOf('showBanner'));
  });

  it("n'affiche rien si le joueur a quitté l'accueil pendant le chargement", async () => {
    const ads = createAdMobService();
    ads.showBanner();
    ads.hideBanner();
    await vi.waitFor(() => expect(calls).toContain('requestConsentInfo'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toContain('removeBanner');
    expect(calls).not.toContain('showBanner');
  });
});
