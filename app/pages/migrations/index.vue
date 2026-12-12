<script setup lang="ts">
import { formatNumber } from '#shared/format';

definePageMeta({ layout: 'migrations' });

const data = useMigrationsData();
const { arrivals, departures, humanToll, simulated } = data;

const sommaire = [
  { label: 'Les arrivées', href: '#arrivees' },
  { label: 'Les départs observés', href: '#departs' },
  { label: 'Le bilan humain', href: '#bilan-humain' },
];

// --- Arrivées ---
const arrivalsColumns = arrivals.years.map((y) => ({
  label: String(y.year),
  value: y.persons,
  detail: `${formatNumber(y.boats)} embarcations`,
}));
const arrivalsRows = arrivals.years.map((y) => [
  y.year,
  formatNumber(y.persons),
  formatNumber(y.boats),
]);

const cumulativeBars = arrivals.cumulative.map((c) => ({
  label: `Du 1er janvier au ${arrivals.cumulativeAsOf} ${c.year}`,
  value: c.persons,
  note: c.provisional ? 'données provisoires' : undefined,
}));
const cumulativeRows = arrivals.cumulative.map((c) => [
  `1er janvier – ${arrivals.cumulativeAsOf} ${c.year}${c.provisional ? ' (provisoire)' : ''}`,
  formatNumber(c.persons),
  formatNumber(c.boats),
]);

// --- Départs observés ---
const zonesRows = departures.zones.map((z) => [z.label, formatNumber(z.value)]);
const percentRows = (items: { label: string; value: number }[]) =>
  items.map((i) => [i.label, `${i.value} %`]);

// --- Bilan humain ---
// (pas de graphique : les périodes diffèrent d'une publication à l'autre)

useSeoMeta({
  title: 'L’Observatoire des migrations',
  description:
    'Arrivées enregistrées aux îles Canaries, départs observés au Sénégal, bilan humain documenté par les ONG : trois sources présentées côte à côte, avec leurs limites.',
});
</script>

