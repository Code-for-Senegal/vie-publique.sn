/**
 * Types de l'Observatoire des migrations (`/migrations`).
 * Doc : `docs/modules/migrations/observatoire-migrations.md`.
 *
 * Deux niveaux :
 *  - l'INSTANTANÉ (`MigrationsSnapshot`) : les données telles qu'elles sortent du
 *    classeur de référence, figées dans `app/assets/data/migrations/snapshot.json` ;
 *  - le MODÈLE (`MigrationsModel`) : ce que la page affiche, dérivé de l'instantané
 *    par `buildMigrationsModel()` (`shared/migrations.ts`).
 */

/**
 * Statut d'audit d'une valeur.
 *  - `verifie` : lue dans le document d'origine ;
 *  - `secondaire` : relayée par une source secondaire, à confirmer (encadré attribué) ;
 *  - `officiel-incomplet` : publiée sur un site officiel, rapport complet non obtenu.
 */
export type MigrationsAuditStatus = 'verifie' | 'secondaire' | 'officiel-incomplet';

export interface MigrationsSource {
  id: string;
  /** Organisme tel que cité (ex. « OIM Sénégal / DTM-DAMT »). */
  organisme: string;
  /** Regroupement pour le filtre du répertoire (ex. « OIM »). */
  groupe: string;
  publication: string;
  /** Période couverte par la publication. */
  periode: string | null;
  /** Langue du document, si connue. */
  langue: string | null;
  /** Page d'origine (avec repère de page quand il existe). */
  url: string;
  /** Document de l'éditeur (PDF, fichier), s'il est distinct de la page d'origine. */
  urlDocument: string | null;
}

export interface MigrationsObservation {
  vue: string;
  indicateur: string;
  segment: string;
  periode: string;
  /** `null` = donnée qualitative ou absente — jamais confondue avec zéro. */
  valeur: number | null;
  unite: string | null;
  perimetre: string;
  idSource: string;
  audit: MigrationsAuditStatus;
  /** Libellé public du statut, lisible sans la couleur. */
  auditLibelle: string;
  /** Page du document ou autre repère. */
  repere: string;
}

export interface MigrationsFrontexComplement {
  idSource: string;
  /** Date d'édition du fichier (AAAA-MM-JJ). */
  edition: string;
  route: string;
  frontiere: string;
  nationalite: string;
  unite: string;
  /** Repère dans le fichier d'origine (onglet + ligne). */
  repere: string;
  /** Détections mensuelles, de janvier à décembre, par année. */
  mois: Record<string, number[]>;
}

export interface MigrationsSigle {
  sigle: string;
  definition: string;
}

export interface MigrationsSnapshot {
  /** Date de consolidation du classeur (AAAA-MM-JJ) — distincte des périodes observées. */
  dateConsolidation: string;
  sources: MigrationsSource[];
  observations: MigrationsObservation[];
  frontex: MigrationsFrontexComplement;
  sigles: MigrationsSigle[];
}

// ─── Modèle d'affichage ──────────────────────────────────────────────────────

/** Une valeur affichée, avec l'observation dont elle vient (source, repère, statut). */
export interface MigrationsValue {
  value: number;
  obs: MigrationsObservation;
}

export interface MigrationsYearValue extends MigrationsValue {
  year: number;
}

export interface MigrationsArrivals {
  /** Années COMPLÈTES, par ordre chronologique. */
  years: MigrationsYearValue[];
  latest: MigrationsYearValue | null;
  previous: MigrationsYearValue | null;
  /** Variation de `latest` par rapport à `previous`, en % non arrondi. */
  changePct: number | null;
  /** Cumul partiel à date égale (ex. 1er janvier – 30 novembre). */
  partial: {
    /** Libellé long de la période sans l'année (« du 1er janvier au 30 novembre »). */
    rangeLabel: string;
    persons: MigrationsYearValue[];
    boats: MigrationsYearValue[];
    /** Variation des personnes, dernière année vs précédente, en % non arrondi. */
    changePct: number | null;
  } | null;
}

/** Deux mesures des arrivées de Sénégalais pour une même année — jamais additionnées. */
export interface MigrationsSenegaleseYear {
  year: number;
  /** Ressortissants annoncés par le CILMI (via l'APS). */
  cilmi: MigrationsValue | null;
  /** Détections Frontex sur l'année entière. */
  frontexTotal: number | null;
  /** Détections Frontex de janvier à novembre. */
  frontexJanNov: number | null;
  /** Détections Frontex de décembre. */
  frontexDec: number | null;
}

export interface MigrationsTollPeriod {
  periode: string;
  /** Libellé long (« du 1er janvier au 15 décembre 2024 »). */
  label: string;
  year: number;
  /** Période infra-annuelle (ex. cinq premiers mois) : présentée à part. */
  partial: boolean;
  total: MigrationsValue | null;
  atlantic: MigrationsValue | null;
}

export interface MigrationsShareItem {
  label: string;
  value: number;
  /** Modalité « non renseignée » : en gris, toujours en dernier. */
  unknown: boolean;
  obs: MigrationsObservation;
}

export interface MigrationsDeparturePeriod {
  /** Clé stable pour les filtres et l'URL (ex. `avril-mai-2026`). */
  key: string;
  periode: string;
  persons: MigrationsValue | null;
  boats: MigrationsValue | null;
  nationalities: MigrationsShareItem[];
}

export interface MigrationsSexAgePeriod {
  periode: string;
  /** Segments dans l'ordre de la source (Hommes, Femmes, Enfants). */
  segments: MigrationsShareItem[];
}

export interface MigrationsModel {
  dateConsolidation: string;
  arrivals: MigrationsArrivals;
  senegalese: MigrationsSenegaleseYear[];
  toll: MigrationsTollPeriod[];
  departures: MigrationsDeparturePeriod[];
  sexAge: MigrationsSexAgePeriod[];
  operations: { year: string; arrested: MigrationsValue | null; boats: MigrationsValue | null };
  /** Pays d'embarquement cités (ligne qualitative de la carte). */
  embarkation: { countries: string[]; obs: MigrationsObservation } | null;
  /** Sources effectivement utilisées par la page. */
  sources: MigrationsSource[];
}

/** Une ligne de tableau / d'export CSV sous une figure. */
export interface MigrationsDataRow {
  indicateur: string;
  segment: string;
  periode: string;
  valeur: number | null;
  unite: string | null;
  perimetre: string;
  idSource: string;
  repere: string;
  statut: string;
}

/** Contenus Directus liés (section « Ressources »). */
export interface MigrationsRelatedItem {
  id: number;
  title: string;
  /** Lien interne vers la page du contenu. */
  to: string;
  date: string | null;
  /** Rubrique ou type de document. */
  kind: string;
  cover: string | null;
}

export interface MigrationsRelatedContent {
  articles: MigrationsRelatedItem[];
  documents: MigrationsRelatedItem[];
}
