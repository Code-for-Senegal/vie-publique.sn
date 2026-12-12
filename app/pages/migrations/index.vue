<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { expandMonths, frontexRows, observationToRow } from '#shared/migrations';
import { MIGRATIONS_SECTIONS, useMigrationsActiveSection } from '~/config/migrations';
import type { BarRow } from '~/components/Migrations/BarRows.vue';
import type { MapPlace } from '~/components/Migrations/RouteMap.vue';
import type {
  MigrationsDataRow,
  MigrationsRelatedContent,
  MigrationsValue,
} from '~~/types/migrations';

// Layout propre à l'Observatoire ; page forcée en clair, même si le système est sombre.
definePageMeta({ layout: 'migrations', colorMode: 'light' });

const route = useRoute();
const { snapshot, model } = useMigrationsData();
const { arrivals, toll, departures, sexAge, operations, embarkation } = model;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const signedPct = (pct: number) => `${pct < 0 ? '−' : '+'}${Math.abs(Math.round(pct))} %`;
const absPct = (pct: number) => `${Math.abs(Math.round(pct))} %`;
const rowsOf = (...values: (MigrationsValue | null | undefined)[]): MigrationsDataRow[] =>
  values.filter((v): v is MigrationsValue => Boolean(v)).map((v) => observationToRow(v.obs));
const queryValue = (key: string) => {
  const raw = route.query[key];
  return typeof raw === 'string' ? raw : null;
};

