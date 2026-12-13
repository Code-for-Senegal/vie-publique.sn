<script setup lang="ts">
import { formatNumber } from '#shared/format';
import type { MigrationsTollPeriod } from '~~/types/migrations';

/**
 * Bilan humain : une barre par période, partant de zéro, sur une échelle commune.
 * Première partie (mise en avant) = route atlantique ; seconde = autres routes
 * vers l'Espagne, obtenue PAR DIFFÉRENCE (total − route atlantique) ; le total
 * est écrit au bout de la barre. Une seule légende, pas de couleur d'alerte, pas
 * d'animation.
 */
const props = defineProps<{
  periods: MigrationsTollPeriod[];
  /** Valeur pleine échelle, commune à tous les blocs de la section. */
  max: number;
  /** Masque la légende quand un bloc voisin la porte déjà. */
  noLegend?: boolean;
}>();

const pct = (value: number) => `${(value / props.max) * 85}%`;
</script>

<template>
  <div>
    <ul v-if="!noLegend" class="obs-t2 mb-5 flex flex-wrap gap-x-6 gap-y-1 text-sm">
      <li class="flex items-center gap-1.5">
        <span class="obs-toll-atlantic block h-2.5 w-2.5 rounded-sm" /> Route atlantique
      </li>
      <li class="flex items-center gap-1.5">
        <span class="obs-toll-others block h-2.5 w-2.5 rounded-sm" /> Autres routes vers l’Espagne
      </li>
    </ul>

    <ul class="space-y-5">
      <li v-for="period in periods" :key="period.periode">
        <p class="obs-t1 mb-1.5 text-sm font-medium first-letter:uppercase">
          {{ period.shortLabel }}
        </p>
        <!-- Le total est écrit au bout de la barre (85 % de la largeur = pleine échelle). -->
        <div v-if="period.total" class="flex h-6 items-center gap-0.5">
          <span
            v-if="period.atlantic"
            class="obs-toll-atlantic block h-full min-w-[2px]"
            :style="{ width: pct(period.atlantic.value) }"
            aria-hidden="true"
          />
          <span
            v-if="period.others"
            class="obs-toll-others block h-full min-w-[2px] rounded-r-[3px]"
            :style="{ width: pct(period.others) }"
            aria-hidden="true"
          />
          <span class="obs-num obs-t1 ml-2 shrink-0 text-sm font-semibold">
            {{ formatNumber(period.total.value) }}
          </span>
        </div>
        <!-- Les deux parties, en chiffres : le total est déjà au bout de la barre. -->
        <p class="obs-t2 obs-num mt-1.5 text-sm">
          <template v-if="period.atlantic">
            Route atlantique :
            <strong class="obs-t1 font-semibold">{{ formatNumber(period.atlantic.value) }}</strong>
          </template>
          <template v-if="period.others !== null">
            · autres routes : {{ formatNumber(period.others) }}
          </template>
        </p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.obs-toll-atlantic {
  background: var(--obs-ink);
}

.obs-toll-others {
  background-color: var(--obs-data-1-soft);
  /* Hachures : la seconde partie se distingue aussi sans la couleur. */
  background-image: repeating-linear-gradient(
    135deg,
    transparent 0 4px,
    rgba(255, 255, 255, 0.55) 4px 6px
  );
}
</style>
