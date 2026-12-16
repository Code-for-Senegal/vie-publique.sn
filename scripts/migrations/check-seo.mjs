/**
 * Contrôle du référencement de l'Observatoire sur le HTML RÉELLEMENT servi —
 * `npm run migrations:seo-verifier`.
 *
 *   BASE_URL  site à contrôler (défaut : https://www.vie-publique.sn)
 *   HOST      en-tête Host à présenter (contrôle d'un build local comme s'il était
 *             la production : BASE_URL=http://localhost:3111 HOST=www.vie-publique.sn)
 *   EXPECT    `production` (défaut) ou `ferme` : un environnement de préproduction, de
 *             démonstration ou de développement doit TOUT rendre en noindex.
 *
 * Vérifie, pour chaque adresse de la matrice : code HTTP, balise robots, en-tête
 * X-Robots-Tag (les deux doivent s'accorder), adresse canonique sans paramètre, un seul
 * <h1>, JSON-LD attendu et valide, présence ou absence dans le sitemap ; puis robots.txt,
 * les photographies de portrait (jamais proposées aux moteurs d'images) et l'accès des
 * robots de recherche (classiques et IA).
 *
 * Ce script dit qu'une page est INDEXABLE, jamais qu'elle est indexée : l'indexation se
 * constate dans Search Console et Bing Webmaster Tools.
 */
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { join } from 'node:path';

const BASE = (process.env.BASE_URL || 'https://www.vie-publique.sn').replace(/\/$/, '');
const HOST = process.env.HOST || '';
const CLOSED = process.env.EXPECT === 'ferme';
const CANONICAL = 'https://www.vie-publique.sn';
const root = join(import.meta.dirname, '../..');

const json = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const events = json('app/assets/data/migrations/evenements.json').evenements.filter(
  (event) => event.validation === 'publie',
);
const portraits = json('app/assets/data/migrations/portraits-index.json').portraits;

let failures = 0;
const ok = (pass, label, detail = '') => {
  if (!pass) failures++;
  console.log(`${pass ? '  ✓' : '  ✗'} ${label}${detail && !pass ? ` — ${detail}` : ''}`);
};

/**
 * Requête sans suivi de redirection. Passe par `node:http(s)` et non par `fetch`, qui
 * refuse de présenter un autre en-tête Host que celui de l'adresse.
 */
const get = (path, headers = {}) =>
  new Promise((resolve, reject) => {
    const url = new URL(`${BASE}${path}`);
    const request = (url.protocol === 'https:' ? https : http).request(
      url,
      { method: 'GET', headers: { 'user-agent': 'vp-seo-check/1.0', ...(HOST && { host: HOST }), ...headers } },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () =>
          resolve({
            response: {
              status: res.statusCode,
              headers: {
                get: (name) => [res.headers[name.toLowerCase()]].flat().filter(Boolean).join(', ') || null,
                has: (name) => name.toLowerCase() in res.headers,
              },
            },
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        );
      },
    );
    request.on('error', reject);
    request.end();
  });

const metaRobots = (html) =>
  [...html.matchAll(/<meta[^>]+name="robots"[^>]*content="([^"]*)"/g)].map((m) => m[1]);
const canonical = (html) => html.match(/<link[^>]+rel="canonical"[^>]*href="([^"]*)"/)?.[1] ?? '';
const jsonLd = (html) =>
  [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => JSON.parse(m[1]),
  );
const types = (nodes) => {
  const out = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    if (node['@type']) out.push(...[node['@type']].flat());
    if (node['@graph']) walk(node['@graph']);
  };
  walk(nodes);
  return out;
};
const noindex = (value) => /noindex/.test(value ?? '');

/** Matrice : `index` = doit être indexable en production. */
const PAGES = [
  { path: '/migrations', index: true, ld: ['Dataset', 'BreadcrumbList'] },
  { path: '/migrations/ressources', index: true, ld: ['CollectionPage', 'DataCatalog', 'Dataset'] },
  { path: '/migrations/evenements', index: true, ld: ['CollectionPage', 'BreadcrumbList'] },
  ...events.map((event) => ({
    path: `/migrations/evenements/${event.slug}`,
    index: true,
    ld: ['Article', 'BreadcrumbList'],
  })),
  { path: '/migrations/visages', index: false },
  ...portraits.slice(0, 3).map((portrait) => ({
    path: `/migrations/visages/${portrait.slug}`,
    index: false,
    sheet: true,
  })),
];
/** Variantes à paramètres : même page, même adresse canonique, jamais une page concurrente. */
const VARIANTS = [
  '/migrations?compat=1',
  '/migrations?compat=2',
  '/migrations?presentation=1',
  '/migrations?demo=1',
  '/migrations?vue=route&periode=2026',
  '/migrations?utm_source=test&utm_medium=social&utm_campaign=lancement',
  '/migrations/evenements?annee=2026',
];

console.log(`\nRéférencement de l'Observatoire — ${BASE}${HOST ? ` (Host: ${HOST})` : ''}`);
console.log(`Attendu : ${CLOSED ? 'environnement fermé (tout en noindex)' : 'production publique'}\n`);

