import { describe, expect, it } from 'vitest';
import balance from '../config/balance.json';
import { SHOTS, SOUNDS } from './feedback';

describe('bruitages', () => {
  it('chaque dispositif qui tire a un son', () => {
    // Champs et soutiens agissent en continu : pas de bruit.
    const silent = new Set(['field', 'support']);
    const mute = balance.towers.filter((t) => !silent.has(t.attack ?? '') && !SHOTS[t.id]).map((t) => t.id);
    expect(mute).toEqual([]);
  });

  it('sons courts et de volume modÃ©rÃ©', () => {
    for (const { notes } of Object.values(SOUNDS)) {
      for (const n of notes) {
        expect(n.gain).toBeLessThanOrEqual(0.25);
        expect((n.at ?? 0) + n.duration).toBeLessThan(1);
      }
      // Audible sur un haut-parleur de téléphone, qui rend mal les graves.
      expect(Math.max(...notes.flatMap((n) => [n.from, n.to ?? 0]))).toBeGreaterThan(380);
    }
  });
});
