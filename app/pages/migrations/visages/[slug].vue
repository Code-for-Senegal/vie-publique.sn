<script setup lang="ts">
import { PORTRAIT_SITUATION } from '#shared/migrations-editorial';
import { MIGRATIONS_NAME, MIGRATIONS_PATHS, MIGRATIONS_TITLE_TEMPLATE } from '~/config/migrations';
import type { MigrationsPortraitLinkType } from '~~/types/migrations';

/**
 * Fiche d'un portrait de « Les visages du drame » — adresse partageable
 * `/migrations/visages/<slug>`.
 *
 * Seules les fiches PUBLIÉES existent : validées, avec l'accord de diffusion de la
 * famille, sans mineur identifiable (voir toPublicPortraits). Tout autre slug
 * répond 404. La fiche ne montre que les champs publics ; ni contact, ni note de
 * travail, ni preuve d'accord n'atteignent cette page.
 * Une fiche nominative reste TOUJOURS en `noindex` (posé par le layout), même
 * quand le reste de la section est référencé.
 */
definePageMeta({ layout: 'migrations', colorMode: 'light' });

const route = useRoute();
// Seule CETTE fiche est chargée : ni l'annuaire, ni les autres récits.
const { sheet, demo, priv } = await useMigrationsPortraitSheet(String(route.params.slug));
const portraitLink = useMigrationsPortraitLink();
const eventLink = useMigrationsEventLink();

if (!sheet) {
  throw createError({ statusCode: 404, statusMessage: 'Portrait introuvable', fatal: true });
}
const { portrait, event, others, attribution } = sheet;
/** Fiche en attente de vérification (prévisualisation privée locale uniquement). */
const pending = portrait.statut === 'a-verifier';
/** Signalement daté, repris tel quel : la situation d'aujourd'hui n'est pas affirmée. */
const reported = portrait.statut === 'signale';
/** « Signalé sans nouvelles en octobre 2024 » — jamais le statut sans sa date. */
const situationLabel = reported
  ? `${PORTRAIT_SITUATION.signale} en ${portrait.signalement}`
  : PORTRAIT_SITUATION[portrait.statut];

const formatDate = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : iso;

/** Ce que l'on sait, champ par champ. Un champ non validé n'est pas affiché. */
const facts = [
  { label: 'Âge au moment du signalement', value: portrait.age },
  { label: 'Localité d’origine', value: portrait.localite },
  { label: reported ? 'Date du départ rapportée' : 'Date du départ', value: portrait.departDate },
  {
    label: pending ? 'Départ rapporté' : reported ? 'Lieu du départ rapporté' : 'Lieu du départ',
    value: portrait.departLieu,
  },
  {
    label: pending || reported ? 'Dernier contact rapporté' : 'Dernières nouvelles',
    value: portrait.dernieresNouvelles,
  },
].filter((fact): fact is { label: string; value: string } => !!fact.value);

const LINK_GROUPS: { type: MigrationsPortraitLinkType; title: string }[] = [
  { type: 'video', title: 'Témoignages vidéo de la famille' },
  { type: 'reportage', title: 'Reportages' },
  { type: 'publication', title: 'Publications d’origine' },
  { type: 'article', title: 'Articles complémentaires' },
];
const linkGroups = LINK_GROUPS.map((group) => ({
  ...group,
  links: portrait.liens.filter((link) => link.type === group.type),
})).filter((group) => group.links.length);

// Mesure d'audience : une fiche a été ouverte — sans dire laquelle (ni nom, ni identifiant).
onMounted(() => useMigrationsAnalytics().track('migrations_view_portraits', { surface: 'fiche' }));

// ─── SEO (en dernier) ────────────────────────────────────────────────────────
// Fiche nominative : `noindex` posé par le layout, quel que soit le référencement
// du reste de la section. Elle garde un titre et une description propres pour le partage.
const seoTitle = `${portrait.nomPublic} · Les visages du drame`;
const seoDescription = pending
  ? 'Fiche en cours de validation — prévisualisation privée.'
  : reported
    ? `${situationLabel}. Portrait publié par l’${MIGRATIONS_NAME} avec l’accord de la famille.`
    : `${PORTRAIT_SITUATION[portrait.statut]}. Dernières nouvelles : ${portrait.dernieresNouvelles}. Portrait publié par l’${MIGRATIONS_NAME} avec l’accord de la famille.`;
const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn').replace(
  /\/$/,
  '',
);
const pageUrl = `${siteUrl}${MIGRATIONS_PATHS.faces}/${portrait.slug}`;

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogUrl: pageUrl,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'article',
  twitterCard: 'summary',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
});
useHead({
  titleTemplate: MIGRATIONS_TITLE_TEMPLATE,
  link: [{ rel: 'canonical', href: pageUrl }],
});
</script>

