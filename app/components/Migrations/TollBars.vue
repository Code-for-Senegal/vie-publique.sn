<script setup lang="ts">
import { formatNumber } from '#shared/format';
import type { MigrationsTollPeriod } from '~~/types/migrations';

/**
 * Bilan humain : pour chaque période, UNE barre pour l'ensemble des routes vers
 * l'Espagne, dont la portion foncée est la route atlantique (incluse dans ce
 * total). Même échelle pour toutes les barres. Pas de couleur d'alerte, pas
 * d'animation : le sujet n'en a pas besoin.
 */
const props = defineProps<{
  periods: MigrationsTollPeriod[];
  /** Valeur pleine échelle, commune à tous les blocs de la section. */
  max: number;
}>();

const pct = (value: number) => `${(value / props.max) * 100}%`;
</script>

<template>
  <ul class="space-y-6">
    <li v-for="period in periods" :key="period.periode">
      <p class="obs-t1 mb-1.5 text-sm font-medium first-letter:uppercase">{{ period.label }}</p>
      <div v-if="period.total" class="h-5" aria-hidden="true">
        <div class="obs-toll-total h-full" :style="{ width: pct(period.total.value) }">
          <span
            v-if="period.atlantic"
            class="obs-toll-atlantic block h-full"
            :style="{ width: `${(period.atlantic.value / period.total.value) * 100}%` }"
          />
        </div>
      </div>
      <ul class="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <li v-if="period.atlantic" class="obs-t2 flex items-center gap-1.5">
          <span class="obs-toll-atlantic block h-2.5 w-2.5 rounded-sm" />
          Route atlantique
          <span class="obs-num obs-t1 font-semibold">{{
            formatNumber(period.atlantic.value)
          }}</span>
        </li>
        <li v-if="period.total" class="obs-t2 flex items-center gap-1.5">
          <span class="obs-toll-total block h-2.5 w-2.5 rounded-sm" />
          Toutes routes vers l’Espagne
          <span class="obs-num obs-t1 font-semibold">{{ formatNumber(period.total.value) }}</span>
        </li>
      </ul>
    </li>
  </ul>
</template>

<style scoped>
.obs-toll-total {
  background: var(--obs-toll-soft);
  border-radius: 0 3px 3px 0;
  min-width: 2px;
}

.obs-toll-atlantic {
  background: var(--obs-toll);
  border-radius: 0 3px 3px 0;
}
</style>
