# Observatoire des migrations (`/migrations`)

> **État : V2 en test local** (présentation du 21 décembre 2026). Refonte complète de la V1 :
> identité bleu océan + blanc, ouverture cartographique, explorateur de territoires, série
> Frontex mensuelle, chronologie, portraits, exports. Données réelles consolidées le 12/12/2026.
> Page en `noindex`, hors sitemap, sans entrée sur l'accueil. Rien n'est déployé.
> Briefs d'origine : `PROMPT-MIGRATIONS-V1.md` puis `PROMPT-MIGRATIONS-V2.md` (non versionnés) —
> **le brief V2 remplace les règles visuelles de la V1**, pas ses règles de lecture des données.
>
> Docs liés : [pistes pour le futur site dédié](./site-dedie-pistes.md) ·
> [schéma Directus proposé (événements, portraits)](./schema-directus-propose.md).

Une **seule page longue**, neuf sections ancrées, un seul défilement natif :

| Ancre | Section | Contenu |
| --- | --- | --- |
| `#vue-ensemble` | Ouverture | Bandeau bleu océan pleine largeur : H1, deux actions, carte réelle de la côte, bande de 3 chiffres ; puis « Point de situation » de l'année en cours, sur blanc |
| `#arrivees` | Les arrivées aux Canaries | Années complètes ; cumul à date égale (2 unités, 2 échelles) ; **Focus Sénégal** (courbe + matrice Frontex) ; « Pourquoi les chiffres diffèrent-ils ? » |
| `#bilan-humain` | Le bilan humain des traversées | Séquence bleu nuit (composition typographique) ; barres empilées route atlantique + autres routes ; période partielle à part |
| `#profils` | Qui part du Sénégal ? | Sélecteur de période ; personnes et embarcations ; nationalités ; hommes/femmes/enfants ; opérations CILMI à part |
| `#carte` | Explorer les territoires | Une carte, trois vues locales : Route atlantique · Départs au Sénégal · Événements |
| `#actualites` | Actualités et chronologie des drames | À la une, brèves (Directus), chronologie par année et localité (événements validés) |
| `#visages` | Les visages du drame | Galerie + fiche de lecture ; état vide tant qu'aucun lot n'est importé |
| `#ressources` | Dossiers et documents | Dossiers, récits de terrain, documents VP, rapports d'origine filtrables (année, organisme) |
| `#sources` | Sources et méthode | Trois réserves essentielles, méthode dépliable, répertoire filtrable, sigles |

Les identifiants d'ancre sont des **URL publiques** (`app/config/migrations.ts`) : ne pas les
renommer. Les sept ancres V1 sont conservées ; `actualites` et `visages` sont nouvelles. Chaque
figure a aussi son ancre (`#fig-…`), utilisée par « Partager » et le mode présentation.

**Paramètres d'URL** (lus au setup, jamais écrits au clic ; produits par « Partager ») :
`periode` (départs, partagé entre `#profils` et la carte), `organisme` (sources et rapports),
`vue` (`route` \| `departs` \| `evenements`), `indicateur` (`pirogues`), `lieu` (lieu, pays ou
événement sélectionné), `historique=1` (matrice Frontex complète), `annee` (rapports),
`localite` (chronologie), `annee-visages`, `fiche` (portrait ouvert).
`demo=1` : **serveur de développement uniquement**, voir « Aperçu local ».

## Fichiers

