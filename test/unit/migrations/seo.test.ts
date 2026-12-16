/* eslint-disable @typescript-eslint/no-explicit-any -- arbres JSON-LD lus tels quels */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import libraryJson from '../../../app/assets/data/migrations/bibliotheque.json';
import eventsJson from '../../../app/assets/data/migrations/evenements.json';
import portraitsIndex from '../../../app/assets/data/migrations/portraits-index.json';
import snapshotJson from '../../../app/assets/data/migrations/snapshot.json';
import { toPublicEvents } from '../../../shared/migrations-editorial';
import {
  buildDashboardDataset,
  buildEventsCollection,
  buildMigrationsBreadcrumb,
  buildResourcesGraph,
  isEventIndexable,
  migrationsPageKind,
  migrationsRobots,
  migrationsSitemapEntries,
  type MigrationsRobotsInput,
} from '../../../shared/migrations-seo';
import type { MigrationsLibrary, MigrationsSnapshot } from '../../../types/migrations';

/**
 * Non-régression du référencement de l'Observatoire (ouvert le 16/12/2026).
 *
 * Deux accidents à empêcher : le retour du `noindex` sur les pages publiques, et
 * l'indexation d'une fiche nominative ou de l'annuaire des portraits. Ces tests lisent la
 * règle (`shared/migrations-seo.ts`), la configuration et les données ; le HTML réellement
 * servi est contrôlé par `npm run migrations:seo-verifier`.
 */
const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const SITE = 'https://www.vie-publique.sn';
const snapshot = snapshotJson as unknown as MigrationsSnapshot;
const library = libraryJson as unknown as MigrationsLibrary;
const events = toPublicEvents(eventsJson.evenements);

const production: Omit<MigrationsRobotsInput, 'kind'> = {
  launched: true,
  facesIndexable: false,
  siteIndexable: true,
  host: 'www.vie-publique.sn',
  canonicalHost: 'www.vie-publique.sn',
};

