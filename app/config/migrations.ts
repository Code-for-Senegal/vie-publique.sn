/**
 * Navigation de l'Observatoire des migrations (`/migrations`).
 * Une seule page longue : chaque entrée est une ancre, dans l'ordre de lecture.
 * Les identifiants sont des fragments d'URL publics — ne pas les renommer
 * (les sept ancres de la V1 sont conservées ; `actualites` et `visages` s'ajoutent).
 */
export interface MigrationsSectionDef {
  id: string;
  numero: string;
  label: string;
}

export const MIGRATIONS_SECTIONS: MigrationsSectionDef[] = [
  { id: 'vue-ensemble', numero: '01', label: 'Vue d’ensemble' },
  { id: 'arrivees', numero: '02', label: 'Arrivées aux Canaries' },
  { id: 'bilan-humain', numero: '03', label: 'Bilan humain' },
  { id: 'profils', numero: '04', label: 'Qui part du Sénégal ?' },
  { id: 'carte', numero: '05', label: 'Explorer les territoires' },
  { id: 'actualites', numero: '06', label: 'Actualités et chronologie' },
  { id: 'visages', numero: '07', label: 'Les visages du drame' },
  { id: 'ressources', numero: '08', label: 'Dossiers et documents' },
  { id: 'sources', numero: '09', label: 'Sources et méthode' },
];

/**
 * Entrées principales de l'en-tête. Chacune mène à une section de CETTE page
 * (pas de sous-page) et reste allumée tant qu'on lit l'une de ses sections.
 */
export const MIGRATIONS_MAIN_NAV: { label: string; to: string; sections: string[] }[] = [
  { label: 'Tableau de bord', to: 'arrivees', sections: ['arrivees', 'bilan-humain', 'profils'] },
  { label: 'Explorer', to: 'carte', sections: ['carte'] },
  { label: 'Actualités', to: 'actualites', sections: ['actualites'] },
  { label: 'Les visages du drame', to: 'visages', sections: ['visages'] },
  { label: 'Documents', to: 'ressources', sections: ['ressources', 'sources'] },
];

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

/** Mode présentation (une figure à la fois) : ouvert depuis l'en-tête, géré par la page. */
export const useMigrationsPresenting = () =>
  useState<boolean>('migrations-presenting', () => false);
