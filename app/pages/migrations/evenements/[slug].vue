<script setup lang="ts">
import { truncateText } from '#shared/clean-text';
import { buildMigrationsBreadcrumb, eventLastmod, isEventIndexable } from '#shared/migrations-seo';
import { formatNumber } from '#shared/format';
import { PORTRAIT_SITUATION } from '#shared/migrations-editorial';
import {
  MIGRATIONS_NAME,
  MIGRATIONS_PATHS,
  MIGRATIONS_SHARE_IMAGE,
  MIGRATIONS_TITLE_TEMPLATE,
} from '~/config/migrations';
import type { MapPoint } from '~/components/Migrations/Map.vue';
import type { MigrationsEvent, MigrationsFigureStatus } from '~~/types/migrations';

/**
 * Fiche d'un événement de la chronologie — `/migrations/evenements/<slug>`.
 *
 * Un événement = une fiche, qui regroupe toutes ses sources. Seules les fiches
 * validées par la rédaction existent sur le site public ; un brouillon n'est
 * visible que sur le serveur de développement, signalé par un bandeau. Tout autre
 * slug répond 404.
 *
 * Aucune rubrique vide : un bloc sans contenu (récit, photos, vidéos, portraits,
 * événements liés…) n'est pas rendu.
 */
definePageMeta({ layout: 'migrations', colorMode: 'light' });

const route = useRoute();
const { sheet, demo } = await useMigrationsEventSheet(String(route.params.slug));
const portraitLink = useMigrationsPortraitLink();
const eventLink = useMigrationsEventLink();

if (!sheet) {
  throw createError({ statusCode: 404, statusMessage: 'Événement introuvable', fatal: true });
}
const { event, related, portraits } = sheet;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const NATURE: Record<
  MigrationsEvent['lieu']['nature'],
  { label: string; shape: NonNullable<MapPoint['shape']> }
> = {
  depart: { label: 'Lieu de départ', shape: 'circle' },
  'dernieres-nouvelles': { label: 'Lieu des dernières nouvelles', shape: 'diamond' },
  incident: { label: 'Lieu de l’incident ou du secours', shape: 'square' },
  residence: { label: 'Localité des personnes concernées', shape: 'triangle' },
};
const STATUS: Record<MigrationsFigureStatus, string> = {
  confirme: '',
  provisoire: 'Provisoire',
  inconnu: 'Non communiqué',
};

// ─── Contenu ─────────────────────────────────────────────────────────────────

const dateLabel = event.dateLibelle ?? formatDate(event.dateFait);
const nature = NATURE[event.lieu.nature];
/** Le résumé ouvre la fiche ; le récit ne le répète pas. */
const story = event.recitTexte.filter((paragraph) => paragraph !== event.resume);
const revisions = [...event.revisions].sort((a, b) => a.date.localeCompare(b.date));

const mapPoints: MapPoint[] = event.lieu.cle
  ? [
      {
        id: event.id,
        place: event.lieu.cle,
        label: event.lieu.nom,
        r: 8,
        shape: nature.shape,
        description: `${nature.label} : ${event.lieu.nom}`,
      },
    ]
  : [];

// Vidéos : rien n'est chargé depuis YouTube avant le clic.
const playing = ref<string | null>(null);

// ─── SEO (en dernier) ────────────────────────────────────────────────────────

const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn').replace(
  /\/$/,
  '',
);
const pageUrl = `${siteUrl}${MIGRATIONS_PATHS.events}/${event.slug}`;
const seoTitle = event.titre;
const seoDescription = truncateText(event.resume, 200);
const shareImage = event.photo
  ? `${siteUrl}${event.photo.src}`
  : `${siteUrl}${MIGRATIONS_SHARE_IMAGE.path}`;

