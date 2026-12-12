<script setup lang="ts">
import { MIGRATIONS_SECTIONS, useMigrationsActiveSection } from '~/config/migrations';

/**
 * Layout AUTONOME de l'Observatoire des migrations (`/migrations`).
 *
 * N'hérite ni de l'en-tête, ni du pied de page, ni de la navigation mobile du
 * site. Une seule page longue : la navigation est un SOMMAIRE d'ancres natives —
 * colonne collante sur ordinateur, barre compacte collante sur mobile.
 *
 * Thème : classe `theme-migrations` posée sur <html>. Toutes les couleurs sont des
 * variables CSS (bas de ce fichier) : une autre déclinaison = un autre jeu de
 * variables, sans toucher aux composants.
 * Doc : docs/modules/migrations/observatoire-migrations.md.
 */
const active = useMigrationsActiveSection();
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
  active.value = id;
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
      class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-3 focus:py-2"
    >
      Aller au contenu
    </a>

    <!-- Signature -->
    <header class="obs-rule border-b">
      <div class="obs-wrap flex items-center justify-between gap-4 py-4">
        <NuxtLink to="/migrations" class="obs-t1 text-[15px] leading-tight tracking-tight">
          <span class="font-semibold">Observatoire</span> des migrations
        </NuxtLink>
        <NuxtLink to="/" class="obs-t3 text-xs underline-offset-4 hover:underline">
          Vie-Publique.sn
        </NuxtLink>
      </div>
    </header>

    <!-- Mobile : barre compacte collante -->
    <div class="obs-mobilebar obs-rule sticky top-0 z-40 border-b bg-white lg:hidden">
      <div class="obs-wrap flex items-center justify-between gap-3 py-2.5">
        <p class="obs-t2 min-w-0 truncate text-sm">
          <span class="obs-t1 font-semibold">Observatoire</span>
          <span aria-hidden="true"> · </span>
          <span>{{ activeSection.label }}</span>
        </p>
        <button
          ref="menuButton"
          type="button"
          class="obs-accent flex shrink-0 items-center gap-1 py-1 text-sm font-medium"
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
        class="obs-rule absolute inset-x-0 top-full border-b bg-white"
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
        </ol>
      </nav>
    </div>
    <!-- Ferme le sommaire mobile quand on touche la page -->
    <button
      v-if="menuOpen"
      type="button"
      tabindex="-1"
      aria-hidden="true"
      class="fixed inset-0 z-30 cursor-default lg:hidden"
      @click="closeMenu()"
    />

    <div class="obs-wrap lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-14">
      <!-- Ordinateur : sommaire collant -->
      <aside class="hidden lg:block">
        <nav aria-label="Sommaire" class="sticky top-8 py-12">
          <ol class="obs-rule border-l">
            <li v-for="section in MIGRATIONS_SECTIONS" :key="section.id">
              <a
                :href="`#${section.id}`"
                class="obs-navlink -ml-px flex items-baseline gap-3 border-l-2 py-2 pl-4 text-sm"
                :class="section.id === active ? 'is-active' : ''"
                :aria-current="section.id === active ? 'location' : undefined"
              >
                <span class="w-5 text-xs tabular-nums opacity-70">{{ section.numero }}</span>
                {{ section.label }}
              </a>
            </li>
          </ol>
        </nav>
      </aside>

      <main id="contenu" class="min-w-0 pb-16">
        <slot />
      </main>
    </div>

    <footer class="obs-rule border-t">
      <div
        class="obs-wrap obs-t2 flex flex-col gap-4 py-8 text-sm sm:flex-row sm:items-baseline sm:justify-between"
      >
        <p>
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
  /* ── Surfaces et textes : blanc intégral ── */
  --obs-surface: #ffffff;
  --obs-ink: #0f1614; /* titres, chiffres */
  --obs-ink-2: #46504c; /* texte courant secondaire */
  --obs-ink-3: #667069; /* légendes, repères */
  --obs-rule: #e2e6e4; /* séparateurs fins */

  /* ── Une seule couleur d'interface : liens, focus, boutons, repère actif ── */
  --obs-accent: #174c3b;

  /* ── Couleurs réservées aux données ── */
  --obs-data-1: #2f6db3;
  --obs-data-1-soft: #a9c4e4;
  --obs-data-2: #c8741a;
  --obs-data-3: #7b52ab;
  --obs-data-unknown: #a3aca8;
  --obs-toll: #1d2523;
  --obs-toll-soft: #cdd3d0;

  /* ── Carte ── */
  --obs-map-ocean: #d9e8f3;
  --obs-map-land: #ffffff;
  --obs-map-border: #93a19b;
  --obs-map-cited: #f3dfb8;
  --obs-map-selected: #e2b45c;

  /* Composants Nuxt UI en `primary` : alignés sur la couleur d'interface (700). */
  --color-primary-50: 240 247 244;
  --color-primary-100: 219 235 228;
  --color-primary-200: 183 214 201;
  --color-primary-300: 134 184 164;
  --color-primary-400: 85 150 126;
  --color-primary-500: 50 122 97;
  --color-primary-600: 35 99 77;
  --color-primary-700: 23 76 59;
  --color-primary-800: 18 61 48;
  --color-primary-900: 14 48 39;
  --color-primary-950: 7 27 22;
}

html.theme-migrations body,
.theme-migrations .obs-root {
  background: var(--obs-surface);
  color: var(--obs-ink);
}

.theme-migrations .obs-wrap {
  width: 100%;
  max-width: 76rem;
  margin-inline: auto;
  padding-inline: 1.25rem;
}

@media (min-width: 640px) {
  .theme-migrations .obs-wrap {
    padding-inline: 2rem;
  }
}

/* Zones sûres iOS (encoche, barre d'accueil) */
.theme-migrations .obs-mobilebar {
  padding-top: env(safe-area-inset-top);
}

.theme-migrations footer {
  padding-bottom: env(safe-area-inset-bottom);
}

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

/* Sommaire : repère vertical fin + texte renforcé pour la section active */
.theme-migrations .obs-navlink {
  border-color: transparent;
  color: var(--obs-ink-2);
}

.theme-migrations .obs-navlink:hover {
  color: var(--obs-ink);
}

.theme-migrations .obs-navlink.is-active {
  border-color: var(--obs-accent);
  color: var(--obs-ink);
  font-weight: 600;
}

/* Focus visible, partout dans la section */
.theme-migrations :is(a, button, summary, select, [tabindex]):focus-visible {
  outline: 2px solid var(--obs-accent);
  outline-offset: 2px;
  border-radius: 2px;
}

/* Un titre de section qui reçoit le focus par le sommaire ne s'encadre pas. */
.theme-migrations :is(h1, h2)[tabindex='-1']:focus {
  outline: none;
}

/* Chiffres alignés */
.theme-migrations .obs-num {
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
}

@media (prefers-reduced-motion: reduce) {
  .theme-migrations * {
    transition: none !important;
    animation: none !important;
  }
}
</style>
