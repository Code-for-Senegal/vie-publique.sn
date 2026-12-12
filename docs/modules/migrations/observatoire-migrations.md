# Observatoire des migrations (`/migrations`)

> **État : V1 en test local** (présentation du 21 décembre 2026). Données réelles issues du
> classeur de référence, consolidées le 12/12/2026. Page en `noindex`, hors sitemap, sans entrée
> sur l'accueil. Brief d'origine : `PROMPT-MIGRATIONS-V1.md` (non versionné).

Une **seule page longue**, sept sections ancrées, un seul défilement natif :

| Ancre | Section | Contenu |
| --- | --- | --- |
| `#vue-ensemble` | Vue d'ensemble | H1, chiffres clés de la dernière année complète, point de situation de l'année en cours (provisoire) |
| `#arrivees` | Arrivées | Années complètes ; cumul à date égale (personnes / embarcations) ; encadré « Combien de Sénégalais ? » |
| `#bilan-humain` | Bilan humain | Victimes documentées (Caminando Fronteras), route atlantique dans le total des routes |
| `#profils` | Profils et départs | Départs signalés, nationalités, hommes/femmes/enfants (OIM) ; opérations recensées (CILMI), à part |
| `#carte` | Carte | Pays d'embarquement cités et destination |
| `#ressources` | Ressources | Deux dossiers, contenus Directus liés, rapports d'origine |
| `#sources` | Sources et méthode | Méthode, répertoire filtrable, sigles |

Les identifiants d'ancre sont des **URL publiques** (`app/config/migrations.ts`) : ne pas les renommer.

## Fichiers

| Rôle | Fichier |
| --- | --- |
| Layout autonome + thème | `app/layouts/migrations.vue` |
| Page | `app/pages/migrations/index.vue` |
| Sommaire (sections, section active) | `app/config/migrations.ts` |
| Composants | `app/components/Migrations/` |
| Instantané des données (seul fichier lu par le site) | `app/assets/data/migrations/snapshot.json` |
| Fond de carte projeté | `app/assets/data/migrations/map.json` |
| Logique pure (modèle, validation, CSV) | `shared/migrations.ts` |
| Types | `types/migrations.ts` |
| Contenus Directus liés (lecture seule) | `server/api/migrations/ressources.get.ts` |
| Import / validation / carte | `scripts/migrations/` |
| Tests | `test/unit/migrations/model.test.ts` |

## Mettre à jour les données

Le site ne contacte **jamais** Google Sheets. Les chiffres vivent dans un instantané versionné.

1. Exporter le classeur au format de `scripts/migrations/source/annexe-v1.json` (onglets
   « Données maquette » et « Catalogue des sources » : colonnes listées dans le fichier ; ne
   reprendre que les lignes à l'usage « Maquette »).
2. Si une source est nouvelle : ajouter sa langue, sa période et son groupe dans
   `scripts/migrations/source/editorial.json` (contenu **public** : ni note interne, ni lien
   Drive, ni contact).
3. `npm run migrations:import` → valide puis écrit `snapshot.json`. L'import **échoue** si : une
   répartition en % ne totalise pas 100, une source est inconnue, la route atlantique dépasse le
   total des routes, un lien Drive/Docs ou une adresse e-mail est présent, une unité n'a pas de
   valeur (zéro ≠ donnée absente).
4. `npm run migrations:check` (contrôle seul) et `npx vitest run test/unit/migrations`.

Les titres de graphiques, les pourcentages (−62 %, +73 %) et l'écart CILMI / Frontex sont
**calculés** à partir de l'instantané : rien à retoucher dans la page quand un chiffre change.
Un nouvel intitulé d'indicateur dans le classeur se déclare dans `IND` (`shared/migrations.ts`).

Carte : `node scripts/migrations/build-map.mjs` (Natural Earth 1:50 m) — à relancer seulement
pour changer l'emprise ou les repères.

## Règles de lecture (à ne pas casser)

- Année complète ≠ cumul partiel : 2026 n'est comparé qu'à la même période de 2025.
- Personnes et embarcations : graphiques séparés, unités séparées. Aucune interpolation mensuelle.
- Bilan humain : décès et disparitions réunis ; **aucun taux** rapporté aux arrivées ; la
  période infra-annuelle est présentée à part.
- Ressortissants sénégalais : CILMI (via APS) et Frontex côte à côte, **jamais additionnés ni
  moyennés** ; le HCR reprend Frontex (pas une confirmation indépendante).
- Nationalités au départ : échelle 0–100 %, « Non renseignée » en gris et en dernier ; une
  nationalité absente n'est pas un zéro ; aucun effectif recalculé depuis un pourcentage.
- Opérations recensées (CILMI) : jamais ajoutées aux départs ; avertissement lisible.
- Statuts d'audit : en toutes lettres (`AUDIT_LABELS`), jamais par la seule couleur.

## Layout, navigation, thème

- `definePageMeta({ layout: 'migrations', colorMode: 'light' })` : habillage propre, page
  **forcée en clair**.
- Sommaire = ancres natives. Ordinateur : colonne collante ; mobile : barre collante + menu
  « Sommaire » (au choix d'une rubrique : fermeture, puis focus sur le titre de la section).
  La section active est suivie par `IntersectionObserver` (dans la page) et **n'écrit rien dans
  l'historique**.
- Filtres **locaux** (période des départs, organisme des sources) : état lu dans `route.query`
  au setup, jamais poussé dans l'URL au clic (pas de saut de page). « Partager » copie l'URL de
  la section avec ses filtres (`?periode=…#profils`).
- Thème : classe `theme-migrations` sur `<html>`, **toutes les couleurs en variables CSS**
  (`--obs-*`, bas du layout). Fond blanc intégral, une seule couleur d'interface
  (`--obs-accent` `#174C3B`), couleurs `--obs-data-*` réservées aux données. Une déclinaison
  (bleu océan, vert-jaune) = un autre jeu de variables.
- Graphiques en HTML/CSS et carte en SVG, rendus côté serveur : aucune bibliothèque chargée,
  la carte ne capture ni la molette ni le balayage.

## Avant publication

1. Lever le `noindex` (layout) et retirer `/migrations` de `sitemap.exclude` (`nuxt.config.ts`).
2. Carte : valider le tracé Maroc / Sahara occidental (Natural Earth les sépare).
3. Valider les deux dossiers et les textes de méthode ; fournir logo, photos créditées et
   partenaires confirmés (aucun n'est affiché).
4. Confirmer la date d'arrêté des chiffres du CCADM et obtenir le rapport du CILMI (statuts
   « à confirmer » / « rapport à obtenir »).
5. Image de partage dédiée (l'image globale du site est utilisée), `buildLlmsSections()`,
   puce `CHANGELOG.md`.
6. Entrées vers la page : carte d'accueil dans `app/pages/index.vue` (composants `Home*`,
   p. ex. à côté de `HomeDossiers`) ; lien depuis les articles dans
   `app/pages/actualites/[id]/[slug].vue`.
