<script setup lang="ts">
import { SOCIAL_LINKS } from '~/config/social-links';
import {
  MIGRATIONS_EXPLORE,
  MIGRATIONS_INDEXABLE,
  MIGRATIONS_NAME,
  MIGRATIONS_NAME_SHORT,
  MIGRATIONS_SHARE_IMAGE,
  MIGRATIONS_PATHS,
  MIGRATIONS_RESOURCE_SECTIONS,
  MIGRATIONS_SECTIONS,
  parseMigrationsCompat,
  useMigrationsActiveSection,
  useMigrationsCompat,
  useMigrationsPresenting,
} from '~/config/migrations';

/**
 * Layout AUTONOME de l'Observatoire des migrations (`/migrations/**`).
 *
 * N'hérite ni de l'en-tête, ni du pied de page, ni de la navigation mobile du
 * site. Trois pages générales partagent cet habillage : le tableau de bord
 * (`/migrations`), « Sources et méthodologie » (`/migrations/ressources`) et
 * l'annuaire des portraits (`/migrations/visages`, + une fiche par portrait).
 *
 * En-tête compact collé en haut : Tableau de bord · Explorer (menu des sections
 * de données) · Actualités · Les visages du drame · Ressources · Mode
 * présentation · Vie-Publique.sn. Chaque entrée fonctionne depuis toutes les
 * pages : ancre native sur la page en cours, lien interne ailleurs
 * (`MigrationsNavLink`). Sur téléphone, une seule barre : rubrique en cours +
 * « Menu » (sommaire de la page, puis les autres pages).
 *
 * Thème : classe `theme-migrations` posée sur <html>. Identité bleu océan + blanc :
 * toutes les couleurs sont des variables CSS (bas de ce fichier). Un bloc sombre
 * se déclare par la classe `obs-dark`, qui redéfinit les mêmes variables : les
 * composants n'ont pas de variante à connaître.
 * Doc : docs/modules/migrations/observatoire-migrations.md.
 */
const route = useRoute();
const path = computed(() => route.path.replace(/\/$/, ''));
const onDashboard = computed(() => path.value === MIGRATIONS_PATHS.dashboard);
const onResources = computed(() => path.value === MIGRATIONS_PATHS.resources);
const onFaces = computed(() => path.value.startsWith(MIGRATIONS_PATHS.faces));
const onEvents = computed(() => path.value.startsWith(MIGRATIONS_PATHS.events));
/** Fiche nominative d'un portrait : jamais référencée. */
const onSheet = computed(() => path.value.startsWith(`${MIGRATIONS_PATHS.faces}/`));

const active = useMigrationsActiveSection();
const presenting = useMigrationsPresenting();

// Mode de compatibilité (`?compat=1` ou `2`) : lu ici, au rendu serveur, pour que la classe
// soit dans le HTML dès le premier affichage, sans attendre JavaScript. L'état est conservé
// pendant la navigation dans la section ; `?compat=0` le quitte.
const compat = useMigrationsCompat();
const readCompat = (value: unknown) => {
  const wanted = parseMigrationsCompat(value);
  if (wanted) compat.value = wanted;
};
readCompat(route.query.compat);
watch(() => route.query.compat, readCompat);
const themeClass = computed(() =>
  compat.value === 'off'
    ? 'theme-migrations'
    : `theme-migrations obs-compat${compat.value === 'image' ? ' obs-compat-image' : ''}`,
);

/** Sommaire de la page en cours (aucun sur l'annuaire et les fiches). */
const pageSections = computed(() =>
  onDashboard.value ? MIGRATIONS_SECTIONS : onResources.value ? MIGRATIONS_RESOURCE_SECTIONS : [],
);
/** Section du tableau de bord en cours de lecture ; `null` ailleurs. */
const dashboardSection = computed(() => (onDashboard.value ? active.value : null));
const exploreIds = MIGRATIONS_EXPLORE.map((entry) => entry.id);

/** Entrées de l'en-tête et leur état. « Explorer » est un menu, traité à part. */
const isActive = computed(() => ({
  dashboard: dashboardSection.value === 'vue-ensemble',
  explore: !!dashboardSection.value && exploreIds.includes(dashboardSection.value),
  news: dashboardSection.value === 'actualites' || onEvents.value,
  faces: dashboardSection.value === 'visages' || onFaces.value,
  resources: onResources.value,
}));

/** Haut du tableau de bord : l'en-tête continue le bandeau, sans filet ; il revient au défilement. */
const atTop = ref(true);
const onScroll = () => (atTop.value = window.scrollY < 8);
onMounted(() => {
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
});
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll));

