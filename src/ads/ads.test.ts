import { describe, expect, it } from 'vitest';
import { ADMOB_TEST_IDS, adUnitIds, releaseIdProblems } from './ids';
import { dailyGemsLeft, dayOf } from './policy';

describe('identifiants publicitaires', () => {
  const real = {
    VITE_ADMOB_BANNER: 'ca-app-pub-1234567890123456/1111111111',
    VITE_ADMOB_INTERSTITIAL: 'ca-app-pub-1234567890123456/2222222222',
    VITE_ADMOB_REWARDED: 'ca-app-pub-1234567890123456/3333333333',
  };

  it('identifiants de test par défaut, ou si un seul manque ou est mal écrit', () => {
    expect(adUnitIds({})).toBe(ADMOB_TEST_IDS);
    expect(adUnitIds({ ...real, VITE_ADMOB_REWARDED: undefined })).toBe(ADMOB_TEST_IDS);
    expect(adUnitIds({ ...real, VITE_ADMOB_BANNER: 'ca-app-pub-1234567890123456~1111111111' })).toBe(ADMOB_TEST_IDS);
    expect(adUnitIds({ ...real, VITE_ADMOB_BANNER: ADMOB_TEST_IDS.banner }).testing).toBe(true);
  });

  it('vrais identifiants quand les trois sont fournis à la construction', () => {
    expect(adUnitIds(real)).toEqual({
      banner: real.VITE_ADMOB_BANNER,
      interstitial: real.VITE_ADMOB_INTERSTITIAL,
      rewarded: real.VITE_ADMOB_REWARDED,
      testing: false,
    });
  });

  it('version publiée : refusée avec des identifiants absents, de test ou de comptes mélangés', () => {
    const app = 'ca-app-pub-1234567890123456~9999999999';
    expect(releaseIdProblems({ ...real, ADMOB_APP_ID: app })).toEqual([]);
    expect(releaseIdProblems({})).toHaveLength(2);
    expect(releaseIdProblems({ ...real, ADMOB_APP_ID: 'ca-app-pub-3940256099942544~3347511713' })).toHaveLength(1);
    expect(releaseIdProblems({ ...real, ADMOB_APP_ID: 'ca-app-pub-9999999999999999~9999999999' })).toHaveLength(1);
    expect(releaseIdProblems({ ...real, VITE_ADMOB_REWARDED: real.VITE_ADMOB_BANNER, ADMOB_APP_ID: app })).toHaveLength(1);
  });
});

describe('gemmes offertes du jour', () => {
  const now = new Date(2026, 11, 23, 12).getTime();
  it('compte les fois restantes et repart le lendemain', () => {
    expect(dailyGemsLeft({ dailyDay: '', dailyCount: 0 }, now, 3)).toBe(3);
    expect(dailyGemsLeft({ dailyDay: dayOf(now), dailyCount: 2 }, now, 3)).toBe(1);
    expect(dailyGemsLeft({ dailyDay: dayOf(now), dailyCount: 5 }, now, 3)).toBe(0);
    expect(dailyGemsLeft({ dailyDay: '2026-12-22', dailyCount: 3 }, now, 3)).toBe(3);
  });
});
