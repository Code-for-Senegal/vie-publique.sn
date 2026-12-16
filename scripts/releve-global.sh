#!/usr/bin/env bash
# Relevé global — partie automatisable (sécurité / SEO / cache / e-mail / dépendances).
# Protocole complet et journal : docs/infra/releve-global.md
#
#   bash scripts/releve-global.sh                     # tout sauf PageSpeed
#   PSI_API_KEY=<clé> bash scripts/releve-global.sh    # + Web Vitals terrain
#   bash scripts/releve-global.sh --quick             # saute SSL Labs (~2 min/hostname)
#
# Ne s'interrompt jamais sur une source indisponible : elle est notée « n/d ».
# Portable Git Bash / Linux : pas de `dig` (DNS via DNS-over-HTTPS), pas de `jq`.

set -uo pipefail

QUICK=0
[ "${1:-}" = "--quick" ] && QUICK=1

SITE="https://www.vie-publique.sn"
APEX="vie-publique.sn"
HOSTS="www.vie-publique.sn cms.vie-publique.sn search.vie-publique.sn rag.vie-publique.sn"
MAIL_DOMAIN="${MAIL_DOMAIN:-send.vie-publique.sn}"
DKIM_SELECTORS="${DKIM_SELECTORS:-resend}"
SEO_URLS="${SEO_URLS:-/ /documents/public /dossiers /assemblee-nationale/deputes}"
PUBLIC_FILES="/robots.txt /sitemap.xml /llms.txt /llms-full.txt /rss.xml /actualites/rss.xml /conseil-des-ministres/rss.xml /documents/rss.xml /documents/journal-officiel-senegal/rss.xml"

CURL="curl -sS --max-time 30"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="$ROOT/.releve"
TODAY="$(date +%Y-%m-%d)"
OUT="$OUT_DIR/releve-$TODAY.md"
mkdir -p "$OUT_DIR"

say() { printf '%s\n' "$*" >&2; }
w() { printf '%s\n' "$*" >>"$OUT"; }

# Lit une valeur scalaire dans du JSON sans jq (clé de 1er niveau).
json_get() {
  node -e '
    let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
      try{const j=JSON.parse(s);const v=process.argv[1].split(".").reduce((a,k)=>a==null?a:a[k],j);
        console.log(v===undefined||v===null?"n/d":typeof v==="object"?JSON.stringify(v):v)}
      catch(e){console.log("n/d")}})' "$1" 2>/dev/null || echo "n/d"
}

: >"$OUT"
w "# Relevé global — $(date +%d/%m/%Y)"
w ""
w "_Généré par \`scripts/releve-global.sh\`. Reporter les valeurs dans le journal de_"
w "_[\`docs/infra/releve-global.md\`](../docs/infra/releve-global.md) §6, puis compléter_"
w "_les parties navigateur (§4.2) et MCP (§4.3) — elles ne sont pas automatisables._"
w ""

# ---------------------------------------------------------------- SSL Labs (démarrage)
# Lancé en premier : un scan neuf prend 1 à 3 min, on le collecte en fin de script.
if [ "$QUICK" = "0" ]; then
  say "→ SSL Labs : démarrage des scans…"
  for h in $HOSTS; do
    $CURL "https://api.ssllabs.com/api/v3/analyze?host=$h&publish=off&startNew=on&all=done" >/dev/null 2>&1
    sleep 2
  done
fi

