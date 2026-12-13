import type { VpJobContractType, VpJobSalaryPeriod, VpJobState } from '~~/types/vp-job';

/**
 * Libellés et correspondances des offres de recrutement (`vp_jobs`).
 *
 * Les clés sont celles STOCKÉES en base (pas les libellés de l'admin Directus).
 * `category` est une liste OUVERTE côté CMS (Journalisme, Communication,
 * Administration, Technique, Partenariats…) : son libellé s'affiche tel quel sur
 * la fiche, et `categoryIcon` prévoit une icône par défaut pour toute valeur inconnue.
 */

/** Badge d'état : `closed` (date limite passée) et `filled` (poste pourvu) sont distincts. */
export const jobStateLabel: Record<VpJobState, string> = {
  open: 'Ouvert',
  closed: 'Expiré',
  filled: 'Pourvu',
};

export const contractTypeLabel: Record<VpJobContractType, string> = {
  cdi: 'CDI',
  cdd: 'CDD',
  internship: 'Stage',
  volunteer: 'Bénévolat',
  service_contract: 'Prestation de service',
};

/**
 * `contract_type` → `JobPosting.employmentType` (énumération Google).
 * Toute clé absente ⇒ propriété omise du JSON-LD (jamais émise à `null`,
 * ce qui invaliderait le balisage).
 */
export const employmentTypeMap: Record<VpJobContractType, string> = {
  cdi: 'FULL_TIME',
  cdd: 'TEMPORARY',
  internship: 'INTERN',
  volunteer: 'VOLUNTEER',
  service_contract: 'CONTRACTOR',
};

/** `salary_period` → `QuantitativeValue.unitText` (énumération Google). */
export const salaryUnitTextMap: Record<VpJobSalaryPeriod, string> = {
  hour: 'HOUR',
  day: 'DAY',
  week: 'WEEK',
  month: 'MONTH',
  year: 'YEAR',
};

/** En dessous de ce délai, l'échéance est mise en avant (« Plus que 3 jours »). */
const DEADLINE_SOON_DAYS = 7;

/**
 * Mention d'urgence d'une offre ouverte, ou `null` si l'échéance est lointaine,
 * absente ou passée. Calcul en jours UTC (= heure de Dakar), jour limite inclus :
 * même règle que `withEffectiveJobState` côté serveur.
 */
export function deadlineHint(deadline: string | null): string | null {
  if (!deadline) return null;
  const today = new Date().toISOString().slice(0, 10);
  const days = Math.round((Date.parse(deadline.slice(0, 10)) - Date.parse(today)) / 86_400_000);
  if (Number.isNaN(days) || days < 0 || days > DEADLINE_SOON_DAYS) return null;
  if (days === 0) return 'Dernier jour';
  return days === 1 ? "Plus qu'un jour" : `Plus que ${days} jours`;
}

const categoryIcons: Record<string, string> = {
  technique: 'i-heroicons-code-bracket',
  administration: 'i-heroicons-clipboard-document-list',
  partenariats: 'i-heroicons-user-group',
  communication: 'i-heroicons-megaphone',
  journalisme: 'i-heroicons-newspaper',
};

/** Icône d'une catégorie dans la liste des offres (mallette si vide ou inconnue). */
export const categoryIcon = (category: string | null): string =>
  categoryIcons[category?.trim().toLowerCase() ?? ''] ?? 'i-heroicons-briefcase';
