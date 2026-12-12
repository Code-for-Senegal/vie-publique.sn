<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { expandMonths, frontexRows, observationToRow } from '#shared/migrations';
import {
  MIGRATIONS_MAP_VIEWS,
  MIGRATIONS_SECTIONS,
  type MigrationsMapView,
  useMigrationsActiveSection,
} from '~/config/migrations';
import photosJson from '~/assets/data/migrations/photos.json';
import type { BarRow } from '~/components/Migrations/BarRows.vue';
import type {
  MigrationsDataRow,
  MigrationsPhoto,
  MigrationsRelatedContent,
  MigrationsValue,
} from '~~/types/migrations';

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
const { events, portraits, attribution, demo } = await useMigrationsEditorial();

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
const { data: related, error: relatedError } = await useAsyncData<MigrationsRelatedContent | null>(
  'migrations-ressources',
  () => $fetch<MigrationsRelatedContent>('/api/migrations/ressources'),
  { default: () => null },
);
/** Trois articles illustrés en tête de rubrique ; les suivants en brèves. */
const leadArticles = computed(() => related.value?.articles.slice(0, 3) ?? []);
const briefArticles = computed(() => related.value?.articles.slice(3) ?? []);
const chronoPlace = ref(queryValue('localite') ?? '');
const chronoYear = ref(queryValue('annee-chrono') ?? '');

// ─── 07 · Les visages du drame ───────────────────────────────────────────────

const portraitSearch = ref('');
const portraitYear = ref(queryValue('annee-visages') ?? '');
// Ancien lien partagé `?fiche=<id>` (V2) : la fiche a désormais sa propre adresse.
const legacyPortrait = portraits.find((p) => p.id === queryValue('fiche'));
if (legacyPortrait) {
  await navigateTo(useMigrationsPortraitLink()(legacyPortrait.slug), { redirectCode: 301 });
}

// ─── 08 · Dossiers et documents — filtres LOCAUX année / organisme ───────────

const reports = model.sources.filter((s) => s.urlDocument);
/** Années couvertes par une publication : de la première à la dernière année citée. */
const yearsOf = (text: string | null): string[] => {
  const cited = ((text ?? '').match(/\b20\d{2}\b/g) ?? []).map(Number);
  if (!cited.length) return [];
  const first = Math.min(...cited);
  return Array.from({ length: Math.max(...cited) - first + 1 }, (_, i) => String(first + i));
};
const yearSpan = (text: string | null) => {
  const years = yearsOf(text);
  return years.length > 1 ? `${years[0]}–${years.at(-1)}` : (years[0] ?? '');
};
// Le filtre ne propose que les années récentes ; une série longue reste trouvable par chacune.
const reportYears = [...new Set(reports.flatMap((s) => yearsOf(s.periode)))]
  .sort()
  .reverse()
  .slice(0, 4);
const reportGroups = [...new Set(reports.map((s) => s.groupe))];
const initialYear = queryValue('annee');
const reportYear = ref(reportYears.includes(initialYear ?? '') ? initialYear! : '');

// ─── 09 · Sources — filtre LOCAL par organisme (partagé avec les rapports) ───

const groups = [...new Set(model.sources.map((s) => s.groupe))];
const initialGroup = queryValue('organisme');
const groupSelected = ref(groups.includes(initialGroup ?? '') ? initialGroup! : '');
const sourcesShown = computed(() =>
  groupSelected.value
    ? model.sources.filter((s) => s.groupe === groupSelected.value)
    : model.sources,
);
const reportCategories = [
  ...new Set(reports.map((s) => s.categorie).filter((c): c is string => !!c)),
];
const reportCategory = ref('');
const reportsShown = computed(() =>
  reports.filter(
    (s) =>
      (!groupSelected.value || s.groupe === groupSelected.value) &&
      (!reportYear.value || yearsOf(s.periode).includes(reportYear.value)) &&
      (!reportCategory.value || s.categorie === reportCategory.value),
  ),
);
/** Sigle court d'un organisme, pour la couverture typographique d'un rapport. */
const coverOf = (group: string) =>
  ({
    'Ministère espagnol de l’Intérieur': 'Intérieur · Espagne',
    'Caminando Fronteras': 'Caminando Fronteras',
  })[group] ?? group;

// ─── Section active (sommaire, en-tête) ──────────────────────────────────────

const active = useMigrationsActiveSection();

