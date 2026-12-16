<script setup lang="ts">
import { formatNumber } from '#shared/format';
import {
  changePct,
  expandMonths,
  frontexRows,
  latestTollPeriod,
  monthSpanLabel,
  observationToRow,
} from '#shared/migrations';
import { countryCodeOf } from '#shared/migrations-countries';
import { buildDashboardDataset, buildMigrationsBreadcrumb } from '#shared/migrations-seo';
import {
  monthRangeLabel,
  reportStatusLabel,
  shortStatPeriod,
  yearEndCaveat,
} from '#shared/migrations-periods';
import {
  MIGRATIONS_LEGACY_ANCHORS,
  MIGRATIONS_HERO_FALLBACK,
  MIGRATIONS_LEGACY_FIGURES,
  MIGRATIONS_NAME,
  MIGRATIONS_SPATIAL_COVERAGE,
  MIGRATIONS_MAP_DEFAULT_VIEW,
  MIGRATIONS_MAP_VIEWS,
  MIGRATIONS_PATHS,
  MIGRATIONS_SECTIONS,
  type MigrationsMapView,
  useMigrationsCompat,
  useMigrationsPresenting,
} from '~/config/migrations';
import photosJson from '~/assets/data/migrations/photos.json';
import type { BarRow } from '~/components/Migrations/BarRows.vue';
import type { TollShareRow } from '~/components/Migrations/TollShare.vue';
import type {
  MigrationsDataRow,
  MigrationsPhoto,
  MigrationsRelatedContent,
  MigrationsRelatedItem,
  MigrationsValue,
} from '~~/types/migrations';

/**
 * Tableau de bord de l'Observatoire des migrations : sept sections en défilement
 * continu, centrées sur les données. La bibliothèque documentaire, le catalogue
 * des sources, la méthodologie et le glossaire vivent sur `/migrations/ressources` ;
 * l'annuaire des portraits sur `/migrations/visages`.
 */
// Layout propre à l'Observatoire ; page forcée en clair, même si le système est sombre.
definePageMeta({ layout: 'migrations', colorMode: 'light' });

const route = useRoute();
const { snapshot, model } = useMigrationsData();
const { arrivals, toll, departures, sexAge, operations, embarkation, frontex } = model;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const signedPct = (pct: number) => `${pct < 0 ? '−' : '+'}${Math.abs(Math.round(pct))} %`;
/** Une décimale, pour les évolutions citées comme chiffre clé. */
const signedPct1 = (pct: number) =>
  `${pct < 0 ? '−' : '+'}${Math.abs(pct).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
const absPct = (pct: number) => `${Math.abs(Math.round(pct))} %`;
const rowsOf = (...values: (MigrationsValue | null | undefined)[]): MigrationsDataRow[] =>
  values.filter((v): v is MigrationsValue => Boolean(v)).map((v) => observationToRow(v.obs));
// Filtres locaux : lus dans l'URL de façon SYNCHRONE (rendu serveur correct sur un
// lien partagé), puis gardés en mémoire. Un clic ne touche ni l'URL ni l'historique.
const queryValue = (key: string) => {
  const raw = route.query[key];
  return typeof raw === 'string' ? raw : null;
};
const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : null;

const consolidation = formatDate(`${model.dateConsolidation}T00:00:00Z`);

// ─── Contenus éditoriaux : événements et portraits ───────────────────────────

// Validés (fichiers versionnés) ou, en développement avec `?demo=1`, fictifs.
// Portraits : une sélection de quatre — l'annuaire a sa propre page. Événements :
// les fiches validées ; sur le serveur de développement, les brouillons en plus.
const { events, drafts, portraits, demo, priv } = await useMigrationsEditorial();

/** Photographies éditoriales validées, par emplacement (`null` = rien n'est rendu). */
const photos = photosJson.emplacements as Record<string, MigrationsPhoto | null>;

// ─── 01 · Ouverture ──────────────────────────────────────────────────────────

const latestToll = toll.filter((t) => !t.partial && t.atlantic).at(-1) ?? null;
const lastDeparture = departures.at(-1) ?? null;

// Chiffres clés : période au choix (paramètre d'URL `chiffres`). Par défaut, la plus
// récente. Chaque chiffre garde sa période et sa source : rien n'est aligné de force.
const { headlines } = model;
const initialHeadline = queryValue('chiffres');
const headlineKey = ref(
  headlines.some((h) => h.key === initialHeadline) ? initialHeadline! : (headlines[0]?.key ?? ''),
);
const headline = computed(() => headlines.find((h) => h.key === headlineKey.value) ?? headlines[0]);
/** Année aux chiffres provisoires : rappelée près de la date de mise à jour sur petit écran. */
const provisionalYear = headlines.find((h) => h.provisional)?.year ?? null;

/** Base de comparaison de l'évolution (« Par rapport à janvier – novembre 2025 »). */
const headlineBasis = computed(() => {
  const h = headline.value;
  if (!h?.change) return '';
  return h.provisional && arrivals.partial
    ? `Par rapport à ${monthSpanLabel(arrivals.partial.rangeLabel)} ${h.year - 1}`
    : `Par rapport à ${h.year - 1}`;
});

/** Ouverture : carte recadrée sur la côte (même projection, mêmes positions). */
const HERO_FRAME = '130 70 590 590';
// Carte de l'ouverture : le survol nomme le pays, le clic ouvre la carte détaillée.
const heroHover = ref<string | null>(null);
const heroNote = ref(false);
const heroPlaceLabel = computed(() => {
  if (!heroHover.value) return null;
  if (heroHover.value === 'canaries') return 'Îles Canaries · destination';
  const country = embarkation?.countries.find(
    (label) =>
      label
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') === heroHover.value,
  );
  return country ? `${country} · pays d’embarquement cité par l’OIM` : null;
});

// ─── 02 · Arrivées ───────────────────────────────────────────────────────────

const arrivalsTitle =
  arrivals.latest && arrivals.previous && arrivals.changePct !== null
    ? `En ${arrivals.latest.year}, les arrivées aux Canaries ont ${arrivals.changePct < 0 ? 'diminué' : 'augmenté'} de ${absPct(arrivals.changePct)} par rapport à ${arrivals.previous.year}`
    : 'Arrivées par la mer aux îles Canaries';

/** Cumul à date égale : une série (personnes ou embarcations), ses deux années, son évolution. */
const partialSeries = (values: { year: number; value: number; obs: MigrationsValue['obs'] }[]) => {
  const last = values.at(-1);
  const prev = values.at(-2);
  return last && prev ? { last, prev, pct: changePct(last.value, prev.value), values } : null;
};
const partialPersonsSeries = arrivals.partial ? partialSeries(arrivals.partial.persons) : null;
const partialBoatsSeries = arrivals.partial ? partialSeries(arrivals.partial.boats) : null;
const partialSpan = arrivals.partial ? monthSpanLabel(arrivals.partial.rangeLabel) : '';

const yearBars = (values: { year: number; value: number }[]): BarRow[] =>
  values.map((v, i) => ({
    label: String(v.year),
    value: v.value,
    tone: i === values.length - 1 ? 'strong' : 'soft',
  }));

// Les Sénégalais sur la route des Canaries : détections Frontex (série mensuelle).
const RECENT_LINES = 3;
const RECENT_MATRIX = 4;
const frontexLineYears = frontex.years.slice(-RECENT_LINES);
const frontexLatest = frontex.years.at(-1) ?? null;
const frontexUnit = snapshot.frontex.unite;
/** Deux dernières années ENTIÈRES : les seules dont on compare les totaux. */
const frontexFull = frontex.years.filter((y) => y.complete).slice(-2);
const frontexChange =
  frontexFull.length === 2 ? changePct(frontexFull[1]!.total, frontexFull[0]!.total) : null;
/** Année en cours, incomplète : son total est donné sans évolution. */
const frontexCurrent = frontexLatest && !frontexLatest.complete ? frontexLatest : null;
const frontexCurrentLabel = frontexCurrent
  ? `Janvier – ${frontex.lastMonthLabel} · Provisoire`
  : '';

// Une seule visualisation à la fois (paramètre d'URL `serie`).

const FRONTEX_VIEWS = [
  { id: 'courbe', label: 'Courbe' },
  { id: 'chaleur', label: 'Carte thermique' },
  { id: 'tableau', label: 'Tableau' },
] as const;
type FrontexView = (typeof FRONTEX_VIEWS)[number]['id'];
const initialSerie = queryValue('serie');
const showHistory = ref(queryValue('historique') === '1');
const frontexView = ref<FrontexView>(
  FRONTEX_VIEWS.some((v) => v.id === initialSerie)
    ? (initialSerie as FrontexView)
    : showHistory.value
      ? 'chaleur'
      : 'courbe',
);
const frontexMatrixYears = computed(() =>
  [...(showHistory.value ? frontex.years : frontex.years.slice(-RECENT_MATRIX))].reverse(),
);
/** Années de la vue affichée : elles alimentent aussi le tableau de données et le CSV. */
const frontexShownYears = computed(() =>
  frontexView.value === 'chaleur' ? [...frontexMatrixYears.value].reverse() : frontexLineYears,
);
const frontexRowsOf = (years: { year: number }[]) =>
  years.flatMap((y) => frontexRows(snapshot, y.year));

const senegaleseRows: MigrationsDataRow[] = model.senegalese.flatMap((y) => [
  ...rowsOf(y.cilmi),
  ...frontexRows(snapshot, y.year),
]);
/** Années du tableau CILMI / Frontex, de la plus ancienne à la plus récente. */
const senegaleseYears = [...model.senegalese].sort((a, b) => a.year - b.year);

// ─── 03 · Bilan humain ───────────────────────────────────────────────────────

const tollAnnual = toll.filter((t) => !t.partial);
/** Bilans annuels de la route atlantique : la seule série du graphique d'évolution. */
const tollAnnualAtlantic = tollAnnual.filter((t) => t.atlantic);
/** « Les bilans 2024 et 2025 sont arrêtés au 15 décembre. » — si les périodes diffèrent. */
const tollCaveat = yearEndCaveat(tollAnnualAtlantic.map((t) => t.period));
const tollRows = (periods: typeof toll) => periods.flatMap((t) => rowsOf(t.total, t.atlantic));
/** Bilan mis en avant : le plus récent par période couverte, annuel ou non. */
const leadToll = latestTollPeriod(toll);
/** « Janvier – mai 2026 · Bilan provisoire » ou « Bilan annuel 2025 » : jamais l'un pour l'autre. */
const leadTollKicker = leadToll
  ? leadToll.partial
    ? `${monthRangeLabel(leadToll.period)} · ${reportStatusLabel(leadToll.period)}`
    : reportStatusLabel(leadToll.period)
  : '';
const sourceGroup = (id: string) => snapshot.sources.find((s) => s.id === id)?.groupe ?? '';
/** Part de la route atlantique dans le dernier bilan ANNUEL (jamais un bilan partiel). */
const tollShare =
  latestToll?.atlantic && latestToll.total
    ? Math.round((latestToll.atlantic.value / latestToll.total.value) * 100)
    : null;
/** Répartition par bilan : les annuels, puis le bilan intermédiaire, dit comme tel. */
const tollShareRows: TollShareRow[] = toll
  .filter((t) => t.atlantic && t.total && t.others !== null)
  .map((t) => ({
    key: t.periode,
    label: t.shortLabel,
    status: t.partial ? reportStatusLabel(t.period).toLowerCase() : undefined,
    atlantic: t.atlantic!.value,
    others: t.others!,
    total: t.total!.value,
    coverage: cap(t.label),
    partial: t.partial,
  }));

// ─── 04 · Qui part du Sénégal ? — sélecteur LOCAL de période ─────────────────

// Une seule période choisie pour toute la page : elle pilote aussi la carte des départs.
const initialPeriod = queryValue('periode');
const periodKeySelected = ref(
  departures.some((d) => d.key === initialPeriod) ? initialPeriod! : (lastDeparture?.key ?? ''),
);
const departure = computed(
  () => departures.find((d) => d.key === periodKeySelected.value) ?? lastDeparture,
);
const nationalityBars = computed<BarRow[]>(() =>
  (departure.value?.nationalities ?? []).map((n) => ({
    label: n.label,
    value: n.value,
    tone: n.unknown ? 'unknown' : 'strong',
    // Drapeau pour une nationalité identifiée ; jamais pour « non renseignée ».
    flag: n.unknown ? null : countryCodeOf(n.label),
  })),
);
/** Source du bulletin de la période choisie (mention sous les indicateurs). */
const departureSource = computed(
  () => snapshot.sources.find((s) => s.id === departure.value?.idSource) ?? null,
);
/** Part des ressortissants sénégalais, si le bulletin de la période la publie. */
const senegaleseShare = computed(
  () => departure.value?.nationalities.find((n) => /sénégal/i.test(n.label))?.value ?? null,
);
/**
 * Hommes, femmes, enfants : « Répartition » (la période choisie, comme les
 * nationalités) ou « Évolution » (toutes les périodes, en barres empilées).
 */
const profileMode = ref<'repartition' | 'evolution'>(
  queryValue('profil') === 'evolution' ? 'evolution' : 'repartition',
);
const sexAgeCurrent = computed(
  () => sexAge.find((p) => p.periode === departure.value?.periode) ?? null,
);
const sexAgeShown = computed(() =>
  profileMode.value === 'evolution' ? sexAge : sexAgeCurrent.value ? [sexAgeCurrent.value] : [],
);
const departureBars = (pick: 'persons' | 'boats'): BarRow[] =>
  departures
    .filter((d) => d[pick] !== null)
    .map((d) => ({
      label: shortStatPeriod(d.periode),
      value: d[pick]!,
      tone: d.key === periodKeySelected.value ? 'strong' : 'soft',
    }));

// ─── 05 · La carte des départs et des événements ───────────────────────────────────────────

const initialView = queryValue('vue');
const mapView = ref<MigrationsMapView>(
  MIGRATIONS_MAP_VIEWS.some((v) => v.id === initialView)
    ? (initialView as MigrationsMapView)
    : MIGRATIONS_MAP_DEFAULT_VIEW,
);
const mapIndicator = ref<'personnes' | 'pirogues'>(
  queryValue('indicateur') === 'pirogues' ? 'pirogues' : 'personnes',
);
const mapSelected = ref(queryValue('lieu') ?? '');
/**
 * Arrivée naturelle (défilement, menu) : le cumul des bulletins compatibles, qui
 * montre tous les territoires documentés. Un lien qui porte une période
 * (`periode=…`, lien partagé ou bouton de la section 04) ouvre cette période.
 */
const mapCumul = ref(
  queryValue('cumul') === '1' ||
    (queryValue('cumul') === null &&
      queryValue('periode') === null &&
      model.placesCumul.periodes.length > 1),
);

/** « Voir les départs au Sénégal » / « Voir sur la carte » : l'ancre fait défiler, on règle la vue. */
const showDepartures = () => {
  mapView.value = 'departs';
  mapCumul.value = false;
  mapSelected.value = '';
};
/** Clic sur un pays de la carte d'ouverture : même pays, dans la carte détaillée. */
/** Description de la carte de l'ouverture : lue sur la carte comme sur son image de secours. */
const heroMapSummary = computed(
  () =>
    `Le Sénégal est mis en évidence. Pays d’embarquement cités par l’OIM : ${embarkation?.countries.join(', ') ?? 'non disponibles'}. Destination : îles Canaries. Les courbes sont schématiques.`,
);
const openRoutePlace = (id: string) => {
  mapView.value = 'route';
  mapSelected.value = id;
  window.location.hash = 'carte';
};

// ─── 06 · Actualités et chronologie ──────────────────────────────────────────

// Directus en lecture seule. Un échec ne casse rien : le bloc est simplement omis.
// Seuls les articles voyagent dans la page : les documents liés sont sur Ressources.
const { data: articles } = await useAsyncData<MigrationsRelatedItem[]>(
  'migrations-articles',
  () => $fetch<MigrationsRelatedContent>('/api/migrations/ressources').then((r) => r.articles),
  { default: () => [] },
);
/** Trois articles illustrés en tête de rubrique ; les suivants en brèves. */
const leadArticles = computed(() => articles.value.slice(0, 3));
/** Le tableau de bord montre les cinq événements les plus récents. */
const EVENTS_ON_DASHBOARD = 5;
const latestEvents = events.slice(0, EVENTS_ON_DASHBOARD);

// ─── 07 · Les visages du drame ───────────────────────────────────────────────

// Ancien lien partagé `?fiche=<id>` (V2) : les portraits ont désormais leur page.
if (queryValue('fiche')) {
  await navigateTo(MIGRATIONS_PATHS.faces, { redirectCode: 301 });
}

// ─── Section active, anciennes ancres, mode présentation ─────────────────────

const presenting = useMigrationsPresenting();
/** Mode de compatibilité : `image` remplace la carte de l'ouverture par une image fixe. */
const compat = useMigrationsCompat();
const heroMapBox = ref<HTMLElement | null>(null);
/**
 * Garde-fou : si, une fois la page montée, la carte de l'ouverture n'occupe pas une place
 * plausible dans son bandeau (hauteur ou largeur écrasée, carte hors du bandeau), l'image de
 * secours la remplace. Ne détecte qu'une mise en page fausse : une carte bien placée mais
 * mal peinte (masque, filtre) ne se voit pas d'ici — d'où `?compat=1`.
 */
const checkHeroMap = () => {
  const box = heroMapBox.value;
  const map = box?.querySelector('svg');
  const band = box?.closest('.obs-hero-band');
  if (!box || !map || !band || compat.value === 'image') return;
  const m = map.getBoundingClientRect();
  const b = band.getBoundingClientRect();
  const seen = Math.min(m.bottom, b.bottom) - Math.max(m.top, b.top);
  if (m.width < 160 || m.height < 160 || seen < 160) compat.value = 'image';
};

useMigrationsSectionSpy(
  MIGRATIONS_SECTIONS.map((s) => s.id),
  // `/migrations#sources`, `#documents`, `#methodologie`, `#glossaire` (et l'ancien
  // `#ressources`) : ces contenus sont désormais sur la page Ressources.
  (id) => {
    const target = MIGRATIONS_LEGACY_ANCHORS[id];
    if (target) {
      navigateTo({ path: MIGRATIONS_PATHS.resources, hash: `#${target}` }, { replace: true });
    }
  },
);

