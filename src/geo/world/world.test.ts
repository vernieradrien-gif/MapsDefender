import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DetailLoader, detailQuery, levelFor, parseDetail, widen, type DetailBox } from './detail';
import { decodeWorld, latToY, lonToX, metersPerWorld, nearestPlace, xToLon, yToLat, type WorldData } from './world';

const world = decodeWorld(JSON.parse(readFileSync('src/geo/world/world.json', 'utf8')) as WorldData);

describe('carte du monde', () => {
  it('projection : aller et retour', () => {
    for (const [lat, lon] of [[48.85, 2.35], [-33.9, 151.2], [0, 0], [64.1, -21.9]] as const) {
      expect(yToLat(latToY(lat))).toBeCloseTo(lat, 6);
      expect(xToLon(lonToX(lon))).toBeCloseTo(lon, 6);
    }
    // Un degré de latitude fait 111 km partout.
    const meters = (latToY(48) - latToY(49)) * metersPerWorld(48.5);
    expect(meters / 1000).toBeGreaterThan(110);
    expect(meters / 1000).toBeLessThan(113);
  });

  it('les terres ne traversent pas la carte au 180e méridien', () => {
    for (const ring of world.land.flat()) {
      for (let i = 2; i < ring.points.length; i += 2) expect(Math.abs(ring.points[i]! - ring.points[i - 2]!)).toBeLessThan(0.3);
    }
  });

  it('villes connues, au bon endroit, la plus proche du doigt gagne', () => {
    expect(world.cities.length).toBeGreaterThan(3000);
    const near = (lat: number, lon: number) => nearestPlace(world.cities, lonToX(lon), latToY(lat), 0.002)?.name;
    expect(near(48.86, 2.34)).toBe('Paris');
    expect(near(45.76, 4.84)).toBe('Lyon');
    expect(near(35, -40)).toBeUndefined();
  });
});

const around = (km: number): DetailBox => {
  const d = km / 2 / 111.2;
  return { south: 48.6 - d, north: 48.6 + d, west: 2.3 - d / 2, east: 2.3 + d / 2 };
};
const RESPONSE = JSON.stringify({
  elements: [
    { type: 'node', lat: 48.6, lon: 2.3, tags: { place: 'town', name: 'Bourg' } },
    { type: 'way', tags: { highway: 'residential', name: 'Rue A' }, geometry: [{ lat: 48.6, lon: 2.3 }, null, { lat: 48.601, lon: 2.301 }] },
    { type: 'way', tags: { highway: 'primary' }, geometry: [{ lat: 48.6, lon: 2.3 }] },
  ],
});

describe('détails de la carte du monde', () => {
  it('niveau selon la hauteur de la vue ; rien de loin', () => {
    expect(levelFor(around(2.6))).toBe('street');
    expect(levelFor(around(14))).toBe('town');
    expect(levelFor(around(90))).toBe('region');
    expect(levelFor(around(900))).toBeNull();
    expect(detailQuery('region', around(90))).not.toContain('residential');
    expect(detailQuery('street', around(2))).toContain('residential');
  });

  it('réponse Overpass lue, tracés trop courts ignorés', () => {
    const detail = parseDetail(RESPONSE, 'street', around(2));
    expect(detail.places.map((p) => p.name)).toEqual(['Bourg']);
    expect(detail.roads).toHaveLength(1);
    expect(detail.roads[0]).toMatchObject({ kind: 'street', name: 'Rue A' });
  });

  it('une requête quand la vue s’arrête, aucune pour une zone déjà reçue, nouvel essai après une erreur', async () => {
    vi.useFakeTimers();
    let now = 0;
    const fetchText = vi.fn(() => Promise.resolve(RESPONSE));
    const loader = new DetailLoader(fetchText, () => {}, () => now);
    const wait = async (ms: number) => {
      now += ms;
      await vi.advanceTimersByTimeAsync(ms);
    };
    loader.look(around(2.4));
    loader.look(around(2.5));
    loader.look(around(2.6));
    await wait(5000);
    expect(fetchText).toHaveBeenCalledTimes(1);
    expect(loader.details).toHaveLength(1);
    // Petit déplacement dans la marge : rien à recharger.
    loader.look(around(2.7));
    await wait(5000);
    expect(fetchText).toHaveBeenCalledTimes(1);
    // De loin : pas de requête.
    loader.look(around(2000));
    await wait(5000);
    expect(fetchText).toHaveBeenCalledTimes(1);

    fetchText.mockRejectedValueOnce(new Error('panne'));
    loader.look(around(15));
    await wait(5000);
    expect(loader.status).toBe('error');
    loader.look(around(15), true);
    await wait(5000);
    expect(loader.status).toBe('idle');
    expect(fetchText).toHaveBeenCalledTimes(3);
    loader.look(around(80));
    loader.close();
    await wait(5000);
    expect(fetchText).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('la zone demandée déborde de la vue', () => {
    const view = around(2);
    const wide = widen(view);
    expect(wide.south).toBeLessThan(view.south);
    expect(wide.east).toBeGreaterThan(view.east);
  });
});