const consolidation = new Date(`${model.dateConsolidation}T00:00:00Z`).toLocaleDateString('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

// ─── 01 · Vue d'ensemble ─────────────────────────────────────────────────────

const latestToll = toll.filter((t) => !t.partial && t.atlantic).at(-1) ?? null;
const partialToll = toll.filter((t) => t.partial && t.atlantic).at(-1) ?? null;
const partialPersons = arrivals.partial?.persons.at(-1) ?? null;
const partialPersonsPrev = arrivals.partial?.persons.at(-2) ?? null;
const partialBoats = arrivals.partial?.boats.at(-1) ?? null;
const partialBoatsPrev = arrivals.partial?.boats.at(-2) ?? null;
const lastDeparture = departures.at(-1) ?? null;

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

const senegaleseRows: MigrationsDataRow[] = model.senegalese.flatMap((y) => [
  ...rowsOf(y.cilmi),
  ...frontexRows(snapshot, y.year),
]);
const sourceUrl = (id: string) => snapshot.sources.find((s) => s.id === id)?.url;

// ─── 03 · Bilan humain ───────────────────────────────────────────────────────

const tollAnnual = toll.filter((t) => !t.partial);
const tollPartial = toll.filter((t) => t.partial);
const tollMax = Math.max(...toll.map((t) => t.total?.value ?? 0), 1);
const tollRows = (periods: typeof toll) => periods.flatMap((t) => rowsOf(t.total, t.atlantic));

// ─── 04 · Profils et départs — filtre LOCAL de période ───────────────────────

// Lu dans l'URL de façon synchrone (rendu serveur correct sur un lien partagé).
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
    .filter((d) => d[pick])
    .map((d) => ({
      label: expandMonths(d.periode),
      value: d[pick]!.value,
      tone: d.key === periodKeySelected.value ? 'strong' : 'soft',
    }));

// ─── 05 · Carte ──────────────────────────────────────────────────────────────

const embarkationPeriod = embarkation ? expandMonths(embarkation.obs.periode).toLowerCase() : '';
const mapIntro = embarkation
  ? `L’OIM cite ${embarkation.countries.length} pays d’embarquement sur la route atlantique en ${embarkationPeriod} : ${embarkation.countries.join(', ')}. La destination est l’archipel des Canaries. Les repères désignent des pays : cette vue ne donne ni trajet précis ni volume par pays.`
  : 'La liste des pays d’embarquement n’est pas disponible.';

const senegalDepartures = departures
  .filter((d) => d.persons && d.boats)
  .map(
    (d) =>
      `${formatNumber(d.persons!.value)} personnes à bord de ${formatNumber(d.boats!.value)} embarcations en ${expandMonths(d.periode).toLowerCase()}`,
  )
  .reverse()
  .join(' ; ');

const mapPlaces: MapPlace[] = [
  {
    id: 'canaries',
    text: arrivals.latest
      ? `Destination de la route atlantique. ${formatNumber(arrivals.latest.value)} personnes y sont arrivées par la mer en ${arrivals.latest.year}, toutes nationalités et tous pays de départ confondus.`
      : 'Destination de la route atlantique.',
  },
  ...['maroc', 'mauritanie', 'gambie'].map((id) => ({
    id,
    text: `Cité par l’OIM comme pays d’embarquement en ${embarkationPeriod}. Aucun volume par pays n’est disponible dans cette vue.`,
  })),
  {
    id: 'senegal',
    text: `Cité par l’OIM comme pays d’embarquement en ${embarkationPeriod}. Départs signalés aux points focaux de l’OIM : ${senegalDepartures}. Ces signalements ne couvrent pas tous les départs.`,
  },
];

// ─── 06 · Ressources ─────────────────────────────────────────────────────────

// Directus en lecture seule. Un échec ne casse rien : le bloc est simplement omis.
const { data: related, error: relatedError } = await useAsyncData<MigrationsRelatedContent | null>(
  'migrations-ressources',
  () => $fetch<MigrationsRelatedContent>('/api/migrations/ressources'),
  { default: () => null },
);
const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : null;

const reports = model.sources.filter((s) => s.urlDocument);

// ─── 07 · Sources — filtre LOCAL par organisme ───────────────────────────────

const groups = [...new Set(model.sources.map((s) => s.groupe))];
const initialGroup = queryValue('organisme');
const groupSelected = ref(groups.includes(initialGroup ?? '') ? initialGroup! : '');
const sourcesShown = computed(() =>
  groupSelected.value
    ? model.sources.filter((s) => s.groupe === groupSelected.value)
    : model.sources,
);
/** Ce que chaque source alimente sur la page, et avec quel statut. */
const usageOf = (id: string) => {
  const rows = snapshot.observations.filter((o) => o.idSource === id);
  if (id === snapshot.frontex.idSource) {
    return {
      indicateurs: ['Détections de ressortissants sénégalais, route ouest-africaine'],
      statuts: ['Extrait du fichier public de l’éditeur'],
    };
  }
  return {
    indicateurs: [...new Set(rows.map((o) => o.indicateur))],
    statuts: [...new Set(rows.map((o) => o.auditLibelle))],
  };
};

// ─── Section active (sommaire) ───────────────────────────────────────────────

const active = useMigrationsActiveSection();

onMounted(() => {
  const ids = MIGRATIONS_SECTIONS.map((s) => s.id);
  const visible = new Set<string>();
  // Bande de lecture : entre 15 % et 35 % de la hauteur de la fenêtre. La section
  // active est la DERNIÈRE qui la traverse. Aucune écriture dans l'historique.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      }
      const current = ids.filter((id) => visible.has(id)).at(-1);
      if (current) active.value = current;
    },
    { rootMargin: '-15% 0px -65% 0px' },
  );
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) observer.observe(el);
  }
  onBeforeUnmount(() => observer.disconnect());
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
    <!-- ══ 01 · Vue d'ensemble ══ -->
    <MigrationsSection
      id="vue-ensemble"
      numero="01"
      kicker="Vue d’ensemble"
      title="La route atlantique vers les Canaries"
      main
    >
      <p class="obs-t2 max-w-2xl text-lg leading-relaxed sm:text-xl">
        Combien de personnes arrivent aux Canaries par la mer ? Que sait-on des départs depuis le
        Sénégal et des personnes disparues en chemin ?
      </p>

      <!-- Chiffres clés : dernière année complète -->
      <ul class="obs-rule mt-10 grid border-t sm:grid-cols-3">
        <li v-if="arrivals.latest" class="obs-key-cell">
          <a href="#arrivees" class="group block">
            <span class="obs-key-num obs-num">{{ formatNumber(arrivals.latest.value) }}</span>
            <span class="obs-t1 mt-2 block text-[15px] font-medium group-hover:underline">
              personnes arrivées par la mer aux Canaries
            </span>
            <span class="obs-t3 mt-1 block text-sm">
              Toutes nationalités · année {{ arrivals.latest.year }}
            </span>
          </a>
        </li>
        <li v-if="latestToll?.atlantic" class="obs-key-cell">
          <a href="#bilan-humain" class="group block">
            <span class="obs-key-num obs-num">{{ formatNumber(latestToll.atlantic.value) }}</span>
            <span class="obs-t1 mt-2 block text-[15px] font-medium group-hover:underline">
              victimes documentées sur la route atlantique
            </span>
            <span class="obs-t3 mt-1 block text-sm">
              Décès et disparitions réunis · {{ latestToll.label }} · selon Caminando Fronteras
            </span>
          </a>
        </li>
        <li
          v-if="arrivals.latest && arrivals.previous && arrivals.changePct !== null"
          class="obs-key-cell"
        >
          <a href="#arrivees" class="group block">
            <span class="obs-key-num obs-num">{{ signedPct(arrivals.changePct) }}</span>
            <span class="obs-t1 mt-2 block text-[15px] font-medium group-hover:underline">
              d’arrivées par rapport à {{ arrivals.previous.year }}
            </span>
            <span class="obs-t3 obs-num mt-1 block text-sm">
              ({{ formatNumber(arrivals.latest.value) }} −
              {{ formatNumber(arrivals.previous.value) }}) ÷
              {{ formatNumber(arrivals.previous.value) }}, arrondi à l’unité
            </span>
          </a>
        </li>
      </ul>
      <p class="obs-t3 mt-4 max-w-2xl text-sm">
        Les victimes documentées ne sont pas un sous-ensemble des personnes arrivées : les deux
        chiffres viennent de sources différentes et ne portent pas sur les mêmes personnes.
      </p>

      <!-- Point de situation de l'année en cours, tenu à part -->
      <div v-if="partialPersons" class="obs-situation mt-10">
        <h2 class="obs-t1 text-[15px] font-semibold">
          Point de situation {{ partialPersons.year }}
          <span class="obs-tag">provisoire</span>
        </h2>
        <ul class="obs-t2 mt-3 space-y-2 text-[15px] leading-relaxed">
          <li>
            <strong class="obs-t1 obs-num font-semibold">
              {{ formatNumber(partialPersons.value) }} personnes
            </strong>
            arrivées aux Canaries {{ arrivals.partial!.rangeLabel }} {{ partialPersons.year
            }}<template v-if="partialPersonsPrev && arrivals.partial!.changePct !== null"
              >, contre {{ formatNumber(partialPersonsPrev.value) }} à la même période de
              {{ partialPersonsPrev.year }} ({{ signedPct(arrivals.partial!.changePct) }})</template
            ><template v-if="partialBoats"
              >, à bord de {{ formatNumber(partialBoats.value) }} embarcations<template
                v-if="partialBoatsPrev"
              >
                ({{ formatNumber(partialBoatsPrev.value) }} en
                {{ partialBoatsPrev.year }})</template
              ></template
            >.
          </li>
          <li v-if="partialToll?.atlantic">
            <strong class="obs-t1 obs-num font-semibold">
              {{ formatNumber(partialToll.atlantic.value) }} victimes documentées
            </strong>
            sur la route atlantique {{ partialToll.label }}, selon Caminando Fronteras.
          </li>
          <li v-if="lastDeparture?.persons">
            <strong class="obs-t1 obs-num font-semibold">
              {{ formatNumber(lastDeparture.persons.value) }} personnes
            </strong>
            à bord de départs signalés depuis le Sénégal en
            {{ expandMonths(lastDeparture.periode).toLowerCase() }}, selon l’<MigrationsSigle
              s="OIM"
            />.
          </li>
        </ul>
        <p class="obs-t3 mt-3 text-sm">
          Chaque ligne a sa propre date de clôture. Données consolidées le {{ consolidation }}.
        </p>
      </div>
    </MigrationsSection>

    <!-- ══ 02 · Arrivées ══ -->
    <MigrationsSection
      id="arrivees"
      numero="02"
      kicker="Arrivées"
      title="Ce qui est enregistré à l’arrivée"
    >
      <p class="obs-lead">
        Le ministère espagnol de l’Intérieur compte les personnes et les embarcations arrivées par
        la mer aux îles Canaries, toutes nationalités confondues. Ce chiffre ne dit rien du pays de
        départ, ni des personnes qui ne sont jamais arrivées.
      </p>

      <div class="mt-10 grid gap-x-14 gap-y-12 xl:grid-cols-2">
        <MigrationsFigure
          v-if="arrivals.years.length"
          :title="arrivalsTitle"
          subtitle="Personnes arrivées par la mer aux îles Canaries, années complètes"
          :periode="`Années complètes ${arrivals.years[0]!.year} à ${arrivals.latest!.year}`"
          unite="personnes"
          :rows="rowsOf(...arrivals.years)"
          csv-name="observatoire-migrations-arrivees-annuelles"
        >
          <MigrationsColumnChart
            :items="arrivals.years.map((y) => ({ label: String(y.year), value: y.value }))"
          />
        </MigrationsFigure>
        <p v-else class="obs-empty">Les arrivées annuelles ne sont pas disponibles.</p>

        <MigrationsFigure
          v-if="arrivals.partial"
          :title="partialTitle"
          subtitle="Comparaison à date égale. Ces cumuls ne se comparent pas aux années complètes."
          :periode="`${cap(arrivals.partial.rangeLabel)}, ${arrivals.partial.persons.map((p) => p.year).join(' et ')}`"
          unite="personnes ; embarcations"
          :rows="rowsOf(...arrivals.partial.persons, ...arrivals.partial.boats)"
          csv-name="observatoire-migrations-arrivees-janvier-novembre"
        >
          <div class="grid gap-8 sm:grid-cols-2">
            <div>
              <p class="obs-t3 mb-3 text-xs font-semibold uppercase tracking-wider">Personnes</p>
              <MigrationsBarRows :items="yearBars(arrivals.partial.persons)" />
            </div>
            <div v-if="arrivals.partial.boats.length">
              <p class="obs-t3 mb-3 text-xs font-semibold uppercase tracking-wider">Embarcations</p>
              <MigrationsBarRows :items="yearBars(arrivals.partial.boats)" />
            </div>
          </div>
        </MigrationsFigure>
      </div>

      <!-- Encadré : deux mesures, jamais additionnées -->
      <aside class="obs-box mt-14" aria-labelledby="senegalais-titre">
        <h3 id="senegalais-titre" class="obs-t1 text-xl font-semibold">Combien de Sénégalais ?</h3>
        <p class="obs-t2 mt-3 max-w-2xl leading-relaxed">
          Deux questions à ne pas confondre : la nationalité des personnes arrivées et le pays où
          elles ont embarqué. Les chiffres ci-dessous comptent des personnes de nationalité
          sénégalaise, quel que soit leur pays d’embarquement. Elles sont déjà comprises dans le
          total des arrivées, qui reste distinct.
        </p>

        <div class="mt-6 grid gap-x-12 gap-y-8 md:grid-cols-2">
          <div v-for="y in model.senegalese" :key="y.year">
            <p class="obs-t1 text-sm font-semibold">{{ y.year }}</p>
            <dl class="obs-rule mt-2 border-t">
              <div v-if="y.cilmi" class="obs-rule border-b py-3">
                <dt class="obs-t2 text-sm">
                  Ressortissants annoncés par le <MigrationsSigle s="CILMI" />
                </dt>
                <dd class="obs-t1 obs-num mt-0.5 text-2xl font-semibold">
                  {{ formatNumber(y.cilmi.value) }}
                  <span class="obs-t2 text-sm font-normal">personnes</span>
                </dd>
                <dd class="obs-t3 mt-1 text-xs leading-relaxed">
                  Chiffres du <MigrationsSigle s="CCADM" /> rapportés par l’<MigrationsSigle
                    s="APS"
                  />
                  · {{ y.cilmi.obs.auditLibelle.toLowerCase() }} ·
                  <a
                    :href="sourceUrl(y.cilmi.obs.idSource)"
                    target="_blank"
                    rel="noopener"
                    class="obs-link"
                    >Voir la source</a
                  >
                </dd>
              </div>
              <div v-if="y.frontexTotal !== null" class="obs-rule border-b py-3">
                <dt class="obs-t2 text-sm">Détections enregistrées par Frontex</dt>
                <dd class="obs-t1 obs-num mt-0.5 text-2xl font-semibold">
                  {{ formatNumber(y.frontexTotal) }}
                  <span class="obs-t2 text-sm font-normal">détections</span>
                </dd>
                <dd class="obs-t3 mt-1 text-xs leading-relaxed">
                  Route ouest-africaine, voie maritime · une même personne peut être comptée plus
                  d’une fois ·
                  <a
                    :href="sourceUrl(snapshot.frontex.idSource)"
                    target="_blank"
                    rel="noopener"
                    class="obs-link"
                    >Voir la source</a
                  >
                </dd>
              </div>
            </dl>
            <p
              v-if="y.cilmi && y.frontexTotal !== null"
              class="obs-t2 mt-3 text-sm leading-relaxed"
            >
              Écart de {{ formatNumber(Math.abs(y.frontexTotal - y.cilmi.value))
              }}<template v-if="y.frontexJanNov === y.cilmi.value"
                >. De janvier à novembre, Frontex enregistre exactement
                {{ formatNumber(y.frontexJanNov) }} détections, puis
                {{ formatNumber(y.frontexDec!) }} en décembre. La date d’arrêté des chiffres du
                CCADM reste à confirmer : rien ne permet d’affirmer qu’ils s’arrêtent à fin
                novembre.</template
              ><template v-else>, non résolu à ce jour.</template>
            </p>
          </div>
        </div>

        <p class="obs-t2 mt-6 max-w-2xl text-sm leading-relaxed">
          Les deux séries ne s’additionnent pas et ne se moyennent pas. Le
          <MigrationsSigle s="HCR" /> reprend les données de Frontex pour les nationalités : ce
          n’est donc pas une confirmation indépendante.
        </p>

        <MigrationsFigure
          class="mt-6"
          title="Les deux mesures, dans le détail"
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
      </aside>
    </MigrationsSection>

    <!-- ══ 03 · Bilan humain ══ -->
    <MigrationsSection
      id="bilan-humain"
      numero="03"
      kicker="Bilan humain"
      title="Les personnes mortes ou disparues en mer"
    >
      <p class="obs-lead">
        Caminando Fronteras recense les personnes mortes ou disparues sur les routes vers l’Espagne,
        notamment à partir des alertes reçues et des familles. Ce comptage est distinct des
        statistiques officielles. Chaque barre représente l’ensemble des routes ; sa partie foncée,
        la route atlantique vers les Canaries, comprise dans ce total.
      </p>

      <div class="mt-10 max-w-3xl space-y-12">
        <MigrationsFigure
          v-if="tollAnnual.length"
          :title="
            latestToll?.atlantic
              ? `${formatNumber(latestToll.atlantic.value)} victimes documentées sur la route atlantique ${latestToll.label}`
              : 'Victimes documentées'
          "
          subtitle="Décès et disparitions réunis, comme dans les publications. Les périodes ne sont pas toutes de même durée."
          :periode="tollAnnual.map((t) => t.label).join(' ; ')"
          unite="personnes"
          :rows="tollRows(tollAnnual)"
          csv-name="observatoire-migrations-bilan-humain"
        >
          <MigrationsTollBars :periods="tollAnnual" :max="tollMax" />
        </MigrationsFigure>
        <p v-else class="obs-empty">Le bilan humain n’est pas disponible.</p>

        <MigrationsFigure
          v-if="tollPartial.length"
          :title="`À part : ${tollPartial.map((t) => t.label).join(', ')}`"
          subtitle="Période de quelques mois, à ne pas comparer aux bilans ci-dessus. Même échelle."
          :periode="tollPartial.map((t) => t.label).join(' ; ')"
          unite="personnes"
          :rows="tollRows(tollPartial)"
          csv-name="observatoire-migrations-bilan-humain-periode-partielle"
        >
          <MigrationsTollBars :periods="tollPartial" :max="tollMax" />
        </MigrationsFigure>
      </div>

      <div class="obs-t2 mt-10 max-w-2xl space-y-3 text-[15px] leading-relaxed">
        <h3 class="obs-t1 text-base font-semibold">Ce que ce recensement ne permet pas de dire</h3>
        <p>
          Il repose sur les alertes reçues et les témoignages des familles : il ne compte que les
          cas dont le collectif a eu connaissance. Les publications réunissent décès et disparitions
          ; l’Observatoire ne les sépare pas.
        </p>
        <p>
          Rapporter ces victimes aux arrivées pour en tirer un taux mélangerait des sources et des
          périmètres différents. L’Observatoire ne calcule donc aucun taux de mortalité ou de
          létalité.
        </p>
      </div>
    </MigrationsSection>

    <!-- ══ 04 · Profils et départs ══ -->
    <MigrationsSection
      id="profils"
      numero="04"
      kicker="Profils et départs au Sénégal"
      title="Ce qui est observé au départ du Sénégal"
      :share-query="{ periode: periodKeySelected }"
    >
      <p class="obs-lead">
        Quatre lectures, à ne pas mélanger : chacune dit qui est observé, et où. Aucune ne décrit
        les personnes arrivées aux Canaries.
      </p>

      <!-- Filtre local : ne recharge rien, ne déplace pas la page -->
      <div
        v-if="departures.length > 1"
        class="mt-8 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Période des départs signalés"
      >
        <span class="obs-t3 mr-1 text-sm">Période :</span>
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

      <div class="mt-10 grid gap-x-14 gap-y-14 xl:grid-cols-2">
        <!-- Bloc 1 : départs signalés -->
        <div class="obs-block">
          <h3 class="obs-block-title">Départs signalés depuis le Sénégal</h3>
          <p class="obs-block-who">
            Qui est observé, et où : les embarcations dont le départ a été signalé aux points focaux
            de l’<MigrationsSigle s="OIM" /> sur le littoral sénégalais suivi. Les départs empêchés
            ne sont pas comptés. La couverture est partielle : ces chiffres ne donnent ni le total
            des départs, ni le nombre d’arrivées.
          </p>
          <MigrationsFigure
            v-if="departure"
            class="mt-6"
            :title="`${formatNumber(departure.persons?.value ?? 0)} personnes à bord de ${formatNumber(departure.boats?.value ?? 0)} embarcations signalées en ${expandMonths(departure.periode).toLowerCase()}`"
            subtitle="Période choisie en foncé, l’autre en clair"
            :periode="departures.map((d) => expandMonths(d.periode)).join(' ; ')"
            unite="personnes ; embarcations"
            :rows="departures.flatMap((d) => rowsOf(d.persons, d.boats))"
            csv-name="observatoire-migrations-departs-signales"
          >
            <div class="grid gap-8 sm:grid-cols-2">
              <div>
                <p class="obs-t3 mb-3 text-xs font-semibold uppercase tracking-wider">
                  Personnes à bord
                </p>
                <MigrationsBarRows :items="departureBars('persons')" />
              </div>
              <div>
                <p class="obs-t3 mb-3 text-xs font-semibold uppercase tracking-wider">
                  Embarcations
                </p>
                <MigrationsBarRows :items="departureBars('boats')" />
              </div>
            </div>
          </MigrationsFigure>
          <p v-else class="obs-empty mt-6">Aucun départ signalé n’est disponible.</p>
        </div>

        <!-- Bloc 2 : nationalités au départ -->
        <div class="obs-block">
          <h3 class="obs-block-title">Nationalités au départ</h3>
          <p class="obs-block-who">
            Qui est observé, et où : les personnes à bord des embarcations observées au départ du
            Sénégal. Ces parts ne décrivent pas les arrivées aux Canaries. Une nationalité absente
            de la liste n’a pas été publiée pour cette période : elle ne vaut pas zéro.
          </p>
          <MigrationsFigure
            v-if="departure && nationalityBars.length"
            class="mt-6"
            :title="`Nationalité des personnes observées, ${expandMonths(departure.periode).toLowerCase()}`"
            subtitle="Part des personnes observées, sur une échelle de 0 à 100 %. « Non renseignée » en gris."
            :periode="expandMonths(departure.periode)"
            unite="% des personnes observées"
            :rows="departure.nationalities.map((n) => observationToRow(n.obs))"
            :csv-name="`observatoire-migrations-nationalites-${departure.key}`"
          >
            <MigrationsBarRows :items="nationalityBars" :max="100" suffix="%" track />
          </MigrationsFigure>
          <p v-else class="obs-empty mt-6">
            Aucune ventilation par nationalité n’est publiée pour cette période.
          </p>
        </div>

        <!-- Bloc 3 : hommes, femmes, enfants -->
        <div class="obs-block">
          <h3 class="obs-block-title">Hommes, femmes et enfants</h3>
          <p class="obs-block-who">
            Qui est observé, et où : les personnes observées au départ du Sénégal, selon les trois
            catégories publiées par l’OIM. La ventilation est partielle : elle ne dit ni le sexe des
            enfants, ni l’âge des adultes.
          </p>
          <MigrationsFigure
            v-if="sexAge.length"
            class="mt-6"
            title="Répartition des personnes observées, par période"
            subtitle="Chaque barre totalise 100 %"
            :periode="sexAge.map((p) => expandMonths(p.periode)).join(' ; ')"
            unite="% des personnes observées"
            :rows="sexAge.flatMap((p) => p.segments.map((s) => observationToRow(s.obs)))"
            csv-name="observatoire-migrations-hommes-femmes-enfants"
          >
            <MigrationsStackedBars
              :periods="sexAge.map((p) => ({ ...p, periode: expandMonths(p.periode) }))"
            />
          </MigrationsFigure>
          <p v-else class="obs-empty mt-6">Cette répartition n’est pas disponible.</p>
        </div>

        <!-- Bloc 4 : opérations, à part -->
        <div v-if="operations.arrested || operations.boats" class="obs-block">
          <h3 class="obs-block-title">Opérations recensées au Sénégal</h3>
          <p class="obs-block-who">
            Qui est observé, et où : les opérations des autorités sénégalaises recensées par le
            <MigrationsSigle s="CILMI" /> en {{ operations.year }}. Ces opérations ne s’ajoutent pas
            aux départs signalés.
          </p>
          <MigrationsFigure
            class="mt-6"
            :title="`Interpellations et embarcations arraisonnées en ${operations.year}`"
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
      </div>
    </MigrationsSection>

    <!-- ══ 05 · Carte ══ -->
    <MigrationsSection
      id="carte"
      numero="05"
      kicker="Carte"
      title="De la côte ouest-africaine aux Canaries"
    >
      <MigrationsRouteMap
        v-if="embarkation"
        :countries="embarkation.countries"
        :places="mapPlaces"
        :intro="mapIntro"
      >
        <p class="obs-t3 mt-5 text-xs leading-relaxed">
          Source :
          {{ snapshot.sources.find((s) => s.id === embarkation!.obs.idSource)?.organisme }},
          {{ snapshot.sources.find((s) => s.id === embarkation!.obs.idSource)?.publication }} ({{
            embarkation.obs.repere
          }}) —
          <a
            :href="sourceUrl(embarkation.obs.idSource)"
            target="_blank"
            rel="noopener"
            class="obs-link"
            >Voir la source</a
          >
        </p>
      </MigrationsRouteMap>
      <p v-else class="obs-empty">La carte n’est pas disponible.</p>
    </MigrationsSection>

    <!-- ══ 06 · Ressources ══ -->
    <MigrationsSection
      id="ressources"
      numero="06"
      kicker="Actualités, dossiers et documents"
      title="Pour aller plus loin"
    >
      <!-- Dossiers : rédigés à partir des données de la page, sans date ni signature -->
      <h3 class="obs-block-title">Dossiers</h3>
      <div class="obs-rule mt-4 max-w-3xl border-t">
        <details class="obs-rule obs-dossier border-b">
          <summary>Arriver aux Canaries et partir du Sénégal, quelle différence ?</summary>
          <div class="obs-dossier-body">
            <p v-if="arrivals.latest">
              Les deux chiffres ne comptent pas les mêmes personnes. Les arrivées sont enregistrées
              à terre par le ministère espagnol de l’Intérieur :
              {{ formatNumber(arrivals.latest.value) }} personnes en {{ arrivals.latest.year }},
              toutes nationalités et tous pays de départ confondus.
            </p>
            <p v-if="lastDeparture?.persons && lastDeparture.boats">
              Les départs, eux, sont des signalements. Les points focaux de l’OIM sur le littoral
              sénégalais ont signalé {{ formatNumber(lastDeparture.persons.value) }} personnes à
              bord de {{ formatNumber(lastDeparture.boats.value) }} embarcations en
              {{ expandMonths(lastDeparture.periode).toLowerCase() }}. Cette observation est
              partielle : elle ne donne pas le total des départs.
            </p>
            <p v-if="lastDeparture?.nationalities.length">
              Une embarcation partie du Sénégal ne transporte pas que des Sénégalais. Sur la même
              période, la répartition observée au départ était :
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
              déduit pas le nombre de Sénégalais arrivés du nombre de départs signalés au Sénégal.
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
              Aucune statistique officielle ne compte les personnes qui ne sont jamais arrivées. Le
              bilan présenté ici vient de Caminando Fronteras, un collectif qui recense les
              personnes mortes ou disparues sur les routes vers l’Espagne, notamment à partir des
              alertes reçues et des familles.
            </p>
            <p v-if="latestToll?.atlantic && latestToll.total">
              Pour la période allant {{ latestToll.label }}, le collectif documente
              {{ formatNumber(latestToll.atlantic.value) }} victimes sur la route atlantique vers
              les Canaries, sur {{ formatNumber(latestToll.total.value) }} pour l’ensemble des
              routes vers l’Espagne.
            </p>
            <p>
              Ses publications réunissent décès et disparitions, et ne couvrent pas toutes la même
              durée : les bilans ne se comparent donc pas terme à terme. Ils ne sont pas non plus
              rapportés aux arrivées, qui viennent d’une autre source et d’un autre périmètre.
            </p>
            <p><a href="#bilan-humain" class="obs-link">Voir le bilan humain</a></p>
          </div>
        </details>
      </div>

      <!-- Contenus de Vie-Publique.sn (Directus) : omis sans bruit s'ils sont indisponibles -->
      <template v-if="related && (related.articles.length || related.documents.length)">
        <div class="mt-12 grid gap-x-14 gap-y-10 xl:grid-cols-2">
          <div v-if="related.articles.length">
            <h3 class="obs-block-title">Articles de Vie-Publique.sn</h3>
            <ul class="obs-rule mt-4 border-t">
              <li v-for="item in related.articles" :key="item.id" class="obs-rule border-b">
                <NuxtLink :to="item.to" class="group flex items-start gap-4 py-3.5">
                  <img
                    v-if="item.cover"
                    :src="useCmsImage(item.cover, 60)"
                    alt=""
                    loading="lazy"
                    width="72"
                    height="54"
                    class="h-[54px] w-[72px] shrink-0 object-cover"
                  />
                  <span class="min-w-0">
                    <span class="obs-t1 block text-[15px] font-medium group-hover:underline">
                      {{ item.title }}
                    </span>
                    <span class="obs-t3 mt-0.5 block text-xs">
                      {{ item.kind
                      }}<template v-if="item.date"> · {{ formatDate(item.date) }}</template>
                    </span>
                  </span>
                </NuxtLink>
              </li>
            </ul>
          </div>
          <div v-if="related.documents.length">
            <h3 class="obs-block-title">Documents publics sur Vie-Publique.sn</h3>
            <ul class="obs-rule mt-4 border-t">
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
          </div>
        </div>
      </template>
      <p v-else-if="relatedError" class="obs-empty mt-12">
        Les articles et documents de Vie-Publique.sn ne sont pas disponibles pour le moment.
      </p>

      <!-- Rapports statistiques : les documents d'origine -->
      <h3 class="obs-block-title mt-12">Rapports statistiques</h3>
      <p class="obs-t2 mt-2 max-w-2xl text-sm">
        Les publications d’où viennent les chiffres de cette page, dans leur version d’origine.
      </p>
      <ul class="obs-rule mt-4 max-w-3xl border-t">
        <li v-for="source in reports" :key="source.id" class="obs-rule border-b py-3.5">
          <a
            :href="source.urlDocument!"
            target="_blank"
            rel="noopener"
            class="obs-t1 text-[15px] font-medium hover:underline"
          >
            {{ source.publication }}<span class="sr-only"> (nouvel onglet)</span>
          </a>
          <p class="obs-t3 mt-0.5 text-xs">
            {{ source.organisme }}<template v-if="source.periode"> · {{ source.periode }}</template
            ><template v-if="source.langue"> · en {{ source.langue }}</template>
          </p>
        </li>
      </ul>
    </MigrationsSection>

    <!-- ══ 07 · Sources et méthode ══ -->
    <MigrationsSection
      id="sources"
      numero="07"
      kicker="Sources et méthode"
      title="D’où viennent les chiffres"
      :share-query="{ organisme: groupSelected }"
    >
      <p class="obs-lead">
        Chaque chiffre de cette page vient d’une publication identifiée, avec sa période et son
        repère de page. Données consolidées le {{ consolidation }}.
      </p>

      <h3 class="obs-block-title mt-10">Comment lire ces données</h3>
      <dl class="obs-method mt-4 max-w-3xl">
        <div>
          <dt>Arrivées</dt>
          <dd>
            Bilans du ministère espagnol de l’Intérieur, en années civiles. Le bulletin arrêté au 30
            novembre est provisoire et peut être révisé : il ne se compare qu’à la même période de
            l’année précédente.
          </dd>
        </div>
        <div>
          <dt>Départs et profils</dt>
          <dd>
            Observations des points focaux de l’OIM sur le littoral sénégalais (outil
            <MigrationsSigle s="DAMT" />). Couverture partielle ; les départs empêchés sont exclus ;
            la ventilation par sexe et âge est incomplète et une part des nationalités n’est pas
            renseignée.
          </dd>
        </div>
        <div>
          <dt>Bilan humain</dt>
          <dd>
            Recensement de Caminando Fronteras, distinct des statistiques officielles. Décès et
            disparitions sont réunis ; les périodes varient d’une publication à l’autre.
          </dd>
        </div>
        <div>
          <dt>Ressortissants sénégalais</dt>
          <dd>
            Deux mesures divergentes, présentées côte à côte : les chiffres du CCADM rapportés par
            l’APS, et les détections de Frontex, qui peuvent compter une personne plus d’une fois.
            Elles ne sont ni additionnées ni moyennées.
          </dd>
        </div>
        <div>
          <dt>Opérations au Sénégal</dt>
          <dd>
            Compteurs du site officiel du CILMI ; rapport complet non encore obtenu. Tenues à part
            des départs.
          </dd>
        </div>
        <div>
          <dt>Ce que l’Observatoire ne fait pas</dt>
          <dd>
            Aucun taux de mortalité, aucune interpolation mensuelle, aucun effectif recalculé à
            partir d’un pourcentage, aucune addition de sources différentes.
          </dd>
        </div>
      </dl>

      <h3 class="obs-block-title mt-12">Répertoire des sources</h3>
      <div class="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrer par organisme">
        <button
          type="button"
          class="obs-chip"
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
          class="obs-chip"
          :class="{ 'is-on': group === groupSelected }"
          :aria-pressed="group === groupSelected"
          @click="groupSelected = group"
        >
          {{ group }}
        </button>
      </div>
      <p class="obs-t3 mt-3 text-sm" aria-live="polite">
        {{ sourcesShown.length }} source{{ sourcesShown.length > 1 ? 's' : '' }} affichée{{
          sourcesShown.length > 1 ? 's' : ''
        }}
      </p>

      <ul class="obs-rule mt-3 max-w-3xl border-t">
        <li v-for="source in sourcesShown" :key="source.id" class="obs-rule border-b py-4">
          <p class="obs-t1 text-[15px] font-semibold">{{ source.publication }}</p>
          <p class="obs-t2 mt-0.5 text-sm">
            {{ source.organisme }}<template v-if="source.periode"> · {{ source.periode }}</template
            ><template v-if="source.langue"> · en {{ source.langue }}</template>
          </p>
          <p class="obs-t3 mt-1.5 text-xs leading-relaxed">
            Utilisée pour : {{ usageOf(source.id).indicateurs.join(' ; ').toLowerCase() }}.<br />
            Statut : {{ usageOf(source.id).statuts.join(' · ').toLowerCase() }}.
          </p>
          <p class="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <a :href="source.url" target="_blank" rel="noopener" class="obs-link">
              Page d’origine<span class="sr-only"> — {{ source.publication }} (nouvel onglet)</span>
            </a>
            <a
              v-if="source.urlDocument"
              :href="source.urlDocument"
              target="_blank"
              rel="noopener"
              class="obs-link"
            >
              Document de l’éditeur<span class="sr-only">
                — {{ source.publication }} (nouvel onglet)</span
              >
            </a>
          </p>
        </li>
      </ul>

      <h3 class="obs-block-title mt-12">Sigles</h3>
      <dl class="obs-rule mt-4 max-w-3xl border-t">
        <div
          v-for="sigle in snapshot.sigles"
          :key="sigle.sigle"
          class="obs-rule grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-b py-2.5 text-sm"
        >
          <dt class="obs-t1 font-semibold">{{ sigle.sigle }}</dt>
          <dd class="obs-t2">{{ sigle.definition }}</dd>
        </div>
      </dl>
    </MigrationsSection>
  </div>
