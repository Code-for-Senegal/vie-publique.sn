<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { expandMonths, frontexRows, observationToRow } from '#shared/migrations';
import {
  MIGRATIONS_LEGACY_ANCHORS,
  MIGRATIONS_MAP_VIEWS,
  MIGRATIONS_PATHS,
  MIGRATIONS_SECTIONS,
  type MigrationsMapView,
  useMigrationsPresenting,
} from '~/config/migrations';
import photosJson from '~/assets/data/migrations/photos.json';
import type { BarRow } from '~/components/Migrations/BarRows.vue';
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
// Portraits : une sélection de huit au plus — l'annuaire a sa propre page.
const { events, portraits, demo } = await useMigrationsEditorial();

/** Photographies éditoriales validées, par emplacement (`null` = rien n'est rendu). */
const photos = photosJson.emplacements as Record<string, MigrationsPhoto | null>;
/** Repère de mise en page d'une photo attendue : démonstration seulement. */
const slot = (text: string) => (demo ? text : '');

// ─── 01 · Ouverture ──────────────────────────────────────────────────────────

const latestToll = toll.filter((t) => !t.partial && t.atlantic).at(-1) ?? null;
const partialPersons = arrivals.partial?.persons.at(-1) ?? null;
const partialPersonsPrev = arrivals.partial?.persons.at(-2) ?? null;
const lastDeparture = departures.at(-1) ?? null;

// Chiffres clés : période au choix (paramètre d'URL `chiffres`). Par défaut, la plus
// récente. Chaque chiffre garde sa période et sa source : rien n'est aligné de force.
const { headlines } = model;
const initialHeadline = queryValue('chiffres');
const headlineKey = ref(
  headlines.some((h) => h.key === initialHeadline) ? initialHeadline! : (headlines[0]?.key ?? ''),
);
const headline = computed(() => headlines.find((h) => h.key === headlineKey.value) ?? headlines[0]);

// Carte de l'ouverture : le survol nomme le pays, le clic ouvre la carte détaillée.
const heroHover = ref<string | null>(null);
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
    ? `En ${arrivals.latest.year}, les arrivées ont ${arrivals.changePct < 0 ? 'reculé' : 'augmenté'} de ${absPct(arrivals.changePct)} par rapport à ${arrivals.previous.year}`
    : 'Arrivées par la mer aux îles Canaries';

const partialTitle =
  arrivals.partial && partialPersons && partialPersonsPrev && arrivals.partial.changePct !== null
    ? `${cap(arrivals.partial.rangeLabel)} ${partialPersons.year} : ${absPct(arrivals.partial.changePct)} d’arrivées ${arrivals.partial.changePct > 0 ? 'de plus' : 'de moins'} qu’à la même période de ${partialPersonsPrev.year}`
    : '';

const yearBars = (values: { year: number; value: number }[]): BarRow[] =>
  values.map((v, i) => ({
    label: String(v.year),
    value: v.value,
    tone: i === values.length - 1 ? 'strong' : 'soft',
    note: i === values.length - 1 ? 'provisoire' : undefined,
  }));

// Focus Sénégal : détections Frontex par nationalité (série mensuelle).
const RECENT_LINES = 3;
const RECENT_MATRIX = 4;
const frontexLineYears = frontex.years.slice(-RECENT_LINES);
const frontexLatest = frontex.years.at(-1) ?? null;
const frontexUnit = snapshot.frontex.unite;
const showHistory = ref(queryValue('historique') === '1');
const frontexMatrixYears = computed(() =>
  [...(showHistory.value ? frontex.years : frontex.years.slice(-RECENT_MATRIX))].reverse(),
);
const frontexRowsOf = (years: { year: number }[]) =>
  years.flatMap((y) => frontexRows(snapshot, y.year));

const senegaleseRows: MigrationsDataRow[] = model.senegalese.flatMap((y) => [
  ...rowsOf(y.cilmi),
  ...frontexRows(snapshot, y.year),
]);

// ─── 03 · Bilan humain ───────────────────────────────────────────────────────

const tollAnnual = toll.filter((t) => !t.partial);
const tollPartial = toll.filter((t) => t.partial);
const tollMax = Math.max(...toll.map((t) => t.total?.value ?? 0), 1);
const tollRows = (periods: typeof toll) => periods.flatMap((t) => rowsOf(t.total, t.atlantic));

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
  })),
);
const departureBars = (pick: 'persons' | 'boats'): BarRow[] =>
  departures
    .filter((d) => d[pick] !== null)
    .map((d) => ({
      label: expandMonths(d.periode),
      value: d[pick]!,
      tone: d.key === periodKeySelected.value ? 'strong' : 'soft',
    }));

// ─── 05 · Explorer les territoires ───────────────────────────────────────────

const initialView = queryValue('vue');
const mapView = ref<MigrationsMapView>(
  MIGRATIONS_MAP_VIEWS.some((v) => v.id === initialView)
    ? (initialView as MigrationsMapView)
    : 'route',
);
const mapIndicator = ref<'personnes' | 'pirogues'>(
  queryValue('indicateur') === 'pirogues' ? 'pirogues' : 'personnes',
);
const mapSelected = ref(queryValue('lieu') ?? '');
const mapCumul = ref(queryValue('cumul') === '1');

/** « Voir les départs au Sénégal » / « Voir sur la carte » : l'ancre fait défiler, on règle la vue. */
const showDepartures = () => {
  mapView.value = 'departs';
  mapCumul.value = false;
  mapSelected.value = '';
};
const locateEvent = (id: string) => {
  mapView.value = 'evenements';
  mapSelected.value = id;
};
/** Clic sur un pays de la carte d'ouverture : même pays, dans la carte détaillée. */
const openRoutePlace = (id: string) => {
  mapView.value = 'route';
  mapSelected.value = id;
  window.location.hash = 'carte';
};

// ─── 06 · Actualités et chronologie ──────────────────────────────────────────

