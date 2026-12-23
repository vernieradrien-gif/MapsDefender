import { describe, expect, it } from 'vitest';
import { coachStep } from './coach';

describe('tutoriel', () => {
  it('suit ce que fait le joueur, sans ordre imposé', () => {
    expect(coachStep({ towers: 0, menuOpen: false, wavesLaunched: 0 })).toBe('pickRoof');
    expect(coachStep({ towers: 0, menuOpen: true, wavesLaunched: 0 })).toBe('pickTower');
    expect(coachStep({ towers: 1, menuOpen: false, wavesLaunched: 0 })).toBe('launchWave');
    expect(coachStep({ towers: 0, menuOpen: false, wavesLaunched: 1 })).toBeNull();
  });
});
