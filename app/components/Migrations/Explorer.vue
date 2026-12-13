<script setup lang="ts">
import { formatNumber } from '#shared/format';
import {
  expandMonths,
  GEO_STATUS,
  observationToRow,
  placeRows,
  placesCoverage,
} from '#shared/migrations';
import mapJson from '~/assets/data/migrations/map.json';
import { MIGRATIONS_MAP_VIEWS, type MigrationsMapView } from '~/config/migrations';
import type { MapPoint } from '~/components/Migrations/Map.vue';
import type {
  MigrationsDataRow,
  MigrationsEvent,
  MigrationsPlace,
  MigrationsPortraitCard,
} from '~~/types/migrations';

/**
 * Explorateur des territoires : UNE carte, trois vues locales.
 *
 *   - « Route atlantique » : pays d'embarquement cités et destination ;
 *   - « Départs au Sénégal » : lieux des cartes des bulletins OIM, par période ou
 *     cumulés sur les bulletins compatibles (périodes disjointes, même méthode) ;
 *   - « Événements » : faits validés par la rédaction, placés sur une localité
 *     de référence.
 *
 * Changer de vue, de période ou d'indicateur ne recharge rien et ne déplace pas
 * la page. Chaque vue a son équivalent en liste ou en tableau ; carte et tableau
 * partagent la même sélection ; survol, clic et clavier donnent la même
 * information. Les chiffres nationaux ne sont jamais appliqués à une localité.
 * Un repère est le CENTRE d'une localité, à usage statistique : jamais un point
 * d'embarquement.
 */
const props = defineProps<{ events: MigrationsEvent[]; portraits: MigrationsPortraitCard[] }>();

const view = defineModel<MigrationsMapView>('view', { required: true });
const periodKey = defineModel<string>('period', { required: true });
const indicator = defineModel<'personnes' | 'pirogues'>('indicator', { required: true });
/** Lieu, pays ou événement sélectionné (vide = aucun). */
const selected = defineModel<string>('selected', { required: true });
/** Vue cumulée des bulletins compatibles (paramètre d'URL `cumul`). */
const cumul = defineModel<boolean>('cumul', { required: true });

const { snapshot, model } = useMigrationsData();
const portraitLink = useMigrationsPortraitLink();
const { departures, embarkation, arrivals, placesCumul } = model;
const sourceById = new Map(snapshot.sources.map((s) => [s.id, s]));
const mapPlaces = mapJson.senegal.places as Record<string, { region: string | null }>;

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const hovered = ref<string | null>(null);
/** Ce que montre le panneau : l'élément survolé, sinon l'élément sélectionné. */
const shown = computed(() => hovered.value ?? (selected.value || null));

const select = (id: string) => (selected.value = selected.value === id ? '' : id);
const setView = (id: MigrationsMapView) => {
  if (view.value === id) return;
  view.value = id;
  selected.value = '';
  hovered.value = null;
};
const reset = () => {
  selected.value = '';
  hovered.value = null;
};

// ─── Plein écran : la carte et son tableau occupent toute la fenêtre ───
const full = ref(false);
const shell = ref<HTMLElement | null>(null);
const fullButton = ref<HTMLButtonElement | null>(null);
const onFullKey = (event: KeyboardEvent) => {
  if (event.key === 'Escape') full.value = false;
};
watch(full, async (on) => {
  if (!import.meta.client) return;
  document.documentElement.classList.toggle('obs-fullscreen', on);
  if (on) window.addEventListener('keydown', onFullKey);
  else window.removeEventListener('keydown', onFullKey);
  await nextTick();
  if (on) shell.value?.scrollTo({ top: 0 });
  else shell.value?.scrollIntoView({ block: 'nearest' });
  fullButton.value?.focus({ preventScroll: true });
});
onBeforeUnmount(() => {
  if (!import.meta.client) return;
  document.documentElement.classList.remove('obs-fullscreen');
  window.removeEventListener('keydown', onFullKey);
});

// ─── Vue « Route atlantique » ───
const embarkationPeriod = embarkation ? expandMonths(embarkation.obs.periode).toLowerCase() : '';
const routePlaces = computed(() => {
  if (!embarkation) return [];
  const senegal = departures
    .filter((d) => d.persons !== null && d.boats !== null)
    .map(
      (d) =>
        `${formatNumber(d.persons!)} personnes à bord de ${formatNumber(d.boats!)} embarcations en ${expandMonths(d.periode).toLowerCase()}`,
    )
    .reverse()
    .join(' ; ');
  return [
    {
      id: 'canaries',
      label: 'Îles Canaries',
      role: 'Destination',
      text: arrivals.latest
        ? `Destination de la route atlantique. ${formatNumber(arrivals.latest.value)} personnes y sont arrivées par la mer en ${arrivals.latest.year}, toutes nationalités et tous pays de départ confondus.`
        : 'Destination de la route atlantique.',
    },
    ...embarkation.countries.map((label) => ({
      id: label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
      label,
      role: 'Pays d’embarquement cité',
      text:
        label === 'Sénégal'
          ? `Cité par l’OIM comme pays d’embarquement en ${embarkationPeriod}. Départs signalés aux points focaux de l’OIM : ${senegal}. Ces signalements ne couvrent pas tous les départs.`
          : `Cité par l’OIM comme pays d’embarquement en ${embarkationPeriod}. Aucun volume par pays n’est publié dans cette source.`,
    })),
  ];
});
const routeShown = computed(() => routePlaces.value.find((p) => p.id === shown.value) ?? null);

