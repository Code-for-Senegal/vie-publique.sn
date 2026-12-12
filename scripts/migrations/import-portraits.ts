/**
 * Observatoire des migrations — import d'un lot de portraits AUTORISÉ.
 *
 *   npm run migrations:portraits -- /chemin/hors-depot/lot-portraits.csv
 *   npm run migrations:portraits -- --vider        (retire toutes les fiches)
 *
 * Le lot est un CSV au format de scripts/migrations/source/modele-portraits.csv,
 * remis par le journaliste qui coordonne la sélection. Il doit rester HORS du
 * dépôt. Seuls les champs publics des fiches validées sont écrits dans
 * app/assets/data/migrations/portraits.json (liste blanche : toPublicPortraits).
 * Toute autre colonne du lot — contact, preuve d'accord, note — est ignorée.
 *
 * Retirer une fiche : passer `suspendu` à « oui » (ou supprimer la ligne) dans le
 * lot, puis relancer l'import. Aucune collecte automatique : ce script ne lit
 * qu'un fichier local, jamais un réseau social ni un service en ligne.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCsv, toPublicPortraits } from '../../shared/migrations-editorial.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const OUTPUT = path('../../app/assets/data/migrations/portraits.json');
const PHOTOS = path('../../public/migrations-media/portraits/');

const arg = process.argv[2];
if (!arg) {
  console.error('Usage : npm run migrations:portraits -- <lot.csv> | --vider');
  process.exit(1);
}

const rows = arg === '--vider' ? [] : parseCsv(readFileSync(arg, 'utf8'));
const portraits = toPublicPortraits(rows);

for (const portrait of portraits) {
  if (portrait.photo && !existsSync(PHOTOS + portrait.photo.src.split('/').pop())) {
    console.warn(`⚠ ${portrait.id} : photo introuvable dans public/migrations-media/portraits/ — fiche publiée sans photo`);
    portrait.photo = null;
  }
}

const current = JSON.parse(readFileSync(OUTPUT, 'utf8'));
// `attribution` (mention du partenaire) se règle à la main dans le fichier : on la conserve.
writeFileSync(OUTPUT, `${JSON.stringify({ ...current, portraits }, null, 2)}\n`);
console.log(
  `✔ ${portraits.length} fiche(s) publiée(s) sur ${rows.length} ligne(s) du lot — ` +
    `${rows.length - portraits.length} écartée(s) (non validée, sans accord, suspendue, mineur ou incomplète).`,
);
