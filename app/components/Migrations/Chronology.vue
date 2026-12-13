<script setup lang="ts">
import { formatNumber } from '#shared/format';
import type {
  MigrationsEvent,
  MigrationsEventFigure,
  MigrationsFigureStatus,
  MigrationsPortraitCard,
} from '~~/types/migrations';

/**
 * Chronologie des drames : événements VALIDÉS sur un fil vertical, filtrables par
 * année et par localité. Chaque événement s'ouvre sur place (rien ne recharge, la
 * page ne bouge pas) : résumé, bilan, révisions, sources, portraits liés, carte.
 *
 * Un événement n'est pas un article : plusieurs sources peuvent le couvrir, et
 * son bilan peut être révisé — les anciens chiffres restent visibles, datés.
 * Un chiffre est confirmé, provisoire ou inconnu ; il n'est jamais déduit par
 * soustraction, ni ajouté aux totaux officiels de la page.
 */
const props = defineProps<{ events: MigrationsEvent[]; portraits: MigrationsPortraitCard[] }>();
const emit = defineEmits<{ locate: [id: string] }>();
const portraitLink = useMigrationsPortraitLink();

/** Filtres locaux (paramètres d'URL `localite` et `annee-chrono`). */
const place = defineModel<string>('place', { required: true });
const year = defineModel<string>('year', { required: true });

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

