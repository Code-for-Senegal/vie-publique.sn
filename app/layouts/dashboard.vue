<script setup lang="ts">
import { mainNavLinks } from '~/config/navigation';

// Pages `/dashboard/…` qui défilent normalement mais sans pied de page ni
// navigation mobile : en-tête du site + contenu centré. Reproduit à l'identique
// le rendu qu'elles avaient quand `app.vue` décidait du plein écran d'après le
// chemin (`/dashboard/`) alors qu'elles gardaient le conteneur du layout par défaut.
</script>

<template>
  <div>
    <!-- Même garde que dans default.vue : ce <div> neutralise le `sticky` de l'en-tête. -->
    <div>
      <AppHeader :links="mainNavLinks" />
    </div>

    <div class="w-full" style="height: calc(100vh - 64px); height: calc(100dvh - 64px)">
      <UContainer class="min-h-96">
        <slot />
      </UContainer>
    </div>
  </div>
</template>
