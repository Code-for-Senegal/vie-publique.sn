<script setup lang="ts">
import mapJson from '~/assets/data/migrations/map.json';

/**
 * LA carte de l'Observatoire : un seul composant, un seul fond, deux vues.
 *
 *   - `route`   : côte ouest-africaine et Canaries (ouverture + explorateur) ;
 *   - `senegal` : littoral sénégalais, avec des repères posés sur des LIEUX PLACÉS.
 *
 * Fonds réels projetés à l'avance (`scripts/migrations/build-map.mjs`), rendus en
 * SVG côté serveur : ni tuiles, ni moteur cartographique, ni zoom — la molette et
 * le balayage font défiler la page, jamais la carte. Les couleurs viennent des
 * variables `--obs-map-*` : la même carte se lit sur fond bleu nuit ou blanc.
 *
 * Aucun trajet n'est tracé : aucune source n'en publie.
 */
export interface MapPoint {
  /** Identifiant de sélection. */
  id: string;
  /** Clé du lieu PLACÉ qui porte le repère (par défaut : `id`). Sans position, rien n'est dessiné. */
  place?: string;
  label: string;
  /** Rayon en unités de la carte. */
  r: number;
  /** Forme du repère : cercle proportionnel, ou symbole d'événement. */
  shape?: 'circle' | 'diamond' | 'square';
  /** Phrase complète lue au clavier / lecteur d'écran. */
  description: string;
}

interface RouteMarker {
  id: string;
  label: string;
  role: 'destination' | 'embarquement';
  iso?: string;
  x: number;
  y: number;
}

const props = withDefaults(
  defineProps<{
    view: 'route' | 'senegal';
    /** Identifiant unique (titre et description accessibles). */
    uid: string;
    title: string;
    description: string;
    /** Vue `route` : pays d'embarquement cités par la source (libellés). */
    cited?: string[];
    /** Vue `senegal` : repères à dessiner. */
    points?: MapPoint[];
    selected?: string | null;
    /** Carte d'ambiance (ouverture) : aucun élément cliquable ni focalisable. */
    passive?: boolean;
    /** Recadrage plein cadre (ouverture) au lieu d'un ajustement complet. */
    cover?: boolean;
  }>(),
  { cited: () => [], points: () => [], selected: null, passive: false, cover: false },
);

const emit = defineEmits<{ select: [id: string]; hover: [id: string | null] }>();

const map = mapJson as {
  attribution: string;
  route: {
    width: number;
    height: number;
    countries: { iso: string; name: string; d: string }[];
    canaries: string;
    markers: RouteMarker[];
  };
  senegal: {
    width: number;
    height: number;
    regions: { name: string; d: string }[];
    neighbours: { iso: string; name: string; d: string }[];
    places: Record<string, { x: number; y: number }>;
  };
};

const size = computed(() => (props.view === 'route' ? map.route : map.senegal));

// ─── Vue « route » ───
// On ne montre que la destination et les pays réellement cités par la source.
const markers = computed(() =>
  map.route.markers.filter((m) => m.role === 'destination' || props.cited.includes(m.label)),
);
const citedIso = computed(() => new Set(markers.value.map((m) => m.iso).filter(Boolean)));
const markerOfIso = (iso: string) => markers.value.find((m) => m.iso === iso);

/** Position de l'étiquette de chaque repère (évite la côte et les voisins). */
const ROUTE_LABELS: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> =
  {
    canaries: { dx: 0, dy: -30, anchor: 'middle' },
    maroc: { dx: 12, dy: 5, anchor: 'start' },
    mauritanie: { dx: 12, dy: 5, anchor: 'start' },
    senegal: { dx: 12, dy: 5, anchor: 'start' },
    gambie: { dx: -42, dy: 22, anchor: 'end' },
  };

// ─── Vue « senegal » ───
const placed = computed(() =>
  props.points
    .filter((p) => map.senegal.places[p.place ?? p.id])
    .map((p) => ({ ...p, ...map.senegal.places[p.place ?? p.id]! }))
    // Les grands cercles d'abord : un petit n'est jamais caché sous un grand.
    .sort((a, b) => b.r - a.r),
);

/** Étiquettes des lieux : décalées à la main, trois localités du Saloum étant voisines. */
const PLACE_LABELS: Record<string, { side: 'left' | 'right'; dy: number }> = {
  Dakar: { side: 'right', dy: 4 },
  'Joal Fadiouth': { side: 'left', dy: 4 },
  Joal: { side: 'left', dy: 4 },
  Foundiougne: { side: 'right', dy: -8 },
  'Diamniadio (îles du Saloum)': { side: 'right', dy: 16 },
  Bossinkang: { side: 'right', dy: 4 },
};
const labelOf = (point: { id: string; place?: string; x: number; y: number; r: number }) => {
  const rule = PLACE_LABELS[point.place ?? point.id] ?? { side: 'right', dy: 4 };
  const gap = point.r + 5;
  return {
    x: point.x + (rule.side === 'right' ? gap : -gap),
    y: point.y + rule.dy,
    anchor: rule.side === 'right' ? ('start' as const) : ('end' as const),
  };
};

