// Images de l'application et de la fiche Play Store, dessinées à partir d'un seul
// logo vectoriel (Playwright sert de moteur de rendu) :
//   - public/favicon.svg ;
//   - icônes Android de toutes les densités et image de l'écran de lancement ;
//   - store/icone-512.png et store/banniere-1024x500.png.
//
//   npx tsx scripts/store-assets.ts

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';
import { t } from '../src/i18n';
import { theme } from '../src/render/theme';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const res = join(root, 'android', 'app', 'src', 'main', 'res');
const store = join(root, 'store');

const DEEP = '#0e7d74';
const BLUE = '#1e6fb3';

interface Virus {
  x: number;
  y: number;
  r: number;
  type: 'virus' | 'variant' | 'amas';
  turn?: number;
}

/** Virus stylisé, comme en jeu : une boule et ses pointes. */
function virus({ x, y, r, type, turn = 0 }: Virus): string {
  const { body, dark, spikes } = theme.enemies[type]!;
  const n = Math.min(spikes, 9);
  const arms = Array.from({ length: n }, (_, i) => {
    const a = turn + (i * 2 * Math.PI) / n;
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    return (
      `<line x1="${x + cx * r * 0.8}" y1="${y + cy * r * 0.8}" x2="${x + cx * r * 1.36}" y2="${y + cy * r * 1.36}" stroke="${dark}" stroke-width="${r * 0.17}"/>` +
      `<circle cx="${x + cx * r * 1.4}" cy="${y + cy * r * 1.4}" r="${r * 0.19}" fill="${dark}"/>`
    );
  }).join('');
  return (
    `<g>${arms}<circle cx="${x}" cy="${y}" r="${r}" fill="${body}" stroke="${dark}" stroke-width="${r * 0.1}"/>` +
    `<circle cx="${x + r * 0.35}" cy="${y + r * 0.35}" r="${r * 0.17}" fill="${dark}" opacity="0.55"/>` +
    `<ellipse cx="${x - r * 0.35}" cy="${y - r * 0.42}" rx="${r * 0.28}" ry="${r * 0.16}" fill="#fff" opacity="0.6" transform="rotate(-35 ${x - r * 0.35} ${y - r * 0.42})"/></g>`
  );
}

/** Le bâtiment protégé (croix bleu-vert : la croix rouge est un emblème protégé par la loi) dans un bouclier, centré sur (0, 0), demi-hauteur ≈ 30. */
const shield = `
  <path d="M0 -31 C9 -25 18 -23 26 -23 C27 2 20 21 0 32 C-20 21 -27 2 -26 -23 C-18 -23 -9 -25 0 -31Z" fill="#0a4f4a" opacity="0.28" transform="translate(2 3)"/>
  <path d="M0 -31 C9 -25 18 -23 26 -23 C27 2 20 21 0 32 C-20 21 -27 2 -26 -23 C-18 -23 -9 -25 0 -31Z" fill="#fff"/>
  <path d="M0 -26.5 C8 -21.5 15 -19.4 22 -19 C22.4 1 16.6 17.2 0 27 C-16.6 17.2 -22.4 1 -22 -19 C-15 -19.4 -8 -21.5 0 -26.5Z" fill="#d9f1ee"/>
  <path d="M-12.5 -2 H12.5 V13 H-12.5Z" fill="#fff" stroke="${theme.base.roofEdge}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M0 -16 L16 -2 H-16Z" fill="${theme.base.roof}" stroke="${theme.base.roofEdge}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M-2 0.4 H2 V3.6 H5.2 V7.6 H2 V10.8 H-2 V7.6 H-5.2 V3.6 H-2Z" fill="${DEEP}"/>`;

const viruses = [
  virus({ x: -25, y: -21, r: 8.6, type: 'virus', turn: 0.2 }),
  virus({ x: 26, y: -17, r: 7.2, type: 'variant', turn: 0.5 }),
  virus({ x: 23, y: 22, r: 8, type: 'amas', turn: 0.1 }),
].join('');

