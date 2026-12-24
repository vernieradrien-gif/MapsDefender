import { describe, expect, it } from 'vitest';
import { canShowInterstitial, dayOf } from '../ads/policy';
import { defaultProgress, exportProgress, importProgress, migrateProgress, PROGRESS_VERSION, recordGame, recordStars } from './progress';

describe('progression enregistrée', () => {
  it('sans rien d’enregistré, part de zéro en reprenant la vitesse choisie au jalon 1', () => {
    const p = migrateProgress(null, 2);
    expect(p).toEqual({ ...defaultProgress(), settings: { ...defaultProgress().settings, speedIndex: 2 } });
    expect(p.version).toBe(PROGRESS_VERSION);
  });

  it('répare les champs abîmés et garde les bons', () => {
    const p = migrateProgress({
      version: 1,
      gems: 42.7,
      upgrades: { degats: 2, credits: 'beaucoup', portee: -3 },
      records: { villagexpo: { bestWave: 14, bestScore: 9000, plays: 3, lastPlayed: '2026-10-24' }, cassé: 5 },
      settings: { speedIndex: 1, mapId: 'fixed-demo' },
      ads: { lastInterstitialAt: 1000, day: '2026-10-24', gamesToday: 2 },
    });
    expect(p.gems).toBe(42);
    expect(p.upgrades).toEqual({ degats: 2 });
    expect(Object.keys(p.records)).toEqual(['villagexpo']);
    expect(p.settings).toEqual({ difficulty: 'normal', speedIndex: 1, mapId: 'fixed-demo', sound: true, vibration: true, storySeen: false, tutorialDone: true });
    expect(p.ads.gamesToday).toBe(2);
  });

  it('enregistre les records par lieu et les parties du jour', () => {
    let p = recordGame(defaultProgress(), 'villagexpo', 12, 8000, '2026-10-25');
    p = recordGame(p, 'villagexpo', 9, 9500, '2026-10-25');
    expect(p.records.villagexpo).toEqual({ bestWave: 12, bestScore: 9500, plays: 2, lastPlayed: '2026-10-25', stars: {} });
    expect(p.ads).toMatchObject({ day: '2026-10-25', gamesToday: 2 });
    // Après « Continuer », la même partie finit à nouveau : records mis à jour, partie non recomptée.
    p = recordGame(p, 'villagexpo', 15, 12000, '2026-10-25', false);
    expect(p.records.villagexpo).toMatchObject({ bestWave: 15, plays: 2 });
    expect(p.ads.gamesToday).toBe(2);
    // Un autre jour, le compteur repart.
    expect(recordGame(p, 'fixed-demo', 3, 100, '2026-10-26').ads.gamesToday).toBe(1);
  });

  it('étoiles : seules les nouvelles comptent, par carte et par difficulté', () => {
    const p = recordGame(defaultProgress(), 'villagexpo', 21, 100, '2026-12-23');
    expect(recordStars(p, 'villagexpo', 'normal', 2)).toBe(2);
    expect(recordStars(p, 'villagexpo', 'normal', 1)).toBe(0);
    expect(recordStars(p, 'villagexpo', 'normal', 3)).toBe(1);
    expect(p.records.villagexpo!.stars).toEqual({ normal: 3 });
    expect(p.stats.stars).toBe(3);
  });

  it('une étape de carrière ne crée pas de record de lieu', () => {
    const p = recordGame(defaultProgress(), null, 6, 100, '2026-12-23');
    expect(p.records).toEqual({});
    expect(p.ads.gamesToday).toBe(1);
  });

  it('joueur de la version 1.0 : garde ses quatre dispositifs et retrouve ses étoiles', () => {
    const old = { version: 1, records: { villagexpo: { bestWave: 23, bestScore: 1, plays: 2, lastPlayed: '' } }, stats: { games: 2 } };
    const p = migrateProgress(old, 0);
    expect(p.towers.sort()).toEqual(['cryo', 'laser']);
    expect(p.records.villagexpo!.stars).toEqual({ normal: 2 });
    expect(p.stats.stars).toBe(2);
    expect(migrateProgress({ version: 1 }, 0).towers).toEqual([]);
  });

  it('carrières : relues, exportées, et ignorées si elles sont abîmées', () => {
    const tower = { type: 'laser', level: 2, invested: 200, x: 1, y: 2, buildingId: 7 };
    const career = {
      id: '45.7,4.8', name: 'Lyon', detail: '', center: { lat: 45.7, lon: 4.8 }, seed: 0, precise: false, radii: [200, 300, 450], lastPlayed: 5,
      progress: { stage: 1, failures: 2, money: 80, towers: [tower] },
    };
    const p = migrateProgress({ version: 1, careers: [career, { id: 3 }, { ...career, center: { lat: 'x' } }] }, 0);
    expect(p.careers).toEqual([career]);
    expect(importProgress(exportProgress(p), defaultProgress())!.careers).toEqual([career]);
  });

  it('exporte et réimporte la progression en code texte', () => {
    const p = { ...defaultProgress(), gems: 77, upgrades: { degats: 3 } };
    p.records.villagexpo = { bestWave: 20, bestScore: 30000, plays: 5, lastPlayed: '2026-10-25', stars: { normal: 1 } };
    const code = exportProgress(p);
    expect(code.startsWith('SD1.')).toBe(true);
    const here = { ...defaultProgress(), settings: { ...defaultProgress().settings, speedIndex: 2, mapId: 'fixed-demo' } };
    const imported = importProgress(code, here)!;
    expect(imported.gems).toBe(77);
    expect(imported.upgrades).toEqual({ degats: 3 });
    expect(imported.records.villagexpo!.bestWave).toBe(20);
    expect(imported.settings).toEqual(here.settings);
  });

  it('refuse un code abîmé', () => {
    const code = exportProgress({ ...defaultProgress(), gems: 5 });
    expect(importProgress(code.slice(0, -2), defaultProgress())).toBeNull();
    expect(importProgress(code.replace('SD1', 'XX9'), defaultProgress())).toBeNull();
    expect(importProgress('n’importe quoi', defaultProgress())).toBeNull();
  });
});

