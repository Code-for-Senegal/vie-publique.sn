<script setup lang="ts">
import { formatNumber } from '#shared/format';
import { AUDIT_LABELS, MONTH_NAMES, expandMonths } from '#shared/migrations';
import { yearEndCaveat } from '#shared/migrations-periods';
import { buildMigrationsBreadcrumb, buildResourcesGraph } from '#shared/migrations-seo';
import libraryJson from '~/assets/data/migrations/bibliotheque.json';
import photosJson from '~/assets/data/migrations/photos.json';
import {
  MIGRATIONS_METHODS,
  MIGRATIONS_NAME,
  MIGRATIONS_TITLE_TEMPLATE,
  MIGRATIONS_PATHS,
  MIGRATIONS_RESOURCE_SECTIONS,
} from '~/config/migrations';
import type {
  MigrationsAuditStatus,
  MigrationsLibrary,
  MigrationsLibraryDocument,
  MigrationsRelatedContent,
  MigrationsRelatedItem,
} from '~~/types/migrations';

/**
 * « Sources et méthodologie » — bibliothèque documentaire de l'Observatoire.
 *
 * Quatre sections ancrées : bibliothèque (`#documents`), catalogue des organismes
 * (`#sources`), méthodologie (`#methodologie`, une ancre stable par question :
 * `#methode-<id>`), glossaire (`#glossaire`, `#glossaire-<terme>`).
 *
 * Données : `bibliotheque.json` (produit par `npm run migrations:import`), chargé
 * par cette page seulement — le tableau de bord ne l'embarque pas. Les phrases
 * chiffrées de la méthodologie sont calculées depuis l'instantané : rien n'est
 * écrit en dur. Aucun processus n'est décrit s'il n'existe pas.
 */
definePageMeta({ layout: 'migrations', colorMode: 'light' });

const route = useRoute();
const library = libraryJson as MigrationsLibrary;
const { snapshot, model } = useMigrationsData();
const { arrivals, toll, departures, operations, embarkation } = model;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
const signedPct = (pct: number) => `${pct < 0 ? '−' : '+'}${Math.abs(Math.round(pct))} %`;
// Filtres : lus dans l'URL de façon SYNCHRONE (lien partagé rendu côté serveur),
// puis gardés en mémoire. Un clic ne touche ni l'URL ni l'historique.
const queryValue = (key: string) => {
  const raw = route.query[key];
  return typeof raw === 'string' ? raw : '';
};
const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : null;
const consolidation = formatDate(`${library.dateConsolidation}T00:00:00Z`);

// ─── 01 · Bibliothèque documentaire ──────────────────────────────────────────

const documents = library.documents;
/** Logos officiels du catalogue : seulement ceux qui sont librement réutilisables. */
const logos = ((photosJson as { logos?: unknown }).logos ?? {}) as Record<
  string,
  { src: string; alt: string } | null
>;
const ORG_SHORT: Record<string, string> = { 'interieur-espagne': 'Espagne' };
const orgTiles = library.organismes.map((org) => ({
  id: org.id,
  groupe: org.groupe,
  label: ORG_SHORT[org.id] ?? org.sigle ?? org.nom,
}));
const docGroups = orgTiles.map((tile) => tile.groupe);
// Le filtre propose les années récentes ; une série longue reste trouvable par chacune.
const docYears = [...new Set(documents.flatMap((d) => d.annees))]
  .sort((a, b) => b - a)
  .slice(0, 4)
  .map(String);

const docGroup = ref(docGroups.includes(queryValue('organisme')) ? queryValue('organisme') : '');
const docYear = ref(docYears.includes(queryValue('annee')) ? queryValue('annee') : '');

// Toujours du plus récent au plus ancien.
const docsShown = computed(() =>
  documents
    .filter(
      (d) =>
        (!docGroup.value || d.groupe === docGroup.value) &&
        (!docYear.value || d.annees.includes(Number(docYear.value))),
    )
    .sort((a, b) => b.tri.localeCompare(a.tri)),
);
const docFiltering = computed(() => !!(docGroup.value || docYear.value));
const resetDocs = () => {
  docGroup.value = '';
  docYear.value = '';
};
/** Depuis le catalogue : la bibliothèque, filtrée sur un organisme. */
const showDocsOf = (groupe: string) => {
  docGroup.value = groupe;
  docYear.value = '';
};

/** Années couvertes, en bref (« 2023–2024 »), pour la couverture typographique. */
const yearSpan = (doc: MigrationsLibraryDocument) =>
  doc.annees.length > 1 ? `${doc.annees[0]}–${doc.annees.at(-1)}` : String(doc.annees[0] ?? '');
/**
 * Bouton du fichier, libellé selon ce qui se passe réellement au clic. Proposé
 * seulement pour un document que nous avons effectivement ouvert ; le fichier
 * reste chez son éditeur. Sinon, seul le lien vers la publication est donné.
 */
const fileLabel = (doc: MigrationsLibraryDocument) => {
  if (!doc.recupere || !doc.urlDocument) return null;
  if (/\.pdf($|\?)/i.test(doc.urlDocument)) return 'Consulter le PDF';
  if (/\.xlsx?($|\?)/i.test(doc.urlDocument)) return 'Télécharger le fichier Excel';
  return 'Consulter le document';
};

// Documents publics de Vie-Publique.sn (Directus, lecture seule) : omis en cas d'échec.
const { data: siteDocuments } = await useAsyncData<MigrationsRelatedItem[]>(
  'migrations-documents-lies',
  () => $fetch<MigrationsRelatedContent>('/api/migrations/ressources').then((r) => r.documents),
  { default: () => [] },
);

// ─── 03 · Méthodologie : phrases calculées depuis les données ────────────────

