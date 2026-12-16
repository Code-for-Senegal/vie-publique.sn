# 📚 Documentation Vie-Publique.sn — index maître

> Point d'entrée unique de la documentation. Chaque domaine pointe vers **un doc canonique**
> (la référence à jour) + ses annexes. En cas de contradiction, **[`/CLAUDE.md`](../CLAUDE.md)
> (racine) fait foi** : c'est la source des règles appliquées (conventions, SEO, UI, Directus).
>
> Règle de maintenance : une info = **un seul doc canonique**. Les autres docs y renvoient au
> lieu de dupliquer (évite la divergence). Mettre à jour cet index quand un doc canonique change.

## 🗂️ Organisation

| Dossier | Contenu |
| --- | --- |
| [`project/`](./project/) | Identité du projet : présentation, roadmap, open-source, contributeurs, PWA/mobile |
| [`guidelines/`](./guidelines/) | Règles transversales de développement (API, URLs, design, flags…) |
| [`modules/`](./modules/README.md) | Documentation par feature du site (budget, élections, dossiers…) |
| [`seo/`](./seo/) | Stratégie, audits et conventions SEO |
| [`infra/`](./infra/) | Infrastructure, déploiement, Docker, CI/CD, monitoring, sécurité infra |
| [`audits/`](./audits/) | Rapports d'audit datés (convention `audit-<sujet>-AAAA-MM.md`) |
| [`archive/`](./archive/README.md) | Chantiers terminés — valeur historique uniquement |

## 🧭 Par domaine

