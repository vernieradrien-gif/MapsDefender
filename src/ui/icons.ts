import type { StatId } from '../config';

// Icônes SVG en ligne (aucune ressource externe).

const svg = (body: string, viewBox = '0 0 24 24') =>
  `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;

export const icons = {
  trophy: svg(
    '<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="#ffc93c"/><path d="M7 5.5H3.8c0 3.4 1.3 5 3.8 5.2M17 5.5h3.2c0 3.4-1.3 5-3.8 5.2" fill="none" stroke="#b97f00" stroke-width="1.7" stroke-linecap="round"/>' +
      '<path d="M12 14v3.5M8 20h8" stroke="#b97f00" stroke-width="2.2" stroke-linecap="round"/>',
  ),
  gift: svg(
    '<rect x="3.5" y="9" width="17" height="11.5" rx="2" fill="currentColor"/><path d="M12 9v11.5M3.5 13h17" stroke="#ffd25e" stroke-width="1.8"/>' +
      '<path d="M12 8.5C9 8.5 7 7.3 7 5.6 7 3 11 3 12 8.5c1-5.5 5-5.5 5-2.9 0 1.7-2 2.9-5 2.9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  ),
  video: svg('<rect x="2.5" y="5" width="19" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8.8v6.4l5.2-3.2z" fill="currentColor"/>'),
  crate: svg(
    '<path d="M3 8l9-4.5L21 8v8.5L12 21l-9-4.5z" fill="#e0a65c"/><path d="M3 8l9 4.5L21 8M12 12.5V21" fill="none" stroke="#8a5a1c" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M7.5 5.8l9 4.5" stroke="#fff3dc" stroke-width="2.2"/>',
  ),
  coin: svg(
    '<circle cx="12" cy="12" r="10" fill="#ffc93c"/><circle cx="12" cy="12" r="7" fill="#ffdb6e" stroke="#e8a920" stroke-width="1.6"/>' +
      '<path d="M10.2 9.2h3.6M10.2 14.8h3.6M12 7.8v8.4" stroke="#e8a920" stroke-width="1.6" stroke-linecap="round"/>',
  ),
  base: svg(
    '<path d="M3 10l9-6 9 6v10H3z" fill="#ffffff" stroke="#9fb3c2" stroke-width="1.2"/>' +
      '<path d="M2 10.5L12 4l10 6.5" fill="none" stroke="#2bb3a6" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<rect x="10.4" y="9" width="3.2" height="9" rx=".6" fill="#2bb3a6"/><rect x="7.5" y="11.9" width="9" height="3.2" rx=".6" fill="#2bb3a6"/>',
  ),
  flag: svg(
    '<path d="M6 21V4" stroke="#6b7088" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M6.5 4.5h11l-2.5 3.5 2.5 3.5h-11z" fill="#2bb3a6"/>',
  ),
  pause: svg('<rect x="6" y="5" width="4" height="14" rx="1.6" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.6" fill="currentColor"/>'),
  next: svg('<path d="M4 6.2v11.6c0 .8.9 1.3 1.6.8L13 13v4.8c0 .8.9 1.3 1.6.8l7-5.8a1 1 0 0 0 0-1.6l-7-5.8c-.7-.5-1.6 0-1.6.8V11L5.6 5.4C4.9 4.9 4 5.4 4 6.2z" fill="currentColor"/>'),
  speed: svg(
    '<path d="M4.5 16a8 8 0 1 1 15 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M12 15l4.2-5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="15" r="1.8" fill="currentColor"/>',
  ),
  entry: svg(
    '<circle cx="12" cy="12" r="9" fill="rgba(232,72,85,.2)" stroke="#e84855" stroke-width="2" stroke-dasharray="3.5 2.5"/>' +
      '<path d="M8 12h8M13 8.5l3.5 3.5-3.5 3.5" fill="none" stroke="#e84855" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  marker: svg(
    '<circle cx="12" cy="12" r="9" fill="rgba(255,255,255,.9)" stroke="#d8dce6" stroke-width="2"/>' +
      '<path d="M12 8v8M8 12h8" stroke="#1f9e93" stroke-width="2.4" stroke-linecap="round"/>',
  ),
  gem: svg('<path d="M6 4h12l4 5-10 12L2 9z" fill="#8fd3ff"/><path d="M2 9h20M8 4l-2 5 6 12 6-12-2-5M6 9l6-5 6 5" fill="none" stroke="#3a86c8" stroke-width="1.3" stroke-linejoin="round"/>'),
  gear: svg('<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  help: svg('<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.3 9.4a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.8v.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.3" fill="currentColor"/>'),
  share: svg('<circle cx="18" cy="5.5" r="2.6" fill="currentColor"/><circle cx="6" cy="12" r="2.6" fill="currentColor"/><circle cx="18" cy="18.5" r="2.6" fill="currentColor"/><path d="M8.3 10.8l7.4-4M8.3 13.2l7.4 4" stroke="currentColor" stroke-width="2"/>'),
  play: svg('<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/>'),
  zoomIn: svg('<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  zoomOut: svg('<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L21 21M7.5 10.5h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  upgrade: svg(
    '<circle cx="12" cy="12" r="10" fill="#2bb3a6"/><path d="M12 17V7.5M7.8 11.5L12 7.3l4.2 4.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  maxed: svg(
    '<circle cx="12" cy="12" r="10" fill="#ffc93c"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  pin: svg(
    '<path d="M12 22s7-6.4 7-12a7 7 0 1 0-14 0c0 5.6 7 12 7 12z" fill="currentColor"/><circle cx="12" cy="10" r="2.8" fill="#fff"/>',
  ),
  locate: svg(
    '<circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>' +
      '<path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ),
  search: svg(
    '<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  ),
  dice: svg(
    '<rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
      '<circle cx="8.5" cy="8.5" r="1.6" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  ),
  /** Quartier qui s'agrandit (mode Carrière). */
  expand: svg(
    '<rect x="8.5" y="8.5" width="7" height="7" rx="1.6" fill="currentColor"/><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/>'),
  star: svg('<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" fill="#ffc93c" stroke="#b97f00" stroke-width="1.3" stroke-linejoin="round"/>'),
  starEmpty: svg('<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" fill="none" stroke="#8a90a5" stroke-width="1.5" stroke-linejoin="round"/>'),
  check: svg(
    '<circle cx="12" cy="12" r="10" fill="#3fbf6b"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  ),
  sell: svg(
    '<circle cx="12" cy="12" r="10" fill="#f1f2f7" stroke="#d7dae4" stroke-width="1.2"/>' +
      '<circle cx="12" cy="12" r="6" fill="#ffdb6e" stroke="#e8a920" stroke-width="1.4"/><path d="M12 9v6M10 12h4" stroke="#e8a920" stroke-width="1.5" stroke-linecap="round"/>',
  ),
};

/** Médaille d'un succès : dorée une fois obtenu, grise avant ; le dessin dit de quoi il s'agit. */
export function achievementIcon(stat: StatId, done: boolean): string {
  const signs: Record<StatId, string> = {
    kills: '<circle cx="12" cy="12" r="3"/><path d="M12 6.5v2M12 15.5v2M6.5 12h2M15.5 12h2M8.2 8.2l1.3 1.3M14.5 14.5l1.3 1.3M15.8 8.2l-1.3 1.3M9.5 14.5l-1.3 1.3"/>',
    bosses: '<path d="M7 15.5V9l2.8 2.5L12 8l2.2 3.5L17 9v6.5z"/>',
    bestWave: '<path d="M9 17V7.5h6.5l-1.6 2.3 1.6 2.3H9"/>',
    perfectWaves: '<path d="M12 6.8l4.5 1.7v3.3c0 2.7-1.9 4.5-4.5 5.5-2.6-1-4.5-2.8-4.5-5.5V8.5z"/>',
    towers: '<path d="M8 17h8M9.5 17v-5h5v5M12 12l4-4"/>',
    upgrades: '<path d="M12 17V8M8.5 11.3L12 7.8l3.5 3.5"/>',
    maxedTowers: '<path d="M12 7l1.5 3.2 3.5.4-2.6 2.4.7 3.5-3.1-1.7-3.1 1.7.7-3.5L7 10.6l3.5-.4z"/>',
    calledWaves: '<path d="M7.5 8.5l4 3.5-4 3.5zM12.5 8.5l4 3.5-4 3.5z"/>',
    games: '<path d="M9.5 8v8l6.5-4z"/>',
    victories: '<path d="M9 7.5h6v3a3 3 0 0 1-6 0zM12 13.5V16M9.5 16.5h5"/>',
    stars: '<path d="M12 6.5l1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z"/>',
    careerStages: '<path d="M10.5 13.5L7 17M7 13.8V17h3.2M13.5 10.5L17 7M13.8 7H17v3.2"/>',
    places: '<path d="M12 17.5s4-3.8 4-7a4 4 0 1 0-8 0c0 3.2 4 7 4 7z"/><circle cx="12" cy="10.5" r="1"/>',
  };
  const [face, edge, ink] = done ? ['#ffd25e', '#d79a14', '#5a3c00'] : ['#e6e8f0', '#b4b9c9', '#5a5f78'];
  return svg(
    `<circle cx="12" cy="12" r="10.5" fill="${face}" stroke="${edge}" stroke-width="1.5"/>` +
      `<g fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${signs[stat]}</g>`,
  );
}

/** Icône d'un dispositif sanitaire, même allure que sur la carte. */
export function towerIcon(towerId: string): string {
  const platform = '<ellipse cx="20" cy="32" rx="13" ry="5" fill="#cfd6e2"/><ellipse cx="20" cy="30" rx="13" ry="5" fill="#fff"/>';
  if (towerId === 'diffuseur') {
    return svg(
      platform +
        '<rect x="12" y="18" width="16" height="12" rx="5" fill="#cfe3e1"/><ellipse cx="20" cy="18" rx="8" ry="4" fill="#fff"/>' +
        '<path d="M13 25a7 3 0 0 0 14 0" fill="none" stroke="#3a86c8" stroke-width="2"/>' +
        '<path d="M20 17l8-7" stroke="#1f8f85" stroke-width="5" stroke-linecap="round"/><path d="M20 17l8-7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>' +
        '<rect x="25.5" y="3.5" width="9" height="5" rx="2.5" fill="#fff" stroke="#2f6fa8" stroke-width="1" transform="rotate(-40 30 6)"/>',
      '0 0 40 40',
    );
  }
  if (towerId === 'laser') {
    return svg(
      platform +
        '<rect x="16" y="13" width="8" height="17" rx="3" fill="#d5dbe8"/><rect x="16.5" y="13" width="7" height="16" rx="3" fill="#fff"/>' +
        '<path d="M16.5 19h7" stroke="#2bb3a6" stroke-width="2"/>' +
        '<ellipse cx="21" cy="10" rx="7" ry="4.5" fill="#fff" stroke="#d5dbe8" stroke-width="1.2" transform="rotate(-25 21 10)"/>' +
        '<circle cx="26" cy="8" r="5" fill="rgba(123,92,255,.3)"/><circle cx="26" cy="8" r="2.8" fill="#7b5cff"/>',
      '0 0 40 40',
    );
  }
  if (towerId === 'ioniseur') {
    return svg(
      platform +
        '<rect x="14" y="22" width="12" height="8" rx="4" fill="#d5dbe8"/><rect x="17.5" y="13" width="5" height="12" rx="2" fill="#fff" stroke="#d5dbe8"/>' +
        '<path d="M16 16.5h8M16 19.5h8M16 22.5h8" stroke="#e0a100" stroke-width="1.6" stroke-linecap="round"/>' +
        '<circle cx="20" cy="9" r="6.5" fill="rgba(224,161,0,.28)"/><circle cx="20" cy="9" r="4.2" fill="#e0a100"/><circle cx="18.6" cy="7.6" r="1.3" fill="#fff"/>' +
        '<path d="M26 8l3-2 .6 3 3.4-2" fill="none" stroke="#e0a100" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      '0 0 40 40',
    );
  }
  if (towerId === 'relais') {
    return svg(
      platform +
        '<rect x="13" y="21" width="14" height="9" rx="4.5" fill="#fff" stroke="#d9d5e6"/><path d="M13.6 26a6.4 2.4 0 0 0 12.8 0" fill="none" stroke="#d9569b" stroke-width="1.8"/>' +
        '<path d="M20 21V10" stroke="#8a8f9c" stroke-width="2" stroke-linecap="round"/><circle cx="20" cy="9" r="3" fill="#d9569b"/>' +
        '<path d="M14.6 13.6a7 7 0 0 1 0-9.2M25.4 13.6a7 7 0 0 0 0-9.2M11.4 16a11 11 0 0 1 0-14M28.6 16a11 11 0 0 0 0-14" fill="none" stroke="#d9569b" stroke-width="1.6" stroke-linecap="round"/>',
      '0 0 40 40',
    );
  }
  if (towerId === 'purificateur') {
    return svg(
      platform +
        '<rect x="11" y="17" width="18" height="13" rx="6" fill="#cfe3e1"/><ellipse cx="20" cy="17" rx="9" ry="4.5" fill="#fff"/>' +
        '<path d="M15 21v6M18.3 21v6M21.6 21v6M25 21v6" stroke="#36c2b4" stroke-width="1.4" stroke-linecap="round"/>' +
        '<ellipse cx="20" cy="16" rx="7" ry="3.4" fill="#bdeee8"/>' +
        '<path d="M20 16l5-2M20 16l-1 3.4M20 16l-4-1.6" stroke="#36c2b4" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="20" cy="16" r="9" fill="none" stroke="rgba(54,194,180,.45)" stroke-width="1.2" stroke-dasharray="2 2"/>',
      '0 0 40 40',
    );
  }
  return svg(
    platform +
      '<rect x="14" y="17" width="12" height="13" rx="5" fill="#cfe3e1"/><rect x="14.5" y="17" width="11" height="12" rx="5" fill="#fff"/>' +
      '<path d="M14.6 24a5.4 2.4 0 0 0 10.8 0" fill="none" stroke="#20a99d" stroke-width="2"/>' +
      '<path d="M15 18a5 5 0 0 1 10 0z" fill="#fff" stroke="#cfe3e1" stroke-width="1"/>' +
      '<path d="M20 15l8-5" stroke="#1f8f85" stroke-width="2.6" stroke-linecap="round"/><circle cx="28.5" cy="9.5" r="2.2" fill="#20a99d"/>' +
      '<circle cx="33" cy="6.5" r="1.2" fill="#9fe3db"/><circle cx="34" cy="10.5" r="1" fill="#9fe3db"/>',
    '0 0 40 40',
  );
}

/** Virus stylisé (sphère à pointes) pour les écrans. */
export function virusIcon(body: string, dark: string, spikes = 10): string {
  let parts = '';
  for (let k = 0; k < spikes; k++) {
    const a = (k / spikes) * Math.PI * 2;
    const x1 = 20 + Math.cos(a) * 10;
    const y1 = 20 + Math.sin(a) * 10;
    const x2 = 20 + Math.cos(a) * 15.5;
    const y2 = 20 + Math.sin(a) * 15.5;
    parts +=
      `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${dark}" stroke-width="1.8" stroke-linecap="round"/>` +
      `<circle cx="${(20 + Math.cos(a) * 16.2).toFixed(1)}" cy="${(20 + Math.sin(a) * 16.2).toFixed(1)}" r="2" fill="${dark}"/>`;
  }
  return svg(
    parts +
      `<circle cx="20" cy="20.6" r="12" fill="${dark}"/><circle cx="20" cy="20" r="11.3" fill="${body}"/>` +
      `<circle cx="15" cy="23" r="2" fill="${dark}" opacity=".35"/><circle cx="24" cy="17" r="2.4" fill="${dark}" opacity=".35"/>` +
      '<ellipse cx="15.5" cy="14.5" rx="3.4" ry="2" fill="#fff" opacity=".45" transform="rotate(-30 15.5 14.5)"/>',
    '0 0 40 40',
  );
}

export const viruses = [virusIcon('#e8636f', '#c4404f'), virusIcon('#f2a03d', '#d07b16', 8), virusIcon('#9b6fd6', '#7a4fb8', 12)];
