<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { toCsv } from '#shared/migrations';
import { MIGRATIONS_PATHS, type MigrationsMethodId } from '~/config/migrations';
import type { MigrationsDataRow } from '~~/types/migrations';

/**
 * Cadre commun d'une figure : titre, graphique (slot), puis UNE ligne de pied —
 * « Organisme · période | Source | Méthode | Données | CSV | PNG | Partager ».
 *
 * Le détail (pages, définitions, sources multiples, limites, statut de
 * vérification) est dépliable : rien de répété sous chaque graphique, mais le
 * document d'origine reste à deux actions au plus (« Source » l'ouvre directement
 * quand la figure n'a qu'une source, sinon « Source » déplie la liste).
 * « Méthode » garde sur place les précautions propres au graphique, puis renvoie
 * à la question correspondante de la page Ressources (`method`).
 * Aucune valeur ne dépend du survol.
 */
interface Props {
  /** Ancre de la figure : sert au lien partagé et au mode présentation. */
  id: string;
  title: string;
  subtitle?: string;
  /** Période(s) observée(s), en clair et en bref. */
  periode: string;
  unite: string;
  /** Lignes affichées par la figure : alimentent le tableau, le CSV et les sources. */
  rows: MigrationsDataRow[];
  /** Nom des fichiers exportés, sans extension. */
  csvName: string;
  /** Filtres locaux à conserver dans le lien partagé. */
  shareQuery?: Record<string, string>;
  /** Question de la méthodologie à laquelle renvoyer (page Ressources, `#methode-<id>`). */
  method?: MigrationsMethodId;
}

const props = withDefaults(defineProps<Props>(), {
  subtitle: undefined,
  shareQuery: () => ({}),
  method: 'collecte',
});

const { snapshot } = useMigrationsData();
const sourceById = new Map(snapshot.sources.map((s) => [s.id, s]));

/** Une entrée par source, avec ses repères de page (sans doublon). */
const citations = computed(() => {
  const bySource = new Map<string, Set<string>>();
  for (const row of props.rows) {
    if (!sourceById.has(row.idSource)) continue;
    if (!bySource.has(row.idSource)) bySource.set(row.idSource, new Set());
    if (row.repere) bySource.get(row.idSource)!.add(row.repere);
  }
  return [...bySource.entries()].map(([id, reperes]) => {
    const source = sourceById.get(id)!;
    // Le repère est parfois déjà dans le nom de la publication (« Bulletin…, p. 7 ») : on ne le redit pas.
    const extra = [...reperes].filter((r) => !source.publication.includes(r));
    return {
      id,
      organisme: source.organisme,
      publication: source.publication,
      periode: source.periode,
      reperes: extra.join(', '),
      url: source.url,
    };
  });
});

/** Organismes en bref, pour la ligne de pied (« OIM · CILMI »). */
const organismes = computed(() => [
  ...new Set(
    props.rows
      .map((r) => sourceById.get(r.idSource)?.groupe)
      .filter((g): g is string => Boolean(g)),
  ),
]);

/** Statuts présents, dits en toutes lettres (pas de pastille de couleur seule). */
const statuts = computed(() => [...new Set(props.rows.map((r) => r.statut))]);

const formatValue = (row: MigrationsDataRow) =>
  row.valeur === null ? '—' : `${formatNumber(row.valeur)}${row.unite ? ` ${row.unite}` : ''}`;

// Un seul panneau ouvert à la fois : le pied reste court.
const panel = ref<'methode' | 'donnees' | null>(null);
const toggle = (name: 'methode' | 'donnees') => (panel.value = panel.value === name ? null : name);
// Le tableau des données n'est construit qu'à sa première ouverture : des centaines
// de lignes masquées alourdiraient inutilement la page (HTML et nombre d'éléments).
const tableBuilt = ref(false);
watch(panel, (name) => {
  if (name === 'donnees') tableBuilt.value = true;
});

// Marque d'ordre d'octets : sans elle, un tableur lit les accents de travers.
const BOM = String.fromCharCode(0xfeff);
// Le fichier est préparé dans le navigateur, une fois la page affichée : le HTML
// envoyé par le serveur ne transporte pas une copie encodée de chaque tableau.
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const csvHref = computed(() =>
  mounted.value
    ? `data:text/csv;charset=utf-8,${encodeURIComponent(
        BOM + toCsv(props.rows, snapshot.sources, snapshot.dateConsolidation),
      )}`
    : undefined,
);

