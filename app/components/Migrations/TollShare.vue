<script setup lang="ts">
import { formatNumber } from '#shared/format';

/**
 * Part de la route des Canaries dans les décès et disparitions documentés sur
 * les routes vers l'Espagne : une barre à 100 % par bilan. Une seule proportion
 * est écrite (celle de la route des Canaries) ; les valeurs absolues et le total
 * sont dans l'infobulle, le texte pour lecteur d'écran et le tableau de données.
 * Un bilan intermédiaire est séparé des bilans annuels et dit sa période.
 */
export interface TollShareRow {
  key: string;
  label: string;
  /** Statut à préciser à côté du libellé (« bilan provisoire »), sinon rien. */
  status?: string;
  atlantic: number;
  others: number;
  total: number;
  /** Période exacte de collecte, pour l'infobulle. */
  coverage: string;
  /** Bilan intermédiaire : présenté à part des bilans annuels. */
  partial: boolean;
}

defineProps<{ rows: TollShareRow[] }>();

const pct = (row: TollShareRow) => Math.round((row.atlantic / row.total) * 100);
const describe = (row: TollShareRow) =>
  `${row.coverage} — route des Canaries : ${formatNumber(row.atlantic)} (${pct(row)} %) ; ` +
  `autres routes vers l’Espagne : ${formatNumber(row.others)} (${100 - pct(row)} %) ; ` +
  `total : ${formatNumber(row.total)}`;
</script>

<template>
  <div>
    <ul class="obs-t2 mb-5 flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-hidden="true">
      <li class="flex items-center gap-1.5">
        <span class="obs-ts-key is-main" />Route des Canaries
      </li>
      <li class="flex items-center gap-1.5">
        <span class="obs-ts-key is-other" />Autres routes vers l’Espagne
      </li>
    </ul>
    <ul>
      <li
        v-for="row in rows"
        :key="row.key"
        class="obs-ts-row"
        :class="{ 'is-partial': row.partial }"
        :title="describe(row)"
      >
        <p class="obs-t1 mb-1.5 text-sm font-medium">
          {{ row.label }}
          <span v-if="row.status" class="obs-t3 font-normal"> · {{ row.status }}</span>
        </p>
        <div class="flex items-center gap-3">
          <div class="obs-ts-bar" aria-hidden="true">
            <span class="is-main" :style="{ width: `${(row.atlantic / row.total) * 100}%` }" />
            <span class="is-other" />
          </div>
          <span class="obs-num obs-t1 w-12 shrink-0 text-right text-[15px] font-semibold">
            {{ pct(row) }}&nbsp;%
          </span>
        </div>
        <span class="sr-only">{{ describe(row) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.obs-ts-row + .obs-ts-row {
  margin-top: 1.1rem;
}

/* Bilan intermédiaire : à part, sous un filet. */
.obs-ts-row.is-partial {
  margin-top: 1.4rem;
  padding-top: 1.2rem;
  border-top: 1px dashed var(--obs-rule);
}

.obs-ts-bar {
  display: flex;
  flex: 1;
  min-width: 0;
  height: 1.375rem;
  gap: 2px;
}

.obs-ts-bar span {
  display: block;
  height: 100%;
  min-width: 3px;
}

.obs-ts-bar .is-main,
.obs-ts-key.is-main {
  background: var(--obs-navy);
}

.obs-ts-bar .is-other,
.obs-ts-key.is-other {
  background: var(--obs-data-1-soft);
}

.obs-ts-bar .is-main {
  border-radius: 3px 0 0 3px;
}

.obs-ts-bar .is-other {
  flex: 1;
  border-radius: 0 3px 3px 0;
}

.obs-ts-key {
  display: block;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 2px;
}
</style>
