/**
 * Offres de recrutement de l'association — collection Directus `vp_jobs`.
 *
 * ⚠️ `status` et `job_status` ne servent pas à la même chose :
 * - `status`     : visible sur le site ou non (filtre TECHNIQUE, appliqué côté serveur).
 * - `job_status` : l'offre est-elle encore pourvoyable (pilote l'AFFICHAGE).
 *
 * Une offre expirée ou pourvue reste `published` : son URL est déjà indexée, la
 * dépublier produirait un 404. Elle bascule simplement dans la section
 * « postes pourvus ou expirés » via `job_status`.
 */

/** Statut de publication Directus. Seul `published` est exposé au public. */
export type VpJobStatus = 'published' | 'draft' | 'archived';

/** État métier de l'offre. */
export type VpJobState = 'open' | 'closed' | 'filled';

/** Type de contrat. `null` en base tant que le rédacteur ne l'a pas renseigné. */
export type VpJobContractType = 'cdi' | 'cdd' | 'internship' | 'volunteer' | 'service_contract';

/** Périodicité de la rémunération. */
export type VpJobSalaryPeriod = 'hour' | 'day' | 'week' | 'month' | 'year';

/**
 * Offre complète (fiche détail).
 *
 * `null` = champ nullable en base, réellement vide sur des offres en production
 * (ex. `salary_min` sur 3 offres sur 5 : les montants ne sont pas publics).
 * Tout rendu — affichage comme JSON-LD — doit traiter ces cas.
 */
export interface VpJob {
  id: number;
  title: string;
  slug: string;
  job_status: VpJobState;
  /** Liste OUVERTE côté CMS (Journalisme, Communication, Administration, Technique…) : pas de switch exhaustif. */
  category: string | null;
  description: string;
  /** HTML riche produit par les rédacteurs (h2/h3/ul/li/p/strong). */
  content: string;
  contract_type: VpJobContractType | null;
  duration: string | null;
  /** `YYYY-MM-DD` */
  publish_date: string;
  /** `YYYY-MM-DD` */
  deadline: string | null;
  location: string | null;
  remote: boolean;
  city: string | null;
  /** ISO 3166-1 alpha-2 */
  country: string;
  /** Libellé affiché tel quel (ex. « 150 000 à 200 000 FCFA »). */
  salary: string | null;
  salary_min: number | null;
  salary_max: number | null;
  /** ISO 4217 */
  salary_currency: string;
  salary_period: VpJobSalaryPeriod;
  apply_email: string | null;
  apply_url: string | null;
  seo_title: string | null;
  seo_description: string | null;
  date_created: string | null;
  date_updated: string | null;
}

/** Offre allégée pour les listes : `content` exclu (~2-3 Ko par offre, inutile en liste). */
export type VpJobListItem = Omit<VpJob, 'content' | 'date_created' | 'date_updated'>;

/** Réponse de `GET /api/vp-jobs` : groupes déjà constitués côté serveur. */
export interface VpJobsResponse {
  open: VpJobListItem[];
  expired: VpJobListItem[];
  total: number;
}
