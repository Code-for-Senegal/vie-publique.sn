<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { toCsv } from '#shared/migrations';
import type { MigrationsDataRow } from '~~/types/migrations';

/**
 * Cadre commun d'une figure : titre, graphique (slot), puis — toujours — de quoi
 * remonter à l'origine du chiffre : organisme, période, unité, « Voir la source »
 * (page précise), « Voir les données » (tableau) et « Télécharger en CSV ».
 * Aucune valeur ne dépend du survol.
 */
interface Props {
  title: string;
  subtitle?: string;
  /** Période(s) observée(s), en clair. */
  periode: string;
  unite: string;
  /** Lignes affichées par la figure : alimentent le tableau, le CSV et les sources. */
  rows: MigrationsDataRow[];
  /** Nom du fichier CSV, sans extension. */
  csvName: string;
}

const props = withDefaults(defineProps<Props>(), { subtitle: undefined });

const { snapshot } = useMigrationsData();
const sourceById = new Map(snapshot.sources.map((s) => [s.id, s]));

/**
 * Une ligne par source, avec ses repères de page : c'est le lien « Voir la source ».
 * Quand plusieurs publications portent le même nom (bilans annuels d'un même
 * organisme), la période couverte les distingue.
 */
const citations = computed(() => {
  const bySource = new Map<string, Set<string>>();
  for (const row of props.rows) {
    if (!sourceById.has(row.idSource)) continue;
    if (!bySource.has(row.idSource)) bySource.set(row.idSource, new Set());
    bySource.get(row.idSource)!.add(row.repere);
  }
  const entries = [...bySource.keys()].map((id) => sourceById.get(id)!);
  const sameName = (name: string) => entries.filter((s) => s.publication === name).length > 1;
  return entries.map((source) => ({
    id: source.id,
    label: `${source.organisme}, ${source.publication}${
      sameName(source.publication) && source.periode ? ` · ${source.periode}` : ''
    } (${[...bySource.get(source.id)!].join(', ')})`,
    url: source.url,
  }));
});

/** Statuts présents, dits en toutes lettres (pas de pastille de couleur seule). */
const statuts = computed(() => [...new Set(props.rows.map((r) => r.statut))]);

const formatValue = (row: MigrationsDataRow) =>
  row.valeur === null ? '—' : `${formatNumber(row.valeur)}${row.unite ? ` ${row.unite}` : ''}`;

// Marque d'ordre d'octets : sans elle, un tableur lit les accents de travers.
const BOM = String.fromCharCode(0xfeff);
const csvHref = computed(
  () =>
    `data:text/csv;charset=utf-8,${encodeURIComponent(
      BOM + toCsv(props.rows, snapshot.sources, snapshot.dateConsolidation),
    )}`,
);
</script>

<template>
  <figure class="min-w-0">
    <figcaption class="mb-5">
      <p class="obs-t1 text-[17px] font-semibold leading-snug">{{ title }}</p>
      <p v-if="subtitle" class="obs-t2 mt-1 text-sm">{{ subtitle }}</p>
    </figcaption>

    <slot />

    <div class="obs-rule obs-t3 mt-5 border-t pt-3 text-xs leading-relaxed">
      <dl class="space-y-0.5">
        <div class="flex gap-1.5">
          <dt class="shrink-0">Période :</dt>
          <dd class="obs-t2">{{ periode }}</dd>
        </div>
        <div class="flex gap-1.5">
          <dt class="shrink-0">Unité :</dt>
          <dd class="obs-t2">{{ unite }}</dd>
        </div>
        <div v-for="c in citations" :key="c.id" class="flex gap-1.5">
          <dt class="shrink-0">Source :</dt>
          <dd class="obs-t2">
            {{ c.label }} —
            <a :href="c.url" target="_blank" rel="noopener" class="obs-link whitespace-nowrap">
              Voir la source<span class="sr-only"> (nouvel onglet)</span>
            </a>
          </dd>
        </div>
        <div class="flex gap-1.5">
          <dt class="shrink-0">Statut :</dt>
          <dd class="obs-t2">{{ statuts.join(' · ') }}</dd>
        </div>
      </dl>

      <details class="mt-2">
        <summary class="obs-accent inline-block cursor-pointer py-1 font-medium">
          Voir les données
        </summary>
        <table class="obs-t2 mt-2 w-full text-left text-[13px]">
          <caption class="sr-only">
            {{
              title
            }}
          </caption>
          <thead class="hidden sm:table-header-group">
            <tr class="obs-rule border-b">
              <th scope="col" class="py-2 pr-3 font-medium">Donnée</th>
              <th scope="col" class="py-2 pr-3 font-medium">Période</th>
              <th scope="col" class="py-2 pr-3 text-right font-medium">Valeur</th>
              <th scope="col" class="py-2 font-medium">Source et repère</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, i) in rows"
              :key="i"
              class="obs-rule block border-b py-2 sm:table-row sm:py-0"
            >
              <th scope="row" class="obs-t1 block font-medium sm:table-cell sm:py-2 sm:pr-3">
                {{ row.segment }}
                <span class="obs-t3 block font-normal">{{ row.indicateur }}</span>
              </th>
              <td class="block sm:table-cell sm:py-2 sm:pr-3">{{ row.periode }}</td>
              <td
                class="obs-num obs-t1 block font-medium sm:table-cell sm:whitespace-nowrap sm:py-2 sm:pr-3 sm:text-right"
              >
                {{ formatValue(row) }}
              </td>
              <td class="obs-t3 block sm:table-cell sm:py-2">
                {{ sourceById.get(row.idSource)?.organisme }} · {{ row.repere }}
              </td>
            </tr>
          </tbody>
        </table>
        <p class="mt-3">
          <a :href="csvHref" :download="`${csvName}.csv`" class="obs-link">Télécharger en CSV</a>
        </p>
      </details>
    </div>
  </figure>
</template>
