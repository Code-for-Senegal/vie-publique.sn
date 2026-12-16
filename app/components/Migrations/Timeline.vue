<script setup lang="ts">
import { formatNumber } from '#shared/format';
import type { MigrationsEvent, MigrationsEventFigure } from '~~/types/migrations';

/**
 * Chronologie illustrée : un fil vertical, une année par groupe, et pour chaque
 * événement un APERÇU cliquable — date, localité, photographie au format paysage
 * quand elle existe, titre. Le détail (bilan, révisions, sources) est sur la fiche
 * de l'événement (`/migrations/evenements/<slug>`), pas ici.
 *
 * Sans photographie, l'aperçu est typographique : aucun cadre vide.
 */
const props = withDefaults(
  defineProps<{
    events: MigrationsEvent[];
    /** Filtres par année et par localité (page de la chronologie complète). */
    filters?: boolean;
    /** Niveau du titre d'année, selon la page qui accueille le fil. */
    yearTag?: 'h3' | 'h2';
  }>(),
  { filters: false, yearTag: 'h3' },
);

const place = defineModel<string>('place', { default: '' });
const year = defineModel<string>('year', { default: '' });
const eventLink = useMigrationsEventLink();

const places = computed(() => [...new Set(props.events.map((e) => e.lieu.nom))].sort());
const years = computed(() => [...new Set(props.events.map((e) => e.dateFait.slice(0, 4)))]);
const shown = computed(() =>
  props.events.filter(
    (e) =>
      (!place.value || e.lieu.nom === place.value) &&
      (!year.value || e.dateFait.startsWith(year.value)),
  ),
);
const byYear = computed(() => {
  const groups = new Map<string, MigrationsEvent[]>();
  for (const event of shown.value) {
    const key = event.dateFait.slice(0, 4);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(event);
  }
  return [...groups.entries()];
});

const dayMonth = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

const SHORT: Partial<Record<MigrationsEventFigure['cle'], [string, string]>> = {
  'a-bord': ['personne à bord', 'personnes à bord'],
  secourus: ['personne secourue', 'personnes secourues'],
  deces: ['décès rapporté', 'décès rapportés'],
  disparus: ['personne sans nouvelles', 'personnes sans nouvelles'],
};
/**
 * Bilan en une ligne, seulement s'il n'est pas déjà dans le titre : au plus deux
 * chiffres publiés, jamais un chiffre « inconnu », jamais une soustraction.
 */
const brief = (event: MigrationsEvent) =>
  event.chiffres
    .filter(
      (f) =>
        f.valeur !== null &&
        SHORT[f.cle] &&
        !event.titre.includes(String(f.valeur)) &&
        !event.titre.includes(formatNumber(f.valeur)),
    )
    .sort((a, b) => (a.cle === 'deces' ? -1 : b.cle === 'deces' ? 1 : 0))
    .slice(0, 2)
    .map((f) => `${formatNumber(f.valeur!)} ${SHORT[f.cle]![f.valeur! > 1 ? 1 : 0]}`)
    .join(' · ');

/**
 * Vignette allégée d'une photo d'événement (`<nom>-480.jpg`, produite par
 * `npm run migrations:vignettes`) ; la fiche, elle, affiche le fichier d'origine.
 */
const thumb = (src: string) =>
  /^\/migrations-media\/evenements\/[^/]+\.jpg$/.test(src)
    ? src.replace(/\.jpg$/, '-480.jpg')
    : src;
</script>

