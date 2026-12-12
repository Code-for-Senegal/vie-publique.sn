<script setup lang="ts">
import type { MigrationsPortrait } from '~~/types/migrations';

/**
 * « Les visages du drame » : galerie sobre + fiche de lecture par personne.
 *
 * Ne reçoit que des fiches PUBLIQUES (voir toPublicPortraits) : nom d'affichage
 * autorisé, date ou année des dernières nouvelles, localité générale si validée.
 * Pas de mise en scène : ni animation, ni compteur, ni total — la galerie n'est
 * pas un bilan et n'est pas exhaustive. Une disparition n'est pas un décès : le
 * statut de chaque fiche est toujours écrit.
 */
const props = defineProps<{ portraits: MigrationsPortrait[] }>();
const emit = defineEmits<{ event: [id: string] }>();

/** Recherche locale et filtre par année (paramètres d'URL `nom`, `annee-visages`). */
const search = defineModel<string>('search', { required: true });
const year = defineModel<string>('year', { required: true });
/** Fiche ouverte (paramètre d'URL `fiche`). */
const openId = defineModel<string>('open', { required: true });

const STATUS: Record<MigrationsPortrait['statut'], string> = {
  disparu: 'Sans nouvelles',
  decede: 'Décès confirmé',
};

const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const years = computed(() =>
  [...new Set(props.portraits.map((p) => p.annee).filter((y): y is number => y !== null))].sort(
    (a, b) => b - a,
  ),
);
const shown = computed(() =>
  props.portraits.filter(
    (p) =>
      (!search.value || fold(p.nomPublic).includes(fold(search.value.trim()))) &&
      (!year.value || String(p.annee) === year.value),
  ),
);
const current = computed(() => props.portraits.find((p) => p.id === openId.value) ?? null);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
const formatDate = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : iso;

// ─── Fiche de lecture : <dialog> natif (focus piégé, Échap, retour du focus) ───
const dialog = ref<HTMLDialogElement | null>(null);
let opener: HTMLElement | null = null;

const open = (id: string, event: Event) => {
  opener = event.currentTarget as HTMLElement;
  openId.value = id;
};
const close = () => (openId.value = '');

watch(
  current,
  async (portrait) => {
    if (!import.meta.client) return;
    await nextTick();
    if (portrait && dialog.value && !dialog.value.open) dialog.value.showModal();
    if (!portrait && dialog.value?.open) dialog.value.close();
    if (!portrait) {
      opener?.focus();
      opener = null;
    }
  },
  { flush: 'post' },
);
// Lien partagé vers une fiche : on l'ouvre une fois la page montée.
onMounted(() => {
  if (current.value && dialog.value && !dialog.value.open) dialog.value.showModal();
});
</script>

