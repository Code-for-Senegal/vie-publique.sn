<script setup lang="ts">
import mapJson from '~/assets/data/migrations/map.json';

/**
 * Carte de la côte ouest-africaine jusqu'aux Canaries.
 *
 * Fond géographique réel (Natural Earth), projeté à l'avance par
 * `scripts/migrations/build-map.mjs` et rendu en SVG côté serveur : ni tuiles, ni
 * bibliothèque cartographique, ni zoom — la molette et le balayage font défiler
 * la page, jamais la carte.
 *
 * Les repères désignent des PAYS. Aucun trajet ni volume par pays n'est tracé :
 * la source n'en donne pas.
 */
export interface MapPlace {
  id: string;
  /** Texte affiché quand le pays est sélectionné. */
  text: string;
}

interface MapMarker {
  id: string;
  label: string;
  role: 'destination' | 'embarquement';
  iso?: string;
  x: number;
  y: number;
}

const props = defineProps<{
  /** Pays d'embarquement cités par la source (libellés du classeur). */
  countries: string[];
  places: MapPlace[];
  /** Texte affiché sans sélection. */
  intro: string;
}>();

const map = mapJson as {
  attribution: string;
  width: number;
  height: number;
  countries: { iso: string; name: string; d: string }[];
  canaries: string;
  markers: MapMarker[];
};

// On ne montre que la destination et les pays réellement cités par la source.
const markers = map.markers.filter(
  (m) => m.role === 'destination' || props.countries.includes(m.label),
);
const citedIso = new Set(markers.map((m) => m.iso).filter(Boolean));

const selected = ref<string | null>(null);
const selectedMarker = computed(() => markers.find((m) => m.id === selected.value) ?? null);
const selectedText = computed(
  () => props.places.find((p) => p.id === selected.value)?.text ?? props.intro,
);

const toggle = (id: string) => (selected.value = selected.value === id ? null : id);
const selectIso = (iso: string) => {
  const marker = markers.find((m) => m.iso === iso);
  if (marker) toggle(marker.id);
};

/** Position de l'étiquette de chaque repère (évite la côte et les voisins). */
const LABELS: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
  canaries: { dx: 0, dy: -38, anchor: 'middle' },
  maroc: { dx: 9, dy: 4, anchor: 'start' },
  mauritanie: { dx: 9, dy: 4, anchor: 'start' },
  senegal: { dx: 9, dy: 4, anchor: 'start' },
  gambie: { dx: -34, dy: 14, anchor: 'end' },
};
</script>

