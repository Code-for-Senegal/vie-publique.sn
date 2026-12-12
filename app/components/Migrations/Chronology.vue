<script setup lang="ts">
import { formatNumber } from '#shared/format';
import type { MigrationsEvent, MigrationsFigureStatus } from '~~/types/migrations';

/**
 * Chronologie des drames : événements VALIDÉS, par année, filtrables par localité.
 *
 * Un événement n'est pas un article : plusieurs sources peuvent le couvrir, et
 * son bilan peut être révisé — les anciens chiffres restent visibles, datés.
 * Un chiffre est confirmé, provisoire ou inconnu ; il n'est jamais déduit par
 * soustraction, ni ajouté aux totaux officiels de la page.
 */
const props = defineProps<{ events: MigrationsEvent[] }>();
const emit = defineEmits<{ locate: [id: string] }>();

const place = defineModel<string>('place', { required: true });

const places = computed(() => [...new Set(props.events.map((e) => e.lieu.nom))].sort());
const shown = computed(() =>
  place.value ? props.events.filter((e) => e.lieu.nom === place.value) : props.events,
);
const byYear = computed(() => {
  const groups = new Map<string, MigrationsEvent[]>();
  for (const event of shown.value) {
    const year = event.dateFait.slice(0, 4);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year)!.push(event);
  }
  return [...groups.entries()];
});

const NATURE: Record<MigrationsEvent['lieu']['nature'], string> = {
  depart: 'Lieu de départ',
  'dernieres-nouvelles': 'Lieu des dernières nouvelles',
  incident: 'Lieu de l’incident',
};
const STATUS: Record<MigrationsFigureStatus, string> = {
  confirme: 'confirmé',
  provisoire: 'provisoire',
  inconnu: 'inconnu',
};
const formatDate = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : iso;
</script>

<template>
  <div>
    <div
      v-if="places.length > 1"
      class="mb-6 flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Filtrer la chronologie par localité"
    >
      <span class="obs-t3 mr-1 text-sm">Localité</span>
      <button
        type="button"
        class="obs-chip is-small"
        :class="{ 'is-on': !place }"
        :aria-pressed="!place"
        @click="place = ''"
      >
        Toutes
      </button>
      <button
        v-for="name in places"
        :key="name"
        type="button"
        class="obs-chip is-small"
        :class="{ 'is-on': place === name }"
        :aria-pressed="place === name"
        @click="place = name"
      >
        {{ name }}
      </button>
    </div>

    <div v-for="[year, items] in byYear" :key="year" class="obs-chrono-year">
      <h4 class="obs-t1 obs-num text-xl font-semibold">{{ year }}</h4>
      <ol class="obs-chrono mt-4">
        <li
          v-for="event in items"
          :id="`evenement-${event.id}`"
          :key="event.id"
          class="obs-chrono-item scroll-mt-24"
        >
          <p class="obs-t3 text-sm">
            <time :datetime="event.dateFait">{{ formatDate(event.dateFait) }}</time>
            · {{ NATURE[event.lieu.nature] }} : {{ event.lieu.nom }}
          </p>
          <p class="obs-t1 mt-1 text-[17px] font-semibold leading-snug">{{ event.titre }}</p>

          <figure v-if="event.photo" class="mt-3 max-w-md">
            <img :src="event.photo.src" :alt="event.photo.alt" loading="lazy" class="w-full" />
            <figcaption class="obs-t3 mt-1 text-xs">Photo : {{ event.photo.credit }}</figcaption>
          </figure>

          <p v-if="event.resume" class="obs-t2 mt-2 max-w-2xl text-[15px] leading-relaxed">
            {{ event.resume }}
          </p>

          <dl v-if="event.chiffres.length" class="mt-3 flex flex-wrap gap-x-8 gap-y-3">
            <div v-for="figure in event.chiffres" :key="figure.libelle">
              <dd class="obs-num obs-t1 text-xl font-semibold">
                {{ figure.valeur === null ? 'Inconnu' : formatNumber(figure.valeur) }}
                <span v-if="figure.valeur !== null" class="obs-tag">{{
                  STATUS[figure.statut]
                }}</span>
              </dd>
              <dt class="obs-t2 text-sm">{{ figure.libelle }}</dt>
            </div>
          </dl>

          <details v-if="event.revisions.length" class="obs-t2 mt-3 text-sm">
            <summary class="obs-accent cursor-pointer font-medium">
              Bilan révisé : voir les chiffres précédents
            </summary>
            <ul class="mt-2 space-y-1">
              <li v-for="(revision, i) in event.revisions" :key="i" class="obs-num">
                {{ formatDate(revision.date) }} — {{ revision.libelle }} :
                {{ revision.valeur === null ? 'inconnu' : formatNumber(revision.valeur)
                }}<template v-if="revision.source"> ({{ revision.source }})</template>
              </li>
            </ul>
          </details>

          <p class="obs-t3 mt-3 text-[13px] leading-relaxed">
            {{ event.sources.length > 1 ? 'Sources' : 'Source' }} :
            <template v-for="(source, i) in event.sources" :key="source.url + i">
              <a :href="source.url" target="_blank" rel="noopener" class="obs-link">
                {{ source.media || source.titre
                }}<span class="sr-only"> — {{ source.titre }} (nouvel onglet)</span> </a
              ><template v-if="i < event.sources.length - 1"> · </template>
            </template>
            <template v-if="event.dateMaj !== event.dateFait">
              — mis à jour le {{ formatDate(event.dateMaj) }}
            </template>
          </p>

          <!-- Actions seulement si elles mènent quelque part -->
          <p v-if="event.recit || event.lieu.cle" class="mt-3 flex flex-wrap gap-x-5 text-sm">
            <NuxtLink v-if="event.recit" :to="event.recit" class="obs-link">Lire le récit</NuxtLink>
            <a
              v-if="event.lieu.cle"
              href="#carte"
              class="obs-link"
              @click="emit('locate', event.id)"
            >
              Voir sur la carte
            </a>
          </p>
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.obs-chrono-year + .obs-chrono-year {
  margin-top: 2.5rem;
}

.obs-chrono {
  border-left: 1px solid var(--obs-rule);
}

.obs-chrono-item {
  position: relative;
  padding: 0 0 2rem 1.5rem;
}

.obs-chrono-item:last-child {
  padding-bottom: 0.25rem;
}

.obs-chrono-item::before {
  position: absolute;
  top: 0.4rem;
  left: -4.5px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--obs-ink);
  content: '';
}
</style>