// ─── Export PNG ───
// L'image reprend la figure telle qu'affichée, sans ses boutons, avec une ligne
// de signature : titre, période, unité, source, Observatoire.
const root = ref<HTMLElement | null>(null);
const exporting = ref(false);
const exportError = ref(false);

/**
 * Les graphiques SVG tirent leurs couleurs de classes CSS : la copie faite pour
 * l'image ne les emporte pas. On fige donc, le temps de l'export, le style
 * calculé de chaque élément SVG en attributs en ligne, puis on les retire.
 */
const SVG_PROPS = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linejoin',
  'stroke-linecap',
  'opacity',
  'display',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'letter-spacing',
  'paint-order',
];
const freezeSvgStyles = (node: HTMLElement) => {
  const touched: [Element, string | null][] = [];
  for (const el of node.querySelectorAll('svg, svg *')) {
    const computed = getComputedStyle(el);
    touched.push([el, el.getAttribute('style')]);
    const frozen = SVG_PROPS.map((prop) => `${prop}:${computed.getPropertyValue(prop)}`).join(';');
    el.setAttribute('style', `${el.getAttribute('style') ?? ''};${frozen}`);
  }
  return () => {
    for (const [el, previous] of touched) {
      if (previous === null) el.removeAttribute('style');
      else el.setAttribute('style', previous);
    }
  };
};

