<script setup lang="ts">
import {
  contractTypeLabel,
  deadlineHint,
  employmentTypeMap,
  jobStateLabel,
  salaryUnitTextMap,
} from '~/config/jobs.config';

// ⚠️ ORDRE DES DÉCLARATIONS (anti-TDZ, cf. CLAUDE.md §6) :
// (1) route / data-fetch → (2) helpers → (3) computed & schémas → (4) useSeoMeta/useHead EN DERNIER.
// Un helper déclaré après un schéma qui l'appelle compile, mais plante à
// l'hydratation client (500 en accès direct, invisible au curl).

const { siteName, siteUrl } = useSiteMetadata();
const route = useRoute();

const slug = computed(() => route.params.slug as string);
// `await` : voir useVpJob — indispensable pour que le `throw` ci-dessous parte
// AVANT que le statut de la réponse soit figé (sinon soft 404 en 200).
const { job, loading, error } = await useVpJob(slug);

// 404 propre : offre introuvable OU brouillon (l'API renvoie 404 dans les deux cas).
// Une panne transitoire (CMS, réseau → 503) ne doit PAS devenir un 404 indexable.
// `fatal: true` : rend la page d'erreur ET pose le vrai code HTTP côté serveur.
if (error.value && error.value.statusCode !== 404) {
  throw createError({
    statusCode: 503,
    statusMessage: 'Erreur de chargement de la page',
    fatal: true,
  });
}
if (error.value || !job.value) {
  throw createError({ statusCode: 404, statusMessage: 'Offre non trouvée', fatal: true });
}

// ---- Helpers (déclarés AVANT tout computed/getter qui les utilise) ----

// cleanCmsText : strip HTML + décode les entités + NFKC (retire le pseudo-gras
// astral qui casse le JSON-LD → GSC « Truncated Unicode character »).
const { cleanCmsText, truncateText } = useCleanText();

/**
 * Normalise le HTML riche pour le JSON-LD SANS retirer les balises : Google
 * accepte (et recommande) du HTML dans `JobPosting.description`. On applique
 * seulement NFKC, qui replie les caractères pseudo-gras du plan astral — la
 * cause réelle des surrogates orphelins. Pas de strip ici, contrairement aux
 * valeurs `useSeoMeta` qui passent, elles, par `cleanCmsText`.
 */
const normalizeForJsonLd = (html?: string | null): string => (html ?? '').normalize('NFKC');

// Objet prérempli : les candidatures arrivent triables par poste.
const mailtoUrl = computed(() => {
  const j = job.value;
  if (!j?.apply_email) return undefined;
  return `mailto:${j.apply_email}?subject=${encodeURIComponent(`Candidature – ${j.title}`)}`;
});

const applyUrl = computed(() => job.value?.apply_url || mailtoUrl.value);

// ---- Schéma JSON-LD JobPosting ----

/**
 * Émis UNIQUEMENT pour une offre ouverte : Google demande de retirer le balisage
 * d'une offre qui n'est plus pourvoyable. Une offre `closed`/`filled` reste
 * accessible (URL indexée) mais sans JobPosting.
 *
 * Chaque propriété nullable est OMISE si vide — jamais émise à `null`, ce qui
 * invaliderait le balisage. En production, 3 offres sur 5 n'ont ni `salary_min`
 * ni `contract_type`.
 */
const jobPostingSchema = computed(() => {
  const j = job.value;
  if (!j || j.job_status !== 'open') return null;

  const employmentType = j.contract_type ? employmentTypeMap[j.contract_type] : undefined;

  // Rémunération : seulement si un montant numérique existe.
  const baseSalary =
    j.salary_min != null
      ? {
          '@type': 'MonetaryAmount',
          currency: j.salary_currency,
          value: {
            '@type': 'QuantitativeValue',
            // Montant fixe → `value` ; fourchette → `minValue`/`maxValue`.
            ...(j.salary_max != null && j.salary_max !== j.salary_min
              ? { minValue: j.salary_min, maxValue: j.salary_max }
              : { value: j.salary_min }),
            unitText: salaryUnitTextMap[j.salary_period],
          },
        }
      : undefined;

  // Lieu : `jobLocation` dès qu'on a une ville. Une offre 100 % télétravail n'en
  // a pas et satisfait l'exigence « jobLocation OU jobLocationType » via
  // `jobLocationType` ci-dessous.
  const jobLocation = j.city
    ? {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressLocality: j.city,
          addressCountry: j.country,
        },
      }
    : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: j.title,
    description: normalizeForJsonLd(j.content),
    datePosted: j.publish_date,
    ...(j.deadline ? { validThrough: j.deadline } : {}),
    ...(employmentType ? { employmentType } : {}),
    hiringOrganization: {
      '@type': 'Organization',
      name: siteName,
      sameAs: siteUrl,
      logo: `${siteUrl}/logos/logo-transparent-carre.png`,
    },
    ...(jobLocation ? { jobLocation } : {}),
    ...(j.remote
      ? {
          jobLocationType: 'TELECOMMUTE',
          applicantLocationRequirements: { '@type': 'Country', name: j.country },
        }
      : {}),
    ...(baseSalary ? { baseSalary } : {}),
    ...(j.category ? { industry: j.category } : {}),
    url: `${siteUrl}/a-propos/recrutement/${j.slug}`,
  };
});