onMounted(() => {
  // Anciens liens partagés vers la courbe ou la matrice : même figure, bonne vue.
  const legacy: Record<string, FrontexView> = {
    '#fig-frontex-courbe': 'courbe',
    '#fig-frontex-matrice': 'chaleur',
  };
  // Ancienne figure du bilan provisoire : ses données sont dans la répartition par route.
  const moved = MIGRATIONS_LEGACY_FIGURES[window.location.hash.slice(1)];
  if (moved) nextTick(() => document.getElementById(moved)?.scrollIntoView());
  const wanted = legacy[window.location.hash];
  if (wanted) {
    frontexView.value = wanted;
    nextTick(() => document.getElementById('fig-frontex-senegal')?.scrollIntoView());
  }
  checkHeroMap();
  // « Mode présentation » demandé depuis une autre page de l'Observatoire.
  if (queryValue('presentation') === '1') nextTick(() => (presenting.value = true));
});

// ─── Mesure d'audience (liste fermée : `useMigrationsAnalytics`) ─────────────

const analytics = useMigrationsAnalytics();
useMigrationsSectionAnalytics('tableau-de-bord', {
  actualites: 'migrations_view_timeline',
  visages: 'migrations_view_portraits',
});
watch(headlineKey, (key) =>
  analytics.track('migrations_select_year', { scope: 'chiffres-cles', period: String(key) }),
);
watch(periodKeySelected, (key) =>
  analytics.track('migrations_select_year', { scope: 'departs', period: String(key) }),
);
watch(mapView, (view) => analytics.track('migrations_map_view', { view }));
watch(presenting, (on) => {
  if (on) analytics.track('migrations_presentation_start');
});

// ─── SEO (en dernier : rien au-dessus ne doit être déclaré après) ────────────

const seoTitle = 'Migration irrégulière au Sénégal et route des Canaries | Vie Publique';
const seoDescription =
  'Chiffres de la migration irrégulière au Sénégal, départs en pirogue, arrivées aux Canaries, naufrages et disparitions en mer. Données, cartes et témoignages.';

// Capturé en setup : `@nuxtjs/seo` ne déduit pas seul l'og:url de cette route.
const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn').replace(
  /\/$/,
  '',
);

useSeoMeta({
  title: seoTitle,
  ogUrl: `${siteUrl}${MIGRATIONS_PATHS.dashboard}`,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
});
// Titre exact demandé : il porte déjà la marque, on neutralise le suffixe global.
// Données structurées : la compilation publiée ici. Vie Publique en est l'éditeur, jamais
// le producteur — chaque publication d'origine est citée avec son organisme.
const datasetSchema = buildDashboardDataset(snapshot, {
  siteUrl,
  name: `${MIGRATIONS_NAME} : chiffres de la route atlantique, du Sénégal aux îles Canaries`,
  description: seoDescription,
  spatial: MIGRATIONS_SPATIAL_COVERAGE,
});
const breadcrumbSchema = buildMigrationsBreadcrumb(siteUrl, [
  { name: MIGRATIONS_NAME, path: MIGRATIONS_PATHS.dashboard },
]);

