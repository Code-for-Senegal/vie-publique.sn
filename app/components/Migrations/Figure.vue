<script setup lang="ts">
/**
 * Cadre commun d'une figure de l'Observatoire : titre, sous-titre, mention
 * « données simulées », graphique (slot), source, et le tableau des mêmes
 * valeurs (repliable) — aucune valeur ne doit dépendre du seul survol.
 */
interface Props {
  title: string;
  subtitle?: string;
  /** Organisme à l'origine des données. */
  source?: string;
  /** Mention « données simulées » portée par la figure elle-même. */
  simulated?: boolean;
  /** En-têtes et lignes du tableau des valeurs. */
  columns?: string[];
  rows?: (string | number)[][];
}

withDefaults(defineProps<Props>(), {
  subtitle: undefined,
  source: undefined,
  simulated: false,
  columns: () => [],
  rows: () => [],
});
</script>

<template>
  <figure class="border-t border-gray-200 pt-5 dark:border-gray-700">
    <figcaption class="mb-5">
      <p class="text-base font-semibold text-gray-900 dark:text-white">{{ title }}</p>
      <p v-if="subtitle" class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ subtitle }}</p>
      <p
        v-if="simulated"
        class="mt-2 inline-block border border-amber-600 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:border-amber-400 dark:text-amber-300"
      >
        Données simulées
      </p>
    </figcaption>

    <slot />

    <p v-if="source" class="mt-4 text-xs text-gray-500 dark:text-gray-400">
      Source : {{ source }}<template v-if="simulated"> — chiffres fictifs (maquette)</template>.
    </p>

    <details v-if="rows.length" class="mt-2 text-sm">
      <summary
        class="text-primary-700 dark:text-primary-300 cursor-pointer text-xs font-medium underline-offset-2 hover:underline"
      >
        Voir les valeurs en tableau
      </summary>
      <div class="scrollbar-hide mt-3 overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-gray-200 dark:border-gray-700">
              <th
                v-for="(col, i) in columns"
                :key="col"
                scope="col"
                class="py-2 pr-4 font-medium text-gray-600 dark:text-gray-400"
                :class="{ 'text-right': i > 0 }"
              >
                {{ col }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, r) in rows"
              :key="r"
              class="border-b border-gray-100 dark:border-gray-700"
            >
              <td
                v-for="(cell, c) in row"
                :key="c"
                class="py-2 pr-4 text-gray-900 dark:text-gray-100"
                :class="{ 'text-right tabular-nums': c > 0 }"
              >
                {{ cell }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </figure>
</template>