describe('rythme des interstitiels', () => {
  const now = new Date(2026, 9, 25, 15, 0, 0).getTime();
  const today = dayOf(now);

  it('jamais après la première partie du jour', () => {
    expect(canShowInterstitial({ lastInterstitialAt: 0, day: today, gamesToday: 1, gamesSinceAd: 5 }, now, 5, 180)).toBe(false);
    expect(canShowInterstitial({ lastInterstitialAt: 0, day: '2026-10-24', gamesToday: 5, gamesSinceAd: 5 }, now, 5, 180)).toBe(false);
  });

  it('une publicité toutes les 5 parties terminées', () => {
    let p = defaultProgress();
    const shown = () => canShowInterstitial(p.ads, now, 5, 180);
    for (let game = 1; game <= 4; game++) {
      p = recordGame(p, 'villagexpo', 3, 100, today);
      expect(shown()).toBe(false);
    }
    // « Continuer » après une défaite : la même partie ne compte pas deux fois.
    p = recordGame(p, 'villagexpo', 4, 200, today, false);
    expect(shown()).toBe(false);
    p = recordGame(p, 'villagexpo', 3, 100, today);
    expect(shown()).toBe(true);
  });

  it('au plus toutes les 3 minutes', () => {
    expect(canShowInterstitial({ lastInterstitialAt: now - 60_000, day: today, gamesToday: 3, gamesSinceAd: 5 }, now, 5, 180)).toBe(false);
    expect(canShowInterstitial({ lastInterstitialAt: now - 181_000, day: today, gamesToday: 3, gamesSinceAd: 5 }, now, 5, 180)).toBe(true);
  });

  it('date locale au format AAAA-MM-JJ', () => {
    expect(dayOf(now)).toBe('2026-10-25');
  });
});

describe('compteurs et succès', () => {
  it('retrouve les compteurs d’un joueur d’avant la version 1.0 d’après ses records', () => {
    const p = migrateProgress({
      version: 1,
      records: {
        a: { bestWave: 14, bestScore: 1, plays: 3, lastPlayed: '' },
        b: { bestWave: 6, bestScore: 1, plays: 2, lastPlayed: '' },
      },
    });
    expect(p.stats).toMatchObject({ games: 5, places: 2, bestWave: 13, kills: 0 });
    expect(p.settings.tutorialDone).toBe(true);
    expect(migrateProgress(null).settings.tutorialDone).toBe(false);
  });

  it('les succès suivent le code de progression', () => {
    const p = defaultProgress();
    p.stats.kills = 321;
    p.achievements = ['virus-50'];
    const imported = importProgress(exportProgress(p), defaultProgress())!;
    expect(imported.stats.kills).toBe(321);
    expect(imported.achievements).toEqual(['virus-50']);
  });

  it('répare des compteurs abîmés', () => {
    const p = migrateProgress({ version: 1, stats: { kills: 'x', towers: -4, games: 2.9 }, achievements: ['a', 'a', 3] });
    expect(p.stats).toMatchObject({ kills: 0, towers: 0, games: 2 });
    expect(p.achievements).toEqual(['a']);
  });
});
