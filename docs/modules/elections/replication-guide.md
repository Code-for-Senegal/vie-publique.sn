# Guide de réplication de la plateforme électorale

**Mis à jour le** : 16/12/2026

Ce guide sert de point d'entrée à toute équipe qui veut **comprendre, reprendre ou adapter** la
plateforme électorale de Vie Publique Sénégal ([`/elections-senegal`](https://www.vie-publique.sn/elections-senegal)),
pour un autre scrutin ou un autre pays. Il décrit l'état **réel** du code au jour de sa mise à
jour : ce qui existe, ce qui manque, et ce qui dépend d'éléments extérieurs à ce dépôt.

Il ne remplace pas la documentation détaillée du module : il l'organise et renvoie vers elle.

| Besoin | Document de référence |
| --- | --- |
| Collections Directus, champs, relations | [elections-model.md](./elections-model.md) |
| Règles métier du tableau de bord (statuts, onglets, second tour, sièges, statistiques) | [elections-dashboard.md](./elections-dashboard.md) |
| Pages, URLs, composables, endpoints | [elections-pages-architecture.md](./elections-pages-architecture.md) |
| Fichier électoral, bureaux de vote, résultats, contours cartographiques | [elections-geographie.md](./elections-geographie.md) |
| Rapprochement des noms de lieux avec le référentiel géographique | [elections-geo-resolution.md](./elections-geo-resolution.md) |
| Ordre et procédure de saisie, par type de scrutin | [elections-insertion.md](./elections-insertion.md) |
| Dépôt de photos de procès-verbaux par des observateurs | [pvs-upload-system.md](./pvs-upload-system.md), [pvs-upload-deploiement.md](./pvs-upload-deploiement.md) |
| Historique des évolutions du schéma | [deployments/](./deployments/README.md) |

---

## 1. Ce que fait la plateforme aujourd'hui

**En ligne** sur <https://www.vie-publique.sn/elections-senegal> : la **présidentielle 2024** et
les **législatives 2024** (seules élections publiées dans le CMS au 16/12/2026).

| Fonctionnalité | URL | État |
| --- | --- | --- |
| Accueil : élection mise en avant, accès rapides, actualités électorales | `/elections-senegal` | en ligne |
| Historique des scrutins | `/elections-senegal/scrutins` | en ligne |
| Tableau de bord par élection : candidats ou coalitions, résultats, documents | `/elections-senegal/<slug>/…` | en ligne |
| Fiches candidat, coalition, circonscription, coalition × circonscription | `/elections-senegal/<slug>/candidats/…` | en ligne |
| Statistiques (professions, sexe, présence des listes par département) | `/elections-senegal/<slug>/statistiques` | en ligne (présidentielle, législatives) |
| Carte électorale : bureaux de vote par révision du fichier électoral, national et diaspora | `/elections-senegal/carte-electorale/nationale`, `/diaspora`, `/resume` | en ligne |
| Carte des résultats (coalition arrivée en tête par circonscription) | `/elections-senegal/<slug>/carte` | onglet affiché seulement pour une élection non terminée (règle §3.4 de [elections-dashboard.md](./elections-dashboard.md)) |
| Guide de l'électeur (vidéos, par type de scrutin et par langue) | `/elections-senegal/guide-electoral` | en ligne |
| Documents et textes électoraux | `/documents/elections` | en ligne |
| Dépôt de photos de PV par des observateurs authentifiés | `/elections-senegal/<slug>/pvs` | développé ; s'active par élection (`pv_upload_active`) |
| Élections locales : une page par liste communale | `/elections-senegal/<slug>/candidats/circonscription/<département>/<commune>/coalition/<coalition>` | développé ; aucun scrutin local publié à ce jour |

Ce que la plateforme **ne fait pas** : remontée des résultats bureau par bureau, détail des voix
de chaque coalition dans chaque bureau, résultats en temps réel le soir du scrutin, API publique
documentée, OCR des procès-verbaux (voir [§ 11](#11-api-open-data-et-ocr-des-pv--état-réel)).

---

## 2. Architecture technique commune

```text
Navigateur ──▶ Nuxt 4 (rendu serveur, pages /elections-senegal/**)
                 │
                 ├── Nitro : endpoints /api/elections/**, /api/carte/**   (couche serveur, cache)
                 │        │
                 │        └──▶ Directus (CMS headless) ──▶ PostgreSQL
                 │
                 └── Fichiers statiques public/geo/*.geojson (contours)
```

- **Front** : [Nuxt 4](https://nuxt.com) (Vue 3, rendu serveur pour le référencement),
  [Nuxt UI](https://ui.nuxt.com), Tailwind CSS. Cartes : MapLibre GL + deck.gl
  (`app/composables/useMapEngine.ts`, `app/components/map/SenegalMap.vue`) ; graphiques : Chart.js.
- **Couche serveur** : les routes Nitro (`server/api/elections/**`) interrogent Directus avec un
  jeton de service, mettent les réponses en cache et ne renvoient au navigateur que les champs
  utiles. Le navigateur n'appelle **jamais** Directus directement.
- **Données** : [Directus](https://directus.io) sur PostgreSQL. Tout le contenu électoral vit
  dans le CMS ; ce dépôt ne fait que le **lire** (sauf le dépôt de PV, qui écrit des brouillons).
- **Contours** : GeoJSON statiques versionnés dans `public/geo/`, joints aux données par le
  `slug` de l'entité géographique.

Le reste du site (documents, Assemblée nationale, budget…) partage la même architecture. Le
module électoral n'en dépend pas, sauf pour la collection `documents` (textes électoraux) et
les actualités. Règles transversales d'accès aux données :
[`docs/guidelines/guideline-api.md`](../../guidelines/guideline-api.md).

---

## 3. Modèle de données électoral

Référence complète : [elections-model.md](./elections-model.md). Les principes qui comptent pour
une réplication :

1. **Identités pérennes, participations par scrutin.** Un parti ou une coalition
   (`election_political_entities`) et une personne (`election_persons`) sont créés une seule fois
   et réutilisés d'élection en élection. Ce qui est propre à un scrutin (numéro de bulletin, liste,
   position, profession déclarée) vit dans `election_coalition`, `election_electoral_lists` et
   `election_candidates`.
2. **Le fichier électoral n'appartient pas à une élection.** Une révision
   (`election_electoral_files`, national ou diaspora) porte ses bureaux de vote
   (`election_polling_stations`) ; plusieurs élections pointent la même révision.
3. **Résultats normalisés par circonscription** (`election_constituency_results`, une ligne par
   élection × circonscription, coalition gagnante), avec un classement complet facultatif
   (`election_constituency_coalition_results`).
4. **La géographie est déléguée à un référentiel versionné** (`geo_entities`,
   `geo_entity_versions`…) : nom, hiérarchie et population sont datés. Une circonscription ne
   porte qu'une clé `geo_entity`.
5. **Les agrégats sont calculés côté serveur**, jamais dans le navigateur.

Vue d'ensemble des relations : [elections-model.md § Relations principales](./elections-model.md#-relations-principales).

---

## 4. Composants et modules réutilisables

| Brique | Emplacement | Réutilisable tel quel ? |
| --- | --- | --- |
| Pages du module | `app/pages/elections-senegal/` | Oui, après renommage de la route et des textes |
| Tableau de bord (onglets, en-tête, classement, second tour, KPI) | `app/components/elections/dashboard/` | Oui |
| Statistiques (registre de stats) | `app/components/elections/dashboard/stats/` | Oui ; une stat est codée en dur pour les législatives 2024 (métiers des députés élus) |
| Carte unifiée (bureaux, résultats) | `app/components/elections/map/`, `app/components/map/SenegalMap.vue`, `app/composables/useMapEngine.ts` | Oui, avec de nouveaux contours et un nouveau cadrage initial |
| Logique d'accès aux données | `app/composables/elections/` | Oui |
| Endpoints serveur | `server/api/elections/`, `server/api/carte/` | Oui |
| Instantané du référentiel géographique | `server/utils/geoSnapshot.ts` | Oui, si le pays adopte le même référentiel |
| Dépôt de PV (authentification d'observateurs, téléversement) | `server/api/elections/auth/`, `server/api/elections/pvs-upload/`, `app/components/elections/dashboard/PvsTab.vue` | Oui |
| Types TypeScript | `types/` | Oui |

**Spécifique au Sénégal, à adapter** : nombre et nom des niveaux administratifs
(région → département → arrondissement → commune), zones de la diaspora (8), mode de calcul des
sièges des législatives (national + départemental), seuils (quotient national, majorité absolue),
libellés « département », « coalition », graphies de la DAF.

**Plus utilisé, à ne pas reprendre** : trois endpoints relayant une API externe des législatives
2024 (`server/api/elections/pvs/[source].get.ts`, `bureaux-temoins.get.ts`,
`results/departments.get.ts`, variables `SUNU_ELECTION_API_*`) ne sont plus appelés par les pages
depuis la suppression de l'ancien système de soirée électorale (juillet 2026). Les collections
`carte`, `election_map_national` et `election_map_diaspora` sont un repli technique en voie de
retrait ([elections-geographie.md § 7](./elections-geographie.md#7-transition)).

---

## 5. Types de scrutins pris en charge

| Type (`elections.type`) | Circonscriptions | Listes | Particularités |
| --- | --- | --- | --- |
| `presidential` | départements + diaspora | `national` | deux tours possibles (`rounds = 2`, `election_date_round_2`, champs `round_2_*`), majorité absolue |
| `legislative` | départements + diaspora | `national` + `departmental` + `diaspora` | sièges = proportionnelle nationale + majoritaire départemental |
| `locale` | communes (et villes) | `communale` | une page par liste communale ; agrégation par département via le référentiel |

Statuts d'une élection : `scheduled` → `registration` → `campaign` → `ongoing` → `completed`. Ils
pilotent l'élection mise en avant et les onglets visibles ([elections-dashboard.md § 3](./elections-dashboard.md#3-règles-métier)).

Un autre type de scrutin (référendum, sénatoriales, scrutin à un tour sur liste unique) demande
d'étendre la valeur `type`, les règles d'onglets et, si le calcul des résultats diffère, les
endpoints de résultats.

---

## 6. Sources, collecte, traitement et validation des données

| Donnée | Source au Sénégal | Comment elle entre dans le CMS |
| --- | --- | --- |
| Élections, dates, chiffres de participation | Conseil constitutionnel, Direction générale des élections (DGE) | saisie dans Directus |
| Partis, coalitions, listes, candidats | listes officielles publiées | saisie dans Directus ou scripts d'import |
| Fichier électoral, bureaux de vote | Direction de l'automatisation des fichiers (DAF), arrêtés de révision | scripts d'import (dépôt de données, [§ 10](#10-scripts-dimportation-et-données-de-démonstration)) |
| Résultats par circonscription | Conseil constitutionnel (résultats définitifs) | saisie ou import |
| Référentiel géographique, population | Journal officiel (décrets de découpage), ANSD (recensement 2023) | chaîne dédiée du référentiel |
| Textes électoraux | Journal officiel, institutions | collection `documents` |

Règles de traitement appliquées :

- **Ordre de saisie** imposé par les clés étrangères : élection → circonscriptions → entités
  politiques et participations → listes → personnes et candidatures → tête de liste → fichier
  électoral, bureaux, résultats ([elections-insertion.md](./elections-insertion.md)).
- **Rechercher avant de créer** une entité politique ou une personne, pour éviter les doublons
  entre élections.
- **Rapprochement des noms de lieux** par un dictionnaire de graphies par source (la DAF écrit
  `BIRKILANE`, le Journal officiel `Birkelane`), jamais par comparaison approximative
  ([elections-geo-resolution.md](./elections-geo-resolution.md)).
- **Validation** : statut `draft` / `published` dans Directus ; les scripts d'import tournent
  d'abord à blanc (`--execute` pour écrire) et produisent des fichiers de revue ; les PV déposés
  par les observateurs arrivent en `draft` et ne sont publiés qu'après relecture.

---

## 7. Cartographie et référentiels géographiques

Détail : [elections-geographie.md § 2.1 et § 3](./elections-geographie.md#21-le-référentiel-géographique-versionné).

| Fichier (`public/geo/`) | Contenu | Provenance |
| --- | --- | --- |
| `senegal-regions.geojson` | 14 régions | codes OCHA COD-AB |
| `senegal-departements.geojson` | 46 départements | codes OCHA COD-AB (v02, 2024) |
| `senegal-communes.geojson` | 553 communes (549 polygones, 4 points) | OpenStreetMap, complété par GADM pour 4 communes |
| `senegal-communes-labels.geojson` | points d'étiquetage des communes | dérivé du précédent |

La jointure données ↔ contours se fait **uniquement par slug** (`geo_slug` dans les réponses
d'API, propriété `slug` des features). Une commune sans limite connue est affichée en point,
jamais avec un polygone approximatif.

> ⚠️ **Licences des contours.** Le code est sous AGPL v3, mais les contours ne le sont pas :
> les données OpenStreetMap sont sous licence **ODbL** (attribution et partage à l'identique),
> GADM et OCHA COD-AB ont leurs propres conditions d'utilisation. Toute réutilisation doit
> vérifier ces conditions et conserver les attributions.

Pour un autre pays : produire les contours de chaque niveau avec une propriété `slug` stable,
les simplifier (mapshaper), vérifier l'absence de chevauchements, puis créer les entités
correspondantes dans le référentiel.

---

## 8. Installation et configuration

Prérequis : **Node.js 22 ou plus récent** (`engines` de `package.json` ; la CI et l'image Docker
utilisent Node 24), npm, et une instance **Directus** accessible contenant le schéma électoral.

```bash
git clone https://github.com/vie-publique-senegal/vie-publique.sn.git
cd vie-publique.sn
npm install
cp .env.example .env   # puis renseigner les valeurs
npm run dev            # http://localhost:3000
```

Variables nécessaires au module électoral :

| Variable | Rôle |
| --- | --- |
| `CMS_API_URL` | URL de Directus, **sans barre oblique finale** |
| `NUXT_CMS_API_KEY` | jeton de service Directus (lecture des collections électorales et du référentiel) |
| `NUXT_PUBLIC_SITE_URL` | URL publique du site (référencement, liens absolus) |

Les autres variables de `.env.example` (paiement, e-mails, notifications, recherche, chat)
concernent d'autres modules : leur absence n'empêche pas le module électoral de s'afficher.
`SUNU_ELECTION_API_*` n'est plus nécessaire ([§ 4](#4-composants-et-modules-réutilisables)).

Production : image Docker (`Dockerfile.optimized`, `NITRO_PRESET=node-server`) ou Nixpacks ;
voir [`docs/infra/deployment.md`](../../infra/deployment.md).

---

## 9. Initialiser Directus

Le site **ne crée pas** son schéma : il attend un Directus déjà structuré. Chez Vie Publique, le
schéma et les imports sont posés **par script**, d'un environnement à l'autre, depuis le dépôt
de données `vpsn-data-platform` (anciennement `vpsn-scripts`), dossier `modules/elections/` :

| Élément | Emplacement dans le dépôt de données |
| --- | --- |
| Définitions des collections propres au module (exportées du dev) | `modules/elections/schemas/` |
| Champs ajoutés aux collections partagées | `modules/elections/schema-patches/` |
| Outils de pose du schéma | `tools/directus-schema/` |
| Rôle `Observateur electoral` et ses droits | `modules/elections/scripts/schema-acces-pv.mjs` |
| Procédure de bout en bout, avec les attendus | `modules/elections/RUNBOOK.md` |
| Chaîne du référentiel géographique | `modules/ref-geo/` |

> ⚠️ **Ce dépôt de données est privé.** Une équipe extérieure ne peut donc pas, aujourd'hui,
> reconstruire le schéma à partir des seuls dépôts publics : elle doit le recréer à la main à
> partir de [elections-model.md](./elections-model.md) et [elections-geographie.md](./elections-geographie.md),
> qui décrivent toutes les collections et tous les champs lus par le site.

À faire après création du schéma, dans tous les cas :

1. créer un **rôle de lecture** pour le jeton du site, avec le droit `Read` sur toutes les
   collections électorales, le référentiel `geo_*`, `documents` **et les tables de jonction**
   (sans ce droit, les relations imbriquées disparaissent sans erreur — voir `CLAUDE.md`,
   § Conventions de nommage Directus) ;
2. pour le dépôt de PV, créer le rôle `Observateur electoral` (création dans `election_pvs` et
   `directus_files`, statut forcé à `draft`) ([pvs-upload-deploiement.md](./pvs-upload-deploiement.md)) ;
3. publier au moins une élection (`status` autre que `draft`/`archived`) : le tableau de bord
   n'affiche rien sinon.

### Rendre le schéma réutilisable sans exposer l'infrastructure

Méthode proposée pour publier ce qui manque (à faire par l'équipe Vie Publique) :

1. **Exporter le schéma**, pas les données : `npx directus schema snapshot` sur l'environnement de
   développement, filtré aux collections `election*`, `geo_*` et à leurs jonctions. Le dossier
   `schemas/` actuel ne couvre que les collections récentes ; les collections historiques
   (`elections`, `election_coalition`, `election_electoral_lists`, `election_candidates`,
   `election_constituencies`) n'y figurent que sous forme de correctifs.
2. **Ne copier que** : le snapshot, `tools/directus-schema/`, une version du RUNBOOK sans
   adresses ni noms d'environnements, et un jeu de démonstration fictif.
3. **Exclure** : fichiers `.env`, configuration d'outils internes, journaux et notes de travail,
   rapports d'exécution, fichiers de fusion d'identités tirés de la
   production, scripts propres à la production (alignement ou complétion depuis la
   prod).
4. **Contrôler** avant publication : analyse de secrets (gitleaks ou équivalent) sur
   l'historique complet du nouveau dépôt, relecture humaine, puis publication dans un dépôt
   public **neuf** (sans l'historique du dépôt privé), sous licence ouverte.

---

## 10. Scripts d'importation et données de démonstration

- **Ce dépôt ne contient aucun script d'import électoral** ni jeu de données de démonstration
  pour ce module.
- Les scripts d'import et de reprise (bureaux de vote, résultats, identités pérennes,
  rattachement géographique) sont dans le dépôt de données privé
  (`modules/elections/scripts/`). Ils fonctionnent à blanc par défaut et sont idempotents.
- Le dépôt public de la **plateforme du Bénin**
  ([election.blogueurs.bj](https://github.com/vie-publique-senegal/election.blogueurs.bj)) fournit
  un exemple public de chaîne d'import : `scripts/generate_seed.py` (transformation du fichier
  Excel de la liste électorale en JSON), `scripts/import_to_directus.mjs` (injection dans
  Directus) et un dossier `seed/`.

Un jeu de démonstration fictif (une élection, quelques circonscriptions, deux coalitions, des
candidats inventés) reste à produire : c'est le manque le plus bloquant pour une prise en main
rapide ([§ 14](#14-limites-actuelles-et-dépendances-externes)).

---

## 11. API, open data et OCR des PV : état réel

| Élément | État au 16/12/2026 |
| --- | --- |
| **API publique documentée** | **Non disponible.** Les endpoints `/api/elections/**` répondent en JSON sans authentification, mais ce sont des routes internes au site : non documentées pour un usage externe, non versionnées, susceptibles de changer, limitées à 60 requêtes par minute et par adresse IP en production. |
| **Open data (jeux téléchargeables)** | **Non disponible** pour le module électoral : pas d'export CSV ni JSON ni de catalogue. Les contours `public/geo/*.geojson` sont téléchargeables (sous leurs licences d'origine, [§ 7](#7-cartographie-et-référentiels-géographiques)). |
| **OCR des procès-verbaux** | **Non implémenté.** Le module PV collecte des **photos** de PV déposées par des observateurs authentifiés, enregistrées en brouillon ; aucune extraction automatique des chiffres. L'OCR mentionné dans le README général concerne la chaîne de traitement des documents publics, pas les PV. |
| Dépôt de PV par des observateurs | Implémenté ([pvs-upload-system.md](./pvs-upload-system.md)). |

Ces trois éléments apparaissent dans la présentation du projet sur la
[fiche de l'Election Civic Tech Fund](https://electioncivictechfund.africtivistes.com/fr/projects/4) :
ils restent à livrer et ne doivent pas être présentés comme disponibles d'ici là.

---

## 12. Adapter la plateforme à un nouveau pays

Ordre conseillé, du plus structurant au plus cosmétique :

1. **Référentiel géographique** : lister les niveaux administratifs et électoraux, attribuer un
   `slug` stable à chaque entité, produire les contours, recenser les graphies de chaque source.
   C'est le travail le plus long.
2. **Système électoral** : types de scrutins, nature des circonscriptions, mode d'attribution des
   sièges, nombre de tours, diaspora ou non. Adapter les valeurs de `type`, de `nationale_type`,
   les règles d'onglets et le calcul des sièges.
3. **Schéma Directus** : recréer les collections ([§ 9](#9-initialiser-directus)) et les droits.
4. **Données** : importer le référentiel, puis les élections dans l'ordre de
   [elections-insertion.md](./elections-insertion.md).
5. **Interface** : route (`/elections-senegal`), libellés (« département », « coalition »),
   cadrage initial de la carte, zones de la diaspora, textes du guide de l'électeur, langues des
   vidéos, identité visuelle.
6. **Référencement** : URL du site, sitemap (`server/api/__sitemap__/urls.ts`), métadonnées.
7. **Cadre juridique** : vérifier le droit local sur la publication de données personnelles de
   candidats, de résultats provisoires et de photos de PV.

Deux options de départ :

- **Reprendre ce dépôt** et désactiver les autres modules : on bénéficie de toutes les
  évolutions, mais le dépôt est volumineux et généraliste.
- **Repartir d'un projet Nuxt + Directus dédié**, en reprenant le modèle et les composants
  utiles : c'est le choix fait pour le Bénin ([§ 15](#15-retour-dexpérience-de-ladaptation-au-bénin)).

---

## 13. Ressources humaines et techniques nécessaires

Profils mobilisés pour faire vivre la plateforme (une même personne peut en tenir plusieurs) :

- **développement** front et serveur (Vue/Nuxt, TypeScript) ;
- **administration Directus** (schéma, rôles, jetons, sauvegardes) ;
- **données** : collecte auprès des sources officielles, import, rapprochement géographique,
  contrôle qualité ;
- **cartographie** : production et contrôle des contours ;
- **édition** : saisie, relecture et publication des fiches, des guides et des documents ;
- **validation** : relecture des PV déposés et des résultats avant publication.

Infrastructure : un serveur Node.js pour le site, une instance Directus avec PostgreSQL (Redis
recommandé pour le cache), un stockage de fichiers pour les médias. La pile et les coûts de
fonctionnement de Vie Publique sont détaillés publiquement sur
[Les coulisses d'une civic tech](https://www.vie-publique.sn/tech/coulisses-civic-tech).

---

## 14. Limites actuelles et dépendances externes

| Limite ou dépendance | Conséquence |
| --- | --- |
| Schéma Directus et scripts d'import dans un **dépôt privé** | réplication possible, mais en recréant le schéma à la main à partir de la documentation |
| Pas de **jeu de démonstration** | impossible de lancer le module localement sans données réelles |
| Pas d'**API publique** documentée, pas d'**export open data**, pas d'**OCR** | voir [§ 11](#11-api-open-data-et-ocr-des-pv--état-réel) |
| Résultats au niveau **circonscription** seulement (gagnant + classement facultatif) | pas de résultats par bureau de vote |
| **Directus** | dépendance forte : modèle, droits et API reposent sur lui |
| Fond de carte en **tuiles CARTO** (`app/config/map-presets.ts`) | service externe, conditions d'usage à vérifier pour un autre déploiement |
| Licences des **contours** (ODbL, GADM, OCHA) | à respecter, distinctes de l'AGPL |
| Spécifications fonctionnelles d'origine dans un document interne | la documentation du dépôt est la référence publique |

---

## 15. Retour d'expérience de l'adaptation au Bénin

La **plateforme électorale du Bénin** a été développée par Vie Publique Sénégal pour
l'Association des blogueurs du Bénin : <https://election.blogueurs.bj>, code public sous AGPL v3
dans [vie-publique-senegal/election.blogueurs.bj](https://github.com/vie-publique-senegal/election.blogueurs.bj)
(dépôt créé en mars 2026).

Constats tirés de la comparaison des deux dépôts :

| Sujet | Sénégal | Bénin |
| --- | --- | --- |
| Base technique | Nuxt 4 + Directus, module d'un site généraliste | Nuxt 4 + Directus, **projet dédié** à l'élection |
| Cartographie | MapLibre GL + deck.gl | Leaflet |
| Découpage | région → département → arrondissement → commune, + diaspora | département → commune → arrondissement (→ village) |
| Fichier électoral | révisions DAF, importées par scripts privés | Liste électorale informatisée (LEI), importée par scripts **publics** (`scripts/`, `seed/`) |
| Procès-verbaux | même mécanisme : rôle observateur, collection `election_pvs`, champ `pv_upload_active` | repris |
| Spécifique | statistiques, identités pérennes, référentiel versionné | signalement d'incidents, activation des rubriques par variables d'environnement |

Enseignements :

- le **modèle de données** et le **mécanisme de dépôt de PV** se transposent d'un pays à l'autre
  sans changement de fond ;
- l'essentiel de l'adaptation porte sur le **référentiel géographique** et l'**import du fichier
  électoral**, propres à chaque pays ;
- un **projet dédié** est plus simple à reprendre qu'un module extrait d'un site généraliste,
  au prix d'une maintenance séparée ;
- rendre publics les **scripts d'import et un jeu de données d'amorçage**, comme pour le Bénin,
  facilite la réplication : c'est ce qui manque encore côté Sénégal ([§ 9](#9-initialiser-directus)).

---

## 16. Licence et contribution

- **Code** : [GNU AGPL v3](../../../LICENSE) depuis décembre 2026 (les versions antérieures restent
  disponibles sous GPL v3). Toute version modifiée doit rester sous AGPL v3 et publier son code
  source, qu'elle soit distribuée ou seulement **mise en ligne** : un site qui fait tourner une
  version modifiée doit offrir à ses utilisateurs l'accès à son code source.
- **Contours géographiques** : licences d'origine ([§ 7](#7-cartographie-et-référentiels-géographiques)).
- **Contenus et données du CMS** : non inclus dans ce dépôt.
- **Contribuer** : [CONTRIBUTING.md](../../../CONTRIBUTING.md) (signalement, propositions, pull
  requests, Conventional Commits), [code de conduite](../../../CODE_OF_CONDUCT.md),
  [politique de sécurité](../../../SECURITY.md).
- Toute évolution du schéma électoral se documente dans [deployments/](./deployments/README.md).

---

## 17. Origine du projet et Election Civic Tech Fund

**Origine.** Le module électoral est né pour les **législatives de novembre 2024**, sous la forme
d'une « soirée électorale » (`/elections/**`). Il a été remplacé à partir de décembre 2025 par un
tableau de bord générique, multi-scrutins (`/elections-senegal`) ; l'ancien système a été
supprimé en juillet 2026 et ses adresses redirigées
([elections-pages-architecture.md](./elections-pages-architecture.md)).

**Financement.** La « Plateforme électorale citoyenne » a été soutenue par l'
[Election Civic Tech Fund](https://electioncivictechfund.africtivistes.com/fr/projects/4)
d'AfricTivistes, sur la période **novembre 2025 – octobre 2026** (source : page
[Financement et indépendance](https://www.vie-publique.sn/a-propos/financement-independance)).
Les réalisations associées :

| Réalisation | Lien | Code |
| --- | --- | --- |
| Plateforme électorale du Sénégal | <https://www.vie-publique.sn/elections-senegal> | ce dépôt (AGPL v3) |
| Plateforme électorale du Bénin | <https://election.blogueurs.bj> | [election.blogueurs.bj](https://github.com/vie-publique-senegal/election.blogueurs.bj) (AGPL v3) ; plateforme du projet béninois *Vigilant Civic Voice*, suivi séparément par le Fonds |
| Observatoire numérique de la décentralisation | — | [ectf-observatoire](https://github.com/vie-publique-senegal/ectf-observatoire) (infrastructure de déploiement ; licence non encore déclarée) |

Répartition chronologique, établie à partir de l'historique Git et des dates de création des
dépôts (le rattachement budgétaire détaillé relève des rapports au bailleur, non publiés ici) :

| Période | Éléments |
| --- | --- |
| **Avant la subvention** (2024 – octobre 2025) | site Vie Publique (2024) ; soirée électorale des législatives 2024 ; premières pages du module électoral |
| **Pendant la subvention** (novembre 2025 – octobre 2026) | tableau de bord multi-scrutins, guide de l'électeur et textes électoraux (déc. 2025 – janv. 2026) ; carte électorale nationale et diaspora (janv. – févr. 2026) ; statistiques électorales (févr. 2026) ; plateforme du Bénin (mars – mai 2026) ; dépôt de PV par les observateurs (mai 2026) ; identités pérennes, carte électorale pilotée par révision du fichier électoral, référentiel géographique et contours communaux (juillet 2026) ; pages par liste communale des locales (octobre 2026) ; dépôt de l'Observatoire (créé le 28 octobre 2026) |
| **Après la subvention** (depuis novembre 2026) | poursuite de l'Observatoire (dernières modifications du dépôt en novembre 2026) ; aucune évolution du module électoral à ce jour |
