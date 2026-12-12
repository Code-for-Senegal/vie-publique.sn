# L'Observatoire des migrations (`/migrations`)

> **État : maquette.** Toutes les données sont **simulées**. La section est en `noindex` et hors
> sitemap. Les spécifications détaillées et les sources réelles restent à intégrer.

## Ce que la section documente

Trois lectures, tenues séparées — on ne les additionne pas et on ne les mélange pas :

| Lecture | Source | Ce qu'elle compte | Règle de lecture |
| --- | --- | --- | --- |
| **Les arrivées** | Ministère espagnol de l'Intérieur | Personnes et embarcations arrivées par la mer aux Canaries, toutes nationalités | Année complète ≠ cumul partiel : un cumul au 30 novembre ne se compare qu'à la même période de l'année précédente ; année en cours = provisoire |
| **Les départs observés** | OIM (points focaux au Sénégal) | Départs d'embarcations signalés, profil des personnes à bord (zone de départ, nationalité, sexe, âge) | Non exhaustif, ne correspond pas aux arrivées ; forte part de nationalités non renseignées (affichée en gris, jamais redistribuée) |
| — | CILMI | Ressortissants sénégalais arrivés aux Canaries, quel que soit le point de départ | **Autre population** : présentée à part des départs observés |
| **Le bilan humain** | Caminando Fronteras | Personnes mortes ou disparues sur les routes vers l'Espagne | Périodes variables d'une publication à l'autre → liste par publication, **pas de graphique ni de total**. **Aucun taux de létalité** n'est calculé |

## Fichiers

| Rôle | Fichier |
| --- | --- |
| Layout autonome + thème | `app/layouts/migrations.vue` |
| Pages | `app/pages/migrations/index.vue`, `app/pages/migrations/methodologie.vue` |
| Données (simulées) | `app/composables/useMigrationsData.ts` |
| Types | `types/migrations.ts` |
| Figures | `app/components/Migrations/` (`Figure`, `ColumnChart`, `BarList`, `Stat`) |

## Layout autonome

La section n'utilise **ni l'en-tête, ni le pied de page, ni la navigation mobile du site**. C'est
possible parce que l'habillage du site vit dans les layouts (`default`, `fullscreen`, `dashboard`)
et non dans `app/app.vue` (cf. `CLAUDE.md` § Layouts & habillage).

- Chaque page de la section déclare `definePageMeta({ layout: 'migrations' })`.
- Le layout fournit : bandeau « maquette », lien de retour vers le site, bloc-titre, navigation
  de la section, pied de page, bascule clair/sombre.
- Le `noindex, nofollow` est posé **par le layout** : une nouvelle page de la section en hérite
  sans rien faire.

## Thème

Le layout pose la classe `theme-migrations` sur `<html>` (`useHead({ htmlAttrs })`, retirée
automatiquement quand on quitte la section). Tous les styles du thème sont préfixés par cette
classe, dans le bloc `<style>` du layout.

- **Couleur `primary`** : bleu encre institutionnel (échelon 900 = `brand-navy` `#18223B`),
  défini en redéfinissant les variables `--color-primary-*` de Nuxt UI. Les composants en
  `primary` suivent ; les classes `sky-*` écrites en dur (ex. bouton plein dans `app.config.ts`)
  ne suivent pas → dans la section, utiliser `primary-*`.
- **Titres** : classe `obs-serif` (serif **système**, aucune webfont).
- **Mode sombre** : palette « Dim » du site conservée (`gray-900` / `gray-800`), seul l'accent change.
- **Graphiques** : HTML/CSS, rendus côté serveur, une seule teinte ; gris réservé au
  « non renseigné » ; chaque figure a son tableau de valeurs repliable.

## Avant mise en ligne

1. Brancher les données réelles (`useAsyncData` + route `/api/migrations/…`) et passer
   `simulated` à `false` dans `useMigrationsData` — le bandeau et les mentions « données
   simulées » disparaissent d'eux-mêmes.
2. Retirer le `noindex` du layout et `/migrations` de `sitemap.exclude` (`nuxt.config.ts`).
3. Ajouter la rubrique dans `buildLlmsSections()` (llms.txt) et une puce dans `CHANGELOG.md`.
4. JSON-LD de page, lien depuis le site (menu / accueil), image de partage.