/** Fond : rues d'un quartier vues de dessus, sur dégradé bleu-vert. */
const streets = `
  <defs><linearGradient id="fond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17a093"/><stop offset="1" stop-color="${DEEP}"/></linearGradient></defs>
  <rect x="-54" y="-54" width="108" height="108" fill="url(#fond)"/>
  <g stroke="#fff" stroke-opacity="0.16" stroke-width="9" fill="none"><path d="M-60 -34 L60 -8"/><path d="M-60 26 L60 44"/><path d="M-30 -60 L-14 60"/><path d="M34 -60 L22 60"/></g>`;

/** Logo complet ; `view` est le demi-côté visible (54 = toute la zone d'icône adaptative). */
const svg = (content: string, view: number, clip = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-view} ${-view} ${view * 2} ${view * 2}">${clip}${content}</svg>`;

const emblem = `<g transform="scale(0.8)">${shield}${viruses}</g>`;
const square = svg(`${streets}${emblem.replace('0.8', '0.98')}`, 40);
const clipped = (shape: string) =>
  svg(`<g clip-path="url(#forme)">${streets}${emblem.replace('0.8', '0.94')}</g>`, 40, `<clipPath id="forme">${shape}</clipPath>`);
const rounded = clipped('<rect x="-38" y="-38" width="76" height="76" rx="17"/>');
const round = clipped('<circle r="38"/>');
const foreground = svg(emblem, 54);

async function render(browser: Browser, html: string, width: number, height: number, path: string, transparent = true): Promise<void> {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden}body>svg{display:block;width:100%;height:100%}</style>${html}`);
  await page.waitForFunction('document.fonts.ready.then(() => true)');
  await page.screenshot({ path, omitBackground: transparent });
  await page.close();
}

async function banner(): Promise<string> {
  const font = await readFile(join(root, 'node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2'));
  const city = await readFile(join(root, 'docs', 'captures', '9-zoom.jpg'));
  return `<style>
    @font-face{font-family:F;src:url(data:font/woff2;base64,${font.toString('base64')});font-weight:300 700}
    body{font-family:F;color:#fff;background:linear-gradient(120deg,${DEEP},${BLUE});position:relative}
    .ville{position:absolute;right:0;top:0;width:520px;height:500px;background:url(data:image/jpeg;base64,${city.toString('base64')}) 50% 46%/620px;-webkit-mask:linear-gradient(90deg,transparent,#000 45%)}
    .texte{position:absolute;left:64px;top:134px;width:560px}
    h1{font-size:72px;font-weight:700;line-height:1;text-shadow:0 4px 0 #0a4f4a55}
    p{font-size:35px;font-weight:500;line-height:1.25;margin-top:22px;width:470px}
    .logo{position:absolute;right:70px;top:80px;width:340px;height:340px;filter:drop-shadow(0 10px 18px #0006)}
  </style><div class="ville"></div><div class="texte"><h1>${t('app.title')}</h1><p>Protège ton quartier des virus, sur ses vraies rues</p></div><div class="logo">${rounded}</div>`;
}

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

async function main(): Promise<void> {
  await mkdir(store, { recursive: true });
  await writeFile(join(root, 'public', 'favicon.svg'), `${rounded}\n`);
  const browser = await chromium.launch();
  try {
    await Promise.all([
      ...Object.entries(DENSITIES).flatMap(([name, k]) => {
        const dir = join(res, `mipmap-${name}`);
        return [
          render(browser, rounded, 48 * k, 48 * k, join(dir, 'ic_launcher.png')),
          render(browser, round, 48 * k, 48 * k, join(dir, 'ic_launcher_round.png')),
          render(browser, foreground, 108 * k, 108 * k, join(dir, 'ic_launcher_foreground.png')),
        ];
      }),
      render(browser, square, 512, 512, join(store, 'icone-512.png')),
      render(browser, await banner(), 1024, 500, join(store, 'banniere-1024x500.png'), false),
    ]);
    console.log('Icônes et images de la fiche enregistrées.');
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
