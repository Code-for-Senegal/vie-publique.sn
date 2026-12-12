<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { expandMonths, observationToRow, placeRows } from '#shared/migrations';
import { MIGRATIONS_MAP_VIEWS, type MigrationsMapView } from '~/config/migrations';
import type { MapPoint } from '~/components/Migrations/Map.vue';
import type { MigrationsDataRow, MigrationsEvent, MigrationsPlace } from '~~/types/migrations';

/**
 * Explorateur des territoires : UNE carte, trois vues locales.
 *
 *   - « Route atlantique » : pays d'embarquement cités et destination ;
 *   - « Départs au Sénégal » : lieux des cartes des bulletins OIM, par période ;
 *   - « Événements » : faits validés par la rédaction, s'ils ont une position
 *     publique fiable.
 *
 * Changer de vue, de période ou d'indicateur ne recharge rien et ne déplace pas
 * la page. Chaque vue a son équivalent en liste ou en tableau ; survol, clic et
 * clavier donnent la même information. Les chiffres nationaux ne sont jamais
 * appliqués à une localité : un lieu ne porte que ce que sa carte publie.
 */
const props = defineProps<{ events: MigrationsEvent[] }>();

const view = defineModel<MigrationsMapView>('view', { required: true });
const periodKey = defineModel<string>('period', { required: true });
const indicator = defineModel<'personnes' | 'pirogues'>('indicator', { required: true });
/** Lieu, pays ou événement sélectionné (vide = aucun). */
const selected = defineModel<string>('selected', { required: true });

const { snapshot, model } = useMigrationsData();
const { departures, embarkation, arrivals } = model;
const sourceById = new Map(snapshot.sources.map((s) => [s.id, s]));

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
const valueOf = (place: MigrationsPlace) =>
  indicator.value === 'personnes' ? place.personnes : place.pirogues;
const unitLabel = computed(() =>
  indicator.value === 'personnes' ? 'personnes estimées' : 'embarcations',
);

// Échelle commune à TOUTES les périodes : un cercle se compare d'une période à l'autre.
const R_MAX = 30;
const scaleMax = computed(() => Math.max(...departures.flatMap((d) => d.places.map(valueOf)), 1));
/** Cercle proportionnel EN SURFACE : le rayon suit la racine de la valeur. */
const radius = (value: number) => Math.max(4, R_MAX * Math.sqrt(value / scaleMax.value));

const placesSorted = computed(() =>
  [...departure.value.places].sort((a, b) => valueOf(b) - valueOf(a)),
);
const departurePoints = computed<MapPoint[]>(() =>
  departure.value.places
    .filter((p) => p.placement === 'place')
    .map((p) => ({
      id: p.lieu,
      label: p.nom,
      r: radius(valueOf(p)),
      description: `${p.nom} : ${formatNumber(p.personnes)} personnes estimées, ${formatNumber(p.pirogues)} embarcation${p.pirogues > 1 ? 's' : ''}, ${expandMonths(departure.value.periode).toLowerCase()}`,
    })),
);
const placeShown = computed(
  () => departure.value.places.find((p) => p.lieu === shown.value) ?? null,
);
const suspendedCount = computed(
  () => departure.value.places.filter((p) => p.placement === 'suspendu').length,
);
const legendValues = computed(() => {
  const max = scaleMax.value;
  const low = indicator.value === 'personnes' ? Math.max(50, Math.round(max / 4 / 50) * 50) : 1;
  return low >= max ? [max] : [low, max];
});
/** Événements validés rattachés à un lieu (jamais déduits du seul nom du lieu). */
const eventsAt = (key: string) => props.events.filter((e) => e.lieu.cle === key);

// ─── Vue « Événements » ───
const NATURE: Record<
  MigrationsEvent['lieu']['nature'],
  { label: string; shape: MapPoint['shape'] }
> = {
  depart: { label: 'Lieu de départ', shape: 'circle' },
  'dernieres-nouvelles': { label: 'Lieu des dernières nouvelles', shape: 'diamond' },
  incident: { label: 'Lieu de l’incident', shape: 'square' },
};
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
const eventPoints = computed<MapPoint[]>(() =>
  props.events
    .filter((e) => e.lieu.cle)
    .map((e) => ({
      id: e.id,
      place: e.lieu.cle!,
      label: e.lieu.nom,
      r: 8,
      shape: NATURE[e.lieu.nature].shape,
      description: `${e.titre}, ${formatDate(e.dateFait)}. ${NATURE[e.lieu.nature].label} : ${e.lieu.nom}`,
    })),
);
const eventShown = computed(() => props.events.find((e) => e.id === shown.value) ?? null);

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
    const map = snapshot.cartesOIM.periodes.find((p) => p.periode === departure.value.periode);
    return {
      title: `Départs signalés par lieu, ${expandMonths(departure.value.periode).toLowerCase()}`,
      periode: expandMonths(departure.value.periode),
      unite: 'personnes estimées ; embarcations',
      rows: map ? placeRows(map, snapshot.cartesOIM.repere) : [],
      csv: `observatoire-migrations-departs-par-lieu-${departure.value.key}`,
    };
  }
  return {
    title: 'Événements documentés',
    periode: props.events.length
      ? `${props.events.at(-1)!.dateFait.slice(0, 4)}–${props.events[0]!.dateFait.slice(0, 4)}`
      : 'aucun événement publié',
    unite: 'événements validés par la rédaction',
    rows: [] as MigrationsDataRow[],
    csv: 'observatoire-migrations-evenements',
  };
});
</script>