/** Rubrique affichée dans la barre du téléphone. */
const mobileTitle = computed(() => {
  if (onFaces.value) return 'Portraits';
  // Ouverture du tableau de bord : l'identité suffit ; le nom revient dès la section suivante.
  if (onDashboard.value && active.value === MIGRATIONS_SECTIONS[0]!.id) return '';
  if (onEvents.value) return 'Chronologie';
  // Intitulé court quand il existe : rien n'est tronqué sur un petit écran.
  const section = pageSections.value.find((s) => s.id === active.value) ?? pageSections.value[0];
  return section ? (section.short ?? section.label) : 'Observatoire';
});

/** Autres destinations, sous le sommaire du menu mobile. */
const mobileEntries = computed(() => {
  const { dashboard, faces, resources, events } = MIGRATIONS_PATHS;
  if (onDashboard.value) {
    return [
      { label: 'Toute la chronologie', path: events, current: false },
      { label: 'Tous les portraits', path: faces, current: false },
      { label: 'Sources et méthodologie', path: resources, current: false },
    ];
  }
  return [
    { label: 'Tableau de bord', path: dashboard, current: false },
    ...MIGRATIONS_EXPLORE.map((e) => ({ label: e.label, path: dashboard, hash: e.id, sub: true })),
    { label: 'Actualités', path: dashboard, hash: 'actualites', current: false },
    { label: 'Chronologie des événements', path: events, current: path.value === events },
    { label: 'Les visages du drame', path: faces, current: path.value === faces },
    { label: 'Sources et méthodologie', path: resources, current: onResources.value },
  ] as { label: string; path: string; hash?: string; sub?: boolean; current?: boolean }[];
});

// ─── Menu « Explorer » (ordinateur) ───
// Bouton à bascule + liste de liens : Échap ferme et rend le focus au bouton ;
// un clic ou un focus hors du menu le ferme.
const exploreOpen = ref(false);
const exploreRoot = ref<HTMLElement | null>(null);
const exploreButton = ref<HTMLButtonElement | null>(null);
const closeExplore = (restoreFocus = false) => {
  exploreOpen.value = false;
  if (restoreFocus) exploreButton.value?.focus();
};
const onExploreFocusOut = (event: FocusEvent) => {
  const next = event.relatedTarget as Node | null;
  if (next && !exploreRoot.value?.contains(next)) exploreOpen.value = false;
};
const onDocumentClick = (event: MouseEvent) => {
  if (exploreOpen.value && !exploreRoot.value?.contains(event.target as Node)) closeExplore();
};
onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));

// ─── Menu mobile ───
const menuOpen = ref(false);
const menuButton = ref<HTMLButtonElement | null>(null);

const closeMenu = (restoreFocus = false) => {
  menuOpen.value = false;
  if (restoreFocus) menuButton.value?.focus();
};

/**
 * Choix d'une section de la page : on ferme le menu et on laisse le navigateur
 * suivre l'ancre (défilement natif), puis on porte le focus sur le titre de la
 * section pour que la lecture au clavier ou au lecteur d'écran reprenne là.
 */
const onPick = (id: string) => {
  menuOpen.value = false;
  requestAnimationFrame(() => {
    document.getElementById(`${id}-titre`)?.focus({ preventScroll: true });
  });
};

// Changement de page : tout menu ouvert se referme.
watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false;
    exploreOpen.value = false;
  },
);

const currentYear = new Date().getFullYear();

// Image d'aperçu des liens partagés, commune à toutes les pages de la section : elle
// remplace l'image par défaut du site (`nuxt.config.ts`).
const shareSiteUrl = String(
  useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn',
).replace(/\/$/, '');
const shareImage = `${shareSiteUrl}${MIGRATIONS_SHARE_IMAGE.path}`;
useSeoMeta({
  ogImage: shareImage,
  ogImageType: MIGRATIONS_SHARE_IMAGE.type,
  ogImageWidth: MIGRATIONS_SHARE_IMAGE.width,
  ogImageHeight: MIGRATIONS_SHARE_IMAGE.height,
  ogImageAlt: MIGRATIONS_SHARE_IMAGE.alt,
  twitterImage: shareImage,
  twitterImageAlt: MIGRATIONS_SHARE_IMAGE.alt,
});

useHead({
  htmlAttrs: { class: themeClass },
  // ⚠️ Section en TEST : `noindex` posé ici pour qu'aucune page ne puisse l'oublier,
  // et section hors sitemap (`sitemap.exclude`, nuxt.config.ts). Pas de Disallow
  // robots.txt : le crawler doit pouvoir lire ce noindex. Au lancement, passer
  // `MIGRATIONS_INDEXABLE` à `true` : les pages générales deviennent indexables,
  // les fiches nominatives restent en `noindex` (liste de contrôle dans la doc).
  meta: computed(() =>
    MIGRATIONS_INDEXABLE && !onSheet.value
      ? []
      : [
          {
            name: 'robots',
            content: MIGRATIONS_INDEXABLE ? 'noindex, follow' : 'noindex, nofollow',
          },
        ],
  ),
});
</script>

