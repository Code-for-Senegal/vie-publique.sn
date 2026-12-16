<script setup lang="ts">
import { Toaster, toast } from 'vue-sonner';
import { useNotifications } from './composables/useNotifications';

// Push Notifications
const { initState, setupForegroundHandler, validateAndRefreshToken } = useNotifications();

// L'habillage du site (en-tête, pied de page, navigation mobile) vit dans les
// LAYOUTS (`app/layouts/`), plus ici : une section peut ainsi avoir le sien
// (ex. `/migrations` → layout `migrations`). Ne restent ici que les éléments
// réellement globaux : indicateur de chargement, alertes, toasts, logique PWA.
const route = useRoute();

// Jamais de fenêtre de consentement sur /chat/** : elle s'ouvrait par-dessus une
// conversation en cours (micro, lecture). Ni sur l'Observatoire des migrations,
// qui a son propre univers (et se lit en présentation).
const hideNotificationConsent = computed(
  () =>
    route.path === '/chat' ||
    route.path.startsWith('/chat/') ||
    route.path === '/migrations' ||
    route.path.startsWith('/migrations/'),
);

onMounted(() => {
  if (!import.meta.client || !('serviceWorker' in navigator)) return;

  // Initialize push notification state (synchronous, no SW needed)
  initState();

  // Setup foreground handler (waits for SW internally via async initMessaging)
  setupForegroundHandler();

  // Protection anti-boucle de reload : max 1 reload automatique toutes les 10s
  const RELOAD_GUARD_KEY = 'vpsn-last-reload';
  // Jamais de rechargement ni de notification pendant une présentation de l'Observatoire
  // des migrations (mode présentation, carte en plein écran, modes de compatibilité).
  const onStage = () =>
    ['obs-presenting', 'obs-fullscreen', 'obs-compat'].some((name) =>
      document.documentElement.classList.contains(name),
    );
  const canAutoReload = () => {
    if (onStage()) return false;
    const last = sessionStorage.getItem(RELOAD_GUARD_KEY);
    if (last && Date.now() - Number(last) < 10_000) return false;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    return true;
  };

  // Handle chunk loading errors (404 after deployment) — force reload avec garde
  window.addEventListener('error', (event) => {
    if (
      event.message?.includes('Loading chunk') ||
      event.message?.includes('Failed to fetch dynamically imported module') ||
      event.message?.includes('Importing a module script failed')
    ) {
      console.warn('[PWA] Chunk loading failed');
      if (canAutoReload()) {
        window.location.reload();
      }
    }
  });

  // Also catch unhandled promise rejections for dynamic imports
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason?.message || String(event.reason);
    if (
      reason?.includes('Failed to fetch dynamically imported module') ||
      reason?.includes('Importing a module script failed') ||
      reason?.includes('Loading chunk')
    ) {
      console.warn('[PWA] Dynamic import failed');
      event.preventDefault();
      if (canAutoReload()) {
        window.location.reload();
      }
    }
  });

  // Listen for service worker messages
  navigator.serviceWorker.addEventListener('message', (event) => {
    // Push subscription changed (P15)
    if (event.data?.type === 'PUSH_SUBSCRIPTION_CHANGED') {
      validateAndRefreshToken();
    }
    // SW mis à jour après déploiement — notifier l'utilisateur au lieu de forcer un reload
    // Le reload immédiat peut afficher un 500 si le serveur est encore en cours de déploiement
    if (event.data?.type === 'SW_UPDATED') {
      if (onStage()) return;
      toast('Mise à jour disponible', {
        description: 'Une nouvelle version est disponible.',
        action: {
          label: 'Rafraîchir',
          onClick: () => window.location.reload(),
        },
        duration: 30_000,
      });
    }
  });
});
</script>

<template>
  <div>
    <!-- loader quand on change de page -->
    <NuxtLoadingIndicator />

    <!-- App alert online and offline -->
    <ClientOnly>
      <AppLineAlert />
    </ClientOnly>

    <!-- PWA Install Prompt -->
    <!-- <ClientOnly>
      <AppInstallPrompt />
    </ClientOnly> -->

    <!-- Notification Consent Modal — jamais sur /chat/** (voir hideNotificationConsent). -->
    <ClientOnly>
      <NotificationConsentModal v-if="!hideNotificationConsent" :delay="5000" />
    </ClientOnly>

    <Toaster position="bottom-center" />

    <!-- En-tête, pied de page et navigation : fournis par le layout de la page. -->
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>

<style>
nav ul li a span {
  text-transform: capitalize;
  font-family: 'Quicksand', sans-serif;
  font-weight: 500;
}
</style>
