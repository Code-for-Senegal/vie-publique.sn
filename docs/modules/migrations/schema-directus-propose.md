# Observatoire des migrations — schéma Directus proposé (événements, portraits)

> **Proposition, rien n'est créé** (consigne du brief V2.1 : aucune collection sans
> validation). La V2.1 lit deux fichiers locaux
> (`app/assets/data/migrations/evenements.json` — 7 événements —, `portraits.json` — vide),
> alimentés par des fichiers CSV (`scripts/migrations/source/modele-evenements.csv`,
> `modele-portraits.csv` : ce sont les modèles de colonnes à jour) à travers des adaptateurs
> typés (`shared/migrations-editorial.ts`). Ce document décrit les collections qui pourraient
> les remplacer. Conventions : `CLAUDE.md` § « Conventions de nommage Directus » — famille
> **module métier** (`<domaine>_<entité>`), champs en anglais `snake_case`, `status` =
> `draft` / `published` / `archived`.

## Principe de sécurité (à respecter quel que soit le schéma)

L'API publique du site ne doit demander **que les champs publics**, par liste explicite
(`fields: [...]`, jamais `*`), et ne lire que `status = published`. Les données de travail des
portraits (contacts des familles, preuves d'accord) **ne vont pas dans ces collections** : si
elles doivent un jour vivre dans Directus, c'est dans une collection séparée, sans droit de
lecture pour le rôle du token du site. Tant que ce cloisonnement n'est pas en place, elles
restent hors du CMS.

## `migration_event` — un fait daté, situé, sourcé

| Champ | Type | Rôle |
| --- | --- | --- |
| `id`, `status`, `date_created`, `date_updated` | standard | `date_updated` = « mis à jour le » |
| `title`, `slug`, `summary` | string / text | Titre et résumé publics |
| `event_date` | date | Date du fait |
| `place_name` | string | Nom public du lieu |
| `event_type` | string | Nature du fait (« Naufrage », « Secours en mer »…) |
| `event_date_label` | string, nullable | Précision quand la date est une période ou une attribution |
| `toll_attribution` | string, nullable | À qui le bilan est attribué (autorité, média) |
| `place_nature` | enum `departure` / `last_news` / `incident` / `residence` | Ce que désigne le lieu — quatre natures jamais confondues |
| `place_key` | string, nullable | Clé d'un lieu **placé** de `lieux.json` ; vide = pas de position publique fiable |
| `figures` | Repeater (json) : `key` (`boats` / `aboard` / `rescued` / `deaths` / `missing` / `other`), `label`, `value` (nullable), `figure_status` (`confirmed` / `provisional` / `unknown`) | Jamais de valeur déduite par soustraction |
| `revisions` | Repeater (json) : `date`, `label`, `value`, `source` | Les anciens bilans restent visibles |
| `sources` | Repeater (json) : `title`, `media`, `url`, `date` | Un événement ≠ un article : plusieurs sources par événement |
| `cover_image`, `photo_credit`, `photo_alt` | file / string | Photo publiée seulement avec crédit |
| `story` | M2O → `news` ou `dossiers`, nullable | Active « Lire le récit » |
| `featured` | boolean | « À la une » |

Correspondance avec le type `MigrationsEvent` : `event_date` → `dateFait`, `place_*` → `lieu`,
`figures` → `chiffres`, etc. L'adaptateur `toPublicEvents()` garde ses règles (date, lieu
qualifié et au moins une source publique obligatoires).

## `migration_portrait` — fiche publique d'une personne

