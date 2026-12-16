<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { shortStatPeriod } from '#shared/migrations-periods';
import {
  expandMonths,
  GEO_STATUS,
  observationToRow,
  placeRows,
  placesCoverage,
} from '#shared/migrations';
import mapJson from '~/assets/data/migrations/map.json';
import {
  MIGRATIONS_MAP_VIEWS,
  MIGRATIONS_PATHS,
  type MigrationsMapView,
} from '~/config/migrations';
import { useMigrationsPresenting } from '~/config/migrations';
import type { MapAnchor, MapPoint } from '~/components/Migrations/Map.vue';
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
 * La carte se zoome et se déplace (boutons, Ctrl + molette, deux doigts, clavier)
 * sans jamais retenir le défilement de la page ; en plein écran, les gestes sont
 * libres. Sur téléphone : sélecteur de vue collé sous l'en-tête le temps de la
 * section, listes déroulantes pour la période et l'indicateur, bascule Carte /
 * Classement, et fiche inférieure rétractable au toucher d'un repère.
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

const shell = ref<HTMLElement | null>(null);
const full = ref(false);

// ─── Carte : zoom, infobulle, fiche ───
const mapRef = ref<{
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  centerOn: (id: string, minScale?: number) => void;
} | null>(null);
const zoomScale = ref(1);
/** La carte est à son cadrage initial (resserré sur les repères présents). */
const atHome = ref(true);
/** Repère survolé ou atteint au clavier : position de l'infobulle dans la fenêtre. */
const tip = ref<MapAnchor | null>(null);
const onHover = (id: string | null, anchor: MapAnchor | null) => {
  hovered.value = id;
  tip.value = anchor;
};
const analytics = useMigrationsAnalytics();
const onZoom = (scale: number, home: boolean) => {
  // Un zoom ou un déplacement compte une seule fois par vue : jamais de mesure en continu.
  if (!home)
    analytics.trackOnce(`carte:${view.value}`, 'migrations_map_interaction', { view: view.value });
  zoomScale.value = scale;
  atHome.value = home;
  tip.value = null;
};
/** Téléphone : la carte OU sa liste (classement, événements, pays). */
const mobileMode = ref<'carte' | 'liste'>('carte');
/** Fiche inférieure du téléphone : repliée (l'essentiel) ou dépliée (tout le détail). */
const sheetOpen = ref(false);

/** Téléphone : la fiche inférieure ne doit pas recouvrir le repère qu'on vient de toucher. */
const keepMarkerVisible = async (id: string) => {
  // Après l'éventuel zoom automatique sur un amas (animation de 320 ms).
  await new Promise((resolve) => setTimeout(resolve, 380));
  const sheet = shell.value?.querySelector('.obs-detail.is-sheet');
  const hit = shell.value?.querySelector(`[data-hit="${CSS.escape(id)}"]`);
  if (!sheet || !hit || getComputedStyle(sheet).position !== 'fixed') return;
  const overlap = hit.getBoundingClientRect().bottom + 16 - sheet.getBoundingClientRect().top;
  if (overlap <= 0) return;
  const scroller = full.value ? shell.value! : window;
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  scroller.scrollBy({ top: overlap, behavior: smooth ? 'smooth' : 'auto' });
};
const select = (id: string) => {
  const chosen = selected.value !== id;
  selected.value = chosen ? id : '';
  sheetOpen.value = false;
  if (chosen) keepMarkerVisible(id);
};
/** Choix dans une liste : même sélection, et la carte se centre sur le repère. */
const selectFromList = async (id: string) => {
  // `selected` est un v-model : sa valeur locale ne change qu'au rendu suivant.
  const chosen = selected.value !== id;
  select(id);
  if (!chosen) return;
  mobileMode.value = 'carte';
  await nextTick();
  mapRef.value?.centerOn(id);
};
/** Ferme la fiche : la position de la carte et les filtres ne bougent pas. */
const closeSheet = () => {
  selected.value = '';
  hovered.value = null;
  sheetOpen.value = false;
};
const setView = (id: MigrationsMapView) => {
  if (view.value === id) return;
  // Départs et événements ne sont pas aux mêmes endroits : on repart de la vue d'ensemble.
  mapRef.value?.resetView();
  view.value = id;
  selected.value = '';
  hovered.value = null;
  tip.value = null;
};
// Changement de vue venu d'ailleurs (lien de la section 04, carte d'ouverture) : idem.
watch(view, () => {
  mapRef.value?.resetView();
  atHome.value = true;
});
const reset = () => {
  selected.value = '';
  hovered.value = null;
  mapRef.value?.resetView();
};

// La fiche inférieure ne flotte que tant que la carte est à l'écran.
const inView = ref(false);
let observer: IntersectionObserver | null = null;
const hideTip = () => (tip.value = null);
onMounted(() => {
  if (shell.value) {
    observer = new IntersectionObserver(([entry]) => (inView.value = !!entry?.isIntersecting));
    observer.observe(shell.value);
  }
  window.addEventListener('scroll', hideTip, { passive: true });
});

