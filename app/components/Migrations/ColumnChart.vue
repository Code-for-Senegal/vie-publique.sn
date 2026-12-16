<script setup lang="ts">
import { formatNumber } from '#shared/format';

/**
 * Colonnes verticales à une série, partant de zéro, en HTML/CSS : rendu serveur,
 * aucune librairie. Chaque colonne porte sa valeur (lisible sans survol).
 */
interface ColumnItem {
  label: string;
  value: number;
  /** Précision donnée en infobulle et aux lecteurs d'écran (période exacte de collecte…). */
  hint?: string;
}

const props = defineProps<{
  items: ColumnItem[];
  /** Graphique principal d'une section : plus haut sur grand écran. */
  tall?: boolean;
  /** Couleur de la série : turquoise des données (défaut) ou bleu marine. */
  tone?: 'data' | 'navy';
}>();

const max = computed(() => Math.max(...props.items.map((i) => i.value), 1));

// 84 % : réserve la place de l'étiquette au-dessus de la plus haute colonne.
const heightOf = (value: number) => `${(value / max.value) * 84}%`;
</script>

<template>
  <div>
    <ul
      class="obs-baseline flex h-52 items-end gap-3 border-b sm:h-60"
      :class="{ 'lg:h-80': tall }"
    >
      <li
        v-for="item in items"
        :key="item.label"
        class="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
        :title="item.hint"
      >
        <span class="obs-num obs-t1 mb-1.5 text-sm font-semibold">
          {{ formatNumber(item.value) }}
        </span>
        <span
          class="obs-col block w-full"
          :class="[tall ? 'max-w-[120px]' : 'max-w-[72px]', { 'is-navy': tone === 'navy' }]"
          :style="{ height: heightOf(item.value) }"
        />
        <span v-if="item.hint" class="sr-only">{{ item.label }} — {{ item.hint }}</span>
      </li>
    </ul>
    <ul class="mt-2 flex gap-3" aria-hidden="true">
      <li v-for="item in items" :key="item.label" class="obs-t2 min-w-0 flex-1 text-center text-sm">
        {{ item.label }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.obs-baseline {
  border-color: var(--obs-ink-3);
}

.obs-col {
  background: var(--obs-data-1);
  border-radius: 3px 3px 0 0;
  min-height: 2px;
}

.obs-col.is-navy {
  background: var(--obs-navy);
}
</style>