// ─── Ouverture des événements : le plus récent est ouvert, les autres se déplient ───
const opened = ref(new Set<string>(props.events[0] ? [props.events[0].id] : []));
const toggle = (id: string) => {
  const next = new Set(opened.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  opened.value = next;
};
const allOpen = computed(() => shown.value.every((e) => opened.value.has(e.id)));
const toggleAll = () => {
  opened.value = allOpen.value ? new Set() : new Set(props.events.map((e) => e.id));
};
/** Lien `#evenement-<id>` (carte, fiche d'un portrait) : l'événement visé s'ouvre. */
const openFromHash = () => {
  const id = decodeURIComponent(window.location.hash).replace(/^#evenement-/, '');
  const target = props.events.find((e) => e.id === id);
  if (!target) return;
  if (!shown.value.includes(target)) {
    place.value = '';
    year.value = '';
  }
  opened.value = new Set([...opened.value, target.id]);
  nextTick(() => document.getElementById(`evenement-${target.id}`)?.scrollIntoView());
};
onMounted(() => {
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
});
onBeforeUnmount(() => window.removeEventListener('hashchange', openFromHash));

const NATURE: Record<MigrationsEvent['lieu']['nature'], string> = {
  depart: 'Lieu de départ',
  'dernieres-nouvelles': 'Lieu des dernières nouvelles',
  incident: 'Lieu de l’incident ou du secours',
  residence: 'Localité des personnes concernées',
};
const STATUS: Record<MigrationsFigureStatus, string> = {
  confirme: 'confirmé',
  provisoire: 'provisoire',
  inconnu: 'inconnu',
};
/** Ordre de lecture stable des chiffres d'un bilan. */
const ORDER: MigrationsEventFigure['cle'][] = [
  'embarcations',
  'a-bord',
  'secourus',
  'deces',
  'disparus',
  'autre',
];
const figuresOf = (event: MigrationsEvent) =>
  [...event.chiffres].sort((a, b) => ORDER.indexOf(a.cle) - ORDER.indexOf(b.cle));
/** En tête d'événement : seulement les personnes (pas le nombre d'embarcations). */
const keyFigures = (event: MigrationsEvent) =>
  figuresOf(event).filter((f) => f.cle !== 'embarcations' && f.valeur !== null);
/** Formulation courte d'un chiffre, accordée au nombre. */
const shortFigure = (figure: MigrationsEventFigure) => {
  const n = figure.valeur ?? 0;
  const s = n > 1 ? 's' : '';
  return (
    {
      'a-bord': `personne${s} à bord`,
      secourus: `rescapé${s} ou secouru${s}`,
      deces: `décès rapporté${s}`,
      disparus: `personne${s} sans nouvelles`,
    }[figure.cle as string] ?? figure.libelle.toLowerCase()
  );
};
const portraitsOf = (event: MigrationsEvent) =>
  props.portraits.filter((p) => p.evenementId === event.id);

const formatDate = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : iso;
const dayMonth = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
</script>

<template>
  <div>
    <!-- Filtres locaux : sur plusieurs lignes si besoin, jamais de défilement horizontal -->
    <div class="flex flex-wrap items-center gap-x-8 gap-y-3">
      <div
        v-if="years.length > 1"
        class="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filtrer la chronologie par année"
      >
        <span class="obs-t3 mr-1 text-sm">Année</span>
        <button
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': !year }"
          :aria-pressed="!year"
          @click="year = ''"
        >
          Toutes
        </button>
        <button
          v-for="y in years"
          :key="y"
          type="button"
          class="obs-chip is-small obs-num"
          :class="{ 'is-on': year === y }"
          :aria-pressed="year === y"
          @click="year = y"
        >
          {{ y }}
        </button>
      </div>
      <div
        v-if="places.length > 1"
        class="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filtrer la chronologie par localité"
      >
        <span class="obs-t3 mr-1 text-sm">Localité</span>
        <button
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': !place }"
          :aria-pressed="!place"
          @click="place = ''"
        >
          Toutes
        </button>
        <button
          v-for="name in places"
          :key="name"
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': place === name }"
          :aria-pressed="place === name"
          @click="place = name"
        >
          {{ name }}
        </button>
      </div>
    </div>

    <div class="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <p class="obs-t2 text-sm" aria-live="polite">
        {{ shown.length }} événement{{ shown.length > 1 ? 's' : '' }} documenté{{
          shown.length > 1 ? 's' : ''
        }}<template v-if="place"> · {{ place }}</template
        ><template v-if="year"> · {{ year }}</template>
      </p>
      <button
        v-if="shown.length > 1"
        type="button"
        class="obs-accent text-sm font-medium"
        @click="toggleAll"
      >
        {{ allOpen ? 'Tout replier' : 'Tout déplier' }}
      </button>
    </div>

    <p v-if="!shown.length" class="obs-t2 mt-6 text-[15px]">
      Aucun événement ne correspond à ces filtres.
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

    <div v-for="[group, items] in byYear" :key="group" class="obs-chrono-year">
      <h4 class="obs-chrono-yearlabel obs-num">{{ group }}</h4>
      <ol class="obs-chrono">
        <li
          v-for="event in items"
          :id="`evenement-${event.id}`"
          :key="event.id"
          class="obs-chrono-item scroll-mt-24"
          :class="{ 'is-open': opened.has(event.id) }"
        >
          <p class="obs-chrono-date obs-num" aria-hidden="true">{{ dayMonth(event.dateFait) }}</p>

          <div class="min-w-0">
            <h5>
              <button
                type="button"
                class="obs-chrono-head"
                :aria-expanded="opened.has(event.id)"
                :aria-controls="`evenement-${event.id}-detail`"
                @click="toggle(event.id)"
              >
                <span class="obs-t3 block text-[13px]">
                  <span v-if="event.type" class="obs-chrono-type">{{ event.type }}</span>
                  <time :datetime="event.dateFait" class="sm:sr-only">
                    {{ formatDate(event.dateFait) }} ·
                  </time>
                  {{ event.lieu.nom }}
                </span>
                <span class="obs-chrono-title obs-t1">{{ event.titre }}</span>
                <span v-if="keyFigures(event).length" class="obs-t2 obs-num mt-1.5 block text-sm">
                  <template v-for="(figure, i) in keyFigures(event)" :key="figure.cle + i">
                    <template v-if="i"> · </template>
                    <strong class="obs-t1 font-semibold">{{ formatNumber(figure.valeur!) }}</strong>
                    {{ shortFigure(figure)
                    }}<template v-if="figure.statut === 'provisoire'"> (provisoire)</template>
                  </template>
                </span>
                <UIcon
                  name="i-heroicons-chevron-down-20-solid"
                  class="obs-chrono-chevron h-5 w-5"
                  aria-hidden="true"
                />
              </button>
            </h5>

            <div
              v-show="opened.has(event.id)"
              :id="`evenement-${event.id}-detail`"
              class="obs-chrono-detail"
            >
              <p class="obs-t3 text-sm first-letter:uppercase">
                {{ event.dateLibelle ?? formatDate(event.dateFait) }} ·
                {{ NATURE[event.lieu.nature] }} : {{ event.lieu.nom }}
              </p>

              <MigrationsPhoto
                v-if="event.photo"
                :photo="event.photo"
                ratio="3/2"
                sizes="(min-width: 768px) 28rem, 100vw"
                class="mt-3 max-w-md"
              />

              <p v-if="event.resume" class="obs-t2 mt-3 max-w-2xl text-[15px] leading-relaxed">
                {{ event.resume }}
              </p>

              <dl v-if="event.chiffres.length" class="obs-chrono-figures">
                <div v-for="figure in figuresOf(event)" :key="figure.cle + figure.libelle">
                  <dd
                    class="obs-num text-xl font-semibold"
                    :class="figure.valeur === null ? 'is-unknown' : 'obs-t1'"
                  >
                    {{ figure.valeur === null ? 'Inconnu' : formatNumber(figure.valeur) }}
                  </dd>
                  <dt class="obs-t2 text-sm">
                    {{ figure.libelle }}
                    <span v-if="figure.valeur !== null" class="obs-t3 block text-xs">
                      {{ STATUS[figure.statut] }}
                    </span>
                  </dt>
                </div>
              </dl>
              <p v-if="event.attribution" class="obs-t3 mt-2 text-[13px] leading-relaxed">
                Bilan : {{ event.attribution }}. Dernière mise à jour le
                {{ formatDate(event.dateMaj) }}.
              </p>
              <p v-else class="obs-t3 mt-2 text-[13px]">
                Dernière mise à jour le {{ formatDate(event.dateMaj) }}.
              </p>

              <div v-if="event.revisions.length" class="mt-4">
                <p class="obs-t1 text-sm font-semibold">Évolution du bilan</p>
                <ol class="obs-t2 obs-revisions mt-2 text-sm">
                  <li v-for="(revision, i) in event.revisions" :key="i">
                    <span class="obs-num obs-t3">{{ formatDate(revision.date) }}</span>
                    <span>
                      {{ revision.libelle }} :
                      <strong class="obs-t1 obs-num font-semibold">{{
                        revision.valeur === null ? 'inconnu' : formatNumber(revision.valeur)
                      }}</strong
                      ><template v-if="revision.source"> ({{ revision.source }})</template>
                    </span>
                  </li>
                </ol>
              </div>

              <div class="mt-4">
                <p class="obs-t1 text-sm font-semibold">
                  {{ event.sources.length > 1 ? 'Sources' : 'Source' }}
                </p>
                <ul class="obs-t2 mt-1 space-y-1 text-sm">
                  <li v-for="(source, i) in event.sources" :key="source.url + i">
                    <a :href="source.url" target="_blank" rel="noopener" class="obs-link">
                      {{ source.titre || source.media
                      }}<span class="sr-only"> (nouvel onglet)</span>
                    </a>
                    <span v-if="source.media && source.titre" class="obs-t3">
                      · {{ source.media
                      }}<template v-if="source.date">, {{ formatDate(source.date) }}</template>
                    </span>
                  </li>
                </ul>
              </div>

              <div v-if="portraitsOf(event).length" class="mt-4">
                <p class="obs-t1 text-sm font-semibold">Portraits liés</p>
                <ul class="obs-t2 mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  <li v-for="portrait in portraitsOf(event)" :key="portrait.id">
                    <NuxtLink :to="portraitLink(portrait.slug)" class="obs-link">
                      {{ portrait.nomPublic }}
                    </NuxtLink>
                  </li>
                </ul>
              </div>

              <!-- Actions seulement si elles mènent quelque part -->
              <p
                v-if="event.recit || event.lieu.cle"
                class="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm"
              >
                <NuxtLink v-if="event.recit" :to="event.recit" class="obs-link">
                  Lire le récit
                </NuxtLink>
                <a
                  v-if="event.lieu.cle"
                  href="#carte"
                  class="obs-link"
                  @click="emit('locate', event.id)"
                >
                  Voir sur la carte
                </a>
              </p>
            </div>
          </div>
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.obs-chrono-year {
  margin-top: 2rem;
}

.obs-chrono-yearlabel {
  color: var(--obs-ink);
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1;
}

.obs-chrono {
  margin-top: 1rem;
  margin-left: 6px;
}

/* Fil vertical : date à gauche sur écran large, dans l'en-tête sur téléphone. */
.obs-chrono-item {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  padding: 0 0 0.5rem 1.5rem;
  border-left: 1px solid var(--obs-rule);
}

.obs-chrono-item::before {
  position: absolute;
  top: 1.15rem;
  left: -5px;
  width: 9px;
  height: 9px;
  border: 2px solid var(--obs-surface);
  border-radius: 999px;
  background: var(--obs-ink-3);
  box-sizing: content-box;
  content: '';
  margin-left: -2px;
}

.obs-chrono-item.is-open::before {
  background: var(--obs-accent);
}

.obs-chrono-date {
  display: none;
}

@media (min-width: 640px) {
  .obs-chrono-item {
    grid-template-columns: 5.5rem minmax(0, 1fr);
    margin-left: 0;
    padding-left: 1.25rem;
  }

  .obs-chrono-date {
    display: block;
    padding-top: 0.95rem;
    color: var(--obs-ink-2);
    font-size: 0.875rem;
    font-weight: 600;
  }
}

.obs-chrono-head {
  position: relative;
  display: block;
  width: 100%;
  padding: 0.75rem 2.25rem 0.75rem 0;
  border-top: 1px solid var(--obs-rule);
  text-align: left;
}

.obs-chrono-item:first-child .obs-chrono-head {
  border-top: 0;
}

.obs-chrono-type {
  margin-right: 0.5rem;
  color: var(--obs-ink-2);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.obs-chrono-title {
  display: block;
  margin-top: 0.15rem;
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.35;
}

.obs-chrono-head:hover .obs-chrono-title {
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.obs-chrono-chevron {
  position: absolute;
  top: 1rem;
  right: 0.25rem;
  color: var(--obs-ink-3);
  transition: transform 0.15s ease;
}

.obs-chrono-item.is-open .obs-chrono-chevron {
  transform: rotate(180deg);
}

.obs-chrono-detail {
  padding: 0 0 1.5rem;
}

.obs-chrono-figures {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
  max-width: 44rem;
  margin-top: 1rem;
  padding: 0.9rem 0;
  border-top: 1px solid var(--obs-rule);
  border-bottom: 1px solid var(--obs-rule);
  gap: 0.9rem 1.5rem;
}

/* Gris : chiffre inconnu — jamais un zéro. */
.obs-chrono-figures .is-unknown {
  color: var(--obs-data-unknown);
  font-size: 1rem;
  line-height: 1.75rem;
}

.obs-revisions li {
  display: grid;
  grid-template-columns: 8.5rem minmax(0, 1fr);
  padding: 0.3rem 0;
  border-top: 1px solid var(--obs-rule);
  gap: 0.75rem;
}

@media (max-width: 479px) {
  .obs-revisions li {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
}
</style>