// ─── Vue « Départs au Sénégal » ───
const departure = computed(
  () => departures.find((d) => d.key === periodKey.value) ?? departures.at(-1)!,
);
const cumulLabel = computed(() => {
  const first = expandMonths(placesCumul.periodes[0] ?? '')
    .split('–')[0]!
    .trim();
  const last = expandMonths(placesCumul.periodes.at(-1) ?? '')
    .split('–')
    .at(-1)!
    .trim();
  return `${first} – ${last}`;
});
/** Ce que la vue affiche : une période, ou le cumul des bulletins compatibles. */
const scope = computed(() =>
  cumul.value
    ? {
        label: cumulLabel.value,
        persons: placesCumul.persons,
        boats: placesCumul.boats,
        places: placesCumul.places as MigrationsPlace[],
      }
    : {
        label: expandMonths(departure.value.periode),
        persons: departure.value.persons ?? 0,
        boats: departure.value.boats ?? 0,
        places: departure.value.places,
      },
);
const pickPeriod = (key: string) => {
  cumul.value = false;
  periodKey.value = key;
};
const valueOf = (place: MigrationsPlace) =>
  indicator.value === 'personnes' ? place.personnes : place.pirogues;
const unitLabel = computed(() =>
  indicator.value === 'personnes' ? 'personnes estimées' : 'embarcations',
);

// Échelle commune à toutes les périodes ; le cumul a la sienne (ses valeurs sont plus grandes).
const R_MAX = 30;
const scaleMax = computed(() =>
  Math.max(
    ...(cumul.value ? placesCumul.places : departures.flatMap((d) => d.places)).map(valueOf),
    1,
  ),
);
/** Cercle proportionnel EN SURFACE : le rayon suit la racine de la valeur. */
const radius = (value: number) => Math.max(4, R_MAX * Math.sqrt(value / scaleMax.value));

/** Classement : du lieu le plus cité au moins cité, pour l'indicateur choisi. */
const placesRanked = computed(() =>
  [...scope.value.places].sort((a, b) => valueOf(b) - valueOf(a) || a.nom.localeCompare(b.nom)),
);
const rankMax = computed(() => Math.max(...scope.value.places.map(valueOf), 1));
const departurePoints = computed<MapPoint[]>(() =>
  scope.value.places
    .filter((p) => p.placement === 'place')
    .map((p) => ({
      id: p.lieu,
      label: p.nom,
      r: radius(valueOf(p)),
      description: `${p.nom} : ${formatNumber(p.personnes)} personnes estimées, ${formatNumber(p.pirogues)} embarcation${p.pirogues > 1 ? 's' : ''}, ${scope.value.label.toLowerCase()}. ${GEO_STATUS[p.confiance]}`,
    })),
);
const placeShown = computed(() => scope.value.places.find((p) => p.lieu === shown.value) ?? null);
/** Toutes les périodes où le lieu est cité (quelle que soit la graphie du bulletin). */
const placeHistory = computed(
  () => placesCumul.places.find((p) => p.nom === placeShown.value?.nom)?.parPeriode ?? [],
);
/** Couverture géographique : ce que la carte représente du total recensé. */
const coverage = computed(() => placesCoverage(scope.value.places, indicator.value));
const coverageUnit = computed(() =>
  indicator.value === 'personnes' ? 'personnes' : 'embarcations',
);
const legendValues = computed(() => {
  const max = scaleMax.value;
  const low = indicator.value === 'personnes' ? Math.max(50, Math.round(max / 4 / 50) * 50) : 1;
  return low >= max ? [max] : [low, max];
});
/** Contenus validés rattachés au lieu — jamais déduits d'un rapprochement de dates. */
const eventsAt = (place: MigrationsPlace) =>
  props.events.filter((e) => e.lieu.cle === place.lieu || e.lieu.nom === place.nom);
const portraitsAt = (place: MigrationsPlace) =>
  props.portraits.filter((p) => p.departLieu === place.nom);

// ─── Vue « Événements » ───
const NATURE: Record<
  MigrationsEvent['lieu']['nature'],
  { label: string; shape: NonNullable<MapPoint['shape']> }
