import { readItems } from '@directus/sdk';
import { DOCUMENT_TYPE_LABELS } from '#shared/document-type-labels.mjs';
import type { MigrationsRelatedContent, MigrationsRelatedItem } from '~~/types/migrations';

/**
 * Contenus de Vie-Publique.sn liés aux migrations (section « Ressources » de
 * l'Observatoire). LECTURE SEULE dans Directus.
 *
 * « Lié » = le sujet est dans le TITRE. Une recherche plein texte ramènerait tout
 * communiqué qui mentionne le mot en passant : on préfère peu de contenus, sûrs.
 *
 * Dégradation : les deux requêtes sont isolées (un échec = liste vide + rapport
 * d'erreur). Si les DEUX échouent, on lève une erreur pour qu'aucun résultat vide
 * ne soit mis en cache ; la page affiche alors ses dossiers et rapports sans ce bloc.
 */
interface NewsRow {
  id: number;
  title: string;
  slug: string;
  date_published: string | null;
  cover_image: string | null;
  category: { name: string } | null;
}

interface DocumentRow {
  id: number;
  title: string;
  slug: string;
  type: string;
  publish_date: string | null;
  cover_image: string | null;
}

const TITLE_TERMS = ['migra', 'émigr', 'emigr'];
const titleFilter = { _or: TITLE_TERMS.map((term) => ({ title: { _icontains: term } })) };

export default defineCachedEventHandler(
  async (): Promise<MigrationsRelatedContent> => {
    const directus = getCmsClient();
    let failures = 0;

    const safe = async <T>(collection: string, request: Promise<T[]>): Promise<T[]> => {
      try {
        return await request;
      } catch (error) {
        failures += 1;
        reportServerError(error, 'migrations-ressources', { collection });
        return [];
      }
    };

    const [news, documents] = await Promise.all([
      safe<NewsRow>(
        'news',
        directus.request(
          readItems('news', {
            fields: ['id', 'title', 'slug', 'date_published', 'cover_image', 'category.name'],
            filter: { _and: [{ status: { _eq: 'published' } }, titleFilter] },
            sort: ['-date_published'],
            limit: 6,
          }),
        ),
      ),
      safe<DocumentRow>(
        'documents',
        directus.request(
          readItems('documents', {
            fields: ['id', 'title', 'slug', 'type', 'publish_date', 'cover_image'],
            filter: { _and: [{ status: { _eq: 'published' } }, titleFilter] },
            sort: ['-publish_date'],
            limit: 8,
          }),
        ),
      ),
    ]);

    if (failures === 2) {
      throw createError({ statusCode: 503, statusMessage: 'Contenus liés indisponibles' });
    }

    const labels = DOCUMENT_TYPE_LABELS as Record<string, string>;
    return {
      articles: news.map(
        (item): MigrationsRelatedItem => ({
          id: item.id,
          title: item.title,
          to: `/actualites/${item.id}/${item.slug}`,
          date: item.date_published ?? null,
          kind: item.category?.name ?? 'Actualité',
          cover: item.cover_image ?? null,
        }),
      ),
      documents: documents.map(
        (item): MigrationsRelatedItem => ({
          id: item.id,
          title: item.title,
          to: `/documents/${item.id}/${item.slug}`,
          date: item.publish_date ?? null,
          kind: labels[item.type] ?? 'Document',
          cover: item.cover_image ?? null,
        }),
      ),
    };
  },
  { maxAge: 60 * 10, name: 'migrations-ressources-v1' },
);
