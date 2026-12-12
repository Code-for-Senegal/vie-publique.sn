<script setup lang="ts">
/**
 * Layout AUTONOME de « L'Observatoire des migrations » (`/migrations/**`).
 *
 * N'hérite ni de l'en-tête, ni du pied de page, ni de la navigation mobile du
 * site : la section a les siens, et son propre thème (classe `theme-migrations`
 * posée sur <html>, styles en bas de ce fichier).
 *
 * Modèle à copier pour une autre section à habillage propre : un layout + une
 * classe de thème, puis `definePageMeta({ layout: '…' })` dans ses pages.
 * Doc : docs/modules/migrations/observatoire-migrations.md.
 */
const route = useRoute();
const colorMode = useColorMode();
const { simulated } = useMigrationsData();

const nav = [
  { label: 'Vue d’ensemble', to: '/migrations' },
  { label: 'Méthode et sources', to: '/migrations/methodologie' },
];

const isActive = (to: string) => route.path.replace(/\/$/, '') === to;

const toggleColorMode = () => {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark';
};

const currentYear = new Date().getFullYear();

useHead({
  htmlAttrs: { class: 'theme-migrations' },
  // ⚠️ Section en MAQUETTE (données simulées) : noindex sur TOUTES ses pages, posé
  // ici pour qu'aucune nouvelle page ne puisse l'oublier. Hors sitemap aussi
  // (`sitemap.exclude` dans nuxt.config.ts). Pas de Disallow robots.txt : le
  // crawler doit pouvoir lire ce noindex. À lever seulement avec les données réelles.
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
});
</script>

<template>
  <div
    class="obs flex min-h-screen flex-col bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100"
  >
    <!-- Bandeau maquette -->
    <p
      v-if="simulated"
      class="bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:bg-amber-900 dark:text-amber-100"
    >
      Maquette en cours de construction — toutes les données affichées sont simulées. Ne pas citer
      ni diffuser.
    </p>

    <header class="border-b border-gray-200 dark:border-gray-700">
      <!-- Barre de service : retour au site + thème -->
      <div class="border-b border-gray-100 dark:border-gray-700">
        <div class="obs-container flex items-center justify-between py-2 text-xs">
          <NuxtLink
            to="/"
            class="text-gray-600 underline-offset-2 hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-white"
          >
            ← Vie-Publique.sn
          </NuxtLink>
          <ClientOnly>
            <button
              type="button"
              class="flex items-center gap-1.5 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
              @click="toggleColorMode"
            >
              <UIcon
                :name="colorMode.value === 'dark' ? 'i-heroicons-sun' : 'i-heroicons-moon'"
                class="h-4 w-4"
              />
              {{ colorMode.value === 'dark' ? 'Mode clair' : 'Mode sombre' }}
            </button>
          </ClientOnly>
        </div>
      </div>

      <!-- Bloc-titre -->
      <div class="obs-container pb-0 pt-6 sm:pt-8">
        <NuxtLink to="/migrations" class="block">
          <span
            class="block text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400"
          >
            Vie Publique Sénégal
          </span>
          <span class="obs-serif text-primary-900 mt-1 block text-2xl dark:text-white sm:text-3xl">
            L’Observatoire des migrations
          </span>
        </NuxtLink>

        <nav
          aria-label="Navigation de l’Observatoire"
          class="scrollbar-hide -mb-px mt-5 flex gap-6 overflow-x-auto"
        >
          <NuxtLink
            v-for="item in nav"
            :key="item.to"
            :to="item.to"
            class="whitespace-nowrap border-b-2 pb-3 text-sm transition-colors"
            :class="
              isActive(item.to)
                ? 'border-primary-700 text-primary-900 dark:border-primary-400 font-semibold dark:text-white'
                : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
            "
            :aria-current="isActive(item.to) ? 'page' : undefined"
          >
            {{ item.label }}
          </NuxtLink>
        </nav>
      </div>
    </header>

    <main class="obs-container flex-1 py-8 sm:py-12">
      <slot />
    </main>

    <footer class="border-t border-gray-200 dark:border-gray-700">
      <div
        class="obs-container flex flex-col gap-4 py-8 text-sm text-gray-600 dark:text-gray-400 sm:flex-row sm:items-start sm:justify-between"
      >
        <div class="max-w-md">
          <p class="obs-serif text-base text-gray-900 dark:text-white">
            L’Observatoire des migrations
          </p>
          <p class="mt-1">
            Un projet de Vie Publique Sénégal. Chaque source est présentée avec ce qu’elle compte et
            ce qu’elle ne permet pas de dire.
          </p>
        </div>
        <ul class="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <NuxtLink to="/migrations/methodologie" class="underline-offset-2 hover:underline">
              Méthode et sources
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/a-propos/qui-sommes-nous" class="underline-offset-2 hover:underline">
              À propos
            </NuxtLink>
          </li>
          <li>
            <NuxtLink to="/contact" class="underline-offset-2 hover:underline">Contact</NuxtLink>
          </li>
          <li>
            <NuxtLink to="/" class="underline-offset-2 hover:underline">Vie-Publique.sn</NuxtLink>
          </li>
        </ul>
      </div>
      <p class="obs-container pb-8 text-xs text-gray-500 dark:text-gray-400">
        © {{ currentYear }} Vie Publique Sénégal
      </p>
    </footer>
  </div>
</template>

<!-- Non « scoped » : le thème s'applique à toute la section (pages et composants
     compris), mais uniquement sous `html.theme-migrations`, classe que ce layout
     pose et retire. Le reste du site n'est donc jamais touché. -->
<style>
/* Couleur `primary` de la section : un bleu encre institutionnel, calé sur la
   couleur de marque `brand-navy` (#18223B = échelon 900). Nuxt UI lit ces
   variables : tout composant en `primary` (boutons, liens, badges…) suit. */
html.theme-migrations {
  --color-primary-50: 240 244 250;
  --color-primary-100: 222 230 242;
  --color-primary-200: 190 205 228;
  --color-primary-300: 148 171 207;
  --color-primary-400: 110 143 196;
  --color-primary-500: 62 95 153;
  --color-primary-600: 45 74 128;
  --color-primary-700: 36 59 104;
  --color-primary-800: 30 47 82;
  --color-primary-900: 24 34 59;
  --color-primary-950: 15 22 40;
}

/* Titres en serif SYSTÈME (aucune webfont à télécharger — cf. PERF-2). */
.theme-migrations .obs-serif {
  font-family: 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif;
  font-weight: 400;
  letter-spacing: -0.01em;
}

.theme-migrations .obs-container {
  width: 100%;
  max-width: 64rem;
  margin-left: auto;
  margin-right: auto;
  padding-left: 1rem;
  padding-right: 1rem;
}

@media (min-width: 640px) {
  .theme-migrations .obs-container {
    padding-left: 1.5rem;
    padding-right: 1.5rem;
  }
}
</style>
