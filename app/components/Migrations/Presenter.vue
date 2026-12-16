<script setup lang="ts">
import { useMigrationsPresenting } from '~/config/migrations';

/**
 * Mode présentation : UNE figure à la fois, en plein écran, avec Précédent /
 * Suivant (boutons, flèches du clavier) et sortie par Échap.
 *
 * Aucune copie : la figure présentée est celle de la page, simplement mise au
 * premier plan par CSS (`.is-presented`) — ses filtres, son tableau et ses
 * exports restent actifs. En sortant, la page continue reprend là où se trouve
 * la figure. La page normale n'est jamais modifiée par ce mode.
 *
 * Projection : le bouton « Plein écran » masque la barre du navigateur quand
 * l'appareil le permet (API Fullscreen ; absent sur iPhone, où le bouton n'est
 * pas proposé). Sur grand écran, la figure est agrandie pour rester lisible du
 * fond d'une salle. Notifications et outils de développement sont masqués
 * (règles du layout).
 */
const presenting = useMigrationsPresenting();

const figures = ref<HTMLElement[]>([]);
const index = ref(0);
const bar = ref<HTMLElement | null>(null);

// ─── Plein écran du navigateur (facultatif, selon l'appareil) ───
const canFullscreen = ref(false);
const isFullscreen = ref(false);
const onFullscreenChange = () => (isFullscreen.value = !!document.fullscreenElement);
const toggleFullscreen = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Refusé par le navigateur : la présentation continue dans la fenêtre.
    canFullscreen.value = false;
  }
};
onMounted(() => {
  canFullscreen.value = !!document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', onFullscreenChange);
});

const collect = () =>
  [...document.querySelectorAll<HTMLElement>('[data-obs-figure]')].filter(
    // Une figure masquée (bloc replié, vue non affichée) n'est pas présentée.
    (el) => el.offsetParent !== null,
  );

const show = (next: number) => {
  figures.value[index.value]?.classList.remove('is-presented');
  index.value = (next + figures.value.length) % figures.value.length;
  const el = figures.value[index.value];
  el?.classList.add('is-presented');
  el?.scrollTo?.({ top: 0 });
};

const onKey = (event: KeyboardEvent) => {
  // Les flèches gardent leur rôle dans un champ ou dans un graphique focalisé.
  const target = event.target as HTMLElement | null;
  const inChart = target?.closest?.('svg, input, select, textarea');
  if (event.key === 'Escape') presenting.value = false;
  else if (inChart) return;
  else if (event.key === 'ArrowRight' || event.key === 'PageDown') show(index.value + 1);
  else if (event.key === 'ArrowLeft' || event.key === 'PageUp') show(index.value - 1);
  else return;
  event.preventDefault();
};

watch(presenting, async (on) => {
  if (!import.meta.client) return;
  if (on) {
    figures.value = collect();
    if (!figures.value.length) {
      presenting.value = false;
      return;
    }
    // On démarre sur la figure la plus proche de la lecture en cours.
    const near = figures.value.findIndex((el) => el.getBoundingClientRect().bottom > 80);
    index.value = Math.max(0, near);
    document.documentElement.classList.add('obs-presenting');
    figures.value[index.value]!.classList.add('is-presented');
    window.addEventListener('keydown', onKey);
    await nextTick();
    bar.value?.querySelector<HTMLElement>('button')?.focus();
  } else {
    const el = figures.value[index.value];
    el?.classList.remove('is-presented');
    document.documentElement.classList.remove('obs-presenting');
    window.removeEventListener('keydown', onKey);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    // Retour à la page continue, à l'endroit de la figure quittée.
    el?.scrollIntoView({ block: 'center' });
    figures.value = [];
  }
});

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  presenting.value = false;
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  document.documentElement.classList.remove('obs-presenting');
  window.removeEventListener('keydown', onKey);
});
</script>

