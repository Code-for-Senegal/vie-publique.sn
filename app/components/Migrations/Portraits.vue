<script setup lang="ts">
import { PORTRAIT_STATUS } from '#shared/migrations-editorial';
import type { MigrationsPortrait } from '~~/types/migrations';

/**
 * « Les visages du drame » : galerie sobre. Chaque portrait mène à sa fiche, qui
 * a sa propre adresse (/migrations/visages/<slug>).
 *
 * Ne reçoit que des fiches PUBLIQUES (voir toPublicPortraits) : nom d'affichage
 * autorisé, date ou année des dernières nouvelles, localité si validée.
 * Pas de mise en scène : ni animation, ni compteur, ni total — la galerie n'est
 * pas un bilan et n'est pas exhaustive. Une disparition n'est pas un décès : la
 * situation vérifiée de chaque personne est toujours écrite.
 *
 * Les portraits avec photographie partagent un même cadre ; ceux qui n'en ont
 * pas sont présentés en cartes de texte compactes, sans image de remplacement.
 */
const props = defineProps<{ portraits: MigrationsPortrait[] }>();

/** Recherche et filtres locaux : rien ne recharge, la page ne bouge pas. */
const search = defineModel<string>('search', { required: true });
/** Année des dernières nouvelles (paramètre d'URL `annee-visages`). */
const year = defineModel<string>('year', { required: true });
const place = ref('');
const status = ref<MigrationsPortrait['statut'] | ''>('');

const portraitLink = useMigrationsPortraitLink();
const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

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
  (Object.keys(PORTRAIT_STATUS) as MigrationsPortrait['statut'][]).filter((key) =>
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
const STEP = 12;
const limit = ref(STEP);
watch([search, year, place, status], () => (limit.value = STEP));
/** Photographies d'abord, puis les portraits sans image : l'ordre éditorial est gardé dans chaque groupe. */
const ordered = computed(() => [
  ...filtered.value.filter((p) => p.photo),
  ...filtered.value.filter((p) => !p.photo),
]);
const visible = computed(() => ordered.value.slice(0, limit.value));
const withPhoto = computed(() => visible.value.filter((p) => p.photo));
const withoutPhoto = computed(() => visible.value.filter((p) => !p.photo));
const remaining = computed(() => ordered.value.length - visible.value.length);

/** Ligne de situation : « Sans nouvelles depuis mars 2025 ». */
const situation = (p: MigrationsPortrait) =>
  p.statut === 'disparu'
    ? `Sans nouvelles depuis ${p.dernieresNouvelles}`
    : `${PORTRAIT_STATUS[p.statut]} · dernières nouvelles : ${p.dernieresNouvelles}`;
</script>

<template>
  <div>
    <template v-if="portraits.length">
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
            {{ PORTRAIT_STATUS[key] }}
          </button>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">
        {{ filtered.length }} portrait{{ filtered.length > 1 ? 's' : '' }} affiché{{
          filtered.length > 1 ? 's' : ''
        }}
      </p>

      <template v-if="filtered.length">
        <!-- Portraits avec photographie : un même cadre pour tous -->
        <ul
          v-if="withPhoto.length"
          class="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4"
        >
          <li v-for="portrait in withPhoto" :key="portrait.id">
            <NuxtLink :to="portraitLink(portrait.slug)" class="group block">
              <MigrationsPhoto
                :photo="{ ...portrait.photo!, alt: `Portrait de ${portrait.nomPublic}` }"
                ratio="4/5"
                sizes="(min-width: 1024px) 16rem, (min-width: 640px) 30vw, 46vw"
                bare
              />
              <span class="obs-serif obs-t1 mt-3 block text-lg leading-snug group-hover:underline">
                {{ portrait.nomPublic }}
              </span>
              <span class="obs-t2 mt-0.5 block text-sm">{{ situation(portrait) }}</span>
              <span v-if="portrait.localite" class="obs-t3 block text-sm">
                {{ portrait.localite }}
              </span>
            </NuxtLink>
          </li>
        </ul>

        <!-- Portraits sans photographie : cartes de texte, sans image de remplacement -->
        <ul
          v-if="withoutPhoto.length"
          class="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3"
          :class="withPhoto.length ? 'mt-10' : 'mt-8'"
        >
          <li v-for="portrait in withoutPhoto" :key="portrait.id">
            <NuxtLink :to="portraitLink(portrait.slug)" class="obs-portrait-text group">
              <span class="obs-serif obs-t1 block text-lg leading-snug group-hover:underline">
                {{ portrait.nomPublic
                }}<template v-if="portrait.age">
                  <span class="obs-t3 font-sans text-sm">, {{ portrait.age }}</span></template
                >
              </span>
              <span class="obs-t2 mt-1 block text-sm">{{ situation(portrait) }}</span>
              <span v-if="portrait.localite" class="obs-t3 block text-sm">
                {{ portrait.localite }}
              </span>
              <span class="obs-accent mt-2 block text-sm font-medium">Lire le portrait</span>
            </NuxtLink>
          </li>
        </ul>

        <p v-if="remaining > 0" class="mt-8">
          <button type="button" class="obs-more" @click="limit += STEP">
            Voir plus de portraits
            <span class="obs-t3 obs-num font-normal">({{ remaining }})</span>
          </button>
        </p>
      </template>
      <p v-else class="obs-t2 mt-8 text-[15px]">
        Aucun portrait ne correspond à cette recherche.
        <button type="button" class="obs-link" @click="resetFilters">Tout afficher</button>
      </p>
      <p v-if="filtering && filtered.length" class="mt-4 text-sm">
        <button type="button" class="obs-link" @click="resetFilters">Effacer les filtres</button>
      </p>
    </template>

    <!-- État vide : dit ce qui sera publié, sans rien simuler -->
    <div v-else class="obs-portrait-empty">
      <p class="obs-serif obs-t1 text-2xl leading-snug sm:text-[28px]">
        Les premiers portraits sont en cours de vérification.
      </p>
      <p class="obs-t2 mt-4 max-w-xl text-[15px] leading-relaxed">
        Chaque portrait est publié avec l’accord de la famille, après vérification de la situation
        actuelle de la personne. Aucun n’est mis en ligne automatiquement.
      </p>
    </div>
  </div>
</template>

<style scoped>
.obs-portrait-text {
  display: block;
  height: 100%;
  padding: 1rem 0 1.1rem;
  border-top: 1px solid var(--obs-rule);
}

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

.obs-portrait-empty {
  max-width: 44rem;
  padding: 2rem 0 0.5rem;
  border-top: 2px solid var(--obs-ink);
}
</style>
