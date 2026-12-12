<script setup lang="ts">
import type { MigrationsSexAgePeriod } from '~~/types/migrations';

/**
 * Barres empilées à 100 % (une par période), en HTML/CSS. Les valeurs sont
 * écrites SOUS chaque barre, avec leur pastille (étiquettes externes) : un
 * segment de 1 % garde une largeur minimale visible et reste lisible sans devoir
 * tenir une étiquette dans 3 pixels. Une seule légende de couleurs, en tête.
 */
defineProps<{
  periods: MigrationsSexAgePeriod[];
  /** Période mise en avant (les autres restent lisibles, en retrait). */
  current?: string;
}>();

// Couleur par rang, fixe : l'ordre des catégories est celui de la source.
const COLORS = ['var(--obs-data-1)', 'var(--obs-data-2)', 'var(--obs-data-3)'];
</script>

<template>
  <ul class="space-y-6">
    <li
      v-for="period in periods"
      :key="period.periode"
      :class="{ 'obs-dim': current && period.periode !== current }"
    >
      <p class="obs-t1 mb-1.5 text-sm font-medium">
        {{ period.periode }}
        <span v-if="current && period.periode === current" class="obs-t3 font-normal">
          — période choisie
        </span>
      </p>
      <div class="flex h-5 w-full gap-0.5" aria-hidden="true">
        <span
          v-for="(segment, i) in period.segments"
          :key="segment.label"
          class="block h-full min-w-[4px] first:rounded-l-[3px] last:rounded-r-[3px]"
          :style="{ width: `${segment.value}%`, background: COLORS[i] }"
        />
      </div>
      <ul class="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        <li
          v-for="(segment, i) in period.segments"
          :key="segment.label"
          class="obs-t2 flex items-center gap-1.5 text-sm"
        >
          <span class="block h-2.5 w-2.5 rounded-sm" :style="{ background: COLORS[i] }" />
          {{ segment.label }}
          <span class="obs-num obs-t1 font-semibold">{{ segment.value }} %</span>
        </li>
      </ul>
    </li>
  </ul>
</template>

<style scoped>
.obs-dim > div {
  opacity: 0.45;
}
</style>
