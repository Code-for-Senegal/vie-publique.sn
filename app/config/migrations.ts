import { MIGRATIONS_NAME } from '#shared/migrations-seo';

/**
 * Navigation de l'Observatoire des migrations (`/migrations/**`).
 *
 * Trois pages générales, un même habillage :
 *   /migrations              tableau de bord (sept sections en défilement continu)
 *   /migrations/ressources   bibliothèque, catalogue des sources, méthodologie, glossaire
 *   /migrations/visages      annuaire des portraits (+ une fiche par portrait)
 *
 * Les identifiants de section sont des fragments d'URL publics : ne pas les
 * renommer. Une ancre retirée du tableau de bord reste honorée par
 * `MIGRATIONS_LEGACY_ANCHORS`.
 */
export interface MigrationsSectionDef {
  id: string;
  numero: string;
  label: string;
  /** Intitulé court, pour la barre du téléphone (jamais tronqué à 320 px). */
  short?: string;
}

export const MIGRATIONS_PATHS = {
  dashboard: '/migrations',
  resources: '/migrations/ressources',
  faces: '/migrations/visages',
  events: '/migrations/evenements',
} as const;

/**
 * Référencement de la section, ouvert le 16/12/2026. `true` : le tableau de bord, la page
 * Ressources, la chronologie et les fiches d'événement documentées sont indexables — sur
 * l'hôte public de production seulement. Les fiches nominatives restent TOUJOURS en
 * `noindex`. La règle complète est dans `shared/migrations-seo.ts` (`migrationsRobots`) ;
 * `test/unit/migrations/seo.test.ts` empêche tout retour accidentel.
 */
export const MIGRATIONS_INDEXABLE = true;

/**
 * Annuaire des portraits (`/migrations/visages`) : en `noindex` et hors sitemap tant que la
 * rédaction n'a pas arbitré son référencement (noms et photographies de personnes privées).
 * Ne passer à `true` qu'après cette décision, et retirer alors `/migrations/visages` de
 * `sitemap.exclude` (`nuxt.config.ts`). Les fiches, elles, ne changent pas.
 */
export const MIGRATIONS_FACES_INDEXABLE = false;

/**
 * Nom de la plateforme — source UNIQUE (en-tête, pied de page, fils d'Ariane,
 * métadonnées, signature des exports). Forme courte : en-tête sur téléphone.
 * Le tableau de bord actuel couvre la route atlantique vers les Canaries ; le nom
 * laisse la place à d'autres routes (voir « Périmètre » dans la doc du module).
 */
// Déclaré dans `shared/` pour que le serveur (llms.txt) lise la même constante.
export { MIGRATIONS_NAME };
export const MIGRATIONS_NAME_SHORT = 'Observatoire';

/** Périmètre géographique actuel, tel que déclaré dans les données structurées. */
export const MIGRATIONS_SPATIAL_COVERAGE =
  'Sénégal et route atlantique vers les îles Canaries (Espagne)';

/**
 * Gabarit des titres `<title>` de la section : court, signé de la marque du site.
 * Le nom complet de l'Observatoire reste dans l'interface, pas dans les titres.
 */
export const MIGRATIONS_TITLE_TEMPLATE = '%s | Vie Publique';

/**
 * Image d'aperçu des liens partagés (WhatsApp, Facebook, X…) pour toute la section :
 * ouverture du tableau de bord, 1 200 × 630 px. Sans elle, c'est l'image par défaut du
 * site qui apparaît. À refaire si l'ouverture change (voir la doc du module).
 */
export const MIGRATIONS_SHARE_IMAGE = {
  path: '/migrations-media/partage/observatoire-migrations.jpg',
  type: 'image/jpeg',
  width: 1200,
  height: 630,
  alt: `${MIGRATIONS_NAME} : carte de la route atlantique, du Sénégal aux îles Canaries`,
} as const;

/** Sommaire du tableau de bord. */
export const MIGRATIONS_SECTIONS: MigrationsSectionDef[] = [
  { id: 'vue-ensemble', numero: '01', label: 'Vue d’ensemble' },
  { id: 'arrivees', numero: '02', label: 'Arrivées aux Canaries', short: 'Arrivées' },
  { id: 'bilan-humain', numero: '03', label: 'Bilan humain' },
  { id: 'profils', numero: '04', label: 'Qui part du Sénégal ?', short: 'Profils' },
  { id: 'carte', numero: '05', label: 'Carte des départs et des événements', short: 'Carte' },
  { id: 'actualites', numero: '06', label: 'Actualités et chronologie', short: 'Actualités' },
  { id: 'visages', numero: '07', label: 'Les visages du drame', short: 'Portraits' },
];

/** Sommaire de la page « Sources et méthodologie ». */
export const MIGRATIONS_RESOURCE_SECTIONS: MigrationsSectionDef[] = [
  { id: 'documents', numero: '01', label: 'Bibliothèque documentaire', short: 'Documents' },
  { id: 'sources', numero: '02', label: 'Catalogue des sources', short: 'Sources' },
  { id: 'methodologie', numero: '03', label: 'Méthodologie' },
  { id: 'glossaire', numero: '04', label: 'Glossaire et sigles', short: 'Glossaire' },
];

