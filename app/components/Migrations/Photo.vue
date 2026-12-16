<script setup lang="ts">
import type { MigrationsPhoto } from '~~/types/migrations';

/**
 * Photographie éditoriale : image adaptative, chargée à la demande, toujours
 * accompagnée de son crédit — et de sa légende et de sa source quand elles existent.
 *
 * Sans photo validée, le composant ne rend RIEN. En démonstration (serveur de
 * développement), `placeholder` dessine l'emplacement et dit ce qu'il attend :
 * ce repère n'existe pas dans le build de production.
 */
const props = withDefaults(
  defineProps<{
    photo: MigrationsPhoto | { src: string; credit: string; alt?: string } | null;
    /** Proportions du cadre : l'image est recadrée pour le remplir. */
    ratio?: '21/9' | '16/9' | '3/2' | '4/3' | '1/1' | '4/5';
    /** Largeurs d'affichage, pour que le navigateur choisisse la bonne taille. */
    sizes?: string;
    /** Texte du repère de mise en page (démonstration seulement). */
    placeholder?: string;
    /** Image visible dès l'ouverture : chargée sans attendre. */
    eager?: boolean;
    /** Masque légende et crédit (ils sont alors donnés à côté). */
    bare?: boolean;
  }>(),
  { ratio: '3/2', sizes: '(min-width: 1024px) 60vw, 100vw', placeholder: '', eager: false },
);

const WIDTHS = [480, 800, 1200, 1800];
/** Fichier du CMS (identifiant nu) : redimensionné par le proxy d'images du site. */
const isCms = computed(() => !!props.photo && !/^(\/|https?:|data:)/.test(props.photo.src));
const src = computed(() =>
  props.photo ? (isCms.value ? useCmsImage(props.photo.src, 75) : props.photo.src) : '',
);
/**
 * Photos locales de la section : des variantes accompagnent chaque fichier (`<nom>-800.jpg`,
 * `<nom>-900.jpg`, `<nom>-1600.jpg`, produites par `npm run migrations:vignettes`), pour ne pas servir
 * l'original à un écran qui n'en a pas besoin.
 */
const LOCAL = /^\/migrations-media\/photos\/(.+)\.jpg$/;
const srcset = computed(() => {
  if (!props.photo) return undefined;
  if (isCms.value)
    return WIDTHS.map((w) => `${useCmsImage(props.photo!.src, 75)}&width=${w} ${w}w`).join(', ');
  const width = 'width' in props.photo ? props.photo.width : null;
  return LOCAL.test(props.photo.src) && width
    ? [
        `${props.photo.src.replace(/\.jpg$/, '-800.jpg')} 800w`,
        `${props.photo.src.replace(/\.jpg$/, '-900.jpg')} 900w`,
        ...(width > 1600 ? [`${props.photo.src.replace(/\.jpg$/, '-1600.jpg')} 1600w`] : []),
        `${props.photo.src} ${width}w`,
      ].join(', ')
    : undefined;
});
const full = computed(() => (props.photo && 'legende' in props.photo ? props.photo : null));
const showPlaceholder = import.meta.dev && !!props.placeholder;
</script>

<template>
  <figure v-if="photo" class="obs-photo">
    <div class="obs-photo-frame" :style="{ aspectRatio: ratio }">
      <img
        :src="src"
        :srcset="srcset"
        :sizes="srcset ? sizes : undefined"
        :alt="photo.alt ?? ''"
        :loading="eager ? 'eager' : 'lazy'"
        :fetchpriority="eager ? 'high' : undefined"
        decoding="async"
        :width="full?.width ?? undefined"
        :height="full?.height ?? undefined"
      />
    </div>
    <figcaption v-if="!bare" class="obs-t3 mt-2 text-xs leading-relaxed">
      <span v-if="full?.legende" class="obs-t2 mr-1">{{ full.legende }}</span>
      <span>Photo : {{ photo.credit }}</span>
      <template v-if="full?.source">
        ·
        <a
          v-if="full.sourceUrl"
          :href="full.sourceUrl"
          target="_blank"
          rel="noopener"
          class="obs-link"
        >
          {{ full.source }}<span class="sr-only"> (nouvel onglet)</span>
        </a>
        <template v-else>{{ full.source }}</template>
      </template>
    </figcaption>
  </figure>
  <div
    v-else-if="showPlaceholder"
    class="obs-photo-slot"
    :style="{ aspectRatio: ratio }"
    role="note"
  >
    <p>
      <strong>Emplacement photo</strong> (visible en démonstration seulement)<br />
      {{ placeholder }}
    </p>
  </div>
</template>

<style scoped>
.obs-photo-frame {
  overflow: hidden;
  background: var(--obs-surface-2);
}

.obs-photo-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.obs-photo-slot {
  display: flex;
  max-height: 22rem;
  width: 100%;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  border: 1px dashed var(--obs-ink-3);
  color: var(--obs-ink-2);
  font-size: 0.8125rem;
  line-height: 1.5;
  text-align: center;
}
</style>
