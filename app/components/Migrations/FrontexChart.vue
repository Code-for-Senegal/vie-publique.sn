<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { MONTH_NAMES, MONTH_STATUS_LABEL } from '#shared/migrations';
import type { MigrationsFrontexYear } from '~~/types/migrations';

/**
 * Courbes mensuelles superposées (une par année), en SVG rendu côté serveur.
 *
 * - Axe unique partant de zéro ; une couleur fixe par rang d'année, nommée au
 *   bout de sa courbe (pas de légende à déchiffrer).
 * - Une courbe S'ARRÊTE au dernier mois publié : aucun point au-delà, aucun
 *   prolongement. Un zéro OBSERVÉ est un point sur l'axe ; un mois « à confirmer »
 *   n'a pas de point (la courbe s'arrête avant lui).
 * - Infobulle par mois, au survol, au toucher et au clavier (flèches gauche /
 *   droite) : mois, année, valeur, unité — « non publié » ou « à confirmer » le cas échéant.
 */
const props = defineProps<{
  /** Années tracées, de la plus ancienne à la plus récente (3 au plus). */
  years: MigrationsFrontexYear[];
  unite: string;
}>();

/**
 * Deux mises en page du même tracé, choisies en CSS (aucun saut à l'hydratation) :
 * `large` à partir de 640 px ; `compact` en dessous, 30 % plus haute et aux traits
 * plus épais, car le dessin y est réduit de moitié.
 */
const W = 720;
const LAYOUTS = [
  { key: 'large', H: 300, left: 60, bottom: 30, line: 2.5, strong: 3.25, dot: 3, end: 4.5 },
  { key: 'compact', H: 390, left: 74, bottom: 38, line: 4, strong: 5.5, dot: 5, end: 7.5 },
] as const;
type Layout = (typeof LAYOUTS)[number];
const M = { top: 18, right: 64 };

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

/**
 * Graduations rondes, calculées sur les données : le pas est 1, 2 ou 5 × une
 * puissance de dix (0, 1 000, 2 000, 3 000), pour trois à cinq intervalles.
 */
const scale = computed(() => {
  const max = Math.max(...props.years.flatMap((y) => y.months.map((v) => v ?? 0)), 1);
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [0.2, 0.5, 1, 2, 5].map((k) => k * magnitude).find((v) => max / v <= 5) ?? magnitude;
  const count = Math.max(1, Math.ceil(max / step));
  return { top: count * step, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
});

const plots = computed(() =>
  LAYOUTS.map((layout: Layout) => {
    const plotW = W - layout.left - M.right;
    const plotH = layout.H - M.top - layout.bottom;
    const x = (month: number) => layout.left + ((month + 0.5) * plotW) / 12;
    const y = (value: number) => M.top + plotH - (value / scale.value.top) * plotH;
    const gap = layout.key === 'compact' ? 22 : 14;

    const series = props.years.map((year, index) => {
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
    });

    // Étiquettes de fin de courbe, écartées si deux années finissent au même niveau.
    const endLabels = series
      .filter((s) => s.last)
      .map((s) => ({
        year: s.year,
        x: s.last!.x + 10,
        y: s.last!.y + (s.last!.value === 0 ? -10 : 5),
        strong: s.strong,
      }))
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < endLabels.length; i++) {
      const prev = endLabels[i - 1]!;
      const current = endLabels[i]!;
      if (Math.abs(current.x - prev.x) < 60 && current.y - prev.y < gap) current.y = prev.y + gap;
    }

    return { layout, plotW, plotH, x, y, series, endLabels };
  }),
);

