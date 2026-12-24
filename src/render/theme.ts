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
  shadow: { dx: 0.45, dy: 0.32, color: '#29405a', alpha: 0.2 },
  /** Direction (au sol) d'où vient la lumière, pour l'ombrage des murs et des toits. */
  light: { x: -0.7, y: -0.55 },

  ground: '#d3e6b5',
  groundSpeckle: 'rgba(120, 170, 90, 0.16)',
  park: '#b9dc94',
  parkEdge: '#a3cf7f',
  parkPath: '#f3e7c9',
  wood: '#93c47a',
  woodEdge: '#7fb468',
  water: '#7fcdf2',
  waterDeep: '#5fb6e6',
  waterRim: '#e9f6fb',
  plaza: '#eef0f2',
  plazaLine: '#d9dee5',

  sidewalk: '#ece8e1',
  curb: '#d6d0c6',
  road: '#8f97a8',
  roadLine: 'rgba(255, 255, 255, 0.7)',

  /** Couleurs par usage de bâtiment (variantes choisies par `palette`). */
  buildings: {
    house: {
      walls: ['#f7ead2', '#f4dcc8', '#e1ecdf', '#e0e8f2', '#ece3ef', '#f6ecc4'],
      gableRoofs: ['#d9806a', '#8191b3', '#6aa9a2', '#c98a73', '#a99c90', '#d6a25e'],
      flatRoofs: ['#efebe4', '#e3e9ee', '#ece4ea', '#e9ede3', '#f1ece0', '#e6e6ef'],
    },
    apartments: {
      walls: ['#eef0f4', '#f1ebe3', '#e5ecef', '#ece9f1', '#efede6', '#e6eee8'],
      gableRoofs: ['#8191b3'],
      flatRoofs: ['#d9dee6', '#dcd8d0', '#d3dde0', '#dad6e0', '#dedbd2', '#d4ddd6'],
    },
    public: {
      walls: ['#fbf6ec', '#f3f1ea', '#f6efe6'],
      gableRoofs: ['#b5705c', '#7f8fae'],
      flatRoofs: ['#e9d9c2', '#dfe3d2', '#e5dccf'],
    },
    commercial: {
      walls: ['#e4e6ea', '#e9e3da', '#dfe5e3'],
      gableRoofs: ['#9aa3b2'],
      flatRoofs: ['#c9ced6', '#cfcac2', '#c6cfcc'],
    },
    annex: {
      walls: ['#d8cbb8', '#cfd3d8', '#d9d0c4'],
      gableRoofs: ['#a58a73', '#8d96a3'],
      flatRoofs: ['#b9b2a8', '#b3b8bf', '#bdb4a9'],
    },
  } as Record<BuildingKind, BuildingColors>,
  window: 'rgba(90, 120, 160, 0.35)',

  /** Bâtiments publics reconnaissables : clocher, drapeau de la mairie, toit des écoles. */
  landmarks: {
    steeple: '#f3ece0',
    spire: '#7d8bab',
    pole: '#8a8f9c',
    flag: ['#1f5fbf', '#ffffff', '#e5414b'],
    schoolFlatRoof: '#f2c35b',
    schoolGableRoof: '#e48a4f',
  },

  /** Bâtiment à protéger : blanc et bleu-vert, bouclier sur le toit. */
  base: {
    walls: '#ffffff',
    roof: '#2bb3a6',
    roofEdge: '#1f8f85',
    emblem: '#ffffff',
    halo: 'rgba(43, 179, 166, 0.28)',
  },

  trees: ['#6fbf5e', '#5aae55', '#86c96a', '#4f9f63'],
  trunk: '#9a6b47',

  pad: { top: '#f4f6f8', side: '#c5cbd6', stripe: '#2bb3a6' },
  /**
   * Repères ⊕ des emplacements libres. Chaque bâtiment en a un : sans zoom, on ne
   * montre qu'une sélection lisible (à moins de `nearRoute` m d'un itinéraire,
   * espacés d'au moins `spacing` m ; les autres bâtiments restent touchables) ;
   * à partir du zoom `allFromZoom`, tous ceux visibles.
   */
  slotMarker: { ring: '#ffffff', fill: 'rgba(255, 255, 255, 0.75)', plus: '#1f9e93', nearRoute: 40, spacing: 46, allFromZoom: 2 },

  /** Flèche du tutoriel. */
  hint: '#d9480f',

  /** Repères d'entrée des robots. */
  entry: { fill: 'rgba(232, 72, 85, 0.22)', ring: '#e84855', arrow: '#ffffff', pulse: 'rgba(232, 72, 85, 0.5)' },

  /** Dispositifs : blancs, une couleur d'accent chacun. */
  towers: {
    impulseur: { main: '#ffffff', dark: '#cfe3e1', accent: '#20a99d' },
    mortier: { main: '#ffffff', dark: '#cfe3e1', accent: '#3a86c8' },
    laser: { main: '#ffffff', dark: '#d5dbe8', accent: '#7b5cff' },
    cryo: { main: '#ffffff', dark: '#cfe3e1', accent: '#36c2b4' },
    arc: { main: '#ffffff', dark: '#d5dbe8', accent: '#e0a100' },
    relais: { main: '#ffffff', dark: '#d9d5e6', accent: '#d9569b' },
    intercepteur: { main: '#ffffff', dark: '#d5dbe8', accent: '#3f7fe0' },
    filet: { main: '#ffffff', dark: '#d5dbe8', accent: '#8a6a3c' },
    perceur: { main: '#ffffff', dark: '#d5dbe8', accent: '#d1495b' },
    radar: { main: '#ffffff', dark: '#d5dbe8', accent: '#2d9bb8' },
    satellite: { main: '#ffffff', dark: '#d5dbe8', accent: '#4a55c9' },
    pirate: { main: '#ffffff', dark: '#d5dbe8', accent: '#2fae66' },
    onde: { main: '#ffffff', dark: '#d5dbe8', accent: '#8b5cf6' },
    prisme: { main: '#ffffff', dark: '#d5dbe8', accent: '#e0569b' },
    recycleur: { main: '#ffffff', dark: '#d5dbe8', accent: '#c99a12' },
    repousseur: { main: '#ffffff', dark: '#d5dbe8', accent: '#e07a2d' },
  } as Record<string, { main: string; dark: string; accent: string }>,
  towerBody: '#2bb3a6',
  towerBodyDark: '#1f8f85',
  levelPip: '#ffc93c',

  /** Robots : couleurs, taille (px à l'échelle de référence), allure et signe distinctif (voir robots.ts). */
  enemies: {
    rouleur: { body: '#e8636f', dark: '#b93f4d', size: 7, shape: 'wheels' },
    fourmi: { body: '#f2a03d', dark: '#c06f12', size: 5.8, shape: 'legs' },
    trio: { body: '#9b6fd6', dark: '#74479f', size: 9, shape: 'swarm' },
    drone: { body: '#4fb0e8', dark: '#2c80b4', size: 7, shape: 'flyer' },
    blinde: { body: '#5b7a8c', dark: '#3a5464', size: 10.5, shape: 'tank', mark: 'plates' },
    egide: { body: '#5c86e6', dark: '#3a5cb0', size: 8.5, shape: 'wheels' },
    pilleur: { body: '#6b5b4b', dark: '#4a3d31', size: 7.5, shape: 'legs', mark: 'coin' },
    reparateur: { body: '#f4f6f8', dark: '#b9c4cf', size: 8, shape: 'wheels', mark: 'cross' },
    nerveux: { body: '#ff7a3d', dark: '#c44f18', size: 7.5, shape: 'legs', mark: 'arrow' },
    spectre: { body: '#7f86a8', dark: '#565c7c', size: 7.5, shape: 'ball', mark: 'eye' },
    ruche: { body: '#d8a62a', dark: '#9c7414', size: 11, shape: 'tank', mark: 'hex' },
    toutterrain: { body: '#7a9a4a', dark: '#55702f', size: 9, shape: 'tank' },
    commandant: { body: '#c0304a', dark: '#861c31', size: 9.5, shape: 'wheels', mark: 'waves' },
    nuee: { body: '#38b6c9', dark: '#1f8393', size: 10, shape: 'swarm' },
    essaim: { body: '#38b6c9', dark: '#1f8393', size: 5, shape: 'flyer' },
    brouilleur: { body: '#5e4b8b', dark: '#40316a', size: 9, shape: 'wheels', mark: 'waves' },
    sauteur: { body: '#4f7dff', dark: '#2f55c4', size: 8, shape: 'ball', mark: 'arrow' },
    cargo: { body: '#c98a4a', dark: '#8f5c28', size: 12, shape: 'flyer', mark: 'plates' },
    phenix: { body: '#f06a2a', dark: '#a83e10', size: 8.5, shape: 'ball', mark: 'core' },
    titan: { body: '#46535f', dark: '#2b353e', size: 14, shape: 'tank', mark: 'plates' },
    miroir: { body: '#cfe3ee', dark: '#8fb0c2', size: 8.5, shape: 'wheels', mark: 'mirror' },
    colosse: { body: '#c0304a', dark: '#861c31', size: 17, shape: 'tank', mark: 'crown' },
    reine: { body: '#d8a62a', dark: '#94690f', size: 17, shape: 'ball', mark: 'crown' },
    tempete: { body: '#3a6fd0', dark: '#234890', size: 16, shape: 'flyer', mark: 'crown' },
    argos: { body: '#2f3142', dark: '#181a28', size: 18, shape: 'wheels', mark: 'crown' },
  } as Record<string, { body: string; dark: string; size: number; shape: 'wheels' | 'legs' | 'tank' | 'flyer' | 'ball' | 'swarm'; mark?: string }>,
  robot: {
    visor: '#23263a',
    eye: '#ff4d5e',
    hackedEye: '#4dff9a',
    wheel: '#3a3f52',
    metal: '#a9b1c0',
    rotor: 'rgba(80, 95, 120, 0.45)',
    signal: '#ff5f8a',
    shield: 'rgba(80, 150, 255, 0.95)',
    shieldFill: 'rgba(120, 180, 255, 0.18)',
    stun: 'rgba(255, 201, 60, 0.95)',
  },
  slowTint: 'rgba(100, 200, 255, 0.55)',

  capsule: { fill: '#ffffff', band: '#3a86c8' },
  cloud: { fill: 'rgba(190, 240, 235, 0.55)', edge: 'rgba(120, 210, 200, 0.8)' },
  beam: { core: '#f3eeff', glow: 'rgba(123, 92, 255, 0.55)' },
  /** Décharge de l'arc électrique. */
  spark: { core: '#fffbe6', glow: 'rgba(240, 180, 20, 0.7)' },
  /** Zone d'un dispositif d'aide. */
  support: { fill: 'rgba(217, 86, 155, 0.06)', ring: 'rgba(217, 86, 155, 0.45)' },
  field: { fill: 'rgba(54, 194, 180, 0.10)', ring: 'rgba(54, 194, 180, 0.55)' },

  hpBar: { back: 'rgba(40, 50, 70, 0.55)', good: '#3fbf6b', mid: '#ffcc4d', low: '#ff5a6e' },
  range: { stroke: 'rgba(255, 255, 255, 0.95)', fill: 'rgba(255, 255, 255, 0.18)', next: 'rgba(43, 179, 166, 0.9)' },
  dissolve: ['#ffd45e', '#ffffff', '#a9b1c0'],
  /** Sens de marche sur les itinéraires, montré entre deux vagues. */
  flow: 'rgba(232, 72, 85, 0.75)',
  coinText: '#ffc93c',
  damageText: '#ff5a6e',
  textOutline: 'rgba(40, 45, 60, 0.75)',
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