<template>
  <div
    v-if="presenting"
    ref="bar"
    class="obs-presenter obs-dark"
    role="toolbar"
    aria-label="Mode présentation"
  >
    <p class="obs-t2 obs-num mr-auto text-sm" aria-live="polite">
      <span class="obs-t1 font-semibold">Mode présentation</span>
      · figure {{ index + 1 }} sur {{ figures.length }}
    </p>
    <button type="button" class="obs-presenter-button" @click="show(index - 1)">
      <UIcon name="i-heroicons-arrow-left-20-solid" class="h-4 w-4" /> Précédent
    </button>
    <button type="button" class="obs-presenter-button" @click="show(index + 1)">
      Suivant <UIcon name="i-heroicons-arrow-right-20-solid" class="h-4 w-4" />
    </button>
    <button
      v-if="canFullscreen"
      type="button"
      class="obs-presenter-button max-sm:hidden"
      :aria-pressed="isFullscreen"
      @click="toggleFullscreen"
    >
      <UIcon
        :name="
          isFullscreen
            ? 'i-heroicons-arrows-pointing-in-20-solid'
            : 'i-heroicons-arrows-pointing-out-20-solid'
        "
        class="h-4 w-4"
      />
      {{ isFullscreen ? 'Fenêtre' : 'Plein écran' }}
    </button>
    <button type="button" class="obs-presenter-button is-quit" @click="presenting = false">
      Quitter <span class="obs-t3">(Échap)</span>
    </button>
  </div>
</template>

<!-- Non « scoped » : ces règles ciblent la page entière le temps de la présentation. -->
<style>
html.obs-presenting,
html.obs-presenting body {
  overflow: hidden;
}

/* Tout s'efface… */
html.obs-presenting .obs-root {
  visibility: hidden;
}

/* …sauf la figure présentée, portée au premier plan et CENTRÉE dans l'écran : un
   graphique court ne reste pas collé en haut au-dessus d'un grand vide. `safe` :
   si la figure dépasse, elle reste lisible depuis son début (défilement). */
html.obs-presenting .is-presented {
  position: fixed;
  inset: 0 0 3.5rem;
  z-index: 100;
  display: flex;
  flex-direction: column;
  justify-content: safe center;
  visibility: visible;
  overflow-y: auto;
  padding: clamp(1rem, 3vh, 2.5rem) clamp(1.25rem, 7vw, 8rem);
  background: var(--obs-surface);
}

html.obs-presenting .is-presented > * {
  width: 100%;
  max-width: 68rem;
  margin-inline: auto;
}

html.obs-presenting .is-presented .obs-figure-title {
  font-size: clamp(1.375rem, 2.4vw, 2rem);
}

/* Projection : la source et la période restent ; les actions (exports, partage,
   méthode) ne servent pas pendant un exposé. */
html.obs-presenting .is-presented .obs-figure-actions {
  display: none;
}

/* Vidéoprojecteur 16:9 : le contenu grandit avec la surface disponible. */
@media (min-width: 1280px) and (min-height: 650px) {
  html.obs-presenting .is-presented {
    --obs-present-zoom: 1.25;

    zoom: 1.25;
  }
}

@media (min-width: 1600px) and (min-height: 850px) {
  html.obs-presenting .is-presented {
    --obs-present-zoom: 1.5;

    zoom: 1.5;
  }
}

@media (min-width: 2200px) and (min-height: 1200px) {
  html.obs-presenting .is-presented {
    --obs-present-zoom: 2;

    zoom: 2;
  }
}

/* …et la barre de commande. */
html.obs-presenting .obs-presenter {
  position: fixed;
  inset: auto 0 0;
  z-index: 101;
  display: flex;
  height: 3.5rem;
  align-items: center;
  gap: 0.5rem;
  padding-inline: clamp(1rem, 4vw, 2.5rem);
  visibility: visible;
  border-top: 1px solid var(--obs-rule);
}

.theme-migrations .obs-presenter-button {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.5rem;
  padding: 0.4rem 0.8rem;
  border: 1px solid var(--obs-rule);
  border-radius: 999px;
  color: var(--obs-ink);
  font-size: 0.875rem;
}

.theme-migrations .obs-presenter-button:hover {
  border-color: var(--obs-accent);
}

.theme-migrations .obs-presenter-button.is-quit {
  margin-left: 0.75rem;
}
</style>
