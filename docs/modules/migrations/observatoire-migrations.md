# Observatoire des migrations irrégulières (`/migrations`)

> **Nom et périmètre (13/12/2026).** La plateforme s'appelle **« Observatoire des migrations
> irrégulières »** (forme courte « Observatoire » dans l'en-tête sur téléphone) ; le nom vit à
> un seul endroit, `MIGRATIONS_NAME` / `MIGRATIONS_NAME_SHORT` dans `app/config/migrations.ts`.
> Le tableau de bord actuel reste consacré à **la route atlantique vers les Canaries** (H1 :
> « Le drame migratoire sur la route des Canaries »). L'Observatoire pourra couvrir plus tard
> d'autres routes — Méditerranée, Amériques — : **rien n'est développé pour elles**, et aucune
> donnée d'une autre route ne doit entrer dans les figures actuelles (voir « Séparation des
> données par route »). Les URL `/migrations/**` ne changent pas.

> **État : V2.3 commitée, non déployée** (conférence du 21 décembre 2026). La **V2.3**
> allège les textes du tableau de bord, supprime les séparateurs épais, donne une identité
> visuelle à chaque section (photographies du littoral), crée la **chronologie**
> (`/migrations/evenements`) et les **fiches d'événement**, et recompose la page Ressources.
> V2.2 (commitée) : La direction artistique de la
> V2 (bleu océan + blanc) est validée et conservée. La V2.1 (commitée) a apporté l'ouverture à
> sélecteur de période, l'explorateur de territoires, les premiers **événements réels**, la
> chronologie, les **fiches de portrait**, le mode présentation. La **V2.2** restructure la
> section : le tableau de bord est raccourci et recentré sur les données ; la documentation
> (bibliothèque, catalogue des sources, méthodologie, glossaire) passe sur
> `/migrations/ressources` ; l'annuaire complet des portraits sur `/migrations/visages`.
> Données consolidées le 12/12/2026. **Référencement ouvert le 16/12/2026** pour le tableau de
> bord, Ressources, la chronologie et les fiches d'événement ; annuaire et fiches de portrait
> en `noindex`, hors sitemap (voir « Référencement, données structurées et mesure
> d'audience »). Toujours aucune entrée depuis l'accueil du site.
> Briefs d'origine (non versionnés) : V1, V2, V2.1, V2.2, V2.3 — chaque brief remplace les règles
> visuelles et de structure du précédent, **jamais** ses règles de lecture des données.
>
> Docs liés : [pistes pour le futur site dédié et chantiers P2](./site-dedie-pistes.md) ·
> [schéma Directus proposé (événements, portraits)](./schema-directus-propose.md).

## Pages

Six routes, **toutes** dans le layout `migrations` (même en-tête, même pied de page) :

| Route | Rôle | `<title>` |
| --- | --- | --- |
| `/migrations` | Tableau de bord : sept sections au défilement continu, centré sur les données | Migration irrégulière au Sénégal et route des Canaries \| Vie Publique (titre exact, sans suffixe) |
| `/migrations/ressources` | « Sources et méthodologie » : bibliothèque, catalogue, méthodologie, glossaire | Migration irrégulière au Sénégal – Sources et données \| Vie Publique |
| `/migrations/visages` | Annuaire des portraits publiés | Migrants disparus sur la route des Canaries \| Vie Publique |
| `/migrations/visages/<slug>` | Fiche d'un portrait (404 si non publié) | nom public · Les visages du drame \| Vie Publique |
| `/migrations/evenements` | Chronologie complète, filtres année + localité (`annee`, `localite`) | Naufrages et secours en mer au Sénégal \| Vie Publique |
| `/migrations/evenements/<slug>` | Fiche d'un événement (404 si inconnu ou non publié) | titre de l'événement \| Vie Publique |

`/migrations/actualites` n'existe pas : l'entrée « Actualités » de l'en-tête mène à la section
`#actualites` du tableau de bord, qui renvoie vers la chronologie complète.

**Événements (V2.3)** — un événement = une fiche, qui regroupe toutes ses sources. La colonne
`validation` de `scripts/migrations/source/evenements.csv` décide de tout :

- `publie` → `evenements.json`, seul fichier embarqué dans le build ;
- `brouillon` → `evenements-brouillons.json`, chargé **uniquement** par le serveur de
  développement (`import.meta.dev`, dans `useMigrationsEvents`) et signalé par un bandeau et une
  étiquette « Brouillon ». En production, la fiche répond 404 et n'apparaît ni dans la
  chronologie, ni sur la carte.

**Depuis le 13/12/2026, les sept événements sont en `publie`** (décision de la rédaction) :
chronologie et fiches sont dans le build public. Quatre portent une photo du lieu, signalée
« Photo d’illustration » sur la fiche (pas sur les vignettes de la chronologie). Un nouvel
événement entre en `brouillon`, puis passe en `publie` (`npm run migrations:evenements`).
La fiche (`evenements/[slug].vue`) ne rend jamais une rubrique vide : récit, évolution du
bilan, photos, vidéos (YouTube chargé au clic seulement), portraits liés (lien **établi** par
`evenement_id` dans le lot de portraits, jamais déduit), articles du site (ils gardent leur
adresse), événements liés (`evenements_lies`, puis même localité). Données structurées :
`Article` en JSON-LD brut (`key: 'ld-evenement'`) — **jamais `Event`**. Une photo qui montre le
lieu et non le fait porte `photo_illustration = oui` : la mention « Photo d'illustration » est
alors toujours affichée sur la fiche, avec la légende et le crédit.

**Tableau de bord** (`MIGRATIONS_SECTIONS`) :

| Ancre | Section | Contenu |
| --- | --- | --- |
| `#vue-ensemble` | 01 Vue d'ensemble | Bandeau bleu océan : symbole + nom, H1, deux actions, carte interactive (courbes **schématiques**), sélecteur `[2026 · Provisoire] [2025] [2024] [2023]`, trois indicateurs datés et sourcés |
| `#arrivees` | 02 Les arrivées aux Canaries | Années complètes (pleine largeur, titre calculé) ; cumul à date égale : personnes et embarcations côte à côte, évolutions calculées ; **« Les Sénégalais sur la route des Canaries »** : une figure `#fig-frontex-senegal` à trois vues (`serie=courbe\|chaleur\|tableau`) ; tableau unique CILMI / Frontex `#fig-ecarts-senegalais` |
| `#bilan-humain` | 03 Le bilan humain des traversées | Trois niveaux : (1) bloc bleu océan = **dernier bilan documenté** (période et statut au-dessus du chiffre, photo `bilan-humain`) ; (2) `fig-bilan-humain` = colonnes des **bilans annuels** de la route des Canaries ; (3) `fig-bilan-humain-routes` = part de la route des Canaries, barres à 100 % par bilan, bilan provisoire à part |
| `#profils` | 04 Qui part du Sénégal ? | Bloc sable (sélecteur de période, **trois indicateurs sur une ligne** : personnes, embarcations, part de Sénégalais avec drapeau, + photo `profils`) ; nationalités ; hommes/femmes/enfants en deux lectures (`profil=evolution`) ; départs par période ; opérations CILMI à part |
| `#carte` | 05 La carte des départs et des événements | Une carte, trois vues dans cet ordre : **Départs au Sénégal** (par défaut, sur le **cumul** des bulletins ; ou bulletin par bulletin) · Événements · Route atlantique (`vue=departs\|evenements\|route`). Zoom et déplacement, infobulles, classement synchronisé, fiche par localité, plein écran |
| `#actualites` | 06 Actualités et chronologie des drames | Trois articles illustrés (Directus `news`, étiquette `migrations`) — **bloc masqué s'il n'y en a aucun** ; chronologie illustrée (`Timeline.vue`) : cinq derniers événements, lien vers `/migrations/evenements` |
| `#visages` | 07 Les visages du drame | **Quatre portraits au plus** (`PORTRAITS_ON_DASHBOARD`), lien « Voir tous les portraits → » ; état vide sobre tant qu'aucun lot n'est importé |
| _(sans numéro)_ | « D'où viennent ces données ? » | Bloc de fin (`.obs-origin`) : organismes réellement utilisés, date de consolidation, bouton vers Ressources, lien « Télécharger les rapports » (`/migrations/ressources#documents`) |

**Ressources** (`MIGRATIONS_RESOURCE_SECTIONS`) :

| Ancre | Section | Contenu |
| --- | --- | --- |
| `#documents` | 01 Bibliothèque documentaire | Deux filtres seulement : organisme (tuiles) et année ; toujours du plus récent au plus ancien. Une ligne `#doc-<ID>` par document : vignette, titre, organisme, période, description (2 lignes), bloc « Détails » à la demande. Libellé du bouton selon le comportement réel (« Consulter le PDF », « Télécharger le fichier Excel », sinon « Consulter la publication »). Bouton de fichier **seulement** si `recupere` et `urlDocument` |
| `#sources` | 02 Catalogue des sources | Une carte `#source-<id>` par organisme : logo **seulement s'il est librement réutilisable** (`photos.json` → `logos`), nom complet (sigle), présentation, données, périmètre, limites, « Voir les N documents » (filtre la bibliothèque), site officiel. Aucun organisme n'est présenté comme partenaire |
| `#methodologie` | 03 Méthodologie | Onze questions dépliables `#methode-<id>` (`MIGRATIONS_METHODS`) |
| `#glossaire` | 04 Glossaire et sigles | 26 entrées `#glossaire-<id>`, ordre alphabétique, recherche |

Les identifiants d'ancre sont des **URL publiques** (`app/config/migrations.ts`) : ne pas les
renommer. Chaque figure a son ancre (`#fig-…`), utilisée par « Partager », le catalogue et le
mode présentation. **Anciennes ancres** : `/migrations#ressources`, `#documents`, `#sources`,
`#methodologie` et `#glossaire` sont redirigées (côté client, `replace`) vers la page
Ressources (`MIGRATIONS_LEGACY_ANCHORS`) — un fragment n'atteint jamais le serveur, une 301
est impossible.

**Paramètres d'URL** (lus au setup, jamais écrits au clic ; produits par « Partager ») —
tableau de bord : `periode`, `vue` (`route` \| `departs` \| `evenements`), `indicateur`
(`pirogues`), `lieu`, `historique=1`, `chiffres`,
`cumul=1`, `presentation=1` (ouvre le mode présentation : c'est ce que fait l'entrée de
l'en-tête depuis une autre page). `serie` (`courbe` \| `chaleur` \| `tableau`). Ressources : `organisme`, `annee`. Chronologie : `annee`, `localite`.
Annuaire : `q`, `annee`, `localite`, `situation`. L'ancien `fiche=<id>` (V2) redirige en 301
vers l'annuaire.
`demo=1` : **serveur de développement uniquement**, voir « Aperçu local ».

## Séparation des données par route

Règle V2.2 : **chaque route ne charge que ce qu'elle affiche.** Un `import` statique dans une
page ou un composant part dans le code de cette route ; un `import()` dynamique **dans**
`useAsyncData` ne s'exécute qu'au rendu serveur et ne laisse dans le payload que le
sous-ensemble renvoyé.

| Fichier (`app/assets/data/migrations/`) | Contenu | Chargé par |
| --- | --- | --- |
| `snapshot.json` | Observations, sources **allégées** (organisme, période, liens), Frontex, cartes OIM | tableau de bord, Ressources (phrases de méthode calculées) |
| `bibliotheque.json` | Documents détaillés, organismes, glossaire | **Ressources seulement** |
| `evenements.json`, `map.json`, `photos.json` | Événements validés, fond de carte, photos | tableau de bord ; fiche (événement lié, import dynamique) |
| `portraits-index.json` | Cartes de portrait (nom, situation, localité, photo — **sans récit**) | annuaire (import statique) ; tableau de bord (import dynamique, 8 cartes au plus dans le payload) |
| `portraits.json` | Fiches complètes | **fiche seulement** (import dynamique, une seule fiche dans le payload) |
| `visages-accueil.json` | Sélection éditoriale du bandeau des visages : quatre `slug`, prénom d'affichage, cadrage (**tenu à la main**) | tableau de bord (import dynamique, avec les cartes) |

Les liens entre pages (`NavLink.vue`, liens « Méthode » de `Figure.vue`) portent
`prefetch-on="interaction"` : sans cela, Nuxt précharge le code de la page visée dès que le
lien est visible, et le tableau de bord téléchargerait la bibliothèque. Dans `Figure.vue`, le
tableau de données n'est construit qu'à la première ouverture de « Données » et le lien CSV
(`data:`) n'est calculé qu'après le montage : ni l'un ni l'autre ne pèsent dans le HTML.

## Fichiers

| Rôle | Fichier |
| --- | --- |
| Layout autonome, en-tête collant, thème (variables CSS) | `app/layouts/migrations.vue` |
| Tableau de bord | `app/pages/migrations/index.vue` |
| Sources et méthodologie | `app/pages/migrations/ressources.vue` |
| Annuaire des portraits / fiche | `app/pages/migrations/visages/index.vue`, `visages/[slug].vue` |
| Données par route : tableau de bord, annuaire, fiche | `app/composables/useMigrationsEditorial.ts`, `useMigrationsDirectory.ts`, `useMigrationsPortraitSheet.ts` |
| Section active + arrivée sur une ancre ; lien de fiche et mode démo | `app/composables/useMigrationsSectionSpy.ts`, `useMigrationsPortraitLink.ts` |
| Chemins, sections des deux pages, menu « Explorer », anciennes ancres, questions de méthode, `MIGRATIONS_INDEXABLE` | `app/config/migrations.ts` |
| Composants | `app/components/Migrations/` (`Figure`, `Map`, `Explorer`, `FrontexChart`, `FrontexMatrix`, `TollShare` (répartition par route du bilan humain), `Timeline` (chronologie illustrée), `FrontexTable`, `Portraits` (annuaire filtrable), `PortraitGrid`, `NavLink`, `PageBand`, `Photo`, `Logo`, `Sigle`, `Presenter`, `Sommaire`…) |
| Instantané des données chiffrées (seul fichier de chiffres lu par le site) | `app/assets/data/migrations/snapshot.json` |
| Bibliothèque documentaire, organismes, glossaire | `app/assets/data/migrations/bibliotheque.json` |
| Fond de carte projeté (2 vues) | `app/assets/data/migrations/map.json` |
| Événements validés (7) / portraits publiés (**24 fiches** au 13/12/2026) : fiches complètes et index des cartes / photos par emplacement (**vide**) | `app/assets/data/migrations/evenements.json`, `portraits.json`, `portraits-index.json`, `photos.json` |
| Images servies : couvertures de rapports, portraits, photos | `public/migrations-media/` (⚠️ **jamais** `public/migrations/` : ce dossier masque la page en développement — 301 vers `/migrations/`) |
| Logique pure (modèle, validation, CSV) | `shared/migrations.ts` |
| Adaptateurs éditoriaux en liste blanche (événements, portraits, lecture CSV) | `shared/migrations-editorial.ts` |
| Périodes statistiques : lecture et mise en forme (court, intermédiaire, détaillé) | `shared/migrations-periods.ts` |
| Types | `types/migrations.ts` |
| Contenus Directus liés (lecture seule) | `server/api/migrations/ressources.get.ts` |
| Import, validation, carte, événements, portraits | `scripts/migrations/` (`source/annexe-v2.json`, `source/lieux.json`, `source/editorial.json`, `source/evenements.csv`, `source/modele-evenements.csv`, `source/modele-portraits.csv`) |
| Mode de compatibilité, image de secours de la carte, contrôle visuel | `app/config/migrations.ts` (`useMigrationsCompat`), `public/migrations-media/carte/`, `scripts/migrations/generate-hero-fallback.mjs`, `scripts/migrations/check-hero-map.mjs` |
| Référencement : règle robots, sitemap, données structurées ; mesure d'audience ; contrôle du HTML servi ; variantes d'images | `shared/migrations-seo.ts`, `app/composables/useMigrationsRobots.ts`, `useMigrationsAnalytics.ts`, `scripts/migrations/check-seo.mjs`, `generate-event-thumbs.mjs`, `test/unit/migrations/seo.test.ts` |
| Tests + fiches fictives de démonstration | `test/unit/migrations/model.test.ts`, `test/fixtures/migrations/demo.ts` |

## Mettre à jour les données

Le site ne contacte **jamais** Google Sheets. Tout vit dans des fichiers versionnés.

**Chiffres** — `npm run migrations:import`

1. Exporter le classeur au format de `scripts/migrations/source/annexe-v2.json` : observations,
   catalogue des sources, `complementFrontex` (mois publiés par année + `dernierMois`),
   `cartesOIM` (lieu, pirogues, personnes estimées par bulletin).
2. Source nouvelle → langue, période, groupe, catégorie, nature des données, `description`,
   `limites`, `publieLe` (**`null` si la date n'est pas attestée** : rien n'est alors affiché),
   `tri`, `annees` et `recupere` dans `source/editorial.json` (contenu **public**). Organisme
   nouveau → une entrée dans `organismes` (`frequence: null` si elle n'est pas connue). `recupere: true` seulement si le document
   a été téléchargé et ouvert ; sa couverture (1re page, JPEG ≤ 440 px) va alors dans
   `public/migrations-media/couvertures/<id en minuscules>.jpg`.
   Document utile au contrôle mais absent du classeur (communiqué, note) → `sourcesComplementaires`
   dans `editorial.json` : il entre au catalogue sans alimenter aucun graphique.
   **Fichier Frontex rafraîchi → réexaminer chaque entrée de `frontexStatutsMensuels`** (voir
   « États d'une valeur »).
3. Toponyme nouveau sur une carte OIM → une entrée dans `source/lieux.json`. L'import **refuse**
   un toponyme sans décision de placement. Voir « Lieux de départ ».
4. L'import valide puis écrit `snapshot.json` **et `bibliotheque.json`** (les indicateurs de
   chaque document sont déduits des observations qui le citent). Il **échoue** si : un document
   « récupéré » n'a pas d'adresse de fichier, un organisme ou une figure du catalogue est
   inconnu, deux entrées du glossaire ont la même ancre ; une répartition en % ne
   totalise pas 100 ; une source est inconnue ; la route atlantique dépasse le total ; un lien
   Drive/Docs ou une adresse e-mail est présent ; une unité n'a pas de valeur ; une année
   Frontex passée n'a pas 12 mois ou la dernière dépasse `dernierMois` ; **la somme des lieux
   d'une carte OIM ne retrouve pas le total publié du bulletin**.
5. `npm run migrations:check` puis `npx vitest run test/unit/migrations`.

**Carte** — `node scripts/migrations/build-map.mjs` (Natural Earth 1:50 m + régions du Sénégal
de `public/geo/`). À relancer après toute modification de `lieux.json` ou d'emprise.
`NE_FILE=<fichier>` évite le téléchargement.

**Événements** — `npm run migrations:evenements`. Saisie dans
`scripts/migrations/source/evenements.csv` (une ligne par événement, modèle commenté :
`modele-evenements.csv`), qui écrit `evenements.json`. Seules les lignes `validation = publie`
sont gardées. `lieu_cle` doit être une clé **placée** de `lieux.json` (`lieux` ou `reperes`),
sinon l'événement reste en liste, sans repère.

**Portraits** — deux temps, voir « Les visages du drame » :
`npm run migrations:portraits:preparer -- <fichier de travail> <lot hors dépôt>` puis, une fois
le lot complété et validé, `npm run migrations:portraits -- <lot.csv>` (`-- --vider` retire
tout ; `-- --attribution oui` active la mention du journaliste partenaire). La commande écrit
**les deux fichiers** (`portraits.json`, `portraits-index.json`) et la date d'actualisation
affichée sur l'annuaire.

**Photos** — `app/assets/data/migrations/photos.json` (une entrée par emplacement, `null` tant
qu'aucune photo n'est validée) ; fichiers dans `public/migrations-media/photos/`.

**Sigles et glossaire** — `source/editorial.json` → `sigles` (bulles du tableau de bord) et
`glossaire` (page Ressources : 15 sigles + 11 notions), définitions publiques reprises de
l'onglet « Sigles » du classeur, sans les codes internes du catalogue.

Les titres de graphiques, les pourcentages (−62 %, +73 %), l'écart CILMI / Frontex et la part
« autres routes » sont **calculés** : rien à retoucher dans la page quand un chiffre change.

## Règles de lecture (à ne pas casser)

- Année complète ≠ cumul partiel : 2026 n'est comparé qu'à la même période de 2025. Les
  **chiffres clés de l'ouverture** (`buildHeadlines`) suivent la même règle : pour 2026, chaque
  indicateur porte la période de son organisme (arrivées au 30 novembre, victimes au 31 mai) ;
  une année sans année de référence dans les données n'a pas d'évolution (2023).
- Personnes et embarcations : graphiques séparés, unités séparées. Aucune interpolation.
- Bilan humain : décès et disparitions réunis ; **aucun taux** rapporté aux arrivées ; période
  infra-annuelle à part. « Autres routes vers l'Espagne » = total − route atlantique (par
  différence) ; ce reste ne s'appelle jamais « toutes routes ». Les victimes ne sont pas un
  sous-ensemble des arrivées.
- Ressortissants sénégalais : CILMI (via APS) et Frontex côte à côte, **jamais additionnés ni
  moyennés**, et seulement pour les années où le CILMI publie un chiffre ; le HCR reprend
  Frontex (pas une confirmation indépendante).
- **Série Frontex** = nationalité « Sénégal », Western African Route, Sea ; détections **non
  dédoublonnées**. Ne jamais la titrer « départs du Sénégal » ni « arrivées toutes
  nationalités ». Aucun point au-delà du dernier mois publié ; **zéro publié ≠ mois non publié**
  (case blanche « 0 » vs case hachurée « — ») ; l'année en cours est révisable.
- Nationalités au départ : échelle 0–100 %, « Non renseignée » en gris et en dernier ; une
  nationalité absente n'est pas un zéro ; aucun effectif recalculé depuis un pourcentage ; pas
  de répartition pour déc. 2025–janv. 2026 (non publiée).
- **Lieux de départ** : un lieu ne porte que ce que la carte de son bulletin publie. Aucune part
  nationale (nationalités, sexe, âge) n'est appliquée à une localité. Les lieux **détaillent**
  le total de la période, ils ne s'y ajoutent pas.
- Opérations recensées (CILMI) : jamais ajoutées aux départs ; avertissement lisible.
- **Gris = donnée inconnue**, et rien d'autre. Statuts d'audit en toutes lettres.
- **Lieux d'un événement** : quatre natures jamais confondues — lieu de départ, lieu des
  dernières nouvelles, lieu de l'incident ou du secours, localité de résidence des personnes
  concernées. La nationalité n'est pas un lieu.
- **Courbes de la carte « Route atlantique »** : schématiques (pays → Canaries), ni itinéraire,
  ni volume, ni point de navigation ; la légende le dit.
- **Événements** : un événement ≠ un article ; chiffres « confirmé / provisoire / inconnu » ;
  jamais de chiffre déduit par soustraction ; les révisions restent visibles ; la veille de
  presse ne s'ajoute à aucun total officiel.
- **Portraits** : une disparition n'est pas un décès ; la galerie n'est ni un bilan ni une liste
  exhaustive (aucun compteur) et ne s'ajoute à aucun décompte.

### Périodes statistiques : une seule mise en forme

`shared/migrations-periods.ts` (module pur, testé dans `test/unit/migrations/periods.test.ts`)
est le **point unique** de mise en forme des périodes. Il ne change aucune donnée : le libellé
d'origine reste dans le JSON, les tableaux de données, les CSV, la bibliothèque et la page
Sources et méthodologie.

| Format | Exemple | Usage |
| --- | --- | --- |
| `court` | `2025` | chiffres clés, titres, axes, légendes, comparatifs annuels |
| `intermediaire` | `Janv. – mai 2026`, `Déc. 2025 – janv. 2026` | cumuls, bulletins, bilans provisoires |
| `detaille` | `Du 1er janvier au 31 mai 2026` | méthodologie, sources |

- **« Annuel » se déclare, il ne se déduit pas** : `typePublication` (`annuel`, `intermediaire`,
  `bulletin`, `mensuel`), `anneeReference` et `provisoire` sont saisis par source dans
  `scripts/migrations/source/editorial.json` et recopiés dans l'instantané. Une période qui
  finit en décembre n'est jamais considérée annuelle pour autant.
- Un bilan annuel arrêté avant le 31 décembre (Caminando Fronteras : 15 décembre) s'affiche par
  son année de référence — « 2025 », « Bilan annuel 2025 » — et **jamais** comme une année
  civile complète (« Année 2025 » est réservé aux arrivées, années civiles entières).
- Quand un comparatif annuel mêle des périodes inégales, `yearEndCaveat()` produit la précision
  affichée sous le graphique (« Les bilans 2024 et 2025 sont arrêtés au 15 décembre. ») ; elle
  part donc aussi dans l'export PNG.
- Une année déjà dite dans un titre n'est pas répétée sur une deuxième ligne ; « Provisoire »
  n'apparaît qu'une fois par bloc.
- Nouveau composant ou nouvelle figure : passer par `shortStatPeriod()` / `formatStatPeriod()`,
  pas de mise en forme locale.

### États d'une valeur : observée, provisoire, à confirmer, indisponible

`MigrationsValueStatus` (`types/migrations.ts`) distingue quatre états, à ne jamais confondre :

| État | Sens | Affichage | Total, CSV |
| --- | --- | --- | --- |
| `observe` | valeur publiée et retenue — **un zéro observé en fait partie** | valeur (« 0 ») | comptée |
| `provisoire` | valeur publiée, retenue, annoncée comme révisable | valeur | comptée, statut précisé au CSV |
| `a_confirmer` | valeur publiée mais contredite ou douteuse | pas de point sur la courbe, « ? » dans la carte thermique, « à confirmer » au tableau et dans l'infobulle | exclue |
| `indisponible` | aucune valeur publiée | « — », « non publié » | exclue |

- La **valeur brute n'est jamais modifiée** : elle reste dans `annexe-v2.json` et dans
  `snapshot.frontex.mois`. La **décision** vit à part, dans `frontexStatutsMensuels` de
  `source/editorial.json` (mois, statut, motif publiable, sources, date, échéance de réexamen),
  recopiée dans `snapshot.frontex.statuts`.
- **Jamais automatique** : un zéro n'est mis en doute que par une décision saisie, mois par
  mois (les zéros de 2010–2021 restent des zéros observés ; un test le vérifie).
- `buildFrontexYears()` applique la décision une seule fois : courbe, carte thermique, tableau,
  tableau « Données », CSV, PNG et mode présentation lisent tous `months` / `statuses`.
  `lastMonthLabel` = dernier mois **retenu**.
- L'import **rappelle** chaque décision en cours (`⚠ Frontex 2026-10 : « a_confirmer »…`) :
  à chaque nouveau fichier Frontex, relire le mois concerné, puis retirer la décision si la
  valeur est corrigée ou confirmée. Ne jamais déduire une valeur par nationalité d'un total de
  communiqué.
- L'explication destinée au public est dans la méthodologie (page Ressources, « données
  manquantes »), générée depuis `statuts` — pas de paragraphe ajouté au tableau de bord.

### Section 03 « Bilan humain » : trois niveaux de lecture

1. **Bloc d'ouverture** — le bilan le plus récent **par période couverte**, annuel ou non
   (`latestTollPeriod()` dans `shared/migrations.ts` ; à date de fin égale, l'annuel l'emporte).
   Sa période et son statut sont écrits au-dessus du chiffre : « Janvier – mai 2026 · Bilan
   provisoire » (`monthRangeLabel()` + `reportStatusLabel()`) ou « Bilan annuel 2025 ». Aucune
   valeur ni année écrite dans la page ; « Selon … » lit le `groupe` de la source.
2. **`fig-bilan-humain`** — une seule série (route atlantique), **bilans annuels seulement** :
   un bilan intermédiaire n'entre jamais dans ce graphique. Axe à zéro, valeurs au-dessus,
   période de collecte exacte en infobulle. Pas de phrase de hausse ou de baisse : les périodes
   de collecte ne sont pas identiques (note « arrêtés au 15 décembre » sous le graphique).
3. **`fig-bilan-humain-routes`** — part de la route des Canaries dans le total publié
   (`TollShare.vue`). Le grand pourcentage porte sur le **dernier bilan annuel**. Le bilan
   intermédiaire figure sous un filet, avec sa période et son statut ; valeurs absolues et
   totaux dans l'infobulle, le tableau « Données » et le CSV.

Interdits ici : évolution calculée entre un bilan intermédiaire et un bilan annuel,
extrapolation d'une année en cours, rouge / vert / flèches, pictogrammes. L'ancienne figure
`fig-bilan-humain-partiel` est renvoyée vers `fig-bilan-humain-routes`
(`MIGRATIONS_LEGACY_FIGURES`).

### Repères visuels : pictogrammes, drapeaux, synthèse

- **Pictogrammes** (`Migrations/Icon.vue`, SVG en ligne, contour fin) : `people`, `boat`
  (pirogue), `up` / `down`. Posés seulement sur : « Personnes arrivées » / « Embarcations
  arrivées », les chiffres clés de « Qui part du Sénégal ? », les interceptions du CILMI.
  Toujours décoratifs (`aria-hidden`), le libellé reste. **Jamais** sur les décès et
  disparitions, ni sur les détections Frontex (une détection n'est pas une personne unique).
  Pas de pictogramme sur le bilan des fiches d'événement : il mêle décès et disparitions.
- **Drapeaux** (`Migrations/Flag.vue`) : dessinés localement à partir du code ISO donné par
  `shared/migrations-countries.ts` (`countryCodeOf`). Nationalité identifiée seulement ;
  « Non renseignée », catégorie agrégée ou pays sans dessin = aucun drapeau. Ajouter un pays :
  une ligne dans la table, un dessin dans `Flag.vue`.
- **Synthèse Frontex** (`.obs-synth`) : deux cartes marine (volumes annuels, en blanc) et une
  carte sable (évolution, en marine) — variante B retenue, même disposition sur ordinateur
  (trois colonnes) et téléphone (deux cartes, puis l'évolution en pleine largeur). Traitement
  réservé aux synthèses majeures : ne pas le généraliser aux autres sections.
- **Courbes Frontex** (`FrontexChart.vue`) : deux tracés du même graphique choisis en CSS —
  `large` dès 640 px, `compact` en dessous (30 % plus haut, traits et points plus épais).
  Graduations rondes calculées sur les données (pas de 1, 2 ou 5 × 10ⁿ : 0, 1 000, 2 000,
  3 000), toujours en chiffres entiers, jamais « 2,25k ».
- **En-tête mobile** : ordre de priorité logo → « Observatoire » (toujours affiché, jamais
  tronqué) → nom de la section courante (tronqué si la place manque) → bouton du menu.
- **Menu mobile** (jusqu'à 1 099 px) : bouton à trois barres blanches, turquoise une fois
  ouvert (croix), 44 × 44 px,
  `aria-label` « Ouvrir / Fermer le menu », `aria-expanded`, Échap rend le focus au bouton.
- **Pied de page** : logo cliquable vers `/migrations`, les six réseaux officiels de Vie
  Publique (Facebook, X, Instagram, YouTube, TikTok, LinkedIn) lus dans
  `app/config/social-links.ts` (source unique, partagée avec `AppFooter.vue` qui n'en affiche
  que trois ; adresses contrôlées par un test contre `server/data/liens.json`), trois liens
  secondaires (Sources et méthodologie, À propos, Contact).

### Section 04 : indicateurs et répartition hommes / femmes / enfants

- **Bloc d'ouverture** : trois indicateurs de la période choisie, sur une ligne dès 480 px
  (trois colonnes égales en dessous) — personnes (pictogramme groupe), embarcations
  (pictogramme pirogue), part de Sénégalais (drapeau). Le troisième n'apparaît que si le
  bulletin publie les nationalités. Les périodes tiennent sur **une ligne** à partir de
  1 280 px (`.obs-shore-periods`). Sous le lien vers la carte, une seule mention de source au
  format des figures : « Source : OIM · Avril–mai 2026 » (`departureSource`, lien vers la
  publication).
- **Pieds de figure alignés** : à partir de 1 280 px, deux figures d'une même ligne
  (`.obs-figrow`) ont leur pied (source, actions) à la même hauteur. Rien ne change en dessous.
- **`fig-hommes-femmes-enfants`**, deux lectures (`profileMode`, paramètre `profil`) :
  - **Répartition** (défaut) : la période choisie seulement, comme le graphique des
    nationalités — tableau et CSV ne portent alors que cette période ;
  - **Évolution** : toutes les périodes, barres empilées (`StackedBars.vue`).
- **Forme de la répartition : l'anneau** (`ShareDonut.vue` : total de la période au centre,
  pourcentages en légende). La grille de 100 silhouettes, livrée pour arbitrage, a été écartée
  le 13/12/2026 : `ShareGrid.vue`, `profileVariant` et le paramètre `hfe` sont supprimés (un
  ancien lien `?hfe=grille` affiche l'anneau).
- Règles : couleurs par rang (`MIGRATIONS_SERIES_COLORS`, même couleur pour une catégorie dans
  les trois graphiques) ; pourcentages de la source, tels quels ; **aucun effectif par
  catégorie** n'est calculé à partir d'un pourcentage arrondi.

### Section 05 : carte interactive

**Audit avant la passe du 13/12/2026** : SVG statique rendu serveur ; sélection au clic, au
toucher et au clavier (repères focalisables), survol réservé à la souris, panneau de détail,
plein écran, liens directs (`vue`, `periode`, `cumul`, `indicateur`, `lieu`). Pas de zoom ni de
déplacement, étiquettes décalées à la main, infobulle native du navigateur (`<title>` du SVG).

**Ce qui a été ajouté, sans changer le rendu cartographique** (mêmes fonds, couleurs,
frontières) :

- **Zoom et déplacement** : `d3-zoom` et `d3-selection`, **déclarés dans `package.json`**
  (`^3.0.0`, les versions déjà installées par `d3` ; types en `devDependencies`), importés **à la
  demande** dans `Map.vue` (`onMounted`, carte non `passive`) — le rendu serveur reste la vue
  d'ensemble et la carte d'ouverture ne le charge pas. Seul le **fond** est mis à l'échelle
  (`.obs-map-base`, traits en `non-scaling-stroke`) ; repères, cercles et libellés sont
  **reprojetés** et gardent leur taille : deux localités voisines s'écartent en zoomant.
- **Commandes** : boutons + / − / vue d'ensemble ; Ctrl ou ⌘ + molette ; glisser à la souris ;
  deux doigts au toucher ; clavier (`+`, `-`, `0`, flèches quand la carte est zoomée, Entrée ou
  Espace sur un repère). « Réinitialiser » efface la sélection **et** revient à la vue d'ensemble.
- **La carte intégrée ne retient jamais le défilement** : molette seule = page, un doigt =
  page (`touch-action: pan-y`). En plein écran et en mode présentation (`free`), molette et un
  seul doigt manipulent la carte (`touch-action: none`).
- **Zoom borné à la précision des données** (`MAX_ZOOM` dans `Map.vue`) : ×6 sur le littoral
  sénégalais (une unité de carte ≈ 0,9 km : un repère couvre encore ≈ 3 km), ×3 sur la route
  atlantique (des pays). **Ne pas relever ces bornes** sans données plus précises : un repère
  est le centre d'une localité.
- **Libellés sans collision** (`labels` dans `Map.vue`) : huit positions essayées autour de
  chaque repère, on garde celle qui recouvre le moins les autres repères, les libellés déjà
  posés et le bord du cadre ; recalculé à chaque pas de zoom. `PREFERRED` ne donne que le côté
  préféré. Deux cercles qui se recouvrent (Bakous / Bossinkang, à ≈ 4 km) : le plus petit est
  dessiné et cliquable au-dessus ; aucun repère n'est déplacé pour « faire de la place ».
- **Infobulles** (`.obs-map-tip`, dans `Explorer.vue`) : nom, personnes estimées, embarcations,
  période (et « position probable » le cas échéant) ; événement : lieu, titre, date ; route :
  pays, rôle. Souris et clavier seulement. Le `<title>` du SVG est supprimé (il affichait
  l'infobulle native) : le nom accessible passe par `aria-label`, la description par `<desc>`.
- **Synchronisation** : un clic dans le classement (ou une liste) sélectionne le repère,
  **centre la carte dessus** (zoom ×2,4 au moins) et l'entoure d'un anneau. Changer de période
  ou d'indicateur garde le zoom ; changer de vue revient au cadrage initial.
- **Période par défaut de la carte des départs : le cumul des bulletins** (`mapCumul` dans
  `index.vue`), à l'arrivée naturelle comme depuis le menu. Exceptions, toutes lues dans
  l'URL ou au clic : le bouton de la section 04 ouvre **la période choisie** (`showDepartures`) ;
  un lien partagé garde ses paramètres (`periode=…` ou `cumul=0|1`) ; une fiche d'événement
  ouvre la vue Événements sur cet événement. Un choix fait dans la page n'est jamais écrasé.
- **Cadrage initial** (`home` dans `Map.vue`) : la carte s'ouvre resserrée sur les repères
  affichés, au plus ×1,6 (`HOME_MAX`), marges comprises pour les cercles et les libellés ; en
  dessous de ×1,12 elle reste entière. Calcul pur, donc rendu serveur identique ; « vue
  d'ensemble » et « Réinitialiser » y reviennent (boutons désactivés quand on y est déjà) ; on
  peut toujours dézoomer jusqu'à la carte entière. Tant que l'utilisateur n'a pas bougé la
  carte, le cadrage suit le changement de période.
- **Zones denses** (`clearScale` dans `Map.vue`) : sélectionner un repère dont le cercle en
  recouvre d'autres rapproche la carte **juste assez** pour les détacher, dans la limite de
  `MAX_ZOOM` ; même calcul depuis le classement (avec le minimum ×2,4). Un repère isolé ne
  déclenche aucun zoom. Les coordonnées ne sont jamais modifiées : seule l'échelle change.
- **Surface des cercles proportionnelle à la valeur** : rayon = 30 × √(valeur / maximum)
  (plancher de 4, jamais atteint avec les données actuelles) — contrôlé par le script de bout
  en bout (r² / valeur constant).
- **Téléphone et tablette (< 1 024 px)** : barre des vues compacte (« Départs / Événements /
  Route ») **collée sous l'en-tête le temps de la section** (`position: sticky` dans le bloc de
  la carte) ; période et indicateur en listes déroulantes sur une ligne (< 640 px) ; bascule
  **Carte / Classement** (Liste, Pays selon la vue) ; titre intermédiaire de la figure masqué
  à l'écran sur la vue des départs (< 640 px, `compactTitle` de `Figure.vue` : il répète les deux
  listes ; il reste lu par les lecteurs d'écran et figure dans l'export PNG) ; synthèse en trois
  colonnes sur une ligne ; au toucher d'un repère, **fiche
  inférieure rétractable** (`.obs-detail.is-sheet` : l'essentiel, « Détails » pour le reste,
  croix pour fermer sans toucher au zoom ni aux filtres). La fiche ne flotte que tant que la
  carte est à l'écran (`IntersectionObserver`).
- **Synthèse** : période, personnes estimées, embarcations, localités de départ signalées —
  sans commentaire. La couverture géographique est dans le bloc dépliable **« Précision des
  localisations »** ; les réserves de méthode sont dans le panneau « Méthode » de la figure.
  Restent toujours visibles : le repère en pointillé et sa légende, « Localisation probable, à
  confirmer » dans le classement et sur la fiche.
- **Plein écran (≥ 1 024 px)** : tout tient dans la fenêtre à 1 366 × 768 et 1 920 × 1 080 ;
  la carte prend la hauteur disponible, seul le panneau défile s'il est plus long (cumul).
- **Mode présentation** : la figure de la carte est agrandie d'un cran de moins que les autres
  (`--obs-present-zoom`) pour tenir sans défilement ; le classement, plus long en cumul, défile
  dans son panneau ; la vue repart du cadrage initial.

### Conventions graphiques retenues

| Couleur | Variable | Rôle |
| --- | --- | --- |
| Bleu marine | `--obs-navy` | Identité (en-tête, pied de page) et synthèses majeures (ouverture, bilan humain, cartes Frontex) |
| Jaune sable | `--obs-sand` | Mise en évidence éditoriale : un chiffre ou une carte par bloc, pas plus |
| Turquoise | `--obs-accent`, `--obs-data-1`, `--obs-turquoise` (sur fond sombre) | Interactions (liens, boutons, focus) et visualisations |
| Sable clair | `--obs-sand-soft` | Fonds secondaires (ouverture de « Qui part du Sénégal ? ») |
| Blanc | `--obs-surface` | Espaces de lecture : texte, figures, tableaux |
| Gris | `--obs-ink-2`, `--obs-ink-3`, `--obs-data-unknown` | Informations secondaires ; `--obs-data-unknown` = valeur inconnue, et rien d'autre |

Règles : toute couleur passe par une variable `--obs-*` (aucune valeur écrite dans un
composant) ; un bloc sombre = classe `obs-dark` ; pas de rouge ni de vert porteurs de jugement ;
avant de créer une variante de composant, réutiliser `Figure`, `ColumnChart`, `BarRows`,
`StackedBars`, `TollShare`, `.obs-synth`, `.obs-sequence`.

## Lieux : référentiel géographique

`scripts/migrations/source/lieux.json` porte, pour chaque toponyme, la graphie du bulletin (clé),
le **nom normalisé**, région, département, commune, coordonnées de référence, source de la
géolocalisation (`osm` + `references[]`) et un **niveau de confiance** :

| Confiance | Sens | Rendu |
| --- | --- | --- |
| `elevee` | Localité identifiée sans ambiguïté, recoupée par au moins deux référentiels | Repère plein — « localisation confirmée » |
| `moyenne` | Graphie différente du bulletin, ou une seule source | Repère en pointillé — « localisation probable, à confirmer » |
| `faible` | Localité non identifiée | **Aucun repère** (`placement: suspendu`) ; reste dans le classement et dans le total |

Jamais de coordonnées sans référence (l'import et `build-map.mjs` refusent un lieu placé sans
`references` ou avec une confiance faible). Le repère est le **centre de la localité**, à usage
statistique : jamais une plage, un point d'embarquement, un itinéraire ou un suivi en temps réel.
`reperes` (même fichier) liste les localités des événements, selon les mêmes règles.

| Toponyme du bulletin | Décision (12/12/2026) |
| --- | --- |
| Dakar, Joal / Joal Fadiouth, Foundiougne, Bossinkang | Placés, confiance élevée |
| Diamniadio (îles du Saloum) | Village du delta (nœud OSM 3329032905), **pas** la commune proche de Dakar — confiance moyenne |
| Thiallane → **Thialane** | Île de la commune de Bassoul, dép. de Foundiougne, Fatick (OSM 3329034511, Wikidata Q3528001, GeoNames 2244518) — moyenne (graphie à confirmer) |
| Bakouss → **Bakous** | Hameau de Toubacouta, dép. de Foundiougne (OSM 3329032272 seulement), à ~4 km de Bossinkang — moyenne |
| Niafourang → **Niafarang** | Kataba 1, dép. de Bignona, Ziguinchor (OSM 2386189382, Wikidata Q3339418 dont « Niafourang » est un alias, GeoNames 2247319) — élevée |
| Repères d'événements | Saint-Louis, Bargny, Yenne, Fass Boye : élevée ; Lompoul, Mboro-sur-Mer : moyenne |

**Couverture géographique** (`placesCoverage`) : « X personnes représentées sur la carte sur Y
recensées » ; le total inclut toujours les lieux non placés. **Cumul** (`buildPlacesCumul`) :
somme des bulletins aux périodes disjointes et de même méthode (3 bulletins, 2 343 personnes,
15 embarcations) — ni total annuel, ni total des départs.

Relations préparées : la fiche d'une localité liste les événements dont `lieu.cle` ou
`lieu.nom` correspond, et les portraits dont `departLieu` correspond (aucun rapprochement par
date). Les articles se rattacheront par une étiquette de localité quand la rédaction en posera.

## Les visages du drame (portraits)

Règles **non négociables** (brief V2) : import uniquement depuis un lot éditorial autorisé ;
**aucune collecte sur les réseaux sociaux** ; ne livrer au navigateur que les champs publics
validés ; contacts des familles, preuves d'accord et notes de travail **hors du dépôt, du HTML
et des exports** ; **aucune fiche identifiable de mineur** ; pas de formulaire de signalement.

- **Trois jeux strictement séparés** : données de **travail** (fichier de relecture interne,
  hors dépôt), données **validées** (`portraits.json`, liste blanche), données de
  **démonstration** (`test/fixtures/`, développement seulement).
- **Préparer** : `npm run migrations:portraits:preparer -- <fichier de travail> <sortie>` lit
  le fichier de relecture (52 signalements au 12/12/2026, tous « Non publiable ») et écrit un
  lot **à valider** au format du modèle. Le script **refuse d'écrire dans le dépôt**. Rien n'y
  est publiable : `validation = a-valider`, `nom_public`, `statut` et `accord_diffusion` vides
  (une ancienne publication ne dit rien de la situation actuelle), nom relevé relégué en
  colonne `travail_…`, mineur ou personne sans nom vidés de toute identité, aucune adresse de
  réseau social reprise comme source.
- **Valider** : le journaliste partenaire complète le lot (colonnes de
  `scripts/migrations/source/modele-portraits.csv`) et le transmet hors dépôt.
  `npm run migrations:portraits -- <lot.csv>` écrit `portraits.json`.
- `toPublicPortraits()` est une **liste blanche** : toute colonne inconnue (dont `travail_…`)
  est ignorée. Une fiche n'est publiée que si `validation = publie`, `accord_diffusion = oui`,
  `mineur = non` (vide = écartée), `suspendu ≠ oui`, avec nom public, statut et date de
  validation. Statuts : `disparu`, `decede`, `retrouve` = situation **vérifiée**, avec
  `dernieres_nouvelles` obligatoire ; `signale` = **signalement daté repris tel quel**, avec
  `signalement` obligatoire (mois, « octobre 2024 ») — toujours affiché « Signalé sans
  nouvelles en <mois> », jamais comme la situation d'aujourd'hui. Le **récit est facultatif** :
  sans récit, la fiche ne montre que les faits (aucun texte n'est rédigé pour la remplir).
  Photo sans crédit = pas de photo.
- **Premier lot publié (13/12/2026) : 24 fiches**, sur décision de la rédaction — fiches avec
  photographie rattachée explicitement, statut `signale`, sans récit, mention du partenaire
  activée. Lot et script de construction **hors dépôt**
  (`../observatoire-migrations-prive/lot-portraits-valides.csv`, `construire-lot-valide.ts`).
  Restent hors du lot (`lot-portraits-en-attente.csv`) : mineur et enfant mentionné, retraits
  à vérifier, homonymes, fiches sans photo, et **fiches sans âge renseigné** (majorité à
  confirmer avant toute publication).
- **Tableau de bord** : huit portraits au plus, sans filtre. **Annuaire** `/migrations/visages` :
  introduction, encadré « Une rubrique, pas un bilan » (la galerie n'est **jamais** présentée
  comme une liste des personnes disparues), recherche par nom, filtres année / localité /
  situation, affichage progressif (24 par 24), date de dernière actualisation, lien de
  correction ou de retrait. Les fiches restent en `noindex` même après le lancement.
- **Fiche** `/migrations/visages/<slug>` : slug = colonne `slug` ou nom public (homonymes
  distingués par l'identifiant). Un slug non publié répond **404**. Champs : photo créditée,
  nom, âge au signalement, localité d'origine, date et lieu du départ, dernières nouvelles,
  situation vérifiée, récit, chronologie, liens (témoignages vidéo, reportages, publications
  d'origine, articles), événement lié, date de vérification, demande de correction/retrait.
- **Retrait rapide** : `suspendu = oui` (ou ligne supprimée) puis réimport ; en urgence,
  `-- --vider`. Les photos vont dans `public/migrations-media/portraits/` (les retirer aussi).
- « Demander une correction ou un retrait » mène à la page `/contact` existante.
- **Mention du journaliste partenaire et de l'initiative #PortésDisparus** : le texte est prêt
  (annuaire et fiches) mais n'est rendu que si `attribution.active` vaut `true`
  (`npm run migrations:portraits -- <lot.csv> --attribution oui`). À activer **après son accord**.

## Aperçu local des contenus à venir

`http://localhost:3000/migrations?demo=1` (et `/migrations/visages?demo=1`) charge des **fiches fictives**
(`test/fixtures/migrations/demo.ts`) : neuf portraits aux récits réalistes mais déclarés fictifs
dès leur première ligne, nommés « Prénom I. (fiche fictive) », une image fictive sur deux
(dessin abstrait), quatre événements fictifs, les emplacements photo attendus et un bandeau
« Mode démonstration ». Le paramètre suit les liens vers les fiches. Tout est gardé par
`import.meta.dev` : ni le module ni le bandeau n'existent dans le build de production.

## Prévisualisation privée des portraits (développement local)

`npm run migrations:preview-private` lance le serveur de développement (127.0.0.1:3000, PWA
désactivée) avec les **fiches en cours de validation**, dans les vrais composants : quatre
portraits sur le tableau de bord, la galerie sur `/migrations/visages`, les fiches.

- **Source** : dossier privé **hors dépôt** (`../observatoire-migrations-prive` par défaut, ou
  `MIGRATIONS_PRIVATE_DIR`) — `signalements-relecture-interne.csv`, `portraits/inventaire.csv`,
  `portraits/medias/`. Lu à chaque requête, jamais copié, jamais modifié.
- **Isolement** : `modules/migrations-private-preview/` n'agit que si `nuxt dev` **et**
  `MIGRATIONS_PRIVATE_PREVIEW=1`. Ses deux adresses (`/__migrations-prive/…`) sont des
  gestionnaires du serveur de développement : absentes de `.output`, réservées à une requête
  locale, sans cache. Côté page, tout passe par `useMigrationsPrivate()` sous `import.meta.dev`.
- **Ce qui est montré** : uniquement les champs du fichier de relecture (nom relevé, âge,
  départ rapporté, dernier contact, repère), les liens vers les publications d'origine (jamais
  un miroir) et la photo si son rattachement est « explicite » dans l'inventaire. Aucun récit
  n'est rédigé ; la situation vaut partout « à vérifier » (`a-verifier`, valeur refusée par
  `toPublicPortraits`).
- **Ce qui est écarté** : mineurs et fiches mentionnant un enfant, fiches signalées pour un
  éventuel retrait, images non attribuées, photos des fiches d'homonymes.
- `?demo=1` reprend la main sur ce mode (données fictives).

## Layout, navigation, thème

- `definePageMeta({ layout: 'migrations', colorMode: 'light' })` : habillage propre, page
  **forcée en clair**. Pas de sélecteur de thème.
- **Identité hybride** : bleu nuit `#071D2B` (en-tête, ouverture, séquence du bilan humain,
  explorateur), pétrole `#103747`, accents turquoise `#52D6C1` et sable `#EBC77D` sur sombre ;
  blanc `#FFFFFF` et encre `#102532` pour l'analyse, turquoise foncé `#0B6B60` comme couleur
  d'interface sur blanc. **Toutes les couleurs sont des variables `--obs-*`** (bas du layout).
  Un bloc sombre = la classe `obs-dark`, qui redéfinit les mêmes variables : aucun composant
  n'a de variante sombre à coder.
- Titre principal en serif **du système** (aucune police chargée) ; sans-serif ailleurs ;
  chiffres tabulaires (`obs-num`).
- En-tête compact collant, identique sur les quatre routes : identité, Tableau de bord,
  **Explorer** (menu déroulant vers `#arrivees`, `#bilan-humain`, `#profils`, `#carte` ; bouton
  `aria-expanded`, Échap referme et rend le focus), Actualités, Les visages du drame,
  Ressources, « Mode présentation », lien Vie-Publique.sn. L'entrée allumée suit la page **et**
  la section en cours. Téléphone : **une seule barre** (rubrique en cours + « Menu ») ; le menu
  liste d'abord le sommaire de la page, puis les autres pages ; au choix d'une rubrique,
  fermeture puis focus sur le titre.
- **`NavLink.vue`** : ancre native si la cible est sur la page en cours, vrai `NuxtLink` sinon
  (`/migrations/ressources#sources`). Le défilement vers l'ancre et la **restauration de la
  position au retour arrière** sont ceux de Nuxt par défaut : ne pas ajouter de
  `scrollBehavior` propre.
- Pages secondaires : bandeau compact `PageBand.vue` (fil d'Ariane, unique `<h1>`, navigation
  d'ancres). ⚠️ `app.vue` impose `nav ul li a span { text-transform: capitalize }` à tout le
  site : le layout l'annule pour la section.
- Sommaire latéral collant **après** l'ouverture (`Sommaire.vue`, sections en `prop`).
- Section active = dernière section dont le haut a passé le repère sous l'en-tête
  (`useMigrationsSectionSpy`). C'est la position où une ancre amène le titre : fragment et
  rubrique allumée concordent. **Rien n'est écrit dans l'historique.**
- Filtres **locaux** : état lu dans `route.query` au setup, jamais poussé dans l'URL au clic.
- **Une seule carte** (`Map.vue`), deux vues pré-projetées, SVG rendu serveur : aucun moteur,
  aucune tuile. Zoom et déplacement par `d3-zoom` chargé à la demande, sans jamais retenir le
  défilement de la page (détail : « Section 05 : carte interactive »). Survol réservé à la
  souris ; toucher = sélection ; clavier = repères focalisables.
- **Pied de figure** (`Figure.vue`) : « Organisme · période | Source | Méthode | Données | CSV |
  PNG | Partager ». Détail dépliable ; document d'origine à deux actions au plus. Le panneau
  « Méthode » renvoie à la question concernée de Ressources (`method="<id>"`,
  `#methode-<id>`) et au catalogue des sources.
- **Export PNG** : `html-to-image`, chargé à la demande. Les styles SVG sont figés le temps de
  l'export (sinon les graphiques sortent noirs). Image = figure sans boutons + ligne de
  signature (unité, source, Observatoire).
- **Mode présentation** (`Presenter.vue`) : la figure de la page est mise au premier plan par
  CSS (pas de copie) ; Précédent / Suivant, flèches, Échap. La page continue reste intacte.
- **Mode présentation** : bouton « Plein écran » (API Fullscreen, absent sur iPhone), figure
  agrandie ×1,2 au-delà de 1 280 px, notifications de mise à jour et outils de développement
  masqués (règles limitées à `html.theme-migrations`).
- **Carte en plein écran** : classe `obs-fullscreen` sur `<html>`, sortie par Échap ; gestes
  libres sur la carte, mise en page sans défilement sur un écran 16:9.
- **Symbole** (`Logo.vue`) : dessin original (cercle, deux lignes de houle, arc qui s'élève).
- **Photos** (`Photo.vue`) : image adaptative, chargée à la demande, légende, crédit, source,
  texte alternatif. **Aucune photo n'est affichée à ce jour** : pas de photo du littoral dans
  le projet. Voir « Photos attendues ».
- Les styles partagés entre pages (`obs-chip`, `obs-tag`, `obs-input`, `obs-filters`,
  `obs-cta`, `obs-empty`, `obs-touch`…) vivent dans le layout, pas dans les pages.
- **Indexation** : décidée par `migrationsRobots()` (`shared/migrations-seo.ts`), appliquée par
  `useMigrationsRobots()` dans le layout (balise et en-tête). `MIGRATIONS_INDEXABLE` vaut
  `true` depuis le 16/12/2026 ; détail dans « Référencement, données structurées et mesure
  d'audience ».
- **Tactile** : filtres, actions de figure et champs à 44 px de haut (`pointer: coarse`).

### Photos

Aucune image générée ; aucune photo de victime ou de famille sans validation éditoriale ;
aucune photo d'un autre fait présentée comme documentaire.

**En place (V2.3)** — photographies du littoral sous licence libre (Wikimedia Commons), crédit,
licence et lien vers la page d'origine affichés sous chaque image :

| Emplacement | Fichier (`public/migrations-media/…`) | Sujet | Auteur, licence |
| --- | --- | --- | --- |
| `photos.json` → `bilan-humain` | `photos/lompoul-pirogues-ocean.jpg` | Pirogues face à l'Atlantique, Lompoul, 2019 | Kateryna Serdiuk, CC BY-SA 4.0 |
| `photos.json` → `profils` | `photos/kayar-pirogues-mouillage.jpg` | Pirogues au mouillage devant Kayar, 2022 | Sahm.diop, CC BY-SA 4.0 |
| `photos.json` → `visages` (tant qu'aucun portrait n'est publié) | `photos/saint-louis-guet-ndar.jpg` | Guet Ndar, Saint-Louis, 2022 | Ibfal, CC BY-SA 4.0 |
| `photos.json` → `chronologie` (`/migrations/evenements`) | `photos/kayar-vue-aerienne.jpg` | Plage et quai de pêche de Kayar, 2024 | Ibrahima khalilpro diop, CC BY-SA 4.0 |
| Événement EVT-007 (illustration) | `evenements/saint-louis-langue-de-barbarie.jpg` | Embouchure du fleuve, Langue de Barbarie | 6artphotographie, CC BY-SA 4.0 |
| Événement EVT-004 (illustration) | `evenements/lompoul-plage.jpg` | Plage de Lompoul, 2022 | Desiper, CC BY-SA 4.0 |
| Événement EVT-002 (illustration) | `evenements/mboro-sur-mer-pirogues.jpg` | Pirogues à Mboro, 2020 | Patrice78500, CC BY-SA 4.0 |
| Événement EVT-006 (illustration) | `evenements/pirogues-plage-senegal.jpg` | Pirogues de pêche sur une plage | Image reprise d'un article de la BBC — **auteur et licence à établir** |
| Événements EVT-003 et EVT-001 (illustration) | `evenements/fass-boye-pirogues.jpg` | Pirogues de pêche à Fass Boye, 2023 | Image reprise d'un article de Ouest-France — **auteur et licence à établir** |
| Événement EVT-005 (illustration) | `evenements/toubab-dialaw-plage.jpg` | Toubab Dialaw, village **voisin** de Yenne (dit dans la légende) | Christian Pirkl, CC BY-SA 4.0 |
| `photos.json` → `logos.frontex` | `logos/frontex.png` | Logo textuel de Frontex | Domaine public, marque déposée |

Chaque photo de `photos/` a une variante `-900.jpg` pour les téléphones (`srcset` posé par
`Photo.vue`). Les sept photos d'événement portent `photo_illustration = oui`.

**À régulariser** : les photos de Fass Boye (EVT-001, EVT-003) et de l'événement de Bargny
(EVT-006) viennent d'articles de presse (Ouest-France, BBC) — auteur, licence et lien de
l'article à établir, ou photo à remplacer. **À fournir** : logos de l'OIM, du CILMI, du HCR, de
Caminando Fronteras et du ministère espagnol de l'Intérieur (licence à confirmer auprès de
chaque organisme : le catalogue affiche leur nom) ; couvertures des articles (Directus,
`cover_image`) ; photos de presse des événements, avec autorisation ; portraits (800 × 1 000 px,
4:5), fournis et autorisés par les familles.

**Portraits** : les photographies repérées dans les publications d'origine sont rangées dans un
dossier **privé, hors dépôt**, avec inventaire et page de relecture locale. Aucune n'est
validée ni autorisée : aucune ne va dans `public/` ni dans le build.

Image de partage : `MIGRATIONS_SHARE_IMAGE` (`public/migrations-media/partage/`), 1 200 × 630.
JPEG ou WebP, crédit et texte alternatif obligatoires.

## Journal des décisions

> À compléter à chaque décision prise en cours de route (date, décision, raison). C'est ce qui
> permet à une nouvelle session de reprendre sans rouvrir les débats tranchés.

| Date | Décision | Raison |
| --- | --- | --- |
| 12/12/2026 | Section sur le site existant, avec son propre layout (ni menu ni pied de page du site) | Pas de nouveau domaine ni d'iframe ; l'habillage du site a été déplacé dans les layouts pour le permettre |
| 12/12/2026 | Une seule page longue, sans sous-pages (la page « méthodologie » de la maquette a été supprimée) | Brief V1 : tout se lit au défilement, méthode et sources en section `#sources` |
| 12/12/2026 | Blanc intégral, forcé en clair, vert `#174C3B` seule couleur d'interface ; polices système | Brief V1 ; remplace le premier thème bleu encre / titres serif de la maquette |
| 12/12/2026 | Chiffres lus dans l'annexe du brief, pas dans le classeur en direct | Le classeur n'est lisible que par extraits via Drive et contient des liens et contacts internes |
| 12/12/2026 | Graphiques en HTML/CSS et carte en SVG pré-projeté, sans bibliothèque | Rendu serveur complet, page légère, aucune capture du défilement |
| 12/12/2026 | Contenus Directus « liés » = sujet dans le **titre** (pas de recherche plein texte) | Éviter les communiqués qui citent le mot en passant |
| 12/12/2026 | HCR cité dans l'encadré mais absent du répertoire des sources | Aucun de ses chiffres n'est repris (il reprend Frontex) |
| 12/12/2026 | Fenêtre de consentement aux notifications masquée sur `/migrations` | La page se lit en présentation ; décision prise par défaut, à confirmer |
| 12/12/2026 | Pas de logo, de photo ni de partenaire affichés | Aucun élément validé dans le dépôt ; signature typographique en attendant |
| 12/12/2026 | Lien de test depuis `/dashboard` (page interne en noindex), aucune entrée sur l'accueil | Phase de test |
| 12/12/2026 | **V2** : identité bleu océan + blanc, variables `--obs-*` et classe `obs-dark` | Brief V2 ; remplace le « blanc intégral, vert `#174C3B` » de la V1 |
| 12/12/2026 | Sommaire latéral déplacé du layout vers la page ; en-tête collant | L'ouverture doit être pleine largeur, sans menu latéral |
| 12/12/2026 | Section active par écoute du défilement (plus d'`IntersectionObserver`) | La V1 allumait « Profils » sur un lien `#arrivees` |
| 12/12/2026 | Une seule période pour `#profils` et la carte des départs | Une seule vérité locale ; le lien partagé reste simple |
| 12/12/2026 | Courbe Frontex : 3 dernières années ; matrice : 4, historique 2009 → sur demande | Octobre 2023 (9 075) écraserait la courbe ; il reste lisible dans la matrice |
| 12/12/2026 | Total déc. 2025–janv. 2026 (712 personnes, 5 embarcations) = somme des lieux de la carte | Le bulletin n'a pas de total dans le classeur ; mention explicite dans « Méthode » |
| 12/12/2026 | Trois toponymes suspendus plutôt que placés par approximation | Brief V2 : pas de coordonnées inventées |
| 12/12/2026 | Portraits et événements en fichiers locaux vides + adaptateurs en liste blanche ; aucune collection créée | Brief V2 : ne pas modifier Directus en production ; schéma proposé à part |
| 12/12/2026 | Aperçu des composants par `?demo=1`, en développement seulement | Montrer galerie et chronologie sans aucune donnée réelle ni fiche publique fictive |
| 12/12/2026 | Fass Boye et Bargny : aucune mention sur la page | Pistes à retrouver dans des contenus validés ; aucun récit créé depuis un nom |
| 12/12/2026 | « Autres routes » en bleu-vert clair hachuré, pas en gris | Le gris est réservé à la donnée inconnue |
| 12/12/2026 | Dépendance ajoutée : `html-to-image` | Export PNG demandé ; chargée seulement au clic |
| 13/12/2026 | **V2.1** : Thialane, Bakous et Niafarang **placés** avec un niveau de confiance (remplace « trois toponymes suspendus ») | Recherche OSM / Wikidata / GeoNames ; l'incertitude est montrée (pointillé, libellé) au lieu d'un retrait de la carte |
| 13/12/2026 | Sept événements publiés localement alors que le classeur les marque « Brouillon » | Brief V2.1 : intégrer les premiers contenus documentés après vérification des sources (11 adresses sur 15 lues). **À confirmer par la rédaction avant mise en ligne** |
| 13/12/2026 | Bargny : chiffres de la mairie (395 / 171 / 224) en « provisoire », décès « inconnu » ; « Nouadhibou » et « 43 » (Lompoul) non repris | Non confirmés par les autres autorités, ou introuvables dans les sources lues |
| 13/12/2026 | Fass Boye (déc. 2025) : lieu de **résidence**, pas de départ | L'APS situe le départ sur les côtes gambiennes |
| 13/12/2026 | Fiche de portrait = vraie page (`/migrations/visages/<slug>`), plus de fenêtre modale | Adresse partageable, retour arrière fiable sur téléphone et dans les navigateurs intégrés |
| 13/12/2026 | Les 52 fiches de travail ne sont ni importées ni copiées ; lot pré-rempli généré **hors dépôt** | Toutes « Non publiable » ; validation et accord des familles requis |
| 13/12/2026 | Mention d'Ayoba Faye codée mais inactive (`attribution.active: false`) | À activer après validation du partenaire |
| 13/12/2026 | Articles liés : étiquette `migrations` du champ `tags` de `news`, lue en deux temps | Aucune collection créée ; `tags` est un champ JSON que Directus ne filtre pas (`_contains` refusé) |
| 13/12/2026 | Rapports : « Consulter » seulement si le document a été récupéré (`recupere`) ; couvertures réelles pour Caminando Fronteras 2023–2026 | Les PDF de l'OIM et du ministère espagnol répondent 403 hors navigateur : seule la page d'origine est proposée |
| 13/12/2026 | Les documents ne sont pas réhébergés ; pas de bouton « Télécharger » distinct | Le bouton ouvre le fichier de l'éditeur ; un second bouton identique serait trompeur |
| 13/12/2026 | Pas de taux de létalité ni de sélecteur de thème, bien que le cahier des charges les évoque | Contraires aux règles de lecture (aucun taux) et à l'identité validée (V2) |
| 13/12/2026 | Images servies depuis `public/migrations-media/` | Un dossier `public/migrations/` masque la route `/migrations` |
| 13/12/2026 | Sigles : bouton + bulle (survol, clic, clavier) au lieu de `<abbr title>` | Lisible au toucher |
| 13/12/2026 | **V2.2** : trois pages générales + fiches (remplace « une seule page longue, sans sous-pages ») | Page principale trop longue, surtout sur téléphone ; le tableau de bord reste centré sur les données |
| 13/12/2026 | `/migrations/actualites` non créée ; « Actualités » mène à `#actualites` | Brief V2.2 : route prévue pour une itération ultérieure |
| 13/12/2026 | **V2.3** : textes explicatifs réduits, précisions déplacées vers la méthodologie ; filets fins à la place des séparateurs épais | Brief V2.3 : comprendre sur le tableau de bord, vérifier sur Ressources |
| 13/12/2026 | Les sept événements repassent en `brouillon` ; brouillons visibles en développement seulement | Brief V2.3 : respecter le statut éditorial ; rien n'est publié sans validation |
| 13/12/2026 | Les sept événements passent en `publie` ; mention « Photo d’illustration » ajoutée aux aperçus de la chronologie | Validation de la rédaction ; une photo du lieu ne doit jamais passer pour une photo du fait |
| 13/12/2026 | Périodes statistiques centralisées (`shared/migrations-periods.ts`) : bilan annuel affiché par son année de référence, type de publication déclaré par source | Alléger l'affichage sans perdre la période exacte ni présenter un bilan arrêté au 15 décembre comme une année civile |
| 13/12/2026 | Nouveau nom « Observatoire des migrations irrégulières », H1 « Le drame migratoire sur la route des Canaries », nouvelle accroche, titre et description SEO du tableau de bord ; image de partage refaite | Positionnement éditorial retenu ; le nom n'enferme pas la plateforme dans la seule route atlantique |
| 13/12/2026 | Second bouton de l'ouverture : « Découvrir les visages du drame » → `/migrations/visages` (à la place de « Voir les départs au Sénégal ») | Les portraits sont publiés : une entrée statistique et une entrée humaine |
| 13/12/2026 | Mention « Photo d’illustration » retirée des vignettes de la chronologie ; conservée sur chaque fiche d'événement, avec légende et crédit | Arbitrage de la rédaction : répétée sous chaque vignette, elle alourdissait la liste |
| 13/12/2026 | Carte : ordre des vues Départs → Événements → Route, « Départs au Sénégal » par défaut ; section 05 renommée « La carte des départs et des événements » ; figure de la route renommée « La route atlantique vers les Canaries » | La carte des départs est l'entrée la plus riche ; les identifiants d'URL (`vue=…`, `#carte`) ne changent pas |
| 13/12/2026 | Carte interactive par `d3-zoom` chargé à la demande, plutôt qu'un moteur cartographique (MapLibre, Leaflet) | Garde le rendu SVG maison et le rendu serveur ; aucune dépendance nouvelle ; le défilement de la page n'est jamais capturé |
| 13/12/2026 | Zoom limité à ×6 (littoral) et ×3 (route) ; aucun repère déplacé pour éviter un chevauchement | Les positions sont des centres de localité à usage statistique : pas de précision artificielle |
| 13/12/2026 | Panneaux de la carte : synthèse en trois valeurs, couverture dans « Précision des localisations », réserves dans « Méthode » | Alléger la lecture, surtout sur téléphone, sans retirer l'accès aux précisions |
| 13/12/2026 | Hommes / femmes / enfants : « Répartition » (période choisie) par défaut, « Évolution » en second ; anneau et grille de silhouettes livrés tous deux pour arbitrage | Même lecture que le graphique des nationalités ; choix de forme laissé à la rédaction |
| 13/12/2026 | Répartition hommes / femmes / enfants : **anneau retenu**, grille de silhouettes supprimée du code (`ShareGrid.vue`, `hfe`) ; captures de la grille conservées dans les livrables | Arbitrage de la rédaction |
| 13/12/2026 | Carte des départs : cumul des bulletins par défaut, cadrage initial resserré (≤ ×1,6), zoom automatique sur les zones denses, bornes de zoom inchangées | Montrer d'emblée toutes les localités connues ; rendre lisibles les repères voisins du Saloum sans déplacer aucun point |
| 13/12/2026 | `d3-zoom` et `d3-selection` déclarés explicitement (mêmes versions que celles apportées par `d3`) | Ne plus dépendre d'une dépendance transitive |
| 13/12/2026 | « de Sénégalais » remplace « de ressortissants sénégalais » ; trois indicateurs sur une ligne | Demande de la rédaction |
| 13/12/2026 | Arbitrages de finition : synthèse Frontex en variante B (la A et `?synthese=b` sont supprimés), graphique Frontex plus haut sur téléphone avec graduations entières, « Observatoire » toujours visible dans l'en-tête, six réseaux sociaux au pied de page, conventions graphiques formalisées | Retour de validation de la direction artistique |
| 13/12/2026 | Finition visuelle : pictogrammes d'indicateurs, drapeaux des nationalités, synthèse Frontex sur fond marine (variante A), menu mobile à trois barres, pied de page allégé avec réseaux sociaux | Repères de lecture et hiérarchie, sans toucher aux données ni à l'architecture |
| 13/12/2026 | Pas de bascule Personnes / Embarcations sur le graphique annuel | Les embarcations ne sont publiées que pour janvier–novembre 2025 et 2026 : elles ont leur propre graphique à date égale |
| 13/12/2026 | Zéro d'octobre 2026 (Frontex) recontrôlé dans le classeur du 2 décembre 2026 : la cellule vaut bien 0, mais **toutes** les nationalités des routes ouest-africaine et de Méditerranée occidentale sont à 0 ce mois-là (2 064 et 2 404 en septembre), les autres routes étant renseignées | Très probablement un mois non encore transmis par l'Espagne, pas un zéro observé |
| 13/12/2026 | **Octobre 2026 (Frontex) = « à confirmer »** : série arrêtée à septembre 2026 (« Janvier – septembre 2026 · Provisoire », total 1 961 inchangé), aucun point en octobre ; communiqué Frontex du 13/11/2026 ajouté au catalogue (`FRONTEX-CP`) | Le communiqué fait état d'environ 5 100 détections sur la route ouest-africaine en octobre (toutes nationalités, données préliminaires) : il contredit les zéros du fichier. **Aucun chiffre sénégalais n'en est déduit.** À réexaminer au prochain rafraîchissement du fichier |
| 13/12/2026 | Titres `<title>` raccourcis et signés « \| Vie Publique » (`MIGRATIONS_TITLE_TEMPLATE`) ; le nom complet de l'Observatoire reste dans l'interface | Titres trop longs avec le nom complet en suffixe |
| 13/12/2026 | Chaque figure est nommée par son titre (`aria-labelledby`, sous-titre en `aria-describedby`) ; le titre reste un paragraphe de `figcaption`, pas un titre de plan | Un contrôle navigateur cherchait un `h3`/`h4` : le titre n'en est pas un, et la figure n'avait pour nom que la légende entière |
| 13/12/2026 | Frontex 2026 affiché comme total provisoire, sans évolution | Le zéro d'octobre 2026 figure dans le jeu de données (voir ligne précédente) ; une année partielle ne se compare pas à une année entière |
| 13/12/2026 | Fiche d'événement en `Article` (JSON-LD), jamais `Event` | Un naufrage n'est pas un « événement » au sens de schema.org |
| 13/12/2026 | Photos du littoral : uniquement des fichiers sous licence libre, crédit + licence affichés ; « Photo d'illustration » sur les fiches d'événement | Aucune photo d'un autre fait présentée comme documentaire |
| 13/12/2026 | Photos de portraits récupérées dans un dossier **hors dépôt**, avec inventaire ; aucune dans `public/` | Non validées, autorisations à obtenir |
| 13/12/2026 | Statut `signale` (« Signalé sans nouvelles en <mois> ») et récit facultatif ; premier lot de 24 portraits publié avec photos | Validation déclarée par la rédaction ; la situation actuelle n'étant pas vérifiée, seul le signalement daté est affirmé ; aucun récit inventé |
| 13/12/2026 | Section 03 en trois niveaux : dernier bilan documenté en ouverture, colonnes annuelles de la route des Canaries, part de cette route par bilan ; figure « Bilan provisoire 2026 » supprimée | Une question par graphique ; les données 2026 restent dans la répartition, le tableau et le CSV, jamais dans la série annuelle |
| 13/12/2026 | Anciennes ancres redirigées côté client | Un fragment d'URL n'est pas transmis au serveur : pas de 301 possible |
| 13/12/2026 | Données découpées en `bibliotheque.json` et `portraits-index.json` ; liens entre pages préchargés à l'interaction seulement | Ne pas embarquer la bibliothèque ni les récits dans le tableau de bord |
| 13/12/2026 | Un seul bouton de fichier par document (« Consulter ou télécharger le PDF »), et seulement s'il a été récupéré | Les fichiers restent chez l'éditeur ; deux boutons vers la même adresse seraient trompeurs |
| 13/12/2026 | Date de publication et fréquence affichées seulement si attestées (`null` sinon) ; méthodologie sans procédure ni rythme d'actualisation promis | Brief V2.2 : ne rien inventer |
| 13/12/2026 | Bloc « Récits de terrain » (vide) non repris sur Ressources | Aucun contenu validé ; pas d'emplacement vide |
| 13/12/2026 | `?fiche=<id>` redirige vers l'annuaire, plus vers la fiche | Le tableau de bord ne charge plus les fiches complètes |
| 13/12/2026 | Tableau de données et lien CSV des figures produits à la demande | Ils représentaient ≈ 180 Ko du HTML du tableau de bord |
| 14/12/2026 | Ouverture : la variante B devient la version unique ; ancienne ouverture, paramètres `?hero` et `?tablette` et disposition tablette en deux colonnes supprimés | Validée après essai en ligne ; tablette en composition verticale réduite, deux colonnes à partir de 1 024 px |
| 14/12/2026 | Navigation complète de l'en-tête à partir de 1 100 px (menu à trois barres en dessous), sur toutes les pages de la section | À 1 024 px, avec une barre de défilement classique, « Tableau de bord » touchait « Observatoire » (4 px) |
| 14/12/2026 | Chiffres clés : période de chaque indicateur sur sa propre ligne, en blanc ; sous 375 px, bouton « 2026 » seul et rappel « 2026 : données provisoires » près de la date | Distinguer les arrivées (janvier – novembre) du bilan humain (janvier – mai) ; 2023 passait seul à la ligne à 320 px |
| 15/12/2026 | Bandeau des visages après les chiffres clés, à l'essai ; grille des portraits alignée par rangées communes | Retour du journaliste partenaire : visibilité des visages dès l'accueil ; les noms sur deux lignes décalaient les précisions des cartes voisines |
| 16/12/2026 | Bandeau validé : prénoms et âges, fond sable clair, titre « Les visages du drame », lien « Découvrir leurs histoires », répartition ≈ 30 / 70 sur ordinateur ; variante sans prénoms, autres fonds et paramètres `?bandeau` / `?fond` supprimés | Arbitrage après essai ; le titre ne rattache plus les portraits aux chiffres de la période affichée |
| 16/12/2026 | Carte de l'ouverture : masques simples sans `mask-composite`, cadre en longueurs explicites, repli `vh` ; mode de compatibilité `?compat=1` / `?compat=2` et image de secours ; contrôle visuel `migrations:carte-verifier` | Carte presque invisible en direct le 15/12 (Chrome < 120 : masque mal préfixé) ; carte absente sur Safari ordinateur |
| 16/12/2026 | Référencement ouvert : tableau de bord, Ressources, chronologie et fiches d'événement indexables sur l'hôte public de production ; annuaire et fiches de portrait en `noindex`, hors sitemap ; photos de portrait en `X-Robots-Tag: noindex`, noms hors extraits (`data-nosnippet`) | Lancement public du 21/12/2026 ; personnes privées protégées en attendant l'arbitrage éditorial |
| 16/12/2026 | Données structurées : Vie Publique `publisher`, jamais `creator` ; ni licence ni fichier à télécharger déclarés | Ne pas s'attribuer les données de tiers, ne rien inventer |
| 16/12/2026 | Performance : vignettes et variantes d'images produites par script ; hydratation différée, mutualisation des tracés SVG et report supplémentaire de `gtag.js` étudiés et écartés (mesures dans la doc) | Gain réel sur la chronologie (2,2 Mo → 0,6 Mo) ; gains marginaux ou risque sur la carte pour le reste |

## Bandeau « Les visages du drame », après les chiffres clés (validé le 16/12/2026)

Retour du journaliste partenaire : donner de la visibilité aux visages dès l'accueil.
`FacesBand.vue`, entre l'ouverture et la section 02, sur **fond sable clair** (transition
entre l'ouverture marine et le contenu blanc) : titre « Les visages du drame », quatre
photographies avec **prénom et âge**, qui mènent chacune à sa fiche, lien « Découvrir leurs
histoires » vers l'annuaire. Ni paragraphe, ni carte, ni ombre, ni défilement automatique. La
section 07 et la page des portraits sont inchangées. Le bandeau n'est pas une section (pas
d'entrée au sommaire, pas d'ancre publique) ni une figure : le mode présentation l'ignore.

Forme unique : la variante sans prénoms, les fonds blanc et marine et les paramètres
`?bandeau` / `?fond` essayés le 15/12 sont supprimés (captures comparatives hors dépôt,
`tmp/captures-migrations/bandeau-visages/`).

- **Aucun rattachement aux statistiques** : le bandeau ne dépend pas de l'année choisie dans
  les chiffres clés et n'écrit ni période, ni chiffre, ni situation. Il ne dit ni « disparu »
  ni « décédé » (une disparition n'est pas un décès ; le signalement daté est sur la fiche et
  dans l'annuaire). Ne pas y ajouter de texte qui relierait ces personnes au bilan affiché
  juste au-dessus.
- **Sélection éditoriale** : `app/assets/data/migrations/visages-accueil.json`, tenu à la
  main (quatre `slug`, dans l'ordre). `pickFeaturedPortraits` (`shared/migrations-editorial.ts`)
  ne retient que des portraits **publiés avec photographie** ; un portrait retiré de la
  publication est remplacé par un autre portrait publié ; à moins de quatre, le bandeau
  n'apparaît pas. En démonstration et en prévisualisation privée : les quatre premières cartes.
  ⚠️ Sélection et prénoms actuels **en attente de validation par le journaliste partenaire**.
  Intégration Directus à venir (sélection, ordre, prénom d'affichage) : décrite dans
  [schema-directus-propose.md](./schema-directus-propose.md), **rien n'est développé**.
- **Prénom d'affichage** : champ `prenom` de la sélection, **saisi à la main** (prénoms
  composés entiers). Il n'est **jamais** déduit du nom par découpage : sans lui, le nom public
  complet est affiché. Le nom complet reste le nom accessible du lien (« Nom, âge : voir la
  fiche ») et le texte alternatif de l'image.
- **Âge** : affiché seulement sous sa forme courte (« 35 ans », `compactAge`) ; « la
  trentaine » n'est pas affichée sous une vignette.
- **Alignement** : même cadre 4 / 5 pour tous (dimensions réservées), visage gardé en haut
  par défaut (`cadrage` = `object-position`, réglable par portrait) ; photographie, prénom et
  âge occupent des rangées communes (`subgrid`) : un prénom sur deux lignes ne décale rien.
  Même mécanisme dans `PortraitGrid.vue` (annuaire et section 07) : les précisions partent de
  la même hauteur sur toute une ligne de cartes, noms complets conservés.
- **Ordinateur (≥ 1 024 px)** : titre et lien à gauche, portraits à droite, répartition
  **≈ 30 / 70** ; les quatre photographies sont réparties sur toute la largeur de leur colonne,
  leur largeur est bornée (10 rem) pour que le bandeau reste compact (305 px de haut à
  1 440 px — ne pas dépasser ≈ 307 px).
- **Téléphone** : rangée à défilement horizontal natif (aucune bibliothèque), deux portraits
  et le début du troisième, aimantation souple ; au clavier, le portrait qui reçoit le focus
  est ramené en entier dans la rangée. Quatre portraits sur une ligne à partir de 640 px.
- **Vignettes** : chaque photographie de `public/migrations-media/portraits/` a une variante
  `<slug>-360.jpg` (≈ 21 ko, 508 ko pour les 24), utilisée par le bandeau (`srcset`). **À
  produire pour toute nouvelle photographie** (largeur 360 px, JPEG qualité ≈ 74) — un test
  (`test/unit/migrations/featured.test.ts`) échoue s'il en manque une.
- **Photographies en chargement différé** (`loading="lazy"`, bandeau, annuaire, section 07) :
  une capture pleine page prise sans attendre montre des emplacements vides — ce n'est pas un
  défaut de la page (contrôlé le 16/12/2026 : 24 / 24 photographies chargées à 1 440, 768,
  390 et 320 px). `tmp/captures-migrations/capturer.cjs` attend désormais les images.

## Robustesse de l'affichage et mode de compatibilité (16/12/2026)

**Incident.** Le 15/12/2026, en direct à la télévision, la carte de l'ouverture était presque
invisible sur l'ordinateur du plateau : seul un liseré en bas du bandeau et une lueur au bord
droit. Le reste de la page fonctionnait.

**Cause n° 1 — masque mal traduit pour les anciens navigateurs** (certitude élevée : rendu
reproduit trait pour trait, navigateur du plateau non identifié). Les fondus de la carte
utilisaient trois calques `mask-image` réunis par `mask-composite: intersect`. Le préfixage
automatique (autoprefixer) y ajoutait `-webkit-mask-composite: source-in, xor`. Les
navigateurs qui ne lisent que la forme préfixée — **Chrome et Edge avant la version 120
(décembre 2023)**, anciens Safari — appliquaient donc « ou exclusif » entre deux calques : la
carte n'apparaissait plus que là où un seul des deux était opaque (les 5 % du bas, les 16 % de
droite). Reproduit dans Chrome actuel en forçant `mask-composite: intersect, exclude`
(équivalent standard) : même image que la capture de l'émission. Non rejoué dans un vrai
Chrome < 120 (Chromium 119 ne démarre pas sur le poste de développement).

**Cause n° 2 — carte absente sur Safari ordinateur** (confirmée, WebKit, y compris sur le site
en ligne le 16/12). À partir de 1 024 px, le cadre de la carte était en `width: auto` +
`height: 100%` dans une colonne flex calée à droite : WebKit lui donnait une largeur nulle et
la carte sortait entièrement du bandeau. Sans rapport avec l'incident du plateau, découverte
en testant.

**Corrections (rendu normal inchangé : moins de 10 pixels d'écart sous Chrome).**

- Fondus : **un seul calque de masque par élément**, sans composition — le cadre
  (`.obs-hero-mapcrop`) porte les fondus gauche et droit en un dégradé, le SVG porte le bas.
  ⚠️ **Ne jamais réintroduire `mask-composite`** ni plusieurs calques de masque dans la
  section : un test unitaire l'interdit.
- Cadre de la carte en longueurs explicites (`width` et `height` = `--obs-hero-h`).
- `svh` : valeur de repli en `vh`, la valeur en `svh` sous `@supports (height: 100svh)`. Dans
  une variable CSS, une unité inconnue n'est pas écartée à la lecture : elle rend invalide la
  hauteur qui l'utilise. Les six `max-height` en `dvh` (menus, sommaire, fiche de la carte)
  sont doublées d'une ligne en `vh`.

**Trois niveaux de rendu.**

| Niveau | Déclenchement | Ce qui change |
| --- | --- | --- |
| A — complet | par défaut | rien : masques simples, relief, halos, animation du tracé |
| B — simplifié | `?compat=1` | classe `obs-compat` sur `<html>` : aucun filtre (SVG compris), aucune animation ni transition, aucun masque ni palier côtier sur la carte de l'ouverture, hauteur du bandeau fixe (34 rem). Pays, tracés, couleurs, libellés et interactions conservés ; carte de la section 05 et graphiques inchangés hors animations |
| C — image | `?compat=2`, ou automatiquement si la carte est mal placée | niveau B + la carte de l'ouverture est une image WebP fixe (capture de la carte d'origine, fondus inclus). La carte interactive reste en section 05 |

- **Activation sans compilation** : le paramètre est lu par le layout **au rendu serveur**
  (`parseMigrationsCompat`, `useMigrationsCompat` dans `app/config/migrations.ts`) — la classe
  est dans le HTML reçu, JavaScript n'est pas nécessaire. Il se combine aux autres
  (`?presentation=1&compat=1`) et vaut sur toutes les pages de la section. L'état suit la
  navigation interne ; un rechargement sur une adresse sans le paramètre revient au rendu
  normal ; `?compat=0` le quitte.
- **Garde-fou automatique** (`checkHeroMap`, `index.vue`) : une fois la page montée, si la
  carte de l'ouverture fait moins de 160 px ou sort du bandeau, le niveau C la remplace. Il ne
  voit qu'une mise en page fausse : une carte bien placée mais mal peinte (masque, filtre)
  n'est pas détectable depuis la page — c'est le rôle de `?compat=1`.
- **Sans JavaScript** : la carte SVG est dans le HTML du serveur et s'affiche (vérifié).
- **Accessibilité des rendus de secours** : au niveau B la carte garde son nom, sa
  description (`<desc>`), ses repères au clavier et l'ouverture de la carte détaillée ; au
  niveau C l'image porte la même description en texte alternatif (`heroMapSummary`) et un lien
  visible « Ouvrir la carte interactive » mène à la section 05.
- **Sur scène, ni notification ni rechargement** : en mode présentation, en carte plein écran
  et dans les deux modes de compatibilité, la notification « Mise à jour disponible » n'est
  ni créée ni affichée, et le rechargement automatique après une erreur de chargement de
  module est suspendu (`onStage` dans `app/app.vue`, règle `[data-sonner-toaster]` du
  layout). Ailleurs sur le site, rien ne change.
- **Caches** : le rendu serveur de `/migrations` n'est pas mis en cache (aucune règle `swr`)
  et l'état du mode est propre à chaque requête ; le CDN ne met pas ce HTML en cache
  (`cf-cache-status: DYNAMIC`, vérifié le 16/12/2026) ; le service worker range chaque
  adresse, paramètres compris, sous sa propre clé (réseau d'abord). Seul son secours en cas
  d'erreur du serveur ignorait les paramètres : il cherche désormais d'abord l'adresse exacte.
  Si une autre variante est tout de même resservie, Nuxt réaligne l'adresse affichée sur la
  page reçue : mode et adresse restent cohérents.
- **Image de secours** : `public/migrations-media/carte/ouverture-secours-1400.webp` (324 ko)
  et `-700.webp` (106 ko), produites par `npm run migrations:carte-secours` (serveur local
  démarré ; capture de la vraie carte sur fond transparent). **À régénérer après toute
  modification de la carte de l'ouverture.** Chargées seulement au niveau C.

**Contrôle du rendu réellement visible.** `npm run migrations:carte-verifier`
(`scripts/migrations/check-hero-map.mjs`) photographie la page et compte les pixels de terres
et de sable dans le cadre de la carte, puis vérifie que le repère « Sénégal » est dans le
bandeau, sur du sable. Rendu normal : ≈ 57 % de terres, 2,5 % de sable ; rendu de l'incident :
11 % et 0 % ; seuils : 15 % et 0,8 %. Variables : `ENGINES`, `SIZES`, `QUERY`, `DSF` (zoom),
`JS=0`, `GPU=0`, `SHOTS`. Firefox et WebKit demandent les navigateurs de test de Playwright.
À lancer avant toute présentation publique et après toute retouche de l'ouverture.
`test/unit/migrations/robustesse-affichage.test.ts` garde les règles de style ci-dessus.

**Audit du reste du tableau de bord (16/12/2026).** Les 12 figures (carte de la section 05,
graphiques, anneaux, matrice) sont visibles sous Chrome, Firefox et WebKit, à 1 366 et 390 px ;
mode présentation correct dans les trois moteurs, avec ou sans `compat`. Aucun autre masque
ni filtre SVG dans la section (les icônes de l'interface sont dessinées par un masque simple,
compris partout). Risques restants, sans effet sur la visibilité : `subgrid` (bandeau des
visages, grille des portraits : sans lui, les légendes ne sont plus alignées entre cartes),
`:has()` (chronologie : mise en page des vignettes), `aspect-ratio` (Safari < 15 : cadres
d'image de hauteur libre), `text-wrap: balance`.

**Chargement initial sur mobile lent (site en ligne, 16/12/2026, téléphone simulé, processeur
ralenti ×4).** « 4G lente » (1,6 Mbit/s, 150 ms) : premier affichage 1,9 s, chargement 2,9 s,
679 ko en 69 requêtes. « 3G » (400 kbit/s, 400 ms) : premier affichage 5,8 s, chargement
10,3 s. L'élément le plus grand est du texte (pas d'image à attendre). Postes : scripts
479 ko dont 199 ko de tiers (mesure d'audience), HTML 69 ko compressé (369 ko brut : 132 ko de
SVG en ligne dont les deux cartes, 69 ko de styles en ligne), styles 48 ko, images 75 ko.
Pistes, sans refonte : différer les scripts tiers après le premier affichage ; ne pas
dessiner deux fois les contours des pays (ouverture et section 05) ; hydratation différée
des sections sous la ligne de flottaison ; réduire les styles du site injectés en ligne.

**Limites.** Pas de Chrome < 120 ni d'ancien Safari réels testés ; WebKit non testé sur le
build de production local (ce serveur impose HTTPS, que WebKit applique à `localhost`) ;
aucun essai sur Windows ni sur écran externe physique. Le script du site vise des navigateurs
récents : sur un navigateur très ancien, la page s'affiche (HTML du serveur) mais peut rester
sans interactions.

## Référencement, données structurées et mesure d'audience (16/12/2026)

Le référencement de la section est **ouvert** depuis le 16/12/2026 (conférence de Dakar le
21/12/2026, adresse déjà communiquée). Une seule règle décide de tout :
`migrationsRobots()` dans `shared/migrations-seo.ts`. Elle alimente la balise
`<meta name="robots">` **et** l'en-tête `X-Robots-Tag` (toujours identiques), par
`useMigrationsRobots()` appelé dans le layout.

### Ce qui est indexable

| Adresse | Robots | Sitemap | Raison |
| --- | --- | --- | --- |
| `/migrations` | indexable | oui | Tableau de bord |
| `/migrations/ressources` | indexable | oui | Sources, méthodologie, glossaire |
| `/migrations/evenements` | indexable | oui | Chronologie |
| `/migrations/evenements/<slug>` | indexable si documentée | oui si indexable | `isEventIndexable` : validée, datée, au moins une source publique, 200 caractères de texte. Sinon `noindex, follow`, hors sitemap |
| `/migrations/visages` | `noindex, follow` | non | Noms et photos de personnes privées : **en attente de l'arbitrage éditorial** (`MIGRATIONS_FACES_INDEXABLE`) |
| `/migrations/visages/<slug>` | `noindex, follow` | non | Fiche nominative : **jamais** indexable, quel que soit le réglage |
| Toute adresse, hors hôte public de production | `noindex, nofollow` | — | Préproduction, démonstration, développement |

- **Production publique seulement.** La page n'est indexable que si le site se déclare en
  production (`site.env`, donc `NUXT_SITE_ENV` absent ou `production`) **et** si l'hôte de la
  requête est l'hôte canonique (`www.vie-publique.sn`). Un autre domaine pointé sur le même
  build reste en `noindex`, quelle que soit sa configuration.
- **Seconde barrière** dans `nuxt.config.ts` (`routeRules`) : `/migrations/visages` et
  `/migrations/visages/**` en `noindex, follow`, indépendamment du rendu de la page.
- **Pas de `Disallow`** dans `robots.txt` sur la section : un robot bloqué ne lit plus le
  `noindex` (ni l'en-tête des images).
- **Avant le 16/12/2026**, le site envoyait deux signaux contraires : en-tête
  `X-Robots-Tag: index, follow` (module robots) et balise `noindex, nofollow` (layout). La plus
  restrictive l'emportait ; les deux s'accordent désormais.

### Personnes privées : ce que les moteurs voient

Le tableau de bord, indexable, affiche des prénoms et âges (bandeau) et huit cartes avec nom,
âge et signalement (section 07), avec leurs photographies. Protections en place :

1. **Photographies** : `X-Robots-Tag: noindex` sur `/migrations-media/portraits/**`. C'est la
   méthode que Google documente pour tenir une image hors de Google Images où qu'elle soit
   intégrée ; elle exige que l'image reste explorable.
2. **Extraits** : `data-nosnippet` sur le bandeau et sur la grille de la section 07. Les noms ne
   sont jamais repris dans un extrait de résultat ni dans un résumé généré (Google, Bing).
3. **Fiches et annuaire** en `noindex`, hors sitemap ; aucun nom dans les données structurées,
   dans `llms.txt` ni dans un événement de mesure d'audience.

**Limite à connaître** : `data-nosnippet` n'empêche pas le texte d'être indexé. Bing le dit
explicitement ; Google ne le précise pas. Une recherche sur un nom complet peut donc faire
remonter `/migrations`. Pour l'exclure tout à fait, il faudrait ne plus rendre ces noms côté
serveur sur le tableau de bord (ou n'y garder que les prénoms) : **décision éditoriale**, non
prise.

### Paramètres d'adresse

Chaque page déclare une adresse canonique **sans paramètre**. Période (`periode`, `cumul`,
`indicateur`), vue de carte (`vue`), lien de partage d'une figure (fragment), filtres de la
chronologie (`annee`, `localite`), `?compat=1` / `?compat=2`, `?presentation=1`, balises `utm_*`
désignent donc tous la même page : pas de variante concurrente, et les liens de partage
gardent leur fonctionnement. Pas de `noindex` sur ces variantes : associé à une adresse
canonique qui pointe ailleurs, il brouille le signal. `?demo=1` n'a d'effet que sur le serveur
de développement (`import.meta.dev`) : en production il rend la page réelle.

### Sitemap

`server/api/__sitemap__/urls.ts` pousse les entrées de `migrationsSitemapEntries()` avec leur
**vraie date** : tableau de bord = date de consolidation des données ou dernier bilan d'un
événement ; Ressources = consolidation de la bibliothèque ; chronologie et fiches = dernier
bilan vérifié, publication ou révision. `sitemap.exclude` n'écarte plus que
`/migrations/visages` et `/migrations/visages/**`.

### Données structurées

JSON-LD brut, `innerHTML`, une `key` par bloc (règles du site). La section n'utilise pas
`<AppBreadcrumb>` : elle émet son propre `BreadcrumbList`, sans doublon avec le `@graph` global
(`WebSite`, `WebPage`, `Organization`).

| Page | Blocs | Points d'attention |
| --- | --- | --- |
| `/migrations` | `Dataset` (la compilation), `BreadcrumbList` | Vie Publique est `publisher`, **jamais `creator`** ; chaque publication d'origine est dans `isBasedOn` avec son organisme |
| `/migrations/ressources` | `CollectionPage` (documents), `DataCatalog`, un `Dataset` par organisme producteur, `DefinedTermSet` (glossaire), `BreadcrumbList` | `creator` = l'organisme d'origine |
| `/migrations/evenements` | `CollectionPage` + `ItemList` des fiches référencées, `BreadcrumbList` | Jamais un brouillon |
| `/migrations/evenements/<slug>` | `Article` (jamais `Event`), `BreadcrumbList` | `dateModified` = dernier bilan ou révision |

Tout vient des données : dates (`dateConsolidation`), couverture temporelle (années des
observations et des documents), couverture géographique (`perimetre` de l'organisme),
indicateurs. **Absents faute de donnée, à ne pas inventer** : `license` (aucune licence de
réutilisation n'est consignée pour les sources), `distribution` (les CSV sont produits dans le
navigateur, sans adresse stable), date de publication des documents quand elle n'est pas
attestée.

### Moteurs de recherche assistés par IA

- **Politique inchangée** (`robots.txt`) : tout robot est autorisé, sauf `Bytespider` et
  `CCBot` ; `Content-Signal: search=yes, ai-input=yes, ai-train=no`. Recherche et consultation
  à la demande sont ouvertes, l'entraînement est refusé par signal déclaratif. `GPTBot` et
  `ClaudeBot` (entraînement) ne sont pas bloqués nommément : aucun robot ne s'engage à suivre
  `Content-Signal`, c'est une préférence. Les bloquer serait une **décision de politique
  éditoriale**, à prendre pour tout le site.
- **Robots vérifiés dans la documentation officielle le 16/12/2026** : recherche =
  `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Googlebot` (dont AI Overviews et AI
  Mode, sans robot distinct), `bingbot` (dont Copilot) ; consultation à la demande =
  `ChatGPT-User`, `Claude-User`, `Perplexity-User` ; entraînement = `GPTBot`, `ClaudeBot`,
  `Google-Extended` (jeton de contrôle). La documentation de Bing n'a pas pu être lue.
- **Contenu lisible sans JavaScript** : chiffres clés avec période et source, titres, textes
  d'introduction, méthodologie, glossaire, catalogue des sources et chronologie sont dans le
  HTML du serveur. Les graphiques portent un nom accessible et une description. **Limite** :
  le tableau de données d'une figure n'est rendu qu'à l'ouverture du bouton « Données » (deux
  tableaux seulement sont dans le HTML initial).
- **`llms.txt`** : l'Observatoire y figure (`buildLlmsSections`). C'est un index proposé aux
  assistants, que Google déclare ignorer ; ce n'est pas une garantie de référencement. Une
  version Markdown des pages n'est pas développée : le HTML du serveur contient déjà le texte,
  et une seconde représentation des chiffres serait une seconde source à tenir à jour.

### Mesure d'audience (GA4)

Intégration du site réutilisée (`nuxt-gtag`, initialisation différée à la première
interaction ou au repos du navigateur, `app/plugins/analytics-idle.client.ts`). Les événements
de la section passent par `useMigrationsAnalytics()` : liste **fermée**, file d'attente
jusqu'à l'initialisation de gtag (sinon un événement émis à l'ouverture serait perdu).

| Événement | Déclencheur | Paramètres |
| --- | --- | --- |
| `migrations_explore_data` | Bouton « Explorer les données », menu « Explorer » | `source` (`ouverture`, `menu`), `target` (section) |
| `migrations_select_year` | Période des chiffres clés ; période des départs | `scope` (`chiffres-cles`, `departs`), `period` |
| `migrations_map_view` | Changement de vue de la carte | `view` (`departs`, `evenements`, `route`) |
| `migrations_map_interaction` | Premier zoom ou déplacement, **une fois par vue** | `view` |
| `migrations_download_csv` / `migrations_download_png` | Export d'une figure | `figure` (identifiant) |
| `migrations_share` | Lien de partage copié | `target` (figure), `method` |
| `migrations_view_sources` | Sections « Documents » et « Sources » de Ressources | `surface`, `section` |
| `migrations_view_methodology` | Section « Méthodologie » de Ressources | `surface`, `section` |
| `migrations_view_timeline` | Section 06 du tableau de bord ; ouverture de la chronologie | `surface`, `section` |
| `migrations_view_portraits` | Section 07 ; ouverture de l'annuaire ou d'une fiche | `surface` (`tableau-de-bord`, `annuaire`, `fiche`) |
| `migrations_presentation_start` | Entrée en mode présentation | — |
| `migrations_section_view` | Section restée à l'écran 1,5 s, **une fois par visite** | `page`, `section` |

- **Aucune donnée personnelle dans les paramètres** : ni nom, ni identifiant de portrait, ni
  texte saisi dans la recherche de l'annuaire (un test le vérifie).
- **Point ouvert** : GA4 joint à chaque envoi l'adresse et le titre de la page. Sur une fiche
  de portrait, ils contiennent le nom de la personne (contenu publié, pas une donnée sur le
  visiteur). Le masquer demanderait de reprendre l'envoi des pages vues pour tout le site.
- Un événement émis à l'ouverture d'une page atteinte par navigation interne peut porter le
  titre de la page précédente (l'adresse, elle, est la bonne) : s'appuyer sur l'adresse.
- **Vérifié le 16/12/2026 sur le build** (envois vers Google interceptés, rien de transmis) :
  `gtag.js` absent au chargement puis chargé au repos, une page vue initiale, une page vue
  par navigation interne sans doublon, chaque événement ci-dessus émis, deux zooms = un seul
  `migrations_map_interaction`, aucune erreur CSP. La réception dans GA4 reste à constater
  après déploiement.
- **Consentement** : le site n'a pas de bandeau de consentement ; GA4, Clarity et le pixel
  Facebook se chargent sans choix du visiteur. Rien n'est changé ici : c'est une décision
  pour tout le site.
- Pour exploiter les paramètres dans GA4, les déclarer en **dimensions personnalisées**
  (`section`, `view`, `figure`, `surface`, `scope`, `period`, `source`, `target`).

### Performance (mesures de laboratoire du 16/12/2026)

Chrome, sans cache. « Mobile lent » = 390 px, 1,6 Mbit/s, 150 ms de latence, processeur ÷4.
Ce sont des mesures de laboratoire ; aucune donnée de terrain (CrUX, INP) n'existe encore pour
ces adresses.

| Page (site en ligne, avant) | Profil | LCP | CLS | Blocage | Poids |
| --- | --- | --- | --- | --- | --- |
| `/migrations` | mobile lent | 1,9 s | 0 | 515 ms | 678 ko |
| `/migrations` | ordinateur | 2,1 s | 0 | 29 ms | 717 ko |
| `/migrations/ressources` | mobile lent | 1,3 s | 0 | 311 ms | 542 ko |
| `/migrations/evenements` | mobile lent | **4,0 s** | 0 | 241 ms | **2 180 ko** |
| `/migrations/evenements` | ordinateur | 2,7 s | 0 | 0 ms | 2 702 ko |

Correction retenue : la chronologie servait le fichier d'origine de chaque photo pour une
vignette de 100 à 220 px. Variantes produites par `npm run migrations:vignettes`
(`<nom>-480.jpg` pour les vignettes, `-800` et `-1600` pour les photos d'en-tête), photo
visible à l'ouverture chargée en priorité. Sur le build local (même profil, HTML non
compressé) : 

| `/migrations/evenements` (build local) | Avant | Après |
| --- | --- | --- |
| Mobile lent : LCP | 3,1 s | 2,5 s |
| Mobile lent : chargement complet | 10,8 s | 2,9 s |
| Mobile lent : images | 1 685 ko | 153 ko |
| Ordinateur : LCP | 2,2 s | 0,6 s |
| Ordinateur : images | 2 181 ko | 295 ko |

Le tableau de bord ne change pas (LCP 1,4 s sur mobile lent, CLS 0 partout). Sur la
chronologie, le LCP mobile reste à la limite de l'objectif de 2,5 s en laboratoire : à
remesurer en production, où le HTML est compressé.

Pistes étudiées et **non retenues**, avec leur mesure :

- **Scripts tiers** : 199 ko, dont 196 ko pour `gtag.js` ; Clarity et instant.page pèsent
  moins de 2 ko. `gtag.js` est déjà chargé après le premier affichage (repos du navigateur ou
  première interaction). Le retarder davantage ferait perdre les pages vues des visites
  courtes. Son coût est de l'ordre de 200 ms de blocage sur mobile, après le LCP (écart entre la
  mesure en ligne et le build local sans `gtag.js`).
- **Tracés SVG partagés** : les deux cartes n'ont aucun tracé en commun (côte ouest-africaine,
  Sénégal). La répétition est interne à la carte de l'ouverture (28 ko bruts) et ne pèse que
  0,6 ko une fois compressée : gain nul pour un risque réel sur une carte tout juste corrigée.
- **Hydratation différée** (carte, chronologie et portraits du tableau de bord en
  `hydrate-on-visible`) : essayée sur un build. Blocage 288 → 239 ms, JavaScript −10 ko, délai
  avant interaction inchangé (5,3 → 5,1 s, limité par le réseau). Non retenue : gain marginal,
  et la carte reçoit des changements d'état avant d'être visible (liens de la section 04,
  mode présentation).
- **Styles en ligne** (69 ko bruts) : ce sont les styles de la section et 15 icônes, tous
  utilisés. Le CSS réellement superflu est dans la feuille commune du site (`entry.css`,
  48 ko) : chantier global, hors de cette passe.

### Cache

- HTML de la section : jamais mis en cache (pas de `swr`, `cf-cache-status: DYNAMIC`). Les
  données sont compilées dans le build : une mise à jour arrive avec le déploiement.
- Fichiers `/_nuxt/*` : un an, `immutable`, nom lié au contenu.
- `/migrations-media/**` : `cache-control: public, max-age=3600` depuis le 16/12/2026 (aucun
  en-tête auparavant : la durée dépendait des réglages par défaut de Cloudflare). Une image
  remplacée sous le même nom met donc une heure au plus à changer ; sinon purger l'adresse
  dans Cloudflare.
- Service worker : « réseau d'abord » pour les pages, une entrée par adresse complète.

### Contrôles

- `npm run test -- test/unit/migrations/seo.test.ts` : la règle, la configuration, le sitemap,
  les données structurées (29 tests). Échoue si le `noindex` revient ou si une fiche nominative
  devient indexable.
- `npm run migrations:seo-verifier` : le **HTML réellement servi**. Par défaut, la production.
  Build local servi comme la production :
  `BASE_URL=http://localhost:3111 HOST=www.vie-publique.sn npm run migrations:seo-verifier` ;
  environnement qui doit rester fermé : `EXPECT=ferme`.

### Après un déploiement

1. `npm run migrations:seo-verifier` : tout doit passer (robots, canoniques, sitemap, JSON-LD,
   photos de portrait, accès des robots).
2. Purger dans Cloudflare `/migrations-media/portraits/*` (les copies en cache n'ont pas encore
   l'en-tête `X-Robots-Tag`), puis relancer le contrôle.
3. `npm run migrations:carte-verifier` sur la production, en rendu normal, `QUERY='?compat=1'`
   et `QUERY='?compat=2'` : les trois modes derrière Cloudflare.
4. Service worker en conditions réelles (il est désactivé dans les builds de test) : ouvrir
   `/migrations`, puis `/migrations?compat=1` et `?compat=2` dans un navigateur où le site est
   installé ; vérifier que chaque adresse rend son mode, qu'aucune notification de mise à jour
   n'apparaît en présentation, et qu'après un nouveau déploiement la page affiche les
   nouvelles données au rechargement.
5. Search Console : inspecter `/migrations`, `/migrations/ressources`,
   `/migrations/evenements` (« Tester l'URL en direct » : indexable, canonique déclarée =
   canonique choisie), vérifier que le sitemap est relu, demander l'indexation. Test des
   résultats enrichis sur une fiche d'événement (un seul `Article`).
6. Bing Webmaster Tools : mêmes adresses, envoi du sitemap. IndexNow est pertinent pour Bing
   (pas pour Google, qui n'y participe pas) mais n'est pas en place sur le site.
7. Aperçus de partage : WhatsApp, Facebook (Sharing Debugger), LinkedIn (Post Inspector), X.
8. GA4, vue « Temps réel » : les événements `migrations_*` arrivent. L'émission par le
   navigateur est vérifiée en local ; la **réception** ne se constate que là.

**Cloudflare, à vérifier à la main** (pas d'accès au tableau de bord depuis le dépôt) : Bot
Fight Mode / Super Bot Fight Mode n'interceptent pas les robots vérifiés ; « Block AI bots »
et le `robots.txt` géré par Cloudflare sont **désactivés** (ils bloqueraient
`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot` ou réécriraient notre fichier) ; aucune
règle de cache sur `/migrations*` ; aucune règle WAF ou de limitation qui renvoie un défi sur
`/migrations*`, `/sitemap.xml`, `/robots.txt` ; « Browser Cache TTL » sur « Respect Existing
Headers » ; Brotli actif ; pas de minification ou de Rocket Loader qui réécrive le HTML.

Une page techniquement indexable n'est pas une page indexée : seul l'outil du moteur le dit.


## Ouverture (version unique depuis le 14/12/2026)

L'ouverture essayée sous `?hero=b` (« variante B ») est devenue la seule : l'ancienne, les
paramètres `?hero` et `?tablette` et la disposition tablette en deux colonnes sont supprimés.
Captures comparatives conservées hors dépôt (`tmp/captures-migrations/hero-variantes/`).

- **Titre** : « Le drame migratoire » en blanc cassé, « sur la route des Canaries » en italique
  sable, même serif système (aucune police chargée), un seul `<h1>`. Deux lignes à partir de
  1 024 px et sur téléphone dès 390 px ; l'italique passe sur deux lignes en dessous.
- **Composition** : téléphone et tablette — texte, boutons, carte pleine largeur (moins haute
  et calée à droite dès 640 px), puis les trois indicateurs regroupés ; **deux colonnes à
  partir de 1 024 px**, texte ≈ 40 % / carte ≈ 60 %. Carte recadrée sur la côte (`HERO_FRAME`,
  simple `viewBox` : même projection, mêmes positions) ; sur écran large elle se rapproche du
  texte. Le bandeau prend la hauteur de l'écran moins celle des indicateurs.
- **Boutons** : principal en sable (`--obs-sand`) sur texte marine — le turquoise reste aux
  filtres et sélecteurs ; secondaire transparent à contour. Téléphone : deux boutons pleine
  largeur. « Explorer les données » mène à `#chiffres-cles` (les trois indicateurs, calés sous
  l'en-tête collant).
- **Chiffres clés** : la période couverte par chaque chiffre est sur sa propre ligne, juste
  sous l'intitulé, en blanc (`obs-hero-when`) ; les autres précisions restent en gris
  (`obs-hero-meta`). Les sources ne couvrent pas toujours les mêmes mois : ne pas fondre la
  période dans une autre ligne. Sous 375 px, le bouton de l'année provisoire n'affiche que
  l'année (la mention reste lue par les lecteurs d'écran) et « 2026 : données provisoires »
  s'affiche à côté de la date de mise à jour — l'information ne disparaît jamais.
- **En-tête (layout, toutes les pages)** : navigation complète à partir de **1 100 px**
  (classes `min-[1100px]:`), menu à trois barres en dessous ; forme courte « Observatoire »
  jusqu'à 1 280 px. Sur le tableau de bord seulement : pas de filet sous l'en-tête en haut de
  page (`is-top`, il revient au défilement) et pas de nom de section tant que l'ouverture est
  à l'écran.
- **Habillage d'ambiance** (`atmosphere` dans `Map.vue`, utilisé par l'ouverture seule) :
  paliers lumineux le long des côtes, relief granuleux (filtre SVG statique), halo des courbes,
  courbe du Sénégal en sable ; libellé « Sénégal » en marine à liseré clair (contraste 10,7).
  Décor seulement : aucune donnée. Les courbes restent **schématiques** — pas de points
  intermédiaires qui suggéreraient un itinéraire, mention « Tracé schématique » toujours
  affichée (en bas à droite de la carte sous 1 024 px, dans l'océan au-delà) ; le bouton reste
  dans la page pendant qu'un pays est nommé (`is-covered`), sinon la tabulation le saute.
  Aucune animation ajoutée, aucune dépendance, aucune image.
- **Piège CSS** : le bandeau porte aussi `obs-dark` (layout), qui redéfinit `background` et les
  variables `--obs-map-*` avec la même spécificité ; le fond et les teintes de la carte de
  l'ouverture sont donc déclarés sous `.obs-hero .obs-hero-band`.

## Référence de performance (13/12/2026)

Mesures prises sur le **build de production** (`nuxt build`, PWA désactivée, preset
`node-server`) de la page `/migrations`, à comparer aux prochaines évolutions. « Avant » = le
dépôt juste avant la carte interactive (`4572236a`).

| Mesure | Avant | Référence actuelle |
| --- | --- | --- |
| HTML rendu par le serveur | 353,0 ko | 353,6 ko |
| JavaScript initial (fichiers référencés par le HTML) | 20 fichiers, 774 ko (268 ko gzip) | 20 fichiers, 790 ko (273 ko gzip) |
| JavaScript chargé ensuite à la demande | 27 fichiers, 198 ko (71 ko gzip) | 32 fichiers, 246 ko (88 ko gzip) |
| dont `d3-zoom` | — | 1 fichier, 9,6 ko (3,5 ko gzip), jamais dans le JS initial |
| Erreurs ou avertissements d'hydratation | aucun | aucun |
| `nuxi typecheck` (site entier) | 116 erreurs, aucune dans la section | 116 erreurs, identiques |

**Comment refaire la mesure** : construire le site, le servir (`node .output/server/index.mjs`),
relever les `/_nuxt/*.js` cités dans le HTML de `/migrations` (JS initial) puis, dans un
navigateur, ceux demandés après le chargement (à la demande) ; tailles lues dans
`.output/public/_nuxt/`, gzip par défaut. Les tailles sont celles des fichiers, sans cache.
**Seuils d'alerte** retenus : JS initial au-delà de 300 ko gzip, ou `d3-zoom` (ou toute autre
bibliothèque de carte) retrouvé dans un fichier référencé par le HTML.

Les 116 erreurs TypeScript sont antérieures à la section et hors de son périmètre
(`useEtatOrganisation.ts`, pages élections, `nuxt.config.ts`, `quiz-text.ts`,
`firebase-admin.ts`…) : elles relèvent d'un chantier séparé. Le repère utile ici est qu'**aucune
ne doit apparaître dans `app/components/Migrations/`, `app/pages/migrations/` ni
`shared/migrations-*`**.

## Contrôles exécutés (13/12/2026) et limites

**Arbitrages des sections 04 et 05 (13/12/2026, nuit)** — tests unitaires de la section : 112
réussis ; ESLint et Prettier sur les fichiers touchés. **Typecheck et build exécutés dans une
copie isolée de l'arbre de travail** (hors dépôt, `node_modules` partagés), sans arrêter le
serveur de développement du poste, et comparés à une copie de référence prise avant la carte
interactive (`4572236a`) : `nuxi typecheck` rend **116 erreurs dans les deux cas, listes
identiques, aucune dans la section** (erreurs anciennes du site : `useEtatOrganisation.ts`,
`quiz-text.ts`, `firebase-admin.ts`…) ; `nuxt build` réussi. Sur le **build de production**
servi à part : rendu serveur de la carte avec son cadrage initial, aucune erreur ni
avertissement d'hydratation dans la console, `noindex` et un seul `<h1>` ; `d3-zoom` dans un
fichier chargé à la demande (9,6 ko, 3,5 ko compressé), absent du JavaScript initial ;
JavaScript initial de `/migrations` : 790 ko (273 ko compressés) contre 774 ko (268 ko) avant
la carte interactive ; à la demande : 246 ko (88 ko) contre 198 ko (71 ko). Script de bout en
bout (hors dépôt) : **142/142 sur le build de production** comme sur le serveur de
développement — période par défaut (cumul), bouton de la section 04, liens partagés
(`periode`, `cumul=0|1`, `lieu`), choix conservé, cadrage initial et retour, zoom automatique
(zone dense, classement, repère isolé inchangé), surface des cercles proportionnelle, pastilles
**ou** listes déroulantes de 320 à 1 920 px (dix largeurs), titre masqué et synthèse sur une
ligne au téléphone, exports CSV et PNG, plein écran et mode présentation sans défilement.
Recherche de contenu privé dans `.output` (dossier privé, prévisualisation privée, Drive,
Sheets) : rien. **Non exécutés** : gestes sur un téléphone physique ; projection réelle.

**Passe « sections 04 et 05 » (13/12/2026, soir)** — tests unitaires de la section : 112
réussis ; ESLint et Prettier sur les fichiers touchés ; contrôles dans Chrome piloté par
Playwright (script hors dépôt), sur le serveur de développement : 114/114 — ordre et vue par
défaut, zoom (boutons, Ctrl + molette, clavier, borne ×6), déplacement, molette seule = page,
infobulles (souris, clavier, aucune au toucher), sélection et synchronisation avec le
classement, centrage, absence de collision des libellés (chaque période, cumul, événements, à
la vue d'ensemble et zoomé), filtres conservés, liens directs, lien de la section 04, exports
CSV et PNG, tableau accessible, anneau et grille, plein écran et mode présentation sans
défilement à 1 366 × 768 et 1 920 × 1 080, tablette (820 px), téléphone (390 et 320 px) :
barre collante, listes déroulantes, bascule Carte / Classement, fiche inférieure, un doigt =
page, deux doigts = carte (gestes simulés par le protocole du navigateur). **Non exécutés sur
cette passe** : `nuxi typecheck` complet et `npm run build` (un serveur de développement
tournait sur le poste) ; gestes sur un téléphone physique ; projection réelle.

**Après publication des portraits, des événements et de la règle des périodes (13/12/2026)** —
tests unitaires : 268 réussis (dont `periods.test.ts`) ; `nuxi typecheck` : aucune erreur dans
la section ; `npm run build` : réussi ; contrôles de bout en bout sur le build : 109/112, les
trois écarts étant les anciens contrôles qui exigeaient une chronologie publique vide (script
hors dépôt, à réaligner).

**V2.3, 13/12/2026** — tests unitaires : 252 réussis ; `nuxi typecheck` : aucune
erreur dans la section ; `npm run build` : réussi ; contrôles de bout en bout (Playwright +
Chrome, script hors dépôt) : 127/127 sur le serveur de développement, 112/112 sur le build de
production (routes, un seul `<h1>`, `noindex`, chiffres clés, vues Frontex, anciennes ancres,
menu d'actions sur téléphone, filtres de la bibliothèque, chronologie → fiche → retour, mode
présentation, absence de débordement à 320 / 375 / 430 / 768 px, aucun brouillon ni contenu
fictif dans le build). Mesures sur téléphone, build de production, V2.2 → V2.3 : tableau de
bord 16 031 → 12 299 px de haut, 2 094 → 1 766 nœuds, HTML 334 → 307 Ko ; Ressources 21 858 →
14 932 px, 1 335 → 1 118 nœuds. Non contrôlé : rendu réel sur un téléphone physique, lecteurs
d'écran, projection en salle.

**Hors périmètre, à traiter à part** : le service worker du site (PWA) peut servir une ancienne
version des pages après un déploiement, et les fichiers de build remplacés répondent alors 404
jusqu'au rechargement — comportement du site entier, pas de la section ; les contrôles
ci-dessus tournent service worker bloqué. Le plein écran du mode présentation dépend de la
politique de sécurité globale (`Permissions-Policy`), volontairement inchangée.

Exécutés sur la V2.2, avant son commit :

- `npm run migrations:import`, `migrations:check`, `migrations:portraits -- --vider` ;
- tests unitaires : 251 réussis, dont 76 pour la section (ajouts V2.2 : validation de la
  bibliothèque, carte de portrait sans récit, séparation des données par route, ancres des
  sections et des questions de méthode) ;
- ESLint + Prettier sur les fichiers touchés, `nuxi typecheck` (0 erreur), `npm run build` ;
- recherche dans le build (`.output`) et dans le HTML servi : aucune fiche fictive, aucun
  marqueur de donnée de travail, aucun lien Drive ; `?demo=1` sans effet ;
- HTML du build servi en local, pour les trois pages : un seul `<h1>`, titre, description,
  canonical, Open Graph, Twitter Card, `noindex, nofollow` ; section absente du sitemap ;
  `/migrations/actualites` en 404 ;
- parcours automatisé dans Chrome : **118 contrôles sur le build** (sept sections, bloc de
  fin, pied de figure et exports, menu Explorer au clavier, ancres entre pages sans
  rechargement, retour arrière et position restaurée, cinq anciennes ancres, mode présentation
  depuis Ressources, filtres / recherche / tri / partage de la bibliothèque, boutons de fichier
  limités aux documents récupérés, catalogue, dix questions et leurs ancres, glossaire, menus
  du téléphone, cibles tactiles, bibliothèque absente des requêtes du tableau de bord) et
  **17 en démonstration** (huit portraits au tableau de bord, annuaire, filtres, fiche, une
  seule fiche dans le payload) ; aucun débordement horizontal à 360, 390, 768, 1 024 et
  1 440 px.

**Mesures avant / après** (build de production servi en local, Chrome, `/migrations`) :

| Mesure | V2.1 | V2.2 |
| --- | --- | --- |
| HTML (gzip) | 542,9 Ko (73,5) | 334,0 Ko (57,9) |
| Payload Nuxt | 3,2 Ko | 1,0 Ko |
| Nœuds DOM (téléphone) | 3 430 | 2 094 |
| Hauteur de page, téléphone 390 px | 22 131 px (26,2 écrans) | 16 031 px (19 écrans) |
| Hauteur de page, ordinateur 1 440 px | 14 066 px | 10 166 px |
| JavaScript initial, téléphone (gzip) | 856 Ko (293) | 849 Ko (293) |
| LCP / CLS (téléphone, machine locale) | 160 ms / 0 | 140 ms / 0 |

Le JavaScript initial ne baisse pas : il est dominé par le socle commun du site (Nuxt, Nuxt UI,
PWA, Sentry), pas par la section. Le LCP local ne dit rien d'un réseau mobile réel.
`/migrations/ressources` : HTML 115 Ko, 1 335 nœuds, 21 858 px sur téléphone (la page de
référence est longue par nature ; navigation d'ancres et blocs dépliables).
`/migrations/visages` (vide) : HTML 33,5 Ko, 193 nœuds.

**Limites.** Non testés : vrai iPhone / Android, navigateur intégré d'une appli (WhatsApp,
Facebook), lecteur d'écran réel, projecteur ; les gestes tactiles sont **émulés**. Le bouton
« Plein écran » du mode présentation n'apparaît pas en production : l'en-tête
`Permissions-Policy: fullscreen=()` du site l'interdit (décision de sécurité globale,
`nuxt.config.ts`). Le plein écran du navigateur (F11, ⌃⌘F) fonctionne ; pour activer le bouton,
ajouter une règle `routeRules` limitée à `/migrations/**`, sur le modèle de `/chat/**`.
Avec le service worker du site actif, **toute** page 404 du site affiche « Connexion
indisponible » au lieu de la page 404 (constat général, non corrigé ici : hors périmètre).

**Sources non lues** : jappandal.org (page rendue en JavaScript, vide à la lecture),
iiag.online (403), articles d'APA, du Monde, d'AP et du Figaro (accès refusé) — leurs chiffres
ne sont pas repris ; PDF de l'OIM et du ministère espagnol de l'Intérieur (403).

## Avant publication

**Levée du `noindex` et de l'exclusion du sitemap — liste de contrôle**

- [x] Rédaction : sept événements passés en `publie` le 13/12/2026.
- [ ] Rédaction : textes de méthode et dossiers validés.
- [ ] Partenaire : premier lot importé et `attribution.active` à `true` depuis le 13/12/2026 ;
      accord écrit d'Ayoba Faye sur la mention et sur chaque fiche **à consigner hors dépôt**.
- [ ] Familles : accord de diffusion consigné hors dépôt pour chaque portrait ; aucun mineur.
- [ ] Photos : droits et crédits de chaque image (voir « Photos attendues ») — en particulier
      les deux photos de presse des événements, et les portraits portant un filigrane tiers.
- [ ] Carte : tracé Maroc / Sahara occidental validé ; localités « probables » confirmées avec
      l'OIM (Thialane, Bakous, Diamniadio du Saloum) ou laissées en pointillé.
- [ ] Chiffres : date d'arrêté du CCADM confirmée, rapport du CILMI obtenu.
- [ ] Essais sur de vrais téléphones (iPhone, Android), navigateurs intégrés (WhatsApp,
      Facebook), lecteur d'écran, projecteur de la salle.
- [x] `MIGRATIONS_INDEXABLE` à `true` le 16/12/2026 : tableau de bord, Ressources, chronologie
      et fiches d'événement indexables ; annuaire et fiches de portrait en `noindex, follow`.
- [x] `sitemap.exclude` (`nuxt.config.ts`) réduit à `/migrations/visages` et
      `/migrations/visages/**` ; entrées datées poussées par la source dynamique.
- [ ] Rédaction : arbitrage sur le référencement de l'annuaire `/migrations/visages`
      (`MIGRATIONS_FACES_INDEXABLE`) et sur l'affichage des noms complets sur le tableau de bord.
- [ ] Frontex : décision « à confirmer » sur octobre 2026 réexaminée avec le dernier fichier
      (`frontexStatutsMensuels`), et levée si la valeur est corrigée.
- [x] JSON-LD (`Dataset`, `DataCatalog`, `CollectionPage`, `BreadcrumbList`, avec `key`),
      `buildLlmsSections()`, puce `CHANGELOG.md` : faits le 16/12/2026.
- [ ] Image de partage à refaire si l'ouverture a changé (elle date du 13/12/2026).
- [ ] Vérifier le HTML de production (`curl -A facebookexternalhit`), un seul `<h1>`, canonical.
- [ ] Entrées vers la page : carte d'accueil (`app/pages/index.vue`), liens depuis les articles.
      **Au 16/12/2026, seul `/dashboard` (page interne en `noindex`) pointe vers l'Observatoire :**
      **aucune page indexable du site n'y mène.** C'est le premier frein à son référencement.