onMounted(() => {
  const ids = MIGRATIONS_SECTIONS.map((s) => s.id);
  // Section demandée par une ancre : elle reste active tant qu'on ne défile pas
  // ailleurs — même si elle est trop courte pour atteindre le haut de la fenêtre.
  let pinned: string | null = null;
  let frame = 0;

  /**
   * Section active = la DERNIÈRE dont le haut a passé le repère de lecture
   * (juste sous l'en-tête collant). C'est exactement la position où une ancre
   * amène son titre : le fragment de l'URL et la rubrique allumée concordent.
   * Lecture seule : aucune écriture dans l'URL ni dans l'historique.
   */
  const compute = () => {
    frame = 0;
    const line = 56 + 40;
    let current = ids[0]!;
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= line) current = id;
    }
    if (pinned && pinned !== current) {
      const rect = document.getElementById(pinned)?.getBoundingClientRect();
      const atBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      // Fin de page : la section demandée est visible mais ne peut pas monter plus haut.
      if (rect && atBottom && rect.top < window.innerHeight * 0.7 && rect.top > 0) current = pinned;
      else pinned = null;
    }
    active.value = current;
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(compute);
  };
  /** Ancre suivie (clic, lien partagé, retour arrière) : on s'aligne sur le fragment. */
  const onHash = () => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const section = document.getElementById(id)?.closest('.obs-section, .obs-hero');
    pinned = section && ids.includes(section.id) ? section.id : null;
    onScroll();
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('hashchange', onHash);
  window.addEventListener('popstate', onHash);
  onHash();

  onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    window.removeEventListener('hashchange', onHash);
    window.removeEventListener('popstate', onHash);
  });
});

// ─── SEO (en dernier : rien au-dessus ne doit être déclaré après) ────────────

const seoTitle = 'Observatoire des migrations | Sénégal et Afrique de l’Ouest – Vie Publique';
const seoDescription =
  'Explorez les arrivées aux Canaries, les départs signalés au Sénégal et le bilan humain de la route atlantique. Consultez les données et leurs sources.';

// Capturé en setup : `@nuxtjs/seo` ne déduit pas seul l'og:url de cette route.
const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn').replace(
  /\/$/,
  '',
);