const latestToll = toll.filter((t) => !t.partial && t.atlantic).at(-1) ?? null;
/** « Les bilans 2024 et 2025 sont arrêtés au 15 décembre. » — tiré des périodes des données. */
const tollCaveat = yearEndCaveat(toll.filter((t) => !t.partial).map((t) => t.period));
const lastDeparture = departures.at(-1) ?? null;
/** Années ENTIÈRES de la série Frontex : les seules dont on cite le total. */
const frontexFull = model.frontex.years.filter((y) => y.complete).slice(-2);
/** Mois de la série Frontex tenus pour « à confirmer » (décision datée, dans l'instantané). */
const frontexPending = snapshot.frontex.statuts
  .filter((f) => f.statut === 'a_confirmer')
  .map((f) => {
    const [y, m] = f.mois.split('-').map(Number);
    const label = `${MONTH_NAMES[(m ?? 1) - 1]} ${y}`;
    return { ...f, label: label.charAt(0).toUpperCase() + label.slice(1) };
  });
const auditCounts = (Object.keys(AUDIT_LABELS) as MigrationsAuditStatus[])
  .map((status) => ({
    status,
    label: AUDIT_LABELS[status],
    count: snapshot.observations.filter((o) => o.audit === status).length,
  }))
  .filter((entry) => entry.count);
const methodQuestion = (id: string) => MIGRATIONS_METHODS.find((m) => m.id === id)!.question;

/** Question ouverte : la première par défaut, puis celle visée par une ancre. */
const methodOpen = ref<Set<string>>(new Set([MIGRATIONS_METHODS[0].id]));
const toggleMethod = (id: string, open: boolean) => {
  const next = new Set(methodOpen.value);
  if (open) next.add(id);
  else next.delete(id);
  methodOpen.value = next;
};

// ─── 04 · Glossaire ──────────────────────────────────────────────────────────

const glossarySearch = ref('');
const glossaryShown = computed(() => {
  const query = fold(glossarySearch.value.trim());
  return library.glossaire.filter(
    (g) => !query || fold(`${g.terme} ${g.developpe ?? ''} ${g.definition}`).includes(query),
  );
});
/** Entrées regroupées par initiale, dans l'ordre alphabétique. */
const glossaryGroups = computed(() => {
  const groups = new Map<string, typeof library.glossaire>();
  for (const entry of glossaryShown.value) {
    const letter = fold(entry.terme).charAt(0).toUpperCase();
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter)!.push(entry);
  }
  return [...groups.entries()];
});

// ─── Section active et ancres profondes ──────────────────────────────────────

/**
 * Une ancre peut viser un élément masqué par un filtre ou replié : on le rend
 * visible, puis on y fait défiler (le navigateur a déjà cherché trop tôt).
 */
const reveal = async (id: string) => {
  if (id.startsWith('methode-')) toggleMethod(id.slice('methode-'.length), true);
  else if (id.startsWith('doc-') && !docsShown.value.some((d) => `doc-${d.id}` === id)) resetDocs();
  else if (id.startsWith('glossaire-') && glossarySearch.value) glossarySearch.value = '';
  else return;
  await nextTick();
  document.getElementById(id)?.scrollIntoView();
};

useMigrationsSectionSpy(
  MIGRATIONS_RESOURCE_SECTIONS.map((s) => s.id),
  reveal,
);

useMigrationsSectionAnalytics('ressources', {
  documents: 'migrations_view_sources',
  sources: 'migrations_view_sources',
  methodologie: 'migrations_view_methodology',
});

// ─── SEO (en dernier : rien au-dessus ne doit être déclaré après) ────────────

const seoTitle = 'Migration irrégulière au Sénégal – Sources et données';
const seoDescription = `Les rapports et jeux de données utilisés par l’${MIGRATIONS_NAME}, les organismes qui les produisent, la méthode de lecture des chiffres et un glossaire des sigles.`;
const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn').replace(
  /\/$/,
  '',
);

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogUrl: `${siteUrl}${MIGRATIONS_PATHS.resources}`,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
});
// Catalogue des sources : un jeu de données par organisme PRODUCTEUR (`creator`), jamais
// attribué à Vie Publique ; ni licence ni fichier à télécharger tant que la donnée n'en déclare pas.
const resourcesSchema = buildResourcesGraph(library, {
  siteUrl,
  name: MIGRATIONS_NAME,
  title: seoTitle,
  description: seoDescription,
});
const breadcrumbSchema = buildMigrationsBreadcrumb(siteUrl, [
  { name: MIGRATIONS_NAME, path: MIGRATIONS_PATHS.dashboard },
  { name: 'Sources et méthodologie', path: MIGRATIONS_PATHS.resources },
]);

useHead({
  titleTemplate: MIGRATIONS_TITLE_TEMPLATE,
  link: [{ rel: 'canonical', href: `${siteUrl}${MIGRATIONS_PATHS.resources}` }],
  script: [
    {
      key: 'ld-migrations-sources',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(resourcesSchema),
    },
    {
      key: 'ld-migrations-fil',
      type: 'application/ld+json',
      innerHTML: JSON.stringify(breadcrumbSchema),
    },
  ],
});
</script>

