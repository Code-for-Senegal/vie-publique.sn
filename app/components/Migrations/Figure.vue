<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { toCsv } from '#shared/migrations';
import { MIGRATIONS_NAME, MIGRATIONS_PATHS, type MigrationsMethodId } from '~/config/migrations';
import type { MigrationsDataRow } from '~~/types/migrations';

/**
 * Cadre commun d'une figure : titre, graphique (slot), puis UNE ligne de pied.
 *
 *   Source : Frontex · janv. 2024 – oct. 2026          Méthode  Données  CSV  PNG  Partager
 *
 * Sur téléphone, le pied tient sur une ligne : la source à gauche, « Partager » et
 * un bouton « ⋯ » à droite. Ce bouton ouvre le menu des autres actions (source
 * d'origine, méthodologie, tableau des données, CSV, PNG) — les mêmes qu'à l'écran
 * large, où elles restent visibles. Aucune fonction n'est retirée.
 *
 * Le détail (pages, définitions, sources multiples, statut de vérification) est
 * dépliable. « Méthode » garde sur place les précisions propres au graphique, puis
 * renvoie à la question correspondante de la page Ressources (`method`).
 * Aucune valeur ne dépend du survol.
 */
interface Props {
  /** Ancre de la figure : sert au lien partagé et au mode présentation. */
  id: string;
  title: string;
  subtitle?: string;
  /** Période(s) observée(s), en clair et en bref. */
  /** Pictogramme de l'indicateur, devant le titre (personnes ou embarcations). */
  icon?: 'people' | 'boat';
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
  /**
   * Téléphone : le titre n'est pas affiché (des filtres voisins disent déjà la même
   * chose). Il continue de nommer la figure et reste dans l'image exportée.
   */
  compactTitle?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  subtitle: undefined,
  icon: undefined,
  shareQuery: () => ({}),
  method: 'collecte',
  compactTitle: false,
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

// Menu « ⋯ » du téléphone : se ferme au choix d'une action, à Échap, au clic ailleurs.
const menuOpen = ref(false);

// Un seul panneau ouvert à la fois : le pied reste court.
const panel = ref<'methode' | 'donnees' | null>(null);
const toggle = (name: 'methode' | 'donnees') => {
  panel.value = panel.value === name ? null : name;
  menuOpen.value = false;
};

const tools = ref<HTMLElement | null>(null);
const moreButton = ref<HTMLButtonElement | null>(null);
const closeMenu = (restoreFocus = false) => {
  menuOpen.value = false;
  if (restoreFocus) moreButton.value?.focus();
};
const onDocumentClick = (event: MouseEvent) => {
  if (menuOpen.value && !tools.value?.contains(event.target as Node)) menuOpen.value = false;
};
onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));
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

const analytics = useMigrationsAnalytics();

const onCsv = () => {
  analytics.track('migrations_download_csv', { figure: props.id });
  closeMenu();
};

