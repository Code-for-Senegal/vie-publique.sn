# Observatoire des migrations — pistes pour un futur site dédié

> Note de cadrage, **rien de ce qui suit n'est développé**. Elle sépare ce que la V2 livre
> (décrit dans [`observatoire-migrations.md`](./observatoire-migrations.md)) des pistes à
> instruire ensuite. À mettre à jour quand une piste devient une décision.

## Ce que la V2 livre (acquis à conserver)

- Une page unique `/migrations`, ancres publiques stables : `vue-ensemble`, `arrivees`,
  `bilan-humain`, `profils`, `carte`, `actualites`, `visages`, `ressources`, `sources`.
- Un layout et un thème isolés du reste du site (variables `--obs-*`).
- Des données en instantané local, validées à l'import ; des adaptateurs en liste blanche pour
  les événements et les portraits.
- Une carte unique pré-projetée, des figures exportables (CSV, PNG), un mode présentation.

## Pistes (à instruire, non décidées)

**Découpage en routes.** La page longue pourrait devenir un site à sections :
`/migrations/explorer`, `/migrations/actualites`, `/migrations/disparus`,
`/migrations/documents`, `/migrations/politiques`, `/migrations/conference`.
Condition : **garder les ancres V1/V2 vivantes** (redirections 301 ou ancres conservées sur la
page d'accueil de la section) — des liens partagés existent déjà.

**Domaine autonome.** Possible plus tard ; à arbitrer avec le SEO (autorité du domaine
`vie-publique.sn`, hôte canonique `www`) et l'hébergement. Le layout isolé rend la bascule
peu coûteuse côté interface.

**Références à étudier** (formes et méthodes, pas des sources de données reprises telles
quelles) :

| Référence | Ce qu'on y regarde |
| --- | --- |
| Mo Ibrahim Foundation — IIAG, <https://iiag.online/data.html> | Explorateur d'indicateurs, comparaison par pays, téléchargements |
| CICR — Trace the Face | Galerie de personnes recherchées : consentement, sobriété, parcours de contact |
| fronterasur.es | Suivi d'événements à la frontière sud de l'Espagne |
| migrometer.es | Tableau de bord d'arrivées, mise à jour régulière |
| caminandofronteras.org | Recensement des victimes, méthode par alertes et familles |

**Territoires d'origine.** N'afficher des régions ou départements d'origine que si **une source
les mesure** (ANSD : recensement, enquêtes). Jamais d'extrapolation à partir des lieux de
départ, des nationalités ou des portraits.

**Autres chantiers évoqués.** Politiques publiques (textes, accords, dispositifs), page de
conférence, espace de recherche des disparus avec un canal de contact dédié et modéré.

## Ce qu'il faudrait trancher avant de commencer

1. Qui valide et tient à jour les événements et les portraits (rythme, responsabilité).
2. Collections Directus : voir [`schema-directus-propose.md`](./schema-directus-propose.md).
3. Canal de correction / retrait dédié (aujourd'hui : page `/contact`).
4. Mise à jour des chiffres : export manuel du classeur (actuel) ou saisie dans le CMS.
