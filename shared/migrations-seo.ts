import { periodYear } from './migrations';
import type { MigrationsEvent, MigrationsLibrary, MigrationsSnapshot } from '../types/migrations';

/**
 * Référencement de l'Observatoire des migrations : UNE seule source de décision pour la
 * balise et l'en-tête robots, les dates du sitemap et les données structurées.
 *
 * Fonctions pures (aucun composable) : elles servent au layout, aux pages, à la source du
 * sitemap (`server/api/__sitemap__/urls.ts`) et aux tests de non-régression
 * (`test/unit/migrations/seo.test.ts`).
 *
 * Règles qui ne se négocient pas ici :
 *  - une fiche nominative (`/migrations/visages/<slug>`) n'est JAMAIS indexable ;
 *  - l'annuaire `/migrations/visages` reste en `noindex` tant que la rédaction n'a pas
 *    arbitré (`facesIndexable`) ;
 *  - hors de l'hôte public de production, rien n'est indexable ;
 *  - Vie Publique n'est jamais déclaré producteur (`creator`) d'une donnée d'un tiers ;
 *  - aucune licence, date ou adresse de téléchargement n'est inventée : champ absent
 *    de la donnée = propriété absente du JSON-LD.
 */

/** Nom de la plateforme — source UNIQUE, ré-exportée par `app/config/migrations.ts`. */
export const MIGRATIONS_NAME = 'Observatoire des migrations irrégulières';

// ─── Robots ──────────────────────────────────────────────────────────────────

export type MigrationsPageKind = 'general' | 'event' | 'directory' | 'sheet';

const FACES = '/migrations/visages';
const EVENTS = '/migrations/evenements';

/** Nature d'une page de la section, d'après son chemin (sans paramètres). */
export function migrationsPageKind(rawPath: string): MigrationsPageKind {
  const path = (rawPath.split(/[?#]/)[0] ?? '').replace(/\/+$/, '');
  if (path === FACES) return 'directory';
  if (path.startsWith(`${FACES}/`)) return 'sheet';
  if (path.startsWith(`${EVENTS}/`)) return 'event';
  return 'general';
}

export interface MigrationsRobotsInput {
  kind: MigrationsPageKind;
  /** `MIGRATIONS_INDEXABLE` : le référencement de la section est décidé. */
  launched: boolean;
  /** `MIGRATIONS_FACES_INDEXABLE` : arbitrage éditorial sur l'annuaire des portraits. */
  facesIndexable: boolean;
  /** Le site se déclare indexable (`site.env === 'production'`, module `@nuxtjs/seo`). */
  siteIndexable: boolean;
  /** Hôte de la requête (rendu serveur) ; `null` côté navigateur. */
  host: string | null;
  /** Hôte canonique de production (`www.vie-publique.sn`). */
  canonicalHost: string;
  /** Fiche d'événement : suffisamment documentée (`isEventIndexable`). */
  documented?: boolean;
}

/**
 * Directive robots d'une page de la section. `null` = page indexable : on laisse la
 * directive par défaut du site (`index, follow, max-image-preview:large…`).
 */
export function migrationsRobots(input: MigrationsRobotsInput): string | null {
  const publicHost = input.host === null || input.host === input.canonicalHost;
  if (!input.launched || !input.siteIndexable || !publicHost) return 'noindex, nofollow';
  if (input.kind === 'sheet') return 'noindex, follow';
  if (input.kind === 'directory' && !input.facesIndexable) return 'noindex, follow';
  if (input.kind === 'event' && input.documented === false) return 'noindex, follow';
  return null;
}

/** Longueur minimale du résumé d'une fiche d'événement référencée. */
export const EVENT_MIN_SUMMARY = 200;

/**
 * Une fiche d'événement n'est proposée aux moteurs que si elle est validée (jamais un
 * brouillon), datée, sourcée par au moins un article public et assez rédigée pour ne
 * pas être une page pauvre. Sinon elle reste consultable, en `noindex`, hors sitemap.
 */
export function isEventIndexable(event: MigrationsEvent): boolean {
  if (event.brouillon) return false;
  if (!event.dateFait || !event.lieu?.nom) return false;
  if (!event.sources.some((source) => /^https?:\/\//.test(source.url))) return false;
  const text = [event.resume, ...event.recitTexte].join(' ').trim();
  return text.length >= EVENT_MIN_SUMMARY;
}

// ─── Dates de dernière modification (sitemap, JSON-LD) ───────────────────────

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;
const latest = (dates: (string | null | undefined)[]): string | undefined =>
  dates
    .filter((d): d is string => typeof d === 'string' && ISO_DAY.test(d))
    .map((d) => d.slice(0, 10))
    .sort()
    .at(-1);

/** Dernière modification d'une fiche : dernier bilan vérifié, publication ou révision. */
export function eventLastmod(event: MigrationsEvent): string | undefined {
  return latest([event.dateMaj, event.datePublication, ...event.revisions.map((r) => r.date)]);
}

export interface MigrationsSitemapEntry {
  loc: string;
  lastmod?: string;
}

/**
 * Entrées de la section dans le sitemap : les trois pages générales et les fiches
 * d'événement référencées, chacune avec sa vraie date. Ni l'annuaire des portraits,
 * ni aucune fiche nominative.
 */
export function migrationsSitemapEntries(data: {
  snapshotDate: string;
  libraryDate: string;
  events: MigrationsEvent[];
}): MigrationsSitemapEntry[] {
  const indexable = data.events.filter(isEventIndexable);
  const eventsDate = latest(indexable.map(eventLastmod));
  return [
    { loc: '/migrations', lastmod: latest([data.snapshotDate, eventsDate]) },
    { loc: '/migrations/ressources', lastmod: latest([data.libraryDate]) },
    { loc: EVENTS, lastmod: eventsDate },
    ...indexable.map((event) => ({
      loc: `${EVENTS}/${event.slug}`,
      lastmod: eventLastmod(event),
    })),
  ];
}

// ─── Données structurées ─────────────────────────────────────────────────────

type Json = Record<string, unknown>;

const PUBLISHER = (siteUrl: string): Json => ({
  '@type': 'Organization',
  name: 'Vie Publique Sénégal',
  url: siteUrl,
});

/** Fil d'Ariane de la section (elle n'utilise pas `<AppBreadcrumb>` : aucun doublon). */
export function buildMigrationsBreadcrumb(
  siteUrl: string,
  items: { name: string; path: string }[],
): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Accueil', path: '/' }, ...items].map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: `${siteUrl}${item.path === '/' ? '' : item.path}`,
    })),
  };
}