// Directus en lecture seule. Un échec ne casse rien : le bloc est simplement omis.
// Seuls les articles voyagent dans la page : les documents liés sont sur Ressources.
const { data: articles, error: relatedError } = await useAsyncData<MigrationsRelatedItem[]>(
  'migrations-articles',
  () => $fetch<MigrationsRelatedContent>('/api/migrations/ressources').then((r) => r.articles),
  { default: () => [] },
);
/** Trois articles illustrés en tête de rubrique ; les suivants en brèves. */
const leadArticles = computed(() => articles.value.slice(0, 3));
const briefArticles = computed(() => articles.value.slice(3, 9));
const chronoPlace = ref(queryValue('localite') ?? '');
const chronoYear = ref(queryValue('annee-chrono') ?? '');

// ─── 07 · Les visages du drame ───────────────────────────────────────────────

// Ancien lien partagé `?fiche=<id>` (V2) : les portraits ont désormais leur page.
if (queryValue('fiche')) {
  await navigateTo(MIGRATIONS_PATHS.faces, { redirectCode: 301 });
}

// ─── Section active, anciennes ancres, mode présentation ─────────────────────

const presenting = useMigrationsPresenting();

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
  // « Mode présentation » demandé depuis une autre page de l'Observatoire.
  if (queryValue('presentation') === '1') nextTick(() => (presenting.value = true));
});

// ─── SEO (en dernier : rien au-dessus ne doit être déclaré après) ────────────

const seoTitle = 'Migrations au Sénégal – Chiffres et statistiques | Observatoire des migrations';
const seoDescription =
  'Arrivées aux Canaries, départs signalés au Sénégal, bilan humain de la route atlantique : les chiffres, leurs sources et leurs limites, mis à jour par Vie Publique Sénégal.';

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
useHead({
  titleTemplate: '%s',
  link: [{ rel: 'canonical', href: `${siteUrl}${MIGRATIONS_PATHS.dashboard}` }],
});
</script>

