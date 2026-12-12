<script setup lang="ts">
/** Chiffre clé : un libellé, une valeur, une précision facultative. */
defineProps<{
  label: string;
  value: string;
  hint?: string;
}>();
</script>

<template>
  <div class="border-primary-600 dark:border-primary-400 border-l-2 pl-4">
    <p class="text-sm text-gray-600 dark:text-gray-400">{{ label }}</p>
    <p class="obs-serif mt-1 text-3xl tabular-nums text-gray-900 dark:text-white">{{ value }}</p>
    <p v-if="hint" class="mt-1 text-xs text-gray-500 dark:text-gray-400">{{ hint }}</p>
  </div>
</template>