<template>
  <article class="obs-wrap obs-fiche">
    <!-- Retiré du build de production, comme le mode démonstration lui-même -->
    <DevOnly>
      <p v-if="priv" class="obs-fiche-demo" role="note">
        Prévisualisation privée : fiche en cours de validation, absente du site public. Nom,
        situation actuelle, photographie et accord de la famille restent à vérifier.
      </p>
      <p v-else-if="demo" class="obs-fiche-demo" role="note">
        Mode démonstration : cette fiche est fictive et ne décrit aucune personne réelle.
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
          <MigrationsNavLink :path="MIGRATIONS_PATHS.faces" class="obs-link">
            Les visages du drame
          </MigrationsNavLink>
        </li>
        <li aria-hidden="true">›</li>
        <li class="obs-t2" aria-current="page">{{ portrait.nomPublic }}</li>
      </ol>
    </nav>

    <div class="obs-fiche-grid mt-6" :class="{ 'is-text': !portrait.photo }">
      <header class="min-w-0">
        <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
          {{ pending ? 'Fiche en attente' : 'Portrait' }} ·
          {{ PORTRAIT_SITUATION[portrait.statut] }}
        </p>
        <h1 class="obs-serif obs-t1 mt-2 text-[34px] leading-tight sm:text-[44px]">
          {{ portrait.nomPublic }}
        </h1>
        <p class="obs-t2 mt-3 text-[17px] leading-relaxed">
          <template v-if="pending">
            Signalement relevé dans une publication. La situation actuelle de cette personne n’est
            pas vérifiée.
          </template>
          <template v-else-if="reported">
            {{ situationLabel }}. L’Observatoire ne dispose pas d’information plus récente sur sa
            situation.
          </template>
          <template v-else-if="portrait.statut === 'disparu'">
            Sa famille est sans nouvelles depuis {{ portrait.dernieresNouvelles }}.
          </template>
          <template v-else-if="portrait.statut === 'retrouve'">
            Le contact avec sa famille a été rétabli. Dernières nouvelles :
            {{ portrait.dernieresNouvelles }}.
          </template>
          <template v-else>
            Son décès a été confirmé. Dernières nouvelles : {{ portrait.dernieresNouvelles }}.
          </template>
        </p>

        <dl class="obs-fiche-facts">
          <div v-for="fact in facts" :key="fact.label">
            <dt class="obs-t3 text-sm">{{ fact.label }}</dt>
            <dd class="obs-t1 text-[15px] font-medium">{{ fact.value }}</dd>
          </div>
          <div>
            <dt class="obs-t3 text-sm">
              {{ pending ? 'Situation' : reported ? 'Signalement' : 'Situation vérifiée' }}
            </dt>
            <dd class="obs-t1 text-[15px] font-medium">
              {{ situationLabel }}
              <span v-if="portrait.miseAJour" class="obs-t3 font-normal">
                · {{ pending ? 'fiche relue le' : reported ? 'fiche validée le' : 'vérifiée le' }}
                {{ formatDate(portrait.miseAJour) }}
              </span>
            </dd>
          </div>
        </dl>
      </header>

      <MigrationsPhoto
        v-if="portrait.photo"
        :photo="{ ...portrait.photo, alt: `Portrait de ${portrait.nomPublic}` }"
        ratio="4/5"
        sizes="(min-width: 1024px) 24rem, 100vw"
        eager
        class="obs-fiche-photo"
      />
    </div>

    <div class="obs-fiche-body">
      <section v-if="portrait.recit" aria-labelledby="fiche-recit">
        <h2 id="fiche-recit" class="obs-block-title">Son histoire</h2>
        <p class="obs-t1 mt-3 whitespace-pre-line text-[17px] leading-[1.75]">
          {{ portrait.recit }}
        </p>
      </section>

      <section
        v-if="portrait.chronologie.length"
        aria-labelledby="fiche-chrono"
        :class="{ 'mt-10': portrait.recit }"
      >
        <h2 id="fiche-chrono" class="obs-block-title">
          {{ pending ? 'Éléments relevés' : 'Chronologie' }}
        </h2>
        <ol class="obs-fiche-chrono mt-4">
          <li v-for="(step, i) in portrait.chronologie" :key="i">
            <p class="obs-t3 text-sm font-semibold">{{ step.date }}</p>
            <p class="obs-t1 text-[15px] leading-relaxed">{{ step.texte }}</p>
          </li>
        </ol>
      </section>

      <section v-if="event" aria-labelledby="fiche-evenement" class="mt-10">
        <h2 id="fiche-evenement" class="obs-block-title">Événement lié</h2>
        <p class="obs-t2 mt-2 text-[15px] leading-relaxed">
          <NuxtLink :to="eventLink(event.slug)" class="obs-link">{{ event.titre }}</NuxtLink>
          · {{ formatDate(event.date) }}<template v-if="event.lieu">, {{ event.lieu }}</template>
        </p>
      </section>

      <section
        v-for="group in linkGroups"
        :key="group.type"
        :aria-labelledby="`fiche-liens-${group.type}`"
        class="mt-10"
      >
        <h2 :id="`fiche-liens-${group.type}`" class="obs-block-title">{{ group.title }}</h2>
        <ul class="obs-rule mt-3 border-t">
          <li v-for="link in group.links" :key="link.url" class="obs-rule border-b py-3">
            <a :href="link.url" target="_blank" rel="noopener" class="obs-link text-[15px]">
              {{ link.titre }}<span class="sr-only"> (nouvel onglet)</span>
            </a>
            <span v-if="link.media" class="obs-t3 block text-sm">{{ link.media }}</span>
          </li>
        </ul>
      </section>

      <footer class="obs-rule obs-t2 mt-12 space-y-2 border-t pt-5 text-sm leading-relaxed">
        <p v-if="portrait.sourcePublique">
          Source :
          <a :href="portrait.sourcePublique.url" target="_blank" rel="noopener" class="obs-link">
            {{ portrait.sourcePublique.titre }}<span class="sr-only"> (nouvel onglet)</span>
          </a>
        </p>
        <p v-if="portrait.miseAJour && !pending">
          {{ reported ? 'Fiche validée le' : 'Dernière vérification :' }}
          {{ formatDate(portrait.miseAJour) }}.
        </p>
        <p v-if="attribution">
          Cette rubrique s’appuie sur le travail de documentation mené depuis novembre 2023 par le
          journaliste Ayoba Faye dans le cadre de l’initiative #PortésDisparus.
        </p>
        <p v-if="pending">
          Fiche non publiée : aucun récit n’a été rédigé, l’accord de la famille et la situation
          actuelle restent à vérifier.
        </p>
        <p v-else>
          Ce portrait est publié avec l’accord de la famille. Il ne s’ajoute à aucun décompte de
          l’Observatoire.
        </p>
        <p>
          <NuxtLink to="/contact" class="obs-link">Demander une correction ou un retrait</NuxtLink>
        </p>
      </footer>
    </div>

    <aside v-if="others.length" aria-labelledby="fiche-autres" class="obs-rule mt-14 border-t pt-8">
      <h2 id="fiche-autres" class="obs-block-title">Autres portraits</h2>
      <ul class="mt-4 grid gap-x-8 sm:grid-cols-3">
        <li v-for="other in others" :key="other.id" class="obs-rule border-b py-3 sm:border-b-0">
          <NuxtLink :to="portraitLink(other.slug)" class="group block">
            <span class="obs-serif obs-t1 block text-lg leading-snug group-hover:underline">
              {{ other.nomPublic }}
            </span>
            <span class="obs-t2 block text-sm">
              {{ PORTRAIT_SITUATION[other.statut]
              }}<template v-if="other.statut === 'signale'"> en {{ other.signalement }}</template
              ><template v-else-if="other.dernieresNouvelles">
                · {{ other.dernieresNouvelles }}</template
              >
            </span>
          </NuxtLink>
        </li>
      </ul>
      <p class="mt-6 text-sm">
        <MigrationsNavLink :path="MIGRATIONS_PATHS.faces" class="obs-link">
          Voir tous les portraits
        </MigrationsNavLink>
      </p>
    </aside>
  </article>