# ---------------------------------------------------------------- En-têtes de sécurité
say "→ En-têtes de sécurité…"
w "## 1. Sécurité — en-têtes servis (par hostname)"
w ""
w "| Hostname | HTTP | HSTS | CSP | X-Frame | nosniff | Referrer-Policy | Permissions-Policy | COOP |"
w "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"
for h in $HOSTS; do
  hdr="$($CURL -I "https://$h/" 2>/dev/null | tr -d '\r')"
  if [ -z "$hdr" ]; then
    w "| \`$h\` | **injoignable** | n/d | n/d | n/d | n/d | n/d | n/d | n/d |"
    continue
  fi
  get() { printf '%s\n' "$hdr" | grep -i "^$1:" | head -1 | cut -d' ' -f2- | cut -c1-60; }
  code="$(printf '%s\n' "$hdr" | head -1 | awk '{print $2}')"
  hsts="$(get strict-transport-security)"; [ -z "$hsts" ] && hsts="❌ absent"
  csp="$(printf '%s\n' "$hdr" | grep -ci '^content-security-policy:')"
  [ "$csp" = "0" ] && csp="❌ absente" || csp="✅ présente"
  xfo="$(get x-frame-options)"; [ -z "$xfo" ] && xfo="❌"
  nos="$(get x-content-type-options)"; [ -z "$nos" ] && nos="❌"
  ref="$(get referrer-policy)"; [ -z "$ref" ] && ref="❌"
  pp="$(printf '%s\n' "$hdr" | grep -ci '^permissions-policy:')"
  [ "$pp" = "0" ] && pp="❌" || pp="✅"
  coop="$(get cross-origin-opener-policy)"; [ -z "$coop" ] && coop="❌"
  w "| \`$h\` | $code | $hsts | $csp | $xfo | $nos | $ref | $pp | $coop |"
done
w ""

# CSP complète exportée pour CSP Evaluator (§4.2 du protocole).
$CURL -I "$SITE/" 2>/dev/null | tr -d '\r' \
  | grep -i '^content-security-policy:' | cut -d' ' -f2- >"$OUT_DIR/csp-$TODAY.txt"
w "> CSP complète de \`www\` exportée dans \`.releve/csp-$TODAY.txt\` → à coller dans"
w "> [CSP Evaluator](https://csp-evaluator.withgoogle.com/) (§4.2)."
w ""

# Redirection apex → www (BING-1 : doit rester un 301).
apex_code="$($CURL -o /dev/null -w '%{http_code}' "https://$APEX/" 2>/dev/null)"
apex_loc="$($CURL -I "https://$APEX/" 2>/dev/null | tr -d '\r' | grep -i '^location:' | cut -d' ' -f2-)"
w "**Apex → www** : \`https://$APEX/\` → **${apex_code:-n/d}** ${apex_loc:+→ \`$apex_loc\`} (attendu : 301 vers \`www\`)"
w ""

# ---------------------------------------------------------------- Observatory
say "→ Mozilla HTTP Observatory…"
w "## 2. Mozilla HTTP Observatory"
w ""
w "| Hostname | Note | Score | Tests échoués | Barème | Détail |"
w "| --- | --- | --- | --- | --- | --- |"
for h in $HOSTS; do
  r="$($CURL -X POST "https://observatory-api.mdn.mozilla.net/api/v2/scan?host=$h" 2>/dev/null)"
  if [ -z "$r" ]; then
    w "| \`$h\` | n/d | n/d | n/d | n/d | — |"
    continue
  fi
  err="$(printf '%s' "$r" | json_get message)"
  if [ "$err" != "n/d" ]; then
    w "| \`$h\` | — | — | — | — | $err |"
    continue
  fi
  g="$(printf '%s' "$r" | json_get grade)"
  sc="$(printf '%s' "$r" | json_get score)"
  tf="$(printf '%s' "$r" | json_get tests_failed)"
  tq="$(printf '%s' "$r" | json_get tests_quantity)"
  av="$(printf '%s' "$r" | json_get algorithm_version)"
  du="$(printf '%s' "$r" | json_get details_url)"
  w "| \`$h\` | **$g** | $sc | $tf / $tq | v$av | [détail]($du) |"
done
w ""
w "> ⚠️ L'API ne renvoie que la note : ouvrir le lien « détail » pour savoir **quels** tests"
w "> échouent, et le consigner dans le journal."
w ""