// Présentation : on repart de la vue d'ensemble, gestes libres comme en plein écran.
const presenting = useMigrationsPresenting();
watch(presenting, () => mapRef.value?.resetView());

// ─── Plein écran : la carte et son tableau occupent toute la fenêtre ───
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
  mapRef.value?.resetView();
  if (on) shell.value?.scrollTo({ top: 0 });
  else shell.value?.scrollIntoView({ block: 'nearest' });
  fullButton.value?.focus({ preventScroll: true });
});
onBeforeUnmount(() => {
  if (!import.meta.client) return;
  observer?.disconnect();
  window.removeEventListener('scroll', hideTip);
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
/** Liste déroulante du téléphone : une période, ou le cumul. */
const CUMUL = '__cumul';
const periodChoice = computed({
  get: () => (cumul.value ? CUMUL : departure.value.key),
  set: (key: string) => (key === CUMUL ? (cumul.value = true) : pickPeriod(key)),
});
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
const eventLink = useMigrationsEventLink();
/** Événement présenté : celui qu'on a choisi ou survolé, sinon le plus récent. */
const eventShown = computed(
  () => props.events.find((e) => e.id === shown.value) ?? props.events[0] ?? null,
);
/** À côté de la fiche : quatre autres événements au plus, la suite est sur la chronologie. */
const OTHER_EVENTS = 4;
const otherEvents = computed(() =>
  props.events.filter((e) => e.id !== eventShown.value?.id).slice(0, OTHER_EVENTS),
);
const naturesUsed = computed(() => [...new Set(props.events.map((e) => e.lieu.nature))]);

/** Région du fond de carte qui porte le lieu sélectionné. */
const regionShown = computed(() =>
  view.value === 'departs' && placeShown.value
    ? (mapPlaces[placeShown.value.lieu]?.region ?? null)
    : view.value === 'evenements' && eventShown.value?.lieu.cle
      ? (mapPlaces[eventShown.value.lieu.cle]?.region ?? null)
      : null,
);

// ─── Infobulle : nom, valeurs et période, selon ce que la vue connaît ───
const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n > 1 ? 's' : ''}`;
const tipContent = computed(() => {
  const id = tip.value?.id;
  if (!id) return null;
  if (view.value === 'departs') {
    const place = scope.value.places.find((p) => p.lieu === id);
    if (!place) return null;
    return {
      title: place.nom,
      lines: [
        `${plural(place.personnes, 'personne')} estimée${place.personnes > 1 ? 's' : ''}`,
        plural(place.pirogues, 'embarcation'),
      ],
      foot: `${scope.value.label}${place.confiance === 'elevee' ? '' : ' · position probable'}`,
    };
  }
  if (view.value === 'evenements') {
    const event = props.events.find((e) => e.id === id);
    if (!event) return null;
    return {
      title: event.lieu.nom,
      lines: [event.titre],
      foot: event.dateLibelle ?? formatDate(event.dateFait),
    };
  }
  const place = routePlaces.value.find((p) => p.id === id);
  return place ? { title: place.label, lines: [place.role], foot: '' } : null;
});
/** Au-dessus du repère ; en dessous s'il est trop près du haut de la fenêtre. */
const tipStyle = computed(() => {
  if (!tip.value) return undefined;
  const below = tip.value.y - tip.value.r < 150;
  return {
    left: `${tip.value.x}px`,
    top: `${below ? tip.value.y + tip.value.r + 10 : tip.value.y - tip.value.r - 10}px`,
    transform: below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
  };
});
const listLabel = computed(() =>
  view.value === 'departs' ? 'Classement' : view.value === 'evenements' ? 'Liste' : 'Pays',
);

// ─── Figure : titre, période, lignes (tableau, CSV, sources) ───
const figure = computed(() => {
  if (view.value === 'route') {
    return {
      title: 'La route atlantique vers les Canaries',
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
    <!-- Vues locales : des boutons, pas des onglets qui remplacent la page.
         Téléphone : barre compacte, collée sous l'en-tête le temps de la section. -->
    <div class="obs-explorer-bar">
      <div class="obs-segment" role="group" aria-label="Vue de la carte">
        <button
          v-for="v in MIGRATIONS_MAP_VIEWS"
          :key="v.id"
          type="button"
          :class="{ 'is-on': view === v.id }"
          :aria-pressed="view === v.id"
          @click="setView(v.id)"
        >
          <span class="sm:hidden">{{ v.short }}</span>
          <span class="hidden sm:inline">{{ v.label }}</span>
        </button>
      </div>
      <button
        ref="fullButton"
        type="button"
        class="obs-chip is-tool"
        :aria-pressed="full"
        :aria-label="full ? 'Quitter le plein écran' : 'Plein écran'"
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
        <span class="hidden sm:inline" aria-hidden="true">
          {{ full ? 'Quitter le plein écran' : 'Plein écran' }}
        </span>
      </button>
    </div>

    <!-- Choix propres à la vue « Départs » : période (ou cumul) et indicateur -->
    <template v-if="view === 'departs'">
      <!-- Téléphone : deux listes déroulantes sur une ligne -->
      <div class="obs-explorer-selects">
        <label class="obs-select">
          <span class="sr-only">Période</span>
          <select v-model="periodChoice">
            <option v-for="d in departures" :key="d.key" :value="d.key">
              {{ shortStatPeriod(d.periode) }}
            </option>
            <option v-if="placesCumul.periodes.length > 1" :value="CUMUL">
              Cumul des {{ placesCumul.periodes.length }} bulletins
            </option>
          </select>
        </label>
        <label class="obs-select">
          <span class="sr-only">Taille des cercles</span>
          <select v-model="indicator">
            <option value="personnes">Personnes</option>
            <option value="pirogues">Embarcations</option>
          </select>
        </label>
      </div>
      <div class="mt-4 hidden flex-wrap items-center gap-x-8 gap-y-3 sm:flex">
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
            {{ shortStatPeriod(d.periode) }}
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
    </template>

    <MigrationsFigure
      id="fig-carte"
      method="lieux"
      class="obs-explorer-figure mt-6 sm:mt-8"
      :compact-title="view === 'departs'"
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
      <!-- Téléphone et tablette : la carte ou sa liste, sans défilement entre les deux -->
      <div class="obs-segment is-wide mb-4" role="group" aria-label="Affichage">
        <button
          type="button"
          :class="{ 'is-on': mobileMode === 'carte' }"
          :aria-pressed="mobileMode === 'carte'"
          @click="mobileMode = 'carte'"
        >
          Carte
        </button>
        <button
          type="button"
          :class="{ 'is-on': mobileMode === 'liste' }"
          :aria-pressed="mobileMode === 'liste'"
          @click="mobileMode = 'liste'"
        >
          {{ listLabel }}
        </button>
      </div>

      <div
        class="obs-explorer-grid grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"
      >
        <!-- ── Carte ── -->
        <div
          class="obs-explorer-mapcol min-w-0"
          :class="{ 'max-lg:hidden': mobileMode === 'liste' }"
        >
          <div class="obs-map-frame">
            <MigrationsMap
              v-if="view === 'route'"
              ref="mapRef"
              uid="obs-carte-route"
              view="route"
              arcs
              :free="full || presenting"
              class="obs-explorer-map is-route"
              title="Carte de la route atlantique vers les îles Canaries"
              :description="`Côte ouest-africaine, du sud de la Gambie au détroit de Gibraltar. Pays d’embarquement cités : ${embarkation?.countries.join(', ') ?? 'aucun'}. Destination : îles Canaries. Les courbes sont schématiques. La liste à côté de la carte donne les mêmes informations.`"
              :cited="embarkation?.countries ?? []"
              :selected="selected || null"
              @select="select"
              @hover="onHover"
              @zoom="onZoom"
            />
            <MigrationsMap
              v-else
              ref="mapRef"
              uid="obs-carte-senegal"
              view="senegal"
              :free="full || presenting"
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
              :selected="
                selected || (view === 'evenements' ? (eventShown?.id ?? null) : null) || null
              "
              :region="regionShown"
              @select="select"
              @hover="onHover"
              @zoom="onZoom"
            />
            <!-- Zoom : boutons toujours disponibles (souris, toucher, clavier) -->
            <div class="obs-map-controls" role="group" aria-label="Zoom de la carte">
              <button type="button" aria-label="Zoomer" @click="mapRef?.zoomIn()">
                <UIcon name="i-heroicons-plus-20-solid" class="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Dézoomer"
                :disabled="zoomScale <= 1"
                @click="mapRef?.zoomOut()"
              >
                <UIcon name="i-heroicons-minus-20-solid" class="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Revenir à la vue d’ensemble"
                :disabled="atHome"
                @click="mapRef?.resetView()"
              >
                <UIcon name="i-heroicons-arrows-pointing-in-20-solid" class="h-5 w-5" />
              </button>
            </div>
          </div>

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
                  class="obs-legend-scale"
                  :viewBox="`0 0 ${legendValues.length * (R_MAX * 2 + 6)} ${R_MAX * 2 + 2}`"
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
              class="obs-accent obs-touch ml-auto font-medium disabled:opacity-40"
              :disabled="!selected && atHome"
              @click="reset"
            >
              Réinitialiser
            </button>
          </div>
          <p class="obs-explorer-hint obs-t3 mt-1 text-xs">
            Deux doigts pour zoomer et déplacer la carte.
          </p>
        </div>

        <!-- ── Panneau : synthèse ou fiche, précisions, liste ── -->
        <div class="obs-explorer-panel min-w-0">
          <!-- Route atlantique -->
          <template v-if="view === 'route'">
            <div
              class="obs-detail"
              :class="{
                'is-sheet': Boolean(selected) && inView,
                'is-open': sheetOpen,
                'max-lg:hidden': mobileMode === 'liste' && !selected,
              }"
              aria-live="polite"
            >
              <div v-if="selected" class="obs-sheet-tools">
                <button type="button" :aria-expanded="sheetOpen" @click="sheetOpen = !sheetOpen">
                  {{ sheetOpen ? 'Réduire' : 'Détails' }}
                </button>
                <button type="button" aria-label="Fermer la fiche" @click="closeSheet">
                  <UIcon name="i-heroicons-x-mark-20-solid" class="h-5 w-5" />
                </button>
              </div>
              <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                {{
                  routeShown ? routeShown.role : embarkation ? figure.periode : 'Route atlantique'
                }}
              </p>
              <p class="obs-t1 mt-1 text-lg font-semibold">
                {{ routeShown ? routeShown.label : 'De la côte ouest-africaine aux Canaries' }}
              </p>
              <p class="obs-sheet-more obs-t2 mt-2 text-[15px] leading-relaxed">
                <template v-if="routeShown">{{ routeShown.text }}</template>
                <template v-else-if="embarkation">
                  <span class="obs-num">{{ embarkation.countries.length }}</span> pays
                  d’embarquement cités par l’OIM.
                </template>
                <template v-else>La liste des pays d’embarquement n’est pas disponible.</template>
              </p>
            </div>
            <ul
              class="obs-rule mt-6 border-t"
              :class="{ 'max-lg:hidden': mobileMode === 'carte' }"
              aria-label="Pays et territoires de la carte"
            >
              <li v-for="place in routePlaces" :key="place.id" class="obs-rule border-b">
                <button
                  type="button"
                  class="obs-row"
                  :class="{ 'is-on': selected === place.id }"
                  :aria-pressed="selected === place.id"
                  @click="selectFromList(place.id)"
                >
                  <span class="obs-t1 font-medium">{{ place.label }}</span>
                  <span class="obs-t3 text-sm">{{ place.role }}</span>
                </button>
              </li>
            </ul>
          </template>

          <!-- Départs au Sénégal -->
          <template v-else-if="view === 'departs'">
            <!-- Synthèse de la période : trois valeurs, sans commentaire -->
            <div
              class="obs-detail"
              :class="{ 'lg:hidden': placeShown, 'max-lg:hidden': mobileMode === 'liste' }"
            >
              <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                {{ scope.label
                }}<template v-if="cumul">
                  · cumul de {{ placesCumul.periodes.length }} bulletins</template
                >
              </p>
              <dl class="obs-summary mt-2">
                <div>
                  <dd class="obs-num">{{ formatNumber(scope.persons) }}</dd>
                  <dt>
                    personne{{ scope.persons > 1 ? 's' : '' }} estimée{{
                      scope.persons > 1 ? 's' : ''
                    }}
                  </dt>
                </div>
                <div>
                  <dd class="obs-num">{{ formatNumber(scope.boats) }}</dd>
                  <dt>embarcation{{ scope.boats > 1 ? 's' : '' }}</dt>
                </div>
                <div>
                  <dd class="obs-num">{{ formatNumber(scope.places.length) }}</dd>
                  <dt>
                    localité{{ scope.places.length > 1 ? 's' : '' }} de départ signalée{{
                      scope.places.length > 1 ? 's' : ''
                    }}
                  </dt>
                </div>
              </dl>
            </div>

            <!-- Fiche de la localité : panneau à l'écran large, fiche inférieure au téléphone -->
            <div
              v-if="placeShown"
              class="obs-detail"
              :class="{ 'is-sheet': Boolean(selected) && inView, 'is-open': sheetOpen }"
              aria-live="polite"
            >
              <div v-if="selected" class="obs-sheet-tools">
                <button type="button" :aria-expanded="sheetOpen" @click="sheetOpen = !sheetOpen">
                  {{ sheetOpen ? 'Réduire' : 'Détails' }}
                </button>
                <button type="button" aria-label="Fermer la fiche" @click="closeSheet">
                  <UIcon name="i-heroicons-x-mark-20-solid" class="h-5 w-5" />
                </button>
              </div>
              <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                Lieu de départ signalé · {{ scope.label }}
              </p>
              <p class="obs-t1 mt-1 text-xl font-semibold">{{ placeShown.nom }}</p>
              <p v-if="placeShown.region" class="obs-sheet-more obs-t2 text-sm">
                Région de {{ placeShown.region
                }}<template v-if="placeShown.departement">
                  · département de {{ placeShown.departement }}</template
                ><template v-if="placeShown.commune">
                  · commune de {{ placeShown.commune }}</template
                >
              </p>
              <dl class="mt-3 grid grid-cols-2 gap-4">
                <div>
                  <dd class="obs-num obs-t1 text-2xl font-semibold">
                    {{ formatNumber(placeShown.personnes) }}
                  </dd>
                  <dt class="obs-t2 text-sm">
                    personne{{ placeShown.personnes > 1 ? 's' : '' }} estimée{{
                      placeShown.personnes > 1 ? 's' : ''
                    }}
                  </dt>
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
              <!-- Toujours visible : une position qui reste à confirmer -->
              <p
                v-if="placeShown.confiance !== 'elevee'"
                class="obs-t1 mt-3 flex items-center gap-1.5 text-sm font-medium"
              >
                <svg width="16" height="16" aria-hidden="true" class="shrink-0">
                  <circle cx="8" cy="8" r="6" class="obs-legend-circle is-probable" />
                </svg>
                {{ cap(GEO_STATUS[placeShown.confiance]) }}
              </p>

              <div class="obs-sheet-more">
                <div v-if="placeHistory.length > 1 || cumul" class="mt-3">
                  <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">Par bulletin</p>
                  <ul class="obs-t2 mt-1 space-y-0.5 text-sm">
                    <li v-for="h in placeHistory" :key="h.periode" class="obs-num">
                      {{ expandMonths(h.periode) }} : {{ formatNumber(h.personnes) }} personnes,
                      {{ formatNumber(h.pirogues) }} embarcation{{ h.pirogues > 1 ? 's' : '' }}
                    </li>
                  </ul>
                </div>

                <details
                  v-if="placeShown.note || placeShown.references.length"
                  class="obs-t2 mt-3 text-sm"
                >
                  <summary class="obs-accent cursor-pointer font-medium">
                    Précision de la localisation
                  </summary>
                  <p class="mt-1 leading-relaxed">
                    {{ cap(GEO_STATUS[placeShown.confiance]) }}.
                    {{ placeShown.note }}
                  </p>
                  <ul v-if="placeShown.references.length" class="mt-1 list-disc space-y-0.5 pl-5">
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
                <div
                  v-if="eventsAt(placeShown).length || portraitsAt(placeShown).length"
                  class="obs-t2 mt-3 text-sm"
                >
                  <p class="obs-t1 font-medium">Contenus vérifiés liés à ce lieu</p>
                  <ul class="mt-1 space-y-1">
                    <li v-for="event in eventsAt(placeShown)" :key="event.id">
                      <NuxtLink :to="eventLink(event.slug)" class="obs-link">
                        {{ event.titre }}
                      </NuxtLink>
                      · {{ formatDate(event.dateFait) }}
                    </li>
                    <li v-for="portrait in portraitsAt(placeShown)" :key="portrait.id">
                      <NuxtLink :to="portraitLink(portrait.slug)" class="obs-link">
                        {{ portrait.nomPublic }}
                      </NuxtLink>
                      · portrait
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <!-- Précision des localisations : le détail de la couverture, à la demande -->
            <details
              class="obs-precision mt-4"
              :class="{ 'max-lg:hidden': mobileMode === 'liste' }"
            >
              <summary>Précision des localisations</summary>
              <div
                class="obs-coverage-bar mt-3"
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
              <p class="obs-t2 mt-2 text-sm leading-relaxed">
                Un repère marque le centre d’une localité, pas un point d’embarquement.
                <MigrationsNavLink
                  :path="MIGRATIONS_PATHS.resources"
                  hash="methode-lieux"
                  class="obs-link"
                >
                  Comment les lieux sont situés
                </MigrationsNavLink>
              </p>
            </details>

            <!-- Classement des localités : même sélection que la carte -->
            <table
              class="obs-places mt-6 w-full text-left text-sm"
              :class="{ 'max-lg:hidden': mobileMode === 'carte' }"
            >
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
                      @click="selectFromList(place.lieu)"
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
              <div
                v-if="eventShown"
                class="obs-detail"
                :class="{
                  'is-sheet': Boolean(selected) && inView,
                  'is-open': sheetOpen,
                  'max-lg:hidden': mobileMode === 'liste' && !selected,
                }"
                aria-live="polite"
              >
                <div v-if="selected" class="obs-sheet-tools">
                  <button type="button" :aria-expanded="sheetOpen" @click="sheetOpen = !sheetOpen">
                    {{ sheetOpen ? 'Réduire' : 'Détails' }}
                  </button>
                  <button type="button" aria-label="Fermer la fiche" @click="closeSheet">
                    <UIcon name="i-heroicons-x-mark-20-solid" class="h-5 w-5" />
                  </button>
                </div>
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  {{ NATURE[eventShown.lieu.nature].label }} · {{ eventShown.lieu.nom }}
                </p>
                <p class="obs-t1 mt-1 text-lg font-semibold">{{ eventShown.titre }}</p>
                <p class="obs-t2 mt-1 text-sm first-letter:uppercase">
                  {{ eventShown.dateLibelle ?? formatDate(eventShown.dateFait) }}
                </p>
                <dl
                  v-if="eventShown.chiffres.length"
                  class="obs-sheet-more mt-3 flex flex-wrap gap-x-6 gap-y-2"
                >
                  <div v-for="figureItem in eventShown.chiffres" :key="figureItem.libelle">
                    <dd class="obs-num obs-t1 text-lg font-semibold">
                      {{ figureItem.valeur === null ? 'Inconnu' : formatNumber(figureItem.valeur) }}
                    </dd>
                    <dt class="obs-t2 text-xs">{{ figureItem.libelle.toLowerCase() }}</dt>
                  </div>
                </dl>
                <p class="mt-4 text-sm">
                  <NuxtLink :to="eventLink(eventShown.slug)" class="obs-link">
                    Lire la fiche de l’événement <span aria-hidden="true">→</span>
                  </NuxtLink>
                </p>
              </div>
              <div :class="{ 'max-lg:hidden': mobileMode === 'carte' }">
                <ul class="obs-rule mt-6 border-t" aria-label="Autres événements">
                  <li v-for="event in otherEvents" :key="event.id" class="obs-rule border-b">
                    <button
                      v-if="event.lieu.cle"
                      type="button"
                      class="obs-row"
                      :aria-pressed="false"
                      @click="selectFromList(event.id)"
                    >
                      <span class="obs-t1 font-medium">{{ event.titre }}</span>
                      <span class="obs-t3 text-sm">
                        {{ formatDate(event.dateFait) }} · {{ event.lieu.nom }}
                      </span>
                    </button>
                    <NuxtLink v-else :to="eventLink(event.slug)" class="obs-row">
                      <span class="obs-t1 font-medium">{{ event.titre }}</span>
                      <span class="obs-t3 text-sm">
                        {{ formatDate(event.dateFait) }} · {{ event.lieu.nom }} (non placé)
                      </span>
                    </NuxtLink>
                  </li>
                </ul>
                <p class="mt-5 text-sm">
                  <MigrationsNavLink :path="MIGRATIONS_PATHS.events" class="obs-link">
                    Voir toute la chronologie <span aria-hidden="true">→</span>
                  </MigrationsNavLink>
                </p>
              </div>
            </template>
            <p v-else class="obs-detail obs-t2 text-[15px]">
              Les premiers événements sont en cours de validation par la rédaction.
            </p>
          </template>

          <details class="obs-map-credits obs-t3 mt-4 text-xs leading-relaxed">
            <summary>Sources cartographiques</summary>
            Fond de carte : Natural Earth<template v-if="view !== 'route'">
              ; régions du Sénégal. {{ snapshot.cartesOIM.attribution }}</template
            >.
            <MigrationsNavLink
              :path="MIGRATIONS_PATHS.resources"
              hash="methode-lieux"
              class="obs-link"
            >
              Comment les lieux sont situés
            </MigrationsNavLink>
          </details>
        </div>
      </div>

      <template #method>
        <p v-if="view === 'departs'">
          Lieux de la carte 1 du bulletin de l’OIM : estimations de personnes à bord d’embarcations
          dont le départ a été signalé. La répartition par lieu détaille le total de la période :
          elle ne s’y ajoute pas. Un repère marque le centre d’une localité, pas un point
          d’embarquement ; en pointillé, la position reste à confirmer.
        </p>
        <p v-if="view === 'departs' && cumul">
          Le cumul additionne des bulletins aux périodes disjointes, établis avec la même méthode.
          Ce n’est ni un total annuel, ni le total des départs : la couverture du littoral reste
          partielle.
        </p>
        <p v-if="view === 'route'">
          Pays cités par la source comme pays d’embarquement. Les repères désignent des pays ; les
          courbes sont schématiques : ni itinéraire, ni volume par pays.
        </p>
        <p v-if="view === 'evenements'">
          Chaque événement est placé au centre de la localité concernée ; la forme du repère indique
          ce que désigne ce lieu.
        </p>
        <p>
          Le zoom est limité à l’échelle d’une localité : les positions servent à la statistique,
          pas à situer un point précis du littoral.
        </p>
      </template>
    </MigrationsFigure>

    <!-- Infobulle (souris et clavier) : le toucher ouvre la fiche -->
    <div v-if="tip && tipContent" class="obs-map-tip" :style="tipStyle" aria-hidden="true">
      <p class="font-semibold">{{ tipContent.title }}</p>
      <p v-for="line in tipContent.lines" :key="line" class="obs-num">{{ line }}</p>
      <p v-if="tipContent.foot" class="obs-map-tip-foot">{{ tipContent.foot }}</p>
    </div>
  </div>
</template>

<style scoped>
/* ── Barre des vues : compacte, collée sous l'en-tête le temps de la section ── */
.obs-explorer-bar {
  position: sticky;
  z-index: 30;
  top: 3.5rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: -0.75rem -1.25rem 0;
  padding: 0.75rem 1.25rem;
  background: var(--obs-surface);
}

.obs-explorer-shell.is-full .obs-explorer-bar {
  top: 0;
}

/* Sélecteur segmenté : un seul cadre, des choix d'égale largeur. */
.obs-segment {
  display: flex;
  min-width: 0;
  flex: 1;
  padding: 3px;
  border: 1px solid var(--obs-rule);
  border-radius: 999px;
}

.obs-segment button {
  min-width: 0;
  min-height: 2.25rem;
  flex: 1;
  padding: 0.3rem 0.5rem;
  border-radius: 999px;
  color: var(--obs-ink-2);
  font-size: 0.875rem;
  white-space: nowrap;
}

.obs-segment button:hover {
  color: var(--obs-ink);
}

.obs-segment button.is-on {
  background: var(--obs-accent);
  color: var(--obs-on-accent);
  font-weight: 600;
}

.obs-segment.is-wide {
  max-width: 22rem;
}

.obs-chip.is-tool {
  flex: none;
  min-width: 2.75rem;
  min-height: 2.75rem;
  justify-content: center;
}

@media (min-width: 640px) {
  .obs-explorer-bar {
    justify-content: space-between;
    margin-inline: -2.5rem;
    padding-inline: 2.5rem;
  }

  .obs-segment:not(.is-wide) {
    flex: none;
  }

  .obs-segment:not(.is-wide) button {
    flex: none;
    padding-inline: 1rem;
  }

  .obs-chip.is-tool {
    min-height: 0;
  }
}

/* Écran large : la page offre déjà la place, la barre reste à sa place. */
@media (min-width: 1024px) {
  .obs-explorer-shell:not(.is-full) .obs-explorer-bar {
    position: static;
  }

  .obs-segment.is-wide {
    display: none;
  }
}

/* Téléphone : période et indicateur en listes déroulantes, sur une ligne. */
.obs-explorer-selects {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 0.5rem;
  margin-top: 0.25rem;
}

@media (min-width: 640px) {
  .obs-explorer-selects {
    display: none;
  }
}

.obs-select {
  position: relative;
  display: block;
}

.obs-select select {
  width: 100%;
  min-height: 2.75rem;
  padding: 0.4rem 2rem 0.4rem 0.85rem;
  border: 1px solid var(--obs-rule);
  border-radius: 999px;
  background: var(--obs-surface);
  color: var(--obs-ink);
  font-size: 0.9375rem;
  text-overflow: ellipsis;
  appearance: none;
}

.obs-select::after {
  position: absolute;
  top: 50%;
  right: 0.95rem;
  width: 0.5rem;
  height: 0.5rem;
  border-right: 1.5px solid var(--obs-ink-2);
  border-bottom: 1.5px solid var(--obs-ink-2);
  content: '';
  pointer-events: none;
  transform: translateY(-70%) rotate(45deg);
}

/* ── Carte et commandes de zoom ── */
.obs-map-frame {
  position: relative;
}

.obs-explorer-map {
  max-height: 34rem;
}

.obs-explorer-map.is-route {
  max-height: 30rem;
}

.obs-map-controls {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--obs-rule);
  border-radius: 8px;
  background: var(--obs-surface);
}

.obs-map-controls button {
  display: flex;
  width: 2.5rem;
  height: 2.5rem;
  align-items: center;
  justify-content: center;
  color: var(--obs-ink);
}

.obs-map-controls button + button {
  border-top: 1px solid var(--obs-rule);
}

.obs-map-controls button:hover:not(:disabled) {
  background: var(--obs-surface-2);
}

.obs-map-controls button:disabled {
  color: var(--obs-ink-3);
  opacity: 0.5;
}

@media (pointer: coarse) {
  .obs-map-controls button {
    width: 2.75rem;
    height: 2.75rem;
  }
}

/* Rappel des gestes : seulement au toucher, et pas en plein écran (gestes libres). */
.obs-explorer-hint {
  display: none;
}

@media (pointer: coarse) {
  .obs-explorer-shell:not(.is-full) .obs-explorer-hint {
    display: block;
  }
}

@media (max-width: 639px) {
  .obs-legend-scale {
    width: auto;
    height: 2.25rem;
  }
}

/* ── Infobulle des repères ── */
.obs-map-tip {
  position: fixed;
  z-index: 110;
  max-width: 16rem;
  padding: 0.5rem 0.7rem;
  border-radius: 6px;
  background: #ffffff;
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.28);
  color: #102532;
  font-size: 0.8125rem;
  line-height: 1.4;
  pointer-events: none;
}

.obs-map-tip-foot {
  margin-top: 0.15rem;
  color: #5f717b;
  font-size: 0.75rem;
}

:global(html.obs-presenting .obs-map-tip) {
  visibility: visible;
}

/* ── Synthèse : trois valeurs ── */
.obs-summary > div {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding-block: 0.15rem;
}

.obs-summary dd {
  color: var(--obs-ink);
  font-size: 1.375rem;
  font-weight: 600;
  line-height: 1.25;
}

.obs-summary dt {
  color: var(--obs-ink-2);
  font-size: 0.9375rem;
}

/* Téléphone : les trois valeurs sur une ligne, le libellé sous le chiffre. */
@media (max-width: 639px) {
  .obs-summary {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.75rem;
  }

  .obs-summary > div {
    display: block;
    padding-block: 0;
  }

  .obs-summary dt {
    margin-top: 0.15rem;
    font-size: 0.8125rem;
    line-height: 1.3;
  }
}

.obs-precision summary,
.obs-map-credits summary {
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.obs-precision summary {
  color: var(--obs-ink-2);
  font-size: 0.875rem;
}

/* ── Fiche : panneau à l'écran large, fiche inférieure rétractable en dessous ── */
.obs-sheet-tools {
  display: none;
}

@media (max-width: 1023px) {
  .obs-detail.is-sheet {
    position: fixed;
    z-index: 70;
    right: 0;
    bottom: 0;
    left: 0;
    max-height: 70vh;
    max-height: 70dvh;
    overflow-y: auto;
    padding: 0.9rem 1.25rem calc(1rem + env(safe-area-inset-bottom));
    border-top: 1px solid var(--obs-rule);
    border-radius: 14px 14px 0 0;
    background: var(--obs-surface-2);
    box-shadow: 0 -10px 30px rgb(0 0 0 / 0.35);
    overscroll-behavior: contain;
  }

  .obs-detail.is-sheet .obs-sheet-tools {
    display: flex;
    float: right;
    align-items: center;
    gap: 0.25rem;
    margin: -0.35rem -0.5rem 0 0.75rem;
  }

  .obs-sheet-tools button {
    display: inline-flex;
    min-width: 2.75rem;
    min-height: 2.75rem;
    align-items: center;
    justify-content: center;
    padding-inline: 0.6rem;
    border-radius: 999px;
    color: var(--obs-accent);
    font-size: 0.875rem;
    font-weight: 500;
  }

  .obs-detail.is-sheet:not(.is-open) .obs-sheet-more {
    display: none;
  }
}

/* ── Plein écran : la carte et son panneau occupent la fenêtre, au-dessus de l'en-tête ── */
.obs-explorer-shell.is-full {
  position: fixed;
  inset: 0;
  z-index: 60;
  overflow-y: auto;
  padding: max(0.75rem, env(safe-area-inset-top)) clamp(1.25rem, 3vw, 2.5rem) 1.25rem;
  background: var(--obs-surface);
  overscroll-behavior: contain;
}

.obs-explorer-shell.is-full .obs-explorer-bar {
  margin: 0 calc(-1 * clamp(1.25rem, 3vw, 2.5rem));
  padding-inline: clamp(1.25rem, 3vw, 2.5rem);
}

.obs-explorer-shell.is-full .obs-explorer-map {
  max-height: calc(100vh - 16rem);
  max-height: calc(100dvh - 16rem);
}

/* Projecteur 16:9 : tout tient dans la fenêtre. La carte prend la hauteur
   disponible ; seul le panneau défile s'il est plus long (classement du cumul). */
@media (min-width: 1024px) {
  .obs-explorer-shell.is-full {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .obs-explorer-shell.is-full :deep(.obs-explorer-figure) {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    margin-top: 1rem;
  }

  .obs-explorer-shell.is-full .obs-explorer-grid {
    min-height: 0;
    flex: 1;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
  }

  .obs-explorer-shell.is-full .obs-explorer-mapcol {
    display: flex;
    min-height: 0;
    flex-direction: column;
  }

  .obs-explorer-shell.is-full .obs-map-frame {
    min-height: 0;
    flex: 1;
  }

  .obs-explorer-shell.is-full .obs-explorer-map {
    height: 100%;
    max-height: none;
  }

  .obs-explorer-shell.is-full .obs-explorer-panel {
    min-height: 0;
    overflow-y: auto;
    padding-right: 0.5rem;
  }

  .obs-explorer-shell.is-full .obs-places {
    margin-top: 0.75rem;
  }

  .obs-explorer-shell.is-full .obs-place-button {
    padding-block: 0.4rem;
  }

  .obs-explorer-shell.is-full :is(.obs-precision, .obs-map-credits) {
    margin-top: 0.6rem;
  }
}

/* Mode présentation : la carte et son classement forment la figure la plus haute de
   la page ; elle est agrandie d'un cran de moins que les autres pour tenir, sans
   défilement, sur un projecteur 16:9 (1366 × 768 comme 1920 × 1080). */
:global(html.obs-presenting #fig-carte.is-presented) {
  --obs-present-zoom: 1;

  /* Une marge décalerait la figure, qui occupe alors toute la fenêtre. */
  margin: 0;
  zoom: 1;

  /* La barre de présentation n'est pas agrandie : le retrait bas se rapporte à elle. */
  bottom: calc(3.5rem / var(--obs-present-zoom, 1));
}

@media (min-width: 1600px) and (min-height: 850px) {
  :global(html.obs-presenting #fig-carte.is-presented) {
    --obs-present-zoom: 1.25;

    zoom: 1.25;
  }
}

@media (min-width: 2200px) and (min-height: 1200px) {
  :global(html.obs-presenting #fig-carte.is-presented) {
    --obs-present-zoom: 1.5;

    zoom: 1.5;
  }
}

:global(html.obs-presenting .is-presented .obs-explorer-map) {
  max-height: calc((100vh - 3.5rem) / var(--obs-present-zoom, 1) - 19rem);
  max-height: calc((100dvh - 3.5rem) / var(--obs-present-zoom, 1) - 19rem);
}

/* Le classement cumulé compte plus de lignes que la carte n'est haute : c'est lui qui
   défile, pas la figure projetée. */
@media (min-width: 1024px) {
  :global(html.obs-presenting .is-presented .obs-explorer-panel) {
    max-height: calc((100vh - 3.5rem) / var(--obs-present-zoom, 1) - 12.5rem);
    max-height: calc((100dvh - 3.5rem) / var(--obs-present-zoom, 1) - 12.5rem);
    overflow-y: auto;
    padding-right: 0.5rem;
  }

  :global(html.obs-presenting .is-presented .obs-place-button) {
    padding-block: 0.4rem;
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