useHead({
  titleTemplate: '%s',
  // Adresse canonique sans paramètre : période, vue de carte, lien de partage, mode de
  // compatibilité, présentation et balises de campagne désignent tous la même page.
  link: [{ rel: 'canonical', href: `${siteUrl}${MIGRATIONS_PATHS.dashboard}` }],
  script: [
    {
      key: 'ld-migrations-donnees',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(datasetSchema),
    },
    {
      key: 'ld-migrations-fil',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(breadcrumbSchema),
    },
  ],
});
</script>

<template>
  <div>
    <!-- Aperçu de développement : rappelle ce qui n'est pas en ligne -->
    <DevOnly>
      <p v-if="demo" class="obs-demo" role="status">
        Aperçu de développement · portraits et événements <strong>fictifs</strong>, absents du site
        public.
      </p>
      <p v-else-if="drafts" class="obs-demo" role="status">
        Aperçu de développement · {{ drafts }} événement{{ drafts > 1 ? 's' : '' }} en
        <strong>brouillon</strong>, absent{{ drafts > 1 ? 's' : '' }} du site public tant que la
        rédaction ne les a pas validés.
      </p>
    </DevOnly>

    <!-- ══ 01 · Ouverture : bandeau bleu océan, pleine largeur ══ -->
    <section id="vue-ensemble" class="obs-hero" aria-labelledby="vue-ensemble-titre">
      <div class="obs-dark obs-hero-band">
        <div class="obs-wrap obs-hero-inner">
          <div class="obs-hero-text">
            <p class="obs-hero-kicker obs-accent font-semibold uppercase">
              {{ MIGRATIONS_NAME }}
            </p>
            <!-- Un seul titre, en deux temps typographiques -->
            <h1 id="vue-ensemble-titre" tabindex="-1" class="obs-serif obs-hero-title">
              <!-- L'espace garde le titre lisible d'un seul tenant (lecteurs d'écran, moteurs) -->
              <span>Le drame migratoire</span>{{ ' ' }}<em>sur la route des Canaries</em>
            </h1>
            <p class="obs-hero-lead obs-t2">
              Des côtes sénégalaises aux îles Canaries, explorez les chiffres des traversées, les
              naufrages et les histoires des personnes disparues.
            </p>
            <p class="obs-hero-actions">
              <!-- Le bouton mène aux trois indicateurs, juste sous le bandeau -->
              <a
                href="#chiffres-cles"
                class="obs-cta is-primary"
                @click="
                  analytics.track('migrations_explore_data', {
                    source: 'ouverture',
                    target: 'chiffres-cles',
                  })
                "
                >Explorer les données</a
              >
              <!-- Deux entrées : les chiffres, puis les personnes -->
              <MigrationsNavLink :path="MIGRATIONS_PATHS.faces" class="obs-cta">
                Découvrir les visages du drame
              </MigrationsNavLink>
            </p>
          </div>
        </div>

        <!-- Carte réelle de la côte ouest-africaine, fondue dans le bandeau -->
        <div class="obs-hero-map">
          <div ref="heroMapBox" class="obs-hero-mapcrop">
            <!-- Image de secours (`?compat=2`, ou carte mal placée) : capture de la même carte -->
            <img
              v-if="compat === 'image'"
              class="obs-hero-mapimg"
              :src="MIGRATIONS_HERO_FALLBACK.src"
              :srcset="`${MIGRATIONS_HERO_FALLBACK.small} 700w, ${MIGRATIONS_HERO_FALLBACK.src} 1400w`"
              sizes="(min-width: 1024px) 50rem, 100vw"
              :width="MIGRATIONS_HERO_FALLBACK.size"
              :height="MIGRATIONS_HERO_FALLBACK.size"
              :alt="`Carte de la côte ouest-africaine et des îles Canaries. ${heroMapSummary}`"
              decoding="async"
            />
            <MigrationsMap
              v-else
              uid="obs-ouverture-carte"
              view="route"
              arcs
              animate
              title="Carte de la côte ouest-africaine et des îles Canaries"
              :description="`${heroMapSummary} Choisir un pays ouvre la carte détaillée.`"
              :cited="embarkation?.countries ?? []"
              :selected="heroHover"
              atmosphere
              :frame="HERO_FRAME"
              @hover="heroHover = $event"
              @select="openRoutePlace"
            />
          </div>
          <!-- Pays survolé, ou note sur le tracé (à la demande) -->
          <div class="obs-hero-legend" :class="{ 'is-open': heroNote }">
            <p v-if="heroPlaceLabel" class="obs-t1 font-semibold" aria-live="polite">
              {{ heroPlaceLabel }}
            </p>
            <!-- Image de secours : elle n'est pas cliquable, ce lien mène à la carte interactive -->
            <a
              v-if="compat === 'image'"
              href="#carte"
              class="obs-hero-info obs-hero-maplink"
              @click="mapView = 'route'"
            >
              Ouvrir la carte interactive <span aria-hidden="true">↓</span>
            </a>
            <!-- Le bouton reste dans la page pendant qu'un pays est nommé (seulement masqué) :
                 sinon la tabulation le sauterait en quittant le dernier repère de la carte. -->
            <button
              type="button"
              class="obs-hero-info"
              :class="{ 'is-covered': heroPlaceLabel }"
              :aria-expanded="heroNote"
              aria-controls="obs-hero-note"
              @click="heroNote = !heroNote"
              @keydown.esc="heroNote = false"
            >
              <UIcon name="i-heroicons-information-circle-20-solid" class="h-4 w-4" />
              Tracé schématique
            </button>
            <p v-show="!heroPlaceLabel" id="obs-hero-note" class="obs-hero-note" role="note">
              Les courbes relient les pays d’embarquement cités aux Canaries. Elles ne figurent ni
              itinéraire ni volume.
            </p>
          </div>
        </div>

        <!-- Chiffres clés : période au choix, chaque chiffre mène à sa section -->
        <div v-if="headline" id="chiffres-cles" class="obs-wrap obs-hero-figures scroll-mt-14">
          <div class="obs-hero-period">
            <div
              class="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Période des chiffres clés"
            >
              <button
                v-for="h in headlines"
                :key="h.key"
                type="button"
                class="obs-chip is-small"
                :class="{ 'is-on': h.key === headline.key }"
                :aria-pressed="h.key === headline.key"
                @click="headlineKey = h.key"
              >
                <!-- Très petit écran : la mention quitte le bouton (toujours lue par les
                     lecteurs d'écran) et s'affiche près de la date de mise à jour. Espace
                     insécable : le bouton est un conteneur flex sur écran tactile. -->
                {{ h.year
                }}<span v-if="h.provisional" class="obs-hero-chipnote">{{
                  '\u00a0· Provisoire'
                }}</span>
              </button>
            </div>
            <p class="obs-t3 text-[13px]">
              Mis à jour le {{ consolidation
              }}<span v-if="provisionalYear" class="obs-hero-provisional">
                · {{ provisionalYear }} : données provisoires</span
              >
            </p>
          </div>

          <ul class="obs-hero-stats" aria-live="polite">
            <li v-if="headline.arrivals">
              <a href="#arrivees" class="obs-hero-stat">
                <span class="obs-hero-num obs-num">{{
                  formatNumber(headline.arrivals.value)
                }}</span>
                <span class="min-w-0">
                  <span class="obs-hero-label">Personnes arrivées aux Canaries</span>
                  <span class="obs-hero-when">
                    {{ headline.arrivals.periodeCourte }}
                  </span>
                  <span class="obs-hero-meta">
                    Toutes nationalités<template v-if="headline.boats !== null">
                      · {{ formatNumber(headline.boats) }} embarcations</template
                    >
                  </span>
                  <span class="obs-hero-meta">{{ headline.arrivals.source }}</span>
                </span>
              </a>
            </li>
            <li>
              <a href="#bilan-humain" class="obs-hero-stat">
                <span class="obs-hero-num obs-num">
                  {{ headline.toll ? formatNumber(headline.toll.value) : '—' }}
                </span>
                <span class="min-w-0">
                  <span class="obs-hero-label">Décès et disparitions documentés</span>
                  <template v-if="headline.toll">
                    <span class="obs-hero-when">{{ headline.toll.periodeCourte }}</span>
                    <span class="obs-hero-meta">Route atlantique</span>
                    <span class="obs-hero-meta">{{ headline.toll.source }}</span>
                  </template>
                  <span v-else class="obs-hero-meta"
                    >Aucun bilan publié pour {{ headline.year }}</span
                  >
                </span>
              </a>
            </li>
            <li>
              <a href="#arrivees" class="obs-hero-stat">
                <span class="obs-hero-num obs-num">
                  {{ headline.change ? signedPct(headline.change.pct) : '—' }}
                </span>
                <span class="min-w-0">
                  <span class="obs-hero-label">Évolution des arrivées</span>
                  <span :class="headline.change ? 'obs-hero-when' : 'obs-hero-meta'">
                    {{ headline.change ? headlineBasis : headline.changeMissing }}
                  </span>
                </span>
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Les visages du drame : quatre portraits publiés, ou rien -->
    <MigrationsFacesBand v-if="portraits.featured.length" :portraits="portraits.featured" />

    <!-- ══ Après l'ouverture : sommaire latéral collant + sections ══ -->
    <div class="obs-wrap lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
      <aside class="hidden pt-16 lg:block">
        <MigrationsSommaire :sections="MIGRATIONS_SECTIONS" />
      </aside>

      <div class="min-w-0 pb-16">
        <!-- ══ 02 · Arrivées : de grands graphiques ══ -->
        <MigrationsSection
          id="arrivees"
          numero="02"
          kicker="Arrivées"
          title="Les arrivées aux Canaries"
          lead="Les autorités espagnoles recensent les personnes arrivées par voie maritime aux Canaries, toutes nationalités confondues."
        >
          <!-- Première ligne : les années complètes, sur toute la largeur -->
          <MigrationsFigure
            v-if="arrivals.years.length"
            id="fig-arrivees-annuelles"
            method="evolutions"
            :title="arrivalsTitle"
            subtitle="Personnes arrivées par la mer, années complètes"
            :periode="`${arrivals.years[0]!.year}–${arrivals.latest!.year}`"
            unite="personnes"
            :rows="rowsOf(...arrivals.years)"
            csv-name="observatoire-migrations-arrivees-annuelles"
          >
            <MigrationsColumnChart
              :items="arrivals.years.map((y) => ({ label: String(y.year), value: y.value }))"
              tall
            />
            <template #method>
              <p v-if="arrivals.latest && arrivals.previous && arrivals.changePct !== null">
                Variation {{ arrivals.previous.year }}–{{ arrivals.latest.year }} :
                <span class="obs-num">
                  ({{ formatNumber(arrivals.latest.value) }} −
                  {{ formatNumber(arrivals.previous.value) }}) ÷
                  {{ formatNumber(arrivals.previous.value) }}
                </span>
                = {{ signedPct(arrivals.changePct) }}, arrondi à l’unité.
              </p>
            </template>
          </MigrationsFigure>
          <p v-else class="obs-empty">Les arrivées annuelles ne sont pas disponibles.</p>

          <!-- Deuxième ligne : la même période, deux années de suite -->
          <div v-if="arrivals.partial && partialPersonsSeries" class="mt-16">
            <h3 class="obs-block-title first-letter:uppercase">
              {{ partialSpan }} : {{ partialPersonsSeries.last.year }} face à
              {{ partialPersonsSeries.prev.year }}
            </h3>
            <div class="mt-6 grid gap-x-14 gap-y-12 md:grid-cols-2">
              <MigrationsFigure
                id="fig-arrivees-a-date"
                method="evolutions"
                title="Personnes arrivées"
                icon="people"
                :periode="`${cap(partialSpan)} ${partialPersonsSeries.prev.year} et ${partialPersonsSeries.last.year}`"
                unite="personnes"
                :rows="rowsOf(...arrivals.partial.persons)"
                csv-name="observatoire-migrations-arrivees-janvier-novembre"
              >
                <p v-if="partialPersonsSeries.pct !== null" class="obs-delta">
                  <MigrationsIcon :name="partialPersonsSeries.pct < 0 ? 'down' : 'up'" />
                  <strong class="obs-num">{{ signedPct(partialPersonsSeries.pct) }}</strong>
                  <span>par rapport à {{ partialPersonsSeries.prev.year }}</span>
                </p>
                <MigrationsBarRows :items="yearBars(arrivals.partial.persons)" />
              </MigrationsFigure>

              <MigrationsFigure
                v-if="partialBoatsSeries"
                id="fig-embarcations-a-date"
                method="evolutions"
                title="Embarcations arrivées"
                icon="boat"
                :periode="`${cap(partialSpan)} ${partialBoatsSeries.prev.year} et ${partialBoatsSeries.last.year}`"
                unite="embarcations"
                :rows="rowsOf(...arrivals.partial.boats)"
                csv-name="observatoire-migrations-embarcations-janvier-novembre"
              >
                <p v-if="partialBoatsSeries.pct !== null" class="obs-delta">
                  <MigrationsIcon :name="partialBoatsSeries.pct < 0 ? 'down' : 'up'" />
                  <strong class="obs-num">{{ signedPct(partialBoatsSeries.pct) }}</strong>
                  <span>par rapport à {{ partialBoatsSeries.prev.year }}</span>
                </p>
                <MigrationsBarRows :items="yearBars(arrivals.partial.boats)" />
              </MigrationsFigure>
            </div>
          </div>

          <!-- Les Sénégalais sur la route des Canaries : détections Frontex -->
          <div v-if="frontexLatest" class="mt-16" aria-labelledby="senegalais-titre">
            <h3 id="senegalais-titre" class="obs-block-title">
              Les Sénégalais sur la route des Canaries
            </h3>
            <p class="obs-block-who">
              <MigrationsSigle s="Frontex" /> recense chaque mois les
              <MigrationsSigle s="Détection">détections</MigrationsSigle> de ressortissants
              sénégalais sur la route maritime ouest-africaine.
            </p>

            <!-- Synthèse : deux années complètes, puis l'évolution -->
            <dl v-if="frontexFull.length === 2" class="obs-synth obs-dark mt-6">
              <div v-for="y in frontexFull" :key="y.year" class="obs-synth-cell">
                <dt>Détections en {{ y.year }}</dt>
                <dd class="obs-num">{{ formatNumber(y.total) }}</dd>
              </div>
              <div v-if="frontexChange !== null" class="obs-synth-cell is-change">
                <dt>Évolution {{ frontexFull[0]!.year }}–{{ frontexFull[1]!.year }}</dt>
                <dd class="obs-num">{{ signedPct1(frontexChange) }}</dd>
              </div>
            </dl>

            <MigrationsFigure
              id="fig-frontex-senegal"
              method="detection"
              class="mt-10"
              title="Détections mensuelles de Sénégalais"
              :subtitle="
                frontexCurrent
                  ? `${frontexCurrentLabel} · ${formatNumber(frontexCurrent.total)} ${frontexUnit}`
                  : undefined
              "
              :periode="`janv. ${frontexShownYears[0]!.year} – ${frontex.lastMonthLabel}`"
              :unite="frontexUnit"
              :rows="frontexRowsOf(frontexShownYears)"
              :csv-name="`observatoire-migrations-frontex-senegal-${frontexView === 'chaleur' && showHistory ? 'historique' : 'mensuel'}`"
              :share-query="{
                serie: frontexView === 'courbe' ? '' : frontexView,
                historique: frontexView === 'chaleur' && showHistory ? '1' : '',
              }"
            >
              <!-- Une lecture à la fois : courbes, carte de chaleur ou tableau -->
              <div class="obs-views mb-5" role="group" aria-label="Vue">
                <button
                  v-for="v in FRONTEX_VIEWS"
                  :key="v.id"
                  type="button"
                  class="obs-chip is-small"
                  :class="{ 'is-on': frontexView === v.id }"
                  :aria-pressed="frontexView === v.id"
                  @click="frontexView = v.id"
                >
                  {{ v.label }}
                </button>
                <button
                  v-if="frontexView === 'chaleur'"
                  type="button"
                  class="obs-link ml-2 text-[13px]"
                  :aria-pressed="showHistory"
                  @click="showHistory = !showHistory"
                >
                  {{ showHistory ? 'Années récentes' : `Depuis ${frontex.years[0]!.year}` }}
                </button>
              </div>

              <MigrationsFrontexChart
                v-if="frontexView === 'courbe'"
                :years="frontexLineYears"
                :unite="frontexUnit"
              />
              <MigrationsFrontexMatrix
                v-else-if="frontexView === 'chaleur'"
                :years="frontexMatrixYears"
                :max="frontex.max"
              />
              <MigrationsFrontexTable v-else :years="frontexLineYears" />

              <template #method>
                <p>
                  Série « nationalité : Sénégal », route ouest-africaine, frontière maritime. « 0 »
                  est une valeur observée ; un mois non publié ou à confirmer est laissé vide.
                </p>
              </template>
            </MigrationsFigure>
          </div>

          <!-- CILMI et Frontex : un seul tableau -->
          <div v-if="senegaleseYears.length" class="mt-16" aria-labelledby="ecarts-titre">
            <h3 id="ecarts-titre" class="obs-block-title">
              Les chiffres publiés par les autorités sénégalaises et européennes
            </h3>
            <MigrationsFigure
              id="fig-ecarts-senegalais"
              method="ecarts"
              class="mt-5 max-w-3xl"
              title="Sénégalais arrivés aux Canaries, selon la source"
              :periode="senegaleseYears.map((y) => y.year).join(' et ')"
              unite="personnes (CILMI) ; détections (Frontex)"
              :rows="senegaleseRows"
              csv-name="observatoire-migrations-ressortissants-senegalais"
            >
              <table class="obs-compare obs-num w-full text-right">
                <caption class="sr-only">
                  Sénégalais arrivés aux Canaries selon le CILMI et selon Frontex, par année
                </caption>
                <thead>
                  <tr>
                    <th scope="col" class="text-left">Source</th>
                    <th v-for="y in senegaleseYears" :key="y.year" scope="col">{{ y.year }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" class="text-left">
                      <MigrationsSigle s="CILMI" /> / <MigrationsSigle s="CCADM" />
                      <span class="obs-t3 font-normal"> · Personnes</span>
                    </th>
                    <td v-for="y in senegaleseYears" :key="y.year">
                      {{ y.cilmi ? formatNumber(y.cilmi.value) : '—' }}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" class="text-left">
                      Frontex<span class="obs-t3 font-normal"> · Détections</span>
                    </th>
                    <td v-for="y in senegaleseYears" :key="y.year">
                      {{ y.frontexTotal !== null ? formatNumber(y.frontexTotal) : '—' }}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p class="obs-t2 mt-4 text-[15px] leading-relaxed">
                Le CILMI communique un nombre de personnes arrivées aux Canaries. Frontex
                comptabilise les franchissements détectés.
              </p>
              <p class="mt-2 text-[15px]">
                <MigrationsNavLink
                  :path="MIGRATIONS_PATHS.resources"
                  hash="methode-ecarts"
                  class="obs-link"
                >
                  Comprendre les différences méthodologiques <span aria-hidden="true">→</span>
                </MigrationsNavLink>
              </p>
              <template #method>
                <p>
                  Chiffres du CCADM communiqués par le CILMI et rapportés par l’Agence de presse
                  sénégalaise (APS).
                </p>
              </template>
            </MigrationsFigure>
          </div>
        </MigrationsSection>

        <!-- ══ 03 · Bilan humain : un chiffre, une image, puis le détail ══ -->
        <MigrationsSection
          id="bilan-humain"
          numero="03"
          kicker="Bilan humain"
          title="Le bilan humain des traversées"
        >
          <!-- 1 · Le dernier bilan documenté, annuel ou intermédiaire : sa période d'abord -->
          <div
            v-if="leadToll?.atlantic"
            class="obs-dark obs-sequence"
            :class="{ 'has-photo': photos['bilan-humain'] }"
          >
            <div class="obs-sequence-text">
              <p class="obs-sequence-kicker">{{ leadTollKicker }}</p>
              <p class="obs-sequence-num obs-serif obs-num">
                {{ formatNumber(leadToll.atlantic.value) }}
              </p>
              <p class="obs-t1 mt-4 max-w-md text-xl leading-snug sm:text-2xl">
                Personnes mortes ou disparues sur la route atlantique vers les Canaries
              </p>
              <p class="obs-t2 mt-4 text-[15px] leading-relaxed">
                Selon {{ sourceGroup(leadToll.atlantic.obs.idSource) }}
              </p>
              <p class="mt-7">
                <a href="#visages" class="obs-cta">
                  Découvrir les visages du drame <span aria-hidden="true">&nbsp;→</span>
                </a>
              </p>
            </div>
            <MigrationsPhoto
              v-if="photos['bilan-humain']"
              :photo="photos['bilan-humain']"
              ratio="4/3"
              sizes="(min-width: 1024px) 34rem, 100vw"
              class="obs-sequence-photo"
            />
          </div>

          <!-- 2 · Une seule question : comment évolue le bilan sur la route des Canaries ? -->
          <MigrationsFigure
            v-if="tollAnnualAtlantic.length"
            id="fig-bilan-humain"
            method="bilan-humain"
            class="mt-14"
            title="Décès et disparitions sur la route des Canaries"
            subtitle="Cas documentés sur la route atlantique, bilans annuels"
            :periode="`${tollAnnualAtlantic[0]!.year}–${tollAnnualAtlantic.at(-1)!.year}`"
            unite="personnes (décès et disparitions réunis)"
            :rows="rowsOf(...tollAnnualAtlantic.map((t) => t.atlantic))"
            csv-name="observatoire-migrations-bilan-humain"
          >
            <MigrationsColumnChart
              :items="
                tollAnnualAtlantic.map((t) => ({
                  label: t.shortLabel,
                  value: t.atlantic!.value,
                  hint: `Période de collecte : ${t.label}`,
                }))
              "
              tone="navy"
              tall
            />
            <!-- Périodes de collecte inégales : la précision reste près du graphique -->
            <p v-if="tollCaveat" class="obs-t3 mt-4 text-[13px] leading-relaxed">
              {{ tollCaveat }}
            </p>
          </MigrationsFigure>
          <p v-else class="obs-empty mt-14">Le bilan humain n’est pas disponible.</p>

          <!-- 3 · Le contexte : la route des Canaries parmi les routes vers l'Espagne -->
          <MigrationsFigure
            v-if="tollShareRows.length"
            id="fig-bilan-humain-routes"
            method="bilan-humain"
            class="mt-16"
            title="La route des Canaries parmi les routes migratoires vers l’Espagne"
            :periode="tollShareRows.map((r) => r.label).join(' · ')"
            unite="personnes (décès et disparitions réunis)"
            :rows="tollRows(toll)"
            csv-name="observatoire-migrations-bilan-humain-routes"
          >
            <div class="obs-share">
              <p v-if="tollShare !== null && latestToll" class="obs-share-lead">
                <strong class="obs-num">{{ tollShare }}&nbsp;%</strong>
                <span>
                  des décès et disparitions documentés sur les routes migratoires vers l’Espagne en
                  {{ latestToll.shortLabel }} concernent la route des Canaries.
                </span>
              </p>
              <MigrationsTollShare :rows="tollShareRows" />
            </div>
            <template #method>
              <p>
                « Autres routes vers l’Espagne » est calculé par différence : total publié moins
                route atlantique.
              </p>
            </template>
          </MigrationsFigure>
        </MigrationsSection>

        <!-- ══ 04 · Qui part du Sénégal ? — ouverture claire : chiffres et littoral ══ -->
        <MigrationsSection
          id="profils"
          numero="04"
          kicker="Départs signalés"
          title="Qui part du Sénégal ?"
          :share-query="{ periode: periodKeySelected }"
        >
          <template v-if="departure">
            <div class="obs-shore" :class="{ 'has-photo': photos['profils'] }">
              <div class="obs-shore-text">
                <!-- Sélecteur local : ne recharge rien, ne déplace pas la page -->
                <div
                  v-if="departures.length > 1"
                  class="obs-shore-periods"
                  role="group"
                  aria-label="Période des départs signalés"
                >
                  <button
                    v-for="d in departures"
                    :key="d.key"
                    type="button"
                    class="obs-chip is-small"
                    :class="{ 'is-on': d.key === periodKeySelected }"
                    :aria-pressed="d.key === periodKeySelected"
                    @click="periodKeySelected = d.key"
                  >
                    {{ shortStatPeriod(d.periode) }}
                  </button>
                </div>
                <dl class="obs-keys is-row mt-7" aria-live="polite">
                  <div v-if="departure.persons !== null">
                    <dd class="obs-keys-num obs-num">{{ formatNumber(departure.persons) }}</dd>
                    <dt class="obs-keys-label"><MigrationsIcon name="people" />personnes</dt>
                  </div>
                  <div v-if="departure.boats !== null">
                    <dd class="obs-keys-num obs-num">{{ formatNumber(departure.boats) }}</dd>
                    <dt class="obs-keys-label">
                      <MigrationsIcon name="boat" />embarcation{{ departure.boats > 1 ? 's' : '' }}
                    </dt>
                  </div>
                  <div v-if="senegaleseShare !== null">
                    <dd class="obs-keys-num obs-num">{{ senegaleseShare }} %</dd>
                    <dt class="obs-keys-label"><MigrationsFlag code="SN" />de Sénégalais</dt>
                  </div>
                </dl>
                <p class="mt-6 text-[15px]">
                  <a href="#carte" class="obs-link" @click="showDepartures">
                    Voir ces départs sur la carte <span aria-hidden="true">→</span>
                  </a>
                </p>
                <p v-if="departureSource" class="obs-t3 mt-5 text-[13px] leading-snug">
                  Source :
                  <a
                    :href="departureSource.url"
                    target="_blank"
                    rel="noopener"
                    class="obs-shore-source"
                  >
                    {{ departureSource.groupe
                    }}<span class="sr-only">
                      — {{ departureSource.publication }} (nouvel onglet)</span
                    >
                  </a>
                  · {{ expandMonths(departure.periode) }}
                </p>
              </div>
              <MigrationsPhoto
                v-if="photos['profils']"
                :photo="photos['profils']"
                ratio="3/2"
                sizes="(min-width: 1024px) 30rem, 100vw"
                class="obs-shore-photo"
              />
            </div>

            <div class="obs-figrow mt-14 grid gap-x-14 gap-y-14 xl:grid-cols-2">
              <!-- Nationalités -->
              <MigrationsFigure
                v-if="nationalityBars.length"
                id="fig-nationalites"
                method="nationalite"
                title="Nationalité des personnes observées"
                :periode="expandMonths(departure.periode)"
                unite="% des personnes observées"
                :rows="departure.nationalities.map((n) => observationToRow(n.obs))"
                :csv-name="`observatoire-migrations-nationalites-${departure.key}`"
                :share-query="{ periode: periodKeySelected }"
              >
                <MigrationsBarRows :items="nationalityBars" :max="100" suffix="%" track />
              </MigrationsFigure>
              <p v-else class="obs-empty self-start">
                Le bulletin de {{ expandMonths(departure.periode).toLowerCase() }} ne publie pas de
                répartition par nationalité.
              </p>

              <!-- Hommes, femmes, enfants : la période choisie, ou l'évolution -->
              <MigrationsFigure
                v-if="sexAge.length"
                id="fig-hommes-femmes-enfants"
                method="donnees-manquantes"
                title="Hommes, femmes et enfants"
                :periode="
                  profileMode === 'repartition' || sexAge.length < 2
                    ? expandMonths(departure.periode)
                    : `${expandMonths(sexAge[0]!.periode)} à ${expandMonths(sexAge.at(-1)!.periode).toLowerCase()}`
                "
                unite="% des personnes observées"
                :rows="sexAgeShown.flatMap((p) => p.segments.map((s) => observationToRow(s.obs)))"
                :csv-name="
                  profileMode === 'repartition'
                    ? `observatoire-migrations-hommes-femmes-enfants-${departure.key}`
                    : 'observatoire-migrations-hommes-femmes-enfants'
                "
                :share-query="{
                  periode: periodKeySelected,
                  profil: profileMode === 'evolution' ? 'evolution' : '',
                }"
              >
                <div
                  v-if="sexAge.length > 1"
                  class="mb-6 flex flex-wrap items-center gap-2"
                  role="group"
                  aria-label="Lecture du graphique"
                >
                  <button
                    type="button"
                    class="obs-chip is-small"
                    :aria-pressed="profileMode === 'repartition'"
                    @click="profileMode = 'repartition'"
                  >
                    Répartition
                  </button>
                  <button
                    type="button"
                    class="obs-chip is-small"
                    :aria-pressed="profileMode === 'evolution'"
                    @click="profileMode = 'evolution'"
                  >
                    Évolution
                  </button>
                </div>
                <MigrationsStackedBars
                  v-if="profileMode === 'evolution'"
                  :periods="sexAge.map((p) => ({ ...p, periode: shortStatPeriod(p.periode) }))"
                  :current="shortStatPeriod(departure.periode)"
                />
                <MigrationsShareDonut
                  v-else-if="sexAgeCurrent"
                  :segments="sexAgeCurrent.segments"
                  :total="departure.persons"
                  total-label="personnes estimées"
                />
                <p v-else class="obs-empty">
                  Le bulletin de {{ expandMonths(departure.periode).toLowerCase() }} ne publie pas
                  cette répartition.
                </p>
              </MigrationsFigure>

              <!-- Évolution par période -->
              <MigrationsFigure
                id="fig-departs-signales"
                method="arrivees-departs"
                title="Départs signalés, par période"
                :periode="`${expandMonths(departures[0]!.periode)} à ${expandMonths(departures.at(-1)!.periode).toLowerCase()}`"
                unite="personnes ; embarcations"
                :rows="departures.flatMap((d) => d.rows)"
                csv-name="observatoire-migrations-departs-signales"
                :share-query="{ periode: periodKeySelected }"
              >
                <div class="grid gap-8 sm:grid-cols-2">
                  <div>
                    <p class="obs-axis-title">Personnes à bord</p>
                    <MigrationsBarRows :items="departureBars('persons')" />
                  </div>
                  <div>
                    <p class="obs-axis-title">Embarcations</p>
                    <MigrationsBarRows :items="departureBars('boats')" />
                  </div>
                </div>
                <template #method>
                  <p>
                    Embarcations dont le départ a été signalé aux points focaux de l’OIM (outil
                    <MigrationsSigle s="DAMT" />). Les départs empêchés ne sont pas comptés.
                  </p>
                  <p v-if="departures.some((d) => d.totalsFromMap)">
                    Pour
                    {{
                      departures
                        .filter((d) => d.totalsFromMap)
                        .map((d) => expandMonths(d.periode).toLowerCase())
                        .join(', ')
                    }}, le total est la somme des lieux de la carte du bulletin.
                  </p>
                </template>
              </MigrationsFigure>

              <!-- Opérations des autorités : une autre mesure, à part -->
              <MigrationsFigure
                v-if="operations.arrested || operations.boats"
                id="fig-operations"
                method="arrivees-departs"
                :title="`Opérations des autorités sénégalaises en ${operations.year}`"
                subtitle="Interceptions recensées par le CILMI, distinctes des départs signalés"
                :periode="operations.year"
                unite="personnes ; embarcations"
                :rows="rowsOf(operations.arrested, operations.boats)"
                csv-name="observatoire-migrations-operations-senegal"
              >
                <dl class="obs-keys">
                  <div v-if="operations.arrested">
                    <dd class="obs-keys-num obs-num">
                      {{ formatNumber(operations.arrested.value) }}
                    </dd>
                    <dt class="obs-keys-label">
                      <MigrationsIcon name="people" />personnes interpellées
                    </dt>
                  </div>
                  <div v-if="operations.boats">
                    <dd class="obs-keys-num obs-num">
                      {{ formatNumber(operations.boats.value) }}
                    </dd>
                    <dt class="obs-keys-label">
                      <MigrationsIcon name="boat" />embarcations arraisonnées
                    </dt>
                  </div>
                </dl>
                <template #method>
                  <p>Valeurs relevées sur le site officiel du CILMI.</p>
                </template>
              </MigrationsFigure>
            </div>
          </template>
          <p v-else class="obs-empty">Aucun départ signalé n’est disponible.</p>
        </MigrationsSection>

        <!-- ══ 05 · La carte des départs et des événements : séquence bleu nuit ══ -->
        <MigrationsSection
          id="carte"
          numero="05"
          kicker="Carte"
          title="La carte des départs et des événements"
          :share-query="{
            vue: mapView,
            periode: mapView === 'departs' && !mapCumul ? periodKeySelected : '',
            cumul: mapView === 'departs' && mapCumul ? '1' : '',
            indicateur: mapView === 'departs' && mapIndicator === 'pirogues' ? 'pirogues' : '',
            lieu: mapSelected,
          }"
        >
          <div class="obs-dark obs-explorer">
            <MigrationsExplorer
              v-model:view="mapView"
              v-model:period="periodKeySelected"
              v-model:indicator="mapIndicator"
              v-model:selected="mapSelected"
              v-model:cumul="mapCumul"
              :events="events"
              :portraits="portraits.linked"
            />
          </div>
        </MigrationsSection>

        <!-- ══ 06 · Actualités et chronologie ══ -->
        <MigrationsSection
          id="actualites"
          numero="06"
          kicker="Actualités"
          title="Actualités et chronologie"
        >
          <!-- Articles de Vie-Publique.sn étiquetés « migrations » : absents = bloc absent -->
          <ul v-if="leadArticles.length" class="mb-14 grid gap-x-8 gap-y-10 md:grid-cols-3">
            <li v-for="item in leadArticles" :key="item.id">
              <NuxtLink :to="item.to" class="group block">
                <MigrationsPhoto
                  v-if="item.cover"
                  :photo="{ src: item.cover, credit: '', alt: '' }"
                  ratio="3/2"
                  sizes="(min-width: 768px) 30vw, 100vw"
                  bare
                />
                <span class="obs-t3 mt-3 block text-xs font-semibold uppercase tracking-wider">
                  {{ item.kind
                  }}<template v-if="item.date"> · {{ formatDate(item.date) }}</template>
                </span>
                <span
                  class="obs-serif obs-t1 mt-1.5 block text-[22px] leading-snug group-hover:underline"
                >
                  {{ item.title }}
                </span>
                <span v-if="item.excerpt" class="obs-t2 mt-2 block text-[15px] leading-relaxed">
                  {{ item.excerpt }}
                </span>
              </NuxtLink>
            </li>
          </ul>

          <!-- Chronologie illustrée : les cinq événements les plus récents -->
          <template v-if="latestEvents.length">
            <MigrationsTimeline :events="latestEvents" />
            <p class="mt-10">
              <MigrationsNavLink :path="MIGRATIONS_PATHS.events" class="obs-cta is-primary">
                Voir toute la chronologie <span aria-hidden="true">&nbsp;→</span>
              </MigrationsNavLink>
            </p>
          </template>
          <p v-else-if="!leadArticles.length" class="obs-empty">
            Les premiers événements sont en cours de validation par la rédaction.
          </p>
        </MigrationsSection>

        <!-- ══ 07 · Les visages du drame : quatre portraits, l'annuaire a sa page ══ -->
        <MigrationsSection
          id="visages"
          numero="07"
          kicker="Portraits"
          title="Les visages du drame"
          lead="Des familles recherchent un proche parti vers les Canaries et dont elles sont sans nouvelles."
        >
          <!-- Tant qu'aucun portrait n'est publié : le littoral, jamais un visage -->
          <MigrationsPhoto
            v-if="photos['visages'] && !portraits.selection.length"
            :photo="photos['visages']"
            ratio="21/9"
            sizes="(min-width: 1024px) 60rem, 100vw"
            class="mb-8"
          />
          <template v-if="portraits.selection.length">
            <DevOnly>
              <p v-if="priv" class="obs-t3 mb-5 text-[13px]" role="status">
                Prévisualisation privée · fiches en cours de validation, absentes du site public.
              </p>
            </DevOnly>
            <!-- Noms de personnes privées : jamais repris dans un extrait de résultat de recherche -->
            <MigrationsPortraitGrid :portraits="portraits.selection" data-nosnippet />
            <p class="mt-10">
              <MigrationsNavLink :path="MIGRATIONS_PATHS.faces" class="obs-cta is-primary">
                Voir tous les portraits <span aria-hidden="true">&nbsp;→</span>
              </MigrationsNavLink>
            </p>
            <!-- Mention du journaliste partenaire : affichée seulement après son accord -->
            <p
              v-if="portraits.attribution"
              class="obs-t3 mt-8 max-w-2xl text-[13px] leading-relaxed"
            >
              Avec le travail de documentation du journaliste Ayoba Faye, initiative
              #PortésDisparus.
            </p>
          </template>
          <p v-else class="obs-empty">
            Les premiers portraits sont en cours de vérification avec les familles.
          </p>
        </MigrationsSection>
      </div>
    </div>

    <!-- ══ Fin de page : d'où viennent ces données ? (sans numéro, hors sommaire) ══ -->
    <aside class="obs-origin" aria-labelledby="origine-titre">
      <div class="obs-wrap obs-origin-inner">
        <div class="min-w-0">
          <h2 id="origine-titre" class="obs-serif obs-t1 text-[26px] leading-tight sm:text-[30px]">
            D’où viennent ces données ?
          </h2>
          <p class="obs-t2 mt-4 max-w-2xl text-[15px] leading-relaxed sm:text-base">
            Du ministère espagnol de l’Intérieur, du Comité interministériel de lutte contre la
            migration irrégulière (<MigrationsSigle s="CILMI" />, Sénégal), de l’Organisation
            internationale pour les migrations (<MigrationsSigle s="OIM" />), de
            <MigrationsSigle s="Frontex" /> et du collectif Caminando Fronteras.
          </p>
          <p class="obs-t3 mt-3 text-[13px]">Données consolidées le {{ consolidation }}.</p>
        </div>
        <p class="obs-origin-actions">
          <MigrationsNavLink :path="MIGRATIONS_PATHS.resources" class="obs-cta is-primary">
            Consulter les sources et la méthodologie <span aria-hidden="true">&nbsp;→</span>
          </MigrationsNavLink>
          <MigrationsNavLink :path="MIGRATIONS_PATHS.resources" hash="documents" class="obs-link">
            Télécharger les rapports
          </MigrationsNavLink>
        </p>
      </div>
    </aside>

    <!-- Mode présentation : une figure à la fois (la page continue reste intacte) -->
    <MigrationsPresenter />
  </div>
