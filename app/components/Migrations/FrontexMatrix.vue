<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { MONTH_NAMES, MONTH_STATUS_LABEL } from '#shared/migrations';
import type { MigrationsFrontexYear } from '~~/types/migrations';

/**
 * Matrice année × mois : un tableau HTML (donc lisible au clavier et au lecteur
 * d'écran), dont chaque case porte SA VALEUR et une teinte du même bleu-vert,
 * du clair au foncé (échelle en racine carrée : un pic ne rend pas le reste blanc).
 *
 * Trois états à ne pas confondre :
 *   - valeur retenue (zéro observé compris : case blanche bordée, « 0 ») ;
 *   - mois non publié : case hachurée, « — », jamais un zéro ;
 *   - valeur à confirmer : case hachurée, « ? », jamais un zéro non plus.
 */
const props = defineProps<{
  /** Années affichées, de la plus récente à la plus ancienne. */
  years: MigrationsFrontexYear[];
  /** Plus forte valeur mensuelle de TOUTE la série : la teinte ne change pas avec le filtre. */
  max: number;
}>();

const MONTH_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
const MONTH_INITIAL = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** Palier de teinte, de 1 (clair) à 5 (foncé). */
const level = (value: number) =>
  Math.min(5, Math.max(1, Math.ceil(Math.sqrt(value / props.max) * 5)));

/** Écriture courte pour les petits écrans (1 424 → « 1,4k »). */
const compact = (value: number) =>
  value < 1000
    ? String(value)
    : `${(value / 1000).toFixed(value < 10000 ? 1 : 0).replace('.', ',')}k`;
</script>

<template>
  <div>
    <table class="obs-mx w-full table-fixed border-separate text-center">
      <caption class="sr-only">
        Détections mensuelles par année. Une case « non publié » ou « à confirmer » n’est pas un
        zéro.
      </caption>
      <thead>
        <tr>
          <th scope="col" class="obs-mx-year"><span class="sr-only">Année</span></th>
          <th v-for="(label, i) in MONTH_SHORT" :key="label" scope="col" class="obs-mx-head">
            <span class="hidden sm:inline">{{ label }}</span>
            <span class="sm:hidden" aria-hidden="true">{{ MONTH_INITIAL[i] }}</span>
            <span class="sr-only sm:hidden">{{ MONTH_NAMES[i] }}</span>
          </th>
          <th scope="col" class="obs-mx-head obs-mx-total hidden sm:table-cell">Total</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="year in years" :key="year.year">
          <th scope="row" class="obs-mx-year obs-num">{{ year.year }}</th>
          <td
            v-for="(value, month) in year.months"
            :key="month"
            class="obs-mx-cell obs-num"
            :class="value === null ? 'is-missing' : value === 0 ? 'is-zero' : `is-l${level(value)}`"
            :title="`${MONTH_NAMES[month]} ${year.year} : ${value === null ? MONTH_STATUS_LABEL[year.statuses[month]!] : formatNumber(value)}`"
          >
            <template v-if="value === null">
              <span aria-hidden="true">{{
                year.statuses[month] === 'a_confirmer' ? '?' : '—'
              }}</span>
              <span class="sr-only">{{ MONTH_STATUS_LABEL[year.statuses[month]!] }}</span>
            </template>
            <template v-else>
              <span class="hidden sm:inline">{{ formatNumber(value) }}</span>
              <span class="sm:hidden" aria-hidden="true">{{ compact(value) }}</span>
              <span class="sr-only sm:hidden">{{ value }}</span>
            </template>
          </td>
          <td class="obs-mx-total obs-num hidden sm:table-cell">
            {{ formatNumber(year.total) }}<span v-if="!year.complete" class="obs-t3">*</span>
          </td>
        </tr>
      </tbody>
    </table>

    <ul class="obs-t2 mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px]">
      <li class="flex items-center gap-1.5">
        <span class="flex" aria-hidden="true">
          <span v-for="n in 5" :key="n" class="obs-mx-key" :class="`is-l${n}`" />
        </span>
        Moins → plus de détections
      </li>
      <li class="flex items-center gap-1.5">
        <span class="obs-mx-key is-zero" aria-hidden="true" /> 0 : aucune détection publiée
      </li>
      <li class="flex items-center gap-1.5">
        <span class="obs-mx-key is-missing" aria-hidden="true" /> — : mois non publié
      </li>
      <li
        v-if="years.some((yr) => yr.statuses.includes('a_confirmer'))"
        class="flex items-center gap-1.5"
      >
        <span class="obs-mx-key is-missing" aria-hidden="true" /> ? : donnée à confirmer
      </li>
      <li v-if="years.some((yr) => !yr.complete)" class="hidden sm:block">* année incomplète</li>
    </ul>
  </div>
</template>

<style scoped>
.obs-mx {
  border-spacing: 2px;
  font-size: 12.5px;
}

.obs-mx-head {
  padding-bottom: 0.25rem;
  color: var(--obs-ink-3);
  font-size: 11.5px;
  font-weight: 500;
}

.obs-mx-year {
  width: 2.9rem;
  padding-right: 0.4rem;
  color: var(--obs-ink);
  font-weight: 600;
  text-align: left;
}

.obs-mx-total {
  width: 4.6rem;
  padding-left: 0.5rem;
  color: var(--obs-ink);
  font-weight: 600;
  text-align: right;
}

.obs-mx-cell {
  height: 2.05rem;
  border-radius: 2px;
  color: var(--obs-ink);
}

/* Un seul ton, du clair au foncé. Texte foncé sur les paliers clairs, blanc au-delà. */
.is-l1 {
  background: #e2f3f0;
}

.is-l2 {
  background: #b9e2dc;
}

.is-l3 {
  background: #7fcbc1;
}

.is-l4 {
  background: #16796d;
  color: #fff;
}

.is-l5 {
  background: #0a4f47;
  color: #fff;
}

.is-zero {
  background: var(--obs-surface);
  box-shadow: inset 0 0 0 1px var(--obs-rule);
  color: var(--obs-ink-3);
}

/* Gris hachuré : réservé à la donnée absente. */
.is-missing {
  background: repeating-linear-gradient(135deg, #eef1f3 0 4px, #d5dce0 4px 6px);
  color: var(--obs-ink-2);
}

.obs-mx-key {
  display: block;
  width: 14px;
  height: 12px;
}

@media (max-width: 639px) {
  .obs-mx {
    border-spacing: 1px;
    font-size: 10px;
  }

  .obs-mx-year {
    width: 2.2rem;
    padding-right: 0.15rem;
    font-size: 11px;
  }

  .obs-mx-cell {
    height: 1.9rem;
  }
}
</style>