</template>

<style scoped>
.obs-fiche {
  padding-top: 1.5rem;
  padding-bottom: 4rem;
}

.obs-fiche-demo {
  margin-bottom: 1.25rem;
  padding: 0.6rem 0.9rem;
  border: 1px dashed var(--obs-ink-3);
  color: var(--obs-ink-2);
  font-size: 0.875rem;
}

.obs-fiche-grid {
  display: grid;
  gap: 1.75rem;
}

/* Téléphone : la photo vient avant le texte, dans un cadre contenu. */
.obs-fiche-photo {
  order: -1;
  max-width: 20rem;
}

@media (min-width: 768px) {
  .obs-fiche {
    padding-top: 2.5rem;
  }

  .obs-fiche-grid {
    grid-template-columns: minmax(0, 24rem) minmax(0, 1fr);
    align-items: start;
    gap: 3.5rem;
  }

  .obs-fiche-photo {
    order: -1;
    max-width: none;
  }
}

.obs-fiche-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  margin-top: 1.75rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--obs-rule);
  gap: 1rem 2rem;
}

.obs-fiche-body {
  max-width: 44rem;
  margin-top: 2.5rem;
}

/* Sans photographie : une seule colonne de lecture, sans vide à droite. */
.obs-fiche-grid.is-text {
  grid-template-columns: minmax(0, 44rem);
}

.obs-fiche-chrono {
  border-left: 1px solid var(--obs-rule);
}

.obs-fiche-chrono li {
  position: relative;
  padding: 0 0 1.1rem 1.25rem;
}

.obs-fiche-chrono li::before {
  position: absolute;
  top: 0.4rem;
  left: -4px;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--obs-ink-3);
  content: '';
}

.obs-fiche-chrono li:last-child {
  padding-bottom: 0;
}
</style>