<template>
  <div class="obs-root min-h-screen">
    <a
      href="#contenu"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-white focus:px-3 focus:py-2 focus:text-black"
    >
      Aller au contenu
    </a>

    <!-- En-tête compact, collé en haut : identité à gauche, navigation, liens discrets à droite -->
    <header
      class="obs-header obs-dark sticky top-0 z-40"
      :class="{ 'is-top': onDashboard && atTop && !menuOpen }"
    >
      <div class="obs-wrap flex h-14 items-center gap-3 sm:gap-6">
        <MigrationsNavLink
          :path="MIGRATIONS_PATHS.dashboard"
          :hash="onDashboard ? 'vue-ensemble' : undefined"
          class="obs-brand flex h-full min-w-0 shrink-0 items-center gap-2.5 text-[15px]"
          :aria-label="`${MIGRATIONS_NAME}, tableau de bord`"
        >
          <MigrationsLogo />
          <!-- Toujours lisible : l’identité passe avant le nom de la section courante -->
          <span class="whitespace-nowrap">
            <span class="font-semibold">{{ MIGRATIONS_NAME_SHORT }}</span>
            <!-- Forme courte jusqu'à 1 280 px ; nom complet dès que la place existe. -->
            <span class="hidden xl:inline">{{
              MIGRATIONS_NAME.slice(MIGRATIONS_NAME_SHORT.length)
            }}</span>
          </span>
        </MigrationsNavLink>

        <!-- Ordinateur : entrées principales -->
        <nav
          aria-label="Navigation de l’Observatoire"
          class="hidden min-w-0 flex-1 min-[1100px]:block"
        >
          <ul class="flex items-center justify-center gap-1">
            <li>
              <MigrationsNavLink
                :path="MIGRATIONS_PATHS.dashboard"
                :hash="onDashboard ? 'vue-ensemble' : undefined"
                class="obs-mainlink"
                :class="{ 'is-active': isActive.dashboard }"
                :aria-current="isActive.dashboard ? 'location' : undefined"
              >
                Tableau de bord
              </MigrationsNavLink>
            </li>
            <li
              ref="exploreRoot"
              class="relative"
              @focusout="onExploreFocusOut"
              @keydown.esc="closeExplore(true)"
            >
              <button
                ref="exploreButton"
                type="button"
                class="obs-mainlink flex items-center gap-1"
                :class="{ 'is-active': isActive.explore }"
                :aria-expanded="exploreOpen"
                aria-controls="obs-menu-explorer"
                @click="exploreOpen = !exploreOpen"
              >
                Explorer
                <UIcon
                  name="i-heroicons-chevron-down-20-solid"
                  class="h-4 w-4"
                  :class="{ 'rotate-180': exploreOpen }"
                />
              </button>
              <ul v-show="exploreOpen" id="obs-menu-explorer" class="obs-submenu">
                <li v-for="entry in MIGRATIONS_EXPLORE" :key="entry.id">
                  <MigrationsNavLink
                    :path="MIGRATIONS_PATHS.dashboard"
                    :hash="entry.id"
                    class="obs-submenu-link"
                    :aria-current="dashboardSection === entry.id ? 'location' : undefined"
                    @click="closeExplore()"
                  >
                    <span class="obs-t1 block text-sm font-medium">{{ entry.label }}</span>
                    <span class="obs-t3 block text-xs">{{ entry.hint }}</span>
                  </MigrationsNavLink>
                </li>
              </ul>
            </li>
            <li>
              <MigrationsNavLink
                :path="MIGRATIONS_PATHS.dashboard"
                hash="actualites"
                class="obs-mainlink"
                :class="{ 'is-active': isActive.news }"
                :aria-current="isActive.news ? 'location' : undefined"
              >
                Actualités
              </MigrationsNavLink>
            </li>
            <li>
              <MigrationsNavLink
                :path="MIGRATIONS_PATHS.faces"
                class="obs-mainlink"
                :class="{ 'is-active': isActive.faces }"
                :aria-current="path === MIGRATIONS_PATHS.faces ? 'page' : undefined"
              >
                Les visages du drame
              </MigrationsNavLink>
            </li>
            <li>
              <MigrationsNavLink
                :path="MIGRATIONS_PATHS.resources"
                class="obs-mainlink"
                :class="{ 'is-active': isActive.resources }"
                :aria-current="isActive.resources ? 'page' : undefined"
              >
                Ressources
              </MigrationsNavLink>
            </li>
          </ul>
        </nav>

        <div class="hidden shrink-0 items-center gap-5 min-[1100px]:flex">
          <button v-if="onDashboard" type="button" class="obs-headlink" @click="presenting = true">
            <UIcon name="i-heroicons-presentation-chart-bar" class="h-4 w-4" />
            Mode présentation
          </button>
          <!-- Depuis une autre page : le tableau de bord s'ouvre en présentation -->
          <NuxtLink
            v-else
            :to="{ path: MIGRATIONS_PATHS.dashboard, query: { presentation: '1' } }"
            prefetch-on="interaction"
            class="obs-headlink"
          >
            <UIcon name="i-heroicons-presentation-chart-bar" class="h-4 w-4" />
            Mode présentation
          </NuxtLink>
          <NuxtLink to="/" class="obs-headlink">Vie-Publique.sn</NuxtLink>
        </div>

        <!-- Téléphone : rubrique en cours + Menu -->
        <p class="obs-t2 min-w-0 flex-1 truncate text-sm min-[1100px]:hidden" aria-live="off">
          {{ mobileTitle }}
        </p>
        <button
          ref="menuButton"
          type="button"
          class="obs-burger min-[1100px]:hidden"
          :aria-expanded="menuOpen"
          aria-controls="obs-menu-mobile"
          :aria-label="menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'"
          @click="menuOpen = !menuOpen"
          @keydown.esc="closeMenu(true)"
        >
          <!-- Trois barres, qui deviennent une croix à l'ouverture -->
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <path v-if="menuOpen" d="M6 6l12 12M18 6 6 18" />
            <path v-else d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>

      <nav
        v-show="menuOpen"
        id="obs-menu-mobile"
        aria-label="Menu de l’Observatoire"
        class="obs-mobilemenu absolute inset-x-0 top-full min-[1100px]:hidden"
        @keydown.esc="closeMenu(true)"
      >
        <div class="obs-wrap py-2">
          <!-- Sommaire de la page en cours -->
          <template v-if="pageSections.length">
            <p class="obs-menu-heading">Sur cette page</p>
            <ol>
              <li v-for="section in pageSections" :key="section.id">
                <a
                  :href="`#${section.id}`"
                  class="flex items-baseline gap-3 py-2.5 text-[15px]"
                  :class="section.id === active ? 'obs-t1 font-semibold' : 'obs-t2'"
                  :aria-current="section.id === active ? 'location' : undefined"
                  @click="onPick(section.id)"
                >
                  <span class="obs-t3 w-5 text-xs tabular-nums">{{ section.numero }}</span>
                  {{ section.label }}
                </a>
              </li>
            </ol>
          </template>

          <!-- Autres pages de l'Observatoire -->
          <p
            class="obs-menu-heading"
            :class="{ 'obs-rule mt-1 border-t pt-4': pageSections.length }"
          >
            {{ onDashboard ? 'Aller plus loin' : 'Observatoire' }}
          </p>
          <ul>
            <li v-for="entry in mobileEntries" :key="entry.label">
              <MigrationsNavLink
                :path="entry.path"
                :hash="entry.hash"
                class="block py-2.5 text-[15px]"
                :class="[
                  entry.current ? 'obs-t1 font-semibold' : 'obs-t2',
                  entry.sub ? 'pl-8' : '',
                ]"
                :aria-current="entry.current ? 'page' : undefined"
                @click="closeMenu()"
              >
                {{ entry.label }}
              </MigrationsNavLink>
            </li>
            <li class="obs-rule mt-1 border-t pt-1">
              <NuxtLink to="/" class="obs-t2 block py-2.5 text-sm">Vie-Publique.sn</NuxtLink>
            </li>
          </ul>
        </div>
      </nav>
    </header>
    <!-- Ferme le menu mobile quand on touche la page -->
    <button
      v-if="menuOpen"
      type="button"
      tabindex="-1"
      aria-hidden="true"
      class="fixed inset-0 z-30 cursor-default min-[1100px]:hidden"
      @click="closeMenu()"
    />

    <main id="contenu">
      <slot />
    </main>

    <footer class="obs-footer obs-dark">
      <div
        class="obs-wrap obs-t2 flex flex-col gap-4 py-9 text-sm sm:flex-row sm:items-baseline sm:justify-between"
      >
        <div>
          <div class="obs-t1 flex items-center gap-3">
            <MigrationsNavLink
              :path="MIGRATIONS_PATHS.dashboard"
              class="obs-footer-home"
              :aria-label="`${MIGRATIONS_NAME}, tableau de bord`"
            >
              <MigrationsLogo :size="30" />
            </MigrationsNavLink>
            <p>
              <span class="block font-semibold">{{ MIGRATIONS_NAME }}</span>
              <span class="obs-t2 block">
                Une initiative de
                <NuxtLink to="/" class="obs-link">Vie Publique Sénégal</NuxtLink>
              </span>
            </p>
          </div>
          <!-- Réseaux officiels de Vie Publique Sénégal : même configuration que le site -->
          <ul class="obs-footer-social" aria-label="Vie Publique Sénégal sur les réseaux sociaux">
            <li v-for="social in SOCIAL_LINKS" :key="social.label">
              <a :href="social.to" target="_blank" rel="noopener" :aria-label="social.label">
                <UIcon :name="social.icon" class="h-5 w-5" />
                <span class="sr-only"> (nouvel onglet)</span>
              </a>
            </li>
          </ul>
        </div>
        <ul class="obs-footer-links flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <MigrationsNavLink :path="MIGRATIONS_PATHS.resources">
              Sources et méthodologie
            </MigrationsNavLink>
          </li>
          <li><NuxtLink to="/a-propos/qui-sommes-nous">À propos</NuxtLink></li>
          <li><NuxtLink to="/contact">Contact</NuxtLink></li>
        </ul>
      </div>
      <p class="obs-wrap obs-t3 pb-10 text-xs">© {{ currentYear }} Vie Publique Sénégal</p>
    </footer>
  </div>
