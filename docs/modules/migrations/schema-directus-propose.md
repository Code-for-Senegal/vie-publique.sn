# Observatoire des migrations — schéma Directus proposé (événements, portraits)

> **Proposition, rien n'est créé.** La V2 lit deux fichiers locaux vides
> (`app/assets/data/migrations/evenements.json`, `portraits.json`) à travers des adaptateurs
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
| `place_nature` | enum `departure` / `last_news` / `incident` | Ce que désigne le lieu |
| `place_key` | string, nullable | Clé d'un lieu **placé** de `lieux.json` ; vide = pas de position publique fiable |
| `figures` | Repeater (json) : `label`, `value` (nullable), `figure_status` (`confirmed` / `provisional` / `unknown`) | Jamais de valeur déduite par soustraction |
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
| `person_status` | enum `missing` / `deceased` | Une disparition n'est pas un décès |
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

## Mise en œuvre (quand la décision sera prise)

1. Créer les collections sur un environnement de test, pas en production.
2. Droits : rôle du token du site en **lecture** sur les deux collections (et sur les tables de
   jonction s'il y en a — cf. le piège de permission documenté dans `CLAUDE.md`).
3. Deux handlers `server/api/migrations/*.get.ts` sur le modèle de `ressources.get.ts`
   (requêtes isolées, `reportServerError`, pas de résultat vide mis en cache).
4. Remplacer la lecture des fichiers locaux dans la page ; garder les adaptateurs et les tests.