// ─── Infobulle ───
const active = ref<number | null>(null);
const readout = computed(() =>
  active.value === null
    ? []
    : [...props.years].reverse().map((year, i) => ({
        year: year.year,
        color: COLORS[i] ?? COLORS[2]!,
        value: year.months[active.value!] ?? null,
        missing: MONTH_STATUS_LABEL[year.statuses[active.value!] ?? 'indisponible'],
      })),
);
const sentence = (month: number) =>
  `${MONTH_NAMES[month]} : ` +
  [...props.years]
    .reverse()
    .map((year) => {
      const value = year.months[month];
      return `${year.year}, ${value === null || value === undefined ? MONTH_STATUS_LABEL[year.statuses[month] ?? 'indisponible'] : `${formatNumber(value)} ${props.unite}`}`;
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

/** Position horizontale de l'infobulle, propre à chaque mise en page. */
const tipLeft = (index: number) =>
  active.value === null ? '0%' : `${(plots.value[index]!.x(active.value) / W) * 100}%`;

const move = (event: KeyboardEvent, delta: number) => {
  const next = Math.min(11, Math.max(0, (active.value ?? 0) + delta));
  const svg = (event.currentTarget as SVGElement).ownerSVGElement;
  svg?.querySelectorAll<SVGRectElement>('.obs-fx-hit')[next]?.focus();
};
</script>

<template>
  <div class="relative" @pointerleave="onLeave">
    <svg
      v-for="plot in plots"
      :key="plot.layout.key"
      :viewBox="`0 0 ${W} ${plot.layout.H}`"
      class="obs-fx h-auto w-full"
      :class="`is-${plot.layout.key}`"
      role="group"
      :aria-label="`Courbes mensuelles ${years.map((yr) => yr.year).join(', ')}. Les valeurs sont aussi dans la matrice et le tableau.`"
    >
      <!-- Graduations discrètes, en chiffres entiers (« 1 000 », jamais « 1k ») -->
      <g aria-hidden="true">
        <g v-for="tick in scale.ticks" :key="tick">
          <line
            :x1="plot.layout.left"
            :x2="W - M.right"
            :y1="plot.y(tick)"
            :y2="plot.y(tick)"
            class="obs-fx-grid"
            :class="{ 'is-base': tick === 0 }"
          />
          <text
            :x="plot.layout.left - 10"
            :y="plot.y(tick) + (plot.layout.key === 'compact' ? 7 : 4)"
            text-anchor="end"
            class="obs-fx-tick"
          >
            {{ formatNumber(tick) }}
          </text>
        </g>
        <text
          v-for="(label, month) in MONTH_SHORT"
          :key="label"
          :x="plot.x(month)"
          :y="plot.layout.H - 8"
          text-anchor="middle"
          class="obs-fx-tick"
        >
          {{ plot.layout.key === 'compact' ? MONTH_INITIAL[month] : label }}
        </text>
      </g>

      <!-- Repère du mois actif -->
      <line
        v-if="active !== null"
        :x1="plot.x(active)"
        :x2="plot.x(active)"
        :y1="M.top"
        :y2="M.top + plot.plotH"
        class="obs-fx-cursor"
        aria-hidden="true"
      />

      <g v-for="s in plot.series" :key="s.year" aria-hidden="true">
        <path
          :d="s.d"
          class="obs-fx-line"
          :style="{
            stroke: s.color,
            strokeWidth: s.strong ? plot.layout.strong : plot.layout.line,
          }"
        />
        <circle
          v-for="p in s.points"
          :key="p.month"
          :cx="p.x"
          :cy="p.y"
          :r="
            active === p.month
              ? plot.layout.end + 1
              : s.last?.month === p.month
                ? plot.layout.end
                : plot.layout.dot
          "
          class="obs-fx-dot"
          :style="{ fill: s.color }"
        />
      </g>

      <text
        v-for="label in plot.endLabels"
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
        :x="plot.layout.left + ((month - 1) * plot.plotW) / 12"
        :y="M.top"
        :width="plot.plotW / 12"
        :height="plot.plotH + plot.layout.bottom"
        class="obs-fx-hit"
        tabindex="0"
        role="img"
        :aria-label="sentence(month - 1)"
        @pointerenter="onEnter($event, month - 1)"
        @click="active = month - 1"
        @focus="active = month - 1"
        @blur="active = null"
        @keydown.right.prevent="move($event, 1)"
        @keydown.left.prevent="move($event, -1)"
        @keydown.esc="active = null"
      />
    </svg>

    <!-- Infobulle : ne masque jamais la courbe (au-dessus du tracé), reste dans le cadre -->
    <div
      v-if="active !== null"
      class="obs-fx-tip"
      :class="active > 6 ? 'is-left' : 'is-right'"
      :style="{ '--tip-large': tipLeft(0), '--tip-compact': tipLeft(1) }"
      aria-hidden="true"
    >
      <p class="obs-t1 font-semibold first-letter:uppercase">{{ MONTH_NAMES[active] }}</p>
      <ul class="mt-1 space-y-0.5">
        <li v-for="row in readout" :key="row.year" class="flex items-center gap-1.5">
          <span class="block h-2 w-2 rounded-full" :style="{ background: row.color }" />
          <span class="obs-t2">{{ row.year }}</span>
          <span class="obs-num obs-t1 ml-auto pl-3 font-semibold">
            {{ row.value === null ? row.missing : formatNumber(row.value) }}
          </span>
        </li>
      </ul>
      <p class="obs-t3 mt-1">{{ unite }}</p>
    </div>
  </div>
</template>

<style scoped>
.obs-fx {
  display: none;
  /* Le balayage vertical fait défiler la page. */
  touch-action: pan-y;
}

.obs-fx.is-compact {
  display: block;
}

@media (min-width: 640px) {
  .obs-fx.is-compact {
    display: none;
  }

  .obs-fx.is-large {
    display: block;
  }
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

/* Tracé compact : affiché à mi-échelle, d'où des caractères deux fois plus grands. */
.is-compact .obs-fx-tick {
  font-size: 21px;
}

.is-compact .obs-fx-end {
  font-size: 22px;
}

.obs-fx-line {
  fill: none;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.obs-fx-dot {
  stroke: var(--obs-surface);
  stroke-width: 1.5;
}

.obs-fx-end {
  /* Liseré de la couleur du fond : l'année reste lisible si elle croise une courbe. */
  paint-order: stroke;
  stroke: var(--obs-surface);
  stroke-width: 5px;
  stroke-linejoin: round;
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
  left: var(--tip-compact);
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

@media (min-width: 640px) {
  .obs-fx-tip {
    left: var(--tip-large);
  }
}
</style>