</template>

<!-- Non « scoped » : le thème s'applique à toute la section (page et composants),
     mais uniquement sous `html.theme-migrations`, classe que ce layout pose et
     retire. Le reste du site n'est jamais touché. -->
<style>
html.theme-migrations {
  /* ── Identité : bleu océan + blanc ── */
  --obs-navy: #071d2b; /* ouverture, carte, séquence du bilan humain, en-tête */
  --obs-petrol: #103747; /* surfaces secondaires sur fond sombre */
  --obs-turquoise: #52d6c1; /* accent sur fond sombre */
  --obs-sand: #ebc77d; /* mise en évidence éditoriale */
  --obs-sand-soft: #faf5e9; /* sable clair : fonds secondaires */

  /* ── Sections analytiques : fond blanc, encre ── */
  --obs-surface: #ffffff;
  --obs-surface-2: #f3f7f8; /* fonds de piste, cartouches discrets */
  --obs-ink: #102532; /* titres, chiffres */
  --obs-ink-2: #41535e; /* texte courant secondaire */
  --obs-ink-3: #5f717b; /* légendes, repères */
  --obs-rule: #dde5e8; /* séparateurs fins */

  /* Couleur d'interface sur blanc : turquoise foncé contrasté (liens, focus, actif). */
  --obs-accent: #0b6b60;
  --obs-on-accent: #ffffff;

  /* ── Couleurs réservées aux données (sur blanc ; trio validé daltonisme) ── */
  --obs-data-1: #00897b;
  --obs-data-1-soft: #a5d8d1;
  --obs-data-2: #c2761c;
  --obs-data-3: #3b6fb6;
  --obs-data-unknown: #a7b1b7; /* gris : donnée inconnue, et rien d'autre */

  /* ── Carte ── */
  --obs-map-ocean: #e6f0f3;
  --obs-map-land: #ffffff;
  --obs-map-land-2: #f4f7f8;
  --obs-map-border: #9fb0b8;
  --obs-map-cited: #bfe6df;
  --obs-map-focus: #ebc77d;
  --obs-map-islands: #0b6b60;
  --obs-map-mark: #0b6b60;
  --obs-map-halo: rgba(255, 255, 255, 0.9);
  --obs-map-wave: rgba(11, 107, 96, 0.14);
  --obs-map-shelf: rgba(255, 255, 255, 0.5);
  --obs-map-arc: rgba(11, 107, 96, 0.75);

  /* Composants Nuxt UI en `primary` : alignés sur la couleur d'interface. */
  --color-primary-50: 236 248 246;
  --color-primary-100: 209 238 233;
  --color-primary-200: 165 216 209;
  --color-primary-300: 111 190 180;
  --color-primary-400: 51 158 146;
  --color-primary-500: 0 137 123;
  --color-primary-600: 11 107 96;
  --color-primary-700: 11 107 96;
  --color-primary-800: 12 78 71;
  --color-primary-900: 12 62 57;
  --color-primary-950: 5 36 33;
}

