<script setup lang="ts">
/**
 * Symbole de l'Observatoire : un disque (l'horizon), deux lignes de houle et une
 * courbe qui s'élève vers un point — le mouvement, au-dessus de l'Atlantique.
 * Dessin original, en traits : il prend la couleur du texte (`currentColor`) et
 * l'accent du thème, et reste lisible à 20 px.
 */
withDefaults(defineProps<{ size?: number }>(), { size: 26 });
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    class="obs-logo shrink-0"
  >
    <circle cx="16" cy="16" r="14.25" stroke="currentColor" stroke-width="1.5" opacity="0.55" />
    <!-- Trajectoire : schématique, comme sur la carte -->
    <path
      d="M7.5 19.5C10 11.5 16.5 8 23 9.2"
      stroke="var(--obs-accent)"
      stroke-width="1.7"
      stroke-linecap="round"
    />
    <circle cx="23.6" cy="9.4" r="2" fill="var(--obs-sand, var(--obs-accent))" />
    <!-- Houle -->
    <path
      d="M5.2 21.2c2.2-1.7 4.4-1.7 6.6 0s4.4 1.7 6.6 0 4.4-1.7 6.6 0c.6.5 1.2.8 1.8 1"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
    />
    <path
      d="M8.4 25.4c1.9-1.4 3.8-1.4 5.7 0s3.8 1.4 5.7 0c1.3-1 2.6-1.3 3.9-.9"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      opacity="0.6"
    />
  </svg>
</template>