useSeoMeta({
  title: seoTitle,
  ogUrl: `${siteUrl}/migrations`,
  description: seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
});
// Titre exact demandé : il porte déjà la marque, on neutralise le suffixe global.
useHead({ titleTemplate: '%s' });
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
        <MigrationsSommaire />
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
              :portraits="portraits"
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
              :portraits="portraits"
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

        <!-- ══ 07 · Les visages du drame ══ -->
        <MigrationsSection
          id="visages"
          numero="07"
          kicker="Portraits"
          title="Les visages du drame"
          lead="Des familles recherchent un proche dont elles sont sans nouvelles. Ces portraits retracent leur histoire et les dernières informations vérifiées."
          :share-query="{ 'annee-visages': portraitYear }"
        >
          <MigrationsPortraits
            v-model:search="portraitSearch"
            v-model:year="portraitYear"
            :portraits="portraits"
          />
          <p class="obs-t3 mt-10 max-w-2xl text-[13px] leading-relaxed">
            <!-- Mention du journaliste partenaire : affichée seulement après son accord -->
            <template v-if="attribution">
              Cette rubrique s’appuie sur le travail de documentation mené depuis novembre 2023 par
              le journaliste Ayoba Faye dans le cadre de l’initiative #PortésDisparus.
            </template>
            Cette galerie n’est ni un bilan, ni une liste complète : elle ne s’ajoute à aucun
            décompte de cette page. Pour toute demande concernant un portrait :
            <NuxtLink to="/contact" class="obs-link">demander une correction ou un retrait</NuxtLink
            >.
          </p>
        </MigrationsSection>

        <!-- ══ 08 · Dossiers et documents ══ -->
        <MigrationsSection
          id="ressources"
          numero="08"
          kicker="Documents"
          title="Dossiers et documents"
          lead="Pour comprendre les chiffres, puis remonter aux publications d’origine."
          :share-query="{ annee: reportYear, organisme: groupSelected }"
        >
          <!-- Dossiers : rédigés à partir des données de la page -->
          <h3 class="obs-block-title">Dossiers</h3>
          <div class="obs-rule mt-4 max-w-3xl border-t">
            <details class="obs-rule obs-dossier border-b">
              <summary>Arriver aux Canaries et partir du Sénégal, quelle différence ?</summary>
              <div class="obs-dossier-body">
                <p v-if="arrivals.latest">
                  Les deux chiffres ne comptent pas les mêmes personnes. Les arrivées sont
                  enregistrées à terre par le ministère espagnol de l’Intérieur :
                  {{ formatNumber(arrivals.latest.value) }} personnes en {{ arrivals.latest.year }},
                  toutes nationalités et tous pays de départ confondus.
                </p>
                <p
                  v-if="
                    lastDeparture && lastDeparture.persons !== null && lastDeparture.boats !== null
                  "
                >
                  Les départs, eux, sont des signalements. Les points focaux de l’OIM sur le
                  littoral sénégalais ont signalé
                  {{ formatNumber(lastDeparture.persons) }} personnes à bord de
                  {{ formatNumber(lastDeparture.boats) }} embarcations en
                  {{ expandMonths(lastDeparture.periode).toLowerCase() }}. Cette observation est
                  partielle : elle ne donne pas le total des départs.
                </p>
                <p v-if="lastDeparture?.nationalities.length">
                  Une embarcation partie du Sénégal ne transporte pas que des Sénégalais. Sur la
                  même période, la répartition observée au départ était :
                  {{
                    lastDeparture.nationalities
                      .map((n) => `${n.label.toLowerCase()} ${n.value} %`)
                      .join(', ')
                  }}.
                  <template v-if="embarkation">
                    À l’inverse, le Sénégal n’est qu’un des pays d’embarquement cités par l’OIM sur
                    cette route : {{ embarkation.countries.join(', ') }}.
                  </template>
                </p>
                <p>
                  C’est pourquoi l’Observatoire ne soustrait jamais les départs des arrivées, et ne
                  déduit pas le nombre de Sénégalais arrivés du nombre de départs signalés.
                </p>
                <p>
                  <a href="#arrivees" class="obs-link">Voir les arrivées</a> ·
                  <a href="#profils" class="obs-link">Voir les départs observés</a>
                </p>
              </div>
            </details>

            <details class="obs-rule obs-dossier border-b">
              <summary>Comment les disparitions sont-elles documentées ?</summary>
              <div class="obs-dossier-body">
                <p>
                  Aucune statistique officielle ne compte les personnes qui ne sont jamais arrivées.
                  Le bilan présenté ici vient de Caminando Fronteras, un collectif qui recense les
                  personnes mortes ou disparues sur les routes vers l’Espagne, notamment à partir
                  des alertes reçues et des familles.
                </p>
                <p v-if="latestToll?.atlantic && latestToll.total">
                  Pour la période allant {{ latestToll.label }}, le collectif documente
                  {{ formatNumber(latestToll.atlantic.value) }} victimes sur la route atlantique
                  vers les Canaries, sur {{ formatNumber(latestToll.total.value) }} pour l’ensemble
                  des routes vers l’Espagne.
                </p>
                <p>
                  Ses publications réunissent décès et disparitions, et ne couvrent pas toutes la
                  même durée : les bilans ne se comparent donc pas terme à terme.
                </p>
                <p><a href="#bilan-humain" class="obs-link">Voir le bilan humain</a></p>
              </div>
            </details>
          </div>

          <!-- Récits de terrain -->
          <h3 class="obs-block-title mt-12">Récits de terrain</h3>
          <p class="obs-t2 mt-2 max-w-2xl text-[15px] leading-relaxed">
            Aucun récit de terrain n’est encore publié dans l’Observatoire. Ils apparaîtront ici,
            séparés des articles et des rapports.
          </p>

          <!-- Documents publics de Vie-Publique.sn (Directus) : omis s'ils sont indisponibles -->
          <template v-if="related?.documents.length">
            <h3 class="obs-block-title mt-12">Documents publics sur Vie-Publique.sn</h3>
            <ul class="obs-rule mt-4 max-w-3xl border-t">
              <li v-for="item in related.documents" :key="item.id" class="obs-rule border-b">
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
          </template>

          <!-- Rapports : publications officielles d'origine, filtrables -->
          <h3 class="obs-block-title mt-12">Rapports et publications d’origine</h3>
          <div class="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3">
            <div
              class="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrer par année"
            >
              <span class="obs-t3 mr-1 text-sm">Année</span>
              <button
                type="button"
                class="obs-chip is-small"
                :class="{ 'is-on': !reportYear }"
                :aria-pressed="!reportYear"
                @click="reportYear = ''"
              >
                Toutes
              </button>
              <button
                v-for="y in reportYears"
                :key="y"
                type="button"
                class="obs-chip is-small"
                :class="{ 'is-on': reportYear === y }"
                :aria-pressed="reportYear === y"
                @click="reportYear = y"
              >
                {{ y }}
              </button>
            </div>
            <div
              class="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filtrer les rapports par organisme"
            >
              <span class="obs-t3 mr-1 text-sm">Organisme</span>
              <button
                type="button"
                class="obs-chip is-small"
                :class="{ 'is-on': !groupSelected }"
                :aria-pressed="!groupSelected"
                @click="groupSelected = ''"
              >
                Tous
              </button>
              <button
                v-for="group in reportGroups"
                :key="group"
                type="button"
                class="obs-chip is-small"
                :class="{ 'is-on': group === groupSelected }"
                :aria-pressed="group === groupSelected"
                @click="groupSelected = group"
              >
                {{ group }}
              </button>
            </div>
          </div>
          <div
            v-if="reportCategories.length > 1"
            class="mt-3 flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filtrer les rapports par catégorie"
          >
            <span class="obs-t3 mr-1 text-sm">Catégorie</span>
            <button
              type="button"
              class="obs-chip is-small"
              :class="{ 'is-on': !reportCategory }"
              :aria-pressed="!reportCategory"
              @click="reportCategory = ''"
            >
              Toutes
            </button>
            <button
              v-for="category in reportCategories"
              :key="category"
              type="button"
              class="obs-chip is-small"
              :class="{ 'is-on': category === reportCategory }"
              :aria-pressed="category === reportCategory"
              @click="reportCategory = category"
            >
              {{ category }}
            </button>
          </div>
          <p class="sr-only" aria-live="polite">
            {{ reportsShown.length }} rapport{{ reportsShown.length > 1 ? 's' : '' }} affiché{{
              reportsShown.length > 1 ? 's' : ''
            }}
          </p>

          <ul v-if="reportsShown.length" class="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            <li v-for="source in reportsShown" :key="source.id" class="flex items-start gap-4">
              <!-- Couverture réelle si le document a été récupéré ; sinon cartouche typographique -->
              <img
                v-if="source.couverture"
                :src="source.couverture"
                :alt="`Couverture : ${source.publication}, ${source.organisme}`"
                loading="lazy"
                decoding="async"
                width="88"
                height="118"
                class="obs-cover-img"
              />
              <span v-else class="obs-cover" aria-hidden="true">
                <span class="obs-cover-org">{{ coverOf(source.groupe) }}</span>
                <span class="obs-cover-year obs-num">{{ yearSpan(source.periode) }}</span>
              </span>
              <div class="min-w-0">
                <p class="obs-t3 text-xs font-semibold uppercase tracking-wider">
                  {{ source.organisme }}
                </p>
                <p class="obs-t1 mt-1 text-[15px] font-medium leading-snug">
                  {{ source.publication }}
                </p>
                <p class="obs-t2 mt-1 text-sm">
                  <template v-if="source.nature">{{ source.nature }}</template>
                  <template v-if="source.categorie">
                    <span class="obs-t3"> · {{ source.categorie }}</span>
                  </template>
                </p>
                <p v-if="source.periode || source.langue" class="obs-t3 mt-0.5 text-xs">
                  {{
                    [source.periode, source.langue ? `en ${source.langue}` : null]
                      .filter(Boolean)
                      .join(' · ')
                  }}
                </p>
                <p class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <!-- « Consulter » seulement pour un document que nous avons effectivement ouvert -->
                  <a
                    v-if="source.recupere"
                    :href="source.urlDocument!"
                    target="_blank"
                    rel="noopener"
                    class="obs-doc-button"
                  >
                    {{
                      /\.pdf($|\?)/i.test(source.urlDocument!) ? 'Consulter le PDF' : 'Consulter'
                    }}
                    <span class="sr-only">
                      : {{ source.publication }}, {{ source.organisme }} (nouvel onglet)
                    </span>
                  </a>
                  <a :href="source.url" target="_blank" rel="noopener" class="obs-link">
                    Page d’origine<span class="sr-only">
                      : {{ source.publication }}, {{ source.organisme }} (nouvel onglet)</span
                    >
                  </a>
                </p>
                <p v-if="!source.recupere" class="obs-t3 mt-1.5 text-xs leading-relaxed">
                  Document consulté sur le site de l’éditeur ; aucune copie n’a pu être contrôlée
                  par nos soins.
                </p>
              </div>
            </li>
          </ul>
          <p v-else class="obs-t2 mt-6 text-[15px]">
            Aucun rapport ne correspond à ces filtres.
            <button
              type="button"
              class="obs-link"
              @click="
                reportYear = '';
                groupSelected = '';
                reportCategory = '';
              "
            >
              Tout afficher
            </button>
          </p>
          <p class="obs-t3 mt-8 max-w-2xl text-xs leading-relaxed">
            Les documents restent hébergés par leurs éditeurs : le bouton ouvre le fichier
            d’origine, que le navigateur permet d’enregistrer. Les couvertures reproduisent la
            première page des publications, © leurs éditeurs.
          </p>
        </MigrationsSection>

        <!-- ══ 09 · Sources et méthode ══ -->
        <MigrationsSection
          id="sources"
          numero="09"
          kicker="Sources et méthode"
          title="D’où viennent les chiffres"
          :lead="`Chaque chiffre vient d’une publication identifiée. Données consolidées le ${consolidation}.`"
          :share-query="{ organisme: groupSelected }"
        >
          <ul class="obs-reserves max-w-3xl">
            <li>
              <strong
                >Arrivées, départs et victimes ne se rapportent pas les uns aux autres :</strong
              >
              trois sources, trois périmètres. Aucun taux, aucune addition.
            </li>
            <li>
              <strong>Une année complète ne se compare pas à un cumul partiel.</strong> Les chiffres
              de l’année en cours sont provisoires.
            </li>
            <li>
              <strong>Un zéro n’est pas une donnée absente.</strong> Ce qui n’est pas publié est
              signalé comme tel, jamais estimé.
            </li>
          </ul>

          <details class="obs-rule obs-dossier mt-8 max-w-3xl border-y">
            <summary>La méthode, série par série</summary>
            <dl class="obs-method pb-4">
              <div>
                <dt>Arrivées</dt>
                <dd>Bilans du ministère espagnol de l’Intérieur, en années civiles.</dd>
              </div>
              <div>
                <dt>Départs et profils</dt>
                <dd>
                  Observations des points focaux de l’OIM (outil <MigrationsSigle s="DAMT" />) ;
                  départs empêchés exclus.
                </dd>
              </div>
              <div>
                <dt>Bilan humain</dt>
                <dd>
                  Recensement de Caminando Fronteras, distinct des statistiques officielles ; décès
                  et disparitions réunis.
                </dd>
              </div>
              <div>
                <dt>Ressortissants sénégalais</dt>
                <dd>
                  CILMI (personnes) et Frontex (détections, non dédoublonnées), présentés côte à
                  côte.
                </dd>
              </div>
              <div>
                <dt>Opérations au Sénégal</dt>
                <dd>Compteurs du site du CILMI ; rapport complet non encore obtenu.</dd>
              </div>
              <div>
                <dt>Lieux de départ</dt>
                <dd>
                  Cartes des bulletins de l’OIM ; un lieu n’est placé que si sa position est
                  attestée.
                </dd>
              </div>
            </dl>
          </details>

          <h3 class="obs-block-title mt-12">Répertoire des sources</h3>
          <div class="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrer par organisme">
            <button
              type="button"
              class="obs-chip is-small"
              :class="{ 'is-on': !groupSelected }"
              :aria-pressed="!groupSelected"
              @click="groupSelected = ''"
            >
              Tous
            </button>
            <button
              v-for="group in groups"
              :key="group"
              type="button"
              class="obs-chip is-small"
              :class="{ 'is-on': group === groupSelected }"
              :aria-pressed="group === groupSelected"
              @click="groupSelected = group"
            >
              {{ group }}
            </button>
          </div>
          <p id="sources-compte" class="obs-t3 mt-3 text-sm" aria-live="polite">
            {{ sourcesShown.length }} source{{ sourcesShown.length > 1 ? 's' : '' }} affichée{{
              sourcesShown.length > 1 ? 's' : ''
            }}
          </p>

          <ul class="obs-rule mt-3 max-w-3xl border-t">
            <li
              v-for="source in sourcesShown"
              :key="source.id"
              class="obs-rule flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b py-3"
            >
              <p class="min-w-0">
                <span class="obs-t1 text-[15px] font-medium">{{ source.publication }}</span>
                <span class="obs-t3 block text-sm">
                  {{ source.organisme
                  }}<template v-if="source.periode"> · {{ source.periode }}</template>
                </span>
              </p>
              <p class="flex shrink-0 gap-x-4 text-sm">
                <a :href="source.url" target="_blank" rel="noopener" class="obs-link">
                  Page d’origine<span class="sr-only">
                    — {{ source.publication }} (nouvel onglet)</span
                  >
                </a>
                <a
                  v-if="source.urlDocument"
                  :href="source.urlDocument"
                  target="_blank"
                  rel="noopener"
                  class="obs-link"
                >
                  Document<span class="sr-only"> — {{ source.publication }} (nouvel onglet)</span>
                </a>
              </p>
            </li>
          </ul>

          <details class="obs-rule obs-dossier mt-8 max-w-3xl border-y">
            <summary>Sigles</summary>
            <dl class="pb-4">
              <div
                v-for="sigle in snapshot.sigles"
                :key="sigle.sigle"
                class="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 py-1.5 text-sm"
              >
                <dt class="obs-t1 font-semibold">{{ sigle.sigle }}</dt>
                <dd class="obs-t2">{{ sigle.definition }}</dd>
              </div>
            </dl>
          </details>
        </MigrationsSection>
      </div>
    </div>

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