| Rôle | Fichier |
| --- | --- |
| Layout autonome, en-tête collant, thème (variables CSS) | `app/layouts/migrations.vue` |
| Page (sections, filtres, section active) | `app/pages/migrations/index.vue` |
| Sections, entrées d'en-tête, vues de carte, états partagés | `app/config/migrations.ts` |
| Composants | `app/components/Migrations/` (`Figure`, `Map`, `Explorer`, `FrontexChart`, `FrontexMatrix`, `TollStack`, `Chronology`, `Portraits`, `Presenter`, `Sommaire`…) |
| Instantané des données chiffrées (seul fichier de chiffres lu par le site) | `app/assets/data/migrations/snapshot.json` |
| Fond de carte projeté (2 vues) | `app/assets/data/migrations/map.json` |
| Événements validés / portraits publiés (**vides** à ce jour) | `app/assets/data/migrations/evenements.json`, `portraits.json` |
| Logique pure (modèle, validation, CSV) | `shared/migrations.ts` |
| Adaptateurs éditoriaux en liste blanche (événements, portraits, lecture CSV) | `shared/migrations-editorial.ts` |
| Types | `types/migrations.ts` |
| Contenus Directus liés (lecture seule) | `server/api/migrations/ressources.get.ts` |
| Import, validation, carte, portraits | `scripts/migrations/` (`source/annexe-v2.json`, `source/lieux.json`, `source/editorial.json`, `source/modele-portraits.csv`) |
| Tests + fiches techniques anonymes | `test/unit/migrations/model.test.ts`, `test/fixtures/migrations/demo.ts` |

## Mettre à jour les données

Le site ne contacte **jamais** Google Sheets. Tout vit dans des fichiers versionnés.

**Chiffres** — `npm run migrations:import`

1. Exporter le classeur au format de `scripts/migrations/source/annexe-v2.json` : observations,
   catalogue des sources, `complementFrontex` (mois publiés par année + `dernierMois`),
   `cartesOIM` (lieu, pirogues, personnes estimées par bulletin).
2. Source nouvelle → langue, période, groupe dans `source/editorial.json` (contenu **public**).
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

**Portraits** — `npm run migrations:portraits -- /chemin/hors-depot/lot.csv` (voir « Les visages
du drame »). `-- --vider` retire toutes les fiches.

**Événements** — saisie dans `evenements.json` selon le schéma de
[`schema-directus-propose.md`](./schema-directus-propose.md), en attendant la collection.

Les titres de graphiques, les pourcentages (−62 %, +73 %), l'écart CILMI / Frontex et la part
« autres routes » sont **calculés** : rien à retoucher dans la page quand un chiffre change.

## Règles de lecture (à ne pas casser)

- Année complète ≠ cumul partiel : 2026 n'est comparé qu'à la même période de 2025.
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
- **Événements** : un événement ≠ un article ; chiffres « confirmé / provisoire / inconnu » ;
  jamais de chiffre déduit par soustraction ; les révisions restent visibles ; la veille de
  presse ne s'ajoute à aucun total officiel.
- **Portraits** : une disparition n'est pas un décès ; la galerie n'est ni un bilan ni une liste
  exhaustive (aucun compteur) et ne s'ajoute à aucun décompte.

## Lieux de départ (cartes OIM)

`scripts/migrations/source/lieux.json` décide, pour chaque toponyme transcrit, s'il est **placé**
(coordonnées + référence OpenStreetMap) ou **suspendu** (tableau seulement, aucun repère).
Jamais de coordonnées saisies sans référence ; jamais de plage précise, d'itinéraire ou de suivi
en temps réel.

| Toponyme du bulletin | Décision (12/12/2026) |
| --- | --- |
| Dakar, Joal / Joal Fadiouth, Foundiougne, Bossinkang | Placés (correspondance unique dans OpenStreetMap) |
| Diamniadio (îles du Saloum) | Placé sur le village du delta du Saloum (nœud OSM 3329032905), **pas** sur la commune proche de Dakar. Position à confirmer localement |
| Thiallane, Bakouss, Niafourang | **Suspendus** : graphie ou localité non confirmée. Candidats non retenus : « Thialane » (dép. de Foundiougne), « Niafarang » (Bignona) |

Pour lever une suspension : confirmer la localité, renseigner `osm`/`lat`/`lon`, passer
`placement` à `place`, relancer `build-map.mjs` puis `migrations:import`.

## Les visages du drame (portraits)