const diamond = (x: number, y: number, r: number) =>
  `M${x},${y - r}L${x + r},${y}L${x},${y + r}L${x - r},${y}Z`;

const pick = (id: string) => {
  if (!props.passive) emit('select', id);
};
// Survol : souris uniquement (au toucher, c'est l'appui qui sélectionne). Le focus
// clavier appelle `hover` sans événement.
const hover = (id: string | null, event?: PointerEvent) => {
  if (props.passive || (event && event.pointerType !== 'mouse')) return;
  emit('hover', id);
};
</script>

<template>
  <svg
    :viewBox="`0 0 ${size.width} ${size.height}`"
    :preserveAspectRatio="cover ? 'xMidYMid slice' : 'xMidYMid meet'"
    role="img"
    :aria-labelledby="`${uid}-titre ${uid}-desc`"
    class="obs-map block"
    :class="{ 'is-passive': passive }"
  >
    <title :id="`${uid}-titre`">{{ title }}</title>
    <desc :id="`${uid}-desc`">{{ description }}</desc>

    <rect :width="size.width" :height="size.height" class="obs-map-ocean" />

    <!-- ══ Route atlantique ══ -->
    <template v-if="view === 'route'">
      <path
        v-for="country in map.route.countries"
        :key="country.iso"
        :d="country.d"
        class="obs-map-land"
        :class="{
          'is-cited': citedIso.has(country.iso),
          'is-focus': country.iso === 'SEN' && citedIso.has('SEN'),
          'is-selected': Boolean(selected) && markerOfIso(country.iso)?.id === selected,
        }"
        @click="markerOfIso(country.iso) && pick(markerOfIso(country.iso)!.id)"
        @pointerenter="markerOfIso(country.iso) && hover(markerOfIso(country.iso)!.id, $event)"
        @pointerleave="hover(null, $event)"
      />
      <path
        :d="map.route.canaries"
        class="obs-map-islands"
        :class="{ 'is-selected': selected === 'canaries' }"
        @click="pick('canaries')"
        @pointerenter="hover('canaries', $event)"
        @pointerleave="hover(null, $event)"
      />

      <text x="150" y="330" class="obs-map-sea">Océan Atlantique</text>

      <g v-for="marker in markers" :key="marker.id">
        <line
          v-if="marker.id === 'gambie'"
          :x1="marker.x"
          :y1="marker.y"
          :x2="marker.x + ROUTE_LABELS.gambie!.dx + 4"
          :y2="marker.y + ROUTE_LABELS.gambie!.dy - 6"
          class="obs-map-leader"
        />
        <circle
          v-if="marker.id !== 'canaries'"
          :cx="marker.x"
          :cy="marker.y"
          r="4.5"
          class="obs-map-dot"
        />
        <!-- Zone de contact focalisable : même information au clavier qu'au clic -->
        <circle
          :cx="marker.x"
          :cy="marker.id === 'canaries' ? marker.y - 4 : marker.y"
          :r="marker.id === 'canaries' ? 28 : 13"
          class="obs-map-hit"
          :tabindex="passive ? undefined : 0"
          :role="passive ? undefined : 'button'"
          :aria-label="passive ? undefined : marker.label"
          :aria-pressed="passive ? undefined : selected === marker.id"
          @click="pick(marker.id)"
          @keydown.enter.prevent="pick(marker.id)"
          @keydown.space.prevent="pick(marker.id)"
          @focus="hover(marker.id)"
          @blur="hover(null)"
          @pointerenter="hover(marker.id, $event)"
          @pointerleave="hover(null, $event)"
        />
        <text
          :x="marker.x + (ROUTE_LABELS[marker.id]?.dx ?? 12)"
          :y="marker.y + (ROUTE_LABELS[marker.id]?.dy ?? 5)"
          :text-anchor="ROUTE_LABELS[marker.id]?.anchor ?? 'start'"
          class="obs-map-label"
          :class="{ 'is-strong': selected === marker.id || marker.id === 'senegal' }"
        >
          {{ marker.label }}
        </text>
      </g>
    </template>

    <!-- ══ Littoral sénégalais ══ -->
    <template v-else>
      <path v-for="n in map.senegal.neighbours" :key="n.iso" :d="n.d" class="obs-map-neighbour" />
      <path
        v-for="region in map.senegal.regions"
        :key="region.name"
        :d="region.d"
        class="obs-map-land"
      />

      <text x="34" y="120" class="obs-map-sea">Océan</text>
      <text x="34" y="136" class="obs-map-sea">Atlantique</text>
      <text x="330" y="386" class="obs-map-context">Gambie</text>
      <text x="300" y="540" class="obs-map-context">Guinée-Bissau</text>

      <g v-for="point in placed" :key="point.id">
        <path
          v-if="point.shape === 'diamond'"
          :d="diamond(point.x, point.y, point.r)"
          class="obs-map-point"
          :class="{ 'is-selected': selected === point.id }"
        />
        <rect
          v-else-if="point.shape === 'square'"
          :x="point.x - point.r * 0.8"
          :y="point.y - point.r * 0.8"
          :width="point.r * 1.6"
          :height="point.r * 1.6"
          class="obs-map-point"
          :class="{ 'is-selected': selected === point.id }"
        />
        <circle
          v-else
          :cx="point.x"
          :cy="point.y"
          :r="point.r"
          class="obs-map-point"
          :class="{ 'is-selected': selected === point.id }"
        />
        <!-- Zone de contact plus large que le repère, focalisable -->
        <circle
          :cx="point.x"
          :cy="point.y"
          :r="Math.max(point.r, 12)"
          class="obs-map-hit"
          :tabindex="passive ? undefined : 0"
          :role="passive ? undefined : 'button'"
          :aria-label="passive ? undefined : point.description"
          :aria-pressed="passive ? undefined : selected === point.id"
          @click="pick(point.id)"
          @keydown.enter.prevent="pick(point.id)"
          @keydown.space.prevent="pick(point.id)"
          @focus="hover(point.id)"
          @blur="hover(null)"
          @pointerenter="hover(point.id, $event)"
          @pointerleave="hover(null, $event)"
        />
      </g>
      <!-- Étiquettes au-dessus de tous les repères -->
      <text
        v-for="point in placed"
        :key="`${point.id}-label`"
        :x="labelOf(point).x"
        :y="labelOf(point).y"
        :text-anchor="labelOf(point).anchor"
        class="obs-map-label is-small"
        :class="{ 'is-strong': selected === point.id }"
      >
        {{ point.label }}
      </text>
    </template>
  </svg>