</template>

<!-- Styles de la page, sous la classe de thème posée par le layout. -->
<style>
/* ── Ouverture ── */
/* Trois blocs : texte, carte, chiffres clés. Titre en deux temps (blanc cassé, puis italique
   sable), carte fondue dans le bandeau. Téléphone et tablette : blocs empilés, carte sur
   toute la largeur. À partir de 1 024 px : texte à gauche, carte à droite. */
.theme-migrations .obs-hero-band {
  position: relative;
  display: flex;
  overflow: hidden;
  flex-direction: column;
}

/* Fond et teintes de la carte : sélecteur plus précis que `.obs-dark` (posé sur le même
   élément par le layout), qui redéfinit ces mêmes propriétés. */
.theme-migrations .obs-hero .obs-hero-band {
  background:
    radial-gradient(90% 70% at 82% 42%, rgb(46 160 170 / 0.17), transparent 62%), var(--obs-navy);

  --obs-map-land: #17566a;
  --obs-map-land-2: #124859;
  --obs-map-cited: #22808a;
  --obs-map-border: rgb(126 214 208 / 0.28);
}

.theme-migrations .obs-hero-inner {
  position: relative;
  z-index: 1;
  padding-block: 1.1rem 0;
}

.theme-migrations .obs-hero-kicker {
  font-size: 0.6875rem;
  line-height: 1rem;
  letter-spacing: 0.13em;
}

