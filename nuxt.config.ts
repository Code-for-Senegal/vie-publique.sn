import { readFileSync } from 'fs';
import { join } from 'path';

// Lire la version depuis package.json
const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf-8'));

// Variables de build
const buildTime = new Date().toISOString();
const gitCommit =
  process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || process.env.GIT_COMMIT || null; // null au lieu de 'unknown' pour les conditions

// Origine de l'API RAG (banc d'essai chat) : le navigateur l'appelle EN DIRECT,
// il faut donc l'autoriser dans `connect-src`. Sur *.vie-publique.sn elle est déjà
// couverte par l'entrée générique ; cet ajout explicite couvre le cas d'une URL
// hors domaine, pour qu'un changement d'hôte ne casse pas la CSP en silence.
// ⚠️ La CSP est figée AU BUILD : changer cette URL en production exige un REBUILD,
// pas seulement une variable d'environnement.
let ragApiOrigin: string | null = null;
try {
  if (process.env.NUXT_PUBLIC_RAG_API_URL) {
    ragApiOrigin = new URL(process.env.NUXT_PUBLIC_RAG_API_URL).origin;
  }
} catch {
  console.warn('[config] NUXT_PUBLIC_RAG_API_URL invalide — ignorée dans la CSP');
}

const securityConfig =
  process.env.NODE_ENV === 'production'
    ? {
        // Configuration stricte pour la production
        headers: {
          crossOriginEmbedderPolicy: false,
          crossOriginOpenerPolicy: 'same-origin',
          crossOriginResourcePolicy: 'same-origin',
          xFrameOptions: 'DENY',
          xContentTypeOptions: 'nosniff',
          referrerPolicy: 'strict-origin-when-cross-origin',
          contentSecurityPolicy: {
            'default-src': ["'self'"],
            'connect-src': [
              "'self'",
              'https://*.vie-publique.sn',
              'https://www.google-analytics.com',
              'https://*.google-analytics.com',
              // GA4 envoie aussi vers ses endpoints régionaux + doubleclick (Google Signals)
              'https://analytics.google.com',
              'https://*.analytics.google.com',
              'https://stats.g.doubleclick.net',
              'https://www.google.com',
              'https://fonts.googleapis.com',
              'https://*.googleapis.com',
              'https://*.firebaseio.com',
              'https://firebaseinstallations.googleapis.com',
              'https://fcmregistrations.googleapis.com',
              // Cartes (light/dark styles, tiles, sprites, glyphs)
              'https://basemaps.cartocdn.com',
              'https://*.basemaps.cartocdn.com',
              'https://*.cartocdn.com',
              'https://api.maptiler.com',
              'https://fonts.openmaptiles.org',
              // Iconify (chargement dynamique d'icônes par Nuxt UI)
              'https://api.iconify.design',
              // Microsoft Clarity
              'https://www.clarity.ms',
              'https://*.clarity.ms',
              // Sentry (monitoring d'erreurs) — hôtes d'ingestion selon la région du projet
              'https://*.ingest.sentry.io',
              'https://*.ingest.us.sentry.io',
              'https://*.ingest.de.sentry.io',
              // Cloudflare Web Analytics (beacon injecté par le proxy Cloudflare)
              'https://cloudflareinsights.com',
              // API RAG appelée en direct par le navigateur (banc d'essai chat)
              ...(ragApiOrigin ? [ragApiOrigin] : []),
            ],
            'script-src': [
              "'self'",
              "'unsafe-inline'",
              "'unsafe-eval'",
              'blob:',
              'https://www.googletagmanager.com',
              'https://www.google-analytics.com',
              'https://platform.twitter.com',
              'https://cdn.syndication.twimg.com',
              'https://connect.facebook.net',
              'https://instant.page',
              'https://www.gstatic.com',
              // Microsoft Clarity
              'https://www.clarity.ms',
              // Cloudflare Web Analytics (beacon injecté par le proxy Cloudflare)
              'https://static.cloudflareinsights.com',
            ],
            'script-src-attr': ["'unsafe-inline'", "'unsafe-hashes'"],
            'style-src': [
              "'self'",
              "'unsafe-inline'",
              'https://fonts.googleapis.com',
              // Styles de carte (sprites CARTO)
              'https://basemaps.cartocdn.com',
              'https://*.basemaps.cartocdn.com',
            ],
            'font-src': [
              "'self'",
              'https://fonts.gstatic.com',
              // Glyphes de carte
              'https://fonts.openmaptiles.org',
            ],
            'img-src': [
              "'self'",
              'data:',
              'https:',
              'https://cms.vie-publique.sn',
              'https://www.google-analytics.com',
              'https://*.google-analytics.com',
              'https://www.googletagmanager.com',
              'https://www.facebook.com',
              'https://*.facebook.com',
              'https://pbs.twimg.com',
              'https://syndication.twitter.com',
              // Tuiles / sprites de carte
              'https://basemaps.cartocdn.com',
              'https://*.basemaps.cartocdn.com',
              'https://*.cartocdn.com',
              'https://api.maptiler.com',
            ],
            'frame-src': [
              'https://www.youtube.com',
              'https://www.youtube-nocookie.com',
              'https://platform.twitter.com',
              'https://syndication.twitter.com',
              'https://cms.vie-publique.sn',
              'https://docs.google.com',
            ],
            'base-uri': ["'self'"],
            'form-action': ["'self'"],
            'frame-ancestors': ["'none'"],
            'object-src': ["'none'"],
            'child-src': ["'self'", 'blob:'],
            'worker-src': ["'self'", 'blob:'],
            // ⚠️ SANS cette directive, la lecture vocale wolof est BLOQUÉE par
            // le navigateur. `media-src` n'était pas déclarée, la CSP retombait
            // donc sur `default-src 'self'`, qui refuse `blob:` et `data:` — or
            // l'audio rendu par POST /speak arrive en blob, et l'amorce iOS est
            // une data-URL. Aucune requête réseau n'échouait : les trois appels
            // /speak revenaient en 200, et c'est le chargement du média qui
            // était refusé. Diagnostiqué le 2026-09-05 sur la production.
            //
            // Invisible en développement : `security.headers` y vaut false. Même
            // piège que `Permissions-Policy: microphone` (docs/modules/chat/voix.md § 2).
            'media-src': ["'self'", 'blob:', 'data:'],
            'report-uri': ['/api/csp-report'],
          },
          strictTransportSecurity: {
            maxAge: 31536000,
            includeSubdomains: true,
          },
          // Rendu EXPLICITE plutôt que laissé au défaut de nuxt-security : sans
          // cette ligne sous les yeux, on ne devine pas que le site interdit le
          // micro sur TOUTES ses pages (`microphone=()`). Le vocal du chat est
          // ré-autorisé pour `/chat/**` SEULEMENT, via `routeRules` — voir
          // docs/modules/chat/voix.md § Permissions-Policy.
          // ⚠️ En dev, `headers: false` : cet en-tête n'existe pas. Un micro qui
          // marche en local ne prouve donc RIEN pour la production ; la seule
          // vérification valable est `npm run build && npm run preview`.
          permissionsPolicy: {
            camera: [],
            'display-capture': [],
            fullscreen: [],
            geolocation: [],
            microphone: [],
          },
        },
        rateLimiter: {
          tokensPerInterval: 60,
          interval: 'minute',
        },
      }
    : {
        // Configuration permissive pour le développement
        headers: false, // Désactive complètement les en-têtes de sécurité en développement
        rateLimiter: false, // Désactive le rate limiter en développement
      };