<template>
  <div>
    <template v-if="portraits.length">
      <!-- Recherche locale : ne recharge rien, ne déplace pas la page -->
      <div class="flex flex-wrap items-end gap-x-6 gap-y-3">
        <label class="block min-w-0">
          <span class="obs-t3 block text-sm">Rechercher un nom</span>
          <input
            v-model="search"
            type="search"
            autocomplete="off"
            class="obs-input mt-1 w-64 max-w-full"
          />
        </label>
        <div
          v-if="years.length > 1"
          class="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Année des dernières nouvelles"
        >
          <button
            type="button"
            class="obs-chip is-small"
            :class="{ 'is-on': !year }"
            :aria-pressed="!year"
            @click="year = ''"
          >
            Toutes les années
          </button>
          <button
            v-for="y in years"
            :key="y"
            type="button"
            class="obs-chip is-small"
            :class="{ 'is-on': year === String(y) }"
            :aria-pressed="year === String(y)"
            @click="year = String(y)"
          >
            {{ y }}
          </button>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">
        {{ shown.length ? '' : 'Aucune fiche ne correspond à cette recherche.' }}
      </p>

      <ul
        v-if="shown.length"
        class="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 xl:grid-cols-4"
      >
        <li v-for="portrait in shown" :key="portrait.id">
          <button
            type="button"
            class="obs-portrait group block w-full text-left"
            aria-haspopup="dialog"
            @click="open(portrait.id, $event)"
          >
            <span class="obs-portrait-frame">
              <img
                v-if="portrait.photo"
                :src="portrait.photo.src"
                :alt="`Portrait de ${portrait.nomPublic}`"
                loading="lazy"
                class="h-full w-full object-cover"
              />
              <span v-else class="obs-portrait-initials obs-serif" aria-hidden="true">
                {{ initials(portrait.nomPublic) }}
              </span>
            </span>
            <span class="obs-t1 mt-3 block text-[15px] font-semibold group-hover:underline">
              {{ portrait.nomPublic }}
            </span>
            <span class="obs-t2 mt-0.5 block text-sm">
              {{ STATUS[portrait.statut] }} · {{ portrait.dernieresNouvelles }}
            </span>
            <span v-if="portrait.localite" class="obs-t3 block text-sm">
              {{ portrait.localite }}
            </span>
          </button>
        </li>
      </ul>
      <p v-else class="obs-t2 mt-8 text-[15px]">
        Aucune fiche ne correspond à cette recherche.
        <button
          type="button"
          class="obs-link"
          @click="
            search = '';
            year = '';
          "
        >
          Tout afficher
        </button>
      </p>
    </template>

    <!-- État vide : la rubrique existe, le contenu attend sa validation -->
    <div v-else class="obs-portrait-empty">
      <p class="obs-serif obs-t1 text-2xl leading-snug sm:text-[28px]">
        Les premiers portraits sont en cours de préparation.
      </p>
      <p class="obs-t2 mt-4 max-w-xl text-[15px] leading-relaxed">
        Chaque portrait est publié avec l’accord de la famille, après vérification des informations
        et de la photographie. Aucun n’est mis en ligne avant cette validation, et une famille peut
        demander à tout moment qu’il soit corrigé ou retiré.
      </p>
    </div>

    <dialog
      ref="dialog"
      class="obs-sheet"
      aria-labelledby="obs-fiche-titre"
      @close="close"
      @click.self="close"
    >
      <article v-if="current" class="obs-sheet-body">
        <div class="flex items-start justify-between gap-4">
          <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
            {{ STATUS[current.statut] }}
          </p>
          <button
            type="button"
            class="obs-accent -mr-1 -mt-1 p-1 text-sm font-medium"
            @click="close"
          >
            Fermer
          </button>
        </div>
        <h3 id="obs-fiche-titre" class="obs-serif obs-t1 mt-2 text-[28px] leading-tight">
          {{ current.nomPublic }}
        </h3>
        <p class="obs-t2 mt-1 text-[15px]">
          Dernières nouvelles : {{ current.dernieresNouvelles
          }}<template v-if="current.localite"> · {{ current.localite }}</template>
        </p>

        <figure v-if="current.photo" class="mt-5">
          <img
            :src="current.photo.src"
            :alt="`Portrait de ${current.nomPublic}`"
            class="obs-sheet-photo"
          />
          <figcaption class="obs-t3 mt-1.5 text-xs">Photo : {{ current.photo.credit }}</figcaption>
        </figure>

        <p class="obs-t1 mt-5 whitespace-pre-line text-[16px] leading-[1.7]">{{ current.recit }}</p>

        <dl class="obs-rule obs-t2 mt-6 space-y-1 border-t pt-4 text-sm">
          <div v-if="current.sourcePublique" class="flex gap-1.5">
            <dt class="obs-t3 shrink-0">Source :</dt>
            <dd>
              <a :href="current.sourcePublique.url" target="_blank" rel="noopener" class="obs-link">
                {{ current.sourcePublique.titre }}<span class="sr-only"> (nouvel onglet)</span>
              </a>
            </dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="obs-t3 shrink-0">Dernière mise à jour :</dt>
            <dd>{{ formatDate(current.miseAJour) }}</dd>
          </div>
        </dl>

        <p class="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <a
            v-if="current.evenementId"
            :href="`#evenement-${current.evenementId}`"
            class="obs-link"
            @click="
              emit('event', current.evenementId);
              close();
            "
          >
            Voir l’événement dans la chronologie
          </a>
          <NuxtLink to="/contact" class="obs-link">Demander une correction ou un retrait</NuxtLink>
        </p>
      </article>
    </dialog>
  </div>
</template>

<style scoped>
.obs-input {
  padding: 0.5rem 0.7rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 4px;
  background: var(--obs-surface);
  color: var(--obs-ink);
  font-size: 0.9375rem;
}

/* Tous les portraits au même format, avec ou sans photo. */
.obs-portrait-frame {
  display: flex;
  aspect-ratio: 4 / 5;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--obs-surface-2);
}

.obs-portrait-initials {
  color: var(--obs-ink-3);
  font-size: 2.25rem;
}

.obs-portrait-empty {
  max-width: 44rem;
  padding: 2rem 0 0.5rem 1.5rem;
  border-left: 2px solid var(--obs-ink);
}

.obs-sheet {
  width: min(40rem, calc(100vw - 2rem));
  max-height: min(90dvh, 52rem);
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: #fff;
  color: var(--obs-ink);
}

.obs-sheet::backdrop {
  background: rgba(7, 29, 43, 0.72);
}

.obs-sheet-body {
  padding: 1.5rem 1.5rem 1.75rem;
}

@media (min-width: 640px) {
  .obs-sheet-body {
    padding: 2rem 2.25rem 2.25rem;
  }
}

.obs-sheet-photo {
  width: 100%;
  max-height: 24rem;
  object-fit: cover;
}
</style>
