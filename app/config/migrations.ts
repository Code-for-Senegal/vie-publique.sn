/**
 * Sommaire de l'Observatoire des migrations (`/migrations`).
 * Une seule page longue : chaque entrée est une ancre, dans l'ordre de lecture.
 * Les identifiants sont des fragments d'URL publics — ne pas les renommer.
 */
export interface MigrationsSectionDef {
  id: string;
  numero: string;
  label: string;
}

export const MIGRATIONS_SECTIONS: MigrationsSectionDef[] = [
  { id: 'vue-ensemble', numero: '01', label: 'Vue d’ensemble' },
  { id: 'arrivees', numero: '02', label: 'Arrivées' },
  { id: 'bilan-humain', numero: '03', label: 'Bilan humain' },
  { id: 'profils', numero: '04', label: 'Profils et départs' },
  { id: 'carte', numero: '05', label: 'Carte' },
  { id: 'ressources', numero: '06', label: 'Actualités et documents' },
  { id: 'sources', numero: '07', label: 'Sources et méthode' },
];

/** Section en cours de lecture, partagée entre la page (qui observe) et le layout (qui affiche). */
export const useMigrationsActiveSection = () =>
  useState<string>('migrations-active-section', () => MIGRATIONS_SECTIONS[0]!.id);
