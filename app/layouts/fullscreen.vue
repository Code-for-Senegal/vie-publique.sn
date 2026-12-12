<script setup lang="ts">
import { mainNavLinks } from '~/config/navigation';

// Plein écran (cartes, tableaux de bord, conversations du chat) : l'en-tête du
// site, puis le contenu sur toute la hauteur restante — ni pied de page ni
// navigation mobile, qui repousseraient le contenu hors de la fenêtre.
</script>

<template>
  <div>
    <!-- Même garde que dans default.vue : ce <div> neutralise le `sticky` de l'en-tête. -->
    <div>
      <AppHeader :links="mainNavLinks" />
    </div>

    <!-- 64px = hauteur de l'en-tête -->
    <div class="w-full" style="height: calc(100vh - 64px); height: calc(100dvh - 64px)">
      <div class="h-full w-full">
        <slot />
      </div>
    </div>
  </div>
</template>
