/**
 * Observatoire des migrations — import reproductible de l'instantané.
 *
 *   npm run migrations:import   # source brute → instantané public
 *   npm run migrations:check    # contrôle l'instantané public existant
 *
 * Entrées (versionnées) :
 *   scripts/migrations/source/annexe-v2.json  export brut du classeur de référence
 *   scripts/migrations/source/lieux.json      placement vérifié des toponymes des cartes OIM
 *   scripts/migrations/source/editorial.json  compléments publics (langue, période, sigles)
 * Sortie :
 *   app/assets/data/migrations/snapshot.json  seul fichier lu par le site
 *
 * Seuls les champs publics sont repris. Le site ne contacte jamais Google Sheets.
 * Exécuté par Node directement (≥ 23.6, types TypeScript retirés à la volée).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AUDIT_LABELS,
  parseAuditStatus,
  validateMigrationsSnapshot,
} from '../../shared/migrations.ts';
import type {
  MigrationsObservation,
  MigrationsSnapshot,
  MigrationsSource,
} from '../../types/migrations.ts';

const path = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const SOURCE = path('./source/annexe-v2.json');
const LIEUX = path('./source/lieux.json');
const EDITORIAL = path('./source/editorial.json');
const COVERS = path('../../public/migrations-media/couvertures/');
const OUTPUT = path('../../app/assets/data/migrations/snapshot.json');

const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

/** Transforme un tableau de lignes en objets, d'après la liste des colonnes. */
function toObjects(columns: string[], rows: unknown[][]): Record<string, unknown>[] {
  return rows.map((row) => Object.fromEntries(columns.map((name, i) => [name, row[i] ?? null])));
}

function build(): MigrationsSnapshot {
  const raw = readJson(SOURCE);
  const editorial = readJson(EDITORIAL);

  const sources: MigrationsSource[] = toObjects(raw.colonnesSources, raw.sources).map((s) => {
    const extra = editorial.sources[s.id as string];
    if (!extra) throw new Error(`editorial.json : source « ${s.id} » sans complément`);
    const url = s.urlOrigine as string;
    const urlDocument = s.urlControle as string | null;
    return {
      id: s.id as string,
      organisme: s.organisme as string,
      groupe: extra.groupe,
      publication: s.publication as string,
      periode: extra.periode ?? null,
      langue: extra.langue ?? null,
      categorie: extra.categorie ?? null,
      nature: extra.nature ?? null,
      recupere: extra.recupere === true,
      // Couverture réelle : seulement pour un document effectivement récupéré.
      couverture:
        extra.recupere === true && existsSync(`${COVERS}${(s.id as string).toLowerCase()}.jpg`)
          ? `/migrations-media/couvertures/${(s.id as string).toLowerCase()}.jpg`
          : null,
      url,
      // Inutile de proposer deux fois le même lien.
      urlDocument: urlDocument && urlDocument !== url.split('#')[0] ? urlDocument : null,
    };
  });

  const observations: MigrationsObservation[] = toObjects(
    raw.colonnesObservations,
    raw.observations,
  ).map((o, i) => {
    const audit = parseAuditStatus(o.audit as string);
    if (!audit) throw new Error(`Observation ${i + 1} : statut d’audit illisible « ${o.audit} »`);
    return {
      vue: o.vue as string,
      indicateur: o.indicateur as string,
      segment: o.segment as string,
      periode: o.periode as string,
      valeur: o.valeur as number | null,
      unite: o.unite as string | null,
      perimetre: o.perimetre as string,
      idSource: o.idSource as string,
      audit,
      auditLibelle: AUDIT_LABELS[audit],
      repere: o.repere as string,
    };
  });

  // Cartes OIM : chaque toponyme transcrit doit avoir une décision de placement.
  const lieux = readJson(LIEUX);
  const cartesOIM = {
    repere: raw.cartesOIM.repere as string,
    attribution: lieux.attribution as string,
    periodes: (raw.cartesOIM.periodes as [string, string, [string, number, number][]][]).map(
      ([idSource, periode, rows]) => ({
        idSource,
        periode,
        lieux: rows.map(([lieu, pirogues, personnes]) => {
          const known = lieux.lieux[lieu];
          if (!known) throw new Error(`lieux.json : toponyme « ${lieu} » sans décision de placement`);
          return {
            lieu,
            nom: known.nom as string,
            pirogues,
            personnes,
            placement: known.placement as 'place' | 'suspendu',
            confiance: known.confiance,
            region: known.region ?? null,
            departement: known.departement ?? null,
            commune: known.commune ?? null,
            references: known.references ?? [],
            note: (known.note as string | null) ?? null,
          };
        }),
      }),
    ),
  };

  const fx = raw.complementFrontex;
  return {
    dateConsolidation: raw.dateConsolidation,
    sources,
    observations,
    frontex: {
      idSource: fx.idSource,
      edition: fx.edition,
      route: fx.route,
      frontiere: fx.frontiere,
      nationalite: fx.nationalite,
      unite: fx.unite,
      repere: `onglet ${fx.onglet}, ligne ${fx.ligne}`,
      mois: fx.moisParAnnee,
      dernierMois: fx.dernierMois,
    },
    cartesOIM,
    sigles: editorial.sigles,
  };
}

const checkOnly = process.argv.includes('--check');
const snapshot: MigrationsSnapshot = checkOnly ? readJson(OUTPUT) : build();
const errors = validateMigrationsSnapshot(snapshot);

if (errors.length) {
  console.error(`✖ Instantané refusé — ${errors.length} anomalie(s) :`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

if (!checkOnly) writeFileSync(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `✔ Instantané ${checkOnly ? 'valide' : 'écrit'} — ${snapshot.observations.length} observations, ` +
    `${snapshot.sources.length} sources, consolidation du ${snapshot.dateConsolidation}.`,
);