const exportPng = async () => {
  if (!root.value || exporting.value) return;
  exporting.value = true;
  exportError.value = false;
  const closed = panel.value;
  panel.value = null;
  await nextTick();
  let restore = () => {};
  try {
    const { toPng } = await import('html-to-image');
    restore = freezeSvgStyles(root.value);
    const background = getComputedStyle(root.value).getPropertyValue('--obs-surface').trim();
    const dataUrl = await toPng(root.value, {
      pixelRatio: 2,
      backgroundColor: background || '#ffffff',
      skipFonts: true,
      style: { padding: '28px' },
      width: root.value.offsetWidth + 56,
      height: root.value.offsetHeight + 56,
    });
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${props.csvName}.png`;
    link.click();
  } catch {
    exportError.value = true;
  } finally {
    restore();
    exporting.value = false;
    panel.value = closed;
  }
};
</script>

<template>
  <figure
    :id="id"
    ref="root"
    data-obs-figure
    class="obs-figure min-w-0 scroll-mt-20"
    :class="{ 'is-exporting': exporting }"
  >
    <figcaption class="mb-5">
      <p class="obs-figure-title obs-t1 text-[17px] font-semibold leading-snug">{{ title }}</p>
      <p v-if="subtitle" class="obs-t2 mt-1 text-sm leading-relaxed">{{ subtitle }}</p>
    </figcaption>

    <slot />

    <!-- Ligne de pied -->
    <div class="obs-rule obs-figure-foot mt-5 border-t pt-2.5 text-[13px]">
      <p class="obs-t3 flex flex-wrap items-center gap-x-1 gap-y-1">
        <span class="obs-t2 mr-1.5">
          <template v-if="organismes.length">
            <span class="font-medium">{{ organismes.join(' · ') }}</span>
            <span aria-hidden="true"> · </span>
          </template>
          {{ periode }}
        </span>
        <span class="obs-figure-actions flex flex-wrap items-center">
          <a
            v-if="citations.length === 1"
            :href="citations[0]!.url"
            target="_blank"
            rel="noopener"
            class="obs-figure-action"
          >
            Source<span class="sr-only"> : {{ citations[0]!.publication }} (nouvel onglet)</span>
          </a>
          <button
            v-else
            type="button"
            class="obs-figure-action"
            :aria-expanded="panel === 'methode'"
            :aria-controls="`${id}-methode`"
            @click="panel = 'methode'"
          >
            Sources
          </button>
          <button
            type="button"
            class="obs-figure-action"
            :aria-expanded="panel === 'methode'"
            :aria-controls="`${id}-methode`"
            @click="toggle('methode')"
          >
            Méthode
          </button>
          <button
            type="button"
            class="obs-figure-action"
            :aria-expanded="panel === 'donnees'"
            :aria-controls="`${id}-donnees`"
            @click="toggle('donnees')"
          >
            Données
          </button>
          <a :href="csvHref" :download="`${csvName}.csv`" class="obs-figure-action">
            CSV<span class="sr-only"> : télécharger les données de « {{ title }} »</span>
          </a>
          <button type="button" class="obs-figure-action" :disabled="exporting" @click="exportPng">
            PNG<span class="sr-only"> : exporter « {{ title }} » en image</span>
          </button>
          <MigrationsShareButton :hash="id" :query="shareQuery" class="obs-figure-action" />
        </span>
      </p>
      <p v-if="exportError" class="obs-t2 mt-1" role="status">
        L’export en image n’a pas abouti sur ce navigateur. Les données restent disponibles en CSV.
      </p>

      <!-- Signature : visible seulement dans l'image exportée -->
      <p class="obs-figure-signature obs-t3">
        Unité : {{ unite }} · Source : {{ citations.map((c) => c.organisme).join(' ; ') }} ·
        Observatoire des migrations, Vie Publique Sénégal — vie-publique.sn/migrations
      </p>

      <!-- Détail dépliable : méthode -->
      <div v-show="panel === 'methode'" :id="`${id}-methode`" class="obs-figure-panel">
        <dl class="space-y-1.5">
          <div class="flex gap-1.5">
            <dt class="obs-t3 shrink-0">Unité :</dt>
            <dd class="obs-t2">{{ unite }}</dd>
          </div>
          <div v-for="c in citations" :key="c.id" class="flex gap-1.5">
            <dt class="obs-t3 shrink-0">Source :</dt>
            <dd class="obs-t2">
              {{ c.organisme }}, {{ c.publication
              }}<template v-if="citations.length > 1 && c.periode"> · {{ c.periode }}</template
              ><template v-if="c.reperes"> — {{ c.reperes }}</template> ·
              <a :href="c.url" target="_blank" rel="noopener" class="obs-link whitespace-nowrap">
                Ouvrir<span class="sr-only"> {{ c.publication }} (nouvel onglet)</span>
              </a>
            </dd>
          </div>
          <div class="flex gap-1.5">
            <dt class="obs-t3 shrink-0">Vérification :</dt>
            <dd class="obs-t2">{{ statuts.join(' · ') }}</dd>
          </div>
        </dl>
        <div v-if="$slots.method" class="obs-t2 mt-3 max-w-2xl space-y-2 leading-relaxed">
          <slot name="method" />
        </div>
        <p class="mt-3">
          <NuxtLink
            :to="{ path: MIGRATIONS_PATHS.resources, hash: `#methode-${method}` }"
            prefetch-on="interaction"
            class="obs-link"
          >
            Méthode détaillée<span class="sr-only"> : « {{ title }} »</span>
          </NuxtLink>
          <span class="obs-t3" aria-hidden="true"> · </span>
          <NuxtLink
            :to="{ path: MIGRATIONS_PATHS.resources, hash: '#sources' }"
            prefetch-on="interaction"
            class="obs-link"
          >
            Catalogue des sources
          </NuxtLink>
        </p>
      </div>

      <!-- Détail dépliable : tableau des données -->
      <div v-show="panel === 'donnees'" :id="`${id}-donnees`" class="obs-figure-panel">
        <table v-if="tableBuilt" class="obs-t2 w-full text-left text-[13px]">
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
              <th scope="col" class="py-2 font-medium">Source</th>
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
                {{ sourceById.get(row.idSource)?.groupe }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </figure>
</template>

<style scoped>
.obs-figure-action {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.55rem;
  border-left: 1px solid var(--obs-rule);
  color: var(--obs-accent);
  font-weight: 500;
  line-height: 1.2;
}

/* Écran tactile : chaque action offre une cible de 44 px de haut. */
@media (pointer: coarse) {
  .obs-figure-action {
    min-height: 2.75rem;
    padding-inline: 0.7rem;
  }
}

.obs-figure-action:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.obs-figure-action[aria-expanded='true'] {
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}

.obs-figure-panel {
  margin-top: 0.75rem;
  padding: 0.875rem 1rem;
  border-radius: 4px;
  background: var(--obs-surface-2);
  font-size: 13px;
  line-height: 1.55;
}

.obs-figure-signature {
  display: none;
  margin-top: 0.25rem;
  font-size: 12px;
}

/* Image exportée : sans boutons, avec la signature. */
.obs-figure.is-exporting .obs-figure-actions {
  display: none;
}

.obs-figure.is-exporting .obs-figure-signature {
  display: block;
}
</style>
