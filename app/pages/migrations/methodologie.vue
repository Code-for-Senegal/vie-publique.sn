<script setup lang="ts">
definePageMeta({ layout: 'migrations' });

const { sources } = useMigrationsData();

const regles = [
  {
    title: 'Une année complète ne se compare pas à un cumul partiel',
    text: 'Un cumul arrêté au 30 novembre ne se compare qu’à la même période de l’année précédente. Les données de l’année en cours sont provisoires.',
  },
  {
    title: 'Les départs observés ne sont pas les arrivées',
    text: 'Les signalements au départ ne sont pas exhaustifs et portent sur une autre population que les arrivées enregistrées aux Canaries. Les deux séries ne se soustraient pas.',
  },
  {
    title: 'Pas de taux de létalité',
    text: 'Rapporter les victimes recensées par une ONG aux arrivées officielles mélangerait des sources et des périmètres différents. L’Observatoire ne calcule donc pas ce taux.',
  },
];

useSeoMeta({
  title: 'Méthode et sources | L’Observatoire des migrations',
  description:
    'Les sources de L’Observatoire des migrations, ce que chacune compte, ce qu’elle ne permet pas de dire, et les règles de lecture appliquées.',
});
</script>

<template>
  <div class="max-w-3xl">
    <h1 class="obs-serif text-3xl leading-tight text-gray-900 dark:text-white sm:text-4xl">
      Méthode et sources
    </h1>
    <p class="mt-5 leading-relaxed text-gray-700 dark:text-gray-300">
      Chaque chiffre de l’Observatoire vient d’une source qui compte une population précise, sur une
      période précise. Cette page dit ce que chaque source mesure et ce qu’elle ne permet pas de
      conclure.
    </p>

    <section class="pt-10">
      <h2 class="obs-serif text-2xl text-gray-900 dark:text-white">Les sources</h2>
      <dl class="mt-4">
        <div
          v-for="source in sources"
          :key="source.id"
          class="border-t border-gray-200 py-5 dark:border-gray-700"
        >
          <dt class="font-semibold text-gray-900 dark:text-white">{{ source.name }}</dt>
          <dd class="mt-2 text-gray-700 dark:text-gray-300">
            <span class="text-sm font-medium text-gray-500 dark:text-gray-400"
              >Ce qu’elle compte —</span
            >
            {{ source.measures }}
          </dd>
          <dd class="mt-1 text-gray-700 dark:text-gray-300">
            <span class="text-sm font-medium text-gray-500 dark:text-gray-400">Ses limites —</span>
            {{ source.limits }}
          </dd>
        </div>
      </dl>
    </section>

    <section class="pt-10">
      <h2 class="obs-serif text-2xl text-gray-900 dark:text-white">Les règles de lecture</h2>
      <ol class="mt-4">
        <li
          v-for="(regle, i) in regles"
          :key="regle.title"
          class="flex gap-4 border-t border-gray-200 py-5 dark:border-gray-700"
        >
          <span class="obs-serif text-primary-700 dark:text-primary-300 text-2xl">{{ i + 1 }}</span>
          <div>
            <h3 class="font-semibold text-gray-900 dark:text-white">{{ regle.title }}</h3>
            <p class="mt-1 leading-relaxed text-gray-700 dark:text-gray-300">{{ regle.text }}</p>
          </div>
        </li>
      </ol>
    </section>
  </div>
</template>
