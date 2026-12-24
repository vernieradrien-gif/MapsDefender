// Thème visuel « ville miniature » : couleurs douces, lumière venant du
// nord-ouest, ombres vers le sud-est. Les tailles des robots et des dispositifs
// sont en pixels CSS à l'échelle de référence, multipliées par un facteur
// d'adaptation à l'écran ; les rues et bâtiments sont en mètres.

import type { BuildingKind } from '../game/types';

export interface BuildingColors {
  walls: string[];
  gableRoofs: string[];
  flatRoofs: string[];
}

export const theme = {
  font: "'Fredoka Variable', 'Fredoka', system-ui, sans-serif",

  /** Zoom maximal (× la carte entière) et marge visible au-delà de la carte quand on est zoomé (m). */
  camera: {
    maxZoom: 4,
    overscroll: 50,
    /** Surface (m²) de la carte de référence (500 × 900) : au-delà, le zoom maximal augmente. */
    referenceArea: 450_000,
    /** Durée du dézoom quand une carrière passe à une carte plus grande (s). */
    growSeconds: 1.8,
  },

  /** Hauteur projetée : 1 m de hauteur = heightFactor m vers le haut de l'écran. */
  heightFactor: 0.5,
  /** Ombre portée par mètre de hauteur (m au sol). */
  shadow: { dx: 0.45, dy: 0.32, color: '#060b1e', alpha: 0.4 },
  /** Direction (au sol) d'où vient la lumière, pour l'ombrage des murs et des toits. */
  light: { x: -0.7, y: -0.55 },

  /** Carte du monde (choix du lieu) : écran de surveillance, sombre et lumineux. */
  world: {
    sea: '#0a1628',
    land: '#17324b',
    grid: 'rgba(110, 205, 255, 0.07)',
    coast: '#46cfe6',
    coastGlow: 'rgba(70, 207, 230, 0.16)',
    border: 'rgba(150, 195, 225, 0.35)',
    country: '#93b8d1',
    city: '#ffd27a',
    cityGlow: 'rgba(255, 190, 90, 0.22)',
    label: '#eef8ff',
    labelOutline: '#0a1628',
    streetName: '#d5e9f6',
    roads: { street: '#4d7294', road: '#7ba6c4', main: '#ffc56b', water: '#2a7fb8', coast: '#46cfe6' },
    pin: '#5dffd0',
    zone: 'rgba(93, 255, 208, 0.16)',
  },

  /** Quartier au crépuscule, sous l'emprise d'Argos : tons bleus, fenêtres et réverbères allumés. */
  ground: '#33506b',
  groundSpeckle: 'rgba(120, 180, 200, 0.10)',
  park: '#2f6a68',
  parkEdge: '#3f8a80',
  parkPath: '#7f93a8',
  wood: '#285a5c',
  woodEdge: '#357470',
  water: '#1d5f9a',
  waterDeep: '#174c84',
  waterRim: '#4fc3e8',
  plaza: '#51658a',
  plazaLine: '#6d83ab',

  sidewalk: '#566889',
  curb: '#6fb7d6',
  road: '#232c48',
  roadLine: 'rgba(122, 214, 255, 0.55)',
  /** Réverbères le long des rues : couleur, espacement et rayon de la lueur (m). */
  lamp: { glow: '#ffcf87', core: '#fff1d0', spacing: 34, radius: 9 },

  /** Couleurs par usage de bâtiment (variantes choisies par `palette`). */
  buildings: {
    house: {
      walls: ['#c3b5d0', '#c9adb8', '#a9bccb', '#a7b4d6', '#b9abd3', '#ccbcb4'],
      gableRoofs: ['#a5607c', '#5e6ca6', '#3f8691', '#8f5f8e', '#6a7396', '#b07a68'],
      flatRoofs: ['#8f9bbd', '#8596b8', '#998fb8', '#849eb0', '#9f9ab8', '#8b8fbe'],
    },
    apartments: {
      walls: ['#a4b1d0', '#b1abc9', '#9db5c8', '#aca6cd', '#a9afc4', '#9db8c0'],
      gableRoofs: ['#5e6ca6'],
      flatRoofs: ['#7886ae', '#847fa9', '#6f8fa8', '#7f7bab', '#7c84a2', '#6f909c'],
    },
    public: {
      walls: ['#d3cbd8', '#c8c8da', '#d2c3cc'],
      gableRoofs: ['#99597a', '#5f74a8'],
      flatRoofs: ['#a99cb8', '#92a3b4', '#a497ae'],
    },
    commercial: {
      walls: ['#8d9bc0', '#9b95b8', '#88a3b4'],
      gableRoofs: ['#5d6b94'],
      flatRoofs: ['#6675a0', '#746f9b', '#5f8299'],
    },
    annex: {
      walls: ['#8b8aa6', '#8290a8', '#9088a4'],
      gableRoofs: ['#6b6286', '#5b6b88'],
      flatRoofs: ['#6c7290', '#667a92', '#706c8c'],
    },
  } as Record<BuildingKind, BuildingColors>,
  /** Fenêtres : allumées ou éteintes (tirage propre à chaque bâtiment). */
  window: { lit: '#ffdb8c', off: 'rgba(24, 34, 66, 0.55)', litShare: 0.55 },

  /** Bâtiments publics reconnaissables : clocher, drapeau de la mairie, toit des écoles. */
  landmarks: {
    steeple: '#d3cbd8',
    spire: '#5b6ba0',
    pole: '#b7c1d8',
    flag: ['#3f7fe0', '#ffffff', '#ff5c66'],
    schoolFlatRoof: '#d9a94e',
    schoolGableRoof: '#cd7a4c',
  },

  /** Bâtiment à protéger : blanc, toit turquoise lumineux, bouclier. */
  base: {
    walls: '#f4fbff',
    roof: '#12b5a9',
    roofEdge: '#7dfff0',
    emblem: '#ffffff',
    halo: '#2ff0dc',
  },

  trees: ['#3f9a86', '#358677', '#53a88a', '#2f7d7c'],
  trunk: '#6b5a72',

  pad: { top: '#3a4870', side: '#28324f', stripe: '#2ff0dc' },
  /**
   * Repères ⊕ des emplacements libres. Chaque bâtiment en a un : sans zoom, on ne
   * montre qu'une sélection lisible (à moins de `nearRoute` m d'un itinéraire,
   * espacés d'au moins `spacing` m ; les autres bâtiments restent touchables) ;
   * à partir du zoom `allFromZoom`, tous ceux visibles.
   */
  slotMarker: { ring: '#7dfff0', fill: 'rgba(12, 30, 58, 0.72)', plus: '#ffffff', nearRoute: 40, spacing: 46, allFromZoom: 2 },

  /** Flèche du tutoriel. */
  hint: '#ff7a1f',

  /** Repères d'entrée des robots. */
  entry: { fill: 'rgba(255, 59, 82, 0.28)', ring: '#ff3b52', arrow: '#ffffff', pulse: 'rgba(255, 70, 92, 0.75)' },

  /** Dispositifs : coque blanche, ombre bleutée, une lumière chacun. */
  towers: {
    impulseur: { main: '#f7faff', dark: '#8f9cbc', accent: '#19e0d0' },
    mortier: { main: '#f7faff', dark: '#8f9cbc', accent: '#3f9dff' },
    laser: { main: '#f7faff', dark: '#8f9cbc', accent: '#9a6bff' },
    cryo: { main: '#f7faff', dark: '#8f9cbc', accent: '#6fe3ff' },
    arc: { main: '#f7faff', dark: '#8f9cbc', accent: '#ffd21f' },
    relais: { main: '#f7faff', dark: '#8f9cbc', accent: '#ff6fc0' },
    intercepteur: { main: '#f7faff', dark: '#8f9cbc', accent: '#4f8dff' },
    filet: { main: '#f7faff', dark: '#8f9cbc', accent: '#ffab4a' },
    perceur: { main: '#f7faff', dark: '#8f9cbc', accent: '#ff5c74' },
    radar: { main: '#f7faff', dark: '#8f9cbc', accent: '#35d6f0' },
    satellite: { main: '#f7faff', dark: '#8f9cbc', accent: '#7c86ff' },
    pirate: { main: '#f7faff', dark: '#8f9cbc', accent: '#3df08a' },
    onde: { main: '#f7faff', dark: '#8f9cbc', accent: '#b07bff' },
    prisme: { main: '#f7faff', dark: '#8f9cbc', accent: '#ff62b8' },
    recycleur: { main: '#f7faff', dark: '#8f9cbc', accent: '#ffcb2e' },
    repousseur: { main: '#f7faff', dark: '#8f9cbc', accent: '#ff8b38' },
  } as Record<string, { main: string; dark: string; accent: string }>,
  /** Plateforme de graphite des dispositifs. */
  towerDeck: { top: '#222b44', light: '#5d6c92', side: '#2c3654' },
  towerBody: '#19e0d0',
  levelPip: '#ffc93c',

  /** Robots : couleurs, taille (px à l'échelle de référence), allure et signe distinctif (voir robots.ts). */
  enemies: {
    rouleur: { body: '#ff7583', dark: '#a8324a', size: 7, shape: 'wheels' },
    fourmi: { body: '#ffab45', dark: '#b0600f', size: 5.8, shape: 'legs' },
    trio: { body: '#b184f5', dark: '#6b3fa6', size: 9, shape: 'swarm' },
    drone: { body: '#58c0fb', dark: '#2370ad', size: 7, shape: 'flyer' },
    blinde: { body: '#8fa9c0', dark: '#4d667e', size: 10.5, shape: 'tank', mark: 'plates' },
    egide: { body: '#6f9aff', dark: '#3553b4', size: 8.5, shape: 'wheels' },
    pilleur: { body: '#c49a6c', dark: '#79552f', size: 7.5, shape: 'legs', mark: 'coin' },
    reparateur: { body: '#f2f6fb', dark: '#94a3b8', size: 8, shape: 'wheels', mark: 'cross' },
    nerveux: { body: '#ff8a4a', dark: '#b8430f', size: 7.5, shape: 'legs', mark: 'arrow' },
    spectre: { body: '#a2aad6', dark: '#5c6396', size: 7.5, shape: 'ball', mark: 'eye' },
    ruche: { body: '#edba36', dark: '#97700f', size: 11, shape: 'tank', mark: 'hex' },
    toutterrain: { body: '#a3c763', dark: '#5f8030', size: 9, shape: 'tank' },
    commandant: { body: '#ee4565', dark: '#8e1836', size: 9.5, shape: 'wheels', mark: 'waves' },
    nuee: { body: '#45cfe3', dark: '#1a7d92', size: 10, shape: 'swarm' },
    essaim: { body: '#45cfe3', dark: '#1a7d92', size: 5, shape: 'flyer' },
    brouilleur: { body: '#8f73d6', dark: '#4d3691', size: 9, shape: 'wheels', mark: 'waves' },
    sauteur: { body: '#6189ff', dark: '#2c4cbd', size: 8, shape: 'ball', mark: 'arrow' },
    cargo: { body: '#e0a05c', dark: '#8f5a26', size: 12, shape: 'flyer', mark: 'plates' },
    phenix: { body: '#ff7b36', dark: '#a83a0c', size: 8.5, shape: 'ball', mark: 'core' },
    titan: { body: '#7f91a8', dark: '#3e4c5f', size: 14, shape: 'tank', mark: 'plates' },
    miroir: { body: '#d8edf8', dark: '#7fa5bb', size: 8.5, shape: 'wheels', mark: 'mirror' },
    colosse: { body: '#ee4565', dark: '#8e1836', size: 17, shape: 'tank', mark: 'crown' },
    reine: { body: '#edba36', dark: '#97700f', size: 17, shape: 'ball', mark: 'crown' },
    tempete: { body: '#4f8af0', dark: '#22479a', size: 16, shape: 'flyer', mark: 'crown' },
    argos: { body: '#4a4f74', dark: '#1c1f36', size: 18, shape: 'wheels', mark: 'crown' },
  } as Record<string, { body: string; dark: string; size: number; shape: 'wheels' | 'legs' | 'tank' | 'flyer' | 'ball' | 'swarm'; mark?: string }>,
  robot: {
    /** Châssis commun à tous les robots. */
    frame: '#161c33',
    visor: '#0b0e1f',
    eye: '#ff3347',
    hackedEye: '#3dff96',
    wheel: '#1b213b',
    metal: '#aab6d3',
    rotor: 'rgba(150, 190, 255, 0.28)',
    signal: '#ff5f8a',
    shield: 'rgba(110, 175, 255, 0.95)',
    shieldFill: 'rgba(120, 180, 255, 0.2)',
    stun: 'rgba(255, 214, 80, 0.95)',
  },
  slowTint: 'rgba(100, 200, 255, 0.55)',

  capsule: { fill: '#ffffff', band: '#3f9dff' },
  cloud: { fill: 'rgba(190, 240, 235, 0.55)', edge: 'rgba(120, 210, 200, 0.8)' },
  beam: { core: '#f3eeff', glow: 'rgba(123, 92, 255, 0.55)' },
  /** Décharge de l'arc électrique. */
  spark: { core: '#fffbe6', glow: 'rgba(240, 180, 20, 0.7)' },
  /** Zone d'un dispositif d'aide. */
  support: { fill: 'rgba(255, 111, 192, 0.06)', ring: 'rgba(255, 111, 192, 0.45)' },
  field: { fill: 'rgba(111, 227, 255, 0.12)', ring: 'rgba(111, 227, 255, 0.6)' },

  hpBar: { back: 'rgba(6, 10, 26, 0.75)', good: '#3fbf6b', mid: '#ffcc4d', low: '#ff5a6e' },
  range: { stroke: 'rgba(255, 255, 255, 0.95)', fill: 'rgba(170, 225, 255, 0.14)', next: 'rgba(47, 240, 220, 0.95)' },
  dissolve: ['#ffd45e', '#ffffff', '#ff6b7c'],
  /** Sens de marche sur les itinéraires, montré entre deux vagues. */
  flow: 'rgba(255, 84, 104, 0.9)',
  coinText: '#ffc93c',
  damageText: '#ff5a6e',
  textOutline: 'rgba(8, 12, 30, 0.85)',
  fallback: '#cccccc',

  /** Échelle (px CSS par mètre) pour laquelle les tailles ci-dessus sont prévues. */
  referenceScale: 1.7,
  minUnit: 0.75,
  maxUnit: 1.5,
};

export const pickColor = (list: readonly string[], index: number): string =>
  list[((index % list.length) + list.length) % list.length] ?? '#cccccc';

/** Éclaircit (k > 0) ou assombrit (k < 0) une couleur hexadécimale #rrggbb. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const v = k >= 0 ? c + (255 - c) * k : c * (1 + k);
    return Math.max(0, Math.min(255, Math.round(v)));
  };
  const r = channel((n >> 16) & 255);
  const g = channel((n >> 8) & 255);
  const b = channel(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
