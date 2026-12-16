<script setup lang="ts">
/**
 * « Partager » : copie l'URL de la section (fragment) avec les filtres locaux
 * utiles (query). Pas de menu de partage système : dans les navigateurs intégrés
 * des applis mobiles, la copie du lien est ce qui marche partout.
 */
const props = defineProps<{
  hash: string;
  query?: Record<string, string>;
}>();

const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

const buildUrl = () => {
  const url = new URL(window.location.pathname, window.location.origin);
  for (const [key, value] of Object.entries(props.query ?? {})) {
    if (value) url.searchParams.set(key, value);
  }
  url.hash = props.hash;
  return url.toString();
};

/** Repli pour les contextes sans API presse-papiers (http, vieux webviews). */
const legacyCopy = (text: string) => {
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  return ok;
};

const analytics = useMigrationsAnalytics();

const share = async () => {
  const url = buildUrl();
  let ok = false;
  try {
    await navigator.clipboard.writeText(url);
    ok = true;
  } catch {
    ok = legacyCopy(url);
  }
  if (!ok) return;
  analytics.track('migrations_share', { target: props.hash || 'page', method: 'copie-du-lien' });
  copied.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => (copied.value = false), 2500);
};

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <button
    type="button"
    class="obs-accent inline-flex shrink-0 items-center gap-1.5 font-medium [@media(pointer:coarse)]:min-h-11"
    @click="share"
  >
    <UIcon
      :name="copied ? 'i-heroicons-check-20-solid' : 'i-heroicons-link-20-solid'"
      class="h-3.5 w-3.5"
    />
    <span aria-live="polite">{{ copied ? 'Lien copié' : 'Partager' }}</span>
  </button>
</template>