/* Bloc sombre : mêmes variables, autres valeurs. */
.theme-migrations .obs-dark {
  --obs-surface: var(--obs-navy);
  --obs-surface-2: var(--obs-petrol);
  --obs-ink: #ffffff;
  --obs-ink-2: #c9d8de;
  --obs-ink-3: #9fb4bd;
  --obs-rule: rgba(255, 255, 255, 0.16);
  --obs-accent: var(--obs-turquoise);
  --obs-on-accent: var(--obs-navy);
  --obs-data-1: var(--obs-turquoise);
  --obs-data-1-soft: #2c6f74;
  --obs-data-2: var(--obs-sand);
  --obs-data-unknown: #7d8f98;
  --obs-map-ocean: transparent;
  --obs-map-land: #123f51;
  --obs-map-land-2: #0d3040;
  --obs-map-border: #2f6072;
  --obs-map-cited: #1c6470;
  --obs-map-focus: var(--obs-sand);
  --obs-map-islands: var(--obs-turquoise);
  --obs-map-mark: var(--obs-turquoise);
  --obs-map-halo: rgba(7, 29, 43, 0.85);
  --obs-map-wave: rgba(82, 214, 193, 0.13);
  --obs-map-shelf: rgba(82, 214, 193, 0.055);
  --obs-map-arc: rgba(82, 214, 193, 0.8);

  background: var(--obs-surface);
  color: var(--obs-ink);
}