<template>
  <div>
    <!-- En-tête de page -->
    <div class="max-w-3xl">
      <h1 class="obs-serif text-3xl leading-tight text-gray-900 dark:text-white sm:text-5xl">
        Ce que les chiffres disent des migrations par la mer, et ce qu’ils ne disent pas
      </h1>
      <p class="mt-5 text-base leading-relaxed text-gray-700 dark:text-gray-300 sm:text-lg">
        Trois sources décrivent la route atlantique : ce qui est enregistré à l’arrivée, ce qui est
        signalé au départ, ce que documentent les ONG. L’Observatoire les présente côte à côte, sans
        les additionner ni les mélanger.
      </p>
    </div>

    <nav
      aria-label="Sommaire"
      class="scrollbar-hide mt-8 flex gap-6 overflow-x-auto border-y border-gray-200 py-3 text-sm dark:border-gray-700"
    >
      <a
        v-for="item in sommaire"
        :key="item.href"
        :href="item.href"
        class="text-primary-700 dark:text-primary-300 whitespace-nowrap underline-offset-4 hover:underline"
      >
        {{ item.label }}
      </a>
    </nav>

    <!-- 1. Les arrivées -->
    <section id="arrivees" class="scroll-mt-6 pt-12 sm:pt-16">
      <div class="max-w-3xl">
        <h2 class="obs-serif text-2xl text-gray-900 dark:text-white sm:text-3xl">
          Les arrivées : ce qui est enregistré à terre
        </h2>
        <p class="mt-4 leading-relaxed text-gray-700 dark:text-gray-300">
          Le ministère espagnol de l’Intérieur compte les personnes et les embarcations arrivées par
          la mer aux îles Canaries, toutes nationalités confondues. Ce chiffre ne dit rien du pays
          de départ, ni des personnes qui ne sont jamais arrivées.
        </p>
        <p class="mt-3 leading-relaxed text-gray-700 dark:text-gray-300">
          Les années complètes et les cumuls partiels ne se comparent pas : le cumul au 30 novembre
          ne se compare qu’à la même période de l’année précédente, et les données de 2026 sont
          provisoires.
        </p>
      </div>

      <div class="mt-8 grid gap-10 lg:grid-cols-2">
        <MigrationsFigure
          title="Arrivées par la mer aux îles Canaries, années complètes"
          subtitle="Nombre de personnes, du 1er janvier au 31 décembre"
          source="ministère espagnol de l’Intérieur"
          :simulated="simulated"
          :columns="['Année', 'Personnes', 'Embarcations']"
          :rows="arrivalsRows"
        >
          <MigrationsColumnChart :items="arrivalsColumns" unit="personnes" />
        </MigrationsFigure>

        <MigrationsFigure
          :title="`Cumul au ${arrivals.cumulativeAsOf}, même période d’une année sur l’autre`"
          subtitle="Nombre de personnes — à ne pas comparer aux années complètes"
          source="ministère espagnol de l’Intérieur"
          :simulated="simulated"
          :columns="['Période', 'Personnes', 'Embarcations']"
          :rows="cumulativeRows"
        >
          <MigrationsBarList :items="cumulativeBars" />
        </MigrationsFigure>
      </div>
    </section>

    <!-- 2. Les départs observés -->
    <section id="departs" class="scroll-mt-6 pt-12 sm:pt-16">
      <div class="max-w-3xl">
        <h2 class="obs-serif text-2xl text-gray-900 dark:text-white sm:text-3xl">
          Les départs observés : ce qui est signalé au Sénégal
        </h2>
        <p class="mt-4 leading-relaxed text-gray-700 dark:text-gray-300">
          Les points focaux de l’OIM signalent des départs d’embarcations et décrivent les personnes
          à bord. Ces observations ne sont pas exhaustives et ne correspondent pas aux arrivées. Une
          part importante des nationalités n’est pas renseignée.
        </p>
      </div>

      <div class="mt-8 grid gap-6 sm:grid-cols-2 lg:max-w-3xl">
        <MigrationsStat
          label="Départs d’embarcations signalés"
          :value="formatNumber(departures.boats)"
          :hint="`${departures.period} — ${simulated ? 'donnée simulée' : 'OIM'}`"
        />
        <MigrationsStat
          label="Personnes à bord, selon les signalements"
          :value="formatNumber(departures.persons)"
          :hint="`${departures.period} — ${simulated ? 'donnée simulée' : 'OIM'}`"
        />
      </div>

      <div class="mt-10 grid gap-10 lg:grid-cols-2">
        <MigrationsFigure
          title="Zones de départ signalées"
          :subtitle="`Personnes à bord des embarcations signalées, ${departures.period}`"
          source="OIM, points focaux"
          :simulated="simulated"
          :columns="['Zone de départ', 'Personnes à bord']"
          :rows="zonesRows"
        >
          <MigrationsBarList :items="departures.zones" />
        </MigrationsFigure>

        <MigrationsFigure
          title="Nationalité des personnes à bord"
          subtitle="Part des personnes à bord, en % — plus d’un tiers n’est pas renseigné"
          source="OIM, points focaux"
          :simulated="simulated"
          :columns="['Nationalité', 'Part']"
          :rows="percentRows(departures.nationalities)"
        >
          <MigrationsBarList :items="departures.nationalities" suffix="%" />
        </MigrationsFigure>

        <MigrationsFigure
          title="Profil des personnes à bord : sexe"
          subtitle="Part des personnes à bord, en %"
          source="OIM, points focaux"
          :simulated="simulated"
          :columns="['Sexe', 'Part']"
          :rows="percentRows(departures.sex)"
        >
          <MigrationsBarList :items="departures.sex" suffix="%" />
        </MigrationsFigure>

        <MigrationsFigure
          title="Profil des personnes à bord : âge"
          subtitle="Part des personnes à bord, en %"
          source="OIM, points focaux"
          :simulated="simulated"
          :columns="['Tranche d’âge', 'Part']"
          :rows="percentRows(departures.age)"
        >
          <MigrationsBarList :items="departures.age" suffix="%" />
        </MigrationsFigure>
      </div>

      <!-- CILMI : autre population, tenue à part -->
      <div class="mt-12 max-w-3xl border-t border-gray-200 pt-6 dark:border-gray-700">
        <h3 class="text-base font-semibold text-gray-900 dark:text-white">
          Une autre population : les chiffres du CILMI
        </h3>
        <p class="mt-2 leading-relaxed text-gray-700 dark:text-gray-300">
          Les chiffres du CILMI portent sur une autre population : les ressortissants sénégalais
          arrivés aux Canaries, quel que soit leur point de départ.
        </p>
        <div class="mt-5">
          <MigrationsStat
            :label="`Ressortissants sénégalais arrivés aux Canaries en ${departures.cilmi.year}`"
            :value="formatNumber(departures.cilmi.senegaleseArrivals)"
            :hint="simulated ? 'CILMI — donnée simulée' : 'CILMI'"
          />
        </div>
      </div>
    </section>

    <!-- 3. Le bilan humain -->
    <section id="bilan-humain" class="scroll-mt-6 pt-12 sm:pt-16">
      <div class="max-w-3xl">
        <h2 class="obs-serif text-2xl text-gray-900 dark:text-white sm:text-3xl">
          Le bilan humain : ce que documente une ONG
        </h2>
        <p class="mt-4 leading-relaxed text-gray-700 dark:text-gray-300">
          Caminando Fronteras recense les personnes mortes ou disparues sur les routes vers
          l’Espagne, notamment à partir des alertes et des familles. Ce comptage est distinct des
          statistiques officielles. Ses périodes varient d’une publication à l’autre.
        </p>

        <MigrationsFigure
          class="mt-8"
          title="Personnes mortes ou disparues recensées, par publication"
          subtitle="Chaque ligne porte sur sa propre période : les lignes ne s’additionnent pas et ne se comparent pas entre elles"
          source="Caminando Fronteras"
          :simulated="simulated"
        >
          <ul>
            <li
              v-for="entry in humanToll"
              :key="entry.period"
              class="flex items-baseline justify-between gap-4 border-b border-gray-100 py-3 dark:border-gray-700"
            >
              <div>
                <p class="text-gray-900 dark:text-white">{{ entry.period }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">{{ entry.publication }}</p>
              </div>
              <p class="obs-serif text-2xl tabular-nums text-gray-900 dark:text-white">
                {{ formatNumber(entry.victims) }}
              </p>
            </li>
          </ul>
        </MigrationsFigure>

        <p
          class="border-primary-600 dark:border-primary-400 mt-6 border-l-2 pl-4 leading-relaxed text-gray-700 dark:text-gray-300"
        >
          Rapporter ces victimes aux arrivées pour en tirer un taux mélangerait des sources et des
          périmètres différents. L’Observatoire ne calcule donc pas de taux de létalité.
        </p>
      </div>
    </section>

    <p class="mt-12 max-w-3xl text-sm text-gray-600 dark:text-gray-400">
      Pour le détail de chaque source et les règles de lecture, voir
      <NuxtLink
        to="/migrations/methodologie"
        class="text-primary-700 dark:text-primary-300 underline underline-offset-2"
        >Méthode et sources</NuxtLink
      >.
    </p>
  </div>
</template>
