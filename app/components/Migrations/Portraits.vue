<script setup lang="ts">
import { PORTRAIT_SITUATION } from '#shared/migrations-editorial';
import type { MigrationsPortraitCard } from '~~/types/migrations';

/**
 * Annuaire des portraits (`/migrations/visages`) : recherche par nom, filtres
 * (année des dernières nouvelles, localité d'origine, situation vérifiée) et
 * chargement progressif (« Voir plus »).
 *
 * L'état initial vient de l'adresse (lien partagé rendu côté serveur) ; ensuite
 * tout est local : rien ne recharge, la page ne bouge pas.
 * La galerie n'est pas un bilan et n'est pas exhaustive : le nombre affiché est
 * celui des portraits PUBLIÉS, et il est dit comme tel.
 */
const props = defineProps<{ portraits: MigrationsPortraitCard[] }>();

const search = defineModel<string>('search', { required: true });
const year = defineModel<string>('year', { required: true });
const place = defineModel<string>('place', { required: true });
const status = defineModel<string>('status', { required: true });

const fold = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const years = computed(() =>
  [...new Set(props.portraits.map((p) => p.annee).filter((y): y is number => y !== null))].sort(
    (a, b) => b - a,
  ),
);
const places = computed(() =>
  [...new Set(props.portraits.map((p) => p.localite).filter((l): l is string => !!l))].sort(
    (a, b) => a.localeCompare(b, 'fr'),
  ),
);
const statuses = computed(() =>
  (Object.keys(PORTRAIT_SITUATION) as MigrationsPortraitCard['statut'][]).filter((key) =>
    props.portraits.some((p) => p.statut === key),
  ),
);
const filtered = computed(() =>
  props.portraits.filter(
    (p) =>
      (!search.value.trim() || fold(p.nomPublic).includes(fold(search.value.trim()))) &&
      (!year.value || String(p.annee) === year.value) &&
      (!place.value || p.localite === place.value) &&
      (!status.value || p.statut === status.value),
  ),
);
const filtering = computed(
  () => !!(search.value.trim() || year.value || place.value || status.value),
);
const resetFilters = () => {
  search.value = '';
  year.value = '';
  place.value = '';
  status.value = '';
};

// ─── « Voir plus » : la galerie s'allonge sur place, par lots ───
const STEP = 24;
const limit = ref(STEP);
watch([search, year, place, status], () => (limit.value = STEP));
/** Photographies d'abord, puis les portraits sans image : l'ordre éditorial est gardé dans chaque groupe. */
const ordered = computed(() => [
  ...filtered.value.filter((p) => p.photo),
  ...filtered.value.filter((p) => !p.photo),
]);
const visible = computed(() => ordered.value.slice(0, limit.value));
const remaining = computed(() => ordered.value.length - visible.value.length);
/** Prévisualisation privée : aucune de ces fiches n'est publiée. */
const pendingOnly = computed(
  () => props.portraits.length > 0 && props.portraits.every((p) => p.statut === 'a-verifier'),
);
</script>

<template>
  <div>
    <!-- Recherche et filtres : sur plusieurs lignes si besoin -->
    <div class="flex flex-wrap items-end gap-x-6 gap-y-4">
      <label class="block min-w-0 max-sm:w-full">
        <span class="obs-t3 block text-sm">Rechercher un nom</span>
        <input
          v-model="search"
          type="search"
          autocomplete="off"
          enterkeyhint="search"
          class="obs-input mt-1 w-64 max-w-full max-sm:w-full"
        />
      </label>
      <label v-if="years.length > 1" class="block">
        <span class="obs-t3 block text-sm">Dernières nouvelles</span>
        <select v-model="year" class="obs-input mt-1">
          <option value="">Toutes les années</option>
          <option v-for="y in years" :key="y" :value="String(y)">{{ y }}</option>
        </select>
      </label>
      <label v-if="places.length > 1" class="block min-w-0">
        <span class="obs-t3 block text-sm">Localité d’origine</span>
        <select v-model="place" class="obs-input mt-1 max-w-full">
          <option value="">Toutes les localités</option>
          <option v-for="name in places" :key="name" :value="name">{{ name }}</option>
        </select>
      </label>
      <div
        v-if="statuses.length > 1"
        class="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Situation vérifiée"
      >
        <button
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': !status }"
          :aria-pressed="!status"
          @click="status = ''"
        >
          Toutes les situations
        </button>
        <button
          v-for="key in statuses"
          :key="key"
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': status === key }"
          :aria-pressed="status === key"
          @click="status = key"
        >
          {{ PORTRAIT_SITUATION[key] }}
        </button>
      </div>
    </div>

    <p class="obs-t3 mt-5 text-sm" aria-live="polite">
      <template v-if="filtering">
        {{ filtered.length }} portrait{{ filtered.length > 1 ? 's' : '' }} sur
        {{ portraits.length }}
        <template v-if="!pendingOnly">publié{{ portraits.length > 1 ? 's' : '' }}</template>
        ·
        <button type="button" class="obs-link" @click="resetFilters">
          Réinitialiser les filtres
        </button>
      </template>
      <template v-else-if="pendingOnly">
        {{ portraits.length }} fiche{{ portraits.length > 1 ? 's' : '' }} en cours de validation
      </template>
      <template v-else>
        {{ portraits.length }} portrait{{ portraits.length > 1 ? 's' : '' }} publié{{
          portraits.length > 1 ? 's' : ''
        }}
        à ce jour
      </template>
    </p>

    <template v-if="filtered.length">
      <MigrationsPortraitGrid :portraits="visible" class="mt-6" />
      <p v-if="remaining > 0" class="mt-8">
        <button type="button" class="obs-more" @click="limit += STEP">
          Voir plus de portraits
          <span class="obs-t3 obs-num font-normal">({{ remaining }})</span>
        </button>
      </p>
    </template>
    <p v-else class="obs-t2 mt-6 text-[15px]">Aucun portrait ne correspond à cette recherche.</p>
  </div>
</template>

<style scoped>
.obs-more {
  min-height: 2.75rem;
  padding: 0.6rem 1.25rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 999px;
  color: var(--obs-ink);
  font-size: 0.9375rem;
  font-weight: 600;
}

.obs-more:hover {
  border-color: var(--obs-ink);
}
</style>