// Contenu éditorial daté : `Article`, jamais `Event` (un naufrage n'est pas un « événement » au sens de schema.org).
const articleSchema = {
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: truncateText(event.titre, 110),
  description: seoDescription,
  url: pageUrl,
  mainEntityOfPage: pageUrl,
  image: [shareImage],
  datePublished: event.datePublication ?? event.dateMaj,
  dateModified: eventLastmod(event) ?? event.dateMaj,
  inLanguage: 'fr',
  contentLocation: { '@type': 'Place', name: `${event.lieu.nom}, Sénégal` },
  author: { '@type': 'Organization', name: 'Vie-Publique.sn', url: siteUrl },
  publisher: { '@type': 'Organization', name: 'Vie-Publique.sn', url: siteUrl },
  citation: event.sources.map((source) => source.url),
};

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogUrl: pageUrl,
  ogTitle: event.titre,
  ogDescription: seoDescription,
  ogType: 'article',
  ogImage: shareImage,
  ogImageAlt: event.photo?.alt,
  articlePublishedTime: event.datePublication ?? event.dateMaj,
  articleModifiedTime: event.dateMaj,
  twitterCard: 'summary_large_image',
  twitterTitle: event.titre,
  twitterDescription: seoDescription,
  twitterImage: shareImage,
});
const breadcrumbSchema = buildMigrationsBreadcrumb(siteUrl, [
  { name: MIGRATIONS_NAME, path: MIGRATIONS_PATHS.dashboard },
  { name: 'Chronologie des événements', path: MIGRATIONS_PATHS.events },
  { name: event.titre, path: `${MIGRATIONS_PATHS.events}/${event.slug}` },
]);

// Une fiche validée mais trop mince reste consultable, sans être proposée aux moteurs.
useMigrationsRobots({ documented: isEventIndexable(event) });

useHead({
  titleTemplate: MIGRATIONS_TITLE_TEMPLATE,
  link: [{ rel: 'canonical', href: pageUrl }],
  script: [
    {
      key: 'ld-migrations-fil',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(breadcrumbSchema),
    },
    {
      key: 'ld-evenement',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(articleSchema),
    },
  ],
});
</script>

