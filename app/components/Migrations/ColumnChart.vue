<script setup lang="ts">
import { formatNumber } from '#shared/format';

/**
 * Histogramme vertical à une seule série, en HTML/CSS : rendu côté serveur,
 * aucune librairie. Chaque colonne porte sa valeur ; le détail s'affiche au
 * survol et au focus clavier.
 */
interface ColumnItem {
  label: string;
  value: number;
  /** Ligne supplémentaire de l'infobulle (ex. « 660 embarcations »). */
  detail?: string;
}

const props = defineProps<{
  items: ColumnItem[];
  /** Unité affichée dans l'infobulle (ex. « personnes »). */
  unit: string;
}>();

const max = computed(() => Math.max(...props.items.map((i) => i.value), 1));

// 82 % : laisse la place de l'étiquette de valeur au-dessus de la plus haute colonne.
const heightOf = (value: number) => `${Math.max((value / max.value) * 82, 0.5)}%`;
</script>

<template>
  <div>
    <ul class="flex h-56 items-end gap-1 border-b border-gray-300 dark:border-gray-700 sm:gap-3">
      <li
        v-for="item in items"
        :key="item.label"
        tabindex="0"
        class="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end outline-none"
      >
        <span class="mb-1 text-xs tabular-nums text-gray-700 dark:text-gray-300">
          {{ formatNumber(item.value) }}
        </span>
        <span
          class="bg-primary-500 group-focus-visible:ring-primary-500 dark:bg-primary-400 block w-full max-w-6 rounded-t transition-opacity group-hover:opacity-75 group-focus-visible:ring-2 group-focus-visible:ring-offset-2 dark:group-focus-visible:ring-offset-gray-900"
          :style="{ height: heightOf(item.value) }"
        />

        <!-- Infobulle : complète l'étiquette, ne la remplace pas -->
        <span
          role="tooltip"
          class="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-600 shadow-sm group-hover:block group-focus-visible:block dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
        >
          <strong class="block text-sm font-semibold text-gray-900 dark:text-white">
            {{ formatNumber(item.value) }} {{ unit }}
          </strong>
          {{ item.label }}<template v-if="item.detail"> · {{ item.detail }}</template>
        </span>
      </li>
    </ul>

    <ul class="mt-2 flex gap-1 sm:gap-3" aria-hidden="true">
      <li
        v-for="item in items"
        :key="item.label"
        class="min-w-0 flex-1 text-center text-xs text-gray-600 dark:text-gray-400"
      >
        {{ item.label }}
      </li>
    </ul>
  </div>
</template>
