import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Contrastes demandés par Android et WCAG 2 (AA) : 4,5:1 pour le texte courant,
// 3:1 pour les grands titres et les repères visuels.

const css = readFileSync('src/ui/style.css', 'utf8');
const variable = (name: string) => {
  const value = new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(css)?.[1];
  if (!value) throw new Error(`couleur --${name} introuvable`);
  return value;
};

function luminance(hex: string): number {
  const channel = (shift: number) => {
    const c = ((parseInt(hex.slice(1), 16) >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe('contrastes de l’interface', () => {
  const white = '#ffffff';
  const card = variable('card');
  const panel = variable('panel');
  const text: [string, string, string][] = [
    ['bouton principal, début du dégradé', white, variable('coral')],
    ['bouton principal, fin du dégradé', white, variable('pink')],
    ['texte secondaire sur une carte', variable('muted'), card],
    ['texte principal sur une carte', variable('ink'), card],
    ['alerte PV', white, variable('danger')],
    ['prix trop cher', variable('danger-text'), '#2c3350'],
    ['prix offert', white, variable('ok')],
    ['prix', '#6b4a00', variable('gold')],
    ['bouton doré, début', '#5a3c00', '#ffd25e'],
    ['bouton doré, fin', '#5a3c00', '#ffb02e'],
    ['confirmation', '#ffb3bd', '#4a1c2e'],
    ['succès obtenu', '#ffd98a', '#3b3120'],
    ['score', '#ffd98a', panel],
    ['texte secondaire sur un panneau', variable('muted'), panel],
    ['titre, début du dégradé', variable('accent'), panel],
    ['titre, fin du dégradé', variable('accent-2'), panel],
    ['alerte', variable('danger-text'), card],
    ['validé', variable('ok-text'), card],
    ['message bref', white, variable('chip')],
    ['information', '#9bd0ff', '#17335a'],
    ['remboursement', '#7df0b0', '#15433a'],
  ];
  it.each(text)('texte lisible : %s', (_name, front, back) => {
    expect(contrast(front, back)).toBeGreaterThanOrEqual(4.5);
  });

  it('repères visuels : carte choisie, barres d’avancement, interrupteur', () => {
    expect(contrast(variable('teal'), panel)).toBeGreaterThanOrEqual(3);
    expect(contrast(variable('teal'), card)).toBeGreaterThanOrEqual(3);
    expect(contrast('#7383b0', panel)).toBeGreaterThanOrEqual(3);
  });

  it('aucun texte sous 12 px', () => {
    const sizes = [...css.matchAll(/font-size: ([\d.]+)px/g)].map((m) => Number(m[1]));
    expect(sizes.length).toBeGreaterThan(20);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });
});
