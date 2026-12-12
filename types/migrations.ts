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
  /**
   * Détections mensuelles par année, de janvier à décembre, LIMITÉES AUX MOIS
   * PUBLIÉS : la dernière année peut compter moins de 12 valeurs. Un zéro est une
   * valeur publiée ; un mois absent n'est pas un zéro.
   */
  mois: Record<string, number[]>;
  /** Dernier mois publié (AAAA-MM). */
  dernierMois: string;
}

/** Un lieu de départ transcrit de la carte d'un bulletin OIM. */
export interface MigrationsPlace {
  /** Toponyme tel que transcrit de la carte. */
  lieu: string;
  /** Nom affiché. */
  nom: string;
  pirogues: number;
  personnes: number;
  /** `suspendu` : toponyme non identifié avec certitude → tableau seulement, pas de repère. */
  placement: 'place' | 'suspendu';
  note: string | null;
}

export interface MigrationsPlacesPeriod {
  idSource: string;
  periode: string;
  lieux: MigrationsPlace[];
}

export interface MigrationsPlacesMaps {
  /** Repère dans les bulletins (ex. « Carte 1, page 1 de chaque bulletin »). */
  repere: string;
  /** Attribution des positions géographiques. */
  attribution: string;
  periodes: MigrationsPlacesPeriod[];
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
  /** Ventilation géographique des départs signalés (elle détaille les totaux, sans s'y ajouter). */
  cartesOIM: MigrationsPlacesMaps;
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
  /** Autres routes vers l'Espagne = total − route atlantique (calculé, jamais publié tel quel). */
  others: number | null;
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
  idSource: string;
  persons: number | null;
  boats: number | null;
  /**
   * `true` : le bulletin ne publie pas de total dans l'instantané ; les valeurs
   * sont la somme des lieux de sa carte.
   */
  totalsFromMap: boolean;
  /** Lignes d'origine des totaux (tableau, CSV, source). */
  rows: MigrationsDataRow[];
  /** Vide si aucune ventilation cohérente n'est publiée pour la période. */
  nationalities: MigrationsShareItem[];
  /** Hommes / femmes / enfants de la même période, si publiés. */
  sexAge: MigrationsShareItem[];
  places: MigrationsPlace[];
}

export interface MigrationsFrontexYear {
  year: number;
  /** 12 cases : valeur publiée (zéro compris) ou `null` si le mois n'est pas publié. */
  months: (number | null)[];
  total: number;
  /** Les 12 mois sont publiés. */
  complete: boolean;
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
  frontex: {
    years: MigrationsFrontexYear[];
    /** Plus forte valeur mensuelle de la série (échelle commune). */
    max: number;
    /** Dernier mois publié, en clair (« octobre 2026 »). */
    lastMonthLabel: string;
  };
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

// ─── Contenus éditoriaux : événements et portraits (V2) ──────────────────────
// Seuls les champs PUBLICS figurent ici. Les données de travail (contacts des
// familles, preuves d'accord, notes) n'ont pas de type : elles ne doivent jamais
// entrer dans le dépôt ni dans un fichier servi au navigateur.

/** Ce que désigne le lieu rattaché à un événement. */
export type MigrationsPlaceNature = 'depart' | 'dernieres-nouvelles' | 'incident';

export type MigrationsFigureStatus = 'confirme' | 'provisoire' | 'inconnu';

export interface MigrationsEventFigure {
  libelle: string;
  /** `null` = inconnu. Jamais déduit par soustraction. */
  valeur: number | null;
  statut: MigrationsFigureStatus;
}

export interface MigrationsEventSource {
  titre: string;
  media: string;
  url: string;
  date: string | null;
}

/** Révision d'un bilan : l'ancien chiffre reste visible, daté et sourcé. */
export interface MigrationsEventRevision {
  date: string;
  libelle: string;
  valeur: number | null;
  source: string;
}

export interface MigrationsEvent {
  id: string;
  titre: string;
  resume: string;
  /** Date du fait (AAAA-MM-JJ). */
  dateFait: string;
  dateMaj: string;
  lieu: {
    nom: string;
    nature: MigrationsPlaceNature;
    /** Clé d'un lieu PLACÉ de lieux.json ; absent = pas de position publique fiable. */
    cle: string | null;
  };
  chiffres: MigrationsEventFigure[];
  revisions: MigrationsEventRevision[];
  /** Articles qui couvrent l'événement (un événement ≠ un article). */
  sources: MigrationsEventSource[];
  photo: { src: string; credit: string; alt: string } | null;
  /** Lien interne vers un récit publié, s'il existe. */
  recit: string | null;
  aLaUne: boolean;
}

export type MigrationsPortraitStatus = 'disparu' | 'decede';

export interface MigrationsPortrait {
  id: string;
  /** Nom d'affichage autorisé par la famille. */
  nomPublic: string;
  /** Une disparition n'est pas un décès : le statut est toujours explicite. */
  statut: MigrationsPortraitStatus;
  /** Date ou année des dernières nouvelles, telle que validée (« 2024 », « mars 2025 »). */
  dernieresNouvelles: string;
  annee: number | null;
  /** Localité générale, seulement si validée. */
  localite: string | null;
  recit: string;
  photo: { src: string; credit: string } | null;
  sourcePublique: { titre: string; url: string } | null;
  miseAJour: string;
  evenementId: string | null;
}
