/**
 * Liens de la navigation principale du site (en-tête `AppHeader`).
 * Partagés par les layouts qui affichent l'en-tête du site (`default`,
 * `fullscreen`, `dashboard`).
 */
export interface MainNavLink {
  label: string;
  to: string;
  icon?: string;
  description?: string;
  photo?: string;
}

export const mainNavLinks: MainNavLink[] = [
  {
    label: 'Accueil',
    icon: 'i-heroicons-home',
    to: '/',
  },
  {
    label: 'Actualités',
    description: 'Communiqués, Annonces, Articles',
    photo: '/unknown_member.webp',
    icon: 'i-heroicons-newspaper',
    to: '/actualites',
  },
  {
    label: 'Assemblée',
    description: "Suivez l'activité parlementaire",
    icon: 'i-heroicons-building-library',
    to: '/assemblee-nationale',
  },
  {
    label: 'Budget',
    description: 'Analyse et suivi du budget sénégalais',
    icon: 'i-heroicons-currency-dollar',
    to: '/budget-senegal',
  },
  {
    label: 'Documents',
    description: 'Journal officiel, Codes, Rapports OFNAC Cour des comptes...',
    icon: 'i-heroicons-rectangle-stack',
    to: '/documents',
  },
  {
    label: 'Menu',
    description: '',
    icon: 'i-heroicons-bars-3',
    to: '/menu',
  },
];
