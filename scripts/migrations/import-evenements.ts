/**
 * Observatoire des migrations — import des événements VALIDÉS de la chronologie.
 *
 *   npm run migrations:evenements
 *   npm run migrations:evenements -- /chemin/vers/evenements.csv
 *
 * Lit scripts/migrations/source/evenements.csv (modèle : modele-evenements.csv),
 * contenu PUBLIC relu contre les articles cités, et écrit deux fichiers dans
 * app/assets/data/migrations/ :
 *   - evenements.json            : fiches « publie » — les seules mises en ligne ;
 *   - evenements-brouillons.json : fiches « brouillon » — prévisualisation sur le
 *     serveur de développement uniquement (absentes du build de production).
 * Seuls les événements datés, situés et sourcés sont gardés (liste blanche :
 * toPublicEvents).
 * Aucune collecte automatique : ce script ne lit qu'un fichier local.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { eventsFromCsv, parseCsv, toPublicEvents } from '../../shared/migrations-editorial.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const OUTPUT = path('../../app/assets/data/migrations/evenements.json');
const DRAFTS = path('../../app/assets/data/migrations/evenements-brouillons.json');
const SOURCE = process.argv[2] ?? path('./source/evenements.csv');

const registry = JSON.parse(readFileSync(path('./source/lieux.json'), 'utf8'));
const placedKeys = Object.entries({ ...registry.lieux, ...registry.reperes })
  .filter(([, entry]) => (entry as { placement: string }).placement === 'place')
  .map(([key]) => key);

const rows = eventsFromCsv(parseCsv(readFileSync(SOURCE, 'utf8')));
const published = toPublicEvents(rows, placedKeys);
const all = toPublicEvents(rows, placedKeys, { drafts: true });
const drafts = all.filter((event) => event.brouillon);

const text = JSON.stringify(rows);
if (/drive\.google|docs\.google/.test(text)) throw new Error('Un lien Drive ou Docs figure dans le lot');
if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) throw new Error('Une adresse e-mail figure dans le lot');
for (const row of rows) {
  const cle = (row.lieu as { cle?: string }).cle;
  if (cle && !placedKeys.includes(cle)) {
    console.warn(`⚠ ${row.id} : repère « ${cle} » absent de lieux.json — événement non placé sur la carte`);
  }
}

// Une photo déclarée doit exister : pas d'image cassée, pas de crédit sans fichier.
for (const event of all) {
  for (const photo of [event.photo, ...event.photos]) {
    if (photo && !existsSync(path(`../../public${photo.src}`))) {
      throw new Error(`${event.id} : photo introuvable (${photo.src})`);
    }
  }
}

const write = (file: string, ids: string[]) => {
  const current = JSON.parse(readFileSync(file, 'utf8'));
  const kept = rows.filter((row) => ids.includes(String(row.id)));
  writeFileSync(file, `${JSON.stringify({ _lisezMoi: current._lisezMoi, evenements: kept }, null, 2)}\n`);
};
// Fichier PUBLIC : les seules fiches validées. Les brouillons vont dans un fichier à
// part, chargé uniquement par le serveur de développement (jamais dans le build).
write(OUTPUT, published.map((event) => event.id));
write(DRAFTS, drafts.map((event) => event.id));
console.log(
  `✔ ${published.length} événement(s) publié(s), ${drafts.length} brouillon(s) (développement seulement) ` +
    `sur ${rows.length} ligne(s) — ${rows.length - all.length} écarté(s) (sans date, sans lieu qualifié ou sans source).`,
);
