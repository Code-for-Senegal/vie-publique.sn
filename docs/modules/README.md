# 🧩 Modules du site — index

> Un dossier par feature. Doc d'entrée = la référence du module ; les conventions transversales
> (API, SEO, design) sont dans [`../README.md`](../README.md).

| Module | Doc d'entrée | Pages du site |
| --- | --- | --- |
| [`budget/`](./budget/) | [`budget.md`](./budget/budget.md) | `/budget-senegal` |
| [`elections/`](./elections/) | [`replication-guide.md`](./elections/replication-guide.md) (point d'entrée : architecture, réplication, état réel) · [`elections-model.md`](./elections/elections-model.md) (modèle de données) | `/elections-senegal` |
| [`dossiers/`](./dossiers/) | [`readme-dossiers.md`](./dossiers/readme-dossiers.md) | `/dossiers` |
| [`documents/`](./documents/) | [`documents-refactoring.md`](./documents/documents-refactoring.md) | `/documents` |
| [`personnalites/`](./personnalites/) | [`nominations.md`](./personnalites/nominations.md) | `/personnalites`, `/nomination-senegal`, `/gouvernement-senegal` |
| [`etat/`](./etat/) | [`README.md`](./etat/README.md) | `/etat-senegal` |
| [`recherche/`](./recherche/) | [`search-typesense.md`](./recherche/search-typesense.md) | `/recherche` |
| [`rss/`](./rss/) | [`flux-rss.md`](./rss/flux-rss.md) | `/rss.xml` + 4 flux |
| [`podcasts/`](./podcasts/) | [`podcasts.md`](./podcasts/podcasts.md) | `/podcasts` |
| [`carte/`](./carte/) | [`map-system.md`](./carte/map-system.md) | `/carte` |
| [`collectivites-territoriales/`](./collectivites-territoriales/) | [`collectivites-territoriales.md`](./collectivites-territoriales/collectivites-territoriales.md) | `/collectivites-territoriales`, `/collectivites-territoriales/regions`, `/collectivites-territoriales/departements`, `/collectivites-territoriales/carte` |
| [`chat/`](./chat/) | [`banc-essai-chat.md`](./chat/banc-essai-chat.md) · [`voix.md`](./chat/voix.md) (dictée & lecture) | `/chat/**` (interne, noindex) |
| [`migrations/`](./migrations/) | [`observatoire-migrations.md`](./migrations/observatoire-migrations.md) (page unique, données, règles, journal des décisions) · [`site-dedie-pistes.md`](./migrations/site-dedie-pistes.md) · [`schema-directus-propose.md`](./migrations/schema-directus-propose.md) | `/migrations` (référencée depuis le 16/12/2026 ; portraits en noindex) |
| [`dons/`](./dons/) | [`donation-system.md`](./dons/donation-system.md) | `/don` |
| [`dashboard/`](./dashboard/) | [`dashboard-projets.md`](./dashboard/dashboard-projets.md) | `/observatoire/*` (chantier) |
| [`a-propos/`](./a-propos/) | [`refonte-section-association.md`](./a-propos/refonte-section-association.md) | `/a-propos` |
| [`liens/`](./liens/) | [`README.md`](./liens/README.md) | `/liens` (remplace le Linktree, cible du QR code) |
| [`actualites/`](./actualites/) | [`blog-directus.md`](./actualites/blog-directus.md) | `/actualites` |
| [`analytics/`](./analytics/) | [`analytics-stack.md`](./analytics/analytics-stack.md) | — (transversal) |
| [`notifications/`](./notifications/) | [`push-notifications.md`](./notifications/push-notifications.md) | — (web push + push natif iOS) |
| [`newsletter/`](./newsletter/) | [`newsletter-dossier-constitution.html`](./newsletter/newsletter-dossier-constitution.html) (template) | `/newsletter` |
