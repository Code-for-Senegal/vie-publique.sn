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
}

export const MIGRATIONS_PATHS = {
  dashboard: '/migrations',
  resources: '/migrations/ressources',
  faces: '/migrations/visages',
} as const;

/**
 * Référencement de la section. `false` pendant le développement : toutes les pages
 * sont en `noindex`. À passer à `true` au lancement (avec `sitemap.exclude`, voir la
 * doc du module). Les fiches nominatives, elles, restent TOUJOURS en `noindex`.
 */
export const MIGRATIONS_INDEXABLE = false;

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
  alt: 'Observatoire des migrations : carte de la route atlantique, du Sénégal aux îles Canaries',
} as const;

/** Sommaire du tableau de bord. */
export const MIGRATIONS_SECTIONS: MigrationsSectionDef[] = [
  { id: 'vue-ensemble', numero: '01', label: 'Vue d’ensemble' },
  { id: 'arrivees', numero: '02', label: 'Arrivées aux Canaries' },
  { id: 'bilan-humain', numero: '03', label: 'Bilan humain' },
  { id: 'profils', numero: '04', label: 'Qui part du Sénégal ?' },
  { id: 'carte', numero: '05', label: 'Explorer les territoires' },
  { id: 'actualites', numero: '06', label: 'Actualités et chronologie' },
  { id: 'visages', numero: '07', label: 'Les visages du drame' },
];

/** Sommaire de la page « Sources et méthodologie ». */
export const MIGRATIONS_RESOURCE_SECTIONS: MigrationsSectionDef[] = [
  { id: 'documents', numero: '01', label: 'Bibliothèque documentaire' },
  { id: 'sources', numero: '02', label: 'Catalogue des sources' },
  { id: 'methodologie', numero: '03', label: 'Méthodologie' },
  { id: 'glossaire', numero: '04', label: 'Glossaire et sigles' },
];

/** Menu « Explorer » : sections statistiques et cartographiques du tableau de bord. */
export const MIGRATIONS_EXPLORE: { id: string; label: string; hint: string }[] = [
  {
    id: 'arrivees',
    label: 'Arrivées aux Canaries',
    hint: 'Années complètes, cumul à date, focus Sénégal',
  },
  { id: 'bilan-humain', label: 'Bilan humain', hint: 'Décès et disparitions documentés' },
  {
    id: 'profils',
    label: 'Qui part du Sénégal ?',
    hint: 'Départs signalés, nationalités, profils',
  },
  {
    id: 'carte',
    label: 'Explorer les territoires',
    hint: 'Route atlantique, lieux de départ, événements',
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

/**
 * Questions de la méthodologie. Chaque identifiant est une ancre STABLE de la page
 * Ressources (`#methode-<id>`), vers laquelle un graphique peut renvoyer.
 */
export const MIGRATIONS_METHODS = [
  { id: 'collecte', question: 'Comment les données sont-elles collectées ?' },
  { id: 'verification', question: 'Comment sont-elles vérifiées ?' },
  { id: 'arrivees-departs', question: 'Quelle différence entre arrivée, départ et interception ?' },
  { id: 'nationalite', question: 'Quelle différence entre nationalité et pays de départ ?' },
  { id: 'bilan-humain', question: 'Comment sont comptabilisés les décès et disparitions ?' },
  { id: 'ecarts', question: 'Pourquoi les chiffres diffèrent-ils selon les organismes ?' },
  { id: 'evolutions', question: 'Comment sont calculées les évolutions ?' },
  { id: 'donnees-manquantes', question: 'Comment sont traitées les données manquantes ?' },
  { id: 'lieux', question: 'Comment sont géolocalisés les lieux de départ ?' },
  { id: 'actualisation', question: 'À quelle fréquence les données sont-elles actualisées ?' },
] as const;
export type MigrationsMethodId = (typeof MIGRATIONS_METHODS)[number]['id'];

/** Vues locales de l'explorateur (paramètre d'URL `vue`). */
export const MIGRATIONS_MAP_VIEWS = [
  { id: 'route', label: 'Route atlantique' },
  { id: 'departs', label: 'Départs au Sénégal' },
  { id: 'evenements', label: 'Événements' },
] as const;
export type MigrationsMapView = (typeof MIGRATIONS_MAP_VIEWS)[number]['id'];

/** Section en cours de lecture, partagée entre la page (qui observe) et le layout (qui affiche). */
export const useMigrationsActiveSection = () =>
  useState<string>('migrations-active-section', () => MIGRATIONS_SECTIONS[0]!.id);

/** Mode présentation (une figure à la fois) : ouvert depuis l'en-tête, géré par le tableau de bord. */
export const useMigrationsPresenting = () =>
  useState<boolean>('migrations-presenting', () => false);