export default defineNuxtConfig({
  // Force process exit after build to prevent hanging due to open handles
  // (Firebase, Typesense, PWA service worker keep Node.js alive)
  hooks: {
    close: () => {
      setTimeout(() => {
        console.log('\n[build] Forcing process exit (open handles detected)');
        process.exit(0);
      }, 5000);
    },
  },

  future: {
    compatibilityVersion: 4,
  },
  // Optimisations de build pour réduire le temps
  nitro: {
    prerender: {
      routes: process.env.NITRO_PRERENDER_ROUTES === 'false' ? [] : [],
    },
    minify: true,
    sourceMap: false,
    compressPublicAssets: true,
    node: {
      asyncContext: true,
    },
    externals: {
      defu: 'defu',
    },
    publicAssets: [
      {
        dir: join(process.cwd(), 'node_modules/pdfjs-dist/wasm'),
        baseURL: '/pdf-worker',
        maxAge: 60 * 60 * 24 * 7, // 7 jours
      },
    ],
    // Configuration proxy pour les images et fichiers en développement
    devProxy: process.env.CMS_API_URL
      ? {
          '/cms': {
            target: `${process.env.CMS_API_URL}/assets`,
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/cms/, ''),
          },
          // NB : pas d'entrée '/docs' ici — servie par server/routes/docs/[...path].ts
          // (proxy + canonical), qui doit s'exécuter aussi en dev.
        }
      : {},
  },

  // Configuration hybride : routeRules + fallback API
  routeRules: {
    // Service worker : JAMAIS de cache long (revalidation à chaque visite, l'ETag
    // rend ça gratuit). Sans ça, l'origine envoyait max-age=14400 et Cloudflare
    // cachait sw.js 4 h au edge → les mises à jour du SW (et donc du precache PWA)
    // mettaient jusqu'à 4 h à atteindre les utilisateurs après un déploiement.
    '/sw.js': { headers: { 'cache-control': 'no-cache' } },
    // --- SWR HTML (PERF-7, docs/audits/audit-web-vitals-2026-07.md) ---
    // Le HTML rendu est caché côté Nitro et resservi instantanément ; à expiration,
    // le visiteur reçoit la copie "stale" pendant que Nitro re-rend en arrière-plan.
    // TTL courts sur les pages chaudes : fraîcheur quasi inchangée (les API Directus
    // derrière sont déjà cachées ~1 h), TTFB sans rendu SSR ni latence Directus.
    // ⚠️ Vérifié le 16/07/2026 : le cache SWR incluant la query, la pagination
    // ?page=N reste correcte (IDs disjoints page 1 vs 2 — cf. CLAUDE.md § listes).
    '/': { swr: 120 },
    '/actualites': { swr: 120 },
    '/actualites/**': { swr: 300 },
    '/dossiers': { swr: 300 },
    '/dossiers/**': { swr: 600 },
    '/documents': { swr: 600 },
    '/documents/**': { swr: 600 },
    '/conseil-des-ministres': { swr: 300 },
    '/conseil-des-ministres/**': { swr: 600 },
    // Essayer routeRules en premier
    '/cms/**': {
      proxy: `${process.env.CMS_API_URL || 'https://cms.vie-publique.sn'}/assets/**`,
      headers: { 'cache-control': 'max-age=31536000, immutable' },
    },
    // '/docs/**' : servi par server/routes/docs/[...path].ts (proxy + Link canonical
    // par fichier — une routeRule proxy ne permet que des headers statiques).
    // ⚠️ Pas de routeRule `cache-control` sur '/api/**' : les routes en
    // `defineCachedEventHandler` (budget, assemblée, élections…) posent leur
    // propre `max-age` par-dessus, donc la règle ne tenait pas et laissait
    // croire à une garantie inexistante. Le TTL d'une API se règle dans son
    // handler (`maxAge`), pas ici. Mesuré le 11/11/2026 : Cloudflare ne cache
    // de toute façon rien sur /api/** (cf-cache-status: DYNAMIC).
    // Pages carte : désactiver SSR (WebGL client-only)
    '/carte/**': { ssr: false },
    // Banc d'essai chat : /chat pointe POUR L'INSTANT sur la liste (2026-12-10),
    // qui mène à l'interface vocale. Avant : la variante par défaut
    // (CHAT_DEFAULT_VARIANT, app/config/chat-variants.ts), à rétablir ici en dur
    // le moment venu — nuxt.config ne peut pas importer de module applicatif.
    // ⚠️ 302 et NON 301 : la cible changera au fil des POC, et un 301 resterait
    // caché indéfiniment dans le navigateur des testeurs. Le jour du lancement
    // public, /chat deviendra une page à part entière.
    '/chat': { redirect: { to: '/chat/liste', statusCode: 302 } },
    // Micro ré-autorisé sur les seules pages de conversation. Le reste du site
    // conserve `microphone=()`. Sans cette exception, le bouton micro
    // fonctionnerait en dev (où les en-têtes sont désactivés) et serait mort en
    // production — le pire des scénarios, parce qu'il ne se voit qu'après coup.
    // `(self)` n'accorde rien : il rend seulement la demande de permission
    // POSSIBLE. L'utilisateur doit toujours l'accorder dans son navigateur.
    '/chat/**': {
      security: { headers: { permissionsPolicy: { microphone: ['self'] } } },
    },
    // Observatoire des migrations — personnes privées. Seconde barrière, indépendante
    // du rendu de la page : l'annuaire et les fiches nominatives sortent en `noindex`
    // (en-tête + balise), et les photographies de portrait ne sont pas proposées aux
    // moteurs d'images. ⚠️ Ne PAS doubler d'un Disallow robots.txt : un robot bloqué
    // ne lit plus ces directives (règle Google sur `X-Robots-Tag` des images).
    '/migrations/visages': { robots: 'noindex, follow' },
    '/migrations/visages/**': { robots: 'noindex, follow' },
    '/migrations-media/portraits/**': { headers: { 'X-Robots-Tag': 'noindex' } },
    // Images de l'Observatoire : sans en-tête, leur durée de cache dépendait des réglages
    // par défaut de Cloudflare. Une heure, puis revalidation par ETag : une photo ou la
    // carte de secours remplacée sous le même nom n'est jamais servie plus d'une heure.
    '/migrations-media/**': { headers: { 'cache-control': 'public, max-age=3600' } },
    // Redirections SEO
    // `/collectivites-territoriales/communes` est un segment parent sans page
    // propre : il n'existe que pour porter les fiches. Un visiteur qui remonte
    // l'URL à la main doit tomber sur l'annuaire, pas sur un 404 — et un crawler
    // ne doit pas garder une erreur en mémoire pour un chemin qu'il déduira
    // toujours des fiches. (Les segments `regions` et `departements`, eux, ont
    // leur propre page de hub : aucune règle à écrire.)
    '/collectivites-territoriales/communes': {
      redirect: { to: '/collectivites-territoriales', statusCode: 301 },
      prerender: true,
    },
    '/budget': { redirect: { to: '/budget-senegal', statusCode: 301 }, prerender: true },
    '/budget/**': { redirect: { to: '/budget-senegal', statusCode: 301 }, prerender: true },
    '/publications': { redirect: { to: '/actualites', statusCode: 301 }, prerender: true },
    '/publications/**': { redirect: { to: '/actualites', statusCode: 301 }, prerender: true },
    // Page de liens (remplace le Linktree) : URL canonique FR `/liens`
    '/links': { redirect: { to: '/liens', statusCode: 301 }, prerender: true },
    '/linktree': { redirect: { to: '/liens', statusCode: 301 }, prerender: true },
    // Redirections des anciennes URLs anglaises vers françaises
    '/about/privacy': {
      redirect: { to: '/a-propos/confidentialite', statusCode: 301 },
      prerender: true,
    },
    '/about/barometre': {
      redirect: { to: '/a-propos/barometre-politique', statusCode: 301 },
      prerender: true,
    },
    '/about/us': {
      redirect: { to: '/a-propos/qui-sommes-nous', statusCode: 301 },
      prerender: true,
    },
    // Apple touch icons (requêtes automatiques iOS)
    '/apple-touch-icon.png': { redirect: '/pwa-192x192.png' },
    '/apple-touch-icon-precomposed.png': { redirect: '/pwa-192x192.png' },
    // Anciennes URLs avec wildcard
    '/reports': { redirect: { to: '/documents/rapports-audit', statusCode: 301 } },
    '/reports/**': { redirect: { to: '/documents/rapports-audit', statusCode: 301 } },
    '/rapport-senegal': { redirect: { to: '/documents/rapports-audit', statusCode: 301 } },
    '/rapport-senegal/**': { redirect: { to: '/documents/rapports-audit', statusCode: 301 } },
    // Journal officiel : consolidation vers /documents/journal-officiel-senegal
    '/journal-officiel-senegal': {
      redirect: { to: '/documents/journal-officiel-senegal', statusCode: 301 },
    },
    '/journal-officiel-senegal/**': {
      redirect: { to: '/documents/journal-officiel-senegal', statusCode: 301 },
    },
    '/documents/journal-officiel': {
      redirect: { to: '/documents/journal-officiel-senegal', statusCode: 301 },
    },
    '/documents/journal-officiel/**': {
      redirect: { to: '/documents/journal-officiel-senegal/**', statusCode: 301 },
    },
    '/budget-etat-senegal': { redirect: { to: '/budget-senegal', statusCode: 301 } },
    '/budget-etat-senegal/**': { redirect: { to: '/budget-senegal/**', statusCode: 301 } },
    // Législation électorale : page supprimée, consolidation vers /documents/elections
    '/elections-senegal/legislation': {
      redirect: { to: '/documents/elections', statusCode: 301 },
    },
    '/elections-senegal/legislation/**': {
      redirect: { to: '/documents/elections', statusCode: 301 },
    },
    '/nomination-senegal/conseil-des-ministres-07-aout': {
      redirect: { to: '/nomination-senegal', statusCode: 301 },
    },
    '/nomination-senegal/conseil-des-ministres-07-aout/**': {
      redirect: { to: '/nomination-senegal/**', statusCode: 301 },
    },
    '/nomination-senegal/conseil-des-ministres-18-juillet': {
      redirect: { to: '/nomination-senegal', statusCode: 301 },
    },
    '/nomination-senegal/conseil-des-ministres-18-juillet/**': {
      redirect: { to: '/nomination-senegal/**', statusCode: 301 },
    },
    '/nomination-senegal/conseil-des-ministres-31-juillet': {
      redirect: { to: '/nomination-senegal', statusCode: 301 },
    },
    '/nomination-senegal/conseil-des-ministres-31-juillet/**': {
      redirect: { to: '/nomination-senegal/**', statusCode: 301 },
    },
    '/publications/recrutement': {
      redirect: { to: '/a-propos/recrutement', statusCode: 301 },
      prerender: true,
    },
    // URLs courtes à communiquer (réseaux, signatures de mail) → page Recrutement
    '/recrutement': { redirect: { to: '/a-propos/recrutement', statusCode: 301 } },
    '/recrutement/**': { redirect: { to: '/a-propos/recrutement/**', statusCode: 301 } },
    '/job': { redirect: { to: '/a-propos/recrutement', statusCode: 301 } },
    '/jobs': { redirect: { to: '/a-propos/recrutement', statusCode: 301 } },
    '/conseil-des-ministres/conseil-des-ministres-*': {
      redirect: { to: '/conseil-des-ministres', statusCode: 301 },
    },
    '/medias/liste-officielle': { redirect: { to: '/medias', statusCode: 301 }, prerender: true },
    // Ancien système soirée électorale législatives 2024 (/elections/**) → dashboard
    // multi-élections /elections-senegal (pages supprimées 2026-07, docs/modules/elections/).
    // Les règles spécifiques priment sur les wildcards (radix router Nitro).
    '/elections': { redirect: { to: '/elections-senegal', statusCode: 301 } },
    '/elections/legislatives/guide-electoral': {
      redirect: { to: '/elections-senegal/guide-electoral', statusCode: 301 },
    },
    // bureaux-temoins n'a pas d'équivalent dans la nouvelle arbo → racine carte
    '/elections/legislatives/carte-electorale/bureaux-temoins': {
      redirect: { to: '/elections-senegal/carte-electorale', statusCode: 301 },
    },
    // nationale/[department] et diaspora/[country] existent à l'identique côté nouveau
    '/elections/legislatives/carte-electorale': {
      redirect: { to: '/elections-senegal/carte-electorale', statusCode: 301 },
    },
    '/elections/legislatives/carte-electorale/**': {
      redirect: { to: '/elections-senegal/carte-electorale/**', statusCode: 301 },
    },
    '/elections/legislatives/resultats/deputes': {
      redirect: { to: '/assemblee-nationale/deputes', statusCode: 301 },
    },
    '/elections/legislatives/resultats': {
      redirect: {
        to: '/elections-senegal/legislatives-2024/resultats',
        statusCode: 301,
      },
    },
    '/elections/legislatives/resultats/**': {
      redirect: {
        to: '/elections-senegal/legislatives-2024/resultats',
        statusCode: 301,
      },
    },
    '/elections/legislatives/statistiques': {
      redirect: {
        to: '/elections-senegal/legislatives-2024/statistiques',
        statusCode: 301,
      },
    },
    // Catch-all (dont /elections/legislatives et /elections/legislatives/[id])
    '/elections/**': {
      redirect: { to: '/elections-senegal/legislatives-2024', statusCode: 301 },
    },
    // Ancien dashboard /elections-senegal/dashboard/[type]/[year] → pages par slug
    '/elections-senegal/dashboard/legislative/2024': {
      redirect: { to: '/elections-senegal/legislatives-2024', statusCode: 301 },
    },
    '/elections-senegal/dashboard/**': {
      redirect: { to: '/elections-senegal/scrutins', statusCode: 301 },
    },
    // Ancien annuaire Système A (state_entity) supprimé 2026-07 → Système B
    // (docs/modules/etat/todo-supprimer-systeme-a.md). Le splat /annuaire/<slug>
    // retombe sur /etat-senegal/<slug> ; les entités sans page publique font 404.
    '/etat-senegal/annuaire': {
      redirect: { to: '/etat-senegal/organisation', statusCode: 301 },
    },
    '/etat-senegal/annuaire/**': {
      redirect: { to: '/etat-senegal/**', statusCode: 301 },
    },
    '/code-senegal': { redirect: { to: '/documents/codes', statusCode: 301 } },
    '/code-senegal/**': { redirect: { to: '/documents/codes', statusCode: 301 } },
    // Legacy /portraits/<slug> : résolu vers /personnalites/<id>/<slug> par le
    // handler serveur server/routes/portraits/[slug].get.ts (lookup slug -> id).
    // Le blanket '/portraits/**' -> '/personnalites/**' renvoyait sur un 404
    // (la route cible est /personnalites/[id]/[slug], 2 segments). Ne PAS le remettre.
    '/portraits': { redirect: { to: '/personnalites-senegal', statusCode: 301 } },
    '/budget-senegal/2024': {
      redirect: { to: '/budget-senegal', statusCode: 301 },
      prerender: true,
    },
    '/budget-senegal/2025': {
      redirect: { to: '/budget-senegal', statusCode: 301 },
      prerender: true,
    },
    // Anciennes URLs PDF → pages documents
    '/pdf/budget/2024-lois-de-finances-2023-18.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/budget/2024-loi-de-finances-annexes.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/budget/2024-rapport-execution-budgetaire-premier-trimestre.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/budget/2024-rapport-execution-budgetaire-deuxieme-trimestre.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/budget/2025-projet-loi-de-finance-initiale.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/budget/2025-projet-loi-de-finance-initiale-annexes-voies-et-moyens.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/budget/2025-document-budgetaire-genre.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/budget/2024-LFR-loi-de-finances-rectificative-2024-scan-compressed.pdf': {
      redirect: { to: '/documents/budget', statusCode: 301 },
    },
    '/pdf/jors/**': { redirect: { to: '/documents/journal-officiel-senegal', statusCode: 301 } },
    '/pdf/textes/Decret-2024-940.pdf': {
      redirect: {
        to: '/documents/551/decret-2024-940-portant-repartition-des-services-de-letat',
        statusCode: 301,
      },
    },
    '/pdf/programmes/senegal-2050-brochure.pdf': {
      redirect: { to: '/documents/415/senegal-2050', statusCode: 301 },
    },
    '/pdf/programmes/senegal-2050-brochure_compressed.pdf': {
      redirect: { to: '/documents/415/senegal-2050', statusCode: 301 },
    },
    '/pdf/programmes/etats-generaux-industrie-commerce-pre-rappord-diagnostic-industrialisation.pdf':
      { redirect: { to: '/actualites/133/etats-generaux-industrie-commerce', statusCode: 301 } },
    '/pdf/justice/arrete-7934-du-31-mai-2016-relatif-au-bareme-de-remunerations-des-mandataires-judiciaires.pdf':
      { redirect: { to: '/documents/1402/JO-6937-du-02-juin-2016', statusCode: 301 } },
    '/pdf/communiques/reunion-interministerielle-rentree-scolaire-2024-2025.pdf': {
      redirect: {
        to: '/actualites/136/reunion-interministerielle-rentree-scolaire-2024-2025',
        statusCode: 301,
      },
    },
  },

  // Optimisations Vite pour le bundling (simplifiées pour éviter les conflits)
  vite: {
    build: {
      chunkSizeWarningLimit: 1000,
      modulePreload: { polyfill: false }, // Désactive le modulepreload polyfill qui cause des problèmes sur Windows avec Nuxt 4
    },
    optimizeDeps: {
      include: [
        'maplibre-gl',
        '@deck.gl/core',
        '@deck.gl/layers',
        '@deck.gl/geo-layers',
        '@deck.gl/aggregation-layers',
        '@deck.gl/mapbox',
        'supercluster',
      ],
    },
    server: {
      fs: {
        // Autorise l'accès aux fichiers hors du dossier racine
        strict: false,
        // Autorise explicitement le dossier node_modules
        allow: [process.cwd(), `${process.cwd()}/node_modules`],
      },
    },
  },

  // FIXME
  // Optimisations expérimentales désactivées pour éviter les conflits
  // experimental: {
  //   payloadExtraction: false,
  //   treeshakeClientOnly: true,
  //   inlineSSRStyles: false
  // },

  typescript: {
    shim: false,
    strict: false,
    typeCheck: false,
  },
  ssr: true,
  modules: [
    '@nuxt/ui',
    'nuxt-gtag',
    '@nuxtjs/seo',
    // RUM : assuré par Cloudflare Web Analytics (beacon injecté par le proxy,
    // dashboard zone → Analytics → Web analytics). @nuxtjs/web-vitals désinstallé
    // (mort : dernière release 04/2024, jamais compatible Nuxt 4) — PERF-11.
    '@nuxt/image',
    '@vueuse/motion/nuxt',
    '@nuxt/eslint',
    '@pinia/nuxt',
    '@nuxtjs/leaflet',
    // PERF-8 : @nuxtjs/leaflet pousse leaflet.css dans le CSS GLOBAL (module.mjs:38,
    // sans option pour désactiver) → ce mini-module inline, exécuté juste après,
    // retire cette injection. Le CSS est importé à la place dans les composants
    // Election/ElectionMap* qui rendent réellement une carte Leaflet.
    (_inlineOptions: unknown, nuxt: { options: { css: string[] } }) => {
      nuxt.options.css = nuxt.options.css.filter((c) => !String(c).includes('leaflet'));
    },
    '@vite-pwa/nuxt',
    '@vueuse/nuxt',
    'nuxt-security',
    '@sentry/nuxt/module',
  ],
  devtools: { enabled: true },
  runtimeConfig: {
    // Variables privées (côté serveur uniquement)
    typesenseApiKey: process.env.TYPESENSE_API_KEY,
    typesenseUrl: process.env.TYPESENSE_URL,
    typesenseCollection: process.env.TYPESENSE_COLLECTION,
    cmsApiUrl: process.env.CMS_API_URL,
    cmsApiKey: process.env.CMS_API_KEY,
    bictorysApiKey: process.env.BICTORYS_API_KEY,
    bictorysApiUrl: process.env.BICTORYS_API_URL,
    bictorysWebhookSecret: process.env.BICTORYS_WEBHOOK_SECRET,

    // Configuration Sunu Election
    sunuElectionApiUrl: process.env.SUNU_ELECTION_API_URL,
    sunuElectionApiKey: process.env.SUNU_ELECTION_API_KEY,

    // E-mails transactionnels (Resend) — ex. confirmation de don
    resendApiKey: process.env.RESEND_API_KEY,
    resendFromEmail: process.env.RESEND_FROM_EMAIL,
    brevoApiUrl: process.env.BREVO_API_URL,
    brevoApiKey: process.env.BREVO_API_KEY,
    brevoListId: process.env.BREVO_LIST_ID,

    // Firebase Admin (server-side only)
    firebaseServiceAccountJson: process.env.NUXT_FIREBASE_SERVICE_ACCOUNT_JSON,

    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL,
      showPinnedPeoples: process.env.PUBLIC_SHOW_PINNED_PEOLPLES,
      showBarometer: process.env.PUBLIC_SHOW_BAROMETER,
      showScandals: process.env.PUBLIC_SHOW_SCANDALS,
      fbPixelId: process.env.FACEBOOK_PIXEL_ID || '',
      bictorysPublicKey: process.env.BICTORYS_PUBLIC_KEY,
      // Firebase (Push Notifications)
      firebaseApiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY,
      firebaseAuthDomain: process.env.NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      firebaseProjectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID,
      firebaseStorageBucket: process.env.NUXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      firebaseMessagingSenderId: process.env.NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      firebaseAppId: process.env.NUXT_PUBLIC_FIREBASE_APP_ID,
      firebaseMeasurementId: process.env.NUXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
      firebaseVapidKey: process.env.NUXT_PUBLIC_FIREBASE_VAPID_KEY,
      // Banc d'essai chat — chaque URL de backend est une variable de config.
      // Appelée EN DIRECT par le navigateur (pas de proxy Nitro) : le tenant est
      // résolu depuis l'Origin et le quota est par IP. Voir docs/modules/chat/.
      ragApiUrl: process.env.NUXT_PUBLIC_RAG_API_URL || 'https://rag.vie-publique.sn',
      // Langue du vocal (dictée + lecture). JAMAIS codée en dur : le wolof est
      // la cible d'une version suivante, et une variante pourra surcharger cette
      // valeur via `voiceLang` dans app/config/chat-variants.ts.
      // Contrairement à `ragApiUrl` (figée au build par la CSP), celle-ci est lue
      // au runtime : la changer ne demande PAS de rebuild.
      voiceLang: process.env.NUXT_PUBLIC_VOICE_LANG || 'fr-FR',
      // Sentry (monitoring d'erreurs) — DSN vide = désactivé (voir docs/infra/sentry.md)
      sentry: {
        dsn: process.env.NUXT_PUBLIC_SENTRY_DSN || '',
      },
      // Feature Flags
      appEnv: process.env.NUXT_PUBLIC_APP_ENV || 'production',
      featureFlagsEnabled: process.env.NUXT_FEATURE_FLAGS_ENABLED !== 'false',
      // Informations de version de l'application
      appVersion: packageJson.version,
      buildTime: buildTime,
      gitCommit: gitCommit,
      nodeEnv: process.env.NODE_ENV || 'development',
    },
  },
  // PERF-8 : PAS de CSS cartographique ici — le tableau `css:` est GLOBAL (bundlé
  // dans entry.css, render-blocking sur 100 % des pages). maplibre-gl.css (~70 Ko)
  // est importé dans app/components/map/SenegalMap.vue et leaflet.css dans les
  // composants Election/ElectionMap* : Vite les rattache au chunk du composant,
  // chargé uniquement sur les pages cartes (CSS garanti avant le rendu du composant).
  css: ['~/assets/css/app.css'],
  colorMode: {
    preference: 'dark', // default value of $nuxt.colorMode.preference
  },
  tailwindcss: {
    configPath: './tailwind.config.ts',
    quiet: true, // Supprime les warnings
  },
  app: {
    head: {
      titleTemplate: '%s | Vie-Publique.sn',
      title: "l'information publique au Sénégal | Vie-Publique.sn",
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      // Note: @vite-pwa/nuxt injecte automatiquement <link rel="manifest">
      // Ne PAS l'ajouter manuellement ici (doublon sinon)
      link: [
        // Autodiscovery du flux RSS global (les flux par rubrique sont déclarés
        // par leurs pages de listing respectives) — voir docs/modules/rss/flux-rss.md
        {
          rel: 'alternate',
          type: 'application/rss+xml',
          title: 'Vie-Publique.sn — Dernières publications',
          href: '/rss.xml',
        },
      ],
      meta: [
        {
          name: 'keywords',
          content:
            'journal officiel Sénégal, lois décrets Sénégal, documents officiels, budget Sénégal, conseil des ministres, nominations, OFNAC, Cour des Comptes, IGE, ARMP, CENTIF',
        },
        {
          name: 'description',
          content:
            "Accédez aux documents officiels du Sénégal : journal officiel, lois, décrets, codes juridiques, budget, rapports d'audit OFNAC et Cour des Comptes, nominations et travaux parlementaires.",
        },
        // Open Graph Meta Tags
        {
          property: 'og:title',
          content: "l'information publique au Sénégal | Vie-Publique.sn",
        },
        {
          property: 'og:description',
          content:
            "Accédez aux documents officiels du Sénégal : journal officiel, lois, décrets, budget, rapports d'audit OFNAC et Cour des Comptes, nominations et travaux parlementaires.",
        },
        {
          name: 'og:locale',
          content: 'fr_FR',
        },
        {
          property: 'og:image',
          content: 'https://www.vie-publique.sn/images/share-linkedin.png',
        },
        {
          property: 'og:image:type',
          content: 'image/png',
        },
        {
          property: 'og:image:width',
          content: '1353',
        },
        {
          property: 'og:image:height',
          content: '1082',
        },
        {
          property: 'og:url',
          content: 'https://www.vie-publique.sn',
        },
        {
          property: 'og:type',
          content: 'website',
        },
        {
          property: 'og:site_name',
          content: "l'information publique au Sénégal | Vie-Publique.sn",
        },
        // Twitter Card Meta Tags
        {
          name: 'twitter:title',
          content: "l'information publique au Sénégal | Vie-Publique.sn",
        },
        {
          name: 'twitter:description',
          content:
            "Documents officiels du Sénégal : journal officiel, lois, décrets, budget, rapports d'audit OFNAC et Cour des Comptes, nominations et travaux parlementaires.",
        },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:image', content: 'https://www.vie-publique.sn/images/share-linkedin.png' },
      ],
      script: [
        {
          type: 'module',
          src: '//instant.page/5.1.1',
          integrity: 'sha384-MWfCL6g1OTGsbSwfuMHc8+8J2u71/LA8dzlIN3ycajckxuZZmF+DNjdm7O6H3PSq',
        },
        ...(process.env.CLARITY_PROJECT_ID
          ? [
              {
                key: 'microsoft-clarity',
                innerHTML: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${process.env.CLARITY_PROJECT_ID}");`,
              },
            ]
          : []),
      ],
    },
  },
  security: securityConfig as any,

  // Sentry (monitoring d'erreurs) — voir docs/infra/sentry.md
  sentry: {
    // Injecte l'init serveur en tête du bundle Nitro : pas besoin de changer
    // la commande de démarrage (node .output/server/index.mjs) ni le Dockerfile.
    autoInjectServerSentry: 'top-level-import',
    // Pas d'upload de source maps pour l'instant (nécessiterait SENTRY_AUTH_TOKEN au build)
    sourceMapsUploadOptions: {
      enabled: false,
    },
  },

  site: {
    url: process.env.NUXT_PUBLIC_SITE_URL || 'https://www.vie-publique.sn',
    name: 'Vie Publique Sénégal',
    description: "L'information publique au Sénégal | Vie-Publique.sn",
    defaultLocale: 'fr',
    // Nuxt SEO désactive automatiquement l'indexation si env !== 'production'
    env: process.env.NUXT_SITE_ENV || 'production',
  },

  // Sitemap dynamique
  sitemap: {
    sources: ['/api/__sitemap__/urls'],
    // La recherche interne est noindex (règle SEO §10 CLAUDE.md) → hors sitemap
    // Le banc d'essai chat est interne : noindex + hors sitemap, mais PAS de
    // Disallow robots.txt (fichier public → publierait l'inventaire des POC).
    // Observatoire des migrations : référencé depuis le 16/12/2026, SAUF l'annuaire des
    // portraits et les fiches nominatives (noms et photos de personnes privées), en
    // `noindex` et hors sitemap. Les pages référencées et leurs dates réelles sont
    // poussées par la source dynamique (`shared/migrations-seo.ts`).
    exclude: ['/recherche', '/chat', '/chat/**', '/migrations/visages', '/migrations/visages/**'],
  },

  // Robots.txt
  robots: {
    groups: [
      // Groupe * : reçoit aussi les allow/disallow top-level (fusion faite par le module).
      // Content-Signal (contentsignals.org) : search + ai-input autorisés, ai-train refusé.
      {
        userAgent: '*',
        contentSignal: 'search=yes,ai-input=yes,ai-train=no,use=reference',
      },
      // Crawlers explicitement bloqués (scraping massif sans opt-out exploitable)
      { userAgent: 'Bytespider', disallow: '/' },
      { userAgent: 'CCBot', disallow: '/' },
    ],
    allow: '/',
    disallow: [
      '/budget-senegal/old',
      '/financial-scandals',
      '/publications/enquetes',
      '/publications/institutions',
      '/barometre-politique',
      '/publications/recrutement',
      '/quiz',
      '/chatbot',
      '/a-propos/barometre-politique',
      '/a-propos/charte-dons',
      '/don/bictorys',
      '/don/success',
      '/dashboard/**',
      '/projets-publics-senegal',
      '/projets-publics-senegal/**',
    ],
    sitemap: '/sitemap.xml',
  },

  // Schema.org
  schemaOrg: {
    identity: {
      type: 'Organization',
      name: 'Vie Publique Sénégal',
      url: 'https://www.vie-publique.sn',
      logo: 'https://www.vie-publique.sn/social-image.png',
      // Entité Wikidata + profils officiels (voir docs/modules/a-propos/wikipedia-wikidata.md)
      sameAs: [
        'https://www.wikidata.org/wiki/Q140571616',
        'https://x.com/ViePubliqueSN',
        'https://www.facebook.com/ViePubliqueSenegal',
        'https://www.instagram.com/viepubliquesn/',
        'https://www.linkedin.com/company/vie-publique-sn/',
        'https://github.com/Code-for-Senegal/vie-publique.sn',
        'https://play.google.com/store/apps/details?id=sn.viepublique.app',
        'https://apps.apple.com/app/id6757257552',
      ],
    },
  },
  gtag: {
    enabled: !!process.env.GTAG_ID,
    id: process.env.GTAG_ID,
    // Init différée à l'idle/1ʳᵉ interaction (app/plugins/analytics-idle.client.ts) :
    // gtag.js coûtait ~330 ms de main thread mobile pendant l'hydratation (INP).
    initMode: 'manual',
  },
  image: {
    // Provider pour les images locales et du proxy
    providers: {
      cms: {
        provider: './app/providers/cms-image.ts',
        options: {
          baseURL: '/cms',
        },
      },
    },
    // Domaines autorisés pour l'optimisation
    domains: ['localhost', 'vie-publique.sn', 'www.vie-publique.sn'],
    // Alias pour simplifier l'usage
    alias: {
      cms: '/cms',
    },
  },
  /* PWA options */
  pwa: {
    strategies: 'injectManifest',
    srcDir: 'service-worker',
    filename: 'sw.ts',
    registerType: 'autoUpdate',
    injectRegister: 'auto',
    manifest: {
      name: 'Vie Publique Sénégal',
      short_name: 'Vie Publique',
      start_url: '/?utm_medium=PWA&utm_source=launcher',
      id: '/?utm_medium=PWA&utm_source=launcher',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#fff',
      theme_color: '#ffffff',
      gcm_sender_id: '103953800507',
      icons: [
        {
          src: 'pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'pwa-256x256.png',
          sizes: '256x256',
          type: 'image/png',
        },
        {
          src: 'pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: 'pwa-1024x1024.png',
          sizes: '1024x1024',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: 'pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
        {
          src: 'pwa-1024x1024.png',
          sizes: '1024x1024',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
      description: "L'information publique au Sénégal",
      lang: 'fr',
      categories: [
        'informations',
        'politiques',
        'gouvernement du sénégal',
        'bonne gouvernance',
        'Etat',
      ],
      screenshots: [
        {
          src: 'pwa-screenshot1-vpsn.png',
          type: 'image/png',
          sizes: '321x321',
          form_factor: 'narrow',
        },
        {
          src: 'pwa-screenshot2-vpsn.png',
          type: 'image/png',
          sizes: '540x332',
          form_factor: 'narrow',
        },
        {
          src: 'pwa-screenshot5-vpsn.png',
          type: 'image/png',
          sizes: '1024x630',
          form_factor: 'wide',
        },
        {
          src: 'pwa-screenshot3-vpsn.png',
          type: 'image/png',
          sizes: '1024x714',
          form_factor: 'wide',
        },
        {
          src: 'pwa-screenshot4-vpsn.png',
          type: 'image/png',
          sizes: '640x480',
          form_factor: 'wide',
        },
      ],
      share_target: {
        action: '/?utm_medium=PWA&utm_source=share-target&share-target',
        method: 'POST',
        enctype: 'multipart/form-data',
        params: {
          files: [
            {
              name: 'file',
              accept: ['image/*'],
            },
          ],
        },
      },
      // Raccourcis d'écran d'accueil pour accès rapide
      shortcuts: [
        {
          name: 'Actualités',
          short_name: 'Actus',
          description: 'Dernières actualités du Sénégal',
          url: '/actualites?utm_source=pwa_shortcut',
          icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
        },
        {
          name: 'Budget Sénégal',
          short_name: 'Budget',
          description: 'Budget et finances publiques',
          url: '/budget-senegal?utm_source=pwa_shortcut',
          icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
        },
        {
          name: 'Assemblée Nationale',
          short_name: 'Assemblée',
          description: 'Députés et travaux parlementaires',
          url: '/assemblee-nationale?utm_source=pwa_shortcut',
          icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
        },
        {
          name: 'Documents',
          short_name: 'Docs',
          description: 'Documents officiels du gouvernement',
          url: '/documents?utm_source=pwa_shortcut',
          icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
        },
      ],
      // Fonctionnalités avancées PWA
      display_override: ['standalone', 'minimal-ui'],
      handle_links: 'preferred',
      launch_handler: {
        client_mode: ['navigate-existing', 'auto'],
      },
    },
    injectManifest: {
      // Precache UNIQUEMENT les assets essentiels du shell PWA (~0,5 MB) :
      // icônes du manifest, favicon, badge de notification. PAS de glob large :
      // '**/*.{png,svg,ico,webp}' précachait 123 images = 43 MB re-téléchargés
      // à chaque mise à jour du SW (PERF-1). Les autres images ET les JS/CSS
      // hashés (/_nuxt/*) sont couverts en runtime par les routes CacheFirst
      // de app/service-worker/sw.ts. Precacher trop ralentit l'installation du
      // SW et un seul fichier en échec bloque son installation.
      globPatterns: [
        'pwa-192x192.png',
        'pwa-256x256.png',
        'pwa-512x512.png',
        'pwa-1024x1024.png',
        'favicon.ico',
        'badge-72x72.png',
      ],
      maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
    },
    client: {
      installPrompt: true,
      periodicSyncForUpdates: 3600,
    },
    devOptions: {
      // Désactiver la PWA UNIQUEMENT en local développeur
      enabled: process.env.PWA_ENABLED === 'true',
      suppressWarnings: true,
      navigateFallback: null, // Fix dev-sw.js error (null au lieu de undefined)
      navigateFallbackAllowlist: [],
      type: 'module',
    },
  },
  compatibilityDate: '2025-07-15',
});
