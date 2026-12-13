/**
 * Observatoire des migrations — import d'un lot de portraits AUTORISÉ.
 *
 *   npm run migrations:portraits -- /chemin/hors-depot/lot-portraits.csv
 *   npm run migrations:portraits -- --vider        (retire toutes les fiches)
 *   npm run migrations:portraits -- --attribution oui|non
 *                                   (mention du journaliste partenaire, après son accord)
 *
 * Le lot est un CSV au format de scripts/migrations/source/modele-portraits.csv,
 * remis par le journaliste qui coordonne la sélection. Il doit rester HORS du
 * dépôt. Seuls les champs publics des fiches validées sont écrits (liste blanche :
 * toPublicPortraits). Toute autre colonne du lot — contact, preuve d'accord, note —
 * est ignorée. Deux fichiers sortent, pour que chaque page ne charge que son besoin :
 *   app/assets/data/migrations/portraits.json        fiches complètes (page d'une fiche)
 *   app/assets/data/migrations/portraits-index.json  cartes courtes (annuaire, tableau de bord)
 *
 * Retirer une fiche : passer `suspendu` à « oui » (ou supprimer la ligne) dans le
 * lot, puis relancer l'import. Aucune collecte automatique : ce script ne lit
 * qu'un fichier local, jamais un réseau social ni un service en ligne.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  parseCsv,
  toPortraitCard,
  toPublicPortraits,
} from '../../shared/migrations-editorial.ts';
import type { MigrationsPortrait } from '../../types/migrations.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const OUTPUT = path('../../app/assets/data/migrations/portraits.json');
const INDEX = path('../../app/assets/data/migrations/portraits-index.json');
const PHOTOS = path('../../public/migrations-media/portraits/');

const arg = process.argv[2];
if (!arg) {
  console.error('Usage : npm run migrations:portraits -- <lot.csv> | --vider | --attribution oui|non');
  process.exit(1);
}

const current = JSON.parse(readFileSync(OUTPUT, 'utf8'));

/** Écrit les deux fichiers d'un même geste : ils ne peuvent pas diverger. */
function write(portraits: MigrationsPortrait[], attribution: boolean, date: string | null) {
  const head = { attribution: { active: attribution }, dateActualisation: date };
  writeFileSync(
    OUTPUT,
    `${JSON.stringify({ _lisezMoi: current._lisezMoi, ...head, portraits }, null, 2)}\n`,
  );
  writeFileSync(
    INDEX,
    `${JSON.stringify(
      {
        _lisezMoi:
          'Cartes des portraits publiés (annuaire et tableau de bord). Fichier produit par `npm run migrations:portraits` avec portraits.json : ne pas le modifier à la main.',
        ...head,
        portraits: portraits.map(toPortraitCard),
      },
      null,
      2,
    )}\n`,
  );
}

if (arg === '--attribution') {
  const value = process.argv[3];
  if (value !== 'oui' && value !== 'non') {
    console.error('Usage : npm run migrations:portraits -- --attribution oui|non');
    process.exit(1);
  }
  write(current.portraits, value === 'oui', current.dateActualisation ?? null);
  console.log(`✔ Mention du journaliste partenaire : ${value === 'oui' ? 'affichée' : 'masquée'}.`);
  process.exit(0);
}

const rows = arg === '--vider' ? [] : parseCsv(readFileSync(arg, 'utf8'));
const portraits = toPublicPortraits(rows);

for (const portrait of portraits) {
  if (portrait.photo && !existsSync(PHOTOS + portrait.photo.src.split('/').pop())) {
    console.warn(
      `⚠ ${portrait.id} : photo introuvable dans public/migrations-media/portraits/ — fiche publiée sans photo`,
    );
    portrait.photo = null;
  }
}

// La mention du partenaire se règle par `--attribution` : un import la conserve.
write(
  portraits,
  current.attribution?.active === true,
  portraits.length ? new Date().toISOString().slice(0, 10) : null,
);
console.log(
  `✔ ${portraits.length} fiche(s) publiée(s) sur ${rows.length} ligne(s) du lot — ` +
    `${rows.length - portraits.length} écartée(s) (non validée, sans accord, suspendue, mineur ou incomplète).`,
);