html.theme-migrations body,
.theme-migrations .obs-root {
  background: var(--obs-surface);
  color: var(--obs-ink);
}

.theme-migrations .obs-wrap {
  width: 100%;
  max-width: 80rem;
  margin-inline: auto;
  padding-inline: 1.25rem;
}

@media (min-width: 640px) {
  .theme-migrations .obs-wrap {
    padding-inline: 2rem;
  }
}

/* Titre éditorial : serif du système (aucune police à charger). */
.theme-migrations .obs-serif {
  font-family: 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
  font-weight: 500;
  letter-spacing: -0.012em;
}

/* ── En-tête ── */
.theme-migrations .obs-header {
  /* Zones sûres iOS (encoche) */
  padding-top: env(safe-area-inset-top);
  border-bottom: 1px solid var(--obs-rule);
}

.theme-migrations .obs-brand {
  color: var(--obs-ink);
  letter-spacing: -0.01em;
}

.theme-migrations .obs-mainlink {
  display: block;
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  color: var(--obs-ink-2);
  font-size: 0.875rem;
  white-space: nowrap;
}

.theme-migrations .obs-mainlink:hover {
  color: var(--obs-ink);
}

.theme-migrations .obs-mainlink.is-active {
  background: var(--obs-petrol);
  color: var(--obs-ink);
  font-weight: 600;
}

.theme-migrations button.obs-mainlink {
  cursor: pointer;
}

/* Bouton du menu mobile : trois barres blanches, turquoise une fois ouvert ; zone tactile
   de 44 px. */
.theme-migrations .obs-burger {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-right: -0.5rem;
  border-radius: 6px;
  color: var(--obs-ink);
}

.theme-migrations .obs-burger[aria-expanded='true'] {
  color: var(--obs-turquoise);
}

@media (min-width: 1100px) {
  .theme-migrations .obs-burger {
    display: none;
  }
}

.theme-migrations .obs-burger:hover {
  background: rgba(255, 255, 255, 0.08);
}

/* En haut du tableau de bord, l'en-tête continue le bandeau ; le filet revient au défilement. */
.theme-migrations .obs-header {
  transition: border-color 0.2s;
}

.theme-migrations .obs-header.is-top {
  border-bottom-color: transparent;
}

/* La navigation complète n'apparaît qu'à 1 100 px (`min-[1100px]:` dans le gabarit) : à
   1 024 px, avec une barre de défilement classique, la première entrée touchait
   « Observatoire ». Jusqu'à 1 279 px, entrées un peu resserrées. */
@media (min-width: 1100px) and (max-width: 1279px) {
  .theme-migrations .obs-mainlink {
    padding-inline: 0.5rem;
  }
}

/* Pied de page : liens secondaires en blanc atténué, turquoise à l'interaction. */
.theme-migrations .obs-footer-home {
  display: flex;
  border-radius: 6px;
}

.theme-migrations .obs-footer-links a {
  color: var(--obs-ink-2);
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 0.2em;
}

.theme-migrations .obs-footer-links a:hover,
.theme-migrations .obs-footer-links a:focus-visible {
  color: var(--obs-turquoise);
  text-decoration-color: currentColor;
}

.theme-migrations .obs-footer-social {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.9rem;
  margin-left: -0.625rem;
}

.theme-migrations .obs-footer-social a {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 6px;
  color: #ffffff;
}

.theme-migrations .obs-footer-social a:hover,
.theme-migrations .obs-footer-social a:focus-visible {
  color: var(--obs-turquoise);
}

/* Menu « Explorer » */
.theme-migrations .obs-submenu {
  position: absolute;
  z-index: 50;
  top: calc(100% + 0.6rem);
  left: 50%;
  width: 21rem;
  padding: 0.4rem;
  transform: translateX(-50%);
  border: 1px solid var(--obs-rule);
  border-radius: 8px;
  background: var(--obs-surface);
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.35);
}

