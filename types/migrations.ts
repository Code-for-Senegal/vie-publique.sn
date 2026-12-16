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

import type { StatPeriod, StatPublicationType } from '../shared/migrations-periods';

/**
 * Statut d'audit d'une valeur.
 *  - `verifie` : lue dans le document d'origine ;
 *  - `secondaire` : relayée par une source secondaire, à confirmer (encadré attribué) ;
 *  - `officiel-incomplet` : publiée sur un site officiel, rapport complet non obtenu.
 */
export type MigrationsAuditStatus = 'verifie' | 'secondaire' | 'officiel-incomplet';

/**
 * Référence d'une publication : ce qu'il faut pour CITER une source sous un
 * graphique. Les champs documentaires (description, couverture, catégorie…) vivent
 * dans la bibliothèque (`MigrationsLibraryDocument`), chargée par `/migrations/ressources`.
 */
export interface MigrationsSource {
  id: string;
  /** Organisme tel que cité (ex. « OIM Sénégal / DTM-DAMT »). */
  organisme: string;
  /** Regroupement par organisme producteur (ex. « OIM »). */
  groupe: string;
  publication: string;
  /** Période couverte par la publication. */
  periode: string | null;
  /** Nature de la publication (déclarée dans editorial.json, jamais déduite de la période). */
  typePublication: StatPublicationType | null;
  /** Année de référence d'un rapport annuel, même arrêté avant le 31 décembre. */
  anneeReference: number | null;
  /** Chiffres provisoires (année en cours, bilan intermédiaire). */
  provisoire: boolean;
  /** Page d'origine (avec repère de page quand il existe). */
  url: string;
  /** Document de l'éditeur (PDF, fichier), s'il est distinct de la page d'origine. */
  urlDocument: string | null;
}

// ─── Bibliothèque documentaire (`/migrations/ressources`) ────────────────────
// Fichier `app/assets/data/migrations/bibliotheque.json`, produit par
// `npm run migrations:import`. N'est PAS chargé par le tableau de bord.

/** Un document de la bibliothèque : la référence de la source + ses champs documentaires. */
export interface MigrationsLibraryDocument extends MigrationsSource {
  /** Langue du document, si connue. */
  langue: string | null;
  /** Type de publication (filtre « Catégorie »). */
  categorie: string | null;
  /** Nature des données publiées, en clair. */
  nature: string | null;
  /** Ce que contient le document, en une ou deux phrases. */
  description: string | null;
  /** Limites à connaître avant de citer ce document. */
  limites: string | null;
  /** Date de publication telle qu'attestée (« Décembre 2024 »), sinon `null` : jamais devinée. */
  publieLe: string | null;
  /** Clé de tri AAAA-MM : date de publication si connue, sinon fin de la période couverte. */
  tri: string;
  /** Années couvertes (filtre « Année »). */
  annees: number[];
  /** Indicateurs de l'Observatoire tirés de ce document. */
  indicateurs: string[];
  /** Le document a été effectivement téléchargé et ouvert par la rédaction. */
  recupere: boolean;
  /** Première page du document (image locale), seulement s'il a été récupéré. */
  couverture: string | null;
}

/** Un organisme producteur de données (catalogue des sources). */
export interface MigrationsOrganisation {
  /** Identifiant d'ancre : `/migrations/ressources#source-<id>`. */
  id: string;
  /** Valeur de `groupe` des sources rattachées. */
  groupe: string;
  nom: string;
  sigle: string | null;
  description: string;
  /** Nature des données produites. */
  donnees: string;
  perimetre: string;
  /** Fréquence de publication ; `null` = non connue (jamais supposée). */
  frequence: string | null;
  limites: string;
  site: { libelle: string; url: string };
  /** Indicateurs de l'Observatoire alimentés par cet organisme (dérivés des observations). */
  indicateurs: string[];
  /** Graphiques du tableau de bord alimentés par cet organisme. */
  figures: { ancre: string; libelle: string }[];
  /** Identifiants des documents associés. */
  documents: string[];
}

/** Une entrée du glossaire : sigle ou notion. */
export interface MigrationsGlossaryEntry {
  /** Identifiant d'ancre : `/migrations/ressources#glossaire-<id>`. */
  id: string;
  terme: string;
  /** Développé du sigle (« Organisation internationale pour les migrations »), si c'en est un. */
  developpe: string | null;
  definition: string;
}

