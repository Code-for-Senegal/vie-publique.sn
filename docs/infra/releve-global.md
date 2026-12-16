# Relevé global — contrôle périodique (sécurité / perf / SEO / trafic / cache)

_Créé le 02/12/2026. **Doc canonique** du relevé transverse : le catalogue d'outils, la
procédure et le journal des notes vivent ici. Les **méthodologies détaillées par axe** restent
dans leurs docs respectifs (ne pas les recopier ici) :_

| Axe | Doc canonique de la méthode | Baseline chiffrée |
| --- | --- | --- |
| Performance / Web Vitals | [`mesure-performance.md`](./mesure-performance.md) | [`../audits/audit-web-vitals-2026-07.md`](../audits/audit-web-vitals-2026-07.md) |
| Cache / edge / WAF | [`cloudfare.md`](./cloudfare.md) § KPI | idem |
| Trafic / audience | — | [`../audits/audit-analytics-2026-07.md`](../audits/audit-analytics-2026-07.md) |
| SEO | [`../seo/seo-audit.md`](../seo/seo-audit.md) | [`../seo/todo-seo.md`](../seo/todo-seo.md) |
| Sécurité applicative | — | items SEC de [`../audits/audit-complet-2026-07.md`](../audits/audit-complet-2026-07.md) |
| Sécurité infra | [`plan-remediation.md`](./plan-remediation.md) | [`securite-infra-2026-07.md`](./securite-infra-2026-07.md) |
| Erreurs / disponibilité | [`sentry.md`](./sentry.md), [`monitoring.md`](./monitoring.md) | — |

> **⚠️ Ce dépôt est PUBLIC.** Ne consigner ici que des **notes, scores et dates**. Jamais d'IP,
> de clé API, d'URL de panneau d'administration, ni de hostname protégé par Cloudflare Access.

---

## 1. Principe

Un **relevé global** = une photo datée des mêmes indicateurs, prise avec les **mêmes outils**,
pour lire une **tendance** plutôt qu'un chiffre isolé. Deux natures d'indicateurs, deux cadences :

- **Indicateurs lents** (notes TLS, en-têtes, délivrabilité e-mail) : ne bougent que si on
  touche à la configuration → **trimestriel**, plus à chaque déclencheur du §5.
- **Indicateurs vivants** (Web Vitals terrain, trafic, cache hit ratio) : bougent en continu →
  gardent leur cadence propre (mensuelle / hebdo, cf. [`mesure-performance.md`](./mesure-performance.md)).

Le relevé global **ne remplace pas** ces boucles : il les agrège à date fixe et ajoute les axes
qu'aucune autre boucle ne couvre aujourd'hui (surface TLS / en-têtes, e-mail, dépendances).

**Lancer un relevé** : `/releve-global` dans Claude Code, ou à la main
`bash scripts/releve-global.sh` pour la partie automatisable, puis §4.2 et §4.3.

---

## 2. Catalogue des outils