.theme-migrations .obs-hero-title {
  margin-top: 0.9rem;
  color: #f8f5ea;
  font-size: clamp(1.9rem, 9.5vw, 2.6rem);
  font-weight: 400;
  line-height: 1.04;
  letter-spacing: -0.022em;
}

.theme-migrations .obs-hero-title > span,
.theme-migrations .obs-hero-title > em {
  display: block;
}

.theme-migrations .obs-hero-title > span {
  white-space: nowrap;
}

.theme-migrations .obs-hero-title > em {
  color: var(--obs-sand);
  font-style: italic;
  text-wrap: balance;
}

.theme-migrations .obs-hero-lead {
  max-width: 36rem;
  margin-top: 0.9rem;
  font-size: 1rem;
  line-height: 1.55;
}

/* Téléphone : deux boutons de même largeur, texte centré. */
.theme-migrations .obs-hero-actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.6rem;
  margin-top: 1.15rem;
}

.theme-migrations .obs-hero-actions .obs-cta {
  justify-content: center;
  text-align: center;
}

/* Bouton principal sable (la teinte de l'italique et du Sénégal) ; le turquoise reste aux
   filtres et aux sélecteurs. */
.theme-migrations .obs-hero .obs-cta.is-primary {
  border-color: var(--obs-sand);
  background: var(--obs-sand);
  color: var(--obs-navy);
}

