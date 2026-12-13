<script setup lang="ts">
/**
 * Pictogrammes des indicateurs récurrents : contour fin, dessinés ici (SVG en
 * ligne, donc présents dans les exports PNG). Toujours décoratifs : le libellé
 * textuel reste à côté et porte le sens.
 *
 * `people` = des personnes (jamais pour des détections, qui ne sont pas des
 * personnes uniques, ni pour des décès ou des disparitions) ; `boat` = une
 * pirogue ; `up` / `down` = sens d'une évolution.
 */
withDefaults(defineProps<{ name: 'people' | 'boat' | 'up' | 'down'; size?: number }>(), {
  size: 20,
});
</script>

<template>
  <svg
    class="obs-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="name === 'people'">
      <circle cx="12" cy="8" r="3" />
      <path d="M6.2 19.5c0-3.2 2.6-5.3 5.8-5.3s5.8 2.1 5.8 5.3" />
      <circle cx="4.9" cy="10.2" r="2" />
      <path d="M1.5 18.2c0-2.1 1.2-3.6 3.1-4.1" />
      <circle cx="19.1" cy="10.2" r="2" />
      <path d="M22.5 18.2c0-2.1-1.2-3.6-3.1-4.1" />
    </template>
    <template v-else-if="name === 'boat'">
      <!-- Pirogue : coque longue et basse, étrave et poupe relevées -->
      <path d="M1.5 9.2 5 12.2h14l3.5-3" />
      <path d="M5 12.2c2.3 3.4 11.7 3.4 14 0" />
      <path d="M9 12.2v2.4M15 12.2v2.4" />
      <path d="M3 19.6c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" />
    </template>
    <template v-else-if="name === 'up'">
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </template>
    <template v-else>
      <path d="m3 7 6 6 4-4 8 8" />
      <path d="M15 17h6v-6" />
    </template>
  </svg>
</template>

<style scoped>
.obs-icon {
  flex: none;
}
</style>