/* Le site (app.vue) impose aux libellés des menus (`nav ul li a span`) des capitales
   initiales et sa propre police : l'Observatoire garde les siennes. */
.theme-migrations nav ul li a span {
  font-family: inherit;
  text-transform: none;
}

.theme-migrations .obs-submenu-link {
  display: block;
  padding: 0.6rem 0.75rem;
  border-radius: 5px;
}

.theme-migrations .obs-submenu-link:hover,
.theme-migrations .obs-submenu-link[aria-current] {
  background: var(--obs-petrol);
}

.theme-migrations .obs-menu-heading {
  padding: 0.6rem 0 0.2rem;
  color: var(--obs-ink-3);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.theme-migrations .obs-headlink {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  color: var(--obs-ink-3);
  font-size: 0.8125rem;
  text-underline-offset: 4px;
}

.theme-migrations .obs-headlink:hover {
  color: var(--obs-ink);
  text-decoration: underline;
}

.theme-migrations .obs-mobilemenu {
  max-height: calc(100vh - 3.5rem);
  max-height: calc(100dvh - 3.5rem);
  overflow-y: auto;
  border-bottom: 1px solid var(--obs-rule);
  background: var(--obs-surface);
}

.theme-migrations .obs-footer {
  padding-bottom: env(safe-area-inset-bottom);
}

/* ── Textes ── */
.theme-migrations .obs-t1 {
  color: var(--obs-ink);
}

.theme-migrations .obs-t2 {
  color: var(--obs-ink-2);
}

.theme-migrations .obs-t3 {
  color: var(--obs-ink-3);
}

.theme-migrations .obs-accent {
  color: var(--obs-accent);
}

.theme-migrations .obs-rule {
  border-color: var(--obs-rule);
}

.theme-migrations .obs-link {
  color: var(--obs-accent);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.theme-migrations .obs-link:hover {
  text-decoration-thickness: 2px;
}

/* Focus visible, partout dans la section */
.theme-migrations :is(a, button, summary, select, input, [tabindex]):focus-visible {
  outline: 2px solid var(--obs-accent);
  outline-offset: 2px;
  border-radius: 2px;
}

/* Un titre de section qui reçoit le focus par le sommaire ne s'encadre pas. */
.theme-migrations :is(h1, h2)[tabindex='-1']:focus {
  outline: none;
}

/* Chiffres tabulaires */
.theme-migrations .obs-num {
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
}

/* ── Éléments partagés par toutes les pages de la section ── */
.theme-migrations .obs-tag {
  margin-left: 0.5rem;
  padding: 0.1rem 0.45rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 999px;
  color: var(--obs-ink-2);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  vertical-align: 0.15em;
}

.theme-migrations .obs-block-title {
  color: var(--obs-ink);
  font-size: 1.1875rem;
  font-weight: 600;
  line-height: 1.3;
}

/* État vide utile : dit ce qui manque et pourquoi */
.theme-migrations .obs-emptybox {
  align-self: start;
  padding: 1.25rem 1.4rem;
  border-radius: 6px;
  background: var(--obs-surface-2);
}

.theme-migrations .obs-chip {
  padding: 0.4rem 0.85rem;
  border: 1px solid var(--obs-rule);
  border-radius: 999px;
  background: var(--obs-surface);
  color: var(--obs-ink-2);
  font-size: 0.875rem;
}

.theme-migrations .obs-chip.is-small {
  padding: 0.3rem 0.7rem;
  font-size: 0.8125rem;
}

.theme-migrations .obs-chip:hover {
  border-color: var(--obs-ink-3);
  color: var(--obs-ink);
}

.theme-migrations .obs-chip.is-on,
.theme-migrations .obs-chip[aria-pressed='true'] {
  border-color: var(--obs-accent);
  background: var(--obs-accent);
  color: var(--obs-on-accent);
  font-weight: 600;
}

/* ── Blocs communs aux pages (tableau de bord, Ressources, annuaire) ── */
.theme-migrations .obs-lead {
  max-width: 42rem;
  color: var(--obs-ink-2);
  font-size: 1.0625rem;
  line-height: 1.6;
}

.theme-migrations .obs-empty {
  color: var(--obs-ink-3);
  font-size: 0.9375rem;
}

/* Bouton principal et bouton secondaire */
.theme-migrations .obs-cta {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  padding: 0.7rem 1.15rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 999px;
  color: var(--obs-ink);
  font-size: 0.9375rem;
  font-weight: 600;
}

.theme-migrations .obs-cta:hover {
  border-color: var(--obs-ink);
}

.theme-migrations .obs-cta.is-primary {
  border-color: var(--obs-accent);
  background: var(--obs-accent);
  color: var(--obs-on-accent);
}

.theme-migrations .obs-cta.is-primary:hover {
  filter: brightness(1.12);
}

/* Réserves de lecture : filet + texte */
.theme-migrations .obs-reserves > li {
  padding: 0.7rem 0 0.7rem 1rem;
  border-left: 2px solid var(--obs-accent);
  color: var(--obs-ink-2);
  font-size: 0.9375rem;
  line-height: 1.55;
}

.theme-migrations .obs-reserves > li + li {
  margin-top: 0.5rem;
}

.theme-migrations .obs-reserves strong {
  color: var(--obs-ink);
  font-weight: 600;
}

/* Champs de recherche et listes déroulantes des filtres */
.theme-migrations .obs-input {
  min-height: 2.5rem;
  padding: 0.5rem 0.7rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 4px;
  background: var(--obs-surface);
  color: var(--obs-ink);
  font-size: 0.9375rem;
}

/* Barre de filtres : sur téléphone, les listes se rangent deux par deux. */
.theme-migrations .obs-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem 0.75rem;
}

.theme-migrations .obs-filters > .is-wide {
  grid-column: 1 / -1;
}

.theme-migrations .obs-filters :is(select, input) {
  width: 100%;
}

@media (min-width: 640px) {
  .theme-migrations .obs-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 1rem 1.5rem;
  }

  .theme-migrations .obs-filters :is(select, input) {
    width: auto;
  }

  .theme-migrations .obs-filters input {
    width: 18rem;
  }
}

