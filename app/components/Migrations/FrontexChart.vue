<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { MONTH_NAMES } from '#shared/migrations';
import type { MigrationsFrontexYear } from '~~/types/migrations';

/**
 * Courbes mensuelles superposées (une par année), en SVG rendu côté serveur.
 *
 * - Axe unique partant de zéro ; une couleur fixe par rang d'année, nommée au
 *   bout de sa courbe (pas de légende à déchiffrer).
 * - Une courbe S'ARRÊTE au dernier mois publié : aucun point au-delà, aucun
 *   prolongement. Un zéro publié est un point sur l'axe.
 * - Infobulle par mois, au survol, au toucher et au clavier (flèches gauche /
 *   droite) : mois, année, valeur, unité — « non publié » le cas échéant.
 */
const props = defineProps<{
  /** Années tracées, de la plus ancienne à la plus récente (3 au plus). */
  years: MigrationsFrontexYear[];
  unite: string;
}>();

const W = 720;
const H = 300;
// Marge gauche : assez large pour la graduation la plus longue sur téléphone (« 2,25k »).
const M = { top: 18, right: 64, bottom: 30, left: 60 };
const plotW = W - M.left - M.right;
const plotH = H - M.top - M.bottom;

const MONTH_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
const MONTH_INITIAL = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

// Couleur par rang, du plus récent au plus ancien : fixe, jamais recyclée.
const COLORS = ['var(--obs-data-1)', 'var(--obs-data-3)', 'var(--obs-data-2)'];
const colorOf = (index: number) => COLORS[props.years.length - 1 - index] ?? COLORS[2]!;

/** Graduation « ronde » au-dessus du maximum tracé. */
const top = computed(() => {
  const max = Math.max(...props.years.flatMap((y) => y.months.map((v) => v ?? 0)), 1);
  const step = 10 ** Math.floor(Math.log10(max));
  const nice = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].map((k) => k * step).find((v) => v >= max) ?? max;
  return nice;
});
const ticks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((k) => k * top.value));

/** Écriture courte d'une graduation (2 500 → « 2,5k »). */
const compact = (value: number) =>
  value < 1000 ? String(value) : `${String(value / 1000).replace('.', ',')}k`;

const x = (month: number) => M.left + ((month + 0.5) * plotW) / 12;
const y = (value: number) => M.top + plotH - (value / top.value) * plotH;

const series = computed(() =>
  props.years.map((year, index) => {
    const points = year.months
      .map((value, month) => (value === null ? null : { month, value, x: x(month), y: y(value) }))
      .filter((p): p is { month: number; value: number; x: number; y: number } => p !== null);
    return {
      year: year.year,
      color: colorOf(index),
      points,
      d: points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(''),
      last: points.at(-1) ?? null,
      strong: index === props.years.length - 1,
    };
  }),
);