const exportPng = async () => {
  analytics.track('migrations_download_png', { figure: props.id });
  menuOpen.value = false;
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
    :aria-labelledby="`${id}-titre`"
    :aria-describedby="subtitle ? `${id}-soustitre` : undefined"
    class="obs-figure min-w-0 scroll-mt-20"
    :class="{ 'is-exporting': exporting }"
  >
    <figcaption class="obs-figure-caption mb-5" :class="{ 'is-compact': compactTitle }">
      <!-- Titre de la figure : il la NOMME (aria-labelledby), sans entrer dans le plan des titres -->
      <p
        :id="`${id}-titre`"
        class="obs-figure-title obs-t1 flex items-center gap-2 text-[17px] font-semibold leading-snug"
      >
        <MigrationsIcon v-if="icon" :name="icon" class="obs-t3" />
        {{ title }}
      </p>
      <p v-if="subtitle" :id="`${id}-soustitre`" class="obs-t2 mt-1 text-sm leading-relaxed">
        {{ subtitle }}
      </p>
    </figcaption>

    <slot />

    <!-- Ligne de pied : source et période à gauche, actions à droite -->
    <div class="obs-rule obs-figure-foot mt-5 border-t pt-2 text-[13px]">
      <div class="flex flex-wrap items-center justify-between gap-x-4">
        <p class="obs-t2 min-w-0 py-1 leading-snug">
          <template v-if="organismes.length">
            <span class="obs-t3">{{ organismes.length > 1 ? 'Sources' : 'Source' }} : </span>
            <a
              v-if="citations.length === 1"
              :href="citations[0]!.url"
              target="_blank"
              rel="noopener"
              class="obs-figure-source font-medium"
            >
              {{ organismes.join(' · ')
              }}<span class="sr-only"> — {{ citations[0]!.publication }} (nouvel onglet)</span>
            </a>
            <span v-else class="font-medium">{{ organismes.join(' · ') }}</span>
            <span class="obs-t3" aria-hidden="true"> · </span>
          </template>
          <span class="obs-t3">{{ periode }}</span>
        </p>

        <div ref="tools" class="obs-figure-actions" @keydown.esc="closeMenu(true)">
          <ul
            :id="`${id}-actions`"
            class="obs-figure-menu"
            :class="{ 'is-open': menuOpen }"
            aria-label="Actions de la figure"
          >
            <li v-for="c in citations" :key="c.id" class="sm:hidden">
              <a
                :href="c.url"
                target="_blank"
                rel="noopener"
                class="obs-figure-action"
                @click="closeMenu()"
              >
                Consulter la source originale<template v-if="citations.length > 1">
                  · {{ c.periode ?? c.publication }}</template
                >
              </a>
            </li>
            <li>
              <button
                type="button"
                class="obs-figure-action"
                :aria-expanded="panel === 'methode'"
                :aria-controls="`${id}-methode`"
                @click="toggle('methode')"
              >
                <span class="sm:hidden">Comprendre la méthodologie</span>
                <span class="hidden sm:inline">Méthode</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                class="obs-figure-action"
                :aria-expanded="panel === 'donnees'"
                :aria-controls="`${id}-donnees`"
                @click="toggle('donnees')"
              >
                <span class="sm:hidden">Voir le tableau des données</span>
                <span class="hidden sm:inline">Données</span>
              </button>
            </li>
            <li>
              <a
                :href="csvHref"
                :download="`${csvName}.csv`"
                class="obs-figure-action"
                @click="onCsv()"
              >
                <span class="sm:hidden">Télécharger en CSV</span>
                <span class="hidden sm:inline" aria-hidden="true">CSV</span>
                <span class="sr-only"> : données de « {{ title }} »</span>
              </a>
            </li>
            <li>
              <button
                type="button"
                class="obs-figure-action"
                :disabled="exporting"
                @click="exportPng"
              >
                <span class="sm:hidden">Télécharger en PNG</span>
                <span class="hidden sm:inline" aria-hidden="true">PNG</span>
                <span class="sr-only"> : « {{ title }} » en image</span>
              </button>
            </li>
          </ul>
          <MigrationsShareButton :hash="id" :query="shareQuery" class="obs-figure-share" />
          <button
            ref="moreButton"
            type="button"
            class="obs-figure-more"
            :aria-expanded="menuOpen"
            :aria-controls="`${id}-actions`"
            aria-label="Autres actions : source, méthodologie, données, exports"
            @click="menuOpen = !menuOpen"
          >
            <UIcon name="i-heroicons-ellipsis-horizontal-20-solid" class="h-5 w-5" />
          </button>
        </div>
      </div>
      <p v-if="exportError" class="obs-t2 mt-1" role="status">
        L’export en image n’a pas abouti sur ce navigateur. Les données restent disponibles en CSV.
      </p>

      <!-- Signature : visible seulement dans l'image exportée -->
      <p class="obs-figure-signature obs-t3">
        Unité : {{ unite }} · Source : {{ citations.map((c) => c.organisme).join(' ; ') }} ·
        {{ MIGRATIONS_NAME }}, Vie Publique Sénégal — vie-publique.sn/migrations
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
/* Titre masqué à l'écran sur téléphone (toujours lu, toujours exporté). */
@media (max-width: 639px) {
  .obs-figure:not(.is-exporting) .obs-figure-caption.is-compact {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    margin: -1px;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}

.obs-figure-source {
  color: var(--obs-ink);
  text-decoration: underline;
  text-decoration-color: var(--obs-rule);
  text-underline-offset: 3px;
}

.obs-figure-source:hover {
  text-decoration-color: currentColor;
}

.obs-figure-actions {
  position: relative;
  display: flex;
  margin-left: auto;
  flex-shrink: 0;
  align-items: center;
  gap: 0.25rem;
}

.obs-figure-action,
.obs-figure-share {
  display: inline-flex;
  align-items: center;
  padding: 0.3rem 0.5rem;
  border-radius: 4px;
  color: var(--obs-accent);
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
}

.obs-figure-action:hover,
.obs-figure-share:hover,
.obs-figure-more:hover {
  background: var(--obs-surface-2);
}

.obs-figure-action[aria-expanded='true'] {
  background: var(--obs-surface-2);
  color: var(--obs-ink);
}

.obs-figure-more {
  display: inline-flex;
  width: 2.75rem;
  height: 2.75rem;
  align-items: center;
  justify-content: center;
  margin-right: -0.5rem;
  border-radius: 999px;
  color: var(--obs-accent);
}

/* Téléphone : les actions secondaires sont un menu, ouvert par « ⋯ ». */
.obs-figure-menu {
  position: absolute;
  z-index: 20;
  right: 0;
  bottom: calc(100% + 0.25rem);
  display: none;
  min-width: 16rem;
  padding: 0.35rem;
  border: 1px solid var(--obs-rule);
  border-radius: 8px;
  background: var(--obs-surface);
  box-shadow: 0 10px 28px rgb(7 29 43 / 0.18);
}

.obs-figure-menu.is-open {
  display: block;
}

.obs-figure-menu .obs-figure-action {
  display: flex;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 0.75rem;
  font-size: 0.9375rem;
}

.obs-figure-share {
  min-height: 2.75rem;
}

/* Écran large : les mêmes actions, en ligne. */
@media (min-width: 640px) {
  .obs-figure-menu,
  .obs-figure-menu.is-open {
    position: static;
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 0.125rem;
    padding: 0;
    border: 0;
    background: none;
    box-shadow: none;
  }

  .obs-figure-menu .obs-figure-action {
    display: inline-flex;
    width: auto;
    min-height: 0;
    padding: 0.3rem 0.5rem;
    font-size: inherit;
  }

  .obs-figure-share {
    min-height: 0;
  }

  .obs-figure-more {
    display: none;
  }
}

@media (min-width: 640px) and (pointer: coarse) {
  .obs-figure-menu .obs-figure-action,
  .obs-figure-share {
    min-height: 2.75rem;
  }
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