> = {
  depart: { label: 'Lieu de départ', shape: 'circle' },
  'dernieres-nouvelles': { label: 'Lieu des dernières nouvelles', shape: 'diamond' },
  incident: { label: 'Lieu de l’incident ou du secours', shape: 'square' },
  residence: { label: 'Localité des personnes concernées', shape: 'triangle' },
};
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
const eventPoints = computed<MapPoint[]>(() => {
  const placed = props.events.filter((e) => e.lieu.cle);
  return placed.map((e) => {
    // Deux événements dans la même localité : repères côte à côte, jamais superposés.
    const same = placed.filter((other) => other.lieu.cle === e.lieu.cle);
    const dx = (same.indexOf(e) - (same.length - 1) / 2) * 16;
    return {
      id: e.id,
      place: e.lieu.cle!,
      // Un seul libellé par localité, même si plusieurs événements s'y rattachent.
      label: same.indexOf(e) === 0 ? e.lieu.nom : '',
      r: 7,
      dx,
      shape: NATURE[e.lieu.nature].shape,
      description: `${e.titre}, ${formatDate(e.dateFait)}. ${NATURE[e.lieu.nature].label} : ${e.lieu.nom}`,
    };
  });
});
const eventShown = computed(() => props.events.find((e) => e.id === shown.value) ?? null);
const naturesUsed = computed(() => [...new Set(props.events.map((e) => e.lieu.nature))]);

/** Région du fond de carte qui porte le lieu sélectionné. */
const regionShown = computed(() =>
  view.value === 'departs' && placeShown.value
    ? (mapPlaces[placeShown.value.lieu]?.region ?? null)
    : view.value === 'evenements' && eventShown.value?.lieu.cle
      ? (mapPlaces[eventShown.value.lieu.cle]?.region ?? null)
      : null,
);

// ─── Figure : titre, période, lignes (tableau, CSV, sources) ───
const figure = computed(() => {
  if (view.value === 'route') {
    return {
      title: 'Les pays d’embarquement cités sur la route atlantique',
      periode: embarkation ? expandMonths(embarkation.obs.periode) : '',
      unite: 'pays cités (aucun volume par pays)',
      rows: embarkation ? [observationToRow(embarkation.obs)] : [],
      csv: 'observatoire-migrations-pays-embarquement',
    };
  }
  if (view.value === 'departs') {
    const maps = snapshot.cartesOIM.periodes.filter((p) =>
      cumul.value
        ? placesCumul.periodes.includes(p.periode)
        : p.periode === departure.value.periode,
    );
    return {
      title: cumul.value
        ? `Départs signalés par lieu, cumul de ${scope.value.label.toLowerCase()}`
        : `Départs signalés par lieu, ${scope.value.label.toLowerCase()}`,
      periode: scope.value.label,
      unite: 'personnes estimées ; embarcations',
      rows: maps.flatMap((map) => placeRows(map, snapshot.cartesOIM.repere)),
      csv: `observatoire-migrations-departs-par-lieu-${cumul.value ? 'cumul' : departure.value.key}`,
    };
  }
  return {
    title: 'Événements documentés',
    periode: props.events.length
      ? `Presse et agences · ${props.events.at(-1)!.dateFait.slice(0, 4)}–${props.events[0]!.dateFait.slice(0, 4)}`
      : 'aucun événement publié',
    unite: 'événements vérifiés par la rédaction',
    rows: [] as MigrationsDataRow[],
    csv: 'observatoire-migrations-evenements',
  };
});
</script>