Colonne « Auto » : ✅ couvert par `scripts/releve-global.sh` · 🔌 via un serveur MCP ·
✋ navigateur obligatoire (pas d'API publique).

### 2.0 Couverture — la liste de contrôle

**Un relevé n'est complet que si les 9 lignes ci-dessous ont une valeur ou un `n/d` justifié.**
C'est la garantie qu'aucun axe ne disparaît silencieusement d'un relevé à l'autre.

| # | Axe | Source | Comment | Journal |
| --- | --- | --- | --- | --- |
| 1 | TLS par hostname | Qualys SSL Labs | ✅ script | §6.1 |
| 2 | En-têtes de sécurité | Observatory + securityheaders + CSP Evaluator | ✅ script (notes) + ✋ (détails) | §6.1 |
| 3 | Web Vitals terrain | PageSpeed / CrUX + Cloudflare Web Analytics | ✅ si `PSI_API_KEY`, sinon ✋ | [`mesure-performance.md`](./mesure-performance.md) §4 |
| 4 | **Cache / edge / WAF** | **Cloudflare** (GraphQL + Web Analytics) | 🔌 `cloudflare-graphql` | §6.3 |
| 5 | **Trafic / audience** | **GA4** | 🔌 `google-analytics` | §6.3 |
| 6 | **Indexation & requêtes** | **Search Console** + Bing WMT | ✅ script (trafic, requêtes, pages, sitemaps) · ✋ indexation et liens (sans API) | §6.5 |
| 7 | SEO technique servi | Contrôles SSR + Rich Results Test | ✅ script + ✋ | §6.5 |
| 8 | Délivrabilité e-mail | DNS + mail-tester | ✅ script + ✋ | §6.4 |
| 9 | Dépendances & erreurs | `npm audit` + Sentry | ✅ script + 🔌 `sentry` | §6.6 |

> **Search Console : automatisé depuis le 02/12/2026, sauf deux rapports.**
> `scripts/gsc-report.mjs` relève **trafic, requêtes, pages et état des sitemaps** en
> réutilisant le compte de service du MCP GA4 (`ga-mcp-readonly`, portée
> `webmasters.readonly`, propriété **`sc-domain:vie-publique.sn`**) — aucune clé
> supplémentaire. Mise en place : [`../guidelines/mcp-servers.md`](../guidelines/mcp-servers.md)
> § « Étendre le compte de service GA4 à la Search Console ».
>
> En revanche le rapport **« Indexation des pages »** (indexées / exclues et motifs) et le
> rapport **« Liens »** n'ont **aucune API** — ces deux compteurs resteront manuels quoi qu'on
> fasse. Ne pas repartir en chercher une.
>
> **Bing Webmaster Tools** reste entièrement manuel (une API existe mais demande une clé
> dédiée ; pas mis en place).

### 2.1 Sécurité — surface publique

| Outil | Ce qu'il mesure | Accès | Auto |
| --- | --- | --- | --- |
| **Qualys SSL Labs** | Note TLS par hostname : versions de protocole, suites, chaîne de certificats, HSTS, OCSP | <https://www.ssllabs.com/ssltest/> · API `https://api.ssllabs.com/api/v3/analyze?host=<h>&publish=off&all=done` | ✅ |
| **Mozilla HTTP Observatory** (MDN) | Note des **en-têtes** de sécurité (12 tests : CSP, HSTS, cookies, CORS, SRI, redirections…) | <https://developer.mozilla.org/en-US/observatory> · API **POST** `https://observatory-api.mdn.mozilla.net/api/v2/scan?host=<h>` | ✅ (note seule) |
| **securityheaders.com** | Note A→F des en-têtes, lecture rapide ; la référence qu'on cite en rapport. **Snyk** « website scanner » en est un dérivé — pour Snyk, préférer l'axe dépendances (§2.7) | <https://securityheaders.com> (`?q=<url>&followRedirects=on`) | ✋ |
| **CSP Evaluator** (Google) | Note la CSP **sur le fond** : signale qu'un `script-src` avec `'unsafe-inline'` est inopérant, là où les scanners d'en-têtes se contentent de constater sa présence → outille **SEC-6** | <https://csp-evaluator.withgoogle.com/> | ✋ |
| **hstspreload.org** | Éligibilité et état dans la liste de préchargement HSTS des navigateurs | <https://hstspreload.org> | ✋ |
| **crt.sh** (Certificate Transparency) | Certificats émis sur le domaine → révèle un **sous-domaine oublié ou non prévu**. ⚠️ Rendement faible ici : Cloudflare sert un certificat **wildcard**, donc CT ne montre que `*.vie-publique.sn` | <https://crt.sh> · JSON : `https://crt.sh/?q=%25.vie-publique.sn&output=json` | ✅ |
| **Relevé d'en-têtes maison** (`curl`) | Les en-têtes réellement servis, **par hostname** — seul moyen de voir qu'un sous-domaine n'a pas la configuration de `www` | `scripts/releve-global.sh` | ✅ |

### 2.2 Performance

| Outil | Ce qu'il mesure | Accès | Auto |
| --- | --- | --- | --- |
| **PageSpeed Insights / CrUX** | LCP, INP, CLS, FCP, TTFB p75 **terrain** (fenêtre 28 j) + score lab | <https://pagespeed.web.dev> · API `runPagespeed` ⚠️ quota anonyme souvent 429 | ✅ si clé API |
| **Cloudflare Web Analytics** (RUM) | Web Vitals quasi temps réel, ventilés par URL ; **Debug View** nomme l'élément fautif | dashboard Cloudflare → Web Analytics | ✋ |
| **Trace Chrome DevTools** (lab) | LCP breakdown, chaîne critique, main thread — l'effet **immédiat** d'un fix | MCP `chrome-devtools` (`emulate` puis `performance_start_trace`) | 🔌 |
| **WebPageTest** | Filmstrip et waterfall sur réseau lent réel, là où PageSpeed ne donne qu'un score | <https://www.webpagetest.org> | ✋ |
| **Lighthouse CI** | Empêcherait la régression en CI au lieu de la constater à J+28 | **non déployé** — piste | — |

### 2.3 SEO / GEO

| Outil | Ce qu'il mesure | Accès | Auto |
| --- | --- | --- | --- |
| **Google Search Console** | Indexation, Signaux Web essentiels, requêtes. ⚠️ rapport « Liens » = **UI seulement, pas d'API** | <https://search.google.com/search-console> | ✋ |
| **Bing Webmaster Tools** | Indexation Bing (marqueur de récupération BING-1 / BING-7) | <https://www.bing.com/webmasters> | ✋ |
| **Rich Results Test** | JSON-LD **sur le DOM rendu** — seul moyen de voir un nœud dupliqué à l'hydratation | <https://search.google.com/test/rich-results> | ✋ |
| **Contrôles SSR maison** | Un seul `<h1>`, canonical, `robots`, `BreadcrumbList` unique, `og:` — cf. règles SEO du `CLAUDE.md` | `scripts/releve-global.sh` (échantillon de gabarits) | ✅ |
| **Ahrefs Webmaster Tools** | Backlinks et DR — **compte gratuit**, pas d'abonnement | <https://ahrefs.com/webmaster-tools> | ✋ |
| **Fichiers servis** | `/rss.xml` (×5), `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, `/robots.txt` en 200 avec le bon `content-type` | `scripts/releve-global.sh` | ✅ |

### 2.4 Trafic / audience

| Outil | Ce qu'il mesure | Accès | Auto |
| --- | --- | --- | --- |
| **GA4** | Sessions, canaux (dont le **canal IA**), pages d'entrée, part mobile | MCP `google-analytics` | 🔌 |
| **Cloudflare Analytics** | Requêtes, visiteurs uniques **bots inclus** (GA ne les voit pas) | MCP `cloudflare-graphql` | 🔌 |

### 2.5 Cache / edge / WAF

| Outil | Ce qu'il mesure | Accès | Auto |
| --- | --- | --- | --- |
| **Cloudflare GraphQL** | Cache hit ratio (cible **≥ 75 %**), bande passante origine, menaces WAF | MCP `cloudflare-graphql` — requête prête dans [`cloudfare.md`](./cloudfare.md) | 🔌 |
| **Sondes `curl` edge** | `cf-cache-status`, `age`, HTTP/3, 301 apex → www, `strict-transport-security` | `scripts/releve-global.sh` | ✅ |

### 2.6 E-mail (délivrabilité)

Jamais relevé à ce jour, alors que la bascule vers **Resend** (`dons@send.vie-publique.sn`) rend
le sujet sensible : un SPF / DKIM / DMARC bancal fait tomber les reçus de dons en spam, sans
aucune erreur visible côté application.

| Outil | Ce qu'il mesure | Accès | Auto |
| --- | --- | --- | --- |
| **Enregistrements DNS** | Présence et validité de SPF, DKIM, DMARC, MX | `scripts/releve-global.sh` (`dig TXT`) | ✅ |
| **mail-tester.com** | Note sur 10 d'un e-mail réellement envoyé (seul test de bout en bout) | <https://www.mail-tester.com> | ✋ |
| **MXToolbox** | Listes noires, cohérence MX / SPF | <https://mxtoolbox.com> | ✋ |

### 2.7 Dépendances, code et accessibilité

| Outil | Ce qu'il mesure | Accès | Auto |
| --- | --- | --- | --- |
| **`npm audit`** | CVE des dépendances → recoupe **SEC-10** | `npm audit --omit=dev` | ✅ |
| **Snyk Open Source** | Même axe, meilleur tri de l'exploitabilité et des chemins de remédiation | `npx snyk test` (compte gratuit) | ✋ |
| **Plugin Claude Security** | Revue de code orientée vulnérabilités | `/claude-security` — cf. [`../guidelines/claude-security-scan.md`](../guidelines/claude-security-scan.md) | 🔌 |
| **Sentry** | Nouvelles erreurs et régressions depuis le dernier relevé | MCP `sentry` | 🔌 |
| **axe DevTools / Pa11y** | Accessibilité automatisée (les items A11Y de l'audit complet ne sont pas chiffrés) | <https://www.deque.com/axe/devtools/> · `npx pa11y <url>` | ✋ |

---

## 3. Hostnames à scanner

SSL Labs et Observatory testent **un nom à la fois** : ne scanner que `www` masque les écarts de
configuration entre sous-domaines, et c'est justement là que ça casse (cf. les certificats
d'origine expirés de 09/2026, [`cloudfare.md`](./cloudfare.md) § « Certificats d'ORIGINE »).

| Hostname | Rôle | Attendu |
| --- | --- | --- |
| `www.vie-publique.sn` | Front (hôte **canonique**) | Jeu d'en-têtes complet, HSTS 1 an + `includeSubDomains` |
| `vie-publique.sn` | Apex | **301** vers `www` (par `server/middleware/host-redirect.ts`) |
| `cms.vie-publique.sn` | Directus | HTTPS + HSTS — ⚠️ lié à **INFRA-3** |
| `search.vie-publique.sn` | Typesense | HTTPS, aucune écriture publique |
| `rag.vie-publique.sn` | RAG / chatbot | HTTPS + HSTS |

Les hostnames internes protégés par **Cloudflare Access** ne sont pas listés ici (dépôt public) :
les reprendre depuis Vaultwarden, collection « Infra VP ».

---

## 4. Procédure

### 4.1 Partie automatisée

```bash
bash scripts/releve-global.sh                       # tout sauf PageSpeed (quota anonyme)
PSI_API_KEY=<clé> bash scripts/releve-global.sh     # avec les Web Vitals terrain
bash scripts/releve-global.sh --quick               # saute SSL Labs (~2 min par hostname)
```

Le script écrit un rapport markdown dans `.releve/` (ignoré par git) et **ne s'interrompt pas**
si une source est indisponible : il note `n/d`. Les scans SSL Labs sont démarrés d'abord puis
collectés en fin de course (l'API impose un délai entre deux démarrages, et un scan neuf prend
1 à 3 minutes).

### 4.2 Partie navigateur (pas d'API publique)

1. **securityheaders.com** sur `www` → relever la note.
2. **CSP Evaluator** : coller la CSP servie (le script l'exporte) → compter les findings `high`.
3. **Observatory** : ouvrir le `details_url` rendu par le script → **noter les tests échoués**
   (l'API ne renvoie que la note globale).
4. **GSC** → **Indexation des pages** + Signaux Web essentiels ; **Bing WMT** → pages
   indexées. _(Le trafic de recherche, lui, est relevé automatiquement — §7 du rapport.)_
5. **Rich Results Test** sur une page par gabarit modifié depuis le relevé précédent.
6. **Cloudflare Web Analytics** → pourcentage de « bon » LCP / INP / CLS.
7. Une fois par semestre : **mail-tester** (envoi réel), **Ahrefs WT** (backlinks),
   **hstspreload**, **crt.sh** en revue manuelle.

### 4.3 Partie MCP

GA4 (`google-analytics`), Cloudflare (`cloudflare-graphql`), Sentry (`sentry`), trace lab
(`chrome-devtools`). ⚠️ Plusieurs serveurs MCP demandent une autorisation OAuth interactive et
le MCP `coolify` est régulièrement en 401 — cf.
[`../guidelines/mcp-servers.md`](../guidelines/mcp-servers.md).

### 4.4 Clôture

- Reporter les notes dans le **journal §6**, une ligne par relevé et par axe.
- Toute **dégradation** → créer ou rouvrir un item dans le doc d'audit de l'axe concerné
  (SEC-x, PERF-x, INFRA-x, SEO-x), **pas ici** : ce doc ne garde que la mesure.
- Ne pas lancer plus d'**un fix à la fois** par axe (règle héritée du protocole perf).

---

## 5. Déclencheurs hors cadence

Relancer **au moins la partie sécurité** après :

- toute modification de `nuxt-security` dans `nuxt.config.ts` (CSP, HSTS, en-têtes) ;
- tout changement SSL / TLS ou règle de page côté **Cloudflare** ;
- l'**ajout d'un sous-domaine** (il démarre sans en-têtes de sécurité) ;
- un renouvellement ou une alerte de **certificat d'origine** ;
- toute évolution de l'envoi d'e-mails (domaine d'expédition, fournisseur).

---

## 6. Journal des relevés

> Une ligne par relevé et par tableau. Garder l'historique : c'est la tendance qui compte.
> `n/d` = non disponible ou non relevé ce jour-là.

### 6.1 Sécurité — surface publique

| Date | Hostname | SSL Labs | Observatory | securityheaders | CSP Evaluator (high) | HSTS |
| --- | --- | --- | --- | --- | --- | --- |
| 02/12/2026 | `www` | **B** (barème 2009q) | **C+ (60)** — 2 / 12 échoués, barème v6 | n/d | n/d | 1 an + `includeSubDomains`, **sans `preload`** |
| 02/12/2026 | `cms` | **B** (barème 2009q) | **B- (65)** — 3 / 12 échoués, barème v6 | n/d | n/d | ❌ **absent** |
| 02/12/2026 | `search` | **B** (barème 2009q) | n/a — racine en 404, Observatory refuse de scanner | — | — | ❌ absent |
| 02/12/2026 | `rag` | **B** (barème 2009q) | n/a — racine en 404, Observatory refuse de scanner | — | — | 2 ans + `includeSubDomains` |

> **Relevé du 02/12/2026** (création du protocole) : SSL Labs, Observatory, en-têtes, DNS
> e-mail, fichiers publics et contrôles SEO SSR. Restent à faire à la main : securityheaders,
> CSP Evaluator, GSC/Bing, trafic et cache. Constats ouverts à cette date :
>
> - `cms` ne renvoie **ni HSTS, ni `X-Frame-Options`, ni `nosniff`, ni `Referrer-Policy`** là où
>   `www` a le jeu complet → lié à **INFRA-3** ;
> - `www` plafonne à **C+** : la cause la plus probable est **SEC-6** (`'unsafe-inline'` +
>   `'unsafe-eval'` dans `script-src`) — **à confirmer** sur la page de détail Observatory ;
> - HSTS de `www` **sans `preload`** (choix à arbitrer : quasi irréversible) ;
> - `search` et `rag` répondent **404 sur `/`** : normal pour Typesense et le service RAG, mais
>   cela empêche tout scan Observatory — les juger sur les en-têtes bruts (§1 du rapport) ;
> - **SSL Labs plafonne les 4 hostnames à B**, et la cause est identifiée : **TLS 1.0 et
>   TLS 1.1 sont encore acceptés** par l'edge (`vulnBeast: true` en découle). Correctif = une
>   case côté Cloudflare : **SSL/TLS → Edge Certificates → Minimum TLS Version = 1.2** ; elle
>   s'applique à **toute la zone** d'un coup, donc aux 4 noms. Attendu : **B → A**.
>   ⚠️ À arbitrer avec les données GA4 (ancienneté des terminaux) : couper TLS 1.0/1.1 exclut
>   Android < 4.4 et IE 10 — standard du marché depuis 2020, mais à vérifier sur **notre**
>   audience sénégalaise avant de basculer.
>
> Côté SEO, `/assemblee-nationale/deputes` rend **2 `BreadcrumbList`** : la page émet un
> breadcrumb en JSON-LD brut alors qu'elle utilise déjà `<AppBreadcrumb>` (cas « toléré mais
> inutile » de la règle SEO §7 du `CLAUDE.md`, à retirer par opportunité).
>
> Apex → www : **301** ✅ (BING-1 toujours conforme). Les 9 fichiers publics (robots, sitemap,
> 5 flux RSS, llms×2) répondent **200** avec le bon `content-type` ✅.

### 6.2 Performance (terrain, mobile `/`, p75 CrUX)

Historique complet : [`mesure-performance.md`](./mesure-performance.md) §4. Ne pas le dupliquer
ici — y renvoyer.

### 6.3 Trafic et cache

| Date | Sessions/sem (GA4) | Part mobile | Bing sessions/sem | Canal IA sessions/sem | Cache hit ratio | Menaces WAF/sem |
| --- | --- | --- | --- | --- | --- | --- |
| 02/12/2026 | **24 330** | **57,6 %** | **1 953** | **902** (dont ChatGPT 851) | n/d | n/d |

> Fenêtre : 7 jours glissants (GA4 property `vie-publique.sn`, fuseau Africa/Dakar).
> Répartition des canaux : Organic Search 15 983 · Direct 3 614 · Organic Social 2 196 ·
> Unassigned 1 401 · AI Assistant 902 · Referral 98. Sources : google 14 068 · bing 1 953 ·
> launcher 1 229 (PWA) · t.co 1 000 · chatgpt.com 851 · linkedin 386 · facebook (cumul) 688.
>
> **Deux évolutions nettes depuis la baseline de juillet** ([`../audits/audit-analytics-2026-07.md`](../audits/audit-analytics-2026-07.md)) :
>
> - **Bing : 370 → 1 953 sessions/sem (×5,3)**. C'était le marqueur de récupération attendu
>   après **BING-1** (double hôte + redirections temporaires) et **BING-7** : confirmé.
> - **Canal IA : 547 → 902 sessions/sem (+65 %)**, toujours très majoritairement ChatGPT (94 %).
>   La stratégie GEO (`llms.txt`, JSON-LD, pas de blocage des crawlers IA) paie — raison de plus
>   de ne jamais réactiver la règle Cloudflare « Block AI training crawlers ».
>
> **Cache hit ratio et menaces WAF en `n/d`** : les MCP `cloudflare-graphql` et
> `cloudflare-dns-analytics` demandent une autorisation OAuth, impossible en session non
> interactive. À relever au prochain passage en session interactive (`/mcp`).

### 6.4 E-mail

| Date | SPF | DKIM | DMARC | mail-tester |
| --- | --- | --- | --- | --- |
| 02/12/2026 | apex : `v=spf1 -all` · `send.` : ❌ **absent** | ✅ `resend._domainkey.send.` | `p=none`, `rua=mailto:rua@dmarc.brevo.com` | n/d |

> **Premier relevé e-mail — trois points à instruire** (jamais vérifiés avant aujourd'hui) :
>
> 1. **`send.vie-publique.sn` n'a ni SPF ni MX**, seulement le DKIM. La configuration
>    « sous-domaine » de Resend attend aussi un TXT SPF et un MX sur ce nom. En l'état la
>    délivrabilité des e-mails de dons repose sur **le seul DKIM** — ça passe, mais sans filet.
> 2. L'apex est en **`v=spf1 -all`** (« personne n'a le droit d'émettre pour
>    `vie-publique.sn` ») alors que son MX est Google. Tout envoi en `From: @vie-publique.sn`
>    échoue donc en SPF. À trancher : est-ce voulu (aucun envoi depuis l'apex) ou un reste ?
> 3. Les rapports **DMARC partent chez Brevo** (`rua@dmarc.brevo.com`) : personne côté VP ne
>    les lit. À rediriger si on veut exploiter le reporting.
>
> ⚠️ Constats **DNS uniquement**. Avant toute modification, confirmer la configuration attendue
> côté Resend et faire un envoi réel vers mail-tester (mesure de bout en bout).

### 6.5 Indexation et SEO technique

| Date | GSC indexées | GSC exclues | CWV « bon » (mobile) | Bing indexées | Anomalies SSR |
| --- | --- | --- | --- | --- | --- |
| 02/12/2026 | n/d (sans API) | n/d (sans API) | n/d | n/d | 2 `BreadcrumbList` sur `/assemblee-nationale/deputes` |

> Contrôles automatisables bons : 1 `<h1>`, 1 canonical et `robots` conformes sur les 4
> gabarits testés, 9 fichiers publics en 200. Les colonnes GSC/Bing restent `n/d` faute d'API
> (voir §2.0) — elles se remplissent à la main dans l'interface.

**Trafic de recherche (API Search Console, `sc-domain:vie-publique.sn`)**

| Date du relevé | Fenêtre | Clics | Impressions | CTR | Position moy. | Clics vs période précédente |
| --- | --- | --- | --- | --- | --- | --- |
| 02/12/2026 | 01/11 → 29/11 (28 j) | **62 577** | **1 683 196** | 3,72 % | 6,2 | **+10 %** |

> Premier relevé automatisé. Top requêtes : « vie publique sn » (pos. 1,0), « journal officiel
> senegal » (1,6), « lfr 2026 senegal » (2,5), « nomination conseil des ministres » (4,9).
> Top pages : la LOLF (`/documents/11123/…`, 1 562 clics), `/nomination-senegal` (1 350),
> l'accueil (1 329), puis le PLFR 2026 et le Code du travail.
>
> Deux observations pour le prochain passage : (1) des **PDF servis par `/docs/…`** figurent
> dans le top 10 des pages (PLFR 2026, guide mobilité JOJ, règlement intérieur), ce qui
> recoupe la décision de ne pas tracker les PDF en analytics — GSC, lui, les voit ;
> (2) `sitemap.xml` a été téléchargé le **25/11** contre le **30/11** pour `rss.xml` :
> normal, mais un écart qui se creuserait mériterait un coup d'œil.

### 6.6 Dépendances et erreurs

| Date | npm audit (crit / haute / moy / basse) | Nouvelles issues Sentry |
| --- | --- | --- |
| 02/12/2026 | relevé par le script — voir `.releve/` | n/d (MCP `sentry` non autorisé en session non interactive) |

---

## 7. Pièges connus

- **Ne pas conclure d'après le code** : vérifier les en-têtes et le HTML **SSR de prod**
  (règle n°1 des conventions SEO du `CLAUDE.md`). Un en-tête peut être ajouté par Cloudflare et
  absent de `nuxt.config.ts`, ou l'inverse.
- **`curl` sous Git Bash casse l'UTF-8** → ne jamais tester des accents avec lui (passer par
  Python en UTF-8). Sans objet pour les en-têtes.
- **API PageSpeed anonyme souvent en 429** : prévoir une clé API Google pour automatiser.
- **Observatory** : l'API v2 ne répond qu'en **POST** et ne renvoie que la note globale — le
  détail des tests échoués n'existe que sur la page web (`details_url`).
- **SSL Labs teste l'edge Cloudflare, pas l'origine.** Une note A+ ne dit rien de l'état des
  certificats d'origine, qui se surveillent séparément ([`cloudfare.md`](./cloudfare.md)).
- Un résultat SSL Labs est **mis en cache** côté Qualys : sans `startNew=on`, on peut relire un
  scan vieux de plusieurs jours (mais `startNew=on` à chaque fois coûte 1 à 3 min par hostname).
- **crt.sh ne listera pas nos sous-domaines** : le certificat Cloudflare est un **wildcard**,
  donc Certificate Transparency n'expose que `*.vie-publique.sn`. L'inventaire des sous-domaines
  se fait côté **DNS Cloudflare**, pas par CT — garder crt.sh pour détecter un certificat émis
  par un **tiers** sur le domaine.
- **Observatory refuse de scanner un hostname dont `/` ne répond pas 2xx** (`search`, `rag`
  renvoient 404 sur la racine, ce qui est normal pour eux) : les juger sur les en-têtes bruts
  du §1 du rapport, pas sur une note.
- Les notes Observatory et SSL Labs **changent quand leurs barèmes changent** (champs
  `algorithm_version` / `criteriaVersion` dans les réponses d'API) : une baisse n'est pas
  forcément une régression de notre configuration — comparer les versions de barème.
