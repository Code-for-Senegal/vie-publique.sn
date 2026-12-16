import { readItems } from '@directus/sdk';
import type { VpJobListItem, VpJobsResponse } from '~~/types/vp-job';

/** Champs de liste : `content` volontairement exclu (~2-3 Ko par offre, inutile ici). */
const LIST_FIELDS = [
  'id',
  'title',
  'slug',
  'job_status',
  'category',
  'description',
  'contract_type',
  'duration',
  'publish_date',
  'deadline',
  'location',
  'remote',
  'city',
  'country',
  'salary',
  'salary_min',
  'salary_max',
  'salary_currency',
  'salary_period',
  'apply_email',
  'apply_url',
  'seo_title',
  'seo_description',
] as const;

/**
 * GET /api/vp-jobs
 * Offres de recrutement PUBLIÉES, groupées par état métier.
 *
 * ⚠️ SÉCURITÉ — le filtre `status: published` est OBLIGATOIRE ici.
 * La policy du token CMS accorde la lecture SANS filtre sur `status` : sans ce
 * filtre serveur, les brouillons (offres non validées, tirées de documents
 * internes) seraient exposés publiquement. Ne jamais déplacer ce filtre côté page.
 *
 * `job_status` ne sert qu'à l'affichage : une offre `closed`/`filled` reste
 * publiée (URL indexée, pas de 404) et part dans `expired`.
 */
export default defineCachedEventHandler(
  async (): Promise<VpJobsResponse> => {
    try {
      const directus = getCmsClient();

      const rows = (await directus.request(
        readItems('vp_jobs', {
          fields: [...LIST_FIELDS],
          filter: { status: { _eq: 'published' } },
          sort: ['sort'],
          limit: -1,
        }),
      )) as VpJobListItem[];

      // État effectif : une offre `open` à date limite dépassée devient `closed`.
      const jobs = (Array.isArray(rows) ? rows : []).map(withEffectiveJobState);

      return {
        // Ouverts : échéance la plus proche d'abord.
        open: sortJobsByDeadline(
          jobs.filter((job) => job.job_status === 'open'),
          'asc',
        ),
        // `closed` (expirée) et `filled` (pourvue) : états distincts à l'affichage,
        // même section, clôture la plus récente d'abord. Tout état inconnu ajouté
        // au CMS atterrit ici plutôt que d'être silencieusement masqué.
        expired: sortJobsByDeadline(
          jobs.filter((job) => job.job_status !== 'open'),
          'desc',
        ),
        total: jobs.length,
      };
    } catch (error) {
      // Panne CMS → 503 (jamais une liste vide en 200 : elle serait mise en cache
      // et afficherait « aucun poste ouvert » à tort). La page dégrade proprement
      // via `<AppErrorState>` ; Nitro ressert l'entrée périmée s'il en a une.
      reportServerError(error, 'api/vp-jobs/index');
      // Message générique (SEC-9) : jamais `error.message` dans la réponse HTTP.
      throw createError({
        statusCode: 503,
        statusMessage: 'Erreur lors de la récupération des offres',
      });
    }
  },
  {
    // Court : une offre publiée, corrigée ou clôturée doit apparaître vite.
    maxAge: getCacheMaxAge(CacheDuration.SHORT, 0), // prod : 5 min · dev : pas de cache
    name: 'vp-jobs-list-v2',
    getKey: () => 'vp-jobs-list',
  },
);
