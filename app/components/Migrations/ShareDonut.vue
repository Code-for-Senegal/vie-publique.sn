<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { MIGRATIONS_SERIES_COLORS } from '~/config/migrations';
import type { MigrationsShareItem } from '~~/types/migrations';

/**
 * Répartition d'UNE période en anneau : le total de la période au centre, les
 * pourcentages de la source dans la légende (jamais sur l'anneau : une part de
 * 1 % n'y tiendrait pas). Aucun effectif par catégorie n'est calculé.
 */
const props = defineProps<{
  segments: MigrationsShareItem[];
  /** Total affiché au centre (absent : l'anneau reste vide en son centre). */
  total?: number | null;
  totalLabel?: string;
}>();

/** Espace entre deux parts, en centièmes de tour ; une petite part reste visible. */
const GAP = 0.7;
const arcs = computed(() => {
  let start = 0;
  return props.segments.map((segment, i) => {
    const length = Math.max(segment.value - GAP, 0.6);
    const arc = {
      label: segment.label,
      value: segment.value,
      color: MIGRATIONS_SERIES_COLORS[i % MIGRATIONS_SERIES_COLORS.length]!,
      dash: `${length} ${100 - length}`,
      offset: -start,
    };
    start += segment.value;
    return arc;
  });
});
const summary = computed(() => props.segments.map((s) => `${s.label} ${s.value} %`).join(', '));
</script>

<template>
  <div class="obs-donut">
    <svg viewBox="0 0 200 200" role="img" :aria-label="summary" class="obs-donut-ring">
      <circle cx="100" cy="100" r="82" class="obs-donut-track" />
      <circle
        v-for="arc in arcs"
        :key="arc.label"
        cx="100"
        cy="100"
        r="82"
        pathLength="100"
        fill="none"
        :stroke="arc.color"
        stroke-width="24"
        :stroke-dasharray="arc.dash"
        :stroke-dashoffset="arc.offset"
        transform="rotate(-90 100 100)"
      />
      <template v-if="total !== null && total !== undefined">
        <text x="100" y="101" text-anchor="middle" class="obs-donut-total">
          {{ formatNumber(total) }}
        </text>
        <text x="100" y="122" text-anchor="middle" class="obs-donut-label">{{ totalLabel }}</text>
      </template>
    </svg>
    <ul class="obs-parts">
      <li v-for="arc in arcs" :key="arc.label">
        <span class="obs-parts-swatch" :style="{ background: arc.color }" />
        <span class="obs-parts-name">{{ arc.label }}</span>
        <span class="obs-num obs-parts-value">{{ arc.value }} %</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.obs-donut {
  display: grid;
  align-items: center;
  justify-items: center;
  gap: 1.5rem;
}

.obs-donut-ring {
  width: min(100%, 15rem);
  height: auto;
}

.obs-donut-track {
  fill: none;
  stroke: var(--obs-surface-2);
  stroke-width: 24;
}

.obs-donut-total {
  fill: var(--obs-ink);
  font-size: 34px;
  font-weight: 600;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.obs-donut-label {
  fill: var(--obs-ink-2);
  font-size: 11.5px;
}

@media (min-width: 480px) {
  .obs-donut {
    grid-template-columns: minmax(0, 15rem) minmax(0, 1fr);
    justify-items: start;
    gap: 2.25rem;
  }
}
</style>
