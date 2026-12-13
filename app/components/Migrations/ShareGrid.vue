<script setup lang="ts">
import { MIGRATIONS_SERIES_COLORS } from '~/config/migrations';
import type { MigrationsShareItem } from '~~/types/migrations';

/**
 * Répartition d'UNE période en grille de 100 silhouettes : chacune vaut un point
 * de pourcentage, pas une personne — la mention le dit sous la grille. Même
 * silhouette pour toutes les catégories : seule la couleur les distingue, et la
 * légende donne les pourcentages exacts de la source. Si les pourcentages
 * arrondis ne totalisent pas 100, les cases restantes restent grises (« non
 * réparti ») : rien n'est redistribué.
 */
const props = defineProps<{ segments: MigrationsShareItem[] }>();

const CELLS = 100;
const cells = computed(() => {
  const out: (string | null)[] = [];
  props.segments.forEach((segment, i) => {
    const color = MIGRATIONS_SERIES_COLORS[i % MIGRATIONS_SERIES_COLORS.length]!;
    for (let n = 0; n < Math.round(segment.value) && out.length < CELLS; n++) out.push(color);
  });
  while (out.length < CELLS) out.push(null);
  return out;
});
const legend = computed(() =>
  props.segments.map((segment, i) => ({
    label: segment.label,
    value: segment.value,
    color: MIGRATIONS_SERIES_COLORS[i % MIGRATIONS_SERIES_COLORS.length]!,
  })),
);
const summary = computed(() => props.segments.map((s) => `${s.label} ${s.value} %`).join(', '));
</script>

<template>
  <div class="obs-pictogrid">
    <div>
      <svg viewBox="0 0 200 250" role="img" :aria-label="summary" class="obs-pictogrid-svg">
        <defs>
          <symbol id="obs-silhouette" viewBox="0 0 10 14">
            <circle cx="5" cy="3" r="2.3" />
            <path d="M1 13.5v-3.3a4 4 0 0 1 8 0v3.3z" />
          </symbol>
        </defs>
        <use
          v-for="(color, i) in cells"
          :key="i"
          href="#obs-silhouette"
          :x="(i % 10) * 20 + 4"
          :y="Math.floor(i / 10) * 25 + 3"
          width="12"
          height="17"
          :fill="color ?? 'var(--obs-data-unknown)'"
        />
      </svg>
      <p class="obs-t3 mt-2 text-xs leading-snug">
        Une silhouette = 1 % des personnes observées, pas une personne.
      </p>
    </div>
    <ul class="obs-parts">
      <li v-for="item in legend" :key="item.label">
        <span class="obs-parts-swatch" :style="{ background: item.color }" />
        <span class="obs-parts-name">{{ item.label }}</span>
        <span class="obs-num obs-parts-value">{{ item.value }} %</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.obs-pictogrid {
  display: grid;
  align-items: center;
  gap: 1.5rem;
}

.obs-pictogrid-svg {
  width: min(100%, 15rem);
  height: auto;
}

@media (min-width: 480px) {
  .obs-pictogrid {
    grid-template-columns: minmax(0, 15rem) minmax(0, 1fr);
    gap: 2.25rem;
  }
}
</style>