</template>

<style scoped>
.obs-map {
  width: 100%;
  height: auto;
  /* Le balayage vertical fait défiler la page : la carte ne retient aucun geste. */
  touch-action: pan-y;
}

.obs-map-ocean {
  fill: var(--obs-map-ocean);
}

.obs-map-land {
  fill: var(--obs-map-land);
  stroke: var(--obs-map-border);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.obs-map-neighbour {
  fill: var(--obs-map-land-2);
  stroke: var(--obs-map-border);
  stroke-width: 0.6;
}

.obs-map-land.is-cited {
  fill: var(--obs-map-cited);
}

.obs-map-land.is-focus {
  fill: var(--obs-map-focus);
}

.obs-map:not(.is-passive) .obs-map-land.is-cited,
.obs-map:not(.is-passive) .obs-map-islands {
  cursor: pointer;
}

.obs-map-land.is-selected {
  stroke: var(--obs-ink);
  stroke-width: 1.6;
}

.obs-map-islands {
  fill: var(--obs-map-islands);
  stroke: var(--obs-map-islands);
  stroke-width: 1.2;
  stroke-linejoin: round;
}

.obs-map-islands.is-selected {
  stroke: var(--obs-ink);
}

.obs-map-hit {
  fill: transparent;
  cursor: pointer;
}

.obs-map.is-passive .obs-map-hit {
  cursor: default;
  pointer-events: none;
}

.obs-map-dot {
  fill: var(--obs-ink);
  stroke: var(--obs-surface);
  stroke-width: 2;
  pointer-events: none;
}

.obs-map-hit:focus-visible {
  outline: none;
  stroke: var(--obs-ink);
  stroke-width: 2;
  stroke-dasharray: 3 2;
}

.obs-map-point {
  fill: var(--obs-map-mark);
  fill-opacity: 0.78;
  /* Anneau de la couleur du fond : deux repères voisins restent distincts. */
  stroke: var(--obs-surface);
  stroke-width: 2;
  pointer-events: none;
}

.obs-map-point.is-selected {
  fill: var(--obs-map-focus);
  fill-opacity: 1;
  stroke: var(--obs-ink);
}

.obs-map-leader {
  stroke: var(--obs-ink-2);
  stroke-width: 0.8;
}

.obs-map-label {
  fill: var(--obs-ink);
  font-size: 20px;
  font-weight: 500;
  paint-order: stroke;
  stroke: var(--obs-map-halo);
  stroke-width: 3.5px;
  stroke-linejoin: round;
  pointer-events: none;
}

.obs-map-label.is-small {
  font-size: 12.5px;
}

/* Petit écran : la carte de la route est réduite de moitié, ses étiquettes compensent. */
@media (max-width: 639px) {
  .obs-map-label:not(.is-small) {
    font-size: 26px;
  }
}

.obs-map-label.is-strong {
  font-weight: 700;
}

.obs-map-sea,
.obs-map-context {
  fill: var(--obs-ink-3);
  font-size: 12px;
  font-style: italic;
  letter-spacing: 0.04em;
  pointer-events: none;
}

.obs-map-context {
  font-size: 11px;
  font-style: normal;
  letter-spacing: 0.02em;
}
</style>