<template>
  <div class="grid gap-8 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
    <div>
      <svg
        :viewBox="`0 0 ${map.width} ${map.height}`"
        role="img"
        aria-labelledby="obs-carte-titre obs-carte-desc"
        class="obs-map block h-auto w-full"
      >
        <title id="obs-carte-titre">Carte de la route atlantique vers les îles Canaries</title>
        <desc id="obs-carte-desc">
          Côte ouest-africaine, du sud de la Gambie au détroit de Gibraltar. Pays d’embarquement
          cités : {{ countries.join(', ') }}. Destination : îles Canaries. La liste et le texte à
          côté de la carte donnent les mêmes informations.
        </desc>

        <rect :width="map.width" :height="map.height" class="obs-ocean" />

        <path
          v-for="country in map.countries"
          :key="country.iso"
          :d="country.d"
          class="obs-land"
          :class="{
            'is-cited': citedIso.has(country.iso),
            'is-selected': selectedMarker?.iso === country.iso,
          }"
          @click="selectIso(country.iso)"
        />

        <path
          :d="map.canaries"
          class="obs-islands"
          :class="{ 'is-selected': selected === 'canaries' }"
          @click="toggle('canaries')"
        />

        <g v-for="marker in markers" :key="marker.id" class="obs-marker">
          <line
            v-if="marker.id === 'gambie'"
            :x1="marker.x"
            :y1="marker.y"
            :x2="marker.x + LABELS.gambie!.dx + 3"
            :y2="marker.y + LABELS.gambie!.dy - 4"
            class="obs-leader"
          />
          <circle
            v-if="marker.role === 'embarquement'"
            :cx="marker.x"
            :cy="marker.y"
            r="4.5"
            class="obs-dot"
          />
          <text
            :x="marker.x + (LABELS[marker.id]?.dx ?? 9)"
            :y="marker.y + (LABELS[marker.id]?.dy ?? 4)"
            :text-anchor="LABELS[marker.id]?.anchor ?? 'start'"
            class="obs-label"
            :class="{ 'is-selected': selected === marker.id }"
          >
            {{ marker.label }}
          </text>
        </g>
      </svg>
      <p class="obs-t3 mt-2 text-xs">{{ map.attribution }}</p>
    </div>

    <div class="min-w-0">
      <!-- Légende -->
      <ul class="obs-t2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        <li class="flex items-center gap-1.5">
          <span class="obs-key is-cited" /> Pays d’embarquement cité
        </li>
        <li class="flex items-center gap-1.5"><span class="obs-key is-islands" /> Destination</li>
      </ul>

      <!-- Sélection accessible : mêmes pays que sur la carte -->
      <div class="mt-5 flex flex-wrap gap-2" role="group" aria-label="Choisir un pays">
        <button
          v-for="marker in markers"
          :key="marker.id"
          type="button"
          class="obs-chip"
          :class="{ 'is-on': selected === marker.id }"
          :aria-pressed="selected === marker.id"
          @click="toggle(marker.id)"
        >
          {{ marker.label }}
        </button>
        <button
          type="button"
          class="obs-accent px-2 py-1.5 text-sm font-medium disabled:opacity-40"
          :disabled="!selected"
          @click="selected = null"
        >
          Réinitialiser
        </button>
      </div>

      <div class="obs-rule mt-5 border-t pt-4" aria-live="polite">
        <p class="obs-t1 text-[15px] font-semibold">
          {{ selectedMarker ? selectedMarker.label : 'Lecture de la carte' }}
        </p>
        <p class="obs-t2 mt-1.5 text-[15px] leading-relaxed">{{ selectedText }}</p>
      </div>

      <slot />
    </div>
  </div>
</template>

<style scoped>
.obs-map {
  border: 1px solid var(--obs-rule);
}

.obs-ocean {
  fill: var(--obs-map-ocean);
}

.obs-land {
  fill: var(--obs-map-land);
  stroke: var(--obs-map-border);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.obs-land.is-cited {
  fill: var(--obs-map-cited);
  cursor: pointer;
}

.obs-land.is-selected {
  fill: var(--obs-map-selected);
  stroke: var(--obs-ink);
  stroke-width: 1;
}

.obs-islands {
  fill: var(--obs-ink);
  stroke: var(--obs-map-ocean);
  stroke-width: 0.5;
  cursor: pointer;
}

.obs-islands.is-selected {
  fill: var(--obs-accent);
  stroke: var(--obs-ink);
}

.obs-dot {
  fill: var(--obs-ink);
  stroke: #fff;
  stroke-width: 2;
  pointer-events: none;
}

.obs-leader {
  stroke: var(--obs-ink-2);
  stroke-width: 0.7;
}

.obs-label {
  font-size: 12px;
  font-weight: 500;
  fill: var(--obs-ink);
  paint-order: stroke;
  stroke: rgba(255, 255, 255, 0.85);
  stroke-width: 3px;
  pointer-events: none;
}

.obs-label.is-selected {
  font-weight: 700;
}

.obs-key {
  display: block;
  width: 14px;
  height: 10px;
  border: 1px solid var(--obs-map-border);
}

.obs-key.is-cited {
  background: var(--obs-map-cited);
}

.obs-key.is-islands {
  background: var(--obs-ink);
  border-color: var(--obs-ink);
}

.obs-chip {
  border: 1px solid var(--obs-rule);
  border-radius: 999px;
  padding: 0.375rem 0.8rem;
  font-size: 0.875rem;
  color: var(--obs-ink-2);
  background: #fff;
}

.obs-chip:hover {
  border-color: var(--obs-ink-3);
}

.obs-chip.is-on {
  border-color: var(--obs-accent);
  background: var(--obs-accent);
  color: #fff;
}
</style>