| Champ | Type | Rôle |
| --- | --- | --- |
| `id`, `status`, `date_updated` | standard | `published` seulement après validation éditoriale |
| `public_name` | string | Nom d'affichage autorisé |
| `slug` | string, unique | Adresse de la fiche `/migrations/visages/<slug>` |
| `person_status` | enum `missing` / `deceased` / `found` | Situation actuelle **vérifiée** ; une disparition n'est pas un décès |
| `age_label`, `departure_date`, `departure_place` | string, nullable | Tels que validés ; lieu de départ ≠ localité d'origine |
| `timeline` | Repeater (json) : `date`, `text` | Fil des informations disponibles |
| `links` | Repeater (json) : `type` (`video` / `report` / `publication` / `article`), `media`, `title`, `url` | Jamais une adresse de réseau social reprise comme preuve de la situation actuelle |
| `last_verified` | date | Date de dernière vérification |
| `last_news` | string | Date ou année validée (« mars 2025 ») |
| `locality` | string, nullable | Localité générale, si validée |
| `story` | text | Récit validé |
| `photo`, `photo_credit` | file / string | Pas de photo sans crédit |
| `source_title`, `source_url` | string | Source publique validée |
| `consent_confirmed` | boolean | **Drapeau seulement** (la preuve reste hors CMS) |
| `is_minor` | boolean | `true` → jamais publié dans cette version |
| `suspended` | boolean | Retrait immédiat sans suppression |
| `event` | M2O → `migration_event`, nullable | Lien vers l'événement |

L'API du site filtrerait `status = published`, `consent_confirmed = true`, `is_minor = false`,
`suspended = false`, et ne demanderait que les champs publics.

### Portraits mis en avant sur le tableau de bord (bandeau « Les visages du drame »)

Aujourd'hui : fichier tenu à la main `app/assets/data/migrations/visages-accueil.json`
(quatre `slug` dans l'ordre d'affichage, `prenom`, `cadrage` facultatif), lu par
`pickFeaturedPortraits` (`shared/migrations-editorial.ts`). **Rien n'est développé côté
Directus** ; ce qui suit décrit l'intégration à prévoir.

Trois informations éditoriales à porter, sur la collection `migration_portrait` elle-même
(pas de collection ni de jonction supplémentaire : pas de droit de lecture à ajouter) :

| Champ | Type | Rôle | Équivalent actuel |
| --- | --- | --- | --- |
| `featured` | boolean, défaut `false` | Portrait mis en avant dans le bandeau | présence du `slug` dans `selection` |
| `featured_sort` | integer, nullable | Ordre d'affichage (croissant) parmi les portraits mis en avant | position dans `selection` |
| `display_first_name` | string, nullable | Prénom d'affichage court, **saisi** par la rédaction (prénoms composés entiers) | `prenom` |
| `photo_focus` | string, nullable | Position du recadrage 4 / 5 quand le visage n'est pas en haut de l'image (`object-position`, ex. `50% 30%`) | `cadrage` |

Règles à conserver telles quelles lors du branchement :

- La requête ne retient que `featured = true` **et** les filtres de publication ci-dessous
  (`status = published`, `consent_confirmed = true`, `is_minor = false`, `suspended = false`),
  triée par `featured_sort`, limitée à quatre. Un portrait dépublié ou suspendu sort du
  bandeau sans autre intervention.
- Il faut **exactement quatre** portraits avec photographie : s'il en manque, compléter avec
  d'autres portraits publiés (comportement actuel de `pickFeaturedPortraits`) ; à moins de
  quatre au total, le bandeau n'est pas rendu.
- `display_first_name` n'est **jamais** déduit de `public_name` par découpage : champ vide →
  le nom public complet est affiché. Le nom complet reste le nom accessible du lien et le
  texte alternatif de l'image.
- Le bandeau n'affiche que le prénom et l'âge court (« 20 ans ») : ni `person_status`, ni
  date, ni lieu. Il n'est rattaché à aucune période des chiffres clés.
- Vignettes : aujourd'hui `<slug>-360.jpg` dans `public/migrations-media/portraits/` ; avec
  Directus, utiliser les transformations d'image du CMS (largeur 360) à la place.
- L'adaptateur reste en liste blanche : la sortie garde la forme `MigrationsFeaturedPortrait`
  (`types/migrations.ts`), le composant `FacesBand.vue` ne change pas.

## Mise en œuvre (quand la décision sera prise)

1. Créer les collections sur un environnement de test, pas en production.
2. Droits : rôle du token du site en **lecture** sur les deux collections (et sur les tables de
   jonction s'il y en a — cf. le piège de permission documenté dans `CLAUDE.md`).
3. Deux handlers `server/api/migrations/*.get.ts` sur le modèle de `ressources.get.ts`
   (requêtes isolées, `reportServerError`, pas de résultat vide mis en cache).
4. Remplacer la lecture des fichiers locaux dans la page ; garder les adaptateurs et les tests.