<template>
  <div ref="shell" class="obs-explorer-shell" :class="{ 'is-full': full }">
    <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <!-- Vues locales : des boutons, pas des onglets qui remplacent la page -->
      <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Vue de la carte">
        <button
          v-for="v in MIGRATIONS_MAP_VIEWS"
          :key="v.id"
          type="button"
          class="obs-chip"
          :class="{ 'is-on': view === v.id }"
          :aria-pressed="view === v.id"
          @click="setView(v.id)"
        >
          {{ v.label }}
        </button>
      </div>
      <button
        ref="fullButton"
        type="button"
        class="obs-chip is-tool"
        :aria-pressed="full"
        @click="full = !full"
      >
        <UIcon
          :name="
            full
              ? 'i-heroicons-arrows-pointing-in-20-solid'
              : 'i-heroicons-arrows-pointing-out-20-solid'
          "
          class="h-4 w-4"
        />
        {{ full ? 'Quitter le plein écran' : 'Plein écran' }}
      </button>
    </div>

    <!-- Choix propres à la vue « Départs » : période (ou cumul) et indicateur -->
    <div v-if="view === 'departs'" class="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
      <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Période">
        <span class="obs-t3 mr-1 text-sm">Période</span>
        <button
          v-for="d in departures"
          :key="d.key"
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': !cumul && d.key === departure.key }"
          :aria-pressed="!cumul && d.key === departure.key"
          @click="pickPeriod(d.key)"
        >
          {{ expandMonths(d.periode) }}
        </button>
        <button
          v-if="placesCumul.periodes.length > 1"
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': cumul }"
          :aria-pressed="cumul"
          @click="cumul = true"
        >
          Cumul des {{ placesCumul.periodes.length }} bulletins
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Indicateur">
        <span class="obs-t3 mr-1 text-sm">Taille des cercles</span>
        <button
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': indicator === 'personnes' }"
          :aria-pressed="indicator === 'personnes'"
          @click="indicator = 'personnes'"
        >
          Personnes estimées
        </button>
        <button
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': indicator === 'pirogues' }"
          :aria-pressed="indicator === 'pirogues'"
          @click="indicator = 'pirogues'"
        >
          Embarcations
        </button>
      </div>
    </div>

    <MigrationsFigure
      id="fig-carte"
      method="lieux"
      class="mt-8"
      :title="figure.title"
      :periode="figure.periode"
      :unite="figure.unite"
      :rows="figure.rows"
      :csv-name="figure.csv"
      :share-query="{
        vue: view,
        periode: view === 'departs' && !cumul ? departure.key : '',
        cumul: view === 'departs' && cumul ? '1' : '',
        indicateur: view === 'departs' && indicator === 'pirogues' ? 'pirogues' : '',
        lieu: selected,
      }"
    >
      <div
        class="obs-explorer-grid grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"
      >
        <!-- ── Carte ── -->
        <div class="min-w-0">
          <MigrationsMap
            v-if="view === 'route'"
            uid="obs-carte-route"
            view="route"
            arcs
            class="obs-explorer-map is-route"
            title="Carte de la route atlantique vers les îles Canaries"
            :description="`Côte ouest-africaine, du sud de la Gambie au détroit de Gibraltar. Pays d’embarquement cités : ${embarkation?.countries.join(', ') ?? 'aucun'}. Destination : îles Canaries. Les courbes sont schématiques. La liste à côté de la carte donne les mêmes informations.`"
            :cited="embarkation?.countries ?? []"
            :selected="selected || null"
            @select="select"
            @hover="hovered = $event"
          />
          <MigrationsMap
            v-else
            uid="obs-carte-senegal"
            view="senegal"
            class="obs-explorer-map"
            :title="
              view === 'departs'
                ? 'Carte des lieux de départ signalés sur le littoral sénégalais'
                : 'Carte des événements documentés sur le littoral sénégalais'
            "
            :description="
              view === 'departs'
                ? `${departurePoints.length} lieux placés pour ${scope.label.toLowerCase()}. Le classement à côté de la carte liste tous les lieux, y compris ceux qui ne sont pas placés.`
                : `${eventPoints.length} événement(s) placé(s). La liste à côté de la carte donne les mêmes informations.`
            "
            :points="view === 'departs' ? departurePoints : eventPoints"
            :selected="selected || null"
            :region="regionShown"
            @select="select"
            @hover="hovered = $event"
          />

          <!-- Légende courte -->
          <div class="obs-t2 mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
            <template v-if="view === 'route'">
              <span class="flex items-center gap-1.5">
                <span class="obs-legend-swatch is-cited" /> Pays d’embarquement cité
              </span>
              <span class="flex items-center gap-1.5">
                <span class="obs-legend-swatch is-focus" /> Sénégal
              </span>
              <span class="flex items-center gap-1.5">
                <span class="obs-legend-swatch is-islands" /> Destination
              </span>
              <span class="flex items-center gap-1.5">
                <span class="obs-legend-arc" /> Courbe schématique
              </span>
            </template>
            <template v-else-if="view === 'departs'">
              <span class="flex items-center gap-2">
                <svg
                  :width="legendValues.length * (R_MAX * 2 + 6)"
                  :height="R_MAX * 2 + 2"
                  aria-hidden="true"
                >
                  <circle
                    v-for="(value, i) in legendValues"
                    :key="value"
                    :cx="R_MAX + 1 + i * (R_MAX * 2 + 4)"
                    :cy="R_MAX * 2 + 1 - radius(value)"
                    :r="radius(value)"
                    class="obs-legend-circle"
                  />
                </svg>
                <span class="obs-num">
                  {{ legendValues.map((v) => formatNumber(v)).join(' et ') }} {{ unitLabel }}
                </span>
              </span>
              <span v-if="coverage.probable" class="flex items-center gap-1.5">
                <svg width="16" height="16" aria-hidden="true">
                  <circle cx="8" cy="8" r="6" class="obs-legend-circle is-probable" />
                </svg>
                Position probable, à confirmer
              </span>
            </template>
            <template v-else>
              <span v-for="key in naturesUsed" :key="key" class="flex items-center gap-1.5">
                <span class="obs-legend-shape" :class="`is-${NATURE[key].shape}`" />
                {{ NATURE[key].label }}
              </span>
            </template>
            <button
              type="button"
              class="obs-accent ml-auto font-medium disabled:opacity-40"
              :disabled="!selected"
              @click="reset"
            >
              Réinitialiser
            </button>
          </div>
          <p class="obs-t3 mt-2 text-xs leading-relaxed">
            <template v-if="view === 'route'">
              Les courbes relient des pays, pas des lieux : elles ne figurent ni itinéraire, ni
              volume, ni point de navigation. Fond de carte : Natural Earth.
            </template>
            <template v-else>
              Chaque repère est posé au centre d’une localité, à des fins statistiques : il ne
              désigne pas un point d’embarquement. Fond de carte : Natural Earth ; régions du
              Sénégal. {{ snapshot.cartesOIM.attribution }}.
            </template>
          </p>
        </div>

        <!-- ── Panneau : fiche + alternative en liste ou tableau ── -->
        <div class="min-w-0">
          <!-- Route atlantique -->
          <template v-if="view === 'route'">
            <div class="obs-detail" aria-live="polite">
              <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                {{ routeShown ? routeShown.role : 'Lecture de la carte' }}
              </p>
              <p class="obs-t1 mt-1 text-lg font-semibold">
                {{ routeShown ? routeShown.label : 'De la côte ouest-africaine aux Canaries' }}
              </p>
              <p class="obs-t2 mt-2 text-[15px] leading-relaxed">
                <template v-if="routeShown">{{ routeShown.text }}</template>
                <template v-else-if="embarkation">
                  L’OIM cite {{ embarkation.countries.length }} pays d’embarquement en
                  {{ embarkationPeriod }}. Les repères désignent des pays : cette vue ne donne ni
                  trajet, ni volume par pays.
                </template>
                <template v-else>La liste des pays d’embarquement n’est pas disponible.</template>
              </p>
            </div>
            <ul class="obs-rule mt-6 border-t" aria-label="Pays et territoires de la carte">
              <li v-for="place in routePlaces" :key="place.id" class="obs-rule border-b">
                <button
                  type="button"
                  class="obs-row"
                  :class="{ 'is-on': selected === place.id }"
                  :aria-pressed="selected === place.id"
                  @click="select(place.id)"
                >
                  <span class="obs-t1 font-medium">{{ place.label }}</span>
                  <span class="obs-t3 text-sm">{{ place.role }}</span>
                </button>
              </li>
            </ul>
          </template>

          <!-- Départs au Sénégal -->
          <template v-else-if="view === 'departs'">
            <!-- Fiche synthétique de la localité, ou lecture d'ensemble -->
            <div class="obs-detail" aria-live="polite">
              <template v-if="placeShown">
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  Lieu de départ signalé · {{ scope.label }}
                </p>
                <p class="obs-t1 mt-1 text-xl font-semibold">{{ placeShown.nom }}</p>
                <p class="obs-t2 text-sm">
                  <template v-if="placeShown.region">
                    Région de {{ placeShown.region
                    }}<template v-if="placeShown.departement">
                      · département de {{ placeShown.departement }}</template
                    ><template v-if="placeShown.commune">
                      · commune de {{ placeShown.commune }}</template
                    >
                  </template>
                </p>
                <dl class="mt-3 grid grid-cols-2 gap-4">
                  <div>
                    <dd class="obs-num obs-t1 text-2xl font-semibold">
                      {{ formatNumber(placeShown.personnes) }}
                    </dd>
                    <dt class="obs-t2 text-sm">personnes estimées</dt>
                  </div>
                  <div>
                    <dd class="obs-num obs-t1 text-2xl font-semibold">
                      {{ formatNumber(placeShown.pirogues) }}
                    </dd>
                    <dt class="obs-t2 text-sm">
                      embarcation{{ placeShown.pirogues > 1 ? 's' : '' }}
                    </dt>
                  </div>
                </dl>

                <div v-if="placeHistory.length > 1 || cumul" class="mt-3">
                  <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">Par bulletin</p>
                  <ul class="obs-t2 mt-1 space-y-0.5 text-sm">
                    <li v-for="h in placeHistory" :key="h.periode" class="obs-num">
                      {{ expandMonths(h.periode) }} : {{ formatNumber(h.personnes) }} personnes,
                      {{ formatNumber(h.pirogues) }} embarcation{{ h.pirogues > 1 ? 's' : '' }}
                    </li>
                  </ul>
                </div>

                <p class="obs-t2 mt-3 text-sm leading-relaxed">
                  <strong class="obs-t1 font-semibold"
                    >{{ cap(GEO_STATUS[placeShown.confiance]) }}.</strong
                  >
                  {{ placeShown.note }}
                </p>
                <details v-if="placeShown.references.length" class="obs-t2 mt-2 text-sm">
                  <summary class="obs-accent cursor-pointer font-medium">
                    Source de la géolocalisation
                  </summary>
                  <ul class="mt-1 list-disc space-y-0.5 pl-5">
                    <li v-for="reference in placeShown.references" :key="reference">
                      {{ reference }}
                    </li>
                  </ul>
                </details>

                <p class="obs-t2 mt-3 text-sm">
                  Chiffres :
                  <a
                    :href="sourceById.get(placeHistory[0]?.idSource ?? departure.idSource)?.url"
                    target="_blank"
                    rel="noopener"
                    class="obs-link"
                  >
                    {{ sourceById.get(departure.idSource)?.organisme }}, suivi des lieux de
                    départ<span class="sr-only"> (nouvel onglet)</span>
                  </a>
                </p>
                <div class="obs-t2 mt-3 text-sm">
                  <template v-if="eventsAt(placeShown).length || portraitsAt(placeShown).length">
                    <p class="obs-t1 font-medium">Contenus vérifiés liés à ce lieu</p>
                    <ul class="mt-1 space-y-1">
                      <li v-for="event in eventsAt(placeShown)" :key="event.id">
                        <a :href="`#evenement-${event.id}`" class="obs-link">{{ event.titre }}</a>
                        · {{ formatDate(event.dateFait) }}
                      </li>
                      <li v-for="portrait in portraitsAt(placeShown)" :key="portrait.id">
                        <NuxtLink :to="portraitLink(portrait.slug)" class="obs-link">
                          {{ portrait.nomPublic }}
                        </NuxtLink>
                        · portrait
                      </li>
                    </ul>
                  </template>
                  <p v-else>
                    Aucun événement ni portrait vérifié n’est rattaché à ce lieu pour l’instant.
                  </p>
                </div>
              </template>
              <template v-else>
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  Littoral sénégalais suivi · {{ scope.label }}
                </p>
                <p class="obs-t1 mt-1 text-lg font-semibold">
                  <span class="obs-num">{{ formatNumber(scope.persons) }}</span> personnes à bord de
                  <span class="obs-num">{{ formatNumber(scope.boats) }}</span>
                  embarcations signalées
                </p>
                <p class="obs-t2 mt-2 text-[15px] leading-relaxed">
                  <template v-if="cumul">
                    Cumul de {{ placesCumul.periodes.length }} bulletins de l’OIM aux périodes
                    disjointes, établis avec la même méthode. Ce n’est ni un total annuel, ni le
                    total des départs : la couverture du littoral reste partielle.
                  </template>
                  <template v-else>
                    Répartition par lieu de départ signalé, telle que la donne la carte du bulletin
                    de l’OIM. Elle détaille le total de la période : elle ne s’y ajoute pas.
                  </template>
                  Choisissez un lieu sur la carte ou dans le classement.
                </p>
              </template>
            </div>

            <!-- Couverture géographique : le total inclut toujours les lieux non placés -->
            <div class="obs-coverage mt-5">
              <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                Couverture géographique
              </p>
              <div
                class="obs-coverage-bar mt-2"
                role="img"
                :aria-label="`${formatNumber(coverage.confirme)} ${coverageUnit} sur des localités confirmées, ${formatNumber(coverage.probable)} sur des positions probables, ${formatNumber(coverage.nonPlace)} non placées, sur ${formatNumber(coverage.total)}`"
              >
                <span :style="{ flexGrow: coverage.confirme }" class="is-confirmed" />
                <span
                  v-if="coverage.probable"
                  :style="{ flexGrow: coverage.probable }"
                  class="is-probable"
                />
                <span
                  v-if="coverage.nonPlace"
                  :style="{ flexGrow: coverage.nonPlace }"
                  class="is-unplaced"
                />
              </div>
              <p class="obs-t2 mt-2 text-sm leading-relaxed">
                <span class="obs-num">{{
                  formatNumber(coverage.confirme + coverage.probable)
                }}</span>
                {{ coverageUnit }} représentées sur la carte sur
                <span class="obs-num">{{ formatNumber(coverage.total) }}</span> recensées.
                <template v-if="coverage.probable">
                  <span class="obs-num">{{ formatNumber(coverage.probable) }}</span>
                  correspondent à des localités dont la position reste à confirmer.
                </template>
                <template v-if="coverage.nonPlace">
                  <span class="obs-num">{{ formatNumber(coverage.nonPlace) }}</span>
                  correspondent à des localités non identifiées, absentes de la carte mais comptées
                  dans le total.
                </template>
              </p>
            </div>

            <!-- Classement des localités : même sélection que la carte -->
            <table class="obs-places mt-6 w-full text-left text-sm">
              <caption class="obs-t3 pb-2 text-left text-xs font-semibold uppercase tracking-wider">
                Classement des localités ·
                {{
                  unitLabel
                }}
              </caption>
              <thead>
                <tr class="obs-rule obs-t3 border-b text-xs">
                  <th scope="col" class="w-7 py-2 pr-1 font-medium">
                    <span class="sr-only">Rang</span>
                  </th>
                  <th scope="col" class="py-2 pr-2 font-medium">Lieu</th>
                  <th scope="col" class="py-2 pr-2 text-right font-medium">Embarcations</th>
                  <th scope="col" class="py-2 text-right font-medium">Personnes</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(place, i) in placesRanked"
                  :key="place.lieu"
                  class="obs-rule border-b"
                  :class="{ 'is-on': selected === place.lieu, 'is-hover': hovered === place.lieu }"
                >
                  <td class="obs-num obs-t3 py-2 pr-1 align-top text-xs">{{ i + 1 }}</td>
                  <th scope="row" class="py-0 pr-2 font-normal">
                    <button
                      type="button"
                      class="obs-place-button"
                      :aria-pressed="selected === place.lieu"
                      @click="select(place.lieu)"
                    >
                      <span class="obs-t1 font-medium">{{ place.nom }}</span>
                      <span v-if="place.confiance !== 'elevee'" class="obs-t3 block text-xs">
                        {{ cap(GEO_STATUS[place.confiance]) }}
                      </span>
                      <span class="obs-rank-track" aria-hidden="true">
                        <span
                          class="obs-rank-bar"
                          :style="{ width: `${(valueOf(place) / rankMax) * 100}%` }"
                        />
                      </span>
                    </button>
                  </th>
                  <td class="obs-num obs-t1 py-2 pr-2 text-right align-top">
                    {{ formatNumber(place.pirogues) }}
                  </td>
                  <td class="obs-num obs-t1 py-2 text-right align-top font-semibold">
                    {{ formatNumber(place.personnes) }}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="obs-t1 font-semibold">
                  <td />
                  <th scope="row" class="py-2 pr-2">
                    {{ cumul ? 'Total cumulé' : 'Total de la période' }}
                  </th>
                  <td class="obs-num py-2 pr-2 text-right">{{ formatNumber(scope.boats) }}</td>
                  <td class="obs-num py-2 text-right">{{ formatNumber(scope.persons) }}</td>
                </tr>
              </tfoot>
            </table>
          </template>

          <!-- Événements -->
          <template v-else>
            <template v-if="events.length">
              <div v-if="eventShown" class="obs-detail" aria-live="polite">
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  {{ NATURE[eventShown.lieu.nature].label }} · {{ eventShown.lieu.nom }}
                </p>
                <p class="obs-t1 mt-1 text-lg font-semibold">{{ eventShown.titre }}</p>
                <p class="obs-t2 mt-1 text-sm first-letter:uppercase">
                  {{ eventShown.dateLibelle ?? formatDate(eventShown.dateFait) }}
                </p>
                <dl v-if="eventShown.chiffres.length" class="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                  <div v-for="figureItem in eventShown.chiffres" :key="figureItem.libelle">
                    <dd class="obs-num obs-t1 text-lg font-semibold">
                      {{ figureItem.valeur === null ? 'Inconnu' : formatNumber(figureItem.valeur) }}
                    </dd>
                    <dt class="obs-t2 text-xs">{{ figureItem.libelle.toLowerCase() }}</dt>
                  </div>
                </dl>
                <p class="mt-3 text-sm">
                  <a :href="`#evenement-${eventShown.id}`" class="obs-link" @click="full = false">
                    Lire dans la chronologie
                  </a>
                </p>
              </div>
              <ul class="obs-rule border-t" :class="{ 'mt-6': eventShown }" aria-label="Événements">
                <li v-for="event in events" :key="event.id" class="obs-rule border-b">
                  <button
                    v-if="event.lieu.cle"
                    type="button"
                    class="obs-row"
                    :class="{ 'is-on': selected === event.id }"
                    :aria-pressed="selected === event.id"
                    @click="select(event.id)"
                  >
                    <span class="obs-t1 font-medium">{{ event.titre }}</span>
                    <span class="obs-t3 text-sm">
                      {{ formatDate(event.dateFait) }} · {{ NATURE[event.lieu.nature].label }} :
                      {{ event.lieu.nom }}
                    </span>
                  </button>
                  <a v-else :href="`#evenement-${event.id}`" class="obs-row" @click="full = false">
                    <span class="obs-t1 font-medium">{{ event.titre }}</span>
                    <span class="obs-t3 text-sm">
                      {{ formatDate(event.dateFait) }} · sans position publique fiable : non placé
                      sur la carte
                    </span>
                  </a>
                </li>
              </ul>
            </template>
            <div v-else class="obs-detail">
              <p class="obs-t1 text-lg font-semibold">Aucun événement n’est encore placé</p>
              <p class="obs-t2 mt-2 text-[15px] leading-relaxed">
                Un événement n’apparaît ici qu’après vérification par la rédaction, avec une date,
                des sources publiques et un lieu dont la nature est précisée : lieu de départ, lieu
                des dernières nouvelles, lieu de l’incident ou localité des personnes concernées.
              </p>
              <p class="mt-3 text-sm">
                <a href="#actualites" class="obs-link" @click="full = false">
                  Voir les actualités et la chronologie
                </a>
              </p>
            </div>
          </template>
        </div>
      </div>

      <template #method>
        <p v-if="view === 'departs'">
          Chaque lieu reprend la carte 1 du bulletin de l’OIM pour la période. Les valeurs sont des
          estimations de personnes à bord d’embarcations dont le départ a été signalé aux points
          focaux ; la couverture du littoral est partielle. Aucune part nationale (nationalités,
          hommes, femmes, enfants) n’est appliquée à un lieu.
        </p>
        <p v-if="view === 'departs'">
          Un lieu est placé au centre de la localité que des référentiels géographiques ouverts
          identifient sans ambiguïté. Quand la graphie du bulletin diffère ou qu’une seule source
          atteste la localité, le repère est en pointillé : « position probable ». Une localité non
          identifiée reste dans le classement, sans repère.
        </p>
        <p v-if="view === 'departs' && cumul">
          Le cumul additionne des bulletins aux périodes disjointes, issus du même dispositif. Un
          lieu cité sous deux graphies est réuni sous son nom normalisé.
        </p>
        <p v-if="view === 'route'">
          Les pays sont ceux que la source cite comme pays d’embarquement. Aucun volume par pays et
          aucun itinéraire ne sont publiés : les courbes sont un simple lien visuel entre un pays et
          la destination.
        </p>
        <p v-if="view === 'evenements'">
          Seuls les événements vérifiés par la rédaction sont placés, au centre d’une localité de
          référence. La forme du repère dit ce que désigne le lieu ; un lieu de résidence n’est
          jamais présenté comme un lieu de départ.
        </p>
      </template>
    </MigrationsFigure>
  </div>
