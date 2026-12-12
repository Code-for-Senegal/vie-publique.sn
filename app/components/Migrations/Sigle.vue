<script setup lang="ts">
/** Sigle avec sa définition (infobulle + lecteurs d'écran). Glossaire complet en section Sources. */
const props = defineProps<{ s: string }>();
const { snapshot } = useMigrationsData();
const definition = snapshot.sigles.find((x) => x.sigle === props.s)?.definition;
</script>

<template>
  <abbr v-if="definition" :title="definition" class="obs-sigle">{{ s }}</abbr>
  <template v-else>{{ s }}</template>
</template>

<style scoped>
.obs-sigle {
  text-decoration: underline dotted;
  text-decoration-color: var(--obs-ink-3);
  text-underline-offset: 3px;
  cursor: help;
}
</style>