<template>
  <article class="obs-wrap obs-evt">
    <!-- Retiré du build de production, comme les brouillons eux-mêmes -->
    <DevOnly>
      <p v-if="demo || event.brouillon" class="obs-evt-dev" role="note">
        <template v-if="demo">
          Mode démonstration : cette fiche est fictive et ne décrit aucun fait réel.
        </template>
        <template v-else>
          Brouillon : fiche non validée par la rédaction, visible uniquement en développement.
        </template>
      </p>
    </DevOnly>

    <nav aria-label="Fil d’Ariane" class="text-[13px]">
      <ol class="obs-t3 flex flex-wrap items-center gap-x-2 gap-y-1">
        <li>
          <MigrationsNavLink :path="MIGRATIONS_PATHS.dashboard" class="obs-link">
            {{ MIGRATIONS_NAME }}
          </MigrationsNavLink>
        </li>
        <li aria-hidden="true">›</li>
        <li>
          <MigrationsNavLink :path="MIGRATIONS_PATHS.events" class="obs-link">
            Chronologie
          </MigrationsNavLink>
        </li>
        <li aria-hidden="true">›</li>
        <li class="obs-t2" aria-current="page">{{ event.lieu.nom }}</li>
      </ol>
    </nav>

    <header class="obs-evt-head">
      <p v-if="event.type" class="obs-evt-type">{{ event.type }}</p>
      <h1 class="obs-serif obs-t1 mt-2 text-[30px] leading-[1.15] sm:text-[44px]">
        {{ event.titre }}
      </h1>
      <p class="obs-t2 mt-4 text-[15px] sm:text-base">
        <time :datetime="event.dateFait" class="obs-t1 font-semibold">{{ cap(dateLabel) }}</time>
        <span aria-hidden="true"> · </span>{{ event.lieu.nom }}
      </p>
      <div class="obs-t3 mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
        <p>
          Mis à jour le <time :datetime="event.dateMaj">{{ formatDate(event.dateMaj) }}</time>
        </p>
        <MigrationsShareButton hash="" class="obs-evt-share" />
      </div>
    </header>

    <figure v-if="event.photo" class="obs-evt-photo">
      <img
        :src="event.photo.src"
        :alt="event.photo.alt"
        width="1600"
        height="900"
        fetchpriority="high"
        decoding="async"
      />
      <figcaption class="obs-t3 mt-2 text-[13px] leading-snug">
        <span v-if="event.photo.illustration" class="obs-t2 font-semibold">
          Photo d’illustration.
        </span>
        <template v-if="event.photo.legende"> {{ event.photo.legende }}</template>
        © {{ event.photo.credit }}
        <template v-if="event.photo.source">
          ·
          <a
            v-if="event.photo.sourceUrl"
            :href="event.photo.sourceUrl"
            target="_blank"
            rel="noopener"
            class="obs-link"
            >{{ event.photo.source }}<span class="sr-only"> (nouvel onglet)</span></a
          >
          <template v-else>{{ event.photo.source }}</template>
        </template>
      </figcaption>
    </figure>

    <div class="obs-evt-grid">
      <div class="obs-evt-main">
        <p class="obs-serif obs-t1 text-[20px] leading-[1.6] sm:text-[22px]">
          {{ event.resume }}
        </p>

        <section v-if="story.length" aria-labelledby="evt-recit" class="mt-10">
          <h2 id="evt-recit" class="obs-block-title">Ce que l’on sait</h2>
          <p
            v-for="(paragraph, i) in story"
            :key="i"
            class="obs-t1 mt-4 text-[17px] leading-[1.75]"
          >
            {{ paragraph }}
          </p>
        </section>

        <section v-if="revisions.length" aria-labelledby="evt-revisions" class="mt-10">
          <h2 id="evt-revisions" class="obs-block-title">L’évolution du bilan</h2>
          <ol class="obs-evt-steps mt-4">
            <li v-for="(step, i) in revisions" :key="i">
              <p class="obs-t3 text-sm font-semibold">
                <time :datetime="step.date">{{ formatDate(step.date) }}</time>
              </p>
              <p class="obs-t1 text-[15px] leading-relaxed">
                <strong v-if="step.valeur !== null" class="obs-num">
                  {{ formatNumber(step.valeur) }}
                </strong>
                {{ step.libelle }}
                <span class="obs-t3">· {{ step.source }}</span>
              </p>
            </li>
          </ol>
        </section>

        <section v-if="event.photos.length" aria-labelledby="evt-photos" class="mt-10">
          <h2 id="evt-photos" class="obs-block-title">En images</h2>
          <div class="mt-4 grid gap-5 sm:grid-cols-2">
            <figure v-for="photo in event.photos" :key="photo.src">
              <img
                :src="photo.src"
                :alt="photo.alt"
                loading="lazy"
                decoding="async"
                width="800"
                height="533"
                class="obs-evt-thumb"
              />
              <figcaption class="obs-t3 mt-1.5 text-[13px] leading-snug">
                <span v-if="photo.illustration" class="obs-t2 font-semibold">
                  Photo d’illustration.
                </span>
                <template v-if="photo.legende"> {{ photo.legende }}</template>
                © {{ photo.credit }}
              </figcaption>
            </figure>
          </div>
        </section>

        <section v-if="event.videos.length" aria-labelledby="evt-videos" class="mt-10">
          <h2 id="evt-videos" class="obs-block-title">En vidéo</h2>
          <div class="mt-4 grid gap-5">
            <div v-for="video in event.videos" :key="video.youtubeId">
              <div class="obs-evt-video">
                <iframe
                  v-if="playing === video.youtubeId"
                  :src="`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0`"
                  :title="video.titre"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowfullscreen
                />
                <button
                  v-else
                  type="button"
                  class="obs-evt-play"
                  @click="playing = video.youtubeId"
                >
                  <img
                    :src="`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <span class="obs-evt-playicon" aria-hidden="true">▶</span>
                  <span class="sr-only">Lire la vidéo : {{ video.titre }}</span>
                </button>
              </div>
              <p class="obs-t2 mt-2 text-sm">
                {{ video.titre }} ·
                <a :href="video.url" target="_blank" rel="noopener" class="obs-link">
                  Voir sur YouTube<span class="sr-only"> (nouvel onglet)</span>
                </a>
              </p>
            </div>
          </div>
        </section>

        <section v-if="portraits.length" aria-labelledby="evt-portraits" class="mt-10">
          <h2 id="evt-portraits" class="obs-block-title">Portraits liés à cet événement</h2>
          <ul class="obs-rule mt-3 border-t">
            <li v-for="portrait in portraits" :key="portrait.id" class="obs-rule border-b py-3">
              <NuxtLink :to="portraitLink(portrait.slug)" class="group block">
                <span class="obs-serif obs-t1 block text-lg leading-snug group-hover:underline">
                  {{ portrait.nomPublic }}
                </span>
                <span class="obs-t2 block text-sm">
                  {{ PORTRAIT_SITUATION[portrait.statut] }} · {{ portrait.dernieresNouvelles }}
                </span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <section v-if="event.articles.length" aria-labelledby="evt-articles" class="mt-10">
          <h2 id="evt-articles" class="obs-block-title">Sur Vie-Publique.sn</h2>
          <ul class="obs-rule mt-3 border-t">
            <li v-for="article in event.articles" :key="article.to" class="obs-rule border-b py-3">
              <NuxtLink :to="article.to" class="obs-link text-[15px]">{{ article.titre }}</NuxtLink>
            </li>
          </ul>
        </section>

        <section aria-labelledby="evt-sources" class="mt-10">
          <h2 id="evt-sources" class="obs-block-title">Sources</h2>
          <ul class="obs-rule mt-3 border-t">
            <li v-for="source in event.sources" :key="source.url" class="obs-rule border-b py-3">
              <a :href="source.url" target="_blank" rel="noopener" class="obs-link text-[15px]">
                {{ source.titre }}<span class="sr-only"> (nouvel onglet)</span>
              </a>
              <span class="obs-t3 block text-sm">
                {{ source.media
                }}<template v-if="source.date"> · {{ formatDate(source.date) }}</template>
              </span>
            </li>
          </ul>
        </section>
      </div>

      <aside class="obs-evt-side">
        <section v-if="event.chiffres.length" aria-labelledby="evt-bilan">
          <h2 id="evt-bilan" class="obs-evt-sidetitle">Bilan</h2>
          <dl class="obs-evt-figures">
            <div v-for="figure in event.chiffres" :key="figure.cle + figure.libelle">
              <dd class="obs-num obs-t1">
                {{ figure.valeur === null ? '—' : formatNumber(figure.valeur) }}
              </dd>
              <dt class="obs-t2">
                {{ figure.libelle }}
                <span v-if="STATUS[figure.statut]" class="obs-t3 block text-xs">
                  {{ STATUS[figure.statut] }}
                </span>
              </dt>
            </div>
          </dl>
          <p v-if="event.attribution" class="obs-t3 mt-3 text-[13px] leading-snug">
            Selon : {{ event.attribution }}
          </p>
        </section>

        <section v-if="mapPoints.length" aria-labelledby="evt-lieu" class="mt-8">
          <h2 id="evt-lieu" class="obs-evt-sidetitle">{{ nature.label }}</h2>
          <div class="obs-dark obs-evt-map mt-3">
            <MigrationsMap
              view="senegal"
              :uid="`evt-${event.id}`"
              :title="`${nature.label} : ${event.lieu.nom}`"
              description="Carte du Sénégal. Le repère marque le centre de la localité, pas un point précis du littoral."
              :points="mapPoints"
              :selected="event.id"
              passive
            />
          </div>
          <p class="obs-t3 mt-2 text-[13px] leading-snug">
            {{ event.lieu.nom }} · repère au centre de la localité.
            <MigrationsNavLink
              :path="MIGRATIONS_PATHS.dashboard"
              hash="carte"
              :query="{ vue: 'evenements', lieu: event.id }"
              class="obs-link"
            >
              Voir sur la carte
            </MigrationsNavLink>
          </p>
        </section>
        <p v-else class="obs-t3 mt-8 text-[13px] leading-snug">
          {{ nature.label }} : {{ event.lieu.nom }}.
        </p>
      </aside>
    </div>

    <aside v-if="related.length" aria-labelledby="evt-autres" class="obs-rule mt-14 border-t pt-8">
      <h2 id="evt-autres" class="obs-block-title">Événements liés</h2>
      <ul class="mt-4 grid gap-x-8 sm:grid-cols-3">
        <li v-for="other in related" :key="other.id" class="obs-rule border-b py-3 sm:border-b-0">
          <NuxtLink :to="eventLink(other.slug)" class="group block">
            <span class="obs-t3 block text-[13px]">
              {{ formatDate(other.dateFait) }} · {{ other.lieu.nom }}
            </span>
            <span class="obs-serif obs-t1 mt-1 block text-lg leading-snug group-hover:underline">
              {{ other.titre }}
            </span>
          </NuxtLink>
        </li>
      </ul>
    </aside>

    <p class="mt-10 text-[15px]">
      <MigrationsNavLink :path="MIGRATIONS_PATHS.events" class="obs-link">
        <span aria-hidden="true">←</span> Toute la chronologie
      </MigrationsNavLink>
    </p>
  </article>
