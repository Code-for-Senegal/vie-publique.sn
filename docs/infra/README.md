# Architecture Infrastructure — Vie-Publique.sn

> **⚠️ Ce dépôt est PUBLIC.** Ce document décrit volontairement l'architecture **sans**
> IP, sans URL de panneau d'administration, sans port ni identifiant. Les valeurs réelles
> (IPs, URLs Coolify/Kuma/Adminer/MinIO console, secrets) sont conservées dans **Vaultwarden**
> (collection « Infra VP »), pas dans le repo. Ne jamais commiter ces valeurs ici.
>
> **Dernière mise à jour** : 5 juillet 2026.

## Vue d'ensemble

Hébergement : **VPS Hostinger** (KVM, AlmaLinux). DNS + CDN/WAF chez **Cloudflare** depuis le
09/07/2026 (migration OVH → Cloudflare ; zone en Full (strict), certains sous-domaines internes
protégés par **Cloudflare Access**) — configuration : [`cloudfare.md`](./cloudfare.md).
Orchestration par **Coolify** (Docker) sur les VPS PROD et TEST ; le VPS n8n utilise son propre
`docker-compose` + Traefik (template Hostinger), **pas Coolify**. Pas d'API gateway.

> ⚠️ Les certificats **d'origine** (Traefik/Let's Encrypt) restent à la charge de chaque VPS et
> leur renouvellement peut échouer silencieusement derrière Cloudflare : voir
> [`cloudfare.md`](./cloudfare.md) § « Certificats d'ORIGINE » (incident 09/2026).

| VPS | Rôle | Contenu |
| --- | --- | --- |
| **PROD** (KVM8) | Production | Frontend `vie-publique.sn` + backend Directus, **co-hébergé avec `archives.sn` et `kaddu.org`** |
| **TEST** (KVM2) | Staging | Frontend + backend de test (`*.vpsn.cloud`) + supervision Uptime Kuma |
| **N8N** (dédié) | Automatisation | n8n de production (isolé) |

> ⚠️ **Blast radius PROD** : trois sites (`vie-publique.sn`, `archives.sn`, `kaddu.org`) partagent
> le même hôte physique. Une compromission ou une saturation ressources d'un site impacte les autres.

## Stack backend (par VPS, orchestrée Coolify)

Déployée via un `docker-compose` unique « cms » :

| Service | Image | Rôle | Exposition attendue |
| --- | --- | --- | --- |
| **Directus** | `directus/directus:11.12` | CMS / API headless | Public (HTTPS) |
| **PostgreSQL** | `postgis/postgis:16-3.4` | Base de données | **Interne only** (réseau Docker) |
| **Redis** | `redis:7-alpine` | Cache Directus | **Interne only** |
| **MinIO** | `minio/minio` | Stockage S3 des assets (bucket `directus-bucket`) | **Interne only** (voir SEC-INFRA) |
| **Adminer** | `adminer` | UI admin base PostgreSQL | **Ne devrait PAS être exposé** (voir SEC-INFRA) |
| **Typesense** | — | Moteur de recherche | Public (HTTPS) |

Services annexes (Coolify) : **Vaultwarden** (gestionnaire de secrets), **DocuSeal**, **n8n**.

## Flux de données

```
Navigateur ──HTTPS──> Traefik (Coolify) ──> Frontend Nuxt (SSR)
                                              │
                                              ├─ $fetch ──> Directus (API CMS)
                                              │               ├─ PostgreSQL (interne)
                                              │               ├─ Redis (interne)
                                              │               └─ MinIO S3 (assets)
                                              └─ recherche ─> Typesense
```

- Le frontend lit Directus avec un **token de rôle CMS dédié** (portée à auditer — cf. SEC-INFRA).
- Directus stocke ses uploads dans **MinIO** (driver S3, `STORAGE_S3_ENDPOINT` interne).
- **CORS Directus** : `CORS_METHODS=GET` uniquement, origins whitelistés (bon point).

## CI/CD

GitHub Actions (`.github/workflows/_ci-cd.yml`) : tests + Sonar (PR develop) ; push
`develop`/`prod` → build `Dockerfile.optimized` → push **ghcr.io** (`latest` = prod) ; push
`prod` → webhook **Coolify**, qui rebuilde depuis le repo (**Nixpacks** — les images ghcr ne
servent pas encore au déploiement). Détail : [`./ci-cd-github.md`](./ci-cd-github.md).

## Sauvegardes

- **Snapshot VM Hostinger : 1× / semaine** (RPO ≈ 7 jours).
- ⚠️ Pas de dump PostgreSQL applicatif dédié, pas de sauvegarde offsite testée. Voir SEC-INFRA.

## Supervision

- **Uptime Kuma** (<https://kuma.vpsn.cloud>, sur VPS TEST) : checks HTTP des endpoints (`/api/health`, Directus `/server/health`, etc.).
- **Sentry** (erreurs applicatives front + Nitro) : [`sentry.md`](./sentry.md).
- Vue d'ensemble du monitoring (schéma) : [`monitoring.md`](./monitoring.md).
- **Relevé global périodique** (sécu externe, perf, SEO, trafic, cache, e-mail) :
  [`releve-global.md`](./releve-global.md) — catalogue d'outils, procédure, journal.
- Plan Prometheus/Grafana/Alertmanager décrit dans [`supervision-infra.md`](./supervision-infra.md) — **non déployé** à ce jour.

## Sécurité infra

Findings et plan de remédiation : [`securite-infra-2026-07.md`](./securite-infra-2026-07.md).
