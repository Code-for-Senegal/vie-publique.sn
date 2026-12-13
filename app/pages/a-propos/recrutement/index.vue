<script setup lang="ts">
import type { VpJobListItem } from '~~/types/vp-job';
import { categoryIcon, contractTypeLabel, deadlineHint, jobStateLabel } from '~/config/jobs.config';

// Pas de marque ici : le `titleTemplate` global l'ajoute déjà.
const seoTitle = 'Recrutement : postes, missions et stages';
const seoDescription =
  "Postes, missions et stages ouverts à l'association Vie Publique Sénégal : contribuez à la transparence de l'information publique au Sénégal.";
const seoImgPath = 'https://www.vie-publique.sn/images/share-linkedin.png';
const seoPageUrl = 'https://www.vie-publique.sn/a-propos/recrutement';

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogImage: seoImgPath,
  ogUrl: seoPageUrl,
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
  twitterImage: seoImgPath,
  twitterCard: 'summary_large_image',
});

// Offres servies par Directus (`vp_jobs`). Les groupes sont constitués côté
// serveur, qui filtre aussi les brouillons.
const { openJobs, expiredJobs, total, loading, error, refresh } = useVpJobs();

/** Lieu · contrat · rémunération : seuls les champs renseignés (tous nullables en base). */
const jobMeta = (job: VpJobListItem): string =>
  [job.location, job.contract_type ? contractTypeLabel[job.contract_type] : null, job.salary]
    .filter(Boolean)
    .join(' · ');
</script>