<template>
  <div>
    <!-- Aperçu de développement : rappelle que rien de ce qui suit n'est réel -->
    <DevOnly>
      <p v-if="demo" class="obs-demo" role="status">
        Aperçu de développement · portraits et événements <strong>fictifs</strong>, absents du site
        public.
      </p>
    </DevOnly>

    <!-- ══ 01 · Ouverture : bandeau bleu océan, pleine largeur ══ -->
    <section id="vue-ensemble" class="obs-hero" aria-labelledby="vue-ensemble-titre">
      <div class="obs-dark obs-hero-band">
        <div class="obs-wrap obs-hero-inner">
          <div class="obs-hero-text">
            <p
              class="obs-accent flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em]"
            >
              <MigrationsLogo :size="22" class="obs-t1" />
              Observatoire des migrations
            </p>
            <h1
              id="vue-ensemble-titre"
              tabindex="-1"
              class="obs-serif obs-t1 mt-4 text-[33px] leading-[1.08] sm:mt-5 sm:text-[50px] xl:text-[60px]"
            >
              La route atlantique vers les Canaries
            </h1>
            <p class="obs-t2 mt-4 max-w-xl text-[17px] leading-relaxed sm:mt-6 sm:text-xl">
              Suivez les arrivées aux Canaries, les départs signalés au Sénégal et le bilan humain
              des traversées.
            </p>
            <p class="mt-6 flex flex-wrap gap-3 sm:mt-8">
              <a href="#arrivees" class="obs-cta is-primary">Explorer les données</a>
              <a href="#carte" class="obs-cta" @click="showDepartures">
                Voir les départs au Sénégal
              </a>
            </p>
          </div>
        </div>

        <!-- Carte réelle de la côte ouest-africaine, fondue dans le bandeau -->
        <div class="obs-hero-map">
          <div class="obs-hero-mapcrop">
            <MigrationsMap
              uid="obs-ouverture-carte"
              view="route"
              arcs
              animate
              title="Carte de la côte ouest-africaine et des îles Canaries"
              :description="`Le Sénégal est mis en évidence. Pays d’embarquement cités par l’OIM : ${embarkation?.countries.join(', ') ?? 'non disponibles'}. Destination : îles Canaries. Les courbes sont schématiques. Choisir un pays ouvre la carte détaillée.`"
              :cited="embarkation?.countries ?? []"
              :selected="heroHover"
              @hover="heroHover = $event"
              @select="openRoutePlace"
            />
          </div>
          <!-- Légende : dit ce que les courbes ne sont pas -->
          <p class="obs-hero-legend" aria-live="polite">
            <template v-if="heroPlaceLabel">
              <strong class="obs-t1 font-semibold">{{ heroPlaceLabel }}</strong>
              <span class="hidden lg:inline"> · cliquer pour ouvrir la carte détaillée</span>
            </template>
            <template v-else>
              <span class="obs-hero-legend-arc" aria-hidden="true" />
              Courbes schématiques : elles relient les pays d’embarquement cités aux Canaries, sans
              figurer d’itinéraire ni de volume.
            </template>
          </p>
        </div>

        <!-- Chiffres clés : période au choix, chaque chiffre mène à sa section -->
        <div v-if="headline" class="obs-wrap obs-hero-figures">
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
                {{ h.year }}<template v-if="h.provisional"> · Provisoire</template>
              </button>
            </div>
            <p class="obs-t3 text-[13px]">Données actualisées le {{ consolidation }}</p>
          </div>

          <ul class="obs-hero-stats" aria-live="polite">
            <li v-if="headline.arrivals">
              <a href="#arrivees" class="obs-hero-stat group">
                <span class="obs-hero-num obs-num">{{
                  formatNumber(headline.arrivals.value)
                }}</span>
                <span class="min-w-0">
                  <span class="obs-t1 block text-[15px] font-medium group-hover:underline">
                    personnes arrivées par la mer aux Canaries
                  </span>
                  <span class="obs-t3 mt-1 block text-[13px] leading-snug first-letter:uppercase">
                    {{ headline.arrivals.periode
                    }}<template v-if="!headline.provisional"> {{ headline.year }}</template> ·
                    toutes nationalités<template v-if="headline.boats !== null">
                      · {{ formatNumber(headline.boats) }} embarcations</template
                    >
                  </span>
                  <span class="obs-t3 block text-[13px]"
                    >Source : {{ headline.arrivals.source }}</span
                  >
                </span>
              </a>
            </li>
            <li>
              <a href="#bilan-humain" class="obs-hero-stat group">
                <span class="obs-hero-num obs-num">
                  {{ headline.toll ? formatNumber(headline.toll.value) : '—' }}
                </span>
                <span class="min-w-0">
                  <span class="obs-t1 block text-[15px] font-medium group-hover:underline">
                    décès et disparitions documentés sur la route atlantique
                  </span>
                  <span
                    v-if="headline.toll"
                    class="obs-t3 mt-1 block text-[13px] leading-snug first-letter:uppercase"
                  >
                    {{ headline.toll.periode
                    }}<template v-if="headline.toll.periode === 'année complète'">
                      {{ headline.year }}</template
                    >
                  </span>
                  <span v-else class="obs-t3 mt-1 block text-[13px] leading-snug">
                    Aucun bilan publié pour cette période
                  </span>
                  <span v-if="headline.toll" class="obs-t3 block text-[13px]">
                    Source : {{ headline.toll.source }}
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a href="#arrivees" class="obs-hero-stat group">
                <span class="obs-hero-num obs-num">
                  {{ headline.change ? signedPct(headline.change.pct) : '—' }}
                </span>
                <span class="min-w-0">
                  <span class="obs-t1 block text-[15px] font-medium group-hover:underline">
                    <template v-if="headline.change">
                      d’arrivées {{ headline.change.basis }}
                    </template>
                    <template v-else>évolution des arrivées non calculée</template>
                  </span>
                  <span class="obs-t3 mt-1 block text-[13px] leading-snug">
                    <template v-if="headline.change && headline.provisional">
                      Comparaison à date égale, jamais avec une année complète
                    </template>
                    <template v-else-if="headline.change">Deux années civiles complètes</template>
                    <template v-else>{{ headline.changeMissing }}</template>
                  </span>
                </span>
              </a>
            </li>
          </ul>
          <p class="obs-t3 pb-7 pt-4 text-[13px] leading-relaxed">
            <template v-if="headline.provisional && headline.arrivals && headline.toll">
              <strong class="obs-t2 font-semibold"
                >Chiffres provisoires, arrêtés à des dates différentes :</strong
              >
              arrivées {{ headline.arrivals.periode }}, victimes documentées
              {{ headline.toll.periode }}.
            </template>
            Les victimes documentées ne sont pas un sous-ensemble des personnes arrivées : les deux
            chiffres viennent de sources différentes.
          </p>
        </div>
      </div>
    </section>

    <!-- ══ Après l'ouverture : sommaire latéral collant + sections ══ -->
    <div class="obs-wrap lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
      <aside class="hidden pt-16 lg:block">
        <MigrationsSommaire :sections="MIGRATIONS_SECTIONS" />
      </aside>

      <div class="min-w-0 pb-16">
        <!-- ══ 02 · Arrivées ══ -->
        <MigrationsSection
          id="arrivees"
          numero="02"
          kicker="Arrivées"
          title="Les arrivées aux Canaries"
          lead="Le ministère espagnol de l’Intérieur compte les personnes arrivées par la mer, toutes nationalités confondues ; ce chiffre ne dit rien du pays de départ."
        >
          <div class="grid gap-x-14 gap-y-12 xl:grid-cols-2">
            <MigrationsFigure
              v-if="arrivals.years.length"
              id="fig-arrivees-annuelles"
              method="evolutions"
              :title="arrivalsTitle"
              subtitle="Personnes arrivées par la mer aux îles Canaries, années complètes"
              :periode="`${arrivals.years[0]!.year}–${arrivals.latest!.year}`"
              unite="personnes"
              :rows="rowsOf(...arrivals.years)"
              csv-name="observatoire-migrations-arrivees-annuelles"
            >
              <MigrationsColumnChart
                :items="arrivals.years.map((y) => ({ label: String(y.year), value: y.value }))"
              />
              <template #method>
                <p>Années civiles complètes. Les colonnes partent de zéro.</p>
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

            <MigrationsFigure
              v-if="arrivals.partial"
              id="fig-arrivees-a-date"
              method="evolutions"
              :title="partialTitle"
              subtitle="Comparaison à date égale : deux unités, deux échelles."
              :periode="`janv.–nov. ${arrivals.partial.persons.map((p) => p.year).join(' et ')}`"
              unite="personnes ; embarcations"
              :rows="rowsOf(...arrivals.partial.persons, ...arrivals.partial.boats)"
              csv-name="observatoire-migrations-arrivees-janvier-novembre"
            >
              <div class="grid gap-8 sm:grid-cols-2">
                <div>
                  <p class="obs-axis-title">Personnes</p>
                  <MigrationsBarRows :items="yearBars(arrivals.partial.persons)" />
                </div>
                <div v-if="arrivals.partial.boats.length">
                  <p class="obs-axis-title">Embarcations</p>
                  <MigrationsBarRows :items="yearBars(arrivals.partial.boats)" />
                </div>
              </div>
              <template #method>
                <p>
                  Cumuls {{ arrivals.partial.rangeLabel }}, provisoires et révisables. Ils ne se
                  comparent qu’entre eux, jamais aux années complètes.
                </p>
              </template>
            </MigrationsFigure>
          </div>

          <!-- Focus Sénégal : détections Frontex par nationalité -->
          <div class="obs-block mt-16">
            <h3 class="obs-block-title">Focus Sénégal</h3>
            <p class="obs-block-who">
              Détections de personnes de nationalité sénégalaise sur la route ouest-africaine, par
              voie maritime, enregistrées chaque mois par <MigrationsSigle s="Frontex" />. Une même
              personne peut être comptée plus d’une fois. Cette série ne mesure ni les départs du
              Sénégal, ni les arrivées toutes nationalités.
            </p>

            <div class="mt-8 space-y-12">
              <MigrationsFigure
                v-if="frontexLatest"
                id="fig-frontex-courbe"
                method="ecarts"
                :title="`Détections mensuelles de ressortissants sénégalais, ${frontexLineYears.map((y) => y.year).join(', ')}`"
                :subtitle="`La courbe ${frontexLatest.year} s’arrête à ${frontex.lastMonthLabel}, dernier mois publié ; ses valeurs sont révisables.`"
                :periode="`janv. ${frontexLineYears[0]!.year} – ${frontex.lastMonthLabel}`"
                :unite="frontexUnit"
                :rows="frontexRowsOf(frontexLineYears)"
                csv-name="observatoire-migrations-frontex-senegal-mensuel"
              >
                <MigrationsFrontexChart :years="frontexLineYears" :unite="frontexUnit" />
                <template #method>
                  <p>
                    Série « nationalité : Sénégal », route ouest-africaine (Western African Route),
                    frontière maritime. Les détections ne sont pas dédoublonnées. Aucun mois n’est
                    interpolé : un mois non publié n’a pas de point.
                  </p>
                </template>
              </MigrationsFigure>

              <MigrationsFigure
                id="fig-frontex-matrice"
                method="donnees-manquantes"
                title="La saisonnalité, mois par mois"
                :subtitle="
                  showHistory
                    ? `Toutes les années publiées, de ${frontex.years[0]!.year} à ${frontexLatest!.year}`
                    : `Les ${frontexMatrixYears.length} dernières années. Chaque case porte sa valeur.`
                "
                :periode="`${frontexMatrixYears.at(-1)!.year} – ${frontex.lastMonthLabel}`"
                :unite="frontexUnit"
                :rows="frontexRowsOf([...frontexMatrixYears].reverse())"
                :csv-name="`observatoire-migrations-frontex-senegal-${showHistory ? 'historique' : 'recent'}`"
                :share-query="{ historique: showHistory ? '1' : '' }"
              >
                <!-- Au-dessus de la matrice : déplier l’historique ne déplace pas ce qu’on lit -->
                <p class="mb-4">
                  <button
                    type="button"
                    class="obs-chip is-small"
                    :aria-pressed="showHistory"
                    @click="showHistory = !showHistory"
                  >
                    {{
                      showHistory
                        ? 'Revenir aux années récentes'
                        : `Afficher l’historique depuis ${frontex.years[0]!.year}`
                    }}
                  </button>
                </p>
                <MigrationsFrontexMatrix :years="frontexMatrixYears" :max="frontex.max" />
                <template #method>
                  <p>
                    Même série que la courbe. La teinte suit la racine carrée de la valeur, sur une
                    échelle commune à toutes les années. « 0 » est une valeur publiée ; « — »
                    signale un mois non publié.
                  </p>
                </template>
              </MigrationsFigure>
            </div>
          </div>

          <!-- Pourquoi les chiffres diffèrent-ils ? -->
          <div class="obs-block mt-16" aria-labelledby="ecarts-titre">
            <h3 id="ecarts-titre" class="obs-block-title">Pourquoi les chiffres diffèrent-ils ?</h3>
            <p class="obs-block-who">
              Deux organismes comptent les Sénégalais arrivés aux Canaries, sans mesurer la même
              chose : le <MigrationsSigle s="CILMI" /> annonce des personnes (chiffres du
              <MigrationsSigle s="CCADM" /> rapportés par l’<MigrationsSigle s="APS" />), Frontex
              des détections.
            </p>

            <div class="mt-6 grid gap-x-12 gap-y-8 md:grid-cols-2">
              <div v-for="y in model.senegalese" :key="y.year">
                <p class="obs-t1 obs-num text-sm font-semibold">{{ y.year }}</p>
                <dl class="obs-rule mt-2 border-t">
                  <div
                    v-if="y.cilmi"
                    class="obs-rule flex items-baseline justify-between gap-4 border-b py-2.5"
                  >
                    <dt class="obs-t2 text-sm">CILMI, via l’APS</dt>
                    <dd class="obs-t1 obs-num text-xl font-semibold">
                      {{ formatNumber(y.cilmi.value) }}
                      <span class="obs-t2 text-sm font-normal">personnes</span>
                    </dd>
                  </div>
                  <div
                    v-if="y.frontexTotal !== null"
                    class="obs-rule flex items-baseline justify-between gap-4 border-b py-2.5"
                  >
                    <dt class="obs-t2 text-sm">Frontex</dt>
                    <dd class="obs-t1 obs-num text-xl font-semibold">
                      {{ formatNumber(y.frontexTotal) }}
                      <span class="obs-t2 text-sm font-normal">détections</span>
                    </dd>
                  </div>
                </dl>
                <p
                  v-if="y.cilmi && y.frontexTotal !== null"
                  class="obs-t2 mt-3 text-sm leading-relaxed"
                >
                  <template v-if="y.frontexJanNov === y.cilmi.value">
                    De janvier à novembre, Frontex enregistre exactement
                    <span class="obs-num">{{ formatNumber(y.frontexJanNov) }}</span> détections,
                    puis <span class="obs-num">{{ formatNumber(y.frontexDec!) }}</span> en décembre.
                    La date d’arrêté des chiffres du CCADM reste à confirmer.
                  </template>
                  <template v-else>
                    Écart de
                    <span class="obs-num">{{
                      formatNumber(Math.abs(y.frontexTotal - y.cilmi.value))
                    }}</span
                    >, non résolu à ce jour.
                  </template>
                </p>
              </div>
            </div>

            <MigrationsFigure
              id="fig-ecarts-senegalais"
              method="ecarts"
              class="mt-6"
              title="Les deux mesures ne s’additionnent pas et ne se moyennent pas"
              subtitle="Le HCR reprend les données de Frontex pour les nationalités : ce n’est pas une confirmation indépendante."
              :periode="
                model.senegalese
                  .map((y) => y.year)
                  .reverse()
                  .join(' et ')
              "
              unite="personnes (CILMI) ; détections (Frontex)"
              :rows="senegaleseRows"
              csv-name="observatoire-migrations-ressortissants-senegalais"
            />
          </div>
        </MigrationsSection>

        <!-- ══ 03 · Bilan humain ══ -->
        <MigrationsSection
          id="bilan-humain"
          numero="03"
          kicker="Bilan humain"
          title="Le bilan humain des traversées"
          lead="Caminando Fronteras recense les personnes mortes ou disparues sur les routes vers l’Espagne, à partir des alertes reçues et des familles."
        >
          <MigrationsPhoto
            :photo="photos['bilan-humain'] ?? null"
            ratio="21/9"
            sizes="(min-width: 1280px) 60rem, 100vw"
            class="mb-8"
            :placeholder="
              slot(
                'Panoramique du littoral ou d’un quai de pêche, sans personne identifiable. 2 400 × 1 030 px minimum (21:9), JPEG ou WebP.',
              )
            "
          />
          <!-- Séquence courte, bleu profond : composition typographique -->
          <div v-if="latestToll?.atlantic" class="obs-dark obs-sequence">
            <p class="obs-sequence-num obs-serif obs-num">
              {{ formatNumber(latestToll.atlantic.value) }}
            </p>
            <p class="obs-t1 mt-4 max-w-xl text-xl leading-snug sm:text-2xl">
              personnes mortes ou disparues sur la route atlantique vers les Canaries,
              {{ latestToll.label }}.
            </p>
            <p class="obs-t2 mt-4 max-w-xl text-[15px] leading-relaxed">
              Décès et disparitions réunis, comme dans la publication de Caminando Fronteras. Ce
              recensement ne compte que les cas dont le collectif a eu connaissance.
            </p>
            <p class="mt-6 text-[15px]">
              <a href="#visages" class="obs-link">Derrière ces chiffres : les visages du drame</a>
            </p>
          </div>

          <div class="mt-12 max-w-3xl space-y-12">
            <MigrationsFigure
              v-if="tollAnnual.length"
              id="fig-bilan-humain"
              method="bilan-humain"
              title="La route atlantique concentre l’essentiel des victimes documentées"
              subtitle="Chaque barre part de zéro : route atlantique, puis autres routes vers l’Espagne, total au bout. Les périodes n’ont pas toutes la même durée."
              :periode="`${tollAnnual[0]!.year}–${tollAnnual.at(-1)!.year}`"
              unite="personnes (décès et disparitions réunis)"
              :rows="tollRows(tollAnnual)"
              csv-name="observatoire-migrations-bilan-humain"
            >
              <MigrationsTollStack :periods="tollAnnual" :max="tollMax" />
              <template #method>
                <p>
                  « Autres routes vers l’Espagne » est calculé par différence : total publié moins
                  route atlantique. Les bilans 2024 et 2025 sont arrêtés au 15 décembre.
                </p>
                <p>
                  Aucun taux de mortalité ni de létalité n’est calculé : rapporter ces victimes aux
                  arrivées mélangerait des sources et des périmètres différents.
                </p>
              </template>
            </MigrationsFigure>
            <p v-else class="obs-empty">Le bilan humain n’est pas disponible.</p>

            <MigrationsFigure
              v-if="tollPartial.length"
              id="fig-bilan-humain-partiel"
              method="bilan-humain"
              :title="`À part : ${tollPartial.map((t) => t.label).join(', ')}`"
              subtitle="Cinq mois seulement : à ne pas comparer aux bilans ci-dessus. Même échelle."
              :periode="tollPartial.map((t) => t.periode).join(' ; ')"
              unite="personnes (décès et disparitions réunis)"
              :rows="tollRows(tollPartial)"
              csv-name="observatoire-migrations-bilan-humain-periode-partielle"
            >
              <MigrationsTollStack :periods="tollPartial" :max="tollMax" no-legend />
            </MigrationsFigure>
          </div>
        </MigrationsSection>

        <!-- ══ 04 · Qui part du Sénégal ? ══ -->
        <MigrationsSection
          id="profils"
          numero="04"
          kicker="Départs observés"
          title="Qui part du Sénégal ?"
          :share-query="{ periode: periodKeySelected }"
        >
          <template #lead>
            Les points focaux de l’<MigrationsSigle s="OIM" /> signalent des départs sur le littoral
            sénégalais ; ces observations sont partielles et ne décrivent pas les personnes arrivées
            aux Canaries.
          </template>

          <MigrationsPhoto
            :photo="photos['profils'] ?? null"
            ratio="16/9"
            sizes="(min-width: 1280px) 48rem, 100vw"
            class="mb-8 max-w-3xl"
            :placeholder="
              slot(
                'Vie quotidienne sur le littoral (pirogues à quai, retour de pêche), sans personne identifiable. 1 800 × 1 010 px minimum (16:9), JPEG ou WebP.',
              )
            "
          />

          <!-- Sélecteur local : ne recharge rien, ne déplace pas la page -->
          <div
            v-if="departures.length > 1"
            class="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Période des départs signalés"
          >
            <span class="obs-t3 mr-1 text-sm">Période</span>
            <button
              v-for="d in departures"
              :key="d.key"
              type="button"
              class="obs-chip"
              :class="{ 'is-on': d.key === periodKeySelected }"
              :aria-pressed="d.key === periodKeySelected"
              @click="periodKeySelected = d.key"
            >
              {{ expandMonths(d.periode) }}
            </button>
          </div>

          <div v-if="departure" class="mt-10 grid gap-x-14 gap-y-14 xl:grid-cols-2">
            <!-- Personnes et embarcations -->
            <MigrationsFigure
              id="fig-departs-signales"
              method="arrivees-departs"
              :title="`${formatNumber(departure.persons ?? 0)} personnes à bord de ${formatNumber(departure.boats ?? 0)} embarcations signalées en ${expandMonths(departure.periode).toLowerCase()}`"
              subtitle="Période choisie en foncé, les autres en clair"
              :periode="expandMonths(departure.periode)"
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
              <p class="mt-5 text-sm">
                <a href="#carte" class="obs-link" @click="showDepartures">
                  Voir ces départs sur la carte
                </a>
              </p>
              <template #method>
                <p>
                  Embarcations dont le départ a été signalé aux points focaux de l’OIM (outil
                  <MigrationsSigle s="DAMT" />). Les départs empêchés ne sont pas comptés ; la
                  couverture du littoral est partielle. Ces chiffres ne donnent ni le total des
                  départs, ni le nombre d’arrivées.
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

            <!-- Nationalités -->
            <MigrationsFigure
              v-if="nationalityBars.length"
              id="fig-nationalites"
              method="nationalite"
              :title="`Nationalité des personnes observées au départ, ${expandMonths(departure.periode).toLowerCase()}`"
              subtitle="Part des personnes observées, de 0 à 100 %. « Non renseignée » en gris, en dernier."
              :periode="expandMonths(departure.periode)"
              unite="% des personnes observées"
              :rows="departure.nationalities.map((n) => observationToRow(n.obs))"
              :csv-name="`observatoire-migrations-nationalites-${departure.key}`"
              :share-query="{ periode: periodKeySelected }"
            >
              <MigrationsBarRows :items="nationalityBars" :max="100" suffix="%" track />
              <template #method>
                <p>
                  Personnes à bord des embarcations observées au départ du Sénégal. Une nationalité
                  absente de la liste n’a pas été publiée pour cette période : elle ne vaut pas
                  zéro. Aucun effectif n’est recalculé à partir de ces pourcentages arrondis.
                </p>
              </template>
            </MigrationsFigure>
            <div v-else class="obs-emptybox">
              <p class="obs-t1 font-semibold">
                Pas de répartition par nationalité pour
                {{ expandMonths(departure.periode).toLowerCase() }}
              </p>
              <p class="obs-t2 mt-2 text-[15px] leading-relaxed">
                Le bulletin de cette période ne publie pas de ventilation exploitable. Elle n’est ni
                estimée, ni reprise d’une autre période.
              </p>
            </div>

            <!-- Hommes, femmes, enfants -->
            <MigrationsFigure
              v-if="sexAge.length"
              id="fig-hommes-femmes-enfants"
              method="donnees-manquantes"
              title="Hommes, femmes et enfants parmi les personnes observées"
              subtitle="Chaque barre totalise 100 %. Les valeurs sont écrites sous la barre."
              :periode="
                sexAge.length > 1
                  ? `${expandMonths(sexAge[0]!.periode)} à ${expandMonths(sexAge.at(-1)!.periode).toLowerCase()}`
                  : expandMonths(sexAge[0]!.periode)
              "
              unite="% des personnes observées"
              :rows="sexAge.flatMap((p) => p.segments.map((s) => observationToRow(s.obs)))"
              csv-name="observatoire-migrations-hommes-femmes-enfants"
              :share-query="{ periode: periodKeySelected }"
            >
              <MigrationsStackedBars
                :periods="sexAge.map((p) => ({ ...p, periode: expandMonths(p.periode) }))"
                :current="expandMonths(departure.periode)"
              />
              <template #method>
                <p>
                  Trois catégories publiées par l’OIM. La ventilation est partielle : elle ne dit ni
                  le sexe des enfants, ni l’âge des adultes.
                </p>
              </template>
            </MigrationsFigure>

            <!-- Opérations, à part -->
            <MigrationsFigure
              v-if="operations.arrested || operations.boats"
              id="fig-operations"
              method="arrivees-departs"
              :title="`À part : opérations recensées par le CILMI en ${operations.year}`"
              subtitle="Ces opérations des autorités sénégalaises ne s’ajoutent pas aux départs signalés."
              :periode="operations.year"
              unite="personnes ; embarcations"
              :rows="rowsOf(operations.arrested, operations.boats)"
              csv-name="observatoire-migrations-operations-senegal"
            >
              <dl class="grid grid-cols-2 gap-6">
                <div v-if="operations.arrested">
                  <dd class="obs-t1 obs-num text-3xl font-semibold">
                    {{ formatNumber(operations.arrested.value) }}
                  </dd>
                  <dt class="obs-t2 mt-1 text-sm">personnes interpellées</dt>
                </div>
                <div v-if="operations.boats">
                  <dd class="obs-t1 obs-num text-3xl font-semibold">
                    {{ formatNumber(operations.boats.value) }}
                  </dd>
                  <dt class="obs-t2 mt-1 text-sm">embarcations arraisonnées</dt>
                </div>
              </dl>
              <p class="obs-warning mt-5">
                <strong>À lire avec prudence.</strong> Valeurs relevées sur les compteurs du site
                officiel du CILMI ; le rapport complet n’a pas encore été obtenu.
              </p>
            </MigrationsFigure>
          </div>
          <p v-else class="obs-empty mt-6">Aucun départ signalé n’est disponible.</p>
        </MigrationsSection>

        <!-- ══ 05 · Explorer les territoires : séquence bleu nuit ══ -->
        <MigrationsSection
          id="carte"
          numero="05"
          kicker="Carte"
          title="Explorer les territoires"
          lead="Une carte, trois lectures : la route atlantique, les lieux de départ signalés sur le littoral sénégalais et les événements documentés."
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
          title="Actualités et chronologie des drames"
          lead="Les articles de la rédaction, puis les drames documentés, un par un, avec leur bilan et leurs sources."
          :share-query="{ localite: chronoPlace, 'annee-chrono': chronoYear }"
        >
          <!-- Articles de Vie-Publique.sn étiquetés « migrations » : trois en tête, illustrés -->
          <ul v-if="leadArticles.length" class="grid gap-x-8 gap-y-10 md:grid-cols-3">
            <li v-for="item in leadArticles" :key="item.id">
              <NuxtLink :to="item.to" class="group block">
                <MigrationsPhoto
                  v-if="item.cover"
                  :photo="{ src: item.cover, credit: '', alt: '' }"
                  ratio="3/2"
                  sizes="(min-width: 768px) 30vw, 100vw"
                  bare
                />
                <span v-else class="obs-article-nocover" aria-hidden="true" />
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
                <span class="obs-accent mt-2 block text-sm font-medium">
                  Lire sur Vie-Publique.sn
                </span>
              </NuxtLink>
            </li>
          </ul>
          <p v-else class="obs-empty max-w-2xl">
            <template v-if="relatedError">
              Les articles de Vie-Publique.sn ne sont pas disponibles pour le moment.
            </template>
            <template v-else>
              Aucun article de Vie-Publique.sn n’est encore rattaché à cette rubrique. Les faits
              documentés figurent dans la chronologie ci-dessous, avec leurs sources.
            </template>
          </p>

          <!-- Brèves : les articles suivants -->
          <div v-if="briefArticles.length" class="mt-10">
            <h3 class="obs-block-title">Aussi sur Vie-Publique.sn</h3>
            <ul class="obs-rule mt-4 grid border-t sm:grid-cols-2 sm:gap-x-12">
              <li v-for="item in briefArticles" :key="item.id" class="obs-rule border-b">
                <NuxtLink :to="item.to" class="group block py-3.5">
                  <span class="obs-t1 block text-[15px] font-medium group-hover:underline">
                    {{ item.title }}
                  </span>
                  <span class="obs-t3 mt-0.5 block text-xs">
                    {{ item.kind
                    }}<template v-if="item.date"> · {{ formatDate(item.date) }}</template>
                  </span>
                </NuxtLink>
              </li>
            </ul>
          </div>

          <!-- Chronologie -->
          <div class="mt-14">
            <h3 class="obs-block-title">Chronologie des drames</h3>
            <p class="obs-t2 mt-2 max-w-2xl text-[15px] leading-relaxed">
              Chaque événement est daté, situé et sourcé. Un bilan peut évoluer : ses versions
              successives restent lisibles. Ces chiffres ne s’ajoutent à aucun total de la page.
            </p>
            <MigrationsChronology
              v-if="events.length"
              v-model:place="chronoPlace"
              v-model:year="chronoYear"
              class="mt-6"
              :events="events"
              :portraits="portraits.linked"
              @locate="locateEvent"
            />
            <div v-else class="obs-emptybox mt-4">
              <p class="obs-t1 font-semibold">La chronologie est en cours de constitution</p>
              <p class="obs-t2 mt-2 max-w-2xl text-[15px] leading-relaxed">
                Chaque drame y sera daté, situé et sourcé : date du fait, lieu et nature de ce lieu,
                bilan confirmé, provisoire ou inconnu, et ses révisions. Un événement n’est publié
                qu’après vérification par la rédaction ; aucun bilan n’y est déduit par calcul, ni
                ajouté aux totaux officiels.
              </p>
            </div>
          </div>
        </MigrationsSection>

        <!-- ══ 07 · Les visages du drame : une sélection, l'annuaire a sa page ══ -->
        <MigrationsSection
          id="visages"
          numero="07"
          kicker="Portraits"
          title="Les visages du drame"
          lead="Des familles recherchent un proche dont elles sont sans nouvelles. Ces portraits retracent leur histoire et les dernières informations vérifiées."
        >
          <template v-if="portraits.selection.length">
            <MigrationsPortraitGrid :portraits="portraits.selection" />
            <p class="mt-10">
              <MigrationsNavLink :path="MIGRATIONS_PATHS.faces" class="obs-cta is-primary">
                Découvrir tous les portraits <span aria-hidden="true">&nbsp;→</span>
              </MigrationsNavLink>
            </p>
          </template>
          <!-- État vide : dit ce qui sera publié, sans rien simuler -->
          <div v-else class="obs-portrait-empty">
            <p class="obs-serif obs-t1 text-2xl leading-snug sm:text-[28px]">
              Les premiers portraits sont en cours de vérification.
            </p>
            <p class="obs-t2 mt-4 max-w-xl text-[15px] leading-relaxed">
              Chaque portrait est publié avec l’accord de la famille, après vérification de la
              situation actuelle de la personne. Aucun n’est mis en ligne automatiquement.
            </p>
            <p class="mt-5 text-[15px]">
              <MigrationsNavLink :path="MIGRATIONS_PATHS.faces" class="obs-link">
                En savoir plus sur cette rubrique
              </MigrationsNavLink>
            </p>
          </div>
          <p class="obs-t3 mt-10 max-w-2xl text-[13px] leading-relaxed">
            <!-- Mention du journaliste partenaire : affichée seulement après son accord -->
            <template v-if="portraits.attribution">
              Cette rubrique s’appuie sur le travail de documentation mené depuis novembre 2023 par
              le journaliste Ayoba Faye dans le cadre de l’initiative #PortésDisparus.
            </template>
            Ces portraits ne sont ni un bilan, ni une liste complète : ils ne s’ajoutent à aucun
            décompte de cette page.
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
            L’Observatoire croise les données du ministère espagnol de l’Intérieur, du Comité
            interministériel de lutte contre la migration irrégulière (<MigrationsSigle
              s="CILMI"
            />, Sénégal), de l’Organisation internationale pour les migrations (<MigrationsSigle
              s="OIM"
            />), de <MigrationsSigle s="Frontex" /> et du collectif Caminando Fronteras.
          </p>
          <p class="obs-t2 mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base">
            Les méthodes de recensement et les périodes couvertes varient selon les organismes.
            Certaines données restent partielles.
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
/* Trois blocs : texte, carte, chiffres. Téléphone : titre, chiffres clés, puis
   carte compacte. Ordinateur : la carte passe à droite du texte, dans le fond. */