<template>
  <div>
    <MigrationsPageBand title="Sources et méthodologie" crumb="Sources et méthodologie">
      <p>
        Retrouvez les rapports, les jeux de données et les méthodes utilisés pour documenter les
        migrations sur la route atlantique.
      </p>
      <template #nav>
        <nav aria-label="Sections de la page" class="mt-7 lg:hidden">
          <ul class="flex flex-wrap gap-2">
            <li v-for="section in MIGRATIONS_RESOURCE_SECTIONS" :key="section.id">
              <a :href="`#${section.id}`" class="obs-chip is-small">
                {{ section.short ?? section.label }}
              </a>
            </li>
          </ul>
        </nav>
      </template>
    </MigrationsPageBand>

    <div class="obs-wrap lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
      <aside class="hidden pt-16 lg:block">
        <MigrationsSommaire :sections="MIGRATIONS_RESOURCE_SECTIONS">
          <p class="obs-rule mt-6 border-t pl-4 pt-5 text-[13.5px]">
            <MigrationsNavLink :path="MIGRATIONS_PATHS.dashboard" class="obs-link">
              <span aria-hidden="true">←</span> Tableau de bord
            </MigrationsNavLink>
          </p>
        </MigrationsSommaire>
      </aside>

      <div class="min-w-0 pb-16">
        <!-- ══ 01 · Bibliothèque documentaire ══ -->
        <MigrationsSection
          id="documents"
          numero="01"
          kicker="Bibliothèque"
          title="Bibliothèque documentaire"
          :share-query="{ organisme: docGroup, annee: docYear }"
        >
          <!-- Deux filtres : l'organisme (tuiles) et l'année -->
          <div class="obs-lib-filters">
            <div role="group" aria-label="Filtrer par organisme" class="obs-lib-tiles">
              <button
                type="button"
                class="obs-lib-tile"
                :aria-pressed="!docGroup"
                @click="docGroup = ''"
              >
                Tous
              </button>
              <button
                v-for="tile in orgTiles"
                :key="tile.id"
                type="button"
                class="obs-lib-tile"
                :aria-pressed="docGroup === tile.groupe"
                @click="docGroup = docGroup === tile.groupe ? '' : tile.groupe"
              >
                {{ tile.label }}
              </button>
            </div>
            <label class="obs-lib-year">
              <span class="obs-t3 text-sm">Année</span>
              <select v-model="docYear" class="obs-input">
                <option value="">Toutes</option>
                <option v-for="y in docYears" :key="y" :value="y">{{ y }}</option>
              </select>
            </label>
          </div>
          <p id="documents-compte" class="obs-t3 mt-4 text-sm" aria-live="polite">
            <template v-if="docFiltering">
              {{ plural(docsShown.length, 'document') }} sur {{ documents.length }}
              ·
              <button type="button" class="obs-link" @click="resetDocs">Tout afficher</button>
            </template>
            <template v-else>{{ plural(documents.length, 'document') }}</template>
          </p>

          <ul v-if="docsShown.length" class="obs-rule obs-lib mt-3 border-t">
            <li v-for="doc in docsShown" :id="`doc-${doc.id}`" :key="doc.id" class="obs-lib-row">
              <!-- Couverture réelle si le document a été récupéré ; sinon vignette typographique -->
              <img
                v-if="doc.couverture"
                :src="doc.couverture"
                :alt="`Couverture : ${doc.publication}, ${doc.organisme}`"
                loading="lazy"
                decoding="async"
                width="348"
                height="440"
                class="obs-lib-cover"
              />
              <span v-else class="obs-lib-cover is-type" aria-hidden="true">
                <span>{{ doc.groupe }}</span>
                <span class="obs-num">{{ yearSpan(doc) }}</span>
              </span>

              <div class="obs-lib-text">
                <h3 class="obs-t1 text-[16px] font-semibold leading-snug">
                  {{ doc.publication }}
                </h3>
                <p class="obs-t3 mt-0.5 text-[13px]">
                  {{ doc.organisme
                  }}<template v-if="doc.periode || doc.annees.length">
                    · {{ doc.periode ?? yearSpan(doc) }}</template
                  >
                </p>
                <p v-if="doc.description" class="obs-lib-desc obs-t2">{{ doc.description }}</p>
                <details class="obs-lib-more">
                  <summary>
                    Détails<span class="sr-only"> : {{ doc.publication }}</span>
                  </summary>
                  <dl class="obs-lib-facts">
                    <div v-if="doc.publieLe">
                      <dt>Publication</dt>
                      <dd>{{ doc.publieLe }}</dd>
                    </div>
                    <div v-if="doc.langue">
                      <dt>Langue</dt>
                      <dd class="first-letter:uppercase">{{ doc.langue }}</dd>
                    </div>
                    <div v-if="doc.nature">
                      <dt>Nature</dt>
                      <dd>{{ doc.nature }}</dd>
                    </div>
                    <div v-if="doc.indicateurs.length">
                      <dt>Indicateurs</dt>
                      <dd>{{ doc.indicateurs.join(' · ') }}</dd>
                    </div>
                    <div v-if="doc.limites">
                      <dt>Limites</dt>
                      <dd>{{ doc.limites }}</dd>
                    </div>
                  </dl>
                </details>
              </div>

              <p class="obs-lib-actions">
                <a
                  v-if="fileLabel(doc)"
                  :href="doc.urlDocument!"
                  target="_blank"
                  rel="noopener"
                  class="obs-lib-button"
                >
                  {{ fileLabel(doc) }}
                  <span class="sr-only">
                    : {{ doc.publication }}, {{ doc.organisme }} (nouvel onglet)
                  </span>
                </a>
                <a
                  :href="doc.url"
                  target="_blank"
                  rel="noopener"
                  :class="fileLabel(doc) ? 'obs-link text-sm' : 'obs-lib-button'"
                >
                  Consulter la publication<span class="sr-only">
                    : {{ doc.publication }}, {{ doc.organisme }} (nouvel onglet)</span
                  >
                </a>
              </p>
            </li>
          </ul>
          <p v-else class="obs-t2 mt-6 text-[15px]">
            Aucun document pour ces critères.
            <button type="button" class="obs-link" @click="resetDocs">Tout afficher</button>
          </p>
          <p class="obs-t3 mt-6 max-w-2xl text-xs leading-relaxed">
            Les documents restent hébergés par leurs éditeurs. Couvertures © leurs éditeurs.
          </p>

          <!-- Documents publics de Vie-Publique.sn : omis s'ils sont indisponibles -->
          <template v-if="siteDocuments.length">
            <h3 class="obs-block-title mt-12">Documents publics sur Vie-Publique.sn</h3>
            <ul class="obs-rule mt-4 max-w-3xl border-t">
              <li v-for="item in siteDocuments" :key="item.id" class="obs-rule border-b">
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
          </template>
        </MigrationsSection>

        <!-- ══ 02 · Catalogue des sources ══ -->
        <MigrationsSection
          id="sources"
          numero="02"
          kicker="Sources"
          title="Les organismes qui produisent les données"
          lead="Aucun ne mesure la même chose. L’Observatoire cite leurs publications ; il n’est le partenaire d’aucun d’eux."
        >
          <ul class="obs-src">
            <li
              v-for="org in library.organismes"
              :id="`source-${org.id}`"
              :key="org.id"
              class="obs-src-card"
            >
              <div class="obs-src-head">
                <img
                  v-if="logos[org.id]"
                  :src="logos[org.id]!.src"
                  :alt="logos[org.id]!.alt"
                  loading="lazy"
                  decoding="async"
                  class="obs-src-logo"
                />
                <h3 class="obs-t1 text-[17px] font-semibold leading-snug">
                  {{ org.nom }}<template v-if="org.sigle"> ({{ org.sigle }})</template>
                </h3>
              </div>
              <p class="obs-t2 mt-2 text-[15px] leading-relaxed">{{ org.description }}</p>
              <dl class="obs-src-facts">
                <div>
                  <dt>Données</dt>
                  <dd>{{ org.donnees }}</dd>
                </div>
                <div>
                  <dt>Périmètre</dt>
                  <dd>{{ org.perimetre }}</dd>
                </div>
                <div>
                  <dt>Limites</dt>
                  <dd>{{ org.limites }}</dd>
                </div>
              </dl>
              <p class="obs-touch-group mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <a href="#documents" class="obs-lib-button" @click="showDocsOf(org.groupe)">
                  {{
                    org.documents.length > 1
                      ? `Voir les ${org.documents.length} documents`
                      : 'Voir le document'
                  }}<span class="sr-only"> : {{ org.nom }}</span>
                </a>
                <a :href="org.site.url" target="_blank" rel="noopener" class="obs-link">
                  Site officiel<span class="sr-only"> : {{ org.nom }} (nouvel onglet)</span>
                </a>
              </p>
            </li>
          </ul>
          <p v-if="Object.keys(logos).length" class="obs-t3 mt-6 text-xs leading-relaxed">
            Les logos appartiennent à leurs organismes ; ils identifient la source des données.
          </p>
        </MigrationsSection>

        <!-- ══ 03 · Méthodologie ══ -->
        <MigrationsSection
          id="methodologie"
          numero="03"
          kicker="Méthodologie"
          title="Comment lire ces chiffres"
          :lead="`${MIGRATIONS_METHODS.length} questions, des réponses courtes. Données consolidées le ${consolidation}.`"
        >
          <div class="obs-rule max-w-3xl border-t">
            <!-- Comment les données sont-elles collectées ? -->
            <details
              id="methode-collecte"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('collecte')"
              @toggle="toggleMethod('collecte', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('collecte') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Les chiffres sont relevés à la main dans les publications des organismes : bilans
                  du ministère espagnol de l’Intérieur, bulletins de l’<MigrationsSigle s="OIM" />,
                  rapports de Caminando Fronteras, jeu de données de
                  <MigrationsSigle s="Frontex" />, publications du <MigrationsSigle s="CILMI" />.
                </p>
                <p>
                  Chaque valeur est consignée avec sa source, sa période, son unité et, lorsqu’il
                  existe, le numéro de la page où elle figure. L’ensemble forme un jeu de données
                  consolidé, que le site lit tel quel.
                </p>
                <p>
                  Aucun chiffre n’est collecté automatiquement, et aucun ne vient des réseaux
                  sociaux.
                </p>
                <p><a href="#documents" class="obs-link">Voir les documents utilisés</a></p>
              </div>
            </details>

            <!-- Comment sont-elles vérifiées ? -->
            <details
              id="methode-verification"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('verification')"
              @toggle="toggleMethod('verification', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('verification') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Chaque valeur porte un statut, écrit en toutes lettres sous « Méthode » dans le
                  pied de chaque graphique. Sur les
                  {{ snapshot.observations.length }} valeurs consolidées :
                </p>
                <ul class="obs-answer-list">
                  <li v-for="entry in auditCounts" :key="entry.status">
                    <strong class="obs-num">{{ entry.count }}</strong> — {{ entry.label }}
                  </li>
                </ul>
                <p>
                  À chaque mise à jour, des contrôles automatiques refusent le jeu de données si une
                  répartition en pourcentage ne totalise pas 100, si la route atlantique dépasse le
                  total toutes routes, si une valeur n’a pas de source, ou si la somme des lieux
                  d’une carte ne retrouve pas le total de son bulletin.
                </p>
                <p>
                  Les événements de la chronologie sont publiés avec leurs sources ; chaque chiffre
                  y est dit confirmé, provisoire ou inconnu.
                </p>
                <p>
                  Les portraits ne sont publiés qu’avec l’accord de la famille. Ils reprennent des
                  signalements rendus publics, avec un lien vers la publication d’origine. Quand la
                  situation actuelle de la personne n’a pas été vérifiée, la fiche ne l’affirme pas
                  : elle indique seulement le mois du signalement.
                </p>
                <p>Aucune relecture extérieure indépendante n’est en place à ce jour.</p>
              </div>
            </details>

            <!-- Arrivée, départ, interception -->
            <details
              id="methode-arrivees-departs"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('arrivees-departs')"
              @toggle="toggleMethod('arrivees-departs', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('arrivees-departs') }}</h3>
              </summary>
              <div class="obs-answer">
                <p v-if="arrivals.latest">
                  Les trois chiffres ne comptent pas les mêmes personnes.
                  <strong>Les arrivées</strong> sont enregistrées à terre par le ministère espagnol
                  de l’Intérieur : {{ formatNumber(arrivals.latest.value) }} personnes en
                  {{ arrivals.latest.year }}, toutes nationalités et tous pays de départ confondus.
                </p>
                <p
                  v-if="
                    lastDeparture && lastDeparture.persons !== null && lastDeparture.boats !== null
                  "
                >
                  <strong>Les départs</strong> sont des signalements. Les points focaux de l’OIM sur
                  le littoral sénégalais ont signalé
                  {{ formatNumber(lastDeparture.persons) }} personnes à bord de
                  {{ formatNumber(lastDeparture.boats) }} embarcations en
                  {{ expandMonths(lastDeparture.periode).toLowerCase() }}. Cette observation est
                  partielle : elle ne donne pas le total des départs.
                </p>
                <p v-if="operations.arrested && operations.boats">
                  <strong>Les interceptions</strong> sont des opérations des autorités sénégalaises
                  : le CILMI recense {{ formatNumber(operations.arrested.value) }} personnes
                  interpellées et {{ formatNumber(operations.boats.value) }} embarcations
                  arraisonnées en {{ operations.year }}. Elles ne s’ajoutent pas aux départs
                  signalés, qui excluent les départs empêchés.
                </p>
                <p>
                  C’est pourquoi l’Observatoire ne soustrait jamais les départs des arrivées, et ne
                  déduit pas le nombre de Sénégalais arrivés du nombre de départs signalés.
                </p>
                <p>
                  <MigrationsNavLink
                    :path="MIGRATIONS_PATHS.dashboard"
                    hash="arrivees"
                    class="obs-link"
                  >
                    Voir les arrivées
                  </MigrationsNavLink>
                  ·
                  <MigrationsNavLink
                    :path="MIGRATIONS_PATHS.dashboard"
                    hash="profils"
                    class="obs-link"
                  >
                    Voir les départs observés
                  </MigrationsNavLink>
                </p>
              </div>
            </details>

            <!-- Nationalité et pays de départ -->
            <details
              id="methode-nationalite"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('nationalite')"
              @toggle="toggleMethod('nationalite', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('nationalite') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  La nationalité dit de quel pays une personne est ressortissante ; le pays de
                  départ, d’où l’embarcation a pris la mer. Les deux ne se recouvrent pas.
                </p>
                <p v-if="lastDeparture?.nationalities.length">
                  Une embarcation partie du Sénégal ne transporte pas que des Sénégalais. En
                  {{ expandMonths(lastDeparture.periode).toLowerCase() }}, la répartition observée
                  au départ était :
                  {{
                    lastDeparture.nationalities
                      .map((n) => `${n.label.toLowerCase()} ${n.value} %`)
                      .join(', ')
                  }}.
                </p>
                <p v-if="embarkation">
                  À l’inverse, le Sénégal n’est qu’un des pays d’embarquement cités par l’OIM sur
                  cette route : {{ embarkation.countries.join(', ') }}. Un Sénégalais arrivé aux
                  Canaries a pu embarquer dans un autre pays.
                </p>
                <p>
                  Une nationalité absente d’une répartition n’a pas été publiée pour cette période :
                  elle ne vaut pas zéro. Aucun effectif n’est recalculé à partir d’un pourcentage
                  arrondi.
                </p>
              </div>
            </details>

            <!-- Décès et disparitions -->
            <details
              id="methode-bilan-humain"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('bilan-humain')"
              @toggle="toggleMethod('bilan-humain', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('bilan-humain') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Aucune statistique officielle ne compte les personnes qui ne sont jamais arrivées.
                  Le bilan présenté vient de Caminando Fronteras, un collectif qui recense les
                  personnes mortes ou disparues sur les routes vers l’Espagne, notamment à partir
                  des alertes reçues et des familles.
                </p>
                <p v-if="latestToll?.atlantic && latestToll.total">
                  Pour la période allant {{ latestToll.label }}, le collectif documente
                  {{ formatNumber(latestToll.atlantic.value) }} victimes sur la route atlantique
                  vers les Canaries, sur {{ formatNumber(latestToll.total.value) }} pour l’ensemble
                  des routes vers l’Espagne.
                </p>
                <p>
                  Ses publications réunissent décès et disparitions, et ne couvrent pas toutes la
                  même durée : les bilans ne se comparent pas terme à terme. « Autres routes vers
                  l’Espagne » est obtenu par différence : total publié moins route atlantique.
                </p>
                <p>
                  Certains bilans annuels sont arrêtés avant le 31 décembre.
                  <template v-if="tollCaveat">{{ tollCaveat }}</template>
                  Le tableau de bord les désigne par leur année de référence, sans les présenter
                  comme des années civiles complètes ; les périodes exactes sont précisées dans les
                  sources et dans les tableaux de données.
                </p>
                <p>
                  Aucun taux de mortalité n’est calculé : rapporter ces victimes aux arrivées
                  mélangerait des sources et des périmètres différents. Les victimes documentées ne
                  sont pas un sous-ensemble des personnes arrivées.
                </p>
                <p>
                  <MigrationsNavLink
                    :path="MIGRATIONS_PATHS.dashboard"
                    hash="bilan-humain"
                    class="obs-link"
                  >
                    Voir le bilan humain
                  </MigrationsNavLink>
                </p>
              </div>
            </details>

            <!-- Détection Frontex -->
            <details
              id="methode-detection"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('detection')"
              @toggle="toggleMethod('detection', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('detection') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Frontex compte des franchissements irréguliers de frontière détectés, pas des
                  personnes. Une même personne peut être comptée plusieurs fois.
                </p>
                <p v-if="frontexFull.length">
                  La série reprise ici porte sur les ressortissants sénégalais détectés sur la route
                  maritime ouest-africaine :
                  {{
                    frontexFull
                      .map((y) => `${formatNumber(y.total)} détections en ${y.year}`)
                      .join(', ')
                  }}.
                </p>
                <p>
                  Elle ne mesure ni les départs du Sénégal, ni les arrivées toutes nationalités. Les
                  mois de l’année en cours sont provisoires : Frontex peut les réviser.
                </p>
                <p>
                  <MigrationsNavLink
                    :path="MIGRATIONS_PATHS.dashboard"
                    hash="fig-frontex-senegal"
                    class="obs-link"
                  >
                    Voir la série mensuelle
                  </MigrationsNavLink>
                </p>
              </div>
            </details>

            <!-- Écarts entre organismes -->
            <details
              id="methode-ecarts"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('ecarts')"
              @toggle="toggleMethod('ecarts', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('ecarts') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Parce qu’ils ne mesurent pas la même chose. Pour les Sénégalais arrivés aux
                  Canaries, le CILMI annonce des <strong>personnes</strong> (chiffres du
                  <MigrationsSigle s="CCADM" />, rapportés par l’<MigrationsSigle s="APS" />) ;
                  Frontex enregistre des <strong>détections</strong>, et une même personne peut être
                  détectée plus d’une fois.
                </p>
                <p>
                  Les dates d’arrêté diffèrent aussi, tout comme les périmètres : la série de
                  Frontex porte sur la nationalité sénégalaise, la route ouest-africaine et la voie
                  maritime ; elle ne mesure ni les départs du Sénégal, ni les arrivées toutes
                  nationalités.
                </p>
                <p>
                  Les deux mesures sont présentées côte à côte, jamais additionnées ni moyennées. Le
                  <MigrationsSigle s="HCR" /> reprend les données de Frontex pour les nationalités :
                  ce n’est pas une confirmation indépendante.
                </p>
                <p>
                  <MigrationsNavLink
                    :path="MIGRATIONS_PATHS.dashboard"
                    hash="fig-ecarts-senegalais"
                    class="obs-link"
                  >
                    Voir les deux mesures
                  </MigrationsNavLink>
                </p>
              </div>
            </details>

            <!-- Évolutions -->
            <details
              id="methode-evolutions"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('evolutions')"
              @toggle="toggleMethod('evolutions', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('evolutions') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Une évolution compare deux périodes de même durée, mesurées par le même organisme
                  : (valeur récente − valeur de référence) ÷ valeur de référence, arrondie à
                  l’unité.
                </p>
                <p v-if="arrivals.latest && arrivals.previous && arrivals.changePct !== null">
                  Exemple, pour les arrivées aux Canaries entre {{ arrivals.previous.year }} et
                  {{ arrivals.latest.year }} :
                  <span class="obs-num">
                    ({{ formatNumber(arrivals.latest.value) }} −
                    {{ formatNumber(arrivals.previous.value) }}) ÷
                    {{ formatNumber(arrivals.previous.value) }}
                  </span>
                  = {{ signedPct(arrivals.changePct) }}.
                </p>
                <p>
                  Une année complète n’est comparée qu’à une année complète. Le cumul de l’année en
                  cours n’est comparé qu’au même cumul de l’année précédente, à date égale. Sans
                  année de référence dans les données, aucune évolution n’est affichée.
                </p>
              </div>
            </details>

            <!-- Données manquantes -->
            <details
              id="methode-donnees-manquantes"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('donnees-manquantes')"
              @toggle="
                toggleMethod('donnees-manquantes', ($event.target as HTMLDetailsElement).open)
              "
            >
              <summary>
                <h3>{{ methodQuestion('donnees-manquantes') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Une donnée absente reste absente : elle n’est ni estimée, ni interpolée, ni
                  reprise d’une autre période. Elle est signalée par un tiret ou par la mention «
                  non publié ».
                </p>
                <p>
                  Un zéro publié est une valeur ; un mois non publié n’en est pas une. Dans la série
                  mensuelle de Frontex, aucun point n’est tracé au-delà du dernier mois publié.
                </p>
                <!-- Décisions éditoriales sur un mois : lues dans l'instantané, jamais écrites ici -->
                <p v-for="flag in frontexPending" :key="flag.mois">
                  {{ flag.label }} est traité comme une donnée à confirmer. {{ flag.motif }} La
                  valeur du fichier est conservée telle quelle, mais elle n’est ni tracée, ni
                  additionnée, ni exportée. Aucun chiffre n’est déduit du communiqué, qui ne
                  distingue pas les nationalités. Réexamen : {{ flag.reexamen.toLowerCase() }}.
                </p>
                <p>
                  Le gris est réservé aux données inconnues, par exemple une nationalité « non
                  renseignée ». Un lieu de départ qui n’a pas pu être situé reste dans le classement
                  et dans les totaux, sans repère sur la carte.
                </p>
              </div>
            </details>

            <!-- Géolocalisation -->
            <details
              id="methode-lieux"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('lieux')"
              @toggle="toggleMethod('lieux', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('lieux') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Les lieux de départ viennent des cartes des bulletins de l’OIM. Chaque nom de lieu
                  est recherché dans des référentiels géographiques ouverts (OpenStreetMap,
                  Wikidata, GeoNames), puis reçoit un niveau de confiance :
                </p>
                <ul class="obs-answer-list">
                  <li>
                    <strong>élevée</strong> — localité identifiée sans ambiguïté par au moins deux
                    référentiels : repère plein ;
                  </li>
                  <li>
                    <strong>moyenne</strong> — graphie différente de celle du bulletin, ou une seule
                    source : repère en pointillé, « localisation probable » ;
                  </li>
                  <li>
                    <strong>faible</strong> — localité non identifiée : aucun repère, le lieu reste
                    dans le classement et dans le total.
                  </li>
                </ul>
                <p>
                  Le repère marque le centre de la localité, à usage statistique : jamais une plage
                  ni un point d’embarquement. Les courbes de la carte de la route atlantique sont
                  schématiques : elles ne figurent ni itinéraire, ni volume.
                </p>
                <p>
                  <MigrationsNavLink
                    :path="MIGRATIONS_PATHS.dashboard"
                    hash="carte"
                    class="obs-link"
                  >
                    Voir la carte
                  </MigrationsNavLink>
                </p>
              </div>
            </details>

            <!-- Actualisation -->
            <details
              id="methode-actualisation"
              class="obs-rule obs-question border-b"
              :open="methodOpen.has('actualisation')"
              @toggle="toggleMethod('actualisation', ($event.target as HTMLDetailsElement).open)"
            >
              <summary>
                <h3>{{ methodQuestion('actualisation') }}</h3>
              </summary>
              <div class="obs-answer">
                <p>
                  Il n’existe pas, à ce jour, de calendrier fixe d’actualisation. Les données sont
                  consolidées à la main lorsqu’une nouvelle publication est relevée ; la date de la
                  dernière consolidation est affichée sur le tableau de bord.
                </p>
                <p>
                  Dernière consolidation : <strong>{{ consolidation }}</strong
                  >.
                </p>
                <p>
                  Les organismes ne publient pas au même rythme : leur fréquence, lorsqu’elle est
                  connue, figure dans le
                  <a href="#sources" class="obs-link">catalogue des sources</a>. Les chiffres de
                  l’année en cours sont provisoires et peuvent être révisés par leurs éditeurs.
                </p>
              </div>
            </details>
          </div>
        </MigrationsSection>

        <!-- ══ 04 · Glossaire et sigles ══ -->
        <MigrationsSection
          id="glossaire"
          numero="04"
          kicker="Glossaire"
          title="Glossaire et sigles"
          lead="Les sigles et les notions utilisés dans les graphiques et les textes de l’Observatoire."
        >
          <label class="block max-sm:w-full">
            <span class="obs-t3 block text-sm">Rechercher un sigle ou une notion</span>
            <input
              v-model="glossarySearch"
              type="search"
              autocomplete="off"
              enterkeyhint="search"
              class="obs-input mt-1 w-72 max-w-full max-sm:w-full"
            />
          </label>
          <p class="obs-t3 mt-4 text-sm" aria-live="polite">
            {{ plural(glossaryShown.length, 'entrée') }}
            <template v-if="glossarySearch.trim()">
              sur {{ library.glossaire.length }} ·
              <button type="button" class="obs-link" @click="glossarySearch = ''">
                Tout afficher
              </button>
            </template>
          </p>

          <div v-if="glossaryGroups.length" class="mt-6 max-w-3xl">
            <section
              v-for="[letter, entries] in glossaryGroups"
              :key="letter"
              :aria-label="`Lettre ${letter}`"
              class="obs-glossary-group"
            >
              <p class="obs-glossary-letter obs-serif" aria-hidden="true">{{ letter }}</p>
              <dl class="min-w-0">
                <div
                  v-for="entry in entries"
                  :id="`glossaire-${entry.id}`"
                  :key="entry.id"
                  class="obs-rule obs-glossary-entry border-b"
                >
                  <dt>
                    <span class="obs-t1 text-base font-semibold">{{ entry.terme }}</span>
                    <span v-if="entry.developpe" class="obs-t2 block text-sm">
                      {{ entry.developpe }}
                    </span>
                  </dt>
                  <dd class="obs-t2 mt-1 text-[15px] leading-relaxed">{{ entry.definition }}</dd>
                </div>
              </dl>
            </section>
          </div>
          <p v-else class="obs-t2 mt-6 text-[15px]">
            Aucune entrée ne correspond à cette recherche.
          </p>
        </MigrationsSection>
      </div>
    </div>
  </div>
</template>

<!-- Styles de la page, sous la classe de thème posée par le layout. -->
<style>
/* ── Bibliothèque : deux filtres, une ligne par document ── */
.theme-migrations .obs-lib-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem 2rem;
}

.theme-migrations .obs-lib-tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.theme-migrations .obs-lib-tile {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  padding: 0.45rem 0.95rem;
  border: 1px solid var(--obs-rule);
  border-radius: 8px;
  background: var(--obs-surface);
  color: var(--obs-ink-2);
  font-size: 0.9375rem;
  font-weight: 500;
  gap: 0.55rem;
}

.theme-migrations .obs-lib-tile:hover {
  border-color: var(--obs-ink-3);
  color: var(--obs-ink);
}

.theme-migrations .obs-lib-tile[aria-pressed='true'] {
  border-color: var(--obs-accent);
  box-shadow: inset 0 0 0 1px var(--obs-accent);
  color: var(--obs-ink);
  font-weight: 600;
}

.theme-migrations .obs-lib-logo {
  width: auto;
  height: 1.5rem;
  max-width: 4.5rem;
  object-fit: contain;
}

.theme-migrations .obs-lib-year {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.theme-migrations .obs-lib-row {
  display: grid;
  grid-template-columns: 3.25rem minmax(0, 1fr);
  padding-block: 1rem;
  border-bottom: 1px solid var(--obs-rule);
  gap: 0.75rem 1rem;
}

.theme-migrations .obs-lib-cover {
  width: 3.25rem;
  height: auto;
  aspect-ratio: 348 / 440;
  border: 1px solid var(--obs-rule);
  border-radius: 2px;
  object-fit: cover;
}

.theme-migrations .obs-lib-cover.is-type {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 0.3rem;
  background: var(--obs-surface-2);
  color: var(--obs-ink-2);
  font-size: 0.5rem;
  font-weight: 600;
  line-height: 1.15;
  overflow-wrap: anywhere;
}

.theme-migrations .obs-lib-text {
  min-width: 0;
}

.theme-migrations .obs-lib-desc {
  display: -webkit-box;
  overflow: hidden;
  margin-top: 0.35rem;
  -webkit-box-orient: vertical;
  font-size: 0.875rem;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  line-height: 1.5;
}

.theme-migrations .obs-lib-more summary {
  display: inline-flex;
  min-height: 2rem;
  align-items: center;
  color: var(--obs-accent);
  cursor: pointer;
  font-size: 0.8125rem;
  font-weight: 500;
}

.theme-migrations .obs-lib-facts {
  margin-top: 0.25rem;
  padding: 0.75rem 0.9rem;
  border-radius: 4px;
  background: var(--obs-surface-2);
  font-size: 0.8125rem;
  line-height: 1.5;
}

.theme-migrations .obs-lib-facts > div + div {
  margin-top: 0.4rem;
}

.theme-migrations .obs-lib-facts dt {
  display: inline;
  color: var(--obs-ink-3);
}

.theme-migrations .obs-lib-facts dt::after {
  content: ' : ';
}

.theme-migrations .obs-lib-facts dd {
  display: inline;
  color: var(--obs-ink);
}

.theme-migrations .obs-lib-actions {
  display: flex;
  flex-wrap: wrap;
  grid-column: 2;
  align-items: center;
  gap: 0.5rem 1rem;
}

.theme-migrations .obs-lib-button {
  display: inline-flex;
  min-height: 2.5rem;
  align-items: center;
  padding: 0.4rem 0.9rem;
  border: 1px solid var(--obs-ink-3);
  border-radius: 999px;
  color: var(--obs-ink);
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
}

.theme-migrations .obs-lib-button:hover {
  border-color: var(--obs-ink);
}

@media (min-width: 768px) {
  .theme-migrations .obs-lib-row {
    grid-template-columns: 3.75rem minmax(0, 1fr) auto;
    align-items: start;
    gap: 1.25rem;
  }

  .theme-migrations .obs-lib-cover {
    width: 3.75rem;
  }

  .theme-migrations .obs-lib-actions {
    flex-direction: column;
    grid-column: auto;
    align-items: flex-end;
  }
}

/* ── Catalogue des organismes ── */
.theme-migrations .obs-src {
  display: grid;
  gap: 1.25rem;
}

@media (min-width: 900px) {
  .theme-migrations .obs-src {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.theme-migrations .obs-src-card {
  padding: 1.25rem 1.35rem;
  border: 1px solid var(--obs-rule);
  border-radius: 8px;
  scroll-margin-top: 6rem;
}

.theme-migrations .obs-src-head {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.theme-migrations .obs-src-logo {
  width: auto;
  height: 2.5rem;
  max-width: 6.5rem;
  flex-shrink: 0;
  object-fit: contain;
}

.theme-migrations .obs-src-facts {
  margin-top: 0.9rem;
  font-size: 0.875rem;
  line-height: 1.5;
}

.theme-migrations .obs-src-facts > div + div {
  margin-top: 0.45rem;
}

.theme-migrations .obs-src-facts dt {
  color: var(--obs-ink-3);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.theme-migrations .obs-src-facts dd {
  color: var(--obs-ink-2);
}

/* ── Méthodologie : questions dépliables ── */
.theme-migrations .obs-question {
  scroll-margin-top: 4.5rem;
}

.theme-migrations .obs-question summary {
  padding: 1rem 0;
  cursor: pointer;
}

.theme-migrations .obs-question summary h3 {
  display: inline;
  color: var(--obs-ink);
  font-size: 1.0625rem;
  font-weight: 600;
}

.theme-migrations .obs-answer {
  max-width: 42rem;
  padding-bottom: 1.5rem;
  color: var(--obs-ink-2);
  line-height: 1.65;
}

.theme-migrations .obs-answer > * + * {
  margin-top: 0.875rem;
}

.theme-migrations .obs-answer strong {
  color: var(--obs-ink);
  font-weight: 600;
}

.theme-migrations .obs-answer-list > li {
  padding-left: 1rem;
  border-left: 2px solid var(--obs-rule);
}

.theme-migrations .obs-answer-list > li + li {
  margin-top: 0.4rem;
}

/* ── Glossaire ── */
.theme-migrations .obs-glossary-group {
  display: grid;
  grid-template-columns: 2.25rem minmax(0, 1fr);
  gap: 0 1rem;
  padding-top: 0.5rem;
}

.theme-migrations .obs-glossary-letter {
  padding-top: 0.6rem;
  color: var(--obs-accent);
  font-size: 1.75rem;
  line-height: 1;
}

.theme-migrations .obs-glossary-entry {
  padding: 0.8rem 0;
  scroll-margin-top: 5rem;
}
</style>