const yearsCoverage = (years: number[]): string | undefined => {
  if (!years.length) return undefined;
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max ? String(min) : `${min}/${max}`;
};

/** Identifiant stable du jeu de données d'un organisme (page Ressources). */
const datasetId = (siteUrl: string, id: string) => `${siteUrl}/migrations/ressources#source-${id}`;

/**
 * Tableau de bord : la COMPILATION publiée par l'Observatoire. Vie Publique en est
 * l'éditeur (`publisher`), pas le producteur : pas de `creator`, les publications
 * d'origine sont dans `isBasedOn` avec leur organisme.
 */
export function buildDashboardDataset(
  snapshot: MigrationsSnapshot,
  options: { siteUrl: string; name: string; description: string; spatial: string },
): Json {
  const { siteUrl } = options;
  const years = [
    ...snapshot.observations.map((o) => periodYear(o.periode)),
    ...Object.keys(snapshot.frontex.mois).map((y) => Number.parseInt(y.slice(0, 4), 10)),
  ].filter((y): y is number => typeof y === 'number' && Number.isFinite(y));
  const producers = [...new Set(snapshot.sources.map((s) => s.organisme))];
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${siteUrl}/migrations#donnees`,
    name: options.name,
    description: `${options.description} Compilation de chiffres publiés par : ${producers.join(' ; ')}. Vie Publique Sénégal rassemble et cite ces publications, sans en être le producteur ; les sources ne sont ni additionnées ni moyennées entre elles.`,
    url: `${siteUrl}/migrations`,
    inLanguage: 'fr',
    isAccessibleForFree: true,
    dateModified: snapshot.dateConsolidation,
    temporalCoverage: yearsCoverage(years),
    spatialCoverage: { '@type': 'Place', name: options.spatial },
    variableMeasured: [...new Set(snapshot.observations.map((o) => o.indicateur))],
    publisher: PUBLISHER(siteUrl),
    includedInDataCatalog: { '@id': `${siteUrl}/migrations/ressources#catalogue` },
    isBasedOn: snapshot.sources.map((source) => ({
      '@type': 'CreativeWork',
      name: `${source.publication}${source.periode ? ` (${source.periode})` : ''}`,
      url: source.url,
      publisher: { '@type': 'Organization', name: source.organisme },
    })),
  };
}