.theme-migrations .obs-hero-band {
  position: relative;
  display: flex;
  flex-direction: column;
}

.theme-migrations .obs-hero-inner {
  position: relative;
  z-index: 1;
  padding-block: 1.75rem 1.5rem;
}

.theme-migrations .obs-hero-map {
  order: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.25rem 1.25rem 2rem;
}

.theme-migrations .obs-hero-legend {
  max-width: 21rem;
  margin-top: 0.75rem;
  color: var(--obs-ink-3);
  font-size: 0.75rem;
  line-height: 1.45;
  text-align: center;
}

.theme-migrations .obs-hero-legend-arc {
  display: inline-block;
  width: 1.4rem;
  height: 0.5rem;
  margin-right: 0.35rem;
  border-top: 1.5px solid var(--obs-map-arc);
  border-radius: 50% 50% 0 0 / 100% 100% 0 0;
  vertical-align: -0.1rem;
}

.theme-migrations .obs-demo {
  padding: 0.5rem 1.25rem;
  background: var(--obs-sand);
  color: #102532;
  font-size: 0.8125rem;
  text-align: center;
}

/* Carte compacte : même SVG, recadré sur la côte (l'océan vide est rogné). */
.theme-migrations .obs-hero-mapcrop {
  width: min(17rem, 100%);
  aspect-ratio: 400 / 555;
  overflow: hidden;
}

