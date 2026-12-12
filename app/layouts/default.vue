<script setup lang="ts">
import { mainNavLinks } from '~/config/navigation';

// Layout standard du site : en-tête, contenu centré, promo appli, pied de page et
// navigation mobile fixe. Une section qui veut son propre habillage déclare un
// autre layout (`definePageMeta({ layout: '…' })`) — modèle : `migrations.vue`.
const route = useRoute();

// Le chat historique garde la mise en page du site, mais sans la nav mobile fixe,
// qui mangerait la zone de saisie.
const isChatPage = computed(() => route.path === '/chatbot');
</script>

<template>
  <div>
    <!-- ⚠️ Garder ce <div> autour de l'en-tête : `AppHeader` est `sticky top-0`, et
         c'est ce parent à sa hauteur qui l'empêche de rester collé en haut au
         défilement. Sans lui, l'en-tête (z-50) recouvrirait les barres collantes
         des pages (onglets, en-têtes mobiles en `sticky top-0`). -->
    <div>
      <AppHeader :links="mainNavLinks" />
    </div>

    <UContainer class="px-0 pb-20 sm:px-10 md:px-14 lg:px-28 lg:pb-0 xl:px-40">
      <UContainer class="min-h-96">
        <slot />
      </UContainer>

      <!-- Promo app mobile : visible uniquement côté web (masquée dans l'app/PWA) -->
      <AppMobileAppBanner />

      <AppFooter />

      <!-- Navigation mobile fixe en bas -->
      <AppBottomNav v-show="!isChatPage" />
    </UContainer>
  </div>
</template>
