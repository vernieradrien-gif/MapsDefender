import { describe, expect, it } from 'vitest';
import { loadConfig } from '../config';
import { buildCareerFrom } from './career';
import { playZone, screenAspect } from './osmMap';
import { placeKey } from './places';

const config = loadConfig();
const size = (b: { minX: number; minY: number; maxX: number; maxY: number }) => ({ w: b.maxX - b.minX, h: b.maxY - b.minY });

describe('cartes à la forme de l’écran', () => {
  it('un téléphone garde la carte verticale, un écran large l’élargit, dans une limite', () => {
    expect(screenAspect(412, 700, config)).toBeUndefined();
    expect(screenAspect(1600, 800, config)).toBe(2);
    expect(screenAspect(5000, 800, config)).toBe(config.osm.maxAspect);
    expect(screenAspect(100, 0, config)).toBe(config.osm.maxAspect);
  });

  it('même surface quelle que soit la forme', () => {
    const tall = size(playZone(config, 400));
    const wide = size(playZone(config, 400, 2));
    expect(wide.w / wide.h).toBeCloseTo(2);
    expect(wide.w * wide.h).toBeCloseTo(tall.w * tall.h);
  });

  it('une carte large ne remplace pas la carte verticale du même lieu', () => {
    const center = { lat: 48.64, lon: 2.3 };
    expect(placeKey(center, 400, 1.8)).not.toBe(placeKey(center, 400));
    expect(placeKey(center, 400, undefined)).toBe(placeKey(center, 400));
  });

  it('carrière sur écran large : chaque étape s’agrandit autant sur les côtés qu’en hauteur, autour des mêmes bâtiments', () => {
    const result = buildCareerFrom({ kind: 'imaginary', id: 'x', name: 'x', seed: 2, aspect: 1.8 }, config);
    if (!result.ok) throw new Error(result.error);
    const { stages } = result.career;
    for (let i = 1; i < stages.length; i++) {
      const [a, b] = [size(stages[i - 1]!.map.bounds), size(stages[i]!.map.bounds)];
      expect(b.w / a.w).toBeCloseTo(b.h / a.h, 1);
      expect(b.w).toBeGreaterThan(b.h);
      const ids = new Set(stages[i]!.map.buildings.map((x) => x.id));
      expect(ids.has(stages[i - 1]!.map.baseBuildingId!)).toBe(true);
    }
  }, 30_000);
});