.theme-migrations .obs-hero-mapcrop svg {
  width: 180%;
  max-width: none;
  margin: -23.75% 0 0 -53.75%;
}

/* Recadrée, la mention de l'océan tomberait hors cadre. */
.theme-migrations .obs-hero-mapcrop .obs-map-sea {
  display: none;
}

.theme-migrations .obs-hero-mapcrop .obs-map-label {
  font-size: 21px;
}

@media (min-width: 1024px) {
  .theme-migrations .obs-hero-band {
    --obs-hero-h: 34rem;
  }

  /* Le bloc de texte couvre toute la largeur : il laisse passer la souris vers la carte. */
  .theme-migrations .obs-hero-inner {
    display: flex;
    min-height: var(--obs-hero-h);
    align-items: center;
    padding-block: 4rem;
    pointer-events: none;
  }

  /* Environ 45 % pour le texte, 55 % pour la carte. */
  .theme-migrations .obs-hero-text {
    width: 46%;
    pointer-events: auto;
  }

  .theme-migrations .obs-hero-legend {
    /* Dans l'océan, à gauche des côtes : la légende ne recouvre aucun pays. */
    position: absolute;
    bottom: 1.25rem;
    left: 4%;
    max-width: clamp(9.5rem, 15vw, 12.5rem);
    margin: 0;
    text-align: left;
  }

  .theme-migrations .obs-hero-map {
    position: absolute;
    inset: 0 0 auto auto;
    width: 56%;
    height: var(--obs-hero-h);
    align-items: flex-end;
    padding: 0;
  }

  .theme-migrations .obs-hero-mapcrop {
    width: auto;
    height: 100%;
    aspect-ratio: auto;
    overflow: visible;
  }

  .theme-migrations .obs-hero-mapcrop svg {
    width: auto;
    height: 100%;
    margin: 0;
  }

  .theme-migrations .obs-hero-mapcrop .obs-map-label {
    font-size: 15px;
  }

  .theme-migrations .obs-hero-mapcrop .obs-map-sea {
    display: block;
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
  border-top: 1px solid var(--obs-rule);
}

.theme-migrations .obs-hero-stats > li {
  border-bottom: 1px solid var(--obs-rule);
}

/* Téléphone : chiffre à gauche, lecture à droite — trois lignes compactes. */
.theme-migrations .obs-hero-stat {
  display: grid;
  grid-template-columns: 6.6rem minmax(0, 1fr);
  gap: 0.9rem;
  align-items: start;
  padding: 0.95rem 0;
}

.theme-migrations .obs-hero-num {
  display: block;
  color: var(--obs-sand);
  font-size: 1.85rem;
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.02em;
}

@media (min-width: 768px) {
  .theme-migrations .obs-hero-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-bottom: 1px solid var(--obs-rule);
  }

  .theme-migrations .obs-hero-stats > li {
    border-bottom: 0;
  }

  .theme-migrations .obs-hero-stat {
    display: block;
    padding: 1.6rem 2rem 1.6rem 0;
  }

  .theme-migrations .obs-hero-stats > li + li .obs-hero-stat {
    padding-left: 2rem;
  }

  .theme-migrations .obs-hero-stats > li + li {
    border-left: 1px solid var(--obs-rule);
  }

  .theme-migrations .obs-hero-num {
    margin-bottom: 0.55rem;
    font-size: 2.75rem;
    line-height: 1;
  }
}

