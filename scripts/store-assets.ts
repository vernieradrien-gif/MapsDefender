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

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const res = join(root, 'android', 'app', 'src', 'main', 'res');
const store = join(root, 'store');

const DEEP = '#101a3a';
const BLUE = '#1e6fb3';

/**
 * Le sujet de l'icône, centré sur (0, 0), rayon ≈ 33 : un robot d'Argos à l'œil
 * rouge arrive derrière le bouclier cyan du quartier. Deux formes et deux
 * couleurs opposées, pour rester lisible à 48 px.
 */
const defs = `<defs>
  <linearGradient id="fond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34306f"/><stop offset=".55" stop-color="${DEEP}"/><stop offset="1" stop-color="#0a1230"/></linearGradient>
  <radialGradient id="alerte"><stop offset="0" stop-color="#ff3b4e" stop-opacity=".75"/><stop offset="1" stop-color="#ff3b4e" stop-opacity="0"/></radialGradient>
  <radialGradient id="halo"><stop offset="0" stop-color="#3fe6d8" stop-opacity=".7"/><stop offset="1" stop-color="#3fe6d8" stop-opacity="0"/></radialGradient>
  <linearGradient id="coque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a86"/><stop offset=".5" stop-color="#e8475a"/><stop offset="1" stop-color="#8f2440"/></linearGradient>
  <linearGradient id="bouclier" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dfff0"/><stop offset=".5" stop-color="#25cfc6"/><stop offset="1" stop-color="#1273a8"/></linearGradient>
  <radialGradient id="oeil"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ff8a8f"/><stop offset="1" stop-color="#ff2f45"/></radialGradient>
</defs>`;

const robot = `<circle cy="-10" r="35" fill="url(#alerte)"/>
  <path d="M13 -26 L17 -34" stroke="#3a4166" stroke-width="2.6" stroke-linecap="round"/><circle cx="17.500" cy="-35" r="2.900" fill="#ff3b4e"/>
  <path d="M-27 -14 h6 v14 h-6 a3 3 0 0 1 -3 -3 v-8 a3 3 0 0 1 3 -3Z M27 -14 h-6 v14 h6 a3 3 0 0 0 3 -3 v-8 a3 3 0 0 0 -3 -3Z" fill="#3a4166"/>
  <path d="M-15 -28 H15 L25 -18 V6 L17 14 H-17 L-25 6 V-18Z" fill="url(#coque)" stroke="#2a1230" stroke-width="1.600" stroke-linejoin="round"/>
  <path d="M-14 -26 H14 L20 -20 H-20Z" fill="#fff" opacity=".3"/>
  <rect x="-20" y="-17" width="40" height="15" rx="7.500" fill="#0b0d1c"/>
  <path d="M-15 -9.500 H15" stroke="#ff3b4e" stroke-width="1.800" stroke-linecap="round" opacity=".55"/>
  <circle cy="-9.500" r="10" fill="url(#alerte)"/><circle cy="-9.500" r="5.200" fill="url(#oeil)"/>`;

const shield = `<circle cy="15" r="27" fill="url(#halo)"/>
  <path d="M0 -4 C7 1 14 3 20.500 3 C21.500 20 15 30 0 37 C-15 30 -21.500 20 -20.500 3 C-14 3 -7 1 0 -4Z" fill="url(#bouclier)" stroke="#fff" stroke-width="2.600" stroke-linejoin="round"/>
  <path d="M0 -.5 C-6 3.500 -12 5.500 -17.500 5.800 C-18 19 -13 28 0 34Z" fill="#fff" opacity=".2"/>
  <path d="M0 7.500 L12 17.500 H8.500 V26 H-8.500 V17.500 H-12Z" fill="#fff" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/>
  <path d="M-3 26.700 V20.500 H3 V26.700Z" fill="#1580a8"/>`;

/** Fond : rues du quartier au crépuscule, éclairées. */
const streets = `${defs}
  <rect x="-54" y="-54" width="108" height="108" fill="url(#fond)"/>
  <g fill="none" stroke-linecap="round"><g stroke="#4a5aa8" stroke-opacity=".4" stroke-width="8"><path d="M-60 -30 L60 -44"/><path d="M-60 34 L60 20"/><path d="M-36 -60 L-28 60"/><path d="M32 -60 L42 60"/></g></g>`;

/** Logo complet ; `view` est le demi-côté visible (54 = toute la zone d'icône adaptative). */
const svg = (content: string, view: number, clip = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-view} ${-view} ${view * 2} ${view * 2}">${clip}${content}</svg>`;

const emblem = `<g transform="scale(0.8)">${robot}${shield}</g>`;
const square = svg(`${streets}${emblem.replace('0.8', '0.94')}`, 40);
const clipped = (shape: string) =>
  svg(`<g clip-path="url(#forme)">${streets}${emblem.replace('0.8', '0.9')}</g>`, 40, `<clipPath id="forme">${shape}</clipPath>`);
const rounded = clipped('<rect x="-38" y="-38" width="76" height="76" rx="17"/>');
const round = clipped('<circle r="38"/>');
const foreground = svg(emblem, 54, defs);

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
    h1{font-size:72px;font-weight:700;line-height:1;text-shadow:0 4px 0 #050a1c55}
    p{font-size:35px;font-weight:500;line-height:1.25;margin-top:22px;width:470px}
    .logo{position:absolute;right:70px;top:80px;width:340px;height:340px;filter:drop-shadow(0 10px 18px #0006)}
  </style><div class="ville"></div><div class="texte"><h1>${t('app.title')}</h1><p>Défends tes vraies rues contre les robots d’Argos</p></div><div class="logo">${rounded}</div>`;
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