<template>
  <div>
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

    <!-- Choix propres à la vue « Départs » : période et indicateur -->
    <div v-if="view === 'departs'" class="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
      <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Période">
        <span class="obs-t3 mr-1 text-sm">Période</span>
        <button
          v-for="d in departures"
          :key="d.key"
          type="button"
          class="obs-chip is-small"
          :class="{ 'is-on': d.key === departure.key }"
          :aria-pressed="d.key === departure.key"
          @click="periodKey = d.key"
        >
          {{ expandMonths(d.periode) }}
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
      class="mt-8"
      :title="figure.title"
      :periode="figure.periode"
      :unite="figure.unite"
      :rows="figure.rows"
      :csv-name="figure.csv"
      :share-query="{
        vue: view,
        periode: view === 'departs' ? departure.key : '',
        indicateur: view === 'departs' && indicator === 'pirogues' ? 'pirogues' : '',
        lieu: selected,
      }"
    >
      <div class="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <!-- ── Carte ── -->
        <div class="min-w-0">
          <MigrationsMap
            v-if="view === 'route'"
            uid="obs-carte-route"
            view="route"
            class="obs-explorer-map is-route"
            title="Carte de la route atlantique vers les îles Canaries"
            :description="`Côte ouest-africaine, du sud de la Gambie au détroit de Gibraltar. Pays d’embarquement cités : ${embarkation?.countries.join(', ') ?? 'aucun'}. Destination : îles Canaries. La liste à côté de la carte donne les mêmes informations.`"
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
                ? `${departurePoints.length} lieux placés pour ${expandMonths(departure.periode).toLowerCase()}. Le tableau à côté de la carte liste tous les lieux, y compris ceux qui ne sont pas placés.`
                : `${eventPoints.length} événement(s) placé(s). La liste à côté de la carte donne les mêmes informations.`
            "
            :points="view === 'departs' ? departurePoints : eventPoints"
            :selected="selected || null"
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
              <span>La surface du cercle est proportionnelle à la valeur.</span>
            </template>
            <template v-else>
              <span v-for="(n, key) in NATURE" :key="key" class="flex items-center gap-1.5">
                <span class="obs-legend-shape" :class="`is-${n.shape}`" /> {{ n.label }}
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
            Fond de carte : Natural Earth<template v-if="view !== 'route'">
              ; régions du Sénégal. {{ snapshot.cartesOIM.attribution }}</template
            >. Aucun trajet n’est tracé : aucune source n’en publie.
          </p>
        </div>

        <!-- ── Panneau : détail + alternative en liste ou tableau ── -->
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
            <div class="obs-detail" aria-live="polite">
              <template v-if="placeShown">
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  Lieu de départ signalé · {{ expandMonths(departure.periode) }}
                </p>
                <p class="obs-t1 mt-1 text-lg font-semibold">{{ placeShown.nom }}</p>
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
                <p v-if="placeShown.note" class="obs-t2 mt-3 text-sm leading-relaxed">
                  {{ placeShown.note }}
                </p>
                <p v-if="placeShown.placement === 'suspendu'" class="obs-t2 mt-2 text-sm">
                  Ce lieu figure dans le tableau mais n’est pas placé sur la carte.
                </p>
                <p class="obs-t2 mt-3 text-sm">
                  Source :
                  <a
                    :href="sourceById.get(departure.idSource)?.url"
                    target="_blank"
                    rel="noopener"
                    class="obs-link"
                  >
                    {{ sourceById.get(departure.idSource)?.organisme }},
                    {{ sourceById.get(departure.idSource)?.publication
                    }}<span class="sr-only"> (nouvel onglet)</span>
                  </a>
                </p>
                <div class="obs-t2 mt-3 text-sm">
                  <template v-if="eventsAt(placeShown.lieu).length">
                    <p class="obs-t1 font-medium">Actualités vérifiées liées à ce lieu</p>
                    <ul class="mt-1 space-y-1">
                      <li v-for="event in eventsAt(placeShown.lieu)" :key="event.id">
                        <a :href="`#evenement-${event.id}`" class="obs-link">{{ event.titre }}</a>
                        · {{ formatDate(event.dateFait) }}
                      </li>
                    </ul>
                  </template>
                  <p v-else>Aucune actualité vérifiée n’est rattachée à ce lieu pour l’instant.</p>
                </div>
              </template>
              <template v-else>
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  Littoral sénégalais suivi · {{ expandMonths(departure.periode) }}
                </p>
                <p class="obs-t1 mt-1 text-lg font-semibold">
                  <span class="obs-num">{{ formatNumber(departure.persons ?? 0) }}</span> personnes
                  à bord de
                  <span class="obs-num">{{ formatNumber(departure.boats ?? 0) }}</span>
                  embarcations signalées
                </p>
                <p class="obs-t2 mt-2 text-[15px] leading-relaxed">
                  Répartition par lieu de départ signalé, telle que la donne la carte du bulletin de
                  l’OIM. Elle détaille le total de la période : elle ne s’y ajoute pas. Choisissez
                  un lieu sur la carte ou dans le tableau.
                </p>
              </template>
            </div>

            <table class="obs-places mt-6 w-full text-left text-sm">
              <caption class="sr-only">
                Lieux de départ signalés,
                {{
                  expandMonths(departure.periode)
                }}
              </caption>
              <thead>
                <tr class="obs-rule obs-t3 border-b text-xs">
                  <th scope="col" class="py-2 pr-2 font-medium">Lieu</th>
                  <th scope="col" class="py-2 pr-2 text-right font-medium">Embarcations</th>
                  <th scope="col" class="py-2 text-right font-medium">Personnes estimées</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="place in placesSorted"
                  :key="place.lieu"
                  class="obs-rule border-b"
                  :class="{ 'is-on': selected === place.lieu }"
                >
                  <th scope="row" class="py-0 pr-2 font-normal">
                    <button
                      type="button"
                      class="obs-place-button"
                      :aria-pressed="selected === place.lieu"
                      @click="select(place.lieu)"
                    >
                      <span class="obs-t1 font-medium">{{ place.nom }}</span>
                      <span v-if="place.placement === 'suspendu'" class="obs-t3 block text-xs">
                        non placé sur la carte : toponyme à confirmer
                      </span>
                    </button>
                  </th>
                  <td class="obs-num obs-t1 py-2 pr-2 text-right">
                    {{ formatNumber(place.pirogues) }}
                  </td>
                  <td class="obs-num obs-t1 py-2 text-right font-semibold">
                    {{ formatNumber(place.personnes) }}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="obs-t1 font-semibold">
                  <th scope="row" class="py-2 pr-2">Total de la période</th>
                  <td class="obs-num py-2 pr-2 text-right">
                    {{ formatNumber(departure.boats ?? 0) }}
                  </td>
                  <td class="obs-num py-2 text-right">
                    {{ formatNumber(departure.persons ?? 0) }}
                  </td>
                </tr>
              </tfoot>
            </table>
            <p v-if="suspendedCount" class="obs-t3 mt-2 text-xs leading-relaxed">
              {{ suspendedCount }} lieu{{ suspendedCount > 1 ? 'x' : '' }} sur
              {{ departure.places.length }}
              {{ suspendedCount > 1 ? 'ne sont pas placés' : 'n’est pas placé' }} sur la carte :
              leur localisation n’a pas pu être confirmée. Ils restent comptés dans le total.
            </p>
          </template>

          <!-- Événements -->
          <template v-else>
            <template v-if="events.length">
              <div v-if="eventShown" class="obs-detail" aria-live="polite">
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  {{ NATURE[eventShown.lieu.nature].label }} · {{ eventShown.lieu.nom }}
                </p>
                <p class="obs-t1 mt-1 text-lg font-semibold">{{ eventShown.titre }}</p>
                <p class="obs-t2 mt-1 text-sm">{{ formatDate(eventShown.dateFait) }}</p>
                <p v-if="eventShown.resume" class="obs-t2 mt-2 text-[15px] leading-relaxed">
                  {{ eventShown.resume }}
                </p>
                <p class="mt-3 text-sm">
                  <a :href="`#evenement-${eventShown.id}`" class="obs-link">
                    Voir dans la chronologie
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
                  <a v-else :href="`#evenement-${event.id}`" class="obs-row">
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
                Un événement n’apparaît ici qu’après validation par la rédaction, avec une date, des
                sources publiques et un lieu dont la nature est précisée : lieu de départ, lieu des
                dernières nouvelles ou lieu de l’incident. La collecte est en cours ; rien n’est
                placé à partir d’un simple nom de localité.
              </p>
              <p class="mt-3 text-sm">
                <a href="#actualites" class="obs-link">Voir les actualités et la chronologie</a>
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
          Un lieu n’est placé que si sa position est attestée par une source géographique ouverte.
          Sinon il reste dans le tableau, sans repère.
        </p>
        <p v-if="view === 'route'">
          Les pays sont ceux que la source cite comme pays d’embarquement. Aucun volume par pays et
          aucun itinéraire ne sont publiés : la carte n’en montre pas.
        </p>
        <p v-if="view === 'evenements'">
          Seuls les événements validés par la rédaction et dotés d’une position publique fiable sont
          placés. Les autres restent dans la chronologie.
        </p>
      </template>
    </MigrationsFigure>
  </div>
</template>

<style scoped>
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