/* ── Sections ── */
.theme-migrations .obs-block {
  padding-top: 1.25rem;
  border-top: 2px solid var(--obs-ink);
}

.theme-migrations .obs-block-who {
  max-width: 44rem;
  margin-top: 0.5rem;
  color: var(--obs-ink-2);
  font-size: 0.9375rem;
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

/* Avertissement : filet + texte, lisible sans la couleur */
.theme-migrations .obs-warning {
  padding-left: 0.875rem;
  border-left: 2px solid var(--obs-data-2);
  color: var(--obs-ink-2);
  font-size: 0.875rem;
  line-height: 1.55;
}

.theme-migrations .obs-warning strong {
  color: var(--obs-ink);
}

/* ── Séquences bleu nuit (bilan humain, carte) ── */
.theme-migrations .obs-sequence,
.theme-migrations .obs-explorer {
  margin-inline: -1.25rem;
  padding: 2.5rem 1.25rem;
}

@media (min-width: 640px) {
  .theme-migrations .obs-sequence,
  .theme-migrations .obs-explorer {
    margin-inline: 0;
    padding: 3rem 2.5rem;
    border-radius: 8px;
  }
}

.theme-migrations .obs-sequence-num {
  color: var(--obs-sand);
  font-size: clamp(4rem, 12vw, 7.5rem);
  line-height: 0.95;
}

/* ── Actualités ── */
/* Article sans image : un filet tient la place, sans faux visuel. */
.theme-migrations .obs-article-nocover {
  display: block;
  border-top: 2px solid var(--obs-ink);
}

.theme-migrations .obs-featured {
  padding-bottom: 2rem;
  border-bottom: 1px solid var(--obs-rule);
}

/* ── Les visages du drame : état vide ── */
.theme-migrations .obs-portrait-empty {
  max-width: 44rem;
  padding: 2rem 0 0.5rem;
  border-top: 2px solid var(--obs-ink);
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
