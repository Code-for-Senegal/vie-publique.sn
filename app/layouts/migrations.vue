<script setup lang="ts">
import {
  MIGRATIONS_MAIN_NAV,
  MIGRATIONS_SECTIONS,
  useMigrationsActiveSection,
  useMigrationsPresenting,
} from '~/config/migrations';

/**
 * Layout AUTONOME de l'Observatoire des migrations (`/migrations`).
 *
 * N'hérite ni de l'en-tête, ni du pied de page, ni de la navigation mobile du
 * site. Une seule page longue : l'en-tête compact reste collé en haut et mène
 * aux sections de la page (ancres natives). Sur téléphone, il devient l'unique
 * barre : section en cours + « Sommaire ». Le sommaire latéral, lui, vit dans la
 * page (il ne commence qu'après l'ouverture pleine largeur).
 *
 * Thème : classe `theme-migrations` posée sur <html>. Identité bleu océan + blanc :
 * toutes les couleurs sont des variables CSS (bas de ce fichier). Un bloc sombre
 * se déclare par la classe `obs-dark`, qui redéfinit les mêmes variables : les
 * composants n'ont pas de variante à connaître.
 * Doc : docs/modules/migrations/observatoire-migrations.md.
 */
const active = useMigrationsActiveSection();
const presenting = useMigrationsPresenting();
const activeSection = computed(
  () => MIGRATIONS_SECTIONS.find((s) => s.id === active.value) ?? MIGRATIONS_SECTIONS[0]!,
);

// ─── Sommaire mobile ───
const menuOpen = ref(false);
const menuButton = ref<HTMLButtonElement | null>(null);

const closeMenu = (restoreFocus = false) => {
  menuOpen.value = false;
  if (restoreFocus) menuButton.value?.focus();
};

/**
 * Choix d'une rubrique : on ferme le menu et on laisse le navigateur suivre
 * l'ancre (défilement natif), puis on porte le focus sur le titre de la section
 * pour que la lecture au clavier ou au lecteur d'écran reprenne là.
 */
const onPick = (id: string) => {
  menuOpen.value = false;
  requestAnimationFrame(() => {
    document.getElementById(`${id}-titre`)?.focus({ preventScroll: true });
  });
};

const currentYear = new Date().getFullYear();

useHead({
  htmlAttrs: { class: 'theme-migrations' },
  // ⚠️ Page en TEST : noindex posé ici pour qu'aucune page de la section ne puisse
  // l'oublier, et section hors sitemap (`sitemap.exclude`, nuxt.config.ts). Pas de
  // Disallow robots.txt : le crawler doit pouvoir lire ce noindex. À lever à la
  // publication (liste dans la doc du module).
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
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

    <!-- En-tête compact, collé en haut : identité à gauche, sections, lien discret à droite -->
    <header class="obs-header obs-dark sticky top-0 z-40">
      <div class="obs-wrap flex h-14 items-center gap-6">
        <NuxtLink to="/migrations" class="obs-brand min-w-0 shrink-0 truncate text-[15px]">
          <span class="font-semibold">Observatoire</span>
          <span class="hidden sm:inline"> des migrations</span>
        </NuxtLink>

        <!-- Ordinateur : entrées principales -->
        <nav aria-label="Sections principales" class="hidden min-w-0 flex-1 lg:block">
          <ul class="flex items-center justify-center gap-1">
            <li v-for="entry in MIGRATIONS_MAIN_NAV" :key="entry.to">
              <a
                :href="`#${entry.to}`"
                class="obs-mainlink"
                :class="{ 'is-active': entry.sections.includes(active) }"
                :aria-current="entry.sections.includes(active) ? 'location' : undefined"
              >
                {{ entry.label }}
              </a>
            </li>
          </ul>
        </nav>

        <div class="hidden shrink-0 items-center gap-5 lg:flex">
          <button type="button" class="obs-headlink" @click="presenting = true">
            <UIcon name="i-heroicons-presentation-chart-bar" class="h-4 w-4" />
            Mode présentation
          </button>
          <NuxtLink to="/" class="obs-headlink">Vie-Publique.sn</NuxtLink>
        </div>

        <!-- Téléphone : section en cours + Sommaire -->
        <p class="obs-t2 min-w-0 flex-1 truncate text-sm lg:hidden" aria-live="off">
          {{ activeSection.label }}
        </p>
        <button
          ref="menuButton"
          type="button"
          class="obs-accent flex shrink-0 items-center gap-1 py-2 text-sm font-medium lg:hidden"
          :aria-expanded="menuOpen"
          aria-controls="obs-sommaire-mobile"
          @click="menuOpen = !menuOpen"
          @keydown.esc="closeMenu(true)"
        >
          Sommaire
          <UIcon
            name="i-heroicons-chevron-down-20-solid"
            class="h-4 w-4"
            :class="{ 'rotate-180': menuOpen }"
          />
        </button>
      </div>

      <nav
        v-show="menuOpen"
        id="obs-sommaire-mobile"
        aria-label="Sommaire"
        class="obs-mobilemenu absolute inset-x-0 top-full lg:hidden"
        @keydown.esc="closeMenu(true)"
      >
        <ol class="obs-wrap py-2">
          <li v-for="section in MIGRATIONS_SECTIONS" :key="section.id">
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
          <li class="obs-rule mt-1 border-t pt-1">
            <NuxtLink to="/" class="obs-t2 block py-2.5 text-sm">Vie-Publique.sn</NuxtLink>
          </li>
        </ol>
      </nav>
    </header>
    <!-- Ferme le sommaire mobile quand on touche la page -->
    <button
      v-if="menuOpen"
      type="button"
      tabindex="-1"
      aria-hidden="true"
      class="fixed inset-0 z-30 cursor-default lg:hidden"
      @click="closeMenu()"
    />

    <main id="contenu">
      <slot />
    </main>

    <footer class="obs-footer obs-dark">
      <div
        class="obs-wrap obs-t2 flex flex-col gap-4 py-9 text-sm sm:flex-row sm:items-baseline sm:justify-between"
      >
        <p class="obs-t1">
          Une initiative de
          <NuxtLink to="/" class="obs-link">Vie Publique Sénégal</NuxtLink>
        </p>
        <ul class="flex flex-wrap gap-x-6 gap-y-2">
          <li><a href="#sources" class="obs-link">Sources et méthode</a></li>
          <li><NuxtLink to="/a-propos/qui-sommes-nous" class="obs-link">À propos</NuxtLink></li>
          <li><NuxtLink to="/contact" class="obs-link">Contact</NuxtLink></li>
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
  --obs-sand: #ebc77d; /* second accent sur fond sombre */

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

@media (prefers-reduced-motion: reduce) {
  .theme-migrations * {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
}
</style>
