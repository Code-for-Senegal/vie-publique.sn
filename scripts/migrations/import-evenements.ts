/**
 * Observatoire des migrations — import des événements VALIDÉS de la chronologie.
 *
 *   npm run migrations:evenements
 *   npm run migrations:evenements -- /chemin/vers/evenements.csv
 *
 * Lit scripts/migrations/source/evenements.csv (modèle : modele-evenements.csv),
 * contenu PUBLIC relu contre les articles cités, et écrit
 * app/assets/data/migrations/evenements.json. Seuls les événements « publie »,
 * datés, situés et sourcés sont affichés (liste blanche : toPublicEvents).
 * Aucune collecte automatique : ce script ne lit qu'un fichier local.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { eventsFromCsv, parseCsv, toPublicEvents } from '../../shared/migrations-editorial.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const OUTPUT = path('../../app/assets/data/migrations/evenements.json');
const SOURCE = process.argv[2] ?? path('./source/evenements.csv');

const registry = JSON.parse(readFileSync(path('./source/lieux.json'), 'utf8'));
const placedKeys = Object.entries({ ...registry.lieux, ...registry.reperes })
  .filter(([, entry]) => (entry as { placement: string }).placement === 'place')
  .map(([key]) => key);

const rows = eventsFromCsv(parseCsv(readFileSync(SOURCE, 'utf8')));
const published = toPublicEvents(rows, placedKeys);

const text = JSON.stringify(rows);
if (/drive\.google|docs\.google/.test(text)) throw new Error('Un lien Drive ou Docs figure dans le lot');
if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) throw new Error('Une adresse e-mail figure dans le lot');
for (const row of rows) {
  const cle = (row.lieu as { cle?: string }).cle;
  if (cle && !placedKeys.includes(cle)) {
    console.warn(`⚠ ${row.id} : repère « ${cle} » absent de lieux.json — événement non placé sur la carte`);
  }
}

const current = JSON.parse(readFileSync(OUTPUT, 'utf8'));
// On n'écrit que les fiches validées : un brouillon ne quitte jamais le fichier source.
const kept = rows.filter((row) => published.some((event) => event.id === row.id));
writeFileSync(OUTPUT, `${JSON.stringify({ _lisezMoi: current._lisezMoi, evenements: kept }, null, 2)}\n`);
console.log(
  `✔ ${published.length} événement(s) publié(s) sur ${rows.length} ligne(s) — ` +
    `${rows.length - published.length} écarté(s) (non validé, sans date, sans lieu qualifié ou sans source).`,
);