describe('référencement : configuration', () => {
  const config = read('app/config/migrations.ts');
  const nuxt = read('nuxt.config.ts');

  it('la section est ouverte au référencement', () => {
    expect(config).toMatch(/export const MIGRATIONS_INDEXABLE = true;/);
  });

  it('l’annuaire des portraits attend l’arbitrage éditorial', () => {
    expect(config).toMatch(/export const MIGRATIONS_FACES_INDEXABLE = false;/);
  });

  it('le sitemap n’exclut plus la section, mais toujours les portraits', () => {
    const exclude = nuxt.match(/exclude:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(exclude).toContain("'/migrations/visages'");
    expect(exclude).toContain("'/migrations/visages/**'");
    expect(exclude).not.toMatch(/'\/migrations'/);
    expect(exclude).not.toMatch(/'\/migrations\/\*\*'/);
  });

  it('seconde barrière : règles de route sur les portraits et leurs photographies', () => {
    expect(nuxt).toMatch(/'\/migrations\/visages':\s*\{\s*robots:\s*'noindex, follow'/);
    expect(nuxt).toMatch(/'\/migrations\/visages\/\*\*':\s*\{\s*robots:\s*'noindex, follow'/);
    expect(nuxt).toMatch(
      /'\/migrations-media\/portraits\/\*\*':\s*\{\s*headers:\s*\{\s*'X-Robots-Tag':\s*'noindex'/,
    );
  });

  it('aucun Disallow robots.txt sur la section (un robot bloqué ne lit pas le noindex)', () => {
    const disallow = nuxt.match(/disallow:\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(disallow).not.toContain('migrations');
  });

  it('le layout confie la décision à la règle partagée', () => {
    expect(read('app/layouts/migrations.vue')).toContain('useMigrationsRobots()');
  });
});

describe('référencement : règle robots', () => {
  it('reconnaît la nature de chaque page', () => {
    expect(migrationsPageKind('/migrations')).toBe('general');
    expect(migrationsPageKind('/migrations/')).toBe('general');
    expect(migrationsPageKind('/migrations/ressources')).toBe('general');
    expect(migrationsPageKind('/migrations/evenements')).toBe('general');
    expect(migrationsPageKind('/migrations/evenements/un-naufrage')).toBe('event');
    expect(migrationsPageKind('/migrations/visages')).toBe('directory');
    expect(migrationsPageKind('/migrations/visages/')).toBe('directory');
    expect(migrationsPageKind('/migrations/visages/prenom-nom')).toBe('sheet');
    expect(migrationsPageKind('/migrations/visages/prenom-nom?compat=1')).toBe('sheet');
  });

  it('en production : pages générales et fiches d’événement documentées indexables', () => {
    expect(migrationsRobots({ ...production, kind: 'general' })).toBeNull();
    expect(migrationsRobots({ ...production, kind: 'event', documented: true })).toBeNull();
  });

  it('une fiche nominative n’est JAMAIS indexable, quel que soit le réglage', () => {
    for (const facesIndexable of [false, true]) {
      expect(migrationsRobots({ ...production, facesIndexable, kind: 'sheet' })).toBe(
        'noindex, follow',
      );
    }
  });

  it('l’annuaire reste en noindex tant que l’arbitrage n’est pas rendu', () => {
    expect(migrationsRobots({ ...production, kind: 'directory' })).toBe('noindex, follow');
    expect(migrationsRobots({ ...production, facesIndexable: true, kind: 'directory' })).toBeNull();
  });

  it('une fiche d’événement trop mince reste en noindex', () => {
    expect(migrationsRobots({ ...production, kind: 'event', documented: false })).toBe(
      'noindex, follow',
    );
  });

  it('hors production publique, rien n’est indexable', () => {
    const kinds = ['general', 'event', 'directory', 'sheet'] as const;
    for (const kind of kinds) {
      for (const override of [
        { siteIndexable: false },
        { host: 'localhost:3000' },
        { host: 'preprod.vie-publique.sn' },
        { host: 'vie-publique.sn' },
        { host: '' },
        { launched: false },
      ]) {
        expect(migrationsRobots({ ...production, ...override, kind, documented: true })).toBe(
          'noindex, nofollow',
        );
      }
    }
  });
});

describe('référencement : sitemap', () => {
  const entries = migrationsSitemapEntries({
    snapshotDate: snapshot.dateConsolidation,
    libraryDate: library.dateConsolidation,
    events,
  });
  const locs = entries.map((entry) => entry.loc);

  it('contient les trois pages générales et les fiches d’événement référencées', () => {
    expect(locs).toContain('/migrations');
    expect(locs).toContain('/migrations/ressources');
    expect(locs).toContain('/migrations/evenements');
    const sheets = events.filter(isEventIndexable);
    expect(sheets.length).toBeGreaterThan(0);
    for (const event of sheets) expect(locs).toContain(`/migrations/evenements/${event.slug}`);
  });

  it('ne contient ni l’annuaire, ni aucune fiche nominative', () => {
    expect(locs.some((loc) => loc.startsWith('/migrations/visages'))).toBe(false);
    for (const portrait of portraitsIndex.portraits as { slug: string }[]) {
      expect(locs.some((loc) => loc.includes(portrait.slug))).toBe(false);
    }
  });

  it('ne contient aucune adresse à paramètre', () => {
    expect(locs.every((loc) => !/[?#]/.test(loc))).toBe(true);
  });

  it('chaque entrée porte une vraie date, tirée des données', () => {
    for (const entry of entries) expect(entry.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const dashboard = entries.find((entry) => entry.loc === '/migrations')!;
    expect(dashboard.lastmod! >= snapshot.dateConsolidation).toBe(true);
    expect(entries.find((entry) => entry.loc === '/migrations/ressources')!.lastmod).toBe(
      library.dateConsolidation,
    );
  });

  it('un brouillon ou une fiche sans source publique n’est jamais référencé', () => {
    const base = events[0]!;
    expect(isEventIndexable({ ...base, brouillon: true })).toBe(false);
    expect(isEventIndexable({ ...base, sources: [] })).toBe(false);
    expect(isEventIndexable({ ...base, resume: 'Trop court.', recitTexte: [] })).toBe(false);
  });
});

describe('référencement : données structurées', () => {
  const dataset = buildDashboardDataset(snapshot, {
    siteUrl: SITE,
    name: 'Nom',
    description: 'Description.',
    spatial: 'Sénégal',
  });
  const resources = buildResourcesGraph(library, {
    siteUrl: SITE,
    name: 'Observatoire',
    title: 'Titre',
    description: 'Description.',
  });
  const graph = resources['@graph'] as Record<string, any>[];
  const datasets = graph.filter((node) => node['@type'] === 'Dataset');
  const isVp = (org: any) => /vie.?publique/i.test(JSON.stringify(org ?? ''));

  it('Vie Publique n’est jamais déclaré producteur d’une donnée', () => {
    expect(dataset.creator).toBeUndefined();
    expect(isVp(dataset.publisher)).toBe(true);
    expect(datasets.length).toBeGreaterThan(0);
    for (const node of datasets) {
      expect(node.creator?.name).toBeTruthy();
      expect(isVp(node.creator)).toBe(false);
    }
    for (const work of dataset.isBasedOn as any[]) expect(isVp(work.publisher)).toBe(false);
  });

  it('chaque jeu de données cite son producteur d’origine tel que décrit dans le catalogue', () => {
    const names = library.organismes.map((org) => org.nom);
    for (const node of datasets) expect(names).toContain(node.creator.name);
  });

  it('aucune licence ni adresse de téléchargement n’est inventée', () => {
    const all = JSON.stringify([dataset, resources]);
    expect(all).not.toContain('"license"');
    expect(all).not.toContain('"distribution"');
    expect(all).not.toContain('"contentUrl"');
  });

  it('aucun nom de portrait dans les données structurées', () => {
    const all = JSON.stringify([
      dataset,
      resources,
      buildEventsCollection(events, { siteUrl: SITE, title: 'T', description: 'D' }),
    ]);
    for (const portrait of portraitsIndex.portraits as { slug: string; nomPublic: string }[]) {
      expect(all).not.toContain(portrait.slug);
      expect(all).not.toContain(portrait.nomPublic);
    }
  });

  it('dates et couverture viennent des données', () => {
    expect(dataset.dateModified).toBe(snapshot.dateConsolidation);
    expect(String(dataset.temporalCoverage)).toMatch(/^\d{4}(\/\d{4})?$/);
    const catalog = graph.find((node) => node['@type'] === 'DataCatalog')!;
    expect(catalog.dateModified).toBe(library.dateConsolidation);
    expect(catalog.dataset).toHaveLength(datasets.length);
  });

  it('la chronologie ne liste que des fiches référencées, en adresses absolues', () => {
    const collection = buildEventsCollection(events, {
      siteUrl: SITE,
      title: 'T',
      description: 'D',
    }) as any;
    const items = collection.mainEntity.itemListElement as any[];
    expect(items).toHaveLength(events.filter(isEventIndexable).length);
    for (const item of items)
      expect(item.url).toMatch(
        /^https:\/\/www\.vie-publique\.sn\/migrations\/evenements\/[a-z0-9-]+$/,
      );
  });

  it('fil d’Ariane : positions continues, adresses absolues', () => {
    const crumb = buildMigrationsBreadcrumb(SITE, [{ name: 'Observatoire', path: '/migrations' }]);
    const items = crumb.itemListElement as any[];
    expect(items.map((item) => item.position)).toEqual([1, 2]);
    expect(items[0].item).toBe(SITE);
    expect(items[1].item).toBe(`${SITE}/migrations`);
  });

  it('les JSON-LD des pages portent une clé et passent par innerHTML', () => {
    for (const page of [
      'app/pages/migrations/index.vue',
      'app/pages/migrations/ressources.vue',
      'app/pages/migrations/evenements/index.vue',
      'app/pages/migrations/evenements/[slug].vue',
    ]) {
      const source = read(page);
      const scripts = source.match(/type: 'application\/ld\+json'/g) ?? [];
      const keys = source.match(/key: 'ld-/g) ?? [];
      expect(scripts.length).toBeGreaterThan(0);
      expect(keys.length).toBe(scripts.length);
      expect(source).not.toMatch(/children:\s*JSON\.stringify/);
    }
  });
});

describe('référencement : personnes privées et mesure d’audience', () => {
  it('les noms du tableau de bord ne sont jamais repris en extrait', () => {
    expect(read('app/components/Migrations/FacesBand.vue')).toMatch(/<section[^>]*data-nosnippet/);
    expect(read('app/pages/migrations/index.vue')).toMatch(
      /<MigrationsPortraitGrid[^>]*data-nosnippet/,
    );
  });

  it('aucun événement de mesure ne transmet un nom, un identifiant de portrait ou une recherche', () => {
    for (const file of [
      'app/pages/migrations/visages/index.vue',
      'app/pages/migrations/visages/[slug].vue',
      'app/components/Migrations/PortraitGrid.vue',
      'app/components/Migrations/FacesBand.vue',
      'app/components/Migrations/Portraits.vue',
    ]) {
      const calls = read(file).match(/track(Once)?\([\s\S]*?\);/g) ?? [];
      for (const call of calls) expect(call).not.toMatch(/slug|nom|search|portrait\./i);
    }
  });

  it('chaque photographie éditoriale a ses variantes allégées', () => {
    const photos = JSON.parse(read('app/assets/data/migrations/photos.json'))
      .emplacements as Record<string, { src: string; width?: number } | null>;
    for (const photo of Object.values(photos)) {
      if (!photo?.src.startsWith('/migrations-media/photos/')) continue;
      for (const width of [800, 900])
        expect(existsSync(join(root, 'public', photo.src.replace(/\.jpg$/, `-${width}.jpg`)))).toBe(
          true,
        );
      if ((photo.width ?? 0) > 1600)
        expect(existsSync(join(root, 'public', photo.src.replace(/\.jpg$/, '-1600.jpg')))).toBe(
          true,
        );
    }
  });

  it('chaque photographie d’événement a sa vignette allégée', () => {
    for (const row of eventsJson.evenements as { photo?: { src?: string } | null }[]) {
      const src = row.photo?.src;
      if (!src?.startsWith('/migrations-media/evenements/')) continue;
      expect(existsSync(join(root, 'public', src.replace(/\.jpg$/, '-480.jpg')))).toBe(true);
    }
  });
});
