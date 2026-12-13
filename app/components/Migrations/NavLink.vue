<script setup lang="ts">
/**
 * Lien de navigation de l'Observatoire, valable depuis toutes ses pages.
 *
 * - Cible sur la page en cours : ancre native (`#section`), défilement du
 *   navigateur, rien n'est rechargé.
 * - Cible sur une autre page : vrai lien interne (`/migrations/ressources#sources`),
 *   lisible par un moteur de recherche, navigation sans rechargement. Le code de
 *   la page visée n'est préchargé qu'à l'INTERACTION (survol, focus, toucher), pas
 *   dès que le lien est visible : ouvrir le tableau de bord ne télécharge pas la
 *   bibliothèque documentaire ni l'annuaire.
 */
const props = defineProps<{
  /** Page visée (`/migrations`, `/migrations/ressources`…). */
  path: string;
  /** Section ou élément visé, sans le « # ». */
  hash?: string;
}>();

const route = useRoute();
const demo = useMigrationsDemo();
const here = computed(() => route.path.replace(/\/$/, '') === props.path);
</script>

<template>
  <a v-if="here && hash" :href="`#${hash}`"><slot /></a>
  <NuxtLink
    v-else
    prefetch-on="interaction"
    :to="{ path, hash: hash ? `#${hash}` : undefined, query: demo ? { demo: '1' } : undefined }"
  >
    <slot />
  </NuxtLink>
</template>
