import { readItems } from '@directus/sdk';
import { DOCUMENT_TYPE_LABELS } from '#shared/document-type-labels.mjs';
import { cleanCmsText, foldForSearch, truncateText } from '#shared/clean-text';
import type { MigrationsRelatedContent, MigrationsRelatedItem } from '~~/types/migrations';

/**
 * Contenus de Vie-Publique.sn liés aux migrations (section « Ressources » de
 * l'Observatoire). LECTURE SEULE dans Directus.
 *
 * « Lié » = l'article porte l'étiquette `migrations` (champ `tags` de `news`, posé
 * par la rédaction) OU le sujet est dans le TITRE. Une recherche plein texte
 * ramènerait tout communiqué qui mentionne le mot en passant : on préfère peu de
 * contenus, sûrs. Aucune collection n'est créée : on réutilise `news` et `documents`.
 *
 * Dégradation : les requêtes sont isolées (un échec = liste vide + rapport
 * d'erreur). Si TOUTES échouent, on lève une erreur pour qu'aucun résultat vide
 * ne soit mis en cache ; la page affiche alors ses dossiers et rapports sans ce bloc.
 */
interface NewsRow {
  id: number;
  title: string;
  slug: string;
  date_published: string | null;
  cover_image: string | null;
  content: string | null;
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
/** Étiquettes posées par la rédaction (champ `tags`), comparées sans casse ni accents. */
const TAGS = ['migrations', 'migration', 'emigration', 'migration irreguliere'];
const NEWS_FIELDS = [
  'id',
  'title',
  'slug',
  'date_published',
  'cover_image',
  'content',
  'category.name',
];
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

    /**
     * `tags` est un champ JSON : Directus ne sait pas le filtrer (`_contains` refusé).
     * On lit donc les étiquettes des articles récents, on retient ceux qui portent
     * l'étiquette, puis on charge ces seuls articles.
     */
    const taggedNews = async (): Promise<NewsRow[]> => {
      const recent = (await directus.request(
        readItems('news', {
          fields: ['id', 'tags'],
          filter: { _and: [{ status: { _eq: 'published' } }, { tags: { _nnull: true } }] },
          sort: ['-date_published'],
          limit: 300,
        }),
      )) as { id: number; tags: unknown }[];
      const ids = recent
        .filter(
          (row) =>
            Array.isArray(row.tags) &&
            row.tags.some((tag) => TAGS.includes(foldForSearch(String(tag)).trim())),
        )
        .slice(0, 9)
        .map((row) => row.id);
      if (!ids.length) return [];
      return (await directus.request(
        readItems('news', {
          fields: NEWS_FIELDS,
          filter: { id: { _in: ids } },
          sort: ['-date_published'],
        }),
      )) as NewsRow[];
    };

    const [tagged, titled, documents] = await Promise.all([
      safe<NewsRow>('news (étiquette)', taggedNews()),
      safe<NewsRow>(
        'news (titre)',
        directus.request(
          readItems('news', {
            fields: NEWS_FIELDS,
            filter: { _and: [{ status: { _eq: 'published' } }, titleFilter] },
            sort: ['-date_published'],
            limit: 9,
          }),
        ) as Promise<NewsRow[]>,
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
        ) as Promise<DocumentRow[]>,
      ),
    ]);

    if (failures === 3) {
      throw createError({ statusCode: 503, statusMessage: 'Contenus liés indisponibles' });
    }

    // Un article étiqueté ET titré n'apparaît qu'une fois ; du plus récent au plus ancien.
    const news = [...new Map([...tagged, ...titled].map((item) => [item.id, item])).values()]
      .sort((a, b) => (b.date_published ?? '').localeCompare(a.date_published ?? ''))
      .slice(0, 9);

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
          excerpt: item.content ? truncateText(cleanCmsText(item.content), 180) : null,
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
          excerpt: null,
        }),
      ),
    };
  },
  { maxAge: 60 * 10, name: 'migrations-ressources-v2' },
);
