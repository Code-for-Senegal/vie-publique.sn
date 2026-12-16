<script setup lang="ts">
/**
 * Petit drapeau rectangulaire (3:2), dessiné en SVG local à partir du code ISO
 * 3166-1 alpha-2. Décoratif : le nom de la nationalité est écrit à côté.
 * Un code sans dessin ne rend rien — jamais de drapeau approximatif.
 */
type Band = { color: string; size: number };
interface Design {
  /** Bandes verticales (`v`) ou horizontales (`h`), en parts de la longueur. */
  dir: 'v' | 'h';
  bands: Band[];
  /** Étoile à cinq branches au centre (couleur). */
  star?: string;
}

const eq = (...colors: string[]): Band[] => colors.map((color) => ({ color, size: 1 }));
const DESIGNS: Record<string, Design> = {
  SN: { dir: 'v', bands: eq('#00853f', '#fdef42', '#e31b23'), star: '#00853f' },
  GN: { dir: 'v', bands: eq('#ce1126', '#fcd116', '#009460') },
  ML: { dir: 'v', bands: eq('#14b53a', '#fcd116', '#ce1126') },
  CI: { dir: 'v', bands: eq('#f77f00', '#ffffff', '#009e60') },
  GM: {
    dir: 'h',
    bands: [
      { color: '#ce1126', size: 6 },
      { color: '#ffffff', size: 1 },
      { color: '#0c1c8c', size: 4 },
      { color: '#ffffff', size: 1 },
      { color: '#3a7728', size: 6 },
    ],
  },
};

const props = defineProps<{ code: string | null | undefined }>();
const W = 21;
const H = 14;
const rects = computed(() => {
  const design = props.code ? DESIGNS[props.code] : undefined;
  if (!design) return null;
  const total = design.bands.reduce((sum, band) => sum + band.size, 0);
  let offset = 0;
  return design.bands.map((band) => {
    const length = ((design.dir === 'v' ? W : H) * band.size) / total;
    const rect =
      design.dir === 'v'
        ? { x: offset, y: 0, width: length, height: H, fill: band.color }
        : { x: 0, y: offset, width: W, height: length, fill: band.color };
    offset += length;
    return rect;
  });
});
const star = computed(() => (props.code ? DESIGNS[props.code]?.star : undefined));
/** Étoile à cinq branches, centrée, rayon 2,3. */
const STAR = Array.from({ length: 10 }, (_, i) => {
  const radius = i % 2 ? 0.92 : 2.3;
  const angle = (Math.PI / 5) * i - Math.PI / 2;
  return `${(W / 2 + radius * Math.cos(angle)).toFixed(2)},${(H / 2 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(' ');
</script>

<template>
  <svg
    v-if="rects"
    class="obs-flag"
    :width="W"
    :height="H"
    :viewBox="`0 0 ${W} ${H}`"
    aria-hidden="true"
    focusable="false"
  >
    <rect v-for="(rect, i) in rects" :key="i" v-bind="rect" />
    <polygon v-if="star" :points="STAR" :fill="star" />
    <rect x="0.5" y="0.5" :width="W - 1" :height="H - 1" fill="none" stroke="rgba(16,37,50,0.25)" />
  </svg>
</template>

<style scoped>
.obs-flag {
  flex: none;
  border-radius: 1.5px;
}
</style>