# ---------------------------------------------------------------- Certificate Transparency
say "→ Certificate Transparency (crt.sh)…"
w "## 3. Sous-domaines vus en Certificate Transparency"
w ""
ct="$(curl -sS --max-time 90 -A 'vpsn-releve-global' "https://crt.sh/?q=%25.$APEX&output=json" 2>/dev/null \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{
      const j=JSON.parse(s);const n=new Set();
      j.forEach(r=>String(r.name_value||"").split("\n").forEach(v=>n.add(v.trim().toLowerCase())));
      console.log([...n].filter(Boolean).sort().join("\n"))}catch(e){}})' 2>/dev/null)"
if [ -n "$ct" ]; then
  w "\`\`\`text"
  printf '%s\n' "$ct" >>"$OUT"
  w "\`\`\`"
  w ""
  w "> Revue : tout nom **inattendu** ou **oublié** est une surface d'attaque à fermer."
else
  w "n/d (crt.sh indisponible)"
fi
w ""

# ---------------------------------------------------------------- E-mail (DNS-over-HTTPS)
say "→ DNS e-mail (SPF / DKIM / DMARC)…"
w "## 4. E-mail — délivrabilité (DNS)"
w ""
dns_txt() {
  $CURL -H 'accept: application/dns-json' "https://cloudflare-dns.com/dns-query?name=$1&type=TXT" 2>/dev/null \
    | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{
        const j=JSON.parse(s);console.log((j.Answer||[]).map(a=>a.data.replace(/^"|"$/g,"")).join(" | ")||"")}catch(e){console.log("")}})' 2>/dev/null
}
w "| Enregistrement | Valeur |"
w "| --- | --- |"
for d in "$APEX" "$MAIL_DOMAIN"; do
  spf="$(dns_txt "$d" | tr '|' '\n' | grep -i 'v=spf1' | head -1)"
  w "| SPF \`$d\` | ${spf:-❌ absent} |"
done
dmarc="$(dns_txt "_dmarc.$APEX" | tr '|' '\n' | grep -i 'v=DMARC1' | head -1)"
w "| DMARC \`_dmarc.$APEX\` | ${dmarc:-❌ absent} |"
for sel in $DKIM_SELECTORS; do
  dk="$(dns_txt "$sel._domainkey.$MAIL_DOMAIN")"
  [ -n "$dk" ] && dk="✅ présent ($(printf '%s' "$dk" | cut -c1-40)…)" || dk="❌ absent"
  w "| DKIM \`$sel._domainkey.$MAIL_DOMAIN\` | $dk |"
done
w ""
w "> Complément non automatisable : un envoi réel vers [mail-tester](https://www.mail-tester.com)"
w "> (note /10) — à faire au moins une fois par semestre."
w ""

# ---------------------------------------------------------------- Fichiers publics
say "→ Fichiers publics (RSS, llms, sitemap)…"
w "## 5. Fichiers publics servis"
w ""
w "| Chemin | HTTP | Content-Type | Taille |"
w "| --- | --- | --- | --- |"
for p in $PUBLIC_FILES; do
  r="$($CURL -o /dev/null -w '%{http_code}|%{content_type}|%{size_download}' "$SITE$p" 2>/dev/null)"
  IFS='|' read -r code ctype size <<<"${r:-n/d|n/d|n/d}"
  mark=""; [ "$code" != "200" ] && mark=" ⚠️"
  w "| \`$p\` | $code$mark | $ctype | $size o |"
done
w ""