/* La carte suit le texte, sur toute la largeur, sans cadre. */
.theme-migrations .obs-hero-map {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 0.25rem;
}

/* Même SVG que la carte détaillée, recadré sur la côte.
   ⚠️ Fondus des bords : UN SEUL calque de masque par élément (le cadre, puis le SVG), jamais
   `mask-composite`. Le préfixage automatique traduit `mask-composite: intersect` en
   `-webkit-mask-composite: source-in, xor` : sur trois calques, les navigateurs qui ne lisent
   que la forme préfixée (Chrome et Edge avant la version 120, anciens Safari) effaçaient
   presque toute la carte (incident du 15/12/2026, en direct). Deux masques simples emboîtés
   donnent le même rendu partout. */
.theme-migrations .obs-hero-mapcrop {
  width: 100%;
  aspect-ratio: 1 / 1.14;
  overflow: hidden;
  mask-image: linear-gradient(to bottom, transparent, #000 5%, #000 97%, transparent);
}

.theme-migrations .obs-hero-mapcrop svg,
.theme-migrations .obs-hero-mapimg {
  width: 122%;
  max-width: none;
  margin: -6% 0 0 -17%;
}

/* Image de secours : mêmes dimensions que la carte, fondus déjà dans l'image. */
.theme-migrations .obs-hero-mapimg {
  display: block;
  height: auto;
  aspect-ratio: 1;
}

.theme-migrations .obs-hero-mapcrop .obs-map-label {
  font-size: 17px;
}

/* Le pays survolé, ou un bouton discret qui dit ce que sont les courbes : en bas à droite de
   la carte, sur les terres sans libellé ni courbe — aucune hauteur ajoutée au bandeau. */
.theme-migrations .obs-hero-legend {
  position: absolute;
  right: 1.25rem;
  bottom: 0.15rem;
  display: flex;
  max-width: 21rem;
  flex-direction: column;
  align-items: flex-end;
  justify-content: flex-end;
  color: var(--obs-ink-3);
  font-size: 0.75rem;
  line-height: 1.45;
  text-align: right;
}

.theme-migrations .obs-hero-info {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.35rem;
  color: var(--obs-ink-2);
}

.theme-migrations .obs-hero-maplink {
  color: var(--obs-ink);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.3em;
}

.theme-migrations .obs-hero-info.is-covered {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.theme-migrations .obs-hero-info:hover,
.theme-migrations .obs-hero-info[aria-expanded='true'] {
  color: var(--obs-ink);
}

/* La note s'ouvre au-dessus du bouton, sans rien déplacer. */
.theme-migrations .obs-hero-note {
  position: absolute;
  right: 0;
  bottom: 100%;
  z-index: 2;
  display: none;
  width: 16rem;
  max-width: 17rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--obs-rule);
  border-radius: 6px;
  background: var(--obs-surface-2);
  color: var(--obs-ink-2);
  text-align: left;
}

.theme-migrations .obs-hero-legend.is-open .obs-hero-note {
  display: block;
}

@media (hover: hover) {
  .theme-migrations .obs-hero-info:hover + .obs-hero-note {
    display: block;
  }
}

.theme-migrations .obs-hero-figures {
  position: relative;
  z-index: 1;
}

.theme-migrations .obs-demo {
  padding: 0.5rem 1.25rem;
  background: var(--obs-sand);
  color: #102532;
  font-size: 0.8125rem;
  text-align: center;
}

@media (min-width: 640px) {
  .theme-migrations .obs-hero-kicker {
    font-size: 0.75rem;
    letter-spacing: 0.18em;
  }

  .theme-migrations .obs-hero-title {
    margin-top: 1.25rem;
    font-size: clamp(2.75rem, 6.4vw, 3.5rem);
  }

  .theme-migrations .obs-hero-lead {
    margin-top: 1.4rem;
    font-size: 1.125rem;
  }

  .theme-migrations .obs-hero-actions {
    display: flex;
    flex-wrap: wrap;
    margin-top: 1.75rem;
  }

  /* Tablette : carte moins haute, dessinée plus petite et calée à droite, l'océan à gauche. */
  .theme-migrations .obs-hero-mapcrop {
    aspect-ratio: 1 / 0.72;
  }

  /* Fondu vers l'océan, à gauche : masque du SVG (22 % → 42 % du cadre, soit 0 → 25,64 %
     du SVG, qui commence à 22 % et occupe 78 % de la largeur). */
  .theme-migrations .obs-hero-mapcrop svg {
    width: 78%;
    margin: -4% 0 0 22%;
    mask-image: linear-gradient(to right, transparent, #000 25.64%);
  }

  .theme-migrations .obs-hero-mapimg {
    width: 78%;
    margin: -4% 0 0 22%;
  }

  .theme-migrations .obs-hero-mapcrop .obs-map-label {
    font-size: 15px;
  }
}

@media (min-width: 1024px) {
  /* Le bandeau prend la hauteur de l'écran moins les indicateurs : ils restent visibles. */
  .theme-migrations .obs-hero-band {
    --obs-hero-h: clamp(30rem, calc(100vh - 14.75rem), 50rem);
  }

  /* `svh` seulement s'il est compris : dans une variable, une unité inconnue n'est pas
     écartée à la lecture et rendrait la hauteur du bandeau invalide. */
  @supports (height: 100svh) {
    .theme-migrations .obs-hero-band {
      --obs-hero-h: clamp(30rem, calc(100svh - 14.75rem), 50rem);
    }
  }

  /* Le bloc de texte couvre toute la largeur : il laisse passer la souris vers la carte. */
  .theme-migrations .obs-hero-inner {
    display: flex;
    min-height: var(--obs-hero-h);
    align-items: center;
    padding-block: 3rem;
    pointer-events: none;
  }

  /* Environ 40 % pour le texte, 60 % pour la carte. */
  .theme-migrations .obs-hero-text {
    width: 41%;
    pointer-events: auto;
  }

  /* Deux lignes : chaque moitié du titre tient d'un seul tenant. */
  .theme-migrations .obs-hero-title {
    font-size: clamp(2.7rem, 4.1vw, 4.5rem);
  }

  .theme-migrations .obs-hero-title > em {
    white-space: nowrap;
  }

  .theme-migrations .obs-hero-lead {
    max-width: 27rem;
  }

  /* La carte prend toute la hauteur du bandeau. Sur un écran large, elle se rapproche du
     texte au lieu de rester collée au bord droit. */
  .theme-migrations .obs-hero-map {
    position: absolute;
    inset: 0 clamp(0px, calc((100vw - 82rem) / 2), 9rem) auto auto;
    width: 62%;
    height: var(--obs-hero-h);
    margin: 0;
    align-items: flex-end;
  }

  /* Carré de la hauteur du bandeau, en longueurs explicites. ⚠️ Ne pas revenir à
     `width: auto` + `height: 100%` : WebKit (Safari) donne alors une largeur nulle au cadre,
     calé à droite, et la carte sort entièrement du bandeau. */
  .theme-migrations .obs-hero-mapcrop {
    width: var(--obs-hero-h);
    height: var(--obs-hero-h);
    flex: none;
    aspect-ratio: auto;
    overflow: visible;
    /* Fondus gauche et droit en un seul dégradé ; le bas est porté par le SVG. */
    mask-image: linear-gradient(to right, transparent, #000 20%, #000 84%, transparent);
  }

  .theme-migrations .obs-hero-mapcrop svg {
    width: 100%;
    height: 100%;
    margin: 0;
    mask-image: linear-gradient(to top, transparent, #000 5%);
  }

  .theme-migrations .obs-hero-mapimg {
    width: 100%;
    height: 100%;
    margin: 0;
  }

  .theme-migrations .obs-hero-mapcrop .obs-map-label {
    font-size: 14px;
  }

  /* Dans l'océan, à gauche des côtes : la légende ne recouvre aucun pays. */
  .theme-migrations .obs-hero-legend {
    right: auto;
    bottom: 1rem;
    left: 4%;
    max-width: 15rem;
    align-items: flex-start;
    text-align: left;
  }

  .theme-migrations .obs-hero-info {
    color: var(--obs-ink-3);
  }

  .theme-migrations .obs-hero-note {
    right: auto;
    left: 0;
  }
}

/* Petit écran d'ordinateur : colonne de texte un peu plus large et boutons resserrés, pour
   garder les deux boutons côte à côte. */
@media (min-width: 1024px) and (max-width: 1279px) {
  .theme-migrations .obs-hero-text {
    width: 45%;
  }

  .theme-migrations .obs-hero-actions {
    gap: 0.5rem;
  }

  .theme-migrations .obs-hero-actions .obs-cta {
    padding-inline: 0.9rem;
    font-size: 0.875rem;
  }
}

/* Chiffres clés : sélecteur de période, puis trois indicateurs */
.theme-migrations .obs-hero-period {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem 1.5rem;
  padding-block: 1rem;
  border-top: 1px solid var(--obs-rule);
}

.theme-migrations .obs-hero-stats {
  display: grid;
  padding-bottom: 1.25rem;
  border-top: 1px solid var(--obs-rule);
}

.theme-migrations .obs-hero-stats > li + li {
  border-top: 1px solid var(--obs-rule);
}

/* Chaque indicateur est un lien vers sa section : pas de soulignement permanent,
   un fond discret au survol et au focus. Téléphone : chiffre à gauche, lecture à droite. */
.theme-migrations .obs-hero-stat {
  display: grid;
  grid-template-columns: 6.6rem minmax(0, 1fr);
  gap: 0.9rem;
  align-items: start;
  margin-inline: -0.6rem;
  padding: 0.95rem 0.6rem;
  border-radius: 6px;
  transition: background-color 0.15s;
}

.theme-migrations .obs-hero-stat:hover,
.theme-migrations .obs-hero-stat:focus-visible {
  background: rgb(255 255 255 / 0.06);
}

.theme-migrations .obs-hero-num {
  display: block;
  color: var(--obs-sand);
  font-size: 1.85rem;
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.02em;
}

.theme-migrations .obs-hero-label {
  display: block;
  margin-bottom: 0.25rem;
  color: var(--obs-ink);
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.3;
}

.theme-migrations .obs-hero-meta {
  display: block;
  color: var(--obs-ink-3);
  font-size: 0.8125rem;
  line-height: 1.5;
}

/* Période couverte par le chiffre : première ligne sous l'intitulé, plus lisible que le reste
   de la légende — les trois indicateurs ne couvrent pas toujours les mêmes mois. */
.theme-migrations .obs-hero-when {
  display: block;
  margin-bottom: 0.1rem;
  color: var(--obs-ink);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.45;
}

/* Rappel « données provisoires » près de la date : seulement quand le bouton ne le dit plus. */
.theme-migrations .obs-hero-provisional {
  display: none;
}

@media (max-width: 374px) {
  .theme-migrations .obs-hero-chipnote {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .theme-migrations .obs-hero-provisional {
    display: inline;
  }
}

@media (min-width: 768px) {
  .theme-migrations .obs-hero-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.5rem;
    padding-block: 0.75rem 1.75rem;
  }

  .theme-migrations .obs-hero-stats > li + li {
    border-top: 0;
  }

  .theme-migrations .obs-hero-stat {
    display: block;
    height: 100%;
    margin-inline: -1rem;
    padding: 1rem;
  }

  .theme-migrations .obs-hero-num {
    margin-bottom: 0.6rem;
    font-size: 2.75rem;
    line-height: 1;
  }
}

/* ── Sections ── */
/* Sous-titres : la hiérarchie typographique et l'espace suffisent, sans filet. */
.theme-migrations .obs-block-who {
  max-width: 44rem;
  margin-top: 0.5rem;
  color: var(--obs-ink-2);
  font-size: 1rem;
  line-height: 1.6;
}

.theme-migrations .obs-axis-title {
  margin-bottom: 0.75rem;
  color: var(--obs-ink-3);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

/* Synthèse Frontex : deux cartes marine (volumes annuels) et une carte sable
   (évolution, en marine). Ordinateur : trois colonnes. Téléphone : les deux années
   côte à côte, puis l'évolution sur toute la largeur. Traitement réservé aux
   synthèses majeures : ne pas le généraliser aux autres blocs. */
/* `.obs-dark` pose un fond marine : ici ce sont les cartes qui le portent. */
.theme-migrations .obs-synth.obs-dark {
  background: transparent;
}

.theme-migrations .obs-synth {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
  max-width: 46rem;
}

.theme-migrations .obs-synth-cell {
  min-width: 0;
  padding: 1.15rem 1.15rem 1.25rem;
  border-radius: 6px;
  background: var(--obs-navy);
}

.theme-migrations .obs-synth dt {
  color: var(--obs-ink-2);
  font-size: 0.8125rem;
  line-height: 1.35;
}

.theme-migrations .obs-synth dd {
  margin-top: 0.45rem;
  color: var(--obs-ink);
  font-size: clamp(1.75rem, 8.4vw, 2.6rem);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  white-space: nowrap;
}

.theme-migrations .obs-synth-cell.is-change {
  grid-column: 1 / -1;
  background: var(--obs-sand);
}

.theme-migrations .obs-synth .is-change dt,
.theme-migrations .obs-synth .is-change dd {
  color: var(--obs-navy);
}

@media (min-width: 640px) {
  .theme-migrations .obs-synth {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .theme-migrations .obs-synth-cell {
    padding: 1.4rem 1.6rem 1.5rem;
  }

  .theme-migrations .obs-synth-cell.is-change {
    grid-column: auto;
  }
}

/* Choix de la vue d'une figure : tient sur une ligne, même à 320 px. */
.theme-migrations .obs-views {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem 0.5rem;
}

@media (max-width: 400px) {
  .theme-migrations .obs-views {
    gap: 0.375rem;
  }

  .theme-migrations .obs-views .obs-chip {
    padding-inline: 0.6rem;
  }
}

/* Chiffres clés d'un bloc : deux ou trois valeurs, sans cadre. */
.theme-migrations .obs-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem 2.75rem;
}

.theme-migrations .obs-keys-num {
  color: var(--obs-ink);
  font-size: clamp(1.9rem, 6vw, 2.6rem);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
}

.theme-migrations .obs-keys-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.4rem;
  color: var(--obs-ink-2);
  font-size: 0.875rem;
  line-height: 1.35;
}

/* Périodes du bloc d'ouverture : sur une ligne dès que la colonne le permet. */
.theme-migrations .obs-shore-periods {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

@media (min-width: 1024px) {
  .theme-migrations .obs-shore-periods {
    gap: 0.3rem;
  }

  .theme-migrations .obs-shore-periods .obs-chip.is-small {
    padding-inline: 0.5rem;
    white-space: nowrap;
  }
}

.theme-migrations .obs-shore-source {
  color: var(--obs-ink);
  font-weight: 500;
  text-decoration: underline;
  text-decoration-color: var(--obs-rule);
  text-underline-offset: 3px;
}

.theme-migrations .obs-shore-source:hover {
  text-decoration-color: currentColor;
}

/* Deux figures côte à côte : leurs pieds (source, actions) s'alignent en bas de ligne. */
@media (min-width: 1280px) {
  .theme-migrations .obs-figrow > .obs-figure {
    display: flex;
    flex-direction: column;
  }

  .theme-migrations .obs-figrow > .obs-figure > :nth-last-child(2) {
    margin-bottom: 1.25rem;
  }

  .theme-migrations .obs-figrow > .obs-figure > .obs-figure-foot {
    margin-top: auto;
  }
}

/* Trois indicateurs sur une ligne : colonnes égales au téléphone, à la suite dès que
   la place existe. */
.theme-migrations .obs-keys.is-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
}

.theme-migrations .obs-keys.is-row .obs-keys-num {
  font-size: clamp(1.5rem, 7.4vw, 2.6rem);
  white-space: nowrap;
}

.theme-migrations .obs-keys.is-row .obs-keys-label {
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  font-size: 0.8125rem;
}

@media (min-width: 480px) {
  .theme-migrations .obs-keys.is-row {
    display: flex;
    flex-wrap: nowrap;
    gap: 2.25rem;
  }

  .theme-migrations .obs-keys.is-row .obs-keys-label {
    flex-direction: row;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.875rem;
    white-space: nowrap;
  }
}

/* Légende d'une répartition : pastille, catégorie, pourcentage de la source. */
.theme-migrations .obs-parts {
  display: grid;
  width: 100%;
  max-width: 16rem;
  gap: 0.6rem;
}

.theme-migrations .obs-parts li {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  padding-bottom: 0.55rem;
  border-bottom: 1px solid var(--obs-rule);
}

.theme-migrations .obs-parts li:last-child {
  border-bottom: 0;
}

.theme-migrations .obs-parts-swatch {
  width: 0.7rem;
  height: 0.7rem;
  flex: none;
  border-radius: 2px;
}

.theme-migrations .obs-parts-name {
  color: var(--obs-ink-2);
  font-size: 0.9375rem;
}

.theme-migrations .obs-parts-value {
  margin-left: auto;
  color: var(--obs-ink);
  font-size: 1.375rem;
  font-weight: 600;
  line-height: 1.1;
}

/* Évolution entre deux périodes, au-dessus des barres. */
.theme-migrations .obs-delta .obs-icon {
  align-self: center;
  color: var(--obs-ink-3);
}

.theme-migrations .obs-delta {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  margin-bottom: 1.25rem;
  color: var(--obs-ink-2);
  font-size: 0.875rem;
}

.theme-migrations .obs-delta strong {
  color: var(--obs-ink);
  font-size: 2rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
}

/* Tableau CILMI / Frontex : deux lignes, de grands chiffres. */
.theme-migrations .obs-compare th,
.theme-migrations .obs-compare td {
  padding: 0.8rem 0 0.8rem 1rem;
  border-bottom: 1px solid var(--obs-rule);
}

.theme-migrations .obs-compare :is(th, td):first-child {
  padding-left: 0;
}

.theme-migrations .obs-compare thead th {
  padding-block: 0 0.5rem;
  color: var(--obs-ink-3);
  font-size: 0.8125rem;
  font-weight: 500;
}

.theme-migrations .obs-compare tbody th {
  color: var(--obs-ink);
  font-size: 0.9375rem;
  font-weight: 600;
}

.theme-migrations .obs-compare tbody td {
  color: var(--obs-ink);
  font-size: clamp(1.15rem, 4.5vw, 1.5rem);
  font-weight: 600;
}

/* ── Séquences bleu nuit (bilan humain, carte) ── */
.theme-migrations .obs-sequence,
.theme-migrations .obs-explorer {
  margin-inline: -1.25rem;
}

.theme-migrations .obs-explorer,
.theme-migrations .obs-sequence-text {
  padding: 2.25rem 1.25rem;
}

/* Bilan humain : chiffre et texte sur bleu océan, photographie à côté. */
.theme-migrations .obs-sequence {
  display: grid;
  overflow: hidden;
}

.theme-migrations .obs-sequence-photo .obs-photo-frame {
  aspect-ratio: 16 / 9 !important;
}

.theme-migrations .obs-sequence-photo figcaption {
  margin: 0;
  padding: 0.5rem 1.25rem 0.75rem;
}

/* Période et statut du bilan, au-dessus du grand chiffre. */
.theme-migrations .obs-sequence-kicker {
  margin-bottom: 0.9rem;
  color: var(--obs-ink);
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  line-height: 1.4;
  text-transform: uppercase;
}

/* Part de la route des Canaries : le pourcentage, puis la répartition par bilan. */
.theme-migrations .obs-share {
  display: grid;
  gap: 2rem;
}

.theme-migrations .obs-share-lead {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  max-width: 24rem;
  color: var(--obs-ink-2);
  font-size: 1rem;
  line-height: 1.5;
}

.theme-migrations .obs-share-lead strong {
  color: var(--obs-navy);
  font-size: clamp(3rem, 12vw, 4.5rem);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
}

@media (min-width: 900px) {
  .theme-migrations .obs-share {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 3.5rem;
    align-items: start;
  }
}

.theme-migrations .obs-sequence-num {
  color: var(--obs-sand);
  font-size: clamp(4rem, 14vw, 7.5rem);
  line-height: 0.95;
}

@media (min-width: 640px) {
  .theme-migrations .obs-sequence,
  .theme-migrations .obs-explorer {
    margin-inline: 0;
    border-radius: 8px;
  }

  .theme-migrations .obs-explorer,
  .theme-migrations .obs-sequence-text {
    padding: 3rem 2.5rem;
  }
}

@media (min-width: 1024px) {
  .theme-migrations .obs-sequence.has-photo {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
    align-items: stretch;
  }

  .theme-migrations .obs-sequence-text {
    align-self: center;
  }

  .theme-migrations .obs-sequence-photo {
    position: relative;
    min-height: 26rem;
  }

  .theme-migrations .obs-sequence-photo .obs-photo-frame {
    position: absolute;
    inset: 0;
    aspect-ratio: auto !important;
  }

  /* Le crédit se lit sur l'image, en bas. */
  .theme-migrations .obs-sequence-photo figcaption {
    position: absolute;
    inset: auto 0 0;
    padding: 2rem 1rem 0.6rem;
    background: linear-gradient(transparent, rgb(7 29 43 / 0.82));
    color: #c9d8de;
  }
}

/* ── Qui part du Sénégal ? : ouverture sur fond sable clair ── */
.theme-migrations .obs-shore {
  display: grid;
  overflow: hidden;
  margin-inline: -1.25rem;
  background: var(--obs-sand-soft);
}

.theme-migrations .obs-shore-text {
  padding: 1.75rem 1.25rem 2rem;
}

.theme-migrations .obs-shore-photo figcaption {
  margin: 0;
  padding: 0.5rem 1.25rem 0.75rem;
}

@media (min-width: 640px) {
  .theme-migrations .obs-shore {
    margin-inline: 0;
    border-radius: 8px;
  }

  .theme-migrations .obs-shore-text {
    padding: 2.5rem;
  }
}

@media (min-width: 1024px) {
  .theme-migrations .obs-shore.has-photo {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  }

  .theme-migrations .obs-shore-text {
    align-self: center;
  }

  .theme-migrations .obs-shore-photo {
    position: relative;
    min-height: 22rem;
  }

  .theme-migrations .obs-shore-photo .obs-photo-frame {
    position: absolute;
    inset: 0;
    aspect-ratio: auto !important;
  }

  .theme-migrations .obs-shore-photo figcaption {
    position: absolute;
    inset: auto 0 0;
    padding: 2rem 1rem 0.6rem;
    background: linear-gradient(transparent, rgb(7 29 43 / 0.78));
    color: #e6edf0;
  }

  .theme-migrations .obs-shore-photo figcaption :is(span, a) {
    color: inherit;
  }
}

/* ── Fin de page : d'où viennent ces données ? ── */
.theme-migrations .obs-origin {
  border-top: 1px solid var(--obs-rule);
  background: var(--obs-surface-2);
}

.theme-migrations .obs-origin-inner {
  display: grid;
  gap: 1.75rem;
  padding-block: 2.75rem;
}

.theme-migrations .obs-origin-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem 1.5rem;
  font-size: 0.9375rem;
}

@media (min-width: 1024px) {
  .theme-migrations .obs-origin-inner {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 3rem;
    padding-block: 3.5rem;
  }

  .theme-migrations .obs-origin-actions {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
