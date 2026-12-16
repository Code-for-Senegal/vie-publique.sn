# Chantier : un seul dépôt GitHub (transfert de l'original, archivage du fork)

**Statut** : à faire, reporté (décision du 16/12/2026). **Exécutant** : un administrateur des
deux organisations GitHub (`Code-for-Senegal` et `vie-publique-senegal`).

## 1. Pourquoi

Le code vit aujourd'hui dans **deux dépôts** :

| | `Code-for-Senegal/vie-publique.sn` (l'original) | `vie-publique-senegal/vie-publique.sn` (le fork) |
| --- | --- | --- |
| Origine | dépôt historique, créé en mai 2024 | fork de l'original, créé en septembre 2025 |
| Usage | reçoit le travail du fork par PR de synchronisation (ex. #123) | dépôt de travail : branches, PR (#1 à #27), CI |
| Étoiles / forks / issues (16/12/2026) | **39** / 20 / 18 | 5 / 0 / 0 |
| Webhook | Coolify (`coolify.vpsn.cloud`) | aucun |
| Secrets Actions | aucun | `COOLIFY_TOKEN`, `COOLIFY_WEBHOOK`, `SONAR_TOKEN` |
| Licence | GPL-3.0 jusqu'à la prochaine synchronisation | AGPL-3.0 (depuis le 16/12/2026) |

Conséquences : deux adresses publiques, étoiles dispersées, synchronisation manuelle, licence en
décalage entre deux synchronisations.

**Contrainte** : sur GitHub, les étoiles appartiennent au dépôt et ne se transfèrent pas d'un
dépôt à un autre. Pour garder les 39 étoiles (et les forks, issues, observateurs), il faut
garder **le dépôt original** et le **transférer** dans l'organisation `vie-publique-senegal`.

## 2. Cible

- Un seul dépôt : `vie-publique-senegal/vie-publique.sn` = **l'original transféré**, avec ses
  étoiles, son historique et ses issues.
- L'ancienne adresse `github.com/Code-for-Senegal/vie-publique.sn` redirige automatiquement
  (web et `git clone`).
- Le fork actuel est renommé puis **archivé** (lecture seule) : il garde l'historique des PR
  #1 à #27 et ses 5 étoiles.
- Les liens du site, du README et de `llms.txt` (`app/config/source-code.ts`) pointent déjà vers
  `vie-publique-senegal/vie-publique.sn` : ils restent valables sans modification.

## 3. Avant de commencer

- [ ] **Coolify** : identifier le dépôt et la branche que l'application de production clone
  (Nixpacks, voir [ci-cd-github.md](./ci-cd-github.md)), et la méthode d'accès (GitHub App,
  clé de déploiement ou dépôt public). Si c'est une GitHub App, vérifier qu'elle est installée
  sur l'organisation `vie-publique-senegal` avec accès au dépôt transféré.
- [ ] Fusionner ou fermer ce qui peut l'être dans le fork (PR ouvertes : #23, #25, #26).
- [ ] Lister les secrets, variables, environnements et règles de branche du fork (à recréer).
- [ ] Prévenir l'équipe : pas de push pendant l'opération.
- [ ] Choisir une heure creuse et vérifier qu'une sauvegarde locale à jour existe
  (`git clone --mirror` des deux dépôts).

## 4. Étapes

1. **Synchroniser** une dernière fois : PR du fork vers l'original, pour que l'original contienne
   tout `develop` (le fork avait 4 commits d'avance et 9 de retard le 16/12/2026, soit une
   fusion simple). Vérifier : `gh api repos/Code-for-Senegal/vie-publique.sn/compare/develop...vie-publique-senegal:vie-publique.sn:develop`
   doit annoncer `ahead_by: 0`.
2. **Renommer le fork** : Settings → Repository name → `vie-publique.sn-archive`. Le nom
   `vie-publique.sn` doit être libre dans l'organisation cible.
3. **Transférer l'original** : `Code-for-Senegal/vie-publique.sn` → Settings → Danger Zone →
   *Transfer ownership* → organisation `vie-publique-senegal`, nom `vie-publique.sn`.
4. **Recréer la configuration** sur le dépôt transféré : secrets Actions (`COOLIFY_TOKEN`,
   `COOLIFY_WEBHOOK`, `SONAR_TOKEN`), variables, environnements, règles de branche, sujets
   (topics), description, lien du site.
5. **Reprendre les PR ouvertes** du fork (une PR ne change pas de dépôt) : pousser leurs branches
   sur le dépôt transféré et rouvrir les PR, avec un lien vers l'ancienne.
6. **Mettre à jour les copies locales** : `git remote set-url origin https://github.com/vie-publique-senegal/vie-publique.sn.git`
   (même adresse qu'avant, mais c'est désormais un autre dépôt : faire `git fetch` et vérifier
   que `develop` local et distant concordent).
7. **Archiver le fork** `vie-publique.sn-archive` : Settings → Danger Zone → *Archive this
   repository*. Ajouter en tête de son README un renvoi vers le dépôt principal.

## 5. Vérifications après transfert

- [ ] `https://github.com/Code-for-Senegal/vie-publique.sn` redirige vers le dépôt transféré.
- [ ] Le dépôt transféré affiche les étoiles (≈ 39), les forks et les issues de l'original.
- [ ] Le dépôt transféré n'apparaît **plus comme un fork** (c'est la racine du réseau).
- [ ] La CI passe sur une PR de test (tests + SonarCloud).
- [ ] **Coolify** : un déploiement manuel de `develop` réussit, et le webhook du dépôt
  (Settings → Webhooks) répond sans erreur.
- [ ] Image `ghcr.io/vie-publique-senegal/vie-publique.sn` toujours publiée par la CI.
- [ ] Badges du README (CI, étoiles, SonarCloud) affichés correctement.
- [ ] Liens « Code source (AGPL v3) » du site (pied de page, `/menu`, `/a-propos/qui-sommes-nous`)
  et `/llms.txt` : ouvrent le bon dépôt.

## 6. Points d'attention

- **Ne jamais recréer un dépôt nommé `vie-publique.sn` dans `Code-for-Senegal`** : cela
  casserait la redirection de l'ancienne adresse.
- Les forks de l'original (20) restent rattachés au dépôt transféré.
- Le badge SonarCloud du README cite le projet `malicktech_vie-publique.sn`, alors que
  `sonar-project.properties` déclare `vpsn_vie-publique.sn` : à aligner au passage.
- Mettre à jour ensuite les documents qui décrivent la synchronisation fork → original, et
  cette page (statut « terminé », puis archivage dans `docs/archive/`).
