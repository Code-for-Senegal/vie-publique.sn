# Serveurs MCP du projet (Claude Code)

> **Doc canonique** des serveurs MCP déclarés dans [`.mcp.json`](../../.mcp.json) (portée
> projet, committé). Le fichier ne contient **aucun secret** : les serveurs hébergés
> s'authentifient par OAuth personnel, les secrets locaux passent par des variables
> d'environnement (`${VAR}`).

## Serveurs déclarés

| Serveur | Type | Auth | Sert à |
| --- | --- | --- | --- |
| `sentry` | HTTP (hébergé Sentry) | OAuth via `/mcp` | Lire les issues/stack traces de prod (détail : [`infra/sentry.md`](../infra/sentry.md) §5) |
| `github` | HTTP (hébergé GitHub) | OAuth via `/mcp` | PRs, issues, CI (le CLI `gh` reste dispo en parallèle) |
| `cloudflare-api` | HTTP (hébergé Cloudflare) | OAuth via `/mcp` | **Serveur officiel consolidé** (`mcp.cloudflare.com/mcp`) : toute l'API Cloudflare (2 500+ endpoints — DNS, WAF, cache, R2, Zero Trust…) **plus la doc**, via 3 outils `search()` / `execute()` / `docs()`. Coût ≈ 1 000 tokens au lieu de ~1,17 M en MCP natif, grâce au pattern « Code Mode » |
| `cloudflare-docs` | HTTP (hébergé Cloudflare) | aucune | Recherche dans la doc Cloudflare. **Redondant** avec l'outil `docs()` de `cloudflare-api` → à retirer une fois ce dernier validé |
| `cloudflare-graphql` | HTTP (hébergé Cloudflare) | OAuth via `/mcp` | API GraphQL Analytics : cache hit ratio, requêtes, bande passante, menaces — sert au suivi des KPI de [`infra/cloudfare.md`](../infra/cloudfare.md). **Conservé à titre transitoire** → à retirer quand on aura vérifié que `cloudflare-api` couvre bien ces requêtes analytics |
| `chrome-devtools` | stdio (`npx chrome-devtools-mcp`) | aucune | Piloter un vrai Chrome : DOM **après hydratation**, console, réseau — la classe de bugs invisibles en `curl` (JSON-LD dupliqué client, TDZ à l'hydratation, cf. CLAUDE.md § SEO) |
| `directus` | stdio (`npx @directus/content-mcp`) | token via env | Inspecter les collections/champs réels du CMS (évite les pièges de nommage et de permissions documentés dans CLAUDE.md) |
| `coolify` | HTTP (auto-hébergé `coolify.vpsn.cloud/mcp`) | Bearer token via env | Inspecter l'infra Coolify de l'**environnement de TEST** (serveurs, projets, applications, services, bases — 10 outils en lecture seule, Coolify ≥ 4.1) |
| `google-analytics` | stdio (`python -m pipx run analytics-mcp`) | ADC Google | Requêter GA4 (rapports, temps réel) |

> **Consolidation Cloudflare (02/12/2026).** Cloudflare a publié un **serveur unique**
> `https://mcp.cloudflare.com/mcp` que sa doc présente comme « the only MCP server you need ».
> Le serveur **DNS Analytics a été retiré** de `.mcp.json` : il annonçait lui-même
> `DEPRECATED: use the Cloudflare API MCP server instead` (et son rapport DNS était de toute
> façon inutilisable en plan Free). Les serveurs par produit (dont `graphql`) **existent
> toujours** au catalogue et ne sont pas formellement dépréciés : on garde `graphql` et `docs`
> le temps de vérifier que le serveur consolidé couvre nos requêtes analytics, puis on les
> retire. ⚠️ Depuis 10/2026 ces serveurs ne répondent plus que sur `/mcp` (un `/sse` renvoie
> **410 Gone**) — toutes nos URLs sont déjà en `/mcp`.

## Mise en route (une fois par développeur)

1. **Redémarrer la session Claude Code** après le checkout (les MCP sont chargés au
   démarrage) et **approuver** les serveurs du projet à la première utilisation.
2. **Serveurs OAuth** (`sentry`, `github`, `cloudflare-api`, `cloudflare-graphql`) : taper `/mcp` →
   sélectionner le serveur → suivre l'OAuth. Vérifier avec `claude mcp list` (`Connected`).
3. **`directus`** : définir la variable d'environnement **utilisateur** `DIRECTUS_MCP_TOKEN`
   (token Directus de lecture ; un token dédié « MCP » est préférable, à défaut réutiliser
   celui du front). PowerShell :

   ```powershell
   [Environment]::SetEnvironmentVariable('DIRECTUS_MCP_TOKEN', '<token>', 'User')
   ```

   ⚠️ Puis **redémarrer VS Code entièrement** (les variables utilisateur sont lues au
   lancement du processus, pas de la session Claude).
4. **`coolify`** : créer un token dans Coolify (instance de test) → Security » API Tokens,
   puis définir la variable d'environnement **utilisateur** `COOLIFY_MCP_TOKEN` (même
   commande PowerShell que ci-dessus) et **redémarrer VS Code entièrement**. L'endpoint MCP
   doit être activé dans Coolify (Settings → MCP). Sans token valide, l'endpoint renvoie la
   page de login HTML (200), pas un 401 — trompeur au diagnostic.