// ---- SEO (EN DERNIER) ----

// `seo_title`/`seo_description` sont nullables (null partout aujourd'hui) : on
// compose un repli. Pas de marque dans le titre — le titleTemplate global
// ajoute déjà « | Vie-Publique.sn » (CLAUDE.md §9).
const seoTitle = computed(() =>
  job.value ? job.value.seo_title || `${job.value.title} - Recrutement` : 'Recrutement',
);
const seoDescription = computed(() =>
  truncateText(cleanCmsText(job.value?.seo_description || job.value?.description), 160),
);

useSeoMeta({
  title: () => seoTitle.value,
  description: () => seoDescription.value,
  ogTitle: () => seoTitle.value,
  ogDescription: () => seoDescription.value,
  twitterTitle: () => seoTitle.value,
  twitterDescription: () => seoDescription.value,
});

// `key` OBLIGATOIRE : sans elle, un `script: () => [...]` réactif AJOUTE un 2e
// nœud à l'hydratation au lieu de le remplacer → JobPosting dupliqué dans le DOM
// (invisible au curl, vu par le test Rich Results).
// Pas de BreadcrumbList ici : <AppBreadcrumb> est la source unique (CLAUDE.md §7).
useHead({
  script: () =>
    [
      jobPostingSchema.value && {
        key: 'ld-jobposting',
        type: 'application/ld+json',
        innerHTML: JSON.stringify(jobPostingSchema.value),
      },
    ].filter(Boolean),
});
</script>

