/**
 * Variantes allégées des photographies de la section — `npm run migrations:vignettes`.
 *
 * Mesuré le 16/12/2026 : la chronologie servait le fichier d'origine de chaque photo
 * d'événement pour une vignette de 100 à 220 px (1,7 Mo pour la page), et sa photo
 * d'en-tête pesait 630 ko sur ordinateur.
 *
 *  - `public/migrations-media/evenements/<nom>.jpg` → `<nom>-480.jpg`, la vignette de la
 *    chronologie (`Timeline.vue`). La fiche de l'événement garde le fichier d'origine.
 *  - `public/migrations-media/photos/<nom>.jpg` → `<nom>-800.jpg` (téléphone) et
 *    `<nom>-1600.jpg` (ordinateur), variantes du jeu d'images de `Photo.vue` (la variante
 *    `-900` existe déjà et n'est pas refaite).
 *
 * À relancer après tout ajout de photo : un test unitaire échoue si une variante manque
 * (`test/unit/migrations/seo.test.ts`). Une image n'est jamais agrandie.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const MEDIA = join(import.meta.dirname, '../../public/migrations-media');
const JOBS = [
  { dir: 'evenements', width: 480, quality: 72 },
  { dir: 'photos', width: 800, quality: 72 },
  { dir: 'photos', width: 1600, quality: 74 },
];
const ko = (path) => `${Math.round(statSync(path).size / 1024)} ko`;

for (const { dir, width, quality } of JOBS) {
  for (const file of readdirSync(join(MEDIA, dir))) {
    // Une variante (`-480`, `-800`, `-900`, `-1600`) n'est jamais prise pour un original.
    if (!file.endsWith('.jpg') || /-\d+\.jpg$/.test(file)) continue;
    const source = join(MEDIA, dir, file);
    const out = join(MEDIA, dir, file.replace(/\.jpg$/, `-${width}.jpg`));
    await sharp(source)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true })
      .toFile(out);
    console.log(`${dir}/${file} ${ko(source)} → -${width} : ${ko(out)}`);
  }
}