<template>
  <div>
    <div v-if="filters && (years.length > 1 || places.length > 1)" class="obs-filters mb-8">
      <label v-if="years.length > 1" class="block">
        <span class="obs-t3 mb-1 block text-[13px]">Année</span>
        <select v-model="year" class="obs-input">
          <option value="">Toutes</option>
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </select>
      </label>
      <label v-if="places.length > 1" class="block">
        <span class="obs-t3 mb-1 block text-[13px]">Localité</span>
        <select v-model="place" class="obs-input">
          <option value="">Toutes</option>
          <option v-for="p in places" :key="p" :value="p">{{ p }}</option>
        </select>
      </label>
    </div>

    <p v-if="filters && !shown.length" class="obs-empty" role="status">
      Aucun événement pour ces critères.
      <button
        type="button"
        class="obs-link"
        @click="
          place = '';
          year = '';
        "
      >
        Tout afficher
      </button>
    </p>

    <div v-for="[group, items] in byYear" :key="group" class="obs-tl-year">
      <component :is="yearTag" class="obs-tl-yearlabel obs-num">{{ group }}</component>
      <ol class="obs-tl">
        <li v-for="event in items" :key="event.id" class="obs-tl-item">
          <p class="obs-tl-date">
            <time :datetime="event.dateFait" class="obs-t1 obs-num font-semibold">
              {{ dayMonth(event.dateFait) }}
            </time>
            <span class="obs-t3">
              <span class="obs-tl-sep" aria-hidden="true"> · </span>
              <span class="obs-tl-place">{{ event.lieu.nom }}</span>
            </span>
          </p>
          <NuxtLink :to="eventLink(event.slug)" class="obs-tl-card group">
            <span v-if="event.photo" class="block min-w-0">
              <span class="obs-tl-thumb">
                <img
                  :src="thumb(event.photo.src)"
                  :alt="event.photo.illustration ? '' : event.photo.alt"
                  loading="lazy"
                  decoding="async"
                  width="480"
                  height="320"
                />
              </span>
              <!-- La mention « Photo d’illustration » est portée par la fiche, avec la légende -->
            </span>
            <span class="min-w-0">
              <span
                v-if="event.type || event.brouillon"
                class="obs-t3 block text-xs font-semibold uppercase tracking-wider"
              >
                {{ event.type }}
                <span v-if="event.brouillon" class="obs-tl-draft">Brouillon</span>
              </span>
              <span class="obs-tl-title obs-serif obs-t1 group-hover:underline">
                {{ event.titre }}
              </span>
              <span v-if="brief(event)" class="obs-t2 obs-num mt-1.5 block text-sm">
                {{ brief(event) }}
              </span>
            </span>
          </NuxtLink>
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.obs-tl-year + .obs-tl-year {
  margin-top: 2.5rem;
}

.obs-tl-yearlabel {
  color: var(--obs-ink);
  font-size: 1.5rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}

/* Le fil : un trait fin à gauche, un repère par événement. */
.obs-tl {
  margin-top: 1rem;
  border-left: 1px solid var(--obs-rule);
}

.obs-tl-item {
  position: relative;
  padding: 0 0 1.75rem 1.25rem;
}

.obs-tl-item:last-child {
  padding-bottom: 0.25rem;
}

.obs-tl-item::before {
  position: absolute;
  top: 0.4rem;
  left: -4.5px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--obs-accent);
  content: '';
}

.obs-tl-date {
  font-size: 0.875rem;
  line-height: 1.4;
}

.obs-tl-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.875rem;
  align-items: start;
  margin-top: 0.5rem;
}

.obs-tl-card:has(.obs-tl-thumb) {
  grid-template-columns: 6.5rem minmax(0, 1fr);
}

.obs-tl-thumb {
  display: block;
  overflow: hidden;
  aspect-ratio: 3 / 2;
  border-radius: 4px;
  background: var(--obs-surface-2);
}

.obs-tl-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.obs-tl-title {
  display: block;
  margin-top: 0.2rem;
  font-size: 1.1875rem;
  line-height: 1.3;
}

.obs-tl-draft {
  margin-left: 0.4rem;
  padding: 0.1rem 0.4rem;
  border-radius: 3px;
  background: var(--obs-sand);
  color: #102532;
  letter-spacing: 0.02em;
}

/* Ordinateur : date dans une colonne à gauche, image puis titre à droite. */
@media (min-width: 768px) {
  .obs-tl-item {
    display: grid;
    grid-template-columns: 9.5rem minmax(0, 1fr);
    gap: 1.5rem;
    padding-left: 1.75rem;
    padding-bottom: 2rem;
  }

  .obs-tl-sep {
    display: none;
  }

  .obs-tl-place {
    display: block;
  }

  .obs-tl-card {
    margin-top: 0;
    gap: 1.5rem;
  }

  .obs-tl-card:has(.obs-tl-thumb) {
    grid-template-columns: 13.5rem minmax(0, 1fr);
  }

  .obs-tl-title {
    font-size: 1.375rem;
  }
}
</style>
