/**
 * Contrôle visuel de la carte de l'ouverture : ce qui est RÉELLEMENT affiché, pas la
 * structure HTML. Un SVG peut être présent, bien dimensionné, et pourtant invisible (masque,
 * filtre) : c'est l'incident du 15/12/2026. Le script photographie la page et compte les
 * pixels de terres (bleu-vert) et du Sénégal (sable) dans le cadre de la carte, puis vérifie
 * que le repère « Sénégal » est bien dans le bandeau, sur du sable.
 *
 *   npm run migrations:carte-verifier                       (serveur local démarré)
 *
 * Variables : BASE_URL, ENGINES=chromium,firefox,webkit (défaut : chromium = Chrome installé),
 * SIZES=1366x768,… , QUERY=?compat=1 , DSF=1.25 (densité : zoom du navigateur), JS=0
 * (JavaScript désactivé), GPU=0 (accélération matérielle désactivée, Chromium), SHOTS=dossier.
 * Sortie non nulle au premier échec. Outils de développement : `playwright-core`, `sharp`.
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const ENGINES = (process.env.ENGINES || 'chromium').split(',');
const SIZES = (
  process.env.SIZES || '390x844,768x1024,1024x768,1280x720,1366x768,1920x1080,2560x1440,3840x2160'
)
  .split(',')
  .map((s) => s.split('x').map(Number));
const QUERY = process.env.QUERY || '';
const DSF = Number(process.env.DSF || 1);
const JS = process.env.JS !== '0';
const SHOTS = process.env.SHOTS || '';

/** Seuils : très en dessous du rendu normal (terres ≈ 35 à 60 %, sable ≈ 2 à 5 %). */
const MIN_LAND = 0.15;
const MIN_SAND = 0.008;

const playwright = await import('playwright-core');
const sharp = (await import('sharp')).default;
if (SHOTS) await mkdir(SHOTS, { recursive: true });

const isSand = (r, g, b) => r > 170 && g > 140 && b < 175 && r - b > 55 && r >= g;
const isLand = (r, g, b) => g - r > 22 && b - r > 22 && g > 55;

let failures = 0;
const check = (label, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? '✔' : '✖'} ${label}${detail ? ` — ${detail}` : ''}`);
};

for (const engine of ENGINES) {
  const browser = await playwright[engine].launch(
    engine === 'chromium'
      ? { channel: 'chrome', args: process.env.GPU === '0' ? ['--disable-gpu'] : [] }
      : {},
  );
  for (const [width, height] of SIZES) {
    const name = `${engine} ${width}×${height}${DSF !== 1 ? ` ×${DSF}` : ''}${JS ? '' : ' sans JS'}${QUERY ? ` ${QUERY}` : ''}`;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: DSF,
      javaScriptEnabled: JS,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    try {
      await page.goto(`${BASE}/migrations${QUERY}`, { waitUntil: 'load' });
      await page.waitForTimeout(JS ? 2000 : 600);
      const geo = await page.evaluate(() => {
        const rect = (el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
        };
        const crop = document.querySelector('.obs-hero-mapcrop');
        const map = crop.querySelector('svg, img');
        const label = [...crop.querySelectorAll('text')].find(
          (t) => t.textContent.trim() === 'Sénégal',
        );
        return {
          band: rect(document.querySelector('.obs-hero-band')),
          map: rect(map),
          kind: map.tagName.toLowerCase(),
          loaded: map.tagName === 'IMG' ? map.complete && map.naturalWidth > 0 : true,
          label: label ? rect(label) : null,
          page: document.documentElement.scrollWidth,
        };
      });
      // Partie de la carte visible dans le bandeau et dans la largeur de la page.
      const x0 = Math.max(0, geo.map.x, geo.band.x);
      const y0 = Math.max(geo.map.y, geo.band.y);
      const x1 = Math.min(width, geo.map.x + geo.map.w, geo.band.x + geo.band.w);
      const y1 = Math.min(geo.map.y + geo.map.h, geo.band.y + geo.band.h);
      const clip = { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) };
      check(
        `${name} : carte dans le bandeau, taille plausible`,
        clip.width >= 250 && clip.height >= 250 && geo.loaded,
        `${Math.round(clip.width)}×${Math.round(clip.height)} (${geo.kind})`,
      );
      check(`${name} : pas de débordement horizontal`, geo.page <= width + 1, String(geo.page));

      const png = await page.screenshot({ fullPage: true, clip });
      if (SHOTS)
        await page
          .locator('.obs-hero-band')
          .screenshot({ path: join(SHOTS, `${name.replace(/[^\w×.-]+/g, '_')}.png` ) });
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      let land = 0;
      let sand = 0;
      for (let i = 0; i < data.length; i += 3) {
        if (isSand(data[i], data[i + 1], data[i + 2])) sand += 1;
        else if (isLand(data[i], data[i + 1], data[i + 2])) land += 1;
      }
      const total = info.width * info.height;
      check(
        `${name} : terres visibles`,
        land / total >= MIN_LAND,
        `${((100 * land) / total).toFixed(1)} % (seuil ${MIN_LAND * 100} %)`,
      );
      check(
        `${name} : Sénégal visible (sable)`,
        sand / total >= MIN_SAND,
        `${((100 * sand) / total).toFixed(2)} % (seuil ${MIN_SAND * 100} %)`,
      );

      if (geo.label) {
        // Le repère « Sénégal » : dans le bandeau, et posé sur du sable (carte non décadrée).
        const cx = geo.label.x + geo.label.w / 2;
        const cy = geo.label.y + geo.label.h / 2;
        const inside = cx > x0 + 20 && cx < x1 - 20 && cy > y0 + 20 && cy < y1 - 20;
        let around = 0;
        if (inside) {
          const side = 60;
          const patch = await sharp(png)
            .removeAlpha()
            .extract({
              left: Math.max(0, Math.round((cx - x0 - side / 2) * DSF)),
              top: Math.max(0, Math.round((cy - y0 - side / 2) * DSF)),
              width: Math.round(side * DSF),
              height: Math.round(side * DSF),
            })
            .raw()
            .toBuffer();
          for (let i = 0; i < patch.length; i += 3)
            if (isSand(patch[i], patch[i + 1], patch[i + 2])) around += 1;
          around /= patch.length / 3;
        }
        check(
          `${name} : repère « Sénégal » dans le bandeau, sur du sable`,
          inside && around >= 0.1,
          `${(100 * around).toFixed(0)} % de sable autour`,
        );
      }
    } catch (error) {
      check(`${name} : exécution`, false, String(error.message).split('\n')[0]);
    }
    await context.close();
  }
  await browser.close();
}

console.log(failures ? `\n${failures} échec(s)` : '\nCarte de l’ouverture visible partout.');
process.exit(failures ? 1 : 0);
