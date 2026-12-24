import { describe, expect, it } from 'vitest';
import { opensAtTop } from './buildPanel';

describe('panneau de construction', () => {
  it('reste en bas tant que l’emplacement touché est visible', () => {
    expect(opensAtTop(300, 560, 200)).toBe(false);
  });
  it('passe en haut si l’emplacement serait caché', () => {
    expect(opensAtTop(650, 560, 200)).toBe(true);
  });
  it('grand panneau, petit écran : du côté qui cache le moins l’emplacement', () => {
    expect(opensAtTop(358, 360, 400)).toBe(false);
    expect(opensAtTop(500, 360, 400)).toBe(true);
  });
});
