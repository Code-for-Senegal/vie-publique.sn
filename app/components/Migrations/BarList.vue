<script setup lang="ts">
import { formatNumber } from '#shared/format';
import type { MigrationsBreakdownItem } from '~~/types/migrations';

/**
 * Barres horizontales à une seule série, en HTML/CSS (rendu serveur). La valeur
 * est écrite au bout de chaque barre. Les modalités « non renseigné » sont en
 * gris : elles ne sont pas une catégorie comme les autres.
 */
interface Props {
  items: (MigrationsBreakdownItem & { note?: string })[];
  /** Suffixe de la valeur (ex. « % »). */
  suffix?: string;
}

const props = withDefaults(defineProps<Props>(), { suffix: '' });

const max = computed(() => Math.max(...props.items.map((i) => i.value), 1));

// La barre la plus longue s'arrête avant le bord pour laisser la place à sa valeur.
const widthOf = (value: number) => `calc((100% - 5.5rem) * ${value / max.value})`;
</script>

<template>
  <ul class="space-y-3">
    <li v-for="item in items" :key="item.label" class="group">
      <p class="mb-1 text-sm text-gray-700 dark:text-gray-300">
        {{ item.label }}
        <span v-if="item.note" class="text-xs text-gray-500 dark:text-gray-400">
          — {{ item.note }}
        </span>
      </p>
      <div class="flex items-center gap-2">
        <span
          class="block h-3 min-w-0.5 rounded-r transition-opacity group-hover:opacity-75"
          :class="
            item.unknown ? 'bg-gray-400 dark:bg-gray-600' : 'bg-primary-500 dark:bg-primary-400'
          "
          :style="{ width: widthOf(item.value) }"
        />
        <span class="text-sm font-medium tabular-nums text-gray-900 dark:text-white">
          {{ formatNumber(item.value) }}{{ suffix ? ` ${suffix}` : '' }}
        </span>
      </div>
    </li>
  </ul>
</template>