</template>

<style scoped>
/* Plein écran : la carte et son panneau occupent la fenêtre, au-dessus de l'en-tête. */
.obs-explorer-shell.is-full {
  position: fixed;
  inset: 0;
  z-index: 60;
  overflow-y: auto;
  padding: max(1rem, env(safe-area-inset-top)) clamp(1rem, 3vw, 2.5rem) 2rem;
  background: var(--obs-surface);
  overscroll-behavior: contain;
}

.obs-explorer-shell.is-full .obs-explorer-map {
  max-height: calc(100dvh - 15rem);
}

@media (min-width: 1024px) {
  .obs-explorer-shell.is-full .obs-explorer-grid {
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  }
}

.obs-chip.is-tool {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.obs-coverage-bar {
  display: flex;
  height: 8px;
  gap: 2px;
}

.obs-coverage-bar span {
  min-width: 3px;
  border-radius: 2px;
}

.obs-coverage-bar .is-confirmed {
  background: var(--obs-map-mark);
}

.obs-coverage-bar .is-probable {
  background: repeating-linear-gradient(90deg, var(--obs-map-mark) 0 4px, transparent 4px 7px);
}

/* Gris : donnée non localisée. */
.obs-coverage-bar .is-unplaced {
  background: var(--obs-data-unknown);
}

.obs-rank-track {
  display: block;
  height: 3px;
  margin-top: 0.3rem;
  background: var(--obs-surface-2);
}

.obs-rank-bar {
  display: block;
  height: 100%;
  background: var(--obs-map-mark);
}

.obs-places tr.is-hover {
  background: var(--obs-surface-2);
}

.obs-legend-arc {
  display: block;
  width: 18px;
  height: 7px;
  border-top: 1.5px solid var(--obs-map-arc);
  border-radius: 50% 50% 0 0 / 100% 100% 0 0;
}

.obs-legend-circle.is-probable {
  stroke: var(--obs-ink);
  stroke-dasharray: 3 2.5;
}

.obs-legend-shape.is-triangle {
  background: none;
  width: 0;
  height: 0;
  border-right: 6px solid transparent;
  border-bottom: 10px solid var(--obs-map-mark);
  border-left: 6px solid transparent;
}

.obs-explorer-map {
  max-height: 34rem;
}

.obs-explorer-map.is-route {
  max-height: 30rem;
}

.obs-detail {
  padding: 1.1rem 1.25rem;
  border-radius: 6px;
  background: var(--obs-surface-2);
}

.obs-row {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  width: 100%;
  padding: 0.7rem 0.5rem 0.7rem 0.75rem;
  border-left: 2px solid transparent;
  text-align: left;
}

.obs-row:hover,
.obs-row.is-on {
  border-left-color: var(--obs-accent);
  background: var(--obs-surface-2);
}

.obs-places tr.is-on {
  background: var(--obs-surface-2);
}

.obs-place-button {
  display: block;
  width: 100%;
  padding: 0.55rem 0;
  text-align: left;
}

.obs-place-button:hover .obs-t1 {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.obs-legend-swatch {
  display: block;
  width: 14px;
  height: 10px;
  border: 1px solid var(--obs-map-border);
}

.obs-legend-swatch.is-cited {
  background: var(--obs-map-cited);
}

.obs-legend-swatch.is-focus {
  background: var(--obs-map-focus);
}

.obs-legend-swatch.is-islands {
  border-color: var(--obs-map-islands);
  background: var(--obs-map-islands);
}

.obs-legend-circle {
  fill: none;
  stroke: var(--obs-map-mark);
  stroke-width: 1.5;
}

.obs-legend-shape {
  display: block;
  width: 10px;
  height: 10px;
  background: var(--obs-map-mark);
}

.obs-legend-shape.is-circle {
  border-radius: 999px;
}

.obs-legend-shape.is-diamond {
  transform: rotate(45deg) scale(0.85);
}
</style>