</template>

<style scoped>
.obs-evt {
  padding-top: 1.5rem;
  padding-bottom: 4rem;
}

.obs-evt-dev {
  margin-bottom: 1.25rem;
  padding: 0.6rem 0.9rem;
  border: 1px dashed var(--obs-ink-3);
  color: var(--obs-ink-2);
  font-size: 0.875rem;
}

.obs-evt-head {
  max-width: 52rem;
  margin-top: 1.5rem;
}

.obs-evt-type {
  color: var(--obs-accent);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.obs-evt-share {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  color: var(--obs-accent);
  font-weight: 500;
}

.obs-evt-photo {
  margin-top: 1.75rem;
}

.obs-evt-photo img {
  width: 100%;
  max-height: 34rem;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  object-fit: cover;
}

.obs-evt-thumb {
  width: 100%;
  aspect-ratio: 3 / 2;
  border-radius: 4px;
  object-fit: cover;
}

.obs-evt-grid {
  display: grid;
  margin-top: 2.25rem;
  gap: 2.5rem;
}

.obs-evt-main {
  min-width: 0;
  max-width: 44rem;
}

/* Téléphone : le bilan vient juste après le résumé d'ouverture de page. */
.obs-evt-side {
  order: -1;
  min-width: 0;
}

@media (min-width: 1024px) {
  .obs-evt {
    padding-top: 2.5rem;
  }

  .obs-evt-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 20rem);
    align-items: start;
    gap: 4.5rem;
  }

  .obs-evt-side {
    position: sticky;
    top: 5.5rem;
    order: 0;
  }
}