const sitemap = (await get('/sitemap.xml')).body;
const inSitemap = (path) => sitemap.includes(`<loc>${CANONICAL}${path}</loc>`);

for (const page of PAGES) {
  const { response, body } = await get(page.path);
  const header = response.headers.get('x-robots-tag') ?? '';
  const meta = metaRobots(body);
  const label = page.sheet ? '/migrations/visages/<fiche>' : page.path;
  console.log(label);
  ok(response.status === 200, 'répond 200', `code ${response.status}`);
  ok(meta.length === 1, 'une seule balise robots', `${meta.length} balises`);
  ok(
    noindex(header) === noindex(meta[0]),
    'balise et en-tête X-Robots-Tag concordent',
    `en-tête « ${header} », balise « ${meta[0]} »`,
  );
  const wantIndex = page.index && !CLOSED;
  ok(
    noindex(meta[0]) === !wantIndex && noindex(header) === !wantIndex,
    wantIndex ? 'indexable' : 'en noindex',
    `en-tête « ${header} », balise « ${meta[0]} »`,
  );
  ok(canonical(body) === `${CANONICAL}${page.path}`, 'adresse canonique propre', canonical(body));
  ok((body.match(/<h1[\s>]/g) ?? []).length === 1, 'un seul <h1>');
  if (page.ld) {
    let found = [];
    let valid = true;
    try {
      found = types(jsonLd(body));
    } catch {
      valid = false;
    }
    ok(valid, 'JSON-LD lisible');
    ok(
      page.ld.every((type) => found.includes(type)),
      `JSON-LD : ${page.ld.join(', ')}`,
      `trouvé : ${[...new Set(found)].join(', ')}`,
    );
    ok(
      found.filter((type) => type === 'BreadcrumbList').length <= 1,
      'un seul fil d’Ariane',
    );
  }
  if (!CLOSED) {
    ok(
      inSitemap(page.path) === page.index,
      page.index ? 'dans le sitemap' : 'absente du sitemap',
    );
  }
}

console.log('\nVariantes à paramètres');
for (const path of VARIANTS) {
  const { response, body } = await get(path);
  const clean = `${CANONICAL}${path.split('?')[0]}`;
  ok(
    response.status === 200 && canonical(body) === clean,
    `${path} → canonique ${clean.replace(CANONICAL, '')}`,
    `code ${response.status}, canonique « ${canonical(body)} »`,
  );
}
ok(!/<loc>[^<]*migrations[^<]*[?&][^<]*<\/loc>/.test(sitemap), 'aucune adresse à paramètre dans le sitemap');
ok(!/<loc>[^<]*\/migrations\/visages/.test(sitemap), 'aucun portrait dans le sitemap');
if (!CLOSED) {
  const dated = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)]
    .map((m) => m[1])
    .filter((entry) => /\/migrations(\/|<)/.test(entry));
  ok(
    dated.length > 0 && dated.every((entry) => /<lastmod>\d{4}-\d{2}-\d{2}/.test(entry)),
    'chaque entrée de la section a sa date de modification',
  );
}

console.log('\nrobots.txt');
const robots = (await get('/robots.txt')).body;
ok(!/Disallow:\s*\/migrations/.test(robots), 'aucun Disallow sur la section');
if (!CLOSED) ok(/Sitemap:\s*https:\/\/www\.vie-publique\.sn\/sitemap\.xml/.test(robots), 'sitemap déclaré');
else ok(/Disallow:\s*\/\s*$/m.test(robots), 'environnement fermé : Disallow global');

console.log('\nPhotographies de portrait');
for (const portrait of portraits.filter((p) => p.photo?.src).slice(0, 3)) {
  const { response } = await get(portrait.photo.src);
  ok(
    response.status === 200 && noindex(response.headers.get('x-robots-tag')),
    'servie avec X-Robots-Tag: noindex',
    `code ${response.status}, en-tête « ${response.headers.get('x-robots-tag') ?? ''} »`,
  );
}

console.log('\nAccès des robots de recherche (page principale)');
const BOTS = {
  Googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  Bingbot: 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  'OAI-SearchBot':
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot',
  'ChatGPT-User':
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
  PerplexityBot: 'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  'Claude-SearchBot': 'Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)',
  facebookexternalhit: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  WhatsApp: 'WhatsApp/2.23.20.0',
  LinkedInBot: 'LinkedInBot/1.0 (compatible; Mozilla/5.0; +http://www.linkedin.com)',
  Twitterbot: 'Twitterbot/1.0',
};
for (const [name, agent] of Object.entries(BOTS)) {
  const { response, body } = await get('/migrations', { 'user-agent': agent });
  const challenged =
    response.headers.has('cf-mitigated') || /Just a moment|challenge-platform/.test(body);
  ok(
    response.status === 200 && !challenged && /<h1[\s>]/.test(body),
    `${name} : 200, contenu servi, sans défi`,
    `code ${response.status}${challenged ? ', défi Cloudflare' : ''}`,
  );
}

console.log(
  failures
    ? `\n${failures} contrôle(s) en échec.\n`
    : '\nTous les contrôles passent. Rappel : indexable ne veut pas dire indexée.\n',
);
process.exit(failures ? 1 : 0);