.theme-migrations .obs-cta {
  display: inline-flex;
  align-items: center;
  padding: 0.7rem 1.15rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 999px;
  color: var(--obs-ink);
  font-size: 0.9375rem;
  font-weight: 600;
}

.theme-migrations .obs-cta:hover {
  border-color: var(--obs-ink);
}

.theme-migrations .obs-cta.is-primary {
  border-color: var(--obs-accent);
  background: var(--obs-accent);
  color: var(--obs-on-accent);
}

.theme-migrations .obs-cta.is-primary:hover {
  background: #7be3d2;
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
.theme-migrations .obs-lead {
  max-width: 42rem;
  color: var(--obs-ink-2);
  font-size: 1.0625rem;
  line-height: 1.6;
}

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

.theme-migrations .obs-empty {
  color: var(--obs-ink-3);
  font-size: 0.9375rem;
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

/* ── Documents ── */
.theme-migrations .obs-cover {
  display: flex;
  width: 5.25rem;
  height: 6.75rem;
  flex-direction: column;
  flex-shrink: 0;
  justify-content: space-between;
  padding: 0.5rem;
  background: var(--obs-navy);
  color: #fff;
}

.theme-migrations .obs-cover-img {
  width: 5.5rem;
  height: auto;
  flex: none;
  border: 1px solid var(--obs-rule);
}

.theme-migrations .obs-doc-button {
  display: inline-flex;
  min-height: 2.25rem;
  align-items: center;
  padding: 0.35rem 0.9rem;
  border: 1px solid var(--obs-accent);
  border-radius: 999px;
  color: var(--obs-accent);
  font-weight: 600;
}

.theme-migrations .obs-doc-button:hover {
  background: var(--obs-accent);
  color: var(--obs-on-accent);
}

.theme-migrations .obs-cover-org {
  font-size: 0.625rem;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.01em;
}

.theme-migrations .obs-cover-year {
  color: var(--obs-sand);
  font-size: 0.6875rem;
  font-weight: 600;
}

.theme-migrations .obs-dossier summary {
  padding: 1rem 0;
  color: var(--obs-ink);
  font-size: 1.0625rem;
  font-weight: 600;
  cursor: pointer;
}

.theme-migrations .obs-dossier-body {
  max-width: 42rem;
  padding-bottom: 1.5rem;
  color: var(--obs-ink-2);
  line-height: 1.65;
}

.theme-migrations .obs-dossier-body p + p {
  margin-top: 0.875rem;
}

/* ── Sources ── */
.theme-migrations .obs-reserves > li {
  padding: 0.7rem 0 0.7rem 1rem;
  border-left: 2px solid var(--obs-accent);
  color: var(--obs-ink-2);
  font-size: 0.9375rem;
  line-height: 1.55;
}

.theme-migrations .obs-reserves > li + li {
  margin-top: 0.5rem;
}

.theme-migrations .obs-reserves strong {
  color: var(--obs-ink);
  font-weight: 600;
}

.theme-migrations .obs-method > div {
  display: grid;
  gap: 0.15rem 1.5rem;
  padding: 0.6rem 0;
  border-top: 1px solid var(--obs-rule);
  font-size: 0.9375rem;
  line-height: 1.55;
}

.theme-migrations .obs-method dt {
  color: var(--obs-ink);
  font-weight: 600;
}

.theme-migrations .obs-method dd {
  color: var(--obs-ink-2);
}

@media (min-width: 640px) {
  .theme-migrations .obs-method > div {
    grid-template-columns: 12rem minmax(0, 1fr);
  }
}
</style>
