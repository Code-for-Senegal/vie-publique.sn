/**
 * Observatoire des migrations — import reproductible de l'instantané.
 *
 *   npm run migrations:import   # source brute → instantané public
 *   npm run migrations:check    # contrôle l'instantané public existant
 *
 * Entrées (versionnées) :
 *   scripts/migrations/source/annexe-v2.json  export brut du classeur de référence
 *   scripts/migrations/source/lieux.json      placement vérifié des toponymes des cartes OIM
 *   scripts/migrations/source/editorial.json  compléments publics (période, sigles) et contenu
 *                                             de la bibliothèque (documents, organismes, glossaire)
 * Sorties :
 *   app/assets/data/migrations/snapshot.json      chiffres + références des sources (tableau de bord)
 *   app/assets/data/migrations/bibliotheque.json  bibliothèque documentaire (/migrations/ressources)
 *
 * Seuls les champs publics sont repris. Le site ne contacte jamais Google Sheets.
 * Exécuté par Node directement (≥ 23.6, types TypeScript retirés à la volée).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AUDIT_LABELS,
  parseAuditStatus,
  slugifyAnchor,
  validateMigrationsLibrary,
  validateMigrationsSnapshot,
} from '../../shared/migrations.ts';
import type {
  MigrationsLibrary,
  MigrationsLibraryDocument,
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
const LIBRARY = path('../../app/assets/data/migrations/bibliotheque.json');
const DASHBOARD = path('../../app/pages/migrations/index.vue');

const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

/** Transforme un tableau de lignes en objets, d'après la liste des colonnes. */
function toObjects(columns: string[], rows: unknown[][]): Record<string, unknown>[] {
  return rows.map((row) => Object.fromEntries(columns.map((name, i) => [name, row[i] ?? null])));
}

function build(): MigrationsSnapshot {
  const raw = readJson(SOURCE);
  const editorial = readJson(EDITORIAL);

  // Sources documentaires ajoutées par la rédaction (elles ne viennent pas du classeur).
  const sourceRows = [
    ...toObjects(raw.colonnesSources, raw.sources),
    ...((editorial.sourcesComplementaires ?? []) as Record<string, unknown>[]),
  ];
  const sources: MigrationsSource[] = sourceRows.map((s) => {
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
      // Nature de la publication : déclarée, jamais déduite de la période.
      typePublication: extra.typePublication ?? null,
      anneeReference: extra.anneeReference ?? null,
      provisoire: extra.provisoire === true,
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
      // Valeurs brutes du fichier, jamais retouchées ; les décisions sont à part.
      mois: fx.moisParAnnee,
      dernierMois: fx.dernierMois,
      statuts: editorial.frontexStatutsMensuels ?? [],
    },
    cartesOIM,
    sigles: editorial.sigles,
  };
}


/**
 * Bibliothèque documentaire : la référence de chaque source, complétée par ses
 * champs documentaires, le catalogue des organismes et le glossaire. Les
 * indicateurs sont DÉRIVÉS des observations : on ne déclare pas à la main ce
 * qu'un document alimente.
 */
function buildLibrary(snapshot: MigrationsSnapshot): MigrationsLibrary {
  const editorial = readJson(EDITORIAL);
  const unique = (values: string[]) => [...new Set(values)];

  const indicatorsOf = (id: string) =>
    unique([
      ...snapshot.observations.filter((o) => o.idSource === id).map((o) => o.indicateur),
      ...(snapshot.frontex.idSource === id
        ? [`Détections mensuelles · nationalité : ${snapshot.frontex.nationalite}`]
        : []),
      ...(snapshot.cartesOIM.periodes.some((p) => p.idSource === id)
        ? ['Lieux de départ (carte du bulletin)']
        : []),
    ]);

  const documents: MigrationsLibraryDocument[] = snapshot.sources.map((source) => {
    const extra = editorial.sources[source.id];
    const cover = `${source.id.toLowerCase()}.jpg`;
    const years: number[] =
      extra.annees ?? Object.keys(snapshot.frontex.mois).map(Number).filter(Number.isFinite);
    return {
      ...source,
      langue: extra.langue ?? null,
      categorie: extra.categorie ?? null,
      nature: extra.nature ?? null,
      description: extra.description ?? null,
      limites: extra.limites ?? null,
      publieLe: extra.publieLe ?? null,
      tri: extra.tri,
      annees: [...years].sort((a, b) => a - b),
      indicateurs: indicatorsOf(source.id),
      recupere: extra.recupere === true,
      // Couverture réelle : seulement pour un document effectivement récupéré.
      couverture:
        extra.recupere === true && existsSync(COVERS + cover)
          ? `/migrations-media/couvertures/${cover}`
          : null,
    };
  });

  return {
    dateConsolidation: snapshot.dateConsolidation,
    documents,
    organismes: editorial.organismes.map((o: Record<string, unknown>) => {
      const own = documents.filter((d) => d.groupe === o.groupe);
      return {
        ...o,
        indicateurs: unique(own.flatMap((d) => d.indicateurs)),
        documents: own.map((d) => d.id),
      };
    }),
    glossaire: editorial.glossaire
      .map((g: { terme: string }) => ({ id: slugifyAnchor(g.terme), ...g }))
      .sort((a: { terme: string }, b: { terme: string }) => a.terme.localeCompare(b.terme, 'fr')),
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

// Décisions éditoriales en cours : rappelées à chaque exécution, pour être réexaminées
// dès que le fichier de l'éditeur change (elles ne se lèvent jamais toutes seules).
for (const flag of snapshot.frontex.statuts ?? []) {
  console.warn(
    `⚠ Frontex ${flag.mois} : « ${flag.statut} » depuis le ${flag.decideLe} (édition du fichier : ${snapshot.frontex.edition}). À réexaminer — ${flag.reexamen}.`,
  );
}

// Bibliothèque : produite du même geste, contrôlée de la même façon.
const library: MigrationsLibrary = checkOnly ? readJson(LIBRARY) : buildLibrary(snapshot);
const libraryErrors = validateMigrationsLibrary(library, snapshot, readFileSync(DASHBOARD, 'utf8'));
if (libraryErrors.length) {
  console.error(`✖ Bibliothèque refusée — ${libraryErrors.length} anomalie(s) :`);
  for (const error of libraryErrors) console.error(`  - ${error}`);
  process.exit(1);
}

if (!checkOnly) {
  writeFileSync(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`);
  writeFileSync(LIBRARY, `${JSON.stringify(library, null, 2)}\n`);
}
console.log(
  `✔ Instantané ${checkOnly ? 'valide' : 'écrit'} — ${snapshot.observations.length} observations, ` +
    `${snapshot.sources.length} sources, consolidation du ${snapshot.dateConsolidation}.`,
);
console.log(
  `✔ Bibliothèque ${checkOnly ? 'valide' : 'écrite'} — ${library.documents.length} documents, ` +
    `${library.organismes.length} organismes, ${library.glossaire.length} entrées de glossaire.`,
);