Règles **non négociables** (brief V2) : import uniquement depuis un lot éditorial autorisé ;
**aucune collecte sur les réseaux sociaux** ; ne livrer au navigateur que les champs publics
validés ; contacts des familles, preuves d'accord et notes de travail **hors du dépôt, du HTML
et des exports** ; **aucune fiche identifiable de mineur** ; pas de formulaire de signalement.

- Le journaliste partenaire qui coordonne la sélection remplit un CSV au format de
  `scripts/migrations/source/modele-portraits.csv` (colonnes publiques uniquement) et le
  transmet hors dépôt. `npm run migrations:portraits -- <lot.csv>` écrit `portraits.json`.
- `toPublicPortraits()` est une **liste blanche** : toute colonne inconnue est ignorée. Une
  fiche n'est publiée que si `validation = publie`, `accord_diffusion = oui`, `mineur = non`
  (vide = écartée), `suspendu ≠ oui`, avec nom public, statut (`disparu` / `decede`), récit,
  dernières nouvelles et date de mise à jour. Photo sans crédit = pas de photo.
- **Retrait rapide** : `suspendu = oui` (ou ligne supprimée) puis réimport ; en urgence,
  `-- --vider`. Les photos vont dans `public/migrations/portraits/` (les retirer aussi).
- « Demander une correction ou un retrait » mène à la page `/contact` existante.
- Sans lot importé, la section affiche un état vide rédigé. Le nom du journaliste partenaire
  n'est **pas** affiché (à décider avec lui).

## Aperçu local des contenus à venir

`http://localhost:3000/migrations?demo=1` charge des **fiches techniques anonymes**
(`test/fixtures/migrations/demo.ts` : ni nom réel, ni photo, ni fait réel) pour voir la galerie,
la fiche, la chronologie et la vue « Événements ». Le bloc est gardé par `import.meta.dev` :
il n'existe pas dans le build de production.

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
- Photos : aucune n'est affichée (aucune photo documentaire créditée fournie). Ouverture et
  séquence du bilan = composition cartographique / typographique.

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

## Contrôles exécutés (12/12/2026) et limites

Exécutés : `migrations:import` / `migrations:check` ; tests unitaires ; contrôle de types ;
ESLint + Prettier sur les fichiers touchés ; build de production ; parcours automatisé dans
Chrome (1440, 768, 390, 360 px) : défilement sans clic, ancres anciennes et nouvelles, retour
arrière, sommaire mobile, gestes tactiles émulés sur la carte, filtres locaux, partage, CSV, PNG,
mode présentation, états vides, fiche de portrait au clavier, retrait d'une fiche, absence de
données de travail dans la réponse du serveur, non-régression d'autres pages.

**Non testés** : vrai iPhone / Android, navigateur intégré d'une appli (WhatsApp, Facebook),
retour depuis un PDF, lecteur d'écran réel. Les gestes tactiles ont été **émulés** dans Chrome.
Le document Google (architecture, cahier des charges, benchmark) et les prototypes jappandal
n'ont pas été lus : seuls les briefs V1 et V2 ont été suivis.

## Avant publication

1. Lever le `noindex` (layout) et retirer `/migrations` de `sitemap.exclude` (`nuxt.config.ts`).
2. Carte : valider le tracé Maroc / Sahara occidental (Natural Earth les sépare) ; confirmer
   Diamniadio (Saloum) et les trois toponymes suspendus.
3. Portraits : premier lot validé, photos créditées, décision sur la mention du journaliste
   partenaire, canal de correction/retrait (aujourd'hui `/contact`).
4. Événements : premiers événements validés (ou collection Directus, cf. schéma proposé).
5. Valider les deux dossiers et les textes de méthode ; fournir logo, photos documentaires
   créditées et partenaires confirmés (aucun n'est affiché).
6. Confirmer la date d'arrêté des chiffres du CCADM et obtenir le rapport du CILMI.
7. Image de partage dédiée, `buildLlmsSections()`, puce `CHANGELOG.md`.
8. Entrées vers la page : carte d'accueil (`app/pages/index.vue`), lien depuis les articles.