<template>
  <!-- Pas de fond dark explicite : on hérite du body global (#15202B).
       pb généreux sur mobile : la bottom-nav flottante ne doit pas masquer le contenu. -->
  <div class="min-h-screen bg-white pb-32 dark:bg-transparent lg:pb-12">
    <div class="container mx-auto max-w-3xl px-4 py-4 md:py-6">
      <AppBreadcrumb
        :items="[
          { label: 'À propos', to: '/a-propos/qui-sommes-nous' },
          { label: 'Recrutement', to: '/a-propos/recrutement' },
          { label: job?.title || 'Offre' },
        ]"
      />

      <div v-if="loading" class="mt-2 space-y-4">
        <USkeleton class="h-4 w-24" />
        <USkeleton class="h-10 w-3/4" />
        <USkeleton class="h-6 w-full" />
        <USkeleton class="h-64 w-full" />
      </div>

      <template v-else-if="job">
        <!-- En-tête éditorial : surtitre (rubrique) → titre → chapô → méta.
             Même hiérarchie que les pages détail récentes (cf. DossierHero). -->
        <header class="mt-2">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p
              v-if="job.category"
              class="text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400"
            >
              {{ job.category }}
            </p>
            <!-- Badge d'état seulement quand l'offre N'EST PLUS ouverte : sur une
                 offre ouverte, « Ouvert » est l'état par défaut et n'apporte rien. -->
            <span
              v-if="job.job_status !== 'open'"
              class="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400"
            >
              {{ jobStateLabel[job.job_status] ?? 'Clôturé' }}
            </span>
          </div>

          <h1
            class="mt-1.5 text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl"
          >
            {{ job.title }}
          </h1>

          <!-- Offre clôturée : annoncé AVANT la lecture, pas seulement en bas de page. -->
          <div
            v-if="job.job_status !== 'open'"
            class="mt-4 rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <span class="font-semibold text-gray-900 dark:text-white">
              {{
                job.job_status === 'filled' ? 'Ce poste est pourvu.' : 'Cette offre est clôturée.'
              }}
            </span>
            Les candidatures ne sont plus acceptées.
            <NuxtLink
              to="/a-propos/recrutement"
              class="font-medium text-sky-600 hover:underline dark:text-sky-400"
              >Voir les offres ouvertes</NuxtLink
            >
          </div>

          <p class="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-300 sm:text-lg">
            {{ job.description }}
          </p>

          <div
            class="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-500 dark:text-gray-400"
          >
            <span>Publié le {{ $dateformat(job.publish_date) }}</span>
          </div>

          <!-- Conditions : liste de définitions séparée par de fines bordures,
               plutôt qu'une grille d'icônes. Chaque entrée est conditionnelle
               (champs nullables en base). -->
          <dl
            class="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-gray-100 py-4 dark:border-gray-700 sm:flex sm:flex-wrap sm:gap-x-12"
          >
            <div v-if="job.deadline">
              <dt class="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Date limite
              </dt>
              <dd class="mt-0.5 text-sm font-medium text-gray-900 dark:text-white">
                {{ $dateformat(job.deadline) }}
                <span
                  v-if="job.job_status === 'open' && deadlineHint(job.deadline)"
                  class="block text-amber-700 dark:text-amber-400"
                >
                  {{ deadlineHint(job.deadline) }}
                </span>
              </dd>
            </div>
            <div v-if="job.location">
              <dt class="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">Lieu</dt>
              <dd class="mt-0.5 text-sm font-medium text-gray-900 dark:text-white">
                {{ job.location }}
              </dd>
            </div>
            <div v-if="job.contract_type">
              <dt class="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Contrat
              </dt>
              <dd class="mt-0.5 text-sm font-medium text-gray-900 dark:text-white">
                {{ contractTypeLabel[job.contract_type] }}
              </dd>
            </div>
            <div v-if="job.duration">
              <dt class="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Durée
              </dt>
              <dd class="mt-0.5 text-sm font-medium text-gray-900 dark:text-white">
                {{ job.duration }}
              </dd>
            </div>
            <div v-if="job.salary">
              <dt class="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Rémunération
              </dt>
              <dd class="mt-0.5 text-sm font-medium text-gray-900 dark:text-white">
                {{ job.salary }}
              </dd>
            </div>
          </dl>
        </header>

        <!-- Corps de l'offre : HTML riche rédigé dans Directus (h2/h3/ul/p/strong).
             rewriteCmsContent proxifie les images CMS et ajoute loading=lazy.
             `max-w-none` : la largeur de lecture est déjà posée par le conteneur. -->
        <div class="prose prose-sm mt-8 max-w-none dark:prose-invert sm:prose">
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div v-html="rewriteCmsContent(job.content)"></div>
        </div>

        <!-- Candidature : UNIQUEMENT ici, après l'offre (choix éditorial). Pas de bouton
             « Postuler » en haut de page : on veut des candidats qui ont lu l'offre. -->
        <aside
          class="mt-10 rounded-2xl bg-gray-50 p-6 ring-1 ring-gray-100 dark:bg-gray-800 dark:ring-gray-700"
        >
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">
            {{ job.job_status === 'open' ? 'Postuler' : 'Cette offre est clôturée' }}
          </h2>
          <!-- Deux phrases distinctes plutôt qu'une incise : une ponctuation collée
               après un lien conditionnel produit un espace parasite au rendu
               (« …sn , avant le »). -->
          <p
            v-if="job.job_status === 'open'"
            class="mt-1.5 text-sm text-gray-600 dark:text-gray-400"
          >
            <template v-if="job.apply_email">
              Envoyez votre candidature à
              <a
                :href="mailtoUrl"
                class="font-medium text-sky-600 hover:underline dark:text-sky-400"
                >{{ job.apply_email }}</a
              >
            </template>
            <template v-else>Les candidatures se font via le lien ci-dessous.</template>
          </p>
          <p
            v-if="job.job_status === 'open' && job.deadline"
            class="mt-0.5 text-sm text-gray-500 dark:text-gray-500"
          >
            Date limite : {{ $dateformat(job.deadline) }}
          </p>
          <!-- `v-if` explicite, PAS `v-else` : le `v-else` se rattachait au bloc
               « Date limite » et s'affichait à tort sur une offre ouverte sans date limite. -->
          <p
            v-if="job.job_status !== 'open'"
            class="mt-1.5 text-sm text-gray-600 dark:text-gray-400"
          >
            Les candidatures ne sont plus acceptées pour ce poste. Consultez les offres encore
            ouvertes.
          </p>

          <div class="mt-4 flex flex-wrap gap-3">
            <UButton
              v-if="job.job_status === 'open' && applyUrl"
              :to="applyUrl"
              color="primary"
              size="md"
              icon="i-heroicons-paper-airplane"
              external
            >
              Postuler
            </UButton>
            <UButton
              to="/a-propos/recrutement"
              color="gray"
              variant="ghost"
              size="md"
              icon="i-heroicons-arrow-left"
            >
              Toutes les offres
            </UButton>
          </div>
        </aside>
      </template>
    </div>
  </div>
</template>
