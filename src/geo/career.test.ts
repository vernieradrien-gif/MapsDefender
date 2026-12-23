import { describe, expect, it } from 'vitest';
import { testConfig } from '../game/__tests__/helpers';
import { validateMap } from '../game/mapValidation';
import { buildCareerFrom, careerIdOf, careerMapId, parseCareerMapId } from './career';

// Quartier imaginaire : même chemin de construction que les lieux réels, sans réseau.
const config = testConfig();
const result = buildCareerFrom({ kind: 'imaginary', id: 'imaginaire-2', name: 'Essai', seed: 2 }, config);

describe('cartes de carrière', () => {
  it('des étapes jouables, de plus en plus grandes', () => {
    if (!result.ok) throw new Error(result.error);
    const { stages } = result.career;
    expect(stages.map((s) => s.radius)).toEqual(config.career.stages.map((s) => s.radius));
    stages.forEach(({ map }, i) => {
      expect(validateMap(map, config.mapRules)).toEqual([]);
      expect(map.id).toBe(careerMapId('imaginaire-2', i));
      if (i > 0) expect(map.buildings.length).toBeGreaterThan(stages[i - 1]!.map.buildings.length);
    });
  });

  it('la base et les toits gardent leur place d’une étape à l’autre', () => {
    if (!result.ok) throw new Error(result.error);
    const maps = result.career.stages.map((s) => s.map);
    expect(new Set(maps.map((m) => m.baseBuildingId)).size).toBe(1);
    for (let i = 1; i < maps.length; i++) {
      const roofs = new Map(maps[i]!.slots.map((s) => [s.buildingId, s]));
      for (const slot of maps[i - 1]!.slots) {
        if (slot.buildingId === null) continue;
        expect(roofs.get(slot.buildingId)).toMatchObject({ x: slot.x, y: slot.y });
      }
    }
  });

  it('données illisibles : une erreur, pas une exception', () => {
    const place = { id: 'x', name: 'x', center: { lat: 0, lon: 0 }, radius: 1000, seedKey: 'x', precise: false };
    expect(buildCareerFrom({ kind: 'place', id: 'x', place, responseText: '<html>' }, config).ok).toBe(false);
    expect(buildCareerFrom({ kind: 'place', id: 'x', place, responseText: '{"elements":[]}' }, config).ok).toBe(false);
  });

  it('identifiants de carte : aller et retour, y compris avec des coordonnées', () => {
    const id = careerIdOf({ lat: 45.7578, lon: 4.832 }, 0);
    expect(parseCareerMapId(careerMapId(id, 3))).toEqual({ careerId: id, stage: 3 });
    expect(parseCareerMapId('villagexpo')).toBeNull();
  });
});