.obs-evt-sidetitle {
  color: var(--obs-ink-3);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.obs-evt-figures {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 0.75rem;
  gap: 1.1rem 1.5rem;
}

.obs-evt-figures > div {
  display: flex;
  flex-direction: column;
}

.obs-evt-figures dd {
  font-size: 1.875rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.1;
}

.obs-evt-figures dt {
  margin-top: 0.2rem;
  font-size: 0.875rem;
  line-height: 1.35;
}

.obs-evt-map {
  overflow: hidden;
  border-radius: 6px;
  background: var(--obs-bg);
}

.obs-evt-steps {
  border-left: 1px solid var(--obs-rule);
}

.obs-evt-steps li {
  position: relative;
  padding: 0 0 1.1rem 1.25rem;
}

.obs-evt-steps li::before {
  position: absolute;
  top: 0.4rem;
  left: -4px;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--obs-ink-3);
  content: '';
}

.obs-evt-steps li:last-child {
  padding-bottom: 0;
}

.obs-evt-video {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  background: #071d2b;
}

.obs-evt-video iframe,
.obs-evt-play,
.obs-evt-play img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.obs-evt-play img {
  object-fit: cover;
  opacity: 0.85;
}

.obs-evt-playicon {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  width: 4rem;
  height: 4rem;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: rgb(7 29 43 / 0.8);
  color: #fff;
  font-size: 1.25rem;
  transform: translate(-50%, -50%);
}
</style>
