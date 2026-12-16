import { defineSitemapEventHandler } from '#imports';
import { isMunicipalConstituencyType } from '#shared/election-constituency';
import { readItems } from '@directus/sdk';
import { AUDIT_INSTITUTION_PAGES } from '~~/types/document';
import { migrationsSitemapEntries } from '#shared/migrations-seo';
import { toPublicEvents } from '#shared/migrations-editorial';
import migrationsLibrary from '~~/app/assets/data/migrations/bibliotheque.json';
import migrationsEvents from '~~/app/assets/data/migrations/evenements.json';
import migrationsSnapshot from '~~/app/assets/data/migrations/snapshot.json';

export default defineSitemapEventHandler(async () => {
  const urls: any[] = [];

  // Observatoire des migrations : pages générales et fiches d'événement référencées,
  // avec leur vraie date (consolidation des données, dernier bilan d'une fiche). Données
  // locales : aucune dépendance au CMS. Jamais l'annuaire des portraits ni une fiche
  // nominative (règle : `shared/migrations-seo.ts`).
  try {
    const entries = migrationsSitemapEntries({
      snapshotDate: migrationsSnapshot.dateConsolidation,
      libraryDate: migrationsLibrary.dateConsolidation,
      events: toPublicEvents(migrationsEvents.evenements),
    });
    for (const entry of entries) {
      urls.push({
        loc: entry.loc,
        ...(entry.lastmod && { lastmod: entry.lastmod }),
        changefreq: 'weekly',
        priority: entry.loc === '/migrations' ? 0.9 : 0.7,
      });
    }
  } catch (error) {
    reportServerError(error, 'sitemap/migrations');
  }

  // 0. Collectivités territoriales — référentiel géo réel (558 collectivités).
  // Requête isolée : une panne du référentiel retire ces URLs du sitemap, elle
  // ne doit pas priver le sitemap de tout le reste.
  // Les pages statiques du module (index, carte) sont auto-découvertes.
  try {
    for (const commune of await getCommunesGeo()) {
      urls.push({
        loc: `/collectivites-territoriales/communes/${commune.slug}`,
        changefreq: 'monthly',
        priority: 0.6,
      });
    }

    // Hubs région et département : les pages pivot + leurs enfants. Les pivots
    // sont des pages statiques (donc déjà auto-découvertes) mais on les pousse
    // explicitement — le module dédoublonne les entrées par URL, et une page
    // pivot absente du sitemap coûterait plus qu'une ligne redondante.
    urls.push(
      { loc: '/collectivites-territoriales/regions', changefreq: 'monthly', priority: 0.7 },
      { loc: '/collectivites-territoriales/departements', changefreq: 'monthly', priority: 0.7 },
    );
    for (const region of await getRegionsGeo()) {
      urls.push({
        loc: `/collectivites-territoriales/regions/${region.slug}`,
        changefreq: 'monthly',
        priority: 0.7,
      });
    }
    for (const departement of await getDepartementsGeo()) {
      urls.push({
        loc: `/collectivites-territoriales/departements/${departement.slug}`,
        changefreq: 'monthly',
        priority: 0.7,
      });
    }
  } catch (error) {
    reportServerError(error, 'sitemap/collectivites');
  }

  const toISODate = (date: string | null | undefined): string | undefined => {
    if (!date) return undefined;
    const parsed = new Date(date);
    if (isNaN(parsed.getTime())) return undefined;
    return parsed.toISOString();
  };

  try {
    const directus = getCmsClient();

    // 1. Documents
    const documents = await directus.request(
      readItems('documents', {
        fields: ['slug', 'id', 'date_updated', 'publish_date'],
        filter: {
          status: { _eq: 'published' },
        },
        limit: -1,
        sort: ['-publish_date'],
      }),
    );

    for (const doc of documents) {
      const lastmod = toISODate(doc.date_updated) || toISODate(doc.publish_date);
      urls.push({
        loc: `/documents/${doc.id}/${doc.slug}`,
        ...(lastmod && { lastmod }),
        changefreq: 'monthly',
        priority: 0.7,
      });
    }

    // 2. Actualités et Conseil des ministres
    const news = await directus.request(
      readItems('news', {
        fields: ['slug', 'id', 'title', 'date_updated', 'date_published', 'category.name'],
        filter: {
          status: { _eq: 'published' },
        },
        limit: -1,
        sort: ['-date_published'],
      }),
    );

    // Fraîcheur Google News : les articles publiés il y a moins de 48 h reçoivent
    // la balise <news:news> (éligibilité « Top Stories » / onglet Actualités).
    // Au-delà de 48 h, Google ignore la balise → on ne la pose que sur les récents.
    const NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;
    const nowMs = Date.now();

    for (const item of news) {
      let path = `/actualites/${item.id}/${item.slug}`;
      let priority = 0.8;

      if (item.category?.name === 'Conseil des ministres') {
        path = `/conseil-des-ministres/${item.id}/${item.slug}`;
        priority = 0.9;
      }

      const lastmod = toISODate(item.date_updated) || toISODate(item.date_published);
      const publishedMs = item.date_published ? new Date(item.date_published).getTime() : 0;
      const isRecent = publishedMs > 0 && nowMs - publishedMs < NEWS_WINDOW_MS;

      urls.push({
        loc: path,
        ...(lastmod && { lastmod }),
        changefreq: isRecent ? 'hourly' : 'weekly',
        priority: priority,
        // Balise Google News uniquement pour les articles frais (< 48 h)
        ...(isRecent && item.title
          ? {
              news: {
                publication: { name: 'Vie Publique Sénégal', language: 'fr' },
                publication_date: toISODate(item.date_published),
                title: item.title,
              },
            }
          : {}),
      });
    }

    // Hors du `try` des députés : la section Personnalités (6) s'en sert aussi.
    const slugify = (text: string) => {
      return text
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w-]+/g, '')
        .replace(/--+/g, '-');
    };

    // 3. Députés
    try {
      const deputies = await directus.request(
        readItems('assembly_deputy', {
          fields: ['id', 'first_name', 'last_name', 'date_updated'],
          limit: -1,
          sort: ['last_name'],
        }),
      );

      // Nombre de questions publiées par député : sert à n'inscrire la sous-page
      // « questions » que pour les députés qui en ont au moins une (sinon ~165
      // pages vides indexées = thin content). On réutilise l'index de recherche,
      // déjà en cache : aucune requête CMS supplémentaire.
      // Dégradation propre : en cas d'échec, on omet les sous-pages, le reste du
      // sitemap est servi normalement.
      const questionsByDeputy = new Map<string, number>();
      try {
        for (const entry of await getQuestionsSearchIndex()) {
          if (entry.deputyId === null || entry.deputyId === undefined) continue;
          const key = String(entry.deputyId);
          questionsByDeputy.set(key, (questionsByDeputy.get(key) || 0) + 1);
        }
      } catch (error) {
        reportServerError(error, 'sitemap/deputy-questions-count');
      }

      for (const deputy of deputies) {
        const fullName = `${deputy.first_name} ${deputy.last_name}`;
        const slug = slugify(fullName);
        const lastmod = toISODate(deputy.date_updated);
        urls.push({
          loc: `/assemblee-nationale/deputes/${deputy.id}/${slug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'monthly',
          priority: 0.6,
        });

        // Sous-page dédiée aux questions écrites du député
        if (questionsByDeputy.get(String(deputy.id))) {
          urls.push({
            loc: `/assemblee-nationale/deputes/${deputy.id}/${slug}/questions`,
            ...(lastmod && { lastmod }),
            changefreq: 'monthly',
            priority: 0.5,
          });
        }
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap députés:', sitemapError);
    }

    // 3b. Dossiers thématiques
    try {
      const dossiers = await directus.request(
        readItems('dossier', {
          fields: ['slug', 'date_updated', 'publish_date'],
          filter: {
            status: { _eq: 'published' },
          },
          limit: -1,
          sort: ['-publish_date'],
        }),
      );

      for (const dossier of dossiers as any[]) {
        if (!dossier.slug) continue;
        const lastmod = toISODate(dossier.date_updated) || toISODate(dossier.publish_date);
        urls.push({
          loc: `/dossiers/${dossier.slug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'weekly',
          priority: 0.9,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap dossiers:', sitemapError);
    }

    // 3b-bis. Offres de recrutement de l'association (`vp_jobs`).
    // On inclut aussi les offres closes/pourvues : leurs URLs sont indexées et
    // la page reste utile (seul le JSON-LD JobPosting disparaît). Le filtre
    // `status: published` reste indispensable (les brouillons ne sortent jamais).
    try {
      const jobs = await directus.request(
        readItems('vp_jobs', {
          fields: ['slug', 'date_updated', 'publish_date', 'job_status'],
          filter: {
            status: { _eq: 'published' },
          },
          limit: -1,
          sort: ['sort'],
        }),
      );

      for (const job of jobs as {
        slug?: string;
        date_updated?: string;
        publish_date?: string;
        job_status?: string;
      }[]) {
        if (!job.slug) continue;
        const lastmod = toISODate(job.date_updated) || toISODate(job.publish_date);
        urls.push({
          loc: `/a-propos/recrutement/${job.slug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'weekly',
          // Une offre ouverte vaut d'être crawlée vite ; une offre close reste
          // une page d'archive.
          priority: job.job_status === 'open' ? 0.7 : 0.3,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap offres de recrutement:', sitemapError);
    }

    // 3c. Pages dédiées par organisme de contrôle (rapports d'audit)
    for (const orga of AUDIT_INSTITUTION_PAGES) {
      urls.push({
        loc: `/documents/rapports-audit/organisme/${orga.slug}`,
        changefreq: 'weekly',
        priority: 0.8,
      });
    }

    // 4. Projets Publics
    try {
      // Pages dashboards (PRES et PIP)
      urls.push(
        { loc: '/projets-publics-senegal/pres', changefreq: 'weekly', priority: 0.8 },
        { loc: '/projets-publics-senegal/pip', changefreq: 'weekly', priority: 0.8 },
      );

      // Fiches projets
      const publicProjects = await directus.request(
        readItems('public_project', {
          fields: ['slug', 'date_updated'],
          filter: {
            status: { _eq: 'published' },
          },
          limit: -1,
        }),
      );

      for (const project of publicProjects) {
        const lastmod = toISODate(project.date_updated);
        urls.push({
          loc: `/projets-publics-senegal/${project.slug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'monthly',
          priority: 0.7,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap projets publics:', sitemapError);
    }

    // 5. Pages archives par année
    try {
      const yearsData = await directus.request(
        readItems('documents', {
          fields: ['publish_date'],
          filter: { status: { _eq: 'published' }, publish_date: { _nnull: true } },
          groupBy: ['year(publish_date)'],
          aggregate: { countDistinct: 'id' },
          limit: -1,
        }),
      );

      const categories = [
        'journal-officiel-senegal',
        'rapports-audit',
        'strategies',
        'codes',
        'budget',
      ];

      // Page index archives
      urls.push({
        loc: '/documents/annee',
        changefreq: 'monthly',
        priority: 0.6,
      });

      for (const item of yearsData as any[]) {
        const year = item.publish_date_year;
        if (!year) continue;

        // Page année globale
        urls.push({
          loc: `/documents/annee/${year}`,
          changefreq: 'monthly',
          priority: 0.5,
        });

        // Pages année par catégorie
        for (const cat of categories) {
          urls.push({
            loc: `/documents/${cat}/annee/${year}`,
            changefreq: 'monthly',
            priority: 0.5,
          });
        }
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap archives années:', sitemapError);
    }

    // 6. Élections — pages par onglet
    try {
      const elections = (await directus.request(
        readItems('elections' as any, {
          fields: ['id', 'slug', 'type', 'status', 'election_date', 'pv_upload_active'],
          filter: { status: { _nin: ['draft', 'archived'] } },
          limit: -1,
        }),
      )) as any[];

      for (const election of elections) {
        const lastmod = toISODate(election.election_date);
        const base = `/elections-senegal/${election.slug}`;
        const isCompleted = election.status === 'completed';
        const isLegislative = String(election.type).includes('legislative');

        const tabs: { tab: string; priority: number }[] = isCompleted
          ? [
              { tab: 'resultats', priority: 0.9 },
              { tab: 'candidats', priority: 0.8 },
              { tab: 'documents', priority: 0.7 },
            ]
          : [
              { tab: 'candidats', priority: 0.8 },
              { tab: 'resultats', priority: 0.8 },
              { tab: 'carte', priority: 0.7 },
              { tab: 'documents', priority: 0.7 },
              { tab: 'guide', priority: 0.6 },
            ];

        if (election.pv_upload_active) tabs.push({ tab: 'pvs', priority: 0.6 });
        if (isLegislative) tabs.push({ tab: 'statistiques', priority: 0.7 });

        for (const { tab, priority } of tabs) {
          urls.push({
            loc: `${base}/${tab}`,
            ...(lastmod && { lastmod }),
            changefreq: isCompleted ? 'monthly' : 'weekly',
            priority,
          });
        }

        const changefreq = isCompleted ? 'monthly' : 'weekly';
        const isLocale = String(election.type) === 'locale';

        // 6b. Présidentielle / législatives : fiches candidat et pages coalition
        // (routes /candidats/[candidateSlug] et /candidats/coalition/[coalitionSlug]).
        if (!isLocale) {
          try {
            const lists = (await directus.request(
              readItems('election_electoral_lists' as any, {
                fields: ['coalition.political_entity.slug', 'candidates.person.slug'],
                filter: { election: { _eq: election.id }, status: { _eq: 'published' } },
                limit: -1,
              }),
            )) as any[];

            const coalitionSlugs = new Set<string>();
            const candidateSlugs = new Set<string>();
            for (const list of lists) {
              const coalitionSlug = list.coalition?.political_entity?.slug;
              if (coalitionSlug) coalitionSlugs.add(coalitionSlug);
              for (const candidate of list.candidates || []) {
                const personSlug = candidate?.person?.slug;
                if (personSlug) candidateSlugs.add(personSlug);
              }
            }

            for (const slug of coalitionSlugs) {
              urls.push({
                loc: `${base}/candidats/coalition/${slug}`,
                ...(lastmod && { lastmod }),
                changefreq,
                priority: 0.6,
              });
            }
            for (const slug of candidateSlugs) {
              urls.push({
                loc: `${base}/candidats/${slug}`,
                ...(lastmod && { lastmod }),
                changefreq,
                priority: 0.6,
              });
            }
          } catch (sitemapError) {
            console.warn(
              `Erreur sitemap candidats/coalitions (élection ${election.slug}):`,
              sitemapError,
            );
          }
        }

        // 6c. Locales : les listes sont portées par les communes et villes, rattachées à leur
        // département via le référentiel géographique (ancêtre de niveau département).
        // Pages : département (/circonscription/<dept>), coalition × département
        // (/<dept>/coalition/<coal>), coalition × commune (/<dept>/<commune>/coalition/<coal>)
        // et profils candidats (/candidats/<person>). Segment coalition = slug de l'entité
        // politique, sinon id (même règle que la navigation du dashboard).
        if (isLocale) {
          try {
            const [lists, departments, geoSnapshot] = await Promise.all([
              directus.request(
                readItems('election_electoral_lists' as any, {
                  fields: [
                    'constituency.slug',
                    'constituency.type',
                    'constituency.nationale_type',
                    'constituency.geo_entity',
                    'coalition.id',
                    'coalition.political_entity.slug',
                    'candidates.person.slug',
                  ],
                  filter: { election: { _eq: election.id }, status: { _eq: 'published' } },
                  limit: -1,
                }),
              ) as Promise<any[]>,
              directus.request(
                readItems('election_constituencies' as any, {
                  fields: ['slug', 'geo_entity'],
                  filter: { type: { _eq: 'national' }, nationale_type: { _eq: 'departement' } },
                  limit: -1,
                }),
              ) as Promise<any[]>,
              getGeoSnapshot(),
            ]);

            const deptSlugByEntity = new Map<number, string>();
            for (const dept of departments) {
              const entityId = geoEntityIdOf(dept);
              if (entityId !== null && dept.slug) deptSlugByEntity.set(entityId, dept.slug);
            }

            const locs = new Map<string, number>();
            for (const list of lists) {
              const constituency = list.constituency;
              if (
                !constituency?.slug ||
                constituency.type !== 'national' ||
                !isMunicipalConstituencyType(constituency.nationale_type)
              ) {
                continue;
              }
              const deptEntity = geoSnapshot.ancestorOfLevel(
                geoEntityIdOf(constituency),
                'departement',
              );
              const deptSlug = deptEntity ? deptSlugByEntity.get(deptEntity.id) : undefined;
              if (!deptSlug) continue;

              const deptLoc = `${base}/candidats/circonscription/${deptSlug}`;
              locs.set(deptLoc, 0.5);
              const coalitionSegment =
                list.coalition?.political_entity?.slug ||
                (list.coalition?.id ? String(list.coalition.id) : null);
              if (coalitionSegment) {
                locs.set(`${deptLoc}/coalition/${coalitionSegment}`, 0.4);
                locs.set(`${deptLoc}/${constituency.slug}/coalition/${coalitionSegment}`, 0.4);
              }
              for (const candidate of list.candidates || []) {
                const personSlug = candidate?.person?.slug;
                if (personSlug) locs.set(`${base}/candidats/${personSlug}`, 0.4);
              }
            }

            for (const [loc, priority] of locs) {
              urls.push({ loc, ...(lastmod && { lastmod }), changefreq, priority });
            }
          } catch (sitemapError) {
            console.warn(
              `Erreur sitemap circonscriptions (élection ${election.slug}):`,
              sitemapError,
            );
          }
        }
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap élections:', sitemapError);
    }

    // 6. Personnalités publiques
    try {
      const publicPersons = await directus.request(
        readItems('public_persons', {
          fields: ['id', 'slug', 'full_name', 'date_updated'],
          filter: {
            status: { _eq: 'published' },
          },
          limit: -1,
          sort: ['full_name'],
        }),
      );

      for (const person of publicPersons) {
        const personSlug = person.slug || slugify(person.full_name);
        const lastmod = toISODate(person.date_updated);
        urls.push({
          loc: `/personnalites/${person.id}/${personSlug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'monthly',
          priority: 0.7,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap personnalités publiques:', sitemapError);
    }

    // 7. Entités publiques de l'État du Sénégal
    // Source de vérité : les snapshots du décret actif (seules les entités
    // présentes dans ce snapshot existent réellement — les entités supprimées
    // dans n'importe quelle transition passée sont automatiquement exclues).
    try {
      const sitemapDecrees = await directus.request(
        readItems('state_organization_decree', {
          fields: ['id', 'status'],
          filter: { status: { _neq: 'draft' } },
          sort: ['-date_publication'],
          limit: 10,
        }),
      );

      const activeDecree =
        (sitemapDecrees as any[]).find((d: any) => d.status === 'active') ||
        (sitemapDecrees as any[])[0];

      // Pages statiques non auto-découvertes (sous-dossier /organisation)
      urls.push(
        { loc: '/etat-senegal/organisation', changefreq: 'weekly', priority: 0.8 },
        { loc: '/etat-senegal/organisation/changements', changefreq: 'weekly', priority: 0.7 },
      );

      if (activeDecree) {
        // Seules les entités présentes dans le snapshot actif sont vivantes
        const activeSnapshots = await directus.request(
          readItems('state_organization_entity_snapshot', {
            fields: [
              'public_entity.slug',
              'public_entity.date_updated',
              'public_entity.has_public_page',
              'public_entity.entity_type.code',
            ],
            filter: {
              decree: { _eq: activeDecree.id },
              public_entity: {
                has_public_page: { _eq: true },
                slug: { _nnull: true },
                entity_type: { code: { _neq: 'institution' } },
              },
            },
            limit: -1,
          }),
        );

        const seenEntitySlugs = new Set<string>();
        for (const snapshot of activeSnapshots as any[]) {
          const slug = snapshot.public_entity?.slug;
          if (!slug || seenEntitySlugs.has(slug)) continue;
          seenEntitySlugs.add(slug);
          const lastmod = toISODate(snapshot.public_entity?.date_updated);
          urls.push({
            loc: `/etat-senegal/${slug}`,
            ...(lastmod && { lastmod }),
            changefreq: 'monthly',
            priority: 0.7,
          });
        }
      }

      // Institutions : pas de snapshot — requête directe sur state_organization_entity
      // Types concernés : 'institution', 'presidence', 'primature'
      const institutionEntities = await directus.request(
        readItems('state_organization_entity', {
          fields: ['slug', 'date_updated', 'has_public_page'],
          filter: {
            has_public_page: { _eq: true },
            slug: { _nnull: true },
            entity_type: { code: { _in: ['institution', 'presidence', 'primature'] } },
          },
          limit: -1,
        }),
      );

      for (const entity of institutionEntities as any[]) {
        const slug = entity.slug;
        if (!slug) continue;
        const lastmod = toISODate(entity.date_updated);
        urls.push({
          loc: `/etat-senegal/institutions/${slug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'monthly',
          priority: 0.7,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap entités état:', sitemapError);
    }

    // 7e. Votes de l'Assemblée nationale
    try {
      // Page liste
      urls.push({
        loc: '/assemblee-nationale/votes',
        changefreq: 'weekly',
        priority: 0.7,
      });

      const votes = await directus.request(
        readItems('assembly_vote', {
          fields: ['id', 'name', 'slug', 'date'],
          limit: -1,
          sort: ['-date'],
        }),
      );

      for (const vote of votes as any[]) {
        if (!vote.id) continue;
        const slug = vote.slug || generateSlugFromName(vote.name || `vote-${vote.id}`);
        const lastmod = toISODate(vote.date);
        urls.push({
          loc: `/assemblee-nationale/votes/${vote.id}/${slug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'monthly',
          priority: 0.6,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap votes assemblée:', sitemapError);
    }

    // 7f. Questions écrites de l'Assemblée nationale
    try {
      const questions = await directus.request(
        readItems('assembly_question', {
          fields: ['id', 'subject', 'slug', 'question_date', 'date_updated'],
          filter: {
            status: { _eq: 'published' },
          },
          limit: -1,
          sort: ['-question_date'],
        }),
      );

      for (const question of questions as any[]) {
        if (!question.id) continue;
        const slug =
          question.slug || generateSlugFromName(question.subject || `question-${question.id}`);
        const lastmod = toISODate(question.date_updated) || toISODate(question.question_date);
        urls.push({
          loc: `/assemblee-nationale/questions/${question.id}/${slug}`,
          ...(lastmod && { lastmod }),
          changefreq: 'monthly',
          priority: 0.6,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap questions assemblée:', sitemapError);
    }

    // 8. Pages détail Budget (entités publiques : ministères et institutions)
    try {
      const budgetEntities = await directus.request(
        readItems('budget_line', {
          fields: ['public_entity.slug'],
          filter: {
            status: { _eq: 'published' },
            public_entity: { slug: { _nnull: true } },
          },
          limit: -1,
        }),
      );

      // Déduplique les slugs
      const seenSlugs = new Set<string>();
      for (const line of budgetEntities as any[]) {
        const slug = line.public_entity?.slug;
        if (slug && !seenSlugs.has(slug)) {
          seenSlugs.add(slug);
          urls.push({
            loc: `/budget-senegal/${slug}`,
            changefreq: 'monthly',
            priority: 0.7,
          });
        }
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap budget entités:', sitemapError);
    }

    // 9. Gouvernements (historique des gouvernements du Sénégal)
    try {
      // Page historique (frise chronologique)
      urls.push({
        loc: '/gouvernement-senegal/historique',
        changefreq: 'monthly',
        priority: 0.85,
      });

      const governments = await directus.request(
        readItems('governments', {
          fields: ['slug', 'date_updated', 'end_date'],
          filter: {
            status: { _eq: 'published' },
            slug: { _nnull: true },
          },
          limit: -1,
        }),
      );

      for (const gov of governments as any[]) {
        if (!gov.slug) continue;
        const lastmod = toISODate(gov.date_updated);
        urls.push({
          loc: `/gouvernement-senegal/${gov.slug}`,
          ...(lastmod && { lastmod }),
          // Le gouvernement en cours (end_date null) change plus souvent
          changefreq: gov.end_date === null ? 'weekly' : 'yearly',
          priority: gov.end_date === null ? 0.8 : 0.6,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap gouvernements:', sitemapError);
    }

    // 10. Présidents & Premiers ministres (dérivés des gouvernements)
    try {
      urls.push(
        { loc: '/etat-senegal/presidents', changefreq: 'monthly', priority: 0.8 },
        { loc: '/etat-senegal/premiers-ministres', changefreq: 'monthly', priority: 0.8 },
      );

      const leaderGovs = await directus.request(
        readItems('governments', {
          fields: [
            'president.full_name',
            'president.slug',
            'prime_minister.full_name',
            'prime_minister.slug',
          ],
          filter: { status: { _eq: 'published' }, president: { _nnull: true } },
          limit: -1,
        }),
      );

      const presidentSlugs = new Set<string>();
      const pmSlugs = new Set<string>();
      for (const g of leaderGovs as any[]) {
        if (g.president?.full_name) {
          presidentSlugs.add(g.president.slug || generateSlugFromName(g.president.full_name));
        }
        if (g.prime_minister?.full_name) {
          pmSlugs.add(g.prime_minister.slug || generateSlugFromName(g.prime_minister.full_name));
        }
      }
      for (const slug of presidentSlugs) {
        urls.push({ loc: `/etat-senegal/presidents/${slug}`, changefreq: 'yearly', priority: 0.7 });
      }
      for (const slug of pmSlugs) {
        urls.push({
          loc: `/etat-senegal/premiers-ministres/${slug}`,
          changefreq: 'yearly',
          priority: 0.7,
        });
      }
    } catch (sitemapError) {
      console.warn('Erreur sitemap présidents/PM:', sitemapError);
    }

    // 11. Pages statiques : Laissées à l'auto-découverte de Nuxt Sitemap
    // Le module @nuxtjs/seo va automatiquement inclure toutes les pages du dossier /pages
  } catch (error) {
    console.error('Erreur génération sitemap:', error);
  }

  return urls;
});
