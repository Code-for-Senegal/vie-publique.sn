<script setup lang="ts">
/**
 * Sigle (ou terme du glossaire) avec sa définition : au survol, au clic (ou au toucher) et au clavier.
 * La définition est aussi lue par les lecteurs d'écran. Glossaire complet :
 * /migrations/ressources#glossaire.
 */
/** `s` = entrée du glossaire ; le contenu du composant, s'il y en a un, remplace le texte affiché (« détections »). */
const props = defineProps<{ s: string }>();
const { snapshot } = useMigrationsData();
const definition = snapshot.sigles.find((x) => x.sigle === props.s)?.definition;

const id = useId();
const open = ref(false);
const tip = ref<HTMLElement | null>(null);
const shift = ref(0);
/** Garde la bulle dans la fenêtre, quel que soit l'endroit où tombe le sigle. */
const place = () => {
  shift.value = 0;
  nextTick(() => {
    const box = tip.value?.getBoundingClientRect();
    if (!box) return;
    const margin = 12;
    if (box.right > window.innerWidth - margin)
      shift.value = window.innerWidth - margin - box.right;
    else if (box.left < margin) shift.value = margin - box.left;
  });
};
const toggle = () => {
  open.value = !open.value;
  if (open.value) place();
};
</script>

<template>
  <span v-if="definition" class="obs-sigle-wrap" @mouseenter="place">
    <button
      type="button"
      class="obs-sigle"
      :aria-describedby="id"
      :aria-expanded="open"
      @click="toggle"
      @blur="open = false"
      @keydown.esc="open = false"
    >
      <slot>{{ s }}</slot></button
    ><span
      :id="id"
      ref="tip"
      role="tooltip"
      class="obs-sigle-tip"
      :class="{ 'is-open': open }"
      :style="{ transform: `translateX(${shift}px)` }"
      >{{ definition }}</span
    >
  </span>
  <template v-else
    ><slot>{{ s }}</slot></template
  >
</template>

<style scoped>
.obs-sigle-wrap {
  position: relative;
  display: inline-block;
}

.obs-sigle {
  font: inherit;
  color: inherit;
  text-decoration: underline dotted;
  text-decoration-color: var(--obs-ink-3);
  text-underline-offset: 3px;
  cursor: help;
}

.obs-sigle-tip {
  position: absolute;
  z-index: 20;
  top: calc(100% + 6px);
  left: 0;
  width: max-content;
  max-width: min(18rem, calc(100vw - 2rem));
  padding: 0.5rem 0.7rem;
  border: 1px solid rgb(255 255 255 / 0.22);
  border-radius: 4px;
  background: var(--obs-navy, #0b2233);
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 400;
  line-height: 1.45;
  letter-spacing: 0;
  text-align: left;
  text-transform: none;
  /* Retirée du flux tant qu'elle est fermée : elle n'élargit jamais la page. */
  display: none;
  pointer-events: none;
}

.obs-sigle-wrap:hover .obs-sigle-tip,
.obs-sigle-tip.is-open {
  display: block;
}
</style>