# ---------------------------------------------------------------- Contrôles SEO SSR
say "→ Contrôles SEO SSR…"
w "## 6. Contrôles SEO sur le HTML SSR"
w ""
w "| URL | h1 | canonical | robots | BreadcrumbList | JSON-LD |"
w "| --- | --- | --- | --- | --- | --- |"
for u in $SEO_URLS; do
  html="$($CURL -L "$SITE$u" 2>/dev/null)"
  if [ -z "$html" ]; then
    w "| \`$u\` | n/d | n/d | n/d | n/d | n/d |"
    continue
  fi
  h1="$(printf '%s' "$html" | grep -o '<h1' | wc -l | tr -d ' ')"
  [ "$h1" = "1" ] && h1="1 ✅" || h1="$h1 ⚠️"
  can="$(printf '%s' "$html" | grep -o 'rel="canonical"' | wc -l | tr -d ' ')"
  [ "$can" = "1" ] && can="✅" || can="$can ⚠️"
  rob="$(printf '%s' "$html" | grep -o 'name="robots" content="[^"]*"' | head -1 | sed 's/.*content="//;s/"//')"
  bc="$(printf '%s' "$html" | grep -o '"@type":"BreadcrumbList"' | wc -l | tr -d ' ')"
  [ "$bc" = "1" ] && bc="1 ✅" || bc="$bc ⚠️"
  ld="$(printf '%s' "$html" | grep -o 'application/ld+json' | wc -l | tr -d ' ')"
  w "| \`$u\` | $h1 | $can | ${rob:-(défaut)} | $bc | $ld |"
done
w ""
w "> Attendu : **1 h1**, **1 canonical**, **1 BreadcrumbList** (émis par \`AppBreadcrumb\`)."
w "> ⚠️ Un JSON-LD dupliqué à l'hydratation est **invisible ici** : il faut le Rich Results Test."
w ""

# ---------------------------------------------------------------- Search Console
say "→ Search Console…"
w "## 7. Search Console — trafic de recherche"
w ""
node "$ROOT/scripts/gsc-report.mjs" >>"$OUT" 2>/dev/null   || w "n/d (\`scripts/gsc-report.mjs\` a échoué — Node 18+ requis)"
w ""

# ---------------------------------------------------------------- Cache / edge
say "→ Cache edge…"
w "## 8. Cache / edge (Cloudflare)"
w ""
w "| URL | 1er hit | 2e hit | age | HTTP/3 |"
w "| --- | --- | --- | --- | --- |"
for u in / /documents/public; do
  c1="$($CURL -I "$SITE$u" 2>/dev/null | tr -d '\r' | grep -i '^cf-cache-status:' | cut -d' ' -f2-)"
  h2="$($CURL -I "$SITE$u" 2>/dev/null | tr -d '\r')"
  c2="$(printf '%s\n' "$h2" | grep -i '^cf-cache-status:' | cut -d' ' -f2-)"
  age="$(printf '%s\n' "$h2" | grep -i '^age:' | cut -d' ' -f2-)"
  h3="$(printf '%s\n' "$h2" | grep -ci 'alt-svc.*h3')"
  [ "$h3" = "0" ] && h3="❌" || h3="✅"
  w "| \`$u\` | ${c1:-n/d} | ${c2:-n/d} | ${age:-0} | $h3 |"
done
w ""
w "> Le **cache hit ratio global** (cible ≥ 75 %) se lit via le MCP \`cloudflare-graphql\`"
w "> (requête prête dans \`docs/infra/cloudfare.md\`), pas par sondes \`curl\`."
w ""

# ---------------------------------------------------------------- Dépendances
say "→ npm audit…"
w "## 9. Dépendances (npm audit, prod)"
w ""
audit="$(cd "$ROOT" && npm audit --omit=dev --json 2>/dev/null)"
if [ -n "$audit" ]; then
  w "| Critique | Haute | Moyenne | Basse | Total |"
  w "| --- | --- | --- | --- | --- |"
  w "| $(printf '%s' "$audit" | json_get metadata.vulnerabilities.critical) \
| $(printf '%s' "$audit" | json_get metadata.vulnerabilities.high) \
| $(printf '%s' "$audit" | json_get metadata.vulnerabilities.moderate) \
| $(printf '%s' "$audit" | json_get metadata.vulnerabilities.low) \
| $(printf '%s' "$audit" | json_get metadata.vulnerabilities.total) |"
else
  w "n/d (\`npm audit\` indisponible)"
fi
w ""

# ---------------------------------------------------------------- PageSpeed (si clé)
w "## 10. Web Vitals terrain (PageSpeed / CrUX)"
w ""
if [ -n "${PSI_API_KEY:-}" ]; then
  say "→ PageSpeed Insights…"
  w "| Stratégie | LCP | INP | CLS | FCP | TTFB |"
  w "| --- | --- | --- | --- | --- | --- |"
  for strat in mobile desktop; do
    psi="$($CURL --max-time 90 "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=$SITE&strategy=$strat&key=$PSI_API_KEY" 2>/dev/null)"
    m() { printf '%s' "$psi" | json_get "loadingExperience.metrics.$1.percentile"; }
    w "| $strat | $(m LARGEST_CONTENTFUL_PAINT_MS) ms | $(m INTERACTION_TO_NEXT_PAINT) ms \
| $(m CUMULATIVE_LAYOUT_SHIFT_SCORE) | $(m FIRST_CONTENTFUL_PAINT_MS) ms \
| $(m EXPERIMENTAL_TIME_TO_FIRST_BYTE) ms |"
  done
  w ""
  w "> CLS à diviser par 100. Fenêtre CrUX glissante de 28 j : un fix récent n'est pas encore visible."
else
  w "Non relevé — définir \`PSI_API_KEY\` (l'API anonyme est presque toujours en 429), ou"
  w "relever à la main sur <https://pagespeed.web.dev> et reporter dans"
  w "\`docs/infra/mesure-performance.md\` §4."
fi
w ""

# ---------------------------------------------------------------- SSL Labs (collecte)
w "## 11. Qualys SSL Labs"
w ""
if [ "$QUICK" = "1" ]; then
  w "Sauté (\`--quick\`)."
else
  say "→ SSL Labs : collecte (peut prendre quelques minutes)…"
  w "| Hostname | Note | Barème | Statut |"
  w "| --- | --- | --- | --- |"
  for h in $HOSTS; do
    grade="n/d"; status="n/d"; crit="n/d"
    for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
      r="$($CURL "https://api.ssllabs.com/api/v3/analyze?host=$h&publish=off&all=done" 2>/dev/null)"
      status="$(printf '%s' "$r" | json_get status)"
      if [ "$status" = "READY" ]; then
        grade="$(printf '%s' "$r" | json_get endpoints.0.grade)"
        crit="$(printf '%s' "$r" | json_get criteriaVersion)"
        break
      fi
      [ "$status" = "ERROR" ] && break
      sleep 15
    done
    w "| \`$h\` | **$grade** | $crit | $status |"
  done
  w ""
  w "> SSL Labs note l'**edge Cloudflare**, pas l'origine : une note A+ ne dit rien des"
  w "> certificats d'origine (voir \`docs/infra/cloudfare.md\`)."
fi
w ""

w "---"
w ""
w "## À compléter à la main (§4.2 / §4.3 du protocole)"
w ""
w "- [ ] securityheaders.com (note \`www\`)"
w "- [ ] CSP Evaluator (findings \`high\`) — CSP dans \`.releve/csp-$TODAY.txt\`"
w "- [ ] Observatory : **quels** tests échouent (lien « détail » §2)"
w "- [ ] GSC : **indexation** + Signaux Web essentiels · Bing WMT : pages indexées"
w "      (le trafic de recherche est déjà relevé en §7 ; seuls ces compteurs sont manuels)"
w "- [ ] Rich Results Test sur les gabarits modifiés depuis le relevé précédent"
w "- [ ] Cloudflare Web Analytics (% bon LCP/INP/CLS) + GraphQL (cache hit ratio, WAF)"
w "- [ ] GA4 (sessions, part mobile, canal IA) · Sentry (nouvelles issues)"
w "- [ ] Reporter les notes dans \`docs/infra/releve-global.md\` §6"

say ""
say "✅ Rapport : $OUT"