5. **`google-analytics`** : nécessite pipx (`python -m pip install --user pipx`) et des
   [Application Default Credentials](https://cloud.google.com/docs/authentication/provide-credentials-adc)
   Google. Méthode retenue (2026-07) : **service account** — pas de gcloud, pas d'expiration :
   1. projet GCP `vie-publique-sn` → activer les API **Analytics Data** + **Analytics Admin** ;
   2. IAM → Comptes de service → `ga-mcp-readonly` (**aucun rôle GCP**) → clé JSON,
      rangée **hors de tout repo git** ;
   3. GA4 → Admin → Gestion des accès à la propriété → ajouter l'e-mail du compte de
      service en rôle **Lecteur** (l'accès aux données se donne DANS Analytics, pas en IAM) ;
   4. variable d'environnement **utilisateur** `GOOGLE_APPLICATION_CREDENTIALS` = chemin du
      JSON, puis **redémarrer VS Code entièrement**.

   ⚠️ « Connected » dans `/mcp` ne prouve PAS l'auth : ce serveur stdio démarre sans
   credentials et n'échoue qu'à l'appel des outils (« default credentials were not found »
   → ADC manquants ; 403 `SERVICE_DISABLED` → API non activées ; réponse vide → accès
   GA4 non donné au compte de service).

   ⚠️ **Démarrage à froid** : au tout premier lancement, `pipx run` télécharge le paquet et
   ses dépendances Google (long) → le serveur peut rater le timeout de connexion MCP et
   apparaître déconnecté. Pré-chauffer le cache une fois dans un terminal
   (`python -m pipx run analytics-mcp`, laisser tourner ~30 s, Ctrl-C) puis relancer la
   session. Les démarrages suivants sont rapides (cache pipx).

## Étendre le compte de service GA4 à la Search Console

Le compte de service **`ga-mcp-readonly`** (projet GCP `vie-publique-sn`, clé JSON pointée par
`GOOGLE_APPLICATION_CREDENTIALS`) peut servir aussi à la Search Console : **pas de nouvelle clé,
pas de nouveau compte**.

1. GCP, projet `vie-publique-sn` → **APIs & Services** → activer **Google Search Console API**
   (`searchconsole.googleapis.com`).
2. Search Console → propriété `https://www.vie-publique.sn` → **Paramètres** → **Utilisateurs
   et autorisations** → **Ajouter un utilisateur** → l'**e-mail du compte de service**
   (`ga-mcp-readonly@…iam.gserviceaccount.com`) → autorisation **Restreint** (la lecture
   suffit ; « Complet » n'est utile que pour modifier des réglages).
   Comme pour GA4, **l'accès aux données se donne dans le produit, pas en IAM**.
3. Portée OAuth à demander côté client : `https://www.googleapis.com/auth/webmasters.readonly`.

✅ **Fait et vérifié le 02/12/2026.** La propriété est une **propriété de domaine** :
`sc-domain:vie-publique.sn` (pas une propriété de préfixe d'URL) — c'est cette chaîne exacte
qu'attend l'API, encodée dans l'URL. L'API Search Console était **déjà activée** dans le projet
GCP, il n'y a donc eu que l'étape 2 à faire. Vérifier l'accès à tout moment :
`node scripts/gsc-report.mjs`.

⚠️ **Accorder la Search Console au compte de service ne fait PAS apparaître d'outils GSC** : le
serveur `analytics-mcp` ne parle que GA4. Deux voies ensuite :

- **(a) un serveur MCP Search Console tiers** — aucun n'est officiel Google, donc à auditer
  avant de l'ajouter à un `.mcp.json` committé ;
- **(b) étendre [`scripts/releve-global.sh`](../../scripts/releve-global.sh)** avec un appel
  direct à l'API en réutilisant le même fichier de clé. **Voie retenue et implémentée** le
  02/12/2026 : [`scripts/gsc-report.mjs`](../../scripts/gsc-report.mjs) signe lui-même son JWT
  RS256 avec le `crypto` de Node — **aucune dépendance npm**, aucun serveur tiers — et rend du
  markdown que le relevé global injecte en §7.

⚠️ **Ce que l'API Search Console ne donnera jamais** : le rapport **« Indexation des pages »**
(nombre de pages indexées / exclues et leurs motifs) et le rapport **« Liens »** n'ont **aucune
API**. L'API expose `searchanalytics.query` (clics, impressions, CTR, position, par requête /
page / pays / appareil), `sitemaps.list` (état des sitemaps soumis) et
`urlInspection.index.inspect` (état d'indexation d'**une** URL à la fois, quota ~2 000/jour).
Autrement dit : les **requêtes et le trafic de recherche** sont automatisables, les **compteurs
d'indexation** resteront un relevé manuel.

## Pièges connus

- **Ne PAS ajouter de serveur en portée `local`** pour ce projet : la config locale
  (`~/.claude.json`) est indexée par le chemin du projet **sensible à la casse** — le CLI
  écrit sous `C:/Devlabs/...` alors que la session VS Code s'identifie en `c:/devlabs/...`,
  et le serveur devient invisible (vécu 2026-07). La portée **projet** (`.mcp.json`) évite ça.
- Le validateur JSON de VS Code signale `${DIRECTUS_MCP_TOKEN}` comme « Variable not found » :
  **faux positif** — c'est la syntaxe d'expansion de Claude Code, pas une variable VS Code.
- Toute modification de `.mcp.json` nécessite un redémarrage de session pour être prise en
  compte.
- **Google Search Console** : pas de serveur MCP **officiel** à ce jour (2026-07) — seulement
  des implémentations communautaires (à auditer avant usage : elles demandent un service
  account GSC). À réévaluer périodiquement, le besoin SEO est réel sur ce projet.
