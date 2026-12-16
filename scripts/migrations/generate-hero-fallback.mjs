/**
 * Image de secours de la carte de l'ouverture (`?compat=2`, ou carte mal placée).
 *
 * Capture la carte d'origine telle que le site la dessine (mêmes teintes, même cadrage,
 * relief, fondus des bords), sur fond transparent, puis l'enregistre en WebP en deux
 * largeurs. Rien n'est redessiné : à relancer après toute modification de la carte de
 * l'ouverture, serveur local démarré (`npm run dev`).
 *
 *   npm run migrations:carte-secours            (BASE_URL=http://localhost:3000 par défaut)
 *
 * Outils de développement, non requis par le site : `playwright-core` (avec Chrome installé
 * sur la machine) et `sharp`, tous deux déjà présents dans `node_modules`.
 */
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../public/migrations-media/carte');
const WIDTHS = [1400, 700];

let chromium;
let sharp;
try {
  ({ chromium } = await import('playwright-core'));
  sharp = (await import('sharp')).default;
} catch {
  console.error('✖ playwright-core et sharp sont nécessaires (npm install).');
  process.exit(1);
}

const browser = await chromium.launch({ channel: 'chrome' });
try {
  // Fenêtre haute : la carte atteint sa plus grande taille (800 px), capturée en double densité.
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1200 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/migrations?compat=0`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  // Seule la carte reste : fonds transparents, texte, légende et en-tête retirés.
  await page.addStyleTag({
    content: `
      html, body, body *:not(svg, svg *) { background: transparent !important; }
      .obs-header, .obs-hero-inner, .obs-hero-legend { visibility: hidden !important; }
      nuxt-devtools-frame, #nuxt-devtools-container { display: none !important; }
    `,
  });
  const map = page.locator('.obs-hero-mapcrop');
  const box = await map.boundingBox();
  if (!box || Math.abs(box.width - box.height) > 2 || box.width < 700)
    throw new Error(`cadre de la carte inattendu : ${JSON.stringify(box)}`);
  const png = await map.screenshot({ omitBackground: true });

  await mkdir(OUT, { recursive: true });
  for (const width of WIDTHS) {
    const file = join(OUT, `ouverture-secours-${width}.webp`);
    const info = await sharp(png)
      .resize(width, width)
      .webp({ quality: 78, alphaQuality: 85, effort: 6 })
      .toFile(file);
    console.log(`✔ ${file} (${Math.round(info.size / 1024)} ko)`);
  }
} finally {
  await browser.close();
}
