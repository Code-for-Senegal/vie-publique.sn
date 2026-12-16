#!/usr/bin/env node
// Search Console — partie automatisable du relevé global.
// Appelé par scripts/releve-global.sh ; écrit du markdown sur stdout.
//
//   node scripts/gsc-report.mjs
//
// Auth : le MÊME compte de service que le MCP GA4 (`ga-mcp-readonly`), via la variable
// d'environnement GOOGLE_APPLICATION_CREDENTIALS. Portée demandée : webmasters.readonly.
// Prérequis côté Google (faits une fois) : API Search Console activée dans le projet GCP,
// et l'e-mail du compte de service ajouté en « Accès limité » sur la propriété GSC.
// Procédure : docs/guidelines/mcp-servers.md § « Étendre le compte de service GA4… ».
//
// ⚠️ Ce script ne couvre QUE ce que l'API expose : trafic de recherche, requêtes, pages,
// état des sitemaps. Les rapports « Indexation des pages » et « Liens » n'ont AUCUNE API
// et restent un relevé manuel — ne pas chercher à les automatiser ici.
//
// Ne sort jamais en erreur : en cas de problème il écrit « n/d » et la raison, pour que le
// relevé global continue (même contrat que le reste de releve-global.sh).

import fs from 'node:fs';
import crypto from 'node:crypto';

const SITE = process.env.GSC_SITE || 'sc-domain:vie-publique.sn';
const DAYS = Number(process.env.GSC_DAYS || 28);
const LAG = 3; // Search Console a ~2-3 jours de retard sur les données

const out = (s = '') => process.stdout.write(`${s}\n`);
const nd = (why) => {
  out(`n/d — ${why}`);
  out();
  out('> Le trafic de recherche est automatisable : corriger la cause ci-dessus plutôt que');
  out('> de relever à la main. Procédure : `docs/guidelines/mcp-servers.md`.');
  process.exit(0);
};

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!keyPath || !fs.existsSync(keyPath)) {
  nd('`GOOGLE_APPLICATION_CREDENTIALS` non définie ou fichier introuvable');
}

let sa;
try {
  sa = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
} catch {
  nd('la clé de compte de service n’est pas un JSON lisible');
}

// --- Jeton OAuth : JWT RS256 signé localement, sans dépendance externe.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const iat = Math.floor(Date.now() / 1000);
const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
  iss: sa.client_email,
  scope: 'https://www.googleapis.com/auth/webmasters.readonly',
  aud: 'https://oauth2.googleapis.com/token',
  iat,
  exp: iat + 3600,
})}`;
const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key).toString('base64url');

let token;
try {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  token = (await res.json()).access_token;
} catch {
  nd('échec réseau à l’obtention du jeton OAuth');
}
if (!token) nd('jeton OAuth refusé — vérifier que l’API Search Console est activée dans le projet GCP');

const api = async (path, body) => {
  const res = await fetch(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/${path}`,
    {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  return [res.status, await res.json()];
};

const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const endDate = day(LAG);
const startDate = day(LAG + DAYS);
const prevEnd = day(LAG + DAYS + 1);
const prevStart = day(LAG + 2 * DAYS + 1);

const query = (opts) => api('searchAnalytics/query', { startDate, endDate, ...opts });

// --- Totaux, avec la période précédente pour donner le delta
const [status, totals] = await query({ dimensions: [] });
if (status === 403) nd(`403 — le compte de service n’a pas accès à la propriété \`${SITE}\``);
if (status !== 200) nd(`l’API a répondu ${status}`);

const [, previous] = await api('searchAnalytics/query', {
  startDate: prevStart,
  endDate: prevEnd,
  dimensions: [],
});

const cur = totals.rows?.[0];
const old = previous.rows?.[0];
const delta = (a, b) => (b ? `${a >= b ? '+' : ''}${(((a - b) / b) * 100).toFixed(0)} %` : '—');

out(`Propriété \`${SITE}\` · fenêtre **${startDate} → ${endDate}** (${DAYS} j, données décalées de ${LAG} j).`);
out();
out('| Clics | Impressions | CTR | Position moy. | Clics vs période précédente |');
out('| --- | --- | --- | --- | --- |');
if (cur) {
  out(
    `| ${cur.clicks.toLocaleString('fr-FR')} | ${cur.impressions.toLocaleString('fr-FR')} ` +
      `| ${(cur.ctr * 100).toFixed(2)} % | ${cur.position.toFixed(1)} | ${delta(cur.clicks, old?.clicks)} |`,
  );
} else {
  out('| n/d | n/d | n/d | n/d | n/d |');
}
out();

// --- Top requêtes
const [, queries] = await query({ dimensions: ['query'], rowLimit: 10 });
out('**Top 10 des requêtes**');
out();
out('| Requête | Clics | Impressions | Position |');
out('| --- | --- | --- | --- |');
for (const r of queries.rows || []) {
  out(`| ${r.keys[0]} | ${r.clicks} | ${r.impressions} | ${r.position.toFixed(1)} |`);
}
out();

// --- Top pages : révèle quelle rubrique porte le trafic
const [, pages] = await query({ dimensions: ['page'], rowLimit: 10 });
out('**Top 10 des pages**');
out();
out('| Page | Clics | Impressions | Position |');
out('| --- | --- | --- | --- |');
for (const r of pages.rows || []) {
  const path = r.keys[0].replace(/^https?:\/\/[^/]+/, '') || '/';
  out(`| \`${path}\` | ${r.clicks} | ${r.impressions} | ${r.position.toFixed(1)} |`);
}
out();

// --- Sitemaps : un sitemap non retéléchargé depuis longtemps est un signal
const [, sitemaps] = await api('sitemaps');
out('**Sitemaps soumis**');
out();
out('| Sitemap | Dernier téléchargement | Avertissements | Erreurs |');
out('| --- | --- | --- | --- |');
for (const s of sitemaps.sitemap || []) {
  const name = s.path.replace(/^https?:\/\/[^/]+/, '');
  out(
    `| \`${name}\` | ${s.lastDownloaded?.slice(0, 10) || '**jamais**'} ` +
      `| ${s.warnings || 0} | ${s.errors || 0} |`,
  );
}
out();
out('> ⚠️ Les rapports **« Indexation des pages »** et **« Liens »** n’ont aucune API : ces');
out('> deux compteurs restent à relever à la main dans l’interface Search Console.');