/** Menu « Explorer » : sections statistiques et cartographiques du tableau de bord. */
export const MIGRATIONS_EXPLORE: { id: string; label: string; hint: string }[] = [
  {
    id: 'arrivees',
    label: 'Arrivées aux Canaries',
    hint: 'Évolution annuelle, Sénégalais sur la route',
  },
  { id: 'bilan-humain', label: 'Bilan humain', hint: 'Décès et disparitions documentés' },
  {
    id: 'profils',
    label: 'Qui part du Sénégal ?',
    hint: 'Départs signalés, nationalités, profils',
  },
  {
    id: 'carte',
    label: 'Carte des départs et des événements',
    hint: 'Lieux de départ, événements, route atlantique',
  },
];

/**
 * Anciennes ancres du tableau de bord (V1 à V2.1), désormais sur la page
 * Ressources : `/migrations#sources` → `/migrations/ressources#sources`.
 */
export const MIGRATIONS_LEGACY_ANCHORS: Record<string, string> = {
  ressources: 'documents',
  documents: 'documents',
  sources: 'sources',
  methodologie: 'methodologie',
  glossaire: 'glossaire',
};

/** Anciennes ancres de figures du tableau de bord → figure actuelle. */
export const MIGRATIONS_LEGACY_FIGURES: Record<string, string> = {
  'fig-bilan-humain-partiel': 'fig-bilan-humain-routes',
};

/**
 * Questions de la méthodologie. Chaque identifiant est une ancre STABLE de la page
 * Ressources (`#methode-<id>`), vers laquelle un graphique peut renvoyer.
 */
export const MIGRATIONS_METHODS = [
  { id: 'collecte', question: 'D’où viennent les données ?' },
  { id: 'arrivees-departs', question: 'Comment sont comptabilisés les arrivées et les départs ?' },
  { id: 'detection', question: 'Qu’est-ce qu’une détection Frontex ?' },
  { id: 'ecarts', question: 'Pourquoi les chiffres du CILMI et de Frontex diffèrent-ils ?' },
  { id: 'nationalite', question: 'Nationalité ou pays de départ : quelle différence ?' },
  { id: 'bilan-humain', question: 'Comment sont recensées les personnes mortes ou disparues ?' },
  { id: 'lieux', question: 'Comment sont localisés les départs ?' },
  { id: 'evolutions', question: 'Comment comparer deux périodes ?' },
  { id: 'donnees-manquantes', question: 'Que signifie une donnée absente ?' },
  { id: 'verification', question: 'Comment sont vérifiées les informations publiées ?' },
  { id: 'actualisation', question: 'Quand les données sont-elles mises à jour ?' },
] as const;
export type MigrationsMethodId = (typeof MIGRATIONS_METHODS)[number]['id'];

/**
 * Couleurs des séries d'une répartition (Hommes, Femmes, Enfants), par rang : l'ordre
 * des catégories est celui de la source, la couleur suit la catégorie d'une vue à l'autre.
 */
export const MIGRATIONS_SERIES_COLORS = [
  'var(--obs-data-1)',
  'var(--obs-data-2)',
  'var(--obs-data-3)',
] as const;

/** Vues locales de l'explorateur (paramètre d'URL `vue`). */
export const MIGRATIONS_MAP_VIEWS = [
  { id: 'departs', label: 'Départs au Sénégal', short: 'Départs' },
  { id: 'evenements', label: 'Événements', short: 'Événements' },
  { id: 'route', label: 'Route atlantique', short: 'Route' },
] as const;
/** Vue ouverte quand l'URL n'en demande aucune. */
export const MIGRATIONS_MAP_DEFAULT_VIEW =
  'departs' satisfies (typeof MIGRATIONS_MAP_VIEWS)[number]['id'];
export type MigrationsMapView = (typeof MIGRATIONS_MAP_VIEWS)[number]['id'];

/** Section en cours de lecture, partagée entre la page (qui observe) et le layout (qui affiche). */
export const useMigrationsActiveSection = () =>
  useState<string>('migrations-active-section', () => MIGRATIONS_SECTIONS[0]!.id);

/**
 * Mode de compatibilité, pour un écran dont le navigateur rend mal les effets graphiques :
 * `?compat=1` = rendu simplifié (SVG sans masque, filtre ni animation, hauteurs fixes) ;
 * `?compat=2` = en plus, la carte de l'ouverture devient une image fixe. `?compat=0` le
 * quitte. Lu par le layout au rendu serveur ; l'état suit la navigation dans la section.
 */
export type MigrationsCompat = 'off' | 'simple' | 'image';

export const parseMigrationsCompat = (value: unknown): MigrationsCompat | null => {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === '1') return 'simple';
  if (v === '2') return 'image';
  if (v === '0') return 'off';
  return null;
};

export const useMigrationsCompat = () =>
  useState<MigrationsCompat>('migrations-compat', () => 'off');

/**
 * Image de secours de la carte de l'ouverture : capture de la carte d'origine (mêmes
 * teintes, même cadrage, fondus des bords inclus), produite par
 * `npm run migrations:carte-secours`. À régénérer si la carte de l'ouverture change.
 */
export const MIGRATIONS_HERO_FALLBACK = {
  src: '/migrations-media/carte/ouverture-secours-1400.webp',
  small: '/migrations-media/carte/ouverture-secours-700.webp',
  size: 1400,
} as const;

/** Mode présentation (une figure à la fois) : ouvert depuis l'en-tête, géré par le tableau de bord. */
export const useMigrationsPresenting = () =>
  useState<boolean>('migrations-presenting', () => false);
