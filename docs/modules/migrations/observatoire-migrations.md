# Observatoire des migrations (`/migrations`)

> **État : V2.1 en test local** (conférence du 21 décembre 2026). La direction artistique de la
> V2 (bleu océan + blanc) est validée et conservée. La V2.1 ajoute : ouverture avec sélecteur de
> période et carte animée, explorateur de territoires complet (plein écran, cumul, classement,
> fiche par localité, couverture), premiers **événements réels** vérifiés, chronologie
> interactive, galerie de portraits et **fiches individuelles** (`/migrations/visages/<slug>`),
> couvertures réelles de rapports, composant photo, mode présentation pour projecteur.
> Données consolidées le 12/12/2026. Section en `noindex`, hors sitemap, sans entrée sur
> l'accueil. **Rien n'est déployé ; la V2.1 n'est pas commitée** (consigne du brief).
> Briefs d'origine (non versionnés) : V1, V2, puis V2.1 — chaque brief remplace les règles
> visuelles du précédent, **jamais** ses règles de lecture des données.
>
> Docs liés : [pistes pour le futur site dédié et chantiers P2](./site-dedie-pistes.md) ·
> [schéma Directus proposé (événements, portraits)](./schema-directus-propose.md).

Une **page longue**, neuf sections ancrées, un seul défilement natif — plus une page par
portrait publié (`/migrations/visages/<slug>`, même layout, même `noindex`) :