/**
 * Page Ressources : le catalogue des sources (`DataCatalog`) et un `Dataset` par
 * organisme producteur — `creator` = l'organisme d'origine. Ni licence ni fichier à
 * télécharger : la donnée n'en déclare pas.
 */
export function buildResourcesGraph(
  library: MigrationsLibrary,
  options: { siteUrl: string; name: string; title: string; description: string },
): Json {
  const { siteUrl } = options;
  const pageUrl = `${siteUrl}/migrations/ressources`;
  const datasets = library.organismes
    .filter((org) => org.indicateurs.length > 0)
    .map((org) => {
      const docs = library.documents.filter((doc) => org.documents.includes(doc.id));
      return {
        '@type': 'Dataset',
        '@id': datasetId(siteUrl, org.id),
        name: `${org.nom} : ${org.indicateurs.join(', ')}`,
        description: `${org.donnees} ${org.limites}`.trim(),
        url: datasetId(siteUrl, org.id),
        inLanguage: 'fr',
        isAccessibleForFree: true,
        creator: {
          '@type': 'Organization',
          name: org.nom,
          ...(org.sigle && { alternateName: org.sigle }),
          url: org.site.url,
        },
        spatialCoverage: { '@type': 'Place', name: org.perimetre },
        temporalCoverage: yearsCoverage(docs.flatMap((doc) => doc.annees)),
        variableMeasured: org.indicateurs,
        includedInDataCatalog: { '@id': `${pageUrl}#catalogue` },
        isBasedOn: docs.map((doc) => doc.url),
      };
    });
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#page`,
        url: pageUrl,
        name: options.title,
        description: options.description,
        inLanguage: 'fr',
        dateModified: library.dateConsolidation,
        isPartOf: { '@type': 'WebSite', url: siteUrl },
        hasPart: library.documents.map((doc) => ({
          '@type': 'CreativeWork',
          name: `${doc.publication}${doc.periode ? ` (${doc.periode})` : ''}`,
          url: doc.urlDocument ?? doc.url,
          publisher: { '@type': 'Organization', name: doc.organisme },
          ...(doc.description && { description: doc.description }),
        })),
      },
      {
        '@type': 'DataCatalog',
        '@id': `${pageUrl}#catalogue`,
        name: `${options.name} : catalogue des sources`,
        description: options.description,
        url: `${pageUrl}#sources`,
        inLanguage: 'fr',
        dateModified: library.dateConsolidation,
        publisher: PUBLISHER(siteUrl),
        dataset: datasets.map((d) => ({ '@id': d['@id'] })),
      },
      ...datasets,
      {
        '@type': 'DefinedTermSet',
        '@id': `${pageUrl}#glossaire`,
        name: 'Glossaire et sigles',
        url: `${pageUrl}#glossaire`,
        inLanguage: 'fr',
        hasDefinedTerm: library.glossaire.map((entry) => ({
          '@type': 'DefinedTerm',
          name: entry.terme,
          ...(entry.developpe && { alternateName: entry.developpe }),
          description: entry.definition,
          url: `${pageUrl}#glossaire-${entry.id}`,
        })),
      },
    ],
  };
}

/** Chronologie : la liste des fiches référencées (jamais un brouillon). */
export function buildEventsCollection(
  events: MigrationsEvent[],
  options: { siteUrl: string; title: string; description: string },
): Json {
  const { siteUrl } = options;
  const listed = events.filter(isEventIndexable);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    url: `${siteUrl}${EVENTS}`,
    name: options.title,
    description: options.description,
    inLanguage: 'fr',
    dateModified: latest(listed.map(eventLastmod)),
    isPartOf: { '@type': 'WebSite', url: siteUrl },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: listed.length,
      itemListElement: listed.map((event, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: event.titre,
        url: `${siteUrl}${EVENTS}/${event.slug}`,
      })),
    },
  };
}