<template>
  <!-- Fond dark : `dark:bg-gray-900` est redéfini à #15202B dans app.css
       (palette « Dim » du site) — pas la valeur Tailwind presque noire. -->
  <div class="min-h-screen bg-gray-50 pb-20 dark:bg-gray-900">
    <!-- Fil d'ariane au-dessus de l'en-tête (convention des pages de listing). -->
    <div class="container mx-auto px-4 pt-2">
      <AppBreadcrumb
        :items="[{ label: 'À propos', to: '/a-propos/qui-sommes-nous' }, { label: 'Recrutement' }]"
      />
    </div>

    <!-- En-tête NON collant : ni recherche ni filtre à garder sous la main, il
         ne ferait que masquer la liste sur mobile. -->
    <header class="border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div class="container mx-auto px-4 py-3">
        <h1 class="text-lg font-bold text-gray-900 dark:text-white sm:text-xl">Recrutement</h1>
        <p class="mt-0.5 max-w-2xl text-sm text-gray-600 dark:text-gray-400">
          Rejoignez l'association Vie Publique Sénégal : postes, missions et stages au service de la
          transparence de l'information publique.
        </p>
      </div>
    </header>

    <main class="container mx-auto px-4 py-4 md:py-6">
      <!-- Chargement -->
      <div v-if="loading" class="space-y-2">
        <USkeleton v-for="i in 3" :key="i" class="h-20 w-full rounded-2xl" />
      </div>

      <!-- Erreur : message métier, jamais l'erreur brute -->
      <AppErrorState
        v-else-if="error"
        :error="error"
        title="Offres momentanément indisponibles"
        message="Impossible de charger les offres de recrutement pour le moment."
        retryable
        @retry="refresh"
      />

      <template v-else>
        <!-- Postes ouverts -->
        <section v-if="openJobs.length > 0">
          <h2
            class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
          >
            Postes ouverts ({{ openJobs.length }})
          </h2>
          <ul
            class="mt-3 divide-y divide-gray-100 rounded-2xl bg-white ring-1 ring-gray-100 dark:divide-gray-700 dark:bg-gray-800 dark:ring-gray-700"
          >
            <li v-for="job in openJobs" :key="job.id">
              <!-- Toute la ligne est le lien. Chevron masqué sur mobile : la place va au texte. -->
              <NuxtLink
                :to="`/a-propos/recrutement/${job.slug}`"
                class="group flex items-start gap-3 px-4 py-4 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50 sm:items-center sm:gap-4 sm:px-5"
              >
                <!-- L'icône remplace le libellé de catégorie, redondant avec le titre.
                     Pas de `description` ici : elle répète « Vie Publique Sénégal
                     recherche… » à chaque ligne et alourdit la liste (elle est sur la fiche). -->
                <div
                  class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-700"
                >
                  <UIcon
                    :name="categoryIcon(job.category)"
                    class="h-5 w-5 text-gray-600 dark:text-gray-300"
                    aria-hidden="true"
                  />
                </div>
                <div class="min-w-0 flex-1">
                  <h3 class="text-base font-semibold leading-snug text-gray-900 dark:text-white">
                    {{ job.title }}
                  </h3>
                  <p v-if="jobMeta(job)" class="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    {{ jobMeta(job) }}
                  </p>
                  <p class="mt-0.5 text-sm text-gray-600 dark:text-gray-400">
                    <template v-if="job.deadline">
                      Candidatures jusqu'au {{ $dateformat(job.deadline) }}
                      <span
                        v-if="deadlineHint(job.deadline)"
                        class="block font-medium text-amber-700 dark:text-amber-400 sm:inline"
                      >
                        <span class="hidden sm:inline">· </span>{{ deadlineHint(job.deadline) }}
                      </span>
                    </template>
                    <template v-else>Sans date limite</template>
                  </p>
                </div>
                <UIcon
                  name="i-heroicons-chevron-right"
                  class="hidden h-5 w-5 shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5 sm:block"
                />
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Simple phrase, PAS une carte : sous la liste, elle passerait pour une offre de plus. -->
        <p v-if="openJobs.length > 0" class="mt-4 text-sm text-gray-600 dark:text-gray-400">
          Aucun poste ne vous correspond ? Écrivez-nous à
          <a
            href="mailto:contact@vie-publique.sn?subject=Candidature%20spontan%C3%A9e"
            class="font-medium text-sky-600 hover:underline dark:text-sky-400"
            >contact@vie-publique.sn</a
          >
        </p>

        <!-- Postes pourvus ou expirés : restent publiés (URLs indexées), en retrait -->
        <section v-if="expiredJobs.length > 0" :class="openJobs.length > 0 ? 'mt-10' : ''">
          <h2
            class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
          >
            Postes pourvus ou expirés
          </h2>
          <ul
            class="mt-3 divide-y divide-gray-100 rounded-2xl bg-white ring-1 ring-gray-100 dark:divide-gray-700 dark:bg-gray-800 dark:ring-gray-700"
          >
            <li v-for="job in expiredJobs" :key="job.id">
              <NuxtLink
                :to="`/a-propos/recrutement/${job.slug}`"
                class="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50"
              >
                <div class="min-w-0 flex-1">
                  <h3 class="truncate text-sm font-medium text-gray-700 dark:text-gray-200">
                    {{ job.title }}
                  </h3>
                  <p v-if="job.deadline" class="mt-0.5 text-xs text-gray-400 dark:text-gray-500">
                    Clôturé le {{ $dateformat(job.deadline) }}
                  </p>
                </div>
                <span
                  class="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                >
                  {{ jobStateLabel[job.job_status] ?? 'Clôturé' }}
                </span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- Aucune offre du tout -->
        <div v-if="total === 0" class="mx-auto max-w-md py-16 text-center">
          <div
            class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800"
          >
            <UIcon name="i-heroicons-briefcase" class="h-8 w-8 text-gray-400" />
          </div>
          <h2 class="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
            Aucun poste ouvert actuellement
          </h2>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Revenez bientôt : nos prochaines opportunités seront publiées ici.
          </p>
        </div>

        <!-- Aucun poste ouvert mais des archives : on invite quand même au contact -->
        <div
          v-else-if="openJobs.length === 0"
          class="mt-8 rounded-2xl bg-white p-6 text-center ring-1 ring-gray-100 dark:bg-gray-800 dark:ring-gray-700"
        >
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Aucun poste n'est ouvert pour le moment. Vous pouvez tout de même nous présenter votre
            profil — nous conservons les candidatures spontanées.
          </p>
          <UButton
            to="/a-propos/travailler-avec-nous"
            color="primary"
            variant="soft"
            size="sm"
            class="mt-4"
          >
            Nous proposer une contribution
          </UButton>
        </div>
      </template>

      <div
        class="mt-10 flex flex-col items-center gap-2 border-t border-gray-100 pt-6 text-center text-sm dark:border-gray-700"
      >
        <NuxtLink
          to="/a-propos/qui-sommes-nous"
          class="font-medium text-sky-600 hover:underline dark:text-sky-400"
        >
          En savoir plus sur l'association
        </NuxtLink>
      </div>
    </main>
  </div>
</template>
