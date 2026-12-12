/**
 * Observatoire des migrations — prépare un LOT À VALIDER à partir du fichier de
 * travail interne (relecture des signalements).
 *
 *   npm run migrations:portraits:preparer -- <fichier-de-travail.csv> <lot-a-valider.csv>
 *
 * Les deux fichiers doivent rester HORS du dépôt : le script refuse d'écrire
 * dedans. Il ne publie rien. Le lot produit a le format de modele-portraits.csv,
 * avec quatre colonnes de travail (`travail_…`) que l'import public ignore :
 *   - aucune fiche n'est validée (`validation = a-valider`) ;
 *   - le nom relevé reste en colonne de travail — `nom_public` est à remplir avec
 *     le nom autorisé par la famille ;
 *   - la situation actuelle n'est jamais déduite d'une ancienne publication ;
 *   - une personne mineure est marquée et vidée de toute identité ;
 *   - une publication de réseau social n'est jamais reprise comme source.
 * Le journaliste complète le lot, puis : npm run migrations:portraits -- <lot.csv>.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fromWorkingSheet,
  parseCsv,
  PORTRAIT_COLUMNS,
  WORK_COLUMNS,
} from '../../shared/migrations-editorial.ts';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage : npm run migrations:portraits:preparer -- <travail.csv> <lot-a-valider.csv>');
  process.exit(1);
}
for (const file of [input, output]) {
  if (!relative(REPO, resolve(file)).startsWith('..')) {
    console.error(`✖ ${file} est dans le dépôt : les données de travail doivent rester en dehors.`);
    process.exit(1);
  }
}

const rows = fromWorkingSheet(parseCsv(readFileSync(input, 'utf8')));
const columns = [...PORTRAIT_COLUMNS, ...WORK_COLUMNS];
const cell = (value: string) => (/[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
writeFileSync(
  output,
  `\uFEFF${[columns.join(';'), ...rows.map((row) => columns.map((c) => cell(row[c] ?? '')).join(';'))].join('\r\n')}\r\n`,
);
const minors = rows.filter((row) => row.mineur === 'oui').length;
console.log(
  `✔ ${rows.length} fiche(s) à valider écrite(s) dans ${output} — aucune n'est publiable en l'état` +
    (minors ? ` ; ${minors} marquée(s) « mineur », sans identité.` : '.'),
);