</template>

<!-- Styles de la page, sous la classe de thème posée par le layout. -->
<style>
.theme-migrations .obs-lead {
  max-width: 42rem;
  color: var(--obs-ink-2);
  font-size: 1.0625rem;
  line-height: 1.65;
}

/* Chiffres clés : trois colonnes sobres, empilées sur mobile */
.theme-migrations .obs-key-cell {
  padding: 1.5rem 0;
  border-bottom: 1px solid var(--obs-rule);
}

@media (min-width: 640px) {
  .theme-migrations .obs-key-cell {
    padding: 1.5rem 1.75rem 1.5rem 0;
  }

  .theme-migrations .obs-key-cell + .obs-key-cell {
    padding-left: 1.75rem;
    border-left: 1px solid var(--obs-rule);
  }
}

.theme-migrations .obs-key-num {
  display: block;
  color: var(--obs-ink);
  font-size: 2.5rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
}

.theme-migrations .obs-situation {
  max-width: 46rem;
  padding-left: 1.25rem;
  border-left: 2px solid var(--obs-accent);
}

.theme-migrations .obs-tag {
  margin-left: 0.5rem;
  padding: 0.1rem 0.45rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 999px;
  color: var(--obs-ink-2);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  vertical-align: 0.1em;
}

.theme-migrations .obs-box {
  padding: 1.5rem 0 0;
  border-top: 2px solid var(--obs-ink);
}

.theme-migrations .obs-block-title {
  color: var(--obs-ink);
  font-size: 1.1875rem;
  font-weight: 600;
  line-height: 1.3;
}

.theme-migrations .obs-block {
  padding-top: 1.25rem;
  border-top: 2px solid var(--obs-ink);
}

.theme-migrations .obs-block-who {
  margin-top: 0.5rem;
  color: var(--obs-ink-2);
  font-size: 0.9375rem;
  line-height: 1.6;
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

.theme-migrations .obs-chip {
  padding: 0.375rem 0.8rem;
  border: 1px solid var(--obs-rule);
  border-radius: 999px;
  background: #fff;
  color: var(--obs-ink-2);
  font-size: 0.875rem;
}

.theme-migrations .obs-chip:hover {
  border-color: var(--obs-ink-3);
}

.theme-migrations .obs-chip.is-on {
  border-color: var(--obs-accent);
  background: var(--obs-accent);
  color: #fff;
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

.theme-migrations .obs-method > div {
  display: grid;
  gap: 0.25rem 1.5rem;
  padding: 0.875rem 0;
  border-top: 1px solid var(--obs-rule);
  font-size: 0.9375rem;
  line-height: 1.6;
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
