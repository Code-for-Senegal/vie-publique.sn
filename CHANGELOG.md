# Changelog

Grandes évolutions fonctionnelles de Vie-Publique.sn, au fil de l'eau.
Seuls les choix structurants et les nouveautés visibles sont listés — le détail est dans
l'historique git (`git log --grep="^feat"`, Conventional Commits).

## 2026

### Décembre 2026

- **Observatoire des migrations irrégulières** (`/migrations`) — un tableau de bord consacré à la migration irrégulière au Sénégal et à la route atlantique vers les îles Canaries : arrivées aux Canaries, décès et disparitions documentés, départs signalés du littoral sénégalais, carte interactive, chronologie des naufrages et des secours en mer, portraits de personnes signalées sans nouvelles, publiés avec l’accord des familles. Chaque chiffre est donné avec sa période et sa source (ministère espagnol de l'Intérieur, CILMI, OIM, Caminando Fronteras, Frontex), sans jamais additionner des sources entre elles ; une page « Sources et méthodologie » réunit les rapports, la méthode de lecture et un glossaire. Les pages de données sont référencées par les moteurs de recherche ; les fiches nominatives ne le sont pas.

### Novembre 2026

- **Budget : le site suit désormais le dernier exercice publié** — l'accueil du budget, le tableau de bord et les listes ministères/institutions affichent automatiquement l'exercice le plus récent mis en ligne (aujourd'hui le **projet de loi de finances 2027**), chiffres et variations compris, sans intervention technique à chaque loi de finances. Le **statut du texte est affiché partout** (« Projet de loi de finances · en examen au Parlement » plutôt que le sigle « PLF ») : un projet en cours d'examen n'est pas présenté comme une loi adoptée. Le budget est par ailleurs **remonté en haut de la page d'accueil**.

### Octobre 2026

- **Élections locales : une page par liste communale** — chaque liste des locales a son adresse propre (`/elections-senegal/<élection>/candidats/circonscription/<département>/<commune>/coalition/<coalition>`), indexable par les moteurs de recherche, avec ses candidats et un lien vers le profil de chacun. Les villes (Dakar, Pikine, Guédiawaye, Rufisque, Thiès) sont traitées comme des communes dans les listes, les résultats et la carte.

### Septembre 2026

- **Page « Tous nos liens »** (`/liens`) : les produits de Vie Publique (site, application mobile Android et iPhone, chaîne YouTube, newsletter, réseaux sociaux) réunis sur notre propre site, à la place de Linktree. C'est la nouvelle cible du QR code (t-shirts, supports de com) et des liens en bio.

### Août 2026

- **Collectivités territoriales : navigation par région et par département** — une page par région (`/collectivites-territoriales/regions`) et par département (`/collectivites-territoriales/departements`), listant leurs communes, atteignables depuis l'annuaire, le fil d'ariane et les repères de chaque fiche : 62 pages de plus, stables et partageables, là où ces filtres n'existaient qu'en paramètre d'URL.
- **Collectivités territoriales : données officielles** — le module passe des données de démonstration au référentiel administratif réel : 558 collectivités (553 communes et 5 villes), rattachement région/département/arrondissement, population du recensement 2023, maires et secrétaires municipaux en fonction. Chaque fiche n'affiche que les sections réellement renseignées.
- **Notifications sur l'app iOS** : l'application App Store reçoit désormais les notifications
  (canal natif), ce qu'une app web embarquée ne permettait pas. Un appui sur la notification ouvre
  directement l'article concerné. La demande d'autorisation n'intervient plus au tout premier
  lancement, et l'app ne propose plus qu'une seule fois d'activer les notifications.

### Juillet 2026

- **Collectivités territoriales** (`/collectivites-territoriales`) : annuaire des communes du Sénégal — fiches maires, conseils municipaux, budgets locaux, projets et carte interactive (données de démonstration en attendant les données officielles)
- **Documents similaires** : suggestions de documents pertinents à consulter sur chaque fiche document
- **Flux RSS** : 5 flux RSS 2.0 (global, actualités, conseil des ministres, documents, Journal officiel)
- **Refonte de la recherche** (Typesense v2) : index multi-types, synonymes, facettes documents, meilleure pertinence
- **llms.txt / llms-full.txt** : exposition du site aux crawlers IA (GEO), génération dynamique depuis le CMS
- **Coulisses techniques** : pages webinaires récurrents + genèse du projet, stack, audience
- Analytics comportemental (Microsoft Clarity)
- SEO : URLs descriptives (`/id/slug`) et données structurées sur les votes et questions écrites de l'Assemblée

### Juin 2026

- **Dossiers thématiques** (`/dossiers`) : pages de référence rassemblant documents, actualités et podcasts sur un sujet
- **Institutions constitutionnelles** : module dédié, lié aux votes de loi (création/abrogation)
- **Archives et comparaison de décrets** de répartition des services de l'État
- Chantier SEO : NewsArticle, sitemap News, pages organismes de contrôle, maillage personnalités ↔ décrets/JO

### Mai 2026

- **Organisation de l'État** : répartition des services (organigramme), suivi des changements organisationnels, pages ministères et entités parapubliques
- Landing page de l'application mobile (`/app`)

### Avril 2026

- Nouvelles catégories de documents (dont documents budgétaires)
- Sitemap par année

### Mars 2026

- **Dashboards projets publics** : PRES, PIP, carte interactive ; dashboard RAC

### Février 2026

- **Statistiques électorales** : hémicycle, graphiques de résultats (présidentielle et législatives)
- Dashboard corruption (POC)
- Newsletter en page d'accueil ; statistiques réseaux sociaux via le CMS
- Podcasts : formulaire de demande d'invitation, refonte mobile

### Janvier 2026

- **Notifications push** (Firebase Cloud Messaging)
- Carte électorale : données par élection, résultats en vue carte/tableau
- Partage de documents sur les réseaux sociaux

## 2025

- **Décembre** : dashboard électoral (locales, législatives, présidentielle) ; pages à propos, gouvernance, financement ; sitemap dynamique
- **Octobre–novembre** : dons en ligne (PayDunya) ; feature flags ; infrastructure de tests (Vitest + SonarCloud)
- **Septembre** : proxy CMS images/fichiers (URLs pérennes et SEO-friendly)
- **Été** : chantier SEO global ; page listant tous les documents
- **Avril** : chatbot
- **Début d'année** : amélioration PWA et navigation mobile

## 2024 — Lancement

- **Mai** : MVP initial
- **Été** : conseil des ministres, Journal officiel, nominations, annuaire, quiz, newsletter, baromètre
- **Automne** : module budget ; initialisation des modules élections et État
- **Décembre** : PWA installable ; dashboard Assemblée nationale (législature 2024)
