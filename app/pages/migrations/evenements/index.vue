<script setup lang="ts">
import { buildEventsCollection, buildMigrationsBreadcrumb } from '#shared/migrations-seo';
import photosJson from '~/assets/data/migrations/photos.json';
import { MIGRATIONS_NAME, MIGRATIONS_PATHS, MIGRATIONS_TITLE_TEMPLATE } from '~/config/migrations';
import type { MigrationsPhoto } from '~~/types/migrations';

/**
 * Chronologie complète des événements — `/migrations/evenements`.
 *
 * Seules les fiches validées par la rédaction y figurent. Sur le serveur de
 * développement, les brouillons sont ajoutés pour relecture et marqués comme tels.
 */
definePageMeta({ layout: 'migrations', colorMode: 'light' });

const route = useRoute();
const photo =
  (photosJson.emplacements as Record<string, MigrationsPhoto | null>).chronologie ?? null;
const { events, drafts, demo } = await useMigrationsEvents();

// Filtres : lus dans l'URL de façon SYNCHRONE (lien partagé rendu côté serveur).
const queryValue = (key: string) => {
  const raw = route.query[key];
  return typeof raw === 'string' ? raw : '';
};
const year = ref(queryValue('annee'));
const place = ref(queryValue('localite'));

// Mesure d'audience : la chronologie complète a été ouverte.
onMounted(() =>
  useMigrationsAnalytics().track('migrations_view_timeline', { surface: 'chronologie' }),
);

// ─── SEO (en dernier) ────────────────────────────────────────────────────────

const seoTitle = 'Naufrages et secours en mer au Sénégal';
const seoDescription = `Naufrages, secours en mer et pirogues sans nouvelles au départ du Sénégal : la chronologie des événements documentés par l’${MIGRATIONS_NAME}, avec leurs sources.`;
const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn').replace(
  /\/$/,
  '',
);

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogUrl: `${siteUrl}${MIGRATIONS_PATHS.events}`,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
});
const collectionSchema = buildEventsCollection(events, {
  siteUrl,
  title: seoTitle,
  description: seoDescription,
});
const breadcrumbSchema = buildMigrationsBreadcrumb(siteUrl, [
  { name: MIGRATIONS_NAME, path: MIGRATIONS_PATHS.dashboard },
  { name: 'Chronologie des événements', path: MIGRATIONS_PATHS.events },
]);

useHead({
  titleTemplate: MIGRATIONS_TITLE_TEMPLATE,
  // Les filtres (`annee`, `localite`) désignent la même chronologie : une seule adresse canonique.
  link: [{ rel: 'canonical', href: `${siteUrl}${MIGRATIONS_PATHS.events}` }],
  script: [
    {
      key: 'ld-migrations-chronologie',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(collectionSchema),
    },
    {
      key: 'ld-migrations-fil',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(breadcrumbSchema),
    },
  ],
});
</script>

<template>
  <div>
    <!-- Aperçu de développement : retiré du build de production -->
    <DevOnly>
      <p v-if="demo || drafts" class="obs-events-dev" role="status">
        <template v-if="demo">
          Aperçu de développement · événements <strong>fictifs</strong>, absents du site public.
        </template>
        <template v-else>
          Aperçu de développement · {{ drafts }} fiche{{ drafts > 1 ? 's' : '' }} en
          <strong>brouillon</strong>, absente{{ drafts > 1 ? 's' : '' }} du site public tant que la
          rédaction ne l{{ drafts > 1 ? 'es' : '’' }} a pas validée{{ drafts > 1 ? 's' : '' }}.
        </template>
      </p>
    </DevOnly>

    <MigrationsPageBand title="Chronologie des événements" crumb="Chronologie">
      <p>Naufrages, secours en mer et pirogues sans nouvelles, au départ du Sénégal.</p>
    </MigrationsPageBand>

    <div class="obs-wrap obs-events">
      <MigrationsPhoto
        v-if="photo"
        :photo="photo"
        ratio="21/9"
        sizes="(min-width: 1024px) 72rem, 100vw"
        eager
        class="mb-10"
      />
      <MigrationsTimeline
        v-if="events.length"
        v-model:year="year"
        v-model:place="place"
        :events="events"
        filters
        year-tag="h2"
        class="max-w-4xl"
      />
      <p v-else class="obs-serif obs-t1 max-w-2xl text-2xl leading-snug sm:text-[28px]">
        Les premiers événements sont en cours de validation par la rédaction.
      </p>

      <footer class="obs-rule obs-t2 mt-14 border-t pt-6 text-sm leading-relaxed">
        <p class="max-w-2xl">
          Chaque fiche regroupe les sources d’un même événement et indique à qui le bilan est
          attribué.
          <NuxtLink to="/contact" class="obs-link">Signaler une erreur</NuxtLink>
        </p>
        <p class="mt-4">
          <MigrationsNavLink :path="MIGRATIONS_PATHS.dashboard" hash="actualites" class="obs-link">
            <span aria-hidden="true">←</span> Retour au tableau de bord
          </MigrationsNavLink>
        </p>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.obs-events {
  padding-block: 2.75rem 4rem;
}

.obs-events-dev {
  padding: 0.5rem 1.25rem;
  background: var(--obs-sand);
  color: #102532;
  font-size: 0.8125rem;
  text-align: center;
}
</style>