| Domaine | Doc canonique | Annexes / détail |
| --- | --- | --- |
| **Règles projet (source de vérité)** | [`/CLAUDE.md`](../CLAUDE.md) | conventions Directus, SEO, UI, cache, pièges |
| **Architecture d'accès aux données** | [`guidelines/guideline-api.md`](./guidelines/guideline-api.md) | pattern 3 couches, SSR, cache, ajout de collection |
| **Schéma & données Directus (provisioning)** | dépôt [vpsn-data-platform](https://github.com/vie-publique-senegal/vpsn-data-platform) (anciennement `vpsn-scripts`, **privé**) — **hors de ce dépôt** | collections, champs et imports posés **par script** (dev → staging → prod), jamais à la main dans l'admin. Modules : `ref-geo`, `historique-gouvernements`, `collectivites`, `elections`, `organisation-etat`. Ce dépôt-ci ne fait que **lire** |
| **Sécurité — applicatif** | [`audits/audit-complet-2026-07.md`](./audits/audit-complet-2026-07.md) | findings SEC-1..10 |
| **Sécurité — scan automatisé (Claude Security)** | [`guidelines/claude-security-scan.md`](./guidelines/claude-security-scan.md) (outil, pièges Windows) | campagnes datées dans [`audits/`](./audits/) |
| **Sécurité — infra** | [`infra/plan-remediation.md`](./infra/plan-remediation.md) | [`infra/securite-infra-2026-07.md`](./infra/securite-infra-2026-07.md) (INFRA-1..13), [`infra/README.md`](./infra/README.md) (archi) |
| **SEO** | [`/CLAUDE.md`](../CLAUDE.md) (§ SEO & Open Graph) | [`seo/seo-strategy.md`](./seo/seo-strategy.md), [`seo/seo-audit.md`](./seo/seo-audit.md), [`seo/seo-pages-detail-audit.md`](./seo/seo-pages-detail-audit.md), [`seo/seo-indexation-rapide.md`](./seo/seo-indexation-rapide.md), [`seo/llms-txt.md`](./seo/llms-txt.md) |
| **URLs / slugs** | [`guidelines/url-structure-analysis.md`](./guidelines/url-structure-analysis.md) | — |
| **Messages d'erreur utilisateur** | [`guidelines/messages-erreur.md`](./guidelines/messages-erreur.md) (`getFriendlyErrorMessage`, `<AppErrorState>`) | [`/CLAUDE.md`](../CLAUDE.md) (Section Messages d'erreur) |
| **Statut HTTP des pages dynamiques (404)** | [`guidelines/todo-404-pages-dynamiques.md`](./guidelines/todo-404-pages-dynamiques.md) (chantier : 20 routes sur 33 répondent 200 sur une ressource absente) | [`seo/todo-seo.md`](./seo/todo-seo.md) |
| **UI / Design** | [`guidelines/design.md`](./guidelines/design.md) | [`/CLAUDE.md`](../CLAUDE.md) (§ UI & Design), [`guidelines/skeleton-loaders.md`](./guidelines/skeleton-loaders.md) |
| **Charte — couleur `primary` vs brand** | [`guidelines/todo-charte-couleur-primary.md`](./guidelines/todo-charte-couleur-primary.md) (à arbitrer : `primary` = `sky` sur 359 usages, `brand-navy`/`brand-gold` jamais utilisés) | [`guidelines/design.md`](./guidelines/design.md) (§ Couleurs) |
| **Dark mode absent en dev (`app.css`)** | [`guidelines/todo-app-css-dev.md`](./guidelines/todo-app-css-dev.md) (bug dev : feuille servie en `text/javascript`, palette Dim non appliquée — prod saine) | [`guidelines/design.md`](./guidelines/design.md) (§ Dark mode) |
| **Performance / temps de build** | [`infra/build-optimization.md`](./infra/build-optimization.md) | [`infra/docker-optimization.md`](./infra/docker-optimization.md) |
| **Relevé global (sécu / perf / SEO / trafic / cache)** | [`infra/releve-global.md`](./infra/releve-global.md) (catalogue d'outils externes, procédure, journal) | `scripts/releve-global.sh` (partie automatisée), commande `/releve-global`, détail perf dans [`infra/mesure-performance.md`](./infra/mesure-performance.md) |
| **Mesure perf / Web Vitals** | [`infra/mesure-performance.md`](./infra/mesure-performance.md) (protocole + journal des relevés) | baseline [`audits/audit-web-vitals-2026-07.md`](./audits/audit-web-vitals-2026-07.md), pistes = items PERF de [`audits/audit-complet-2026-07.md`](./audits/audit-complet-2026-07.md) |
| **Cache (HTML SWR + API)** | [`guidelines/cache-strategy.md`](./guidelines/cache-strategy.md) (valeurs actuelles + précos P1-P7) | [`guidelines/todo-cache-optimization.md`](./guidelines/todo-cache-optimization.md) (chantier dev/prod) |
| **PWA / apps mobiles (stores)** | [`project/pwa-mobile.md`](./project/pwa-mobile.md) (invariants TWA/assetlinks, quand re-builder) | repos [android](https://github.com/vie-publique-senegal/vie-publique-mobile-android) · [ios](https://github.com/vie-publique-senegal/vie-publique-mobile-ios) |
| **Notifications push (web + iOS natif)** | [`modules/notifications/push-notifications.md`](./modules/notifications/push-notifications.md) (recette d'envoi, lien profond) | `docs/push-notifications.md` du **dépôt iOS** (code Swift, tests appareil), [`project/pwa-mobile.md`](./project/pwa-mobile.md) §2 ter |
| **Audience GA4 + Search Console (baseline KPI)** | [`audits/audit-analytics-2026-07.md`](./audits/audit-analytics-2026-07.md) | KPI edge/CDN : [`infra/cloudfare.md`](./infra/cloudfare.md) (§ KPI) |
| **CI/CD** | [`infra/ci-cd-github.md`](./infra/ci-cd-github.md) | — |
| **Déploiement / Docker** | [`infra/deployment.md`](./infra/deployment.md) | [`infra/docker.md`](./infra/docker.md) |
| **Infra / topologie / supervision** | [`infra/README.md`](./infra/README.md) | [`infra/supervision-infra.md`](./infra/supervision-infra.md), [`infra/cloudfare.md`](./infra/cloudfare.md) |
| **Monitoring / alerting** | [`infra/monitoring.md`](./infra/monitoring.md) | [`infra/sentry.md`](./infra/sentry.md) (erreurs applicatives) |
| **Backups bases de données (Coolify → R2)** | [`infra/backups-coolify.md`](./infra/backups-coolify.md) | — |
| **DNS / redirections domaines** | [`guidelines/dns-redirections-domaines.md`](./guidelines/dns-redirections-domaines.md) | — |
| **Noindex site de test** | [`guidelines/noindex-test-site.md`](./guidelines/noindex-test-site.md) | — |
| **Feature flags** | [`guidelines/feature-flags/README.md`](./guidelines/feature-flags/README.md) | [`guidelines/feature-flags/feature-flags-cheatsheet.md`](./guidelines/feature-flags/feature-flags-cheatsheet.md) |
| **Proxy images CMS** | [`guidelines/proxy-images.md`](./guidelines/proxy-images.md) | [`guidelines/proxy-images-migration.md`](./guidelines/proxy-images-migration.md) |
| **Serveurs MCP (Claude Code)** | [`guidelines/mcp-servers.md`](./guidelines/mcp-servers.md) | [`infra/sentry.md`](./infra/sentry.md) (§5 MCP Sentry) |
| **Skills Claude Code (quand utiliser lequel)** | [`guidelines/claude-skills.md`](./guidelines/claude-skills.md) | catalogue : [skills.sh](https://skills.sh/) |
| **Formatage du code (Prettier)** | [`guidelines/formatage-prettier.md`](./guidelines/formatage-prettier.md) (⚠️ ne pas lancer `npm run format` global pour l'instant) | — |
| **Versioning** | [`guidelines/versioning.md`](./guidelines/versioning.md) | — |
| **Global settings** | [`guidelines/global-settings.md`](./guidelines/global-settings.md) | — |
| **Modules du site** | [`modules/README.md`](./modules/README.md) | 1 dossier par feature |
| **Plateforme électorale — réplication / réutilisation** | [`modules/elections/replication-guide.md`](./modules/elections/replication-guide.md) (architecture, modèle, adaptation à un autre pays, état réel API / open data / OCR, Election Civic Tech Fund) | détail du module : [`modules/elections/`](./modules/elections/) |

## 🚧 Chantiers en cours

- [`guidelines/todo-cache-optimization.md`](./guidelines/todo-cache-optimization.md) — migration des routes API vers `getCacheMaxAge()`
- [`seo/todo-seo.md`](./seo/todo-seo.md) — chantiers SEO restants
- [`modules/etat/todo-supprimer-systeme-a.md`](./modules/etat/todo-supprimer-systeme-a.md) — retrait de l'ancien système « état »
- [`modules/budget/budget-todo.md`](./modules/budget/budget-todo.md) — checklist module budget (+ § Défauts connus non corrigés : graphiques d'évolution vides, champs @nuxt/ui restants)
- [`guidelines/todo-app-css-dev.md`](./guidelines/todo-app-css-dev.md) — `app.css` non injecté en dev (mode sombre invérifiable en local)
- [`modules/a-propos/refonte-section-association.md`](./modules/a-propos/refonte-section-association.md) — refonte section association
- [`modules/dashboard/`](./modules/dashboard/) — dashboards RAC et projets publics
- [`audits/audit-recherche-2026-07.md`](./audits/audit-recherche-2026-07.md) — checklist recherche Typesense
- [`infra/todo-migration-minio-r2.md`](./infra/todo-migration-minio-r2.md) — migration stockage assets MinIO → Cloudflare R2 (INFRA-9/INFRA-2)
- [`infra/todo-migration-depot-github.md`](./infra/todo-migration-depot-github.md) — un seul dépôt GitHub : transfert de `Code-for-Senegal/vie-publique.sn` (39 étoiles) vers `vie-publique-senegal`, archivage du fork (reporté)
- [`guidelines/formatage-prettier.md`](./guidelines/formatage-prettier.md#chantier--passer-tout-le-dépôt-au-format-à-faire-avec-léquipe) — passage de tout le dépôt à Prettier + garde-fous (à faire avec l'équipe, après merge des branches en cours)

## 📌 Statut des docs

- Les **rapports datés** (audits, analyses GSC) vivent dans [`audits/`](./audits/) et
  [`seo/`](./seo/) : ils décrivent un état à une date donnée, leurs checklists restent
  actionnables.
- Les chantiers **terminés** (migrations, hotfixes) sont rangés dans
  [`archive/`](./archive/README.md) — valeur historique uniquement ; le pattern final vit dans
  le doc canonique du domaine. N'archiver que **terminé et vérifié**.
- ⚠️ Tout ce qui s'appelle « migration » n'est **pas** mort : `feature-flags-migration.md` et
  `proxy-images-migration.md` restent en place car activement liés par leurs hubs vivants.