/* Écran tactile : chaque filtre offre une cible d'au moins 44 px de haut. */
@media (pointer: coarse) {
  .theme-migrations .obs-chip {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
  }

  .theme-migrations .obs-input {
    min-height: 2.75rem;
    font-size: 1rem;
  }

  /* Liens d'action isolés (fil d'Ariane, actions d'un document, retours). */
  .theme-migrations .obs-touch,
  .theme-migrations .obs-touch-group > :is(a, button) {
    display: inline-flex;
    min-height: 2.75rem;
    align-items: center;
  }
}

/* Mode présentation, carte en plein écran et modes de compatibilité (utilisés devant un
   public) : ni notification de mise à jour, ni invite d'installation, ni outils de
   développement par-dessus ce qui est projeté. La section n'émet elle-même aucune
   notification. (Règles limitées à cette section : le reste du site n'est pas touché.) */
html.theme-migrations.obs-compat [data-sonner-toaster],
html.theme-migrations:is(.obs-presenting, .obs-fullscreen) [data-sonner-toaster],
html.theme-migrations:is(.obs-presenting, .obs-fullscreen) #nuxt-devtools-container,
html.theme-migrations:is(.obs-presenting, .obs-fullscreen) nuxt-devtools-frame,
html.theme-migrations:is(.obs-presenting, .obs-fullscreen) [id^='vue-inspector'] {
  display: none !important;
}

/* Sur cette section, les notifications ne masquent jamais la barre de navigation
   du bas d'un téléphone : elles restent au-dessus de la zone sûre. */
html.theme-migrations [data-sonner-toaster] {
  --offset: max(1rem, env(safe-area-inset-bottom));
}

@media (prefers-reduced-motion: reduce) {
  .theme-migrations * {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
}

/* ── Mode de compatibilité (`?compat=1`) : le contenu sans les effets ──
   Pour un écran dont le navigateur rend mal masques, filtres ou unités récentes. Aucun
   filtre (ceux des SVG compris : la propriété CSS prime sur l'attribut), aucune animation,
   aucun masque sur la carte de l'ouverture ; les hauteurs ne dépendent plus de la fenêtre.
   Pays, tracés, couleurs, libellés et interactions sont conservés. Les masques ne sont pas
   retirés partout : les icônes de l'interface sont dessinées par un masque simple. */
.theme-migrations.obs-compat *,
.theme-migrations.obs-compat *::before,
.theme-migrations.obs-compat *::after {
  transition: none !important;
  animation: none !important;
  filter: none !important;
  scroll-behavior: auto !important;
}

.theme-migrations.obs-compat .obs-hero-mapcrop,
.theme-migrations.obs-compat .obs-hero-mapcrop svg {
  mask-image: none !important;
}

/* Sans fondu, l'océan et les paliers côtiers dessineraient un carré aux bords nets : le
   fond du bandeau suffit. */
.theme-migrations.obs-compat .obs-hero-mapcrop .obs-map-ocean {
  fill: transparent;
}

.theme-migrations.obs-compat .obs-hero-mapcrop .obs-map-coast {
  display: none;
}

@media (min-width: 1024px) {
  .theme-migrations.obs-compat .obs-hero .obs-hero-band {
    --obs-hero-h: 34rem;
  }
}
</style>