export interface MigrationsLibrary {
  dateConsolidation: string;
  documents: MigrationsLibraryDocument[];
  organismes: MigrationsOrganisation[];
  glossaire: MigrationsGlossaryEntry[];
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

/**
 * État d'une valeur. Quatre cas à ne jamais confondre :
 *   - `observe`      : valeur publiée et retenue (un zéro observé en fait partie) ;
 *   - `provisoire`   : valeur publiée, retenue, mais annoncée comme révisable ;
 *   - `a_confirmer`  : valeur publiée mais contredite ou douteuse — conservée dans
 *                      les données, NON affichée ni additionnée tant qu'elle n'est pas confirmée ;
 *   - `indisponible` : aucune valeur publiée.
 */
export type MigrationsValueStatus = 'observe' | 'provisoire' | 'a_confirmer' | 'indisponible';

/**
 * Décision éditoriale sur UN mois d'une série, saisie dans `editorial.json`
 * (jamais déduite : un zéro n'est pas mis en doute automatiquement). La valeur
 * brute reste intacte dans `mois`.
 */
export interface MigrationsMonthFlag {
  /** Mois concerné (AAAA-MM). */
  mois: string;
  statut: Exclude<MigrationsValueStatus, 'observe'>;
  /** Raison, publiable. */
  motif: string;
  /** Sources qui fondent la décision (identifiants du catalogue). */
  references: string[];
  /** Date de la décision (AAAA-MM-JJ). */
  decideLe: string;
  /** Quand la décision doit être réexaminée. */
  reexamen: string;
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
  /** Décisions éditoriales mois par mois (valeurs brutes inchangées dans `mois`). */
  statuts: MigrationsMonthFlag[];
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
  /**
   * Confiance de la géolocalisation : `elevee` (correspondance unique, graphie attestée),
   * `moyenne` (repère « localisation probable »), `faible` (non placé).
   */
  confiance: MigrationsGeoConfidence;
  region: string | null;
  departement: string | null;
  commune: string | null;
  /** Sources de géolocalisation (référentiels ouverts), en clair. */
  references: string[];
  note: string | null;
}

export type MigrationsGeoConfidence = 'elevee' | 'moyenne' | 'faible';

/** Un lieu de départ cumulé sur plusieurs bulletins compatibles (périodes disjointes). */
export interface MigrationsPlaceTotal extends MigrationsPlace {
  /** Détail par période, dans l'ordre chronologique. */
  parPeriode: { periode: string; idSource: string; pirogues: number; personnes: number }[];
}

/** Part des personnes (ou embarcations) recensées que la carte représente. */
export interface MigrationsCoverage {
  total: number;
  /** Lieux placés avec une confiance élevée. */
  confirme: number;
  /** Lieux placés avec une confiance moyenne (« localisation probable »). */
  probable: number;
  /** Lieux non placés : comptés dans le total, absents de la carte. */
  nonPlace: number;
}

/** Chiffres clés de l'ouverture pour une période au choix. */
export interface MigrationsHeadline {
  /** Clé d'URL (`2026`, `2025`…). */
  key: string;
  year: number;
  /** Année en cours : cumuls partiels, périodes différentes selon l'organisme. */
  provisional: boolean;
  arrivals: MigrationsHeadlineFigure | null;
  toll: MigrationsHeadlineFigure | null;
  /** Évolution des arrivées par rapport à la période COMPARABLE (jamais partiel vs complet). */
  change: { pct: number; basis: string } | null;
  /** Pourquoi l'évolution n'est pas calculée, le cas échéant. */
  changeMissing: string | null;
  /** Embarcations arrivées sur la même période que `arrivals`, si publiées. */
  boats: number | null;
}

export interface MigrationsHeadlineFigure {
  value: number;
  /** Période couverte, en clair (« du 1er janvier au 30 novembre 2026 », « année complète »). */
  periode: string;
  /** Période à afficher près du chiffre (« Année 2025 », « Bilan annuel 2025 », « Janv. – nov. 2026 »). */
  periodeCourte: string;
  /** Organisme, en clair. */
  source: string;
  idSource: string;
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
  /** Libellé long (« du 1er janvier au 15 décembre 2024 ») : méthodologie, sources. */
  label: string;
  /** Libellé d'affichage (« 2024 », « Janv. – mai 2026 ») : titres, axes, légendes. */
  shortLabel: string;
  /** Période lue : année de référence, type de publication, bornes, statut. */
  period: StatPeriod;
  year: number;
  /** Bilan intermédiaire (ex. cinq premiers mois) : présenté à part des bilans annuels. */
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
  /**
   * 12 cases : valeur RETENUE (zéro observé compris) ou `null` si le mois n'est pas
   * publié ou si sa valeur est à confirmer. Voir `statuses` pour distinguer.
   */
  months: (number | null)[];
  /** État de chacun des 12 mois. */
  statuses: MigrationsValueStatus[];
  /** Somme des valeurs retenues. */
  total: number;
  /** Les 12 mois ont une valeur retenue. */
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
    /** Dernier mois dont la valeur est RETENUE, en clair (« septembre 2026 »). */
    lastMonthLabel: string;
  };
  /** Chiffres clés de l'ouverture, de la période la plus récente à la plus ancienne. */
  headlines: MigrationsHeadline[];
  /** Cumul des lieux de départ sur les bulletins compatibles, et périodes retenues. */
  placesCumul: {
    periodes: string[];
    persons: number;
    boats: number;
    places: MigrationsPlaceTotal[];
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
  /** Début du texte, nettoyé (articles seulement). */
  excerpt: string | null;
}

export interface MigrationsRelatedContent {
  articles: MigrationsRelatedItem[];
  documents: MigrationsRelatedItem[];
}

/**
 * Photographie éditoriale. Aucune image n'est publiée sans crédit ni texte
 * alternatif ; une image générée n'est jamais présentée comme un fait réel.
 */
export interface MigrationsPhoto {
  /** Chemin public (`/migrations-media/photos/…`), adresse complète ou identifiant de fichier du CMS. */
  src: string;
  alt: string;
  credit: string;
  legende?: string | null;
  /** Publication ou fonds d'où vient l'image, et son adresse. */
  source?: string | null;
  sourceUrl?: string | null;
  width?: number | null;
  height?: number | null;
}

// ─── Contenus éditoriaux : événements et portraits (V2) ──────────────────────
// Seuls les champs PUBLICS figurent ici. Les données de travail (contacts des
// familles, preuves d'accord, notes) n'ont pas de type : elles ne doivent jamais
// entrer dans le dépôt ni dans un fichier servi au navigateur.

/** Ce que désigne le lieu rattaché à un événement. */
/**
 * À ne jamais confondre : lieu de départ, lieu des dernières nouvelles, lieu de
 * l'incident (ou du secours), localité de résidence des personnes concernées.
 */
export type MigrationsPlaceNature = 'depart' | 'dernieres-nouvelles' | 'incident' | 'residence';

export type MigrationsFigureStatus = 'confirme' | 'provisoire' | 'inconnu';

export interface MigrationsEventFigure {
  /** Rôle du chiffre (ordre et libellé d'affichage stables). */
  cle: 'embarcations' | 'a-bord' | 'secourus' | 'deces' | 'disparus' | 'autre';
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

export interface MigrationsEventPhoto {
  src: string;
  credit: string;
  alt: string;
  legende: string | null;
  /**
   * `true` : l'image montre le LIEU, pas l'événement. La mention « Photo
   * d'illustration » est alors toujours affichée avec le crédit.
   */
  illustration: boolean;
  /** Fonds d'où vient l'image et sa licence (« Wikimedia Commons, CC BY-SA 4.0 »), et son adresse. */
  source: string | null;
  sourceUrl: string | null;
}

export interface MigrationsEventVideo {
  titre: string;
  /** Identifiant YouTube : la vidéo n'est chargée qu'au clic. */
  youtubeId: string;
  url: string;
}

export interface MigrationsEvent {
  id: string;
  /** Adresse stable de la fiche : `/migrations/evenements/<slug>`. */
  slug: string;
  /**
   * `true` : fiche non validée par la rédaction. N'existe que sur le serveur de
   * développement (prévisualisation) : jamais dans le fichier public ni dans le build.
   */
  brouillon: boolean;
  titre: string;
  /** Nature du fait, en clair (« Naufrage », « Secours en mer »…). */
  type: string | null;
  resume: string;
  /** Récit documenté, en paragraphes (facultatif : le résumé suffit pour un fait bref). */
  recitTexte: string[];
  /** Date du fait (AAAA-MM-JJ) : sert au classement. */
  dateFait: string;
  /** Précision en clair quand la date est une période ou une attribution. */
  dateLibelle: string | null;
  /** Date du dernier bilan vérifié. */
  dateMaj: string;
  /** Date de première publication de la fiche (AAAA-MM-JJ). */
  datePublication: string | null;
  /** À qui le bilan est attribué (autorité, média). */
  attribution: string | null;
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
  photo: MigrationsEventPhoto | null;
  /** Photographies supplémentaires de la fiche. */
  photos: MigrationsEventPhoto[];
  videos: MigrationsEventVideo[];
  /** Articles de Vie-Publique.sn sur le même fait : ils gardent leur adresse d'origine. */
  articles: { titre: string; to: string }[];
  /** Identifiants d'événements liés (même embarcation, même localité…). */
  lies: string[];
  /** Lien interne vers un récit publié, s'il existe. */
  recit: string | null;
  aLaUne: boolean;
}

/**
 * `signale` = signalement repris tel quel, daté : la personne a été signalée sans
 * nouvelles à une date donnée, sans que sa situation d'aujourd'hui soit affirmée.
 */
export type MigrationsPortraitStatus = 'disparu' | 'decede' | 'retrouve' | 'signale';
/**
 * Situation d'une fiche : vérifiée (publique) ou `a-verifier` — valeur réservée à la
 * prévisualisation privée locale, jamais acceptée par `toPublicPortraits`.
 */
export type MigrationsPortraitSituation = MigrationsPortraitStatus | 'a-verifier';

export type MigrationsPortraitLinkType = 'publication' | 'reportage' | 'article' | 'video';

export interface MigrationsPortraitLink {
  /** `publication` = publication d'origine du journaliste ; `video` = témoignage filmé. */
  type: MigrationsPortraitLinkType;
  titre: string;
  media: string | null;
  url: string;
}

export interface MigrationsPortrait {
  id: string;
  /** Adresse de la fiche : /migrations/visages/<slug>. */
  slug: string;
  /** Nom d'affichage autorisé par la famille. */
  nomPublic: string;
  /** Une disparition n'est pas un décès : le statut est toujours explicite. */
  statut: MigrationsPortraitSituation;
  /** Âge au moment du signalement, tel que validé (« 35 ans », « la vingtaine »). */
  age: string | null;
  /** Date ou année des dernières nouvelles, telle que validée (« 2024 », « mars 2025 »). Vide si inconnue. */
  dernieresNouvelles: string;
  /** Mois du signalement public (« octobre 2024 ») — requis pour le statut `signale`. */
  signalement: string | null;
  annee: number | null;
  /** Localité d'ORIGINE (résidence), seulement si validée — distincte du lieu de départ. */
  localite: string | null;
  /** Date du départ, telle que validée. */
  departDate: string | null;
  /** Localité du DÉPART, seulement si validée. */
  departLieu: string | null;
  /** Récit validé ; vide quand aucun n'a été rédigé (la fiche ne montre alors que les faits). */
  recit: string;
  /** Fil des informations disponibles, du plus ancien au plus récent. */
  chronologie: { date: string; texte: string }[];
  photo: { src: string; credit: string } | null;
  /** Témoignages vidéo, reportages, publications d'origine, articles complémentaires. */
  liens: MigrationsPortraitLink[];
  sourcePublique: { titre: string; url: string } | null;
  /** Date de dernière vérification (AAAA-MM-JJ). */
  miseAJour: string;
  evenementId: string | null;
}

/**
 * Carte d'un portrait : ce qu'il faut pour la galerie, l'annuaire et les renvois
 * (carte, chronologie). Ni récit, ni chronologie, ni liens : ceux-ci ne sont
 * chargés que par la fiche.
 */
export type MigrationsPortraitCard = Pick<
  MigrationsPortrait,
  | 'id'
  | 'slug'
  | 'nomPublic'
  | 'statut'
  | 'age'
  | 'dernieresNouvelles'
  | 'signalement'
  | 'annee'
  | 'localite'
  | 'departLieu'
  | 'photo'
  | 'evenementId'
>;

/** Entrée de la sélection éditoriale du bandeau des visages (`visages-accueil.json`). */
export interface MigrationsFeaturedChoice {
  slug: string;
  /** Prénom d'affichage court, saisi à la main (prénoms composés entiers). */
  prenom?: string;
  /** Position du recadrage (`object-position`), si le visage n'est pas en haut de l'image. */
  cadrage?: string;
}

/** Portrait du bandeau des visages : le strict nécessaire pour une vignette et son lien. */
export interface MigrationsFeaturedPortrait {
  slug: string;
  /** Nom complet : nom accessible du lien et texte alternatif. */
  nomPublic: string;
  /** Prénom d'affichage ; à défaut, le nom public complet (jamais découpé automatiquement). */
  prenom: string;
  /** Âge, seulement s'il est court (« 35 ans ») ; `null` pour « la trentaine ». */
  age: string | null;
  src: string;
  /** Vignette allégée (`<slug>-360.jpg`), pour les photographies de la section. */
  mini: string | null;
  cadrage: string;
}
