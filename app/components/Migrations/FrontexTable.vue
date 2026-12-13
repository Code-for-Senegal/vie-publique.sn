<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { MONTH_NAMES, MONTH_STATUS_LABEL } from '#shared/migrations';
import type { MigrationsFrontexYear } from '~~/types/migrations';

/**
 * Vue « Tableau » de la série mensuelle : une ligne par mois, une colonne par
 * année, le total en pied. « 0 » est une valeur observée ; « — » un mois non publié ;
 * « à confirmer » une valeur publiée mais non retenue.
 */
defineProps<{
  /** Années affichées, de la plus ancienne à la plus récente. */
  years: MigrationsFrontexYear[];
}>();
</script>

<template>
  <table class="obs-fxt obs-t2 w-full text-right text-sm">
    <caption class="sr-only">
      Détections mensuelles par année. Un tiret signale un mois non publié ; « à confirmer », une
      valeur non retenue.
    </caption>
    <thead>
      <tr class="obs-rule border-b">
        <th scope="col" class="py-2 pr-3 text-left font-medium">Mois</th>
        <th
          v-for="year in years"
          :key="year.year"
          scope="col"
          class="obs-num py-2 pl-3 font-medium"
        >
          {{ year.year }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(name, month) in MONTH_NAMES" :key="name" class="obs-rule border-b">
        <th scope="row" class="py-1.5 pr-3 text-left font-normal first-letter:uppercase">
          {{ name }}
        </th>
        <td v-for="year in years" :key="year.year" class="obs-num obs-t1 py-1.5 pl-3">
          <template v-if="year.months[month] === null || year.months[month] === undefined">
            <span v-if="year.statuses[month] === 'a_confirmer'" class="obs-t3 text-[13px]">
              à confirmer
            </span>
            <template v-else>
              <span aria-hidden="true">—</span>
              <span class="sr-only">{{
                MONTH_STATUS_LABEL[year.statuses[month] ?? 'indisponible']
              }}</span>
            </template>
          </template>
          <template v-else>{{ formatNumber(year.months[month]!) }}</template>
        </td>
      </tr>
    </tbody>
    <tfoot>
      <tr class="obs-t1 font-semibold">
        <th scope="row" class="py-2 pr-3 text-left">Total publié</th>
        <td v-for="year in years" :key="year.year" class="obs-num py-2 pl-3">
          {{ formatNumber(year.total) }}
        </td>
      </tr>
    </tfoot>
  </table>
</template>