/** Étiquettes de fin de courbe, écartées si deux années finissent au même niveau. */
const endLabels = computed(() => {
  const labels = series.value
    .filter((s) => s.last)
    .map((s) => ({
      year: s.year,
      color: s.color,
      x: s.last!.x + 8,
      y: s.last!.y + (s.last!.value === 0 ? -8 : 4),
      strong: s.strong,
    }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) {
    const prev = labels[i - 1]!;
    const current = labels[i]!;
    if (Math.abs(current.x - prev.x) < 40 && current.y - prev.y < 14) current.y = prev.y + 14;
  }
  return labels;
});

// ─── Infobulle ───
const active = ref<number | null>(null);
const readout = computed(() =>
  active.value === null
    ? []
    : [...props.years].reverse().map((year, i) => ({
        year: year.year,
        color: COLORS[i] ?? COLORS[2]!,
        value: year.months[active.value!] ?? null,
      })),
);
const sentence = (month: number) =>
  `${MONTH_NAMES[month]} : ` +
  [...props.years]
    .reverse()
    .map((year) => {
      const value = year.months[month];
      return `${year.year}, ${value === null || value === undefined ? 'non publié' : `${formatNumber(value)} ${props.unite}`}`;
    })
    .join(' ; ');

// Le survol est réservé à la souris : au toucher, les événements de souris émulés
// (dont un « mouseleave » parasite) refermeraient l'infobulle juste après l'appui.
const onEnter = (event: PointerEvent, month: number) => {
  if (event.pointerType === 'mouse') active.value = month;
};
const onLeave = (event: PointerEvent) => {
  if (event.pointerType === 'mouse') active.value = null;
};

const columns = ref<SVGRectElement[]>([]);
const move = (delta: number) => {
  const next = Math.min(11, Math.max(0, (active.value ?? 0) + delta));
  columns.value[next]?.focus();
};
</script>

<template>
  <div class="relative" @pointerleave="onLeave">
    <svg
      :viewBox="`0 0 ${W} ${H}`"
      class="obs-fx block h-auto w-full"
      role="group"
      :aria-label="`Courbes mensuelles ${years.map((yr) => yr.year).join(', ')}. Les valeurs sont aussi dans la matrice et le tableau.`"
    >
      <!-- Graduations discrètes -->
      <g aria-hidden="true">
        <g v-for="tick in ticks" :key="tick">
          <line
            :x1="M.left"
            :x2="W - M.right"
            :y1="y(tick)"
            :y2="y(tick)"
            class="obs-fx-grid"
            :class="{ 'is-base': tick === 0 }"
          />
          <!-- Téléphone : écriture courte (« 2,5k »), sinon la graduation sort du cadre -->
          <text :x="M.left - 8" :y="y(tick) + 4" text-anchor="end" class="obs-fx-tick">
            <tspan class="obs-fx-long">{{ formatNumber(tick) }}</tspan>
            <tspan class="obs-fx-short">{{ compact(tick) }}</tspan>
          </text>
        </g>
        <text
          v-for="(label, month) in MONTH_SHORT"
          :key="label"
          :x="x(month)"
          :y="H - 8"
          text-anchor="middle"
          class="obs-fx-tick"
        >
          <tspan class="obs-fx-long">{{ label }}</tspan>
          <tspan class="obs-fx-short">{{ MONTH_INITIAL[month] }}</tspan>
        </text>
      </g>

      <!-- Repère du mois actif -->
      <line
        v-if="active !== null"
        :x1="x(active)"
        :x2="x(active)"
        :y1="M.top"
        :y2="M.top + plotH"
        class="obs-fx-cursor"
        aria-hidden="true"
      />

      <g v-for="s in series" :key="s.year" aria-hidden="true">
        <path
          :d="s.d"
          class="obs-fx-line"
          :class="{ 'is-strong': s.strong }"
          :style="{ stroke: s.color }"
        />
        <circle
          v-for="p in s.points"
          :key="p.month"
          :cx="p.x"
          :cy="p.y"
          :r="active === p.month ? 5 : s.last?.month === p.month ? 4 : 2.5"
          class="obs-fx-dot"
          :style="{ fill: s.color }"
        />
      </g>

      <text
        v-for="label in endLabels"
        :key="label.year"
        :x="label.x"
        :y="label.y"
        class="obs-fx-end"
        :class="{ 'is-strong': label.strong }"
        aria-hidden="true"
      >
        {{ label.year }}
      </text>

      <!-- Une colonne focalisable par mois : survol, toucher, clavier -->
      <rect
        v-for="month in 12"
        :key="month"
        ref="columns"
        :x="M.left + ((month - 1) * plotW) / 12"
        :y="M.top"
        :width="plotW / 12"
        :height="plotH + M.bottom"
        class="obs-fx-hit"
        tabindex="0"
        role="img"
        :aria-label="sentence(month - 1)"
        @pointerenter="onEnter($event, month - 1)"
        @click="active = month - 1"
        @focus="active = month - 1"
        @blur="active = null"
        @keydown.right.prevent="move(1)"
        @keydown.left.prevent="move(-1)"
        @keydown.esc="active = null"
      />
    </svg>

    <!-- Infobulle : ne masque jamais la courbe (au-dessus du tracé), reste dans le cadre -->
    <div
      v-if="active !== null"
      class="obs-fx-tip"
      :class="active > 6 ? 'is-left' : 'is-right'"
      :style="{ left: `${(x(active) / W) * 100}%` }"
      aria-hidden="true"
    >
      <p class="obs-t1 font-semibold first-letter:uppercase">{{ MONTH_NAMES[active] }}</p>
      <ul class="mt-1 space-y-0.5">
        <li v-for="row in readout" :key="row.year" class="flex items-center gap-1.5">
          <span class="block h-2 w-2 rounded-full" :style="{ background: row.color }" />
          <span class="obs-t2">{{ row.year }}</span>
          <span class="obs-num obs-t1 ml-auto pl-3 font-semibold">
            {{ row.value === null ? 'non publié' : formatNumber(row.value) }}
          </span>
        </li>
      </ul>
      <p class="obs-t3 mt-1">{{ unite }}</p>
    </div>
  </div>
</template>

<style scoped>
.obs-fx {
  /* Le balayage vertical fait défiler la page. */
  touch-action: pan-y;
}

.obs-fx-grid {
  stroke: var(--obs-rule);
  stroke-width: 1;
}

.obs-fx-grid.is-base {
  stroke: var(--obs-ink-3);
}

.obs-fx-tick {
  fill: var(--obs-ink-3);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.obs-fx-short {
  display: none;
}

@media (max-width: 639px) {
  .obs-fx-tick {
    font-size: 17px;
  }

  .obs-fx-long {
    display: none;
  }

  .obs-fx-short {
    display: inline;
  }

  .obs-fx-end {
    font-size: 18px !important;
  }
}

.obs-fx-line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.obs-fx-line.is-strong {
  stroke-width: 2.75;
}

.obs-fx-dot {
  stroke: var(--obs-surface);
  stroke-width: 1.5;
}

.obs-fx-end {
  fill: var(--obs-ink-2);
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.obs-fx-end.is-strong {
  fill: var(--obs-ink);
  font-weight: 700;
}

.obs-fx-cursor {
  stroke: var(--obs-ink-3);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.obs-fx-hit {
  fill: transparent;
  cursor: crosshair;
}

.obs-fx-hit:focus-visible {
  outline: none;
  stroke: var(--obs-accent);
  stroke-width: 2;
}

.obs-fx-tip {
  position: absolute;
  top: 0;
  z-index: 5;
  min-width: 9.5rem;
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--obs-rule);
  border-radius: 4px;
  background: var(--obs-surface);
  box-shadow: 0 4px 14px rgba(16, 37, 50, 0.12);
  font-size: 12.5px;
  line-height: 1.35;
  pointer-events: none;
}

.obs-fx-tip.is-right {
  transform: translateX(10px);
}

.obs-fx-tip.is-left {
  transform: translateX(calc(-100% - 10px));
}
</style>
