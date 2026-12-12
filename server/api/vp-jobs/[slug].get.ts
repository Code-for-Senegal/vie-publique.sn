import { readItems } from '@directus/sdk';
import type { VpJob } from '~~/types/vp-job';

/**
 * GET /api/vp-jobs/:slug
 * Détail d'une offre de recrutement PUBLIÉE.
 *
 * ⚠️ SÉCURITÉ — le filtre `status: published` est OBLIGATOIRE (cf. index.get.ts) :
 * la policy du token CMS lit aussi les brouillons. Un slug de brouillon doit
 * répondre 404, pas afficher une offre non validée.
 *
 * - 404 si le slug n'existe pas OU si l'offre n'est pas publiée.
 * - 503 sur panne CMS : une offre existante ne doit pas être présentée comme
 *   introuvable (ce serait un faux 404 indexable).
 */
export default defineCachedEventHandler(
  async (event) => {
    const slug = getRouterParam(event, 'slug');

    if (!slug) {
      throw createError({ statusCode: 400, statusMessage: "Slug de l'offre manquant" });
    }

    let rows: VpJob[];

    try {
      const directus = getCmsClient();

      rows = (await directus.request(
        readItems('vp_jobs', {
          filter: {
            slug: { _eq: slug },
            status: { _eq: 'published' },
          },
          limit: 1,
          fields: [
            'id',
            'title',
            'slug',
            'job_status',
            'category',
            'description',
            'content',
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
            'date_created',
            'date_updated',
          ],
        }),
      )) as VpJob[];
    } catch (error) {
      reportServerError(error, 'api/vp-jobs/[slug]', { slug });
      // Message générique (SEC-9) : jamais `error.message` dans la réponse HTTP.
      throw createError({
        statusCode: 503,
        statusMessage: "Erreur lors de la récupération de l'offre",
      });
    }

    const job = rows?.[0];

    if (!job) {
      throw createError({ statusCode: 404, statusMessage: 'Offre non trouvée' });
    }

    // Même règle que la liste : date limite dépassée ⇒ offre présentée comme clôturée.
    return { job: withEffectiveJobState(job) };
  },
  {
    maxAge: getCacheMaxAge(CacheDuration.SHORT, 0), // prod : 5 min · dev : pas de cache
    name: 'vp-job-detail-v2',
    getKey: (event) => `vp-job-detail-${getRouterParam(event, 'slug')}`,
  },
);