| Ancre | Section | Contenu |
| --- | --- | --- |
| `#vue-ensemble` | Ouverture | Bandeau bleu océan : symbole + nom, H1, deux actions, carte interactive (courbes **schématiques**, survol d'un pays, clic → carte détaillée), sélecteur `[2026 · Provisoire] [2025] [2024] [2023]`, trois indicateurs datés et sourcés, date d'actualisation |
| `#arrivees` | Les arrivées aux Canaries | Années complètes ; cumul à date égale (2 unités, 2 échelles) ; **Focus Sénégal** (courbe + matrice Frontex) ; « Pourquoi les chiffres diffèrent-ils ? » |
| `#bilan-humain` | Le bilan humain des traversées | Séquence bleu nuit (composition typographique) ; barres empilées route atlantique + autres routes ; période partielle à part |
| `#profils` | Qui part du Sénégal ? | Sélecteur de période ; personnes et embarcations ; nationalités ; hommes/femmes/enfants ; opérations CILMI à part |
| `#carte` | Explorer les territoires | Une carte, trois vues locales : Route atlantique · Départs au Sénégal (par bulletin ou **cumul**) · Événements. Plein écran, classement, fiche par localité, couverture géographique |
| `#actualites` | Actualités et chronologie des drames | Trois articles illustrés (Directus `news`, étiquette `migrations`), brèves ; chronologie verticale dépliable, filtres année + localité |
| `#visages` | Les visages du drame | Galerie (recherche, année, localité, situation, « Voir plus ») ; chaque portrait mène à sa fiche ; état vide tant qu'aucun lot validé n'est importé |
| `#ressources` | Dossiers et documents | Dossiers, récits de terrain, documents VP, rapports d'origine (couverture réelle si récupérée ; filtres année, organisme, catégorie) |
| `#sources` | Sources et méthode | Trois réserves essentielles, méthode dépliable, répertoire filtrable, sigles |

Les identifiants d'ancre sont des **URL publiques** (`app/config/migrations.ts`) : ne pas les
renommer. Les sept ancres V1 sont conservées ; `actualites` et `visages` sont nouvelles. Chaque
figure a aussi son ancre (`#fig-…`), utilisée par « Partager » et le mode présentation.

**Paramètres d'URL** (lus au setup, jamais écrits au clic ; produits par « Partager ») :
`periode` (départs, partagé entre `#profils` et la carte), `organisme` (sources et rapports),
`vue` (`route` \| `departs` \| `evenements`), `indicateur` (`pirogues`), `lieu` (lieu, pays ou
événement sélectionné), `historique=1` (matrice Frontex complète), `annee` (rapports),
`localite` et `annee-chrono` (chronologie), `annee-visages`, `chiffres` (période des chiffres
clés de l'ouverture), `cumul=1` (vue cumulée des départs). L'ancien `fiche=<id>` (V2) redirige
en 301 vers la fiche du portrait.
`demo=1` : **serveur de développement uniquement**, voir « Aperçu local ».

## Fichiers

| Rôle | Fichier |
| --- | --- |
| Layout autonome, en-tête collant, thème (variables CSS) | `app/layouts/migrations.vue` |
| Page (sections, filtres, section active) | `app/pages/migrations/index.vue` |
| Fiche d'un portrait | `app/pages/migrations/visages/[slug].vue` |
| Contenus éditoriaux partagés par la page et les fiches (+ mode démo) | `app/composables/useMigrationsEditorial.ts` |
| Sections, entrées d'en-tête, vues de carte, états partagés | `app/config/migrations.ts` |
| Composants | `app/components/Migrations/` (`Figure`, `Map`, `Explorer`, `FrontexChart`, `FrontexMatrix`, `TollStack`, `Chronology`, `Portraits`, `Photo`, `Logo`, `Sigle`, `Presenter`, `Sommaire`…) |
| Instantané des données chiffrées (seul fichier de chiffres lu par le site) | `app/assets/data/migrations/snapshot.json` |
| Fond de carte projeté (2 vues) | `app/assets/data/migrations/map.json` |
| Événements validés (7) / portraits publiés (**vide**) / photos par emplacement (**vide**) | `app/assets/data/migrations/evenements.json`, `portraits.json`, `photos.json` |
| Images servies : couvertures de rapports, portraits, photos | `public/migrations-media/` (⚠️ **jamais** `public/migrations/` : ce dossier masque la page en développement — 301 vers `/migrations/`) |
| Logique pure (modèle, validation, CSV) | `shared/migrations.ts` |
| Adaptateurs éditoriaux en liste blanche (événements, portraits, lecture CSV) | `shared/migrations-editorial.ts` |
| Types | `types/migrations.ts` |
| Contenus Directus liés (lecture seule) | `server/api/migrations/ressources.get.ts` |
| Import, validation, carte, événements, portraits | `scripts/migrations/` (`source/annexe-v2.json`, `source/lieux.json`, `source/editorial.json`, `source/evenements.csv`, `source/modele-evenements.csv`, `source/modele-portraits.csv`) |
| Tests + fiches fictives de démonstration | `test/unit/migrations/model.test.ts`, `test/fixtures/migrations/demo.ts` |

## Mettre à jour les données

Le site ne contacte **jamais** Google Sheets. Tout vit dans des fichiers versionnés.

**Chiffres** — `npm run migrations:import`

1. Exporter le classeur au format de `scripts/migrations/source/annexe-v2.json` : observations,
   catalogue des sources, `complementFrontex` (mois publiés par année + `dernierMois`),
   `cartesOIM` (lieu, pirogues, personnes estimées par bulletin).
2. Source nouvelle → langue, période, groupe, catégorie, nature des données et `recupere`
   dans `source/editorial.json` (contenu **public**). `recupere: true` seulement si le document
   a été téléchargé et ouvert ; sa couverture (1re page, JPEG ≤ 440 px) va alors dans
   `public/migrations-media/couvertures/<id en minuscules>.jpg`.
3. Toponyme nouveau sur une carte OIM → une entrée dans `source/lieux.json`. L'import **refuse**
   un toponyme sans décision de placement. Voir « Lieux de départ ».
4. L'import valide puis écrit `snapshot.json`. Il **échoue** si : une répartition en % ne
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
le lot complété et validé, `npm run migrations:portraits -- <lot.csv>` (`-- --vider` retire tout).

**Photos** — `app/assets/data/migrations/photos.json` (une entrée par emplacement, `null` tant
qu'aucune photo n'est validée) ; fichiers dans `public/migrations-media/photos/`.

**Sigles** — `source/editorial.json` → `sigles` (définitions publiques reprises de l'onglet
« Sigles » du classeur, sans les codes internes du catalogue).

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
  `mineur = non` (vide = écartée), `suspendu ≠ oui`, avec nom public, statut (`disparu`,
  `decede`, `retrouve`), récit, dernières nouvelles et date de vérification. Photo sans crédit
  = pas de photo.
- **Fiche** `/migrations/visages/<slug>` : slug = colonne `slug` ou nom public (homonymes
  distingués par l'identifiant). Un slug non publié répond **404**. Champs : photo créditée,
  nom, âge au signalement, localité d'origine, date et lieu du départ, dernières nouvelles,
  situation vérifiée, récit, chronologie, liens (témoignages vidéo, reportages, publications
  d'origine, articles), événement lié, date de vérification, demande de correction/retrait.
- **Retrait rapide** : `suspendu = oui` (ou ligne supprimée) puis réimport ; en urgence,
  `-- --vider`. Les photos vont dans `public/migrations-media/portraits/` (les retirer aussi).
- « Demander une correction ou un retrait » mène à la page `/contact` existante.
- **Mention du journaliste partenaire** : le texte est prêt (page et fiches) mais n'est rendu
  que si `portraits.json` → `attribution.active` vaut `true`. À activer **après son accord**.

## Aperçu local des contenus à venir

`http://localhost:3000/migrations?demo=1` charge des **fiches fictives**
(`test/fixtures/migrations/demo.ts`) : neuf portraits aux récits réalistes mais déclarés fictifs
dès leur première ligne, nommés « Prénom I. (fiche fictive) », une image fictive sur deux
(dessin abstrait), quatre événements fictifs, les emplacements photo attendus et un bandeau
« Mode démonstration ». Le paramètre suit les liens vers les fiches. Tout est gardé par
`import.meta.dev` : ni le module ni le bandeau n'existent dans le build de production.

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
- En-tête compact collant : identité, cinq entrées (Tableau de bord, Explorer, Actualités, Les
  visages du drame, Documents) qui mènent à des sections de la page, « Mode présentation »,
  lien Vie-Publique.sn. Téléphone : **une seule barre** (section en cours + « Sommaire ») ; au
  choix d'une rubrique, fermeture puis focus sur le titre.
- Sommaire latéral collant **après** l'ouverture (`Sommaire.vue`, dans la page).
- Section active = dernière section dont le haut a passé le repère sous l'en-tête (écoute du
  défilement, dans la page). C'est la position où une ancre amène le titre : fragment et
  rubrique allumée concordent. **Rien n'est écrit dans l'historique.**
- Filtres **locaux** : état lu dans `route.query` au setup, jamais poussé dans l'URL au clic.
- **Une seule carte** (`Map.vue`), deux vues pré-projetées, SVG rendu serveur : aucun moteur,
  aucune tuile, `touch-action: pan-y` (le balayage fait défiler la page). Survol réservé à la
  souris ; toucher = sélection ; clavier = repères focalisables.
- **Pied de figure** (`Figure.vue`) : « Organisme · période | Source | Méthode | Données | CSV |
  PNG | Partager ». Détail dépliable ; document d'origine à deux actions au plus.
- **Export PNG** : `html-to-image`, chargé à la demande. Les styles SVG sont figés le temps de
  l'export (sinon les graphiques sortent noirs). Image = figure sans boutons + ligne de
  signature (unité, source, Observatoire).
- **Mode présentation** (`Presenter.vue`) : la figure de la page est mise au premier plan par
  CSS (pas de copie) ; Précédent / Suivant, flèches, Échap. La page continue reste intacte.
- **Mode présentation** : bouton « Plein écran » (API Fullscreen, absent sur iPhone), figure
  agrandie ×1,2 au-delà de 1 280 px, notifications de mise à jour et outils de développement
  masqués (règles limitées à `html.theme-migrations`).
- **Carte en plein écran** : classe `obs-fullscreen` sur `<html>`, sortie par Échap.
- **Symbole** (`Logo.vue`) : dessin original (cercle, deux lignes de houle, arc qui s'élève).
- **Photos** (`Photo.vue`) : image adaptative, chargée à la demande, légende, crédit, source,
  texte alternatif. **Aucune photo n'est affichée à ce jour** : pas de photo du littoral dans
  le projet. Voir « Photos attendues ».
- **Sous-pages** : le layout sait s'il est sur la page principale ; ailleurs, ses ancres
  deviennent `/migrations#…`. Les styles partagés (`obs-chip`, `obs-tag`, `obs-input`…) vivent
  dans le layout, pas dans la page.
- **Tactile** : filtres, actions de figure et champs à 44 px de haut (`pointer: coarse`).

### Photos attendues

Aucune image générée ; aucune photo de victime ou de famille sans validation éditoriale.

| Emplacement | Sujet | Format minimal | Où la déclarer |
| --- | --- | --- | --- |
| Bilan humain (haut de section) | Panoramique du littoral ou d'un quai de pêche, sans personne identifiable | 2 400 × 1 030 px (21:9) | `photos.json` → `bilan-humain` |
| Qui part du Sénégal ? | Vie quotidienne sur le littoral (pirogues à quai, retour de pêche), sans personne identifiable | 1 800 × 1 010 px (16:9) | `photos.json` → `profils` |
| Articles (grille de trois) | Image de couverture de chaque article | 1 200 × 800 px (3:2) | Directus, champ `cover_image` de `news` |
| Événements de la chronologie (7) | Une photo par événement, de presse ou d'agence, avec autorisation | 1 200 × 800 px (3:2) | `evenements.csv` : `photo`, `photo_credit`, `photo_alt` |
| Portraits | Photo fournie et autorisée par la famille | 800 × 1 000 px (4:5) | lot CSV : `photo`, `photo_credit` ; fichier dans `public/migrations-media/portraits/` |
| Image de partage | Visuel de la section | 1 200 × 630 px | à créer à la publication |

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

## Contrôles exécutés (13/12/2026) et limites

Exécutés sur l'arbre de travail V2.1 (non commité) :

- `npm run migrations:import`, `migrations:check`, `migrations:evenements`, `build-map.mjs` ;
- tests unitaires : 237 réussis, dont 62 pour la section (chiffres clés, cumul, couverture,
  niveaux de confiance, lot de travail jamais publiable, import CSV des événements, adresses
  des fiches) ;
- ESLint + Prettier sur les fichiers touchés, `nuxi typecheck` (0 erreur), `npm run build` ;
- recherche dans le build (`.output`) : aucune fiche fictive, aucun marqueur de donnée de
  travail, aucun nom ni identifiant du fichier de relecture interne ;
- HTML du build servi en local : un seul `<h1>`, `noindex, nofollow`, aucun lien Drive/Docs,
  aucune adresse de réseau social, `?demo=1` sans effet, fiche inconnue en 404, section absente
  du sitemap ;
- parcours automatisé dans Chrome : 41 contrôles sur le build (ouverture et périodes, clic
  carte → carte détaillée, mouvement réduit, cumul, classement, sélection synchronisée, plein
  écran, partage, chronologie et ses filtres, liens d'événement, documents et couvertures,
  sigles, présentation, cibles tactiles) et 18 en démonstration (galerie, filtres, fiche,
  retour arrière, ancien lien `?fiche=`) ; aucun débordement horizontal à 360, 390, 430, 768,
  1 024 et 1 440 px.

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

- [ ] Rédaction : sept événements relus (statut « Brouillon » dans le classeur), textes de
      méthode et dossiers validés.
- [ ] Partenaire : accord écrit d'Ayoba Faye sur la mention et sur chaque fiche ; premier lot
      importé ; `attribution.active` passé à `true`.
- [ ] Familles : accord de diffusion consigné hors dépôt pour chaque portrait ; aucun mineur.
- [ ] Photos : droits et crédits de chaque image (voir « Photos attendues »).
- [ ] Carte : tracé Maroc / Sahara occidental validé ; localités « probables » confirmées avec
      l'OIM (Thialane, Bakous, Diamniadio du Saloum) ou laissées en pointillé.
- [ ] Chiffres : date d'arrêté du CCADM confirmée, rapport du CILMI obtenu.
- [ ] Essais sur de vrais téléphones (iPhone, Android), navigateurs intégrés (WhatsApp,
      Facebook), lecteur d'écran, projecteur de la salle.
- [ ] Retirer `{ name: 'robots', content: 'noindex, nofollow' }` du layout
      (`app/layouts/migrations.vue`) — ou le limiter aux fiches si elles doivent rester hors index.
- [ ] Retirer `/migrations` et `/migrations/**` de `sitemap.exclude` (`nuxt.config.ts`) ;
      décider si les fiches entrent au sitemap.
- [ ] Image de partage dédiée, `useSeoMeta` complet, JSON-LD (`Dataset` / `CollectionPage`,
      avec `key`), `buildLlmsSections()`, puce `CHANGELOG.md`.
- [ ] Vérifier le HTML de production (`curl -A facebookexternalhit`), un seul `<h1>`, canonical.
- [ ] Entrées vers la page : carte d'accueil (`app/pages/index.vue`), liens depuis les articles.
