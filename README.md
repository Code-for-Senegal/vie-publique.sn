# Vie Publique Sénégal

[![CI/CD](https://github.com/vie-publique-senegal/vie-publique.sn/actions/workflows/_ci-cd.yml/badge.svg)](https://github.com/vie-publique-senegal/vie-publique.sn/actions)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=malicktech_vie-publique.sn&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=malicktech_vie-publique.sn)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)
[![Nuxt](https://img.shields.io/badge/Nuxt-4-00DC82?logo=nuxt.js&logoColor=white)](https://nuxt.com)
[![GitHub Sponsors](https://img.shields.io/github/sponsors/vie-publique-senegal?style=social)](https://github.com/sponsors/vie-publique-senegal)
[![GitHub Stars](https://img.shields.io/github/stars/vie-publique-senegal/vie-publique.sn?style=social)](https://github.com/vie-publique-senegal/vie-publique.sn/stargazers)
[![Support Vie Publique Sénégal](https://img.shields.io/badge/Sponsor-Vie%20Publique-pink?logo=github)](https://github.com/sponsors/vie-publique-senegal)

> Originally initiated within [Code for Senegal](https://github.com/Code-for-Senegal/vie-publique.sn) and now actively maintained by [Vie Publique Sénégal](https://github.com/vie-publique-senegal/vie-publique.sn).

## Overview

Vie Publique Sénégal is a platform dedicated to providing transparent access to public information in Senegal. This project aims to make government data and public information easily accessible to citizens.

## Features

- **Official Documents**: 10,000+ documents — laws, decrees, reports, Journal officiel — with full-text search
- **News & Dossiers**: latest public-affairs news and thematic reference pages gathering documents, news and podcasts on a single topic
- **National Assembly**: deputies, commissions, votes, written questions and parliamentary news
- **Council of Ministers**: communiqués, appointments and personality profiles
- **State Organization**: ministries and public entities, constitutional institutions, organizational chart with decree archives and comparison
- **Budget**: Senegal's budget explained with visualizations
- **Elections**: electoral dashboard (presidential, legislative, local) with results maps and statistics — see [Electoral platform](#electoral-platform)
- **Public Projects**: dashboards tracking public programs (PRES, PIP)
- **Podcasts**: civic podcast episodes
- **Stay Informed**: newsletter, RSS feeds, push notifications and a mobile app (Android/iOS)

> 📋 See the [CHANGELOG](CHANGELOG.md) for the main features shipped over time.

## Electoral platform

🗳️ **[www.vie-publique.sn/elections-senegal](https://www.vie-publique.sn/elections-senegal)** — the
election module of this repository, live for the **2024 presidential** and **2024 legislative**
elections.

- **What is available**: one dashboard per election (candidates or coalitions, results, documents,
  statistics), candidate / coalition / constituency pages, the electoral map of polling stations by
  revision of the voter register (national and diaspora), a voter guide (videos), electoral
  legislation. Also built and switched on per election: photo upload of tally sheets (PV) by
  authenticated observers, and one page per municipal list for local elections.
- **Not available yet**: a documented public API, downloadable open data and OCR of tally sheets —
  their actual state is described in the replication guide.
- **Origin**: started for the **November 2024 legislative elections** as an election-night
  results site, then rebuilt from December 2025 as a generic, multi-election dashboard, with
  support from AfricTivistes' [Election Civic Tech Fund](https://electioncivictechfund.africtivistes.com/fr/projects/4).
- **Reused abroad**: the same stack (Nuxt + Directus) and data model power the electoral platform
  of the Association of Bloggers of Benin — [election.blogueurs.bj](https://election.blogueurs.bj),
  code in [vie-publique-senegal/election.blogueurs.bj](https://github.com/vie-publique-senegal/election.blogueurs.bj).
- **Documentation**: start with the **[replication guide](docs/modules/elections/replication-guide.md)**
  (architecture, data model, adapting the platform to another country, limits), then the
  [module documentation](docs/modules/elections/) (data model, business rules, maps, data entry).

## Social Networks

The project has built one of the largest civic information communities in Senegal, reaching more than 250,000 followers across its social platforms.

Follow us on our social networks to stay updated:

- [LinkedIn](https://www.linkedin.com/company/vie-publique-sn) - 85K followers
- [Facebook](https://www.facebook.com/ViePubliqueSenegal) - 100K followers
- [Instagram](https://www.instagram.com/viepubliquesn) - 10k followers
- [Twitter/X](https://x.com/ViePubliqueSN) - 25K followers

## Architecture & Technical Stack

> 📖 **Want the full story?** Read [**Behind the scenes of a civic tech**](https://www.vie-publique.sn/tech/coulisses-civic-tech) — how the platform grew from a prototype shipped in **one hour** to a robust, self-hosted and sovereign architecture, our DevOps, our AI-assisted development pipeline, our data model, and even our running costs (full transparency). It also shows our traction: from **10,000 visitors** one month after launch to **~60,000 unique visitors / month** today.

![Current architecture of Vie Publique Sénégal (2026)](public/img/tech/webinaire1/vie-publique-sn-v2-actuelle.webp)

### Frontend & mobile

- [Nuxt 4](https://nuxt.com) (Vue 3, SSR & SEO) · [Nuxt UI](https://ui.nuxt.com) · [Tailwind CSS](https://tailwindcss.com) · [Pinia](https://pinia.vuejs.org)
- Progressive Web App (PWA / TWA)

#### Store apps — one codebase, three channels

The Android and iOS apps are **thin wrappers around this very site** (TWA on Android, WKWebView
on iOS, both generated with [PWABuilder](https://www.pwabuilder.com)). They load the live site,
so **content, styling and SEO changes ship without resubmitting anything to the stores**. Each
wrapper lives in its own repository:

| Repository                                                                                         | Channel                                      |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| [vie-publique-mobile-ios](https://github.com/vie-publique-senegal/vie-publique-mobile-ios)         | iOS — App Store, bundle `sn.viepublique.app` |
| [vie-publique-mobile-android](https://github.com/vie-publique-senegal/vie-publique-mobile-android) | Android — Play Store (TWA)                   |

⚠️ Because the apps consume this site live, a few things here are **load-bearing for already
installed apps** — `assetlinks.json`, the PWA icons, the manifest, the `/sw.js` route, the
domain. Breaking one breaks the shipped apps. Read
[`docs/project/pwa-mobile.md`](docs/project/pwa-mobile.md) (§3 invariants, §4 when a rebuild is
actually required) **before touching any of them**. Push notifications span both channels and
share a single message format:
[`docs/modules/notifications/push-notifications.md`](docs/modules/notifications/push-notifications.md).

### Backend & data

- [Directus](https://directus.io) (headless CMS) · [PostgreSQL](https://www.postgresql.org) · [Redis](https://redis.io) (cache)
- [MinIO](https://min.io) (self-hosted object storage)
- [Typesense](https://typesense.org) (search engine)

### Infrastructure & DevOps

- [Hostinger](https://www.hostinger.fr/vps-hebergement) VPS
- [Coolify](https://coolify.io) (self-hosted PaaS) · [Docker](https://www.docker.com)
- [GitHub Actions](https://github.com/features/actions) (CI/CD)
- [SonarQube](https://www.sonarsource.com/products/sonarqube/) (code quality)
- [Cloudflare](https://www.cloudflare.com)

### AI & automation

- [Claude Code](https://www.anthropic.com/claude-code) & [GitHub Copilot](https://github.com/features/copilot) — AI-assisted development
- [n8n](https://n8n.io) workflows
- [Mistral AI](https://mistral.ai) / [OpenAI](https://openai.com) for document OCR & summarization

## Getting Started

### Prerequisites

- Node.js **22 or higher** (`engines` in `package.json`; CI and the Docker image use Node 24)
- npm
- A [Directus](https://directus.io) instance with the expected collections: the site reads all
  its content from the CMS (see `CMS_API_URL` and `NUXT_CMS_API_KEY` in `.env.example`)
- Docker (optional)

### Installation

1. Clone the repository:

```bash
git clone https://github.com/vie-publique-senegal/vie-publique.sn.git
cd vie-publique.sn
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file based on `.env.example` and fill in the required environment variables.

4. Start the development server (http://localhost:3000):

```bash
npm run dev
```

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run generate` - Generate static project
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint issues
- `npm run format` - Format the whole repository with Prettier (⚠️ not for routine use, see [Before Committing](#before-committing))
- `npm run test` - Run tests with Vitest
- `npm run test:ui` - Run tests with UI
- `npm run test:coverage` - Generate test coverage report

## Code Style & Formatting

This project uses a strict code style to ensure consistency across the team.

### Editor Setup (Recommended)

Recommended VSCode extensions:

- **ESLint** - JavaScript/TypeScript linting
- **Prettier** - Code formatting
- **Volar** - Vue 3 support
- **Tailwind CSS IntelliSense** - Tailwind autocompletion
- **EditorConfig** - Universal editor configuration

### Auto-formatting

Enable **format on save** in your editor so Prettier applies `.prettierrc` automatically (the `.vscode/` folder is not versioned).

### Code Conventions

- **Quotes**: Single quotes `'` (not double quotes `"`)
- **Semicolons**: Always
- **Indentation**: 2 spaces
- **Trailing commas**: Always
- **Line width**: 100
- **Line endings**: LF

### Before Committing

Always run before creating a commit to ensure code quality:

```bash
npm run lint:fix
npx prettier --write <changed files>
```

Format **only the files you changed**: many historical files are not yet Prettier-compliant, and a
repository-wide `npm run format` would bury your change in an unreadable diff (see
[`docs/guidelines/formatage-prettier.md`](docs/guidelines/formatage-prettier.md)).

### Configuration Files

- `.prettierrc` - Prettier formatting rules
- `.editorconfig` - Universal editor settings
- `eslint.config.mjs` - ESLint rules

## Testing

This project uses [Vitest](https://vitest.dev/) for unit testing with Vue Test Utils.

### Running Tests

```bash
# Run tests in watch mode
npm run test

# Run tests with UI
npm run test:ui

# Run tests with coverage
npm run test:coverage
```

### Writing Tests

Tests are organized following [Nuxt.js testing best practices](https://nuxt.com/docs/getting-started/testing) in a centralized `test/` directory:

```plaintext
test/
├── unit/              # Unit tests for composables, utils, stores
│   └── composables/
│       └── usePromesseStatus.test.ts
├── e2e/               # End-to-end tests (future)
└── nuxt/              # Nuxt runtime tests (future)
```

**Example test:**

```typescript
// test/unit/composables/usePromesseStatus.test.ts
import { describe, it, expect } from 'vitest';
import { getStatusIcon } from '~/composables/usePromesseStatus';

describe('usePromesseStatus', () => {
  it('should return correct icon', () => {
    expect(getStatusIcon('tenue')).toBe('i-heroicons-check-circle');
  });
});
```

### Coverage Reports

Coverage reports are generated in the `coverage/` directory and are excluded from version control. The project is configured to send coverage data to [SonarCloud](https://sonarcloud.io/) for continuous code quality analysis.

## Code Quality

[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=malicktech_vie-publique.sn&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=malicktech_vie-publique.sn)

This project uses [SonarCloud](https://sonarcloud.io/) for continuous code quality and security analysis. Code quality metrics are automatically analyzed on every push and pull request.

## 💝 Support the project

Vie Publique Sénégal is an open-source civic technology initiative that provides free access to public information in Senegal.

The platform currently serves more than **59,000 monthly active users** and provides access to **10,000+ public documents**, including laws, official journals, reports and parliamentary documents.

If you find this project useful:

- ⭐ **Star the repository** — it helps increase visibility
- 💝 **[Become a sponsor](https://github.com/sponsors/vie-publique-senegal)**
- 🤝 **Contribute code** — pull requests are welcome
- 📣 **Share the project** with others

Financial contributions help us fund:

- infrastructure, hosting and security costs;
- digitization and processing of public documents;
- maintenance of web and mobile applications;
- search, open data and multilingual AI initiatives.

> All sponsored improvements directly benefit the open-source project and remain publicly accessible.

## Documentation

Technical documentation lives in [`docs/`](docs/README.md) — the master index maps every domain
(architecture, SEO, infra, feature modules…) to its canonical doc. To reuse the electoral
platform elsewhere, start with the [replication guide](docs/modules/elections/replication-guide.md).

## Contributing

We welcome contributions! Read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md), then feel free to submit a Pull Request. Security issues:
see [SECURITY.md](SECURITY.md).

## License

This project is licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0) - see the
[LICENSE](LICENSE) file for details. It is the license chosen jointly by Vie Publique Sénégal and the
Association of Bloggers of Benin for both electoral platforms (this repository and
[election.blogueurs.bj](https://github.com/vie-publique-senegal/election.blogueurs.bj)).

- **Modified versions put online must share their code**: any modified version must stay under
  AGPL-3.0 and publish its source code, whether it is distributed or only **run as a website** —
  a modified version hosted online must offer its users access to its source code.
- **Earlier releases**: versions published before the switch to AGPL-3.0 (December 2026) remain
  available under the GNU General Public License v3.0 (GPL-3.0).
- **Not covered by this license**: the map boundaries in `public/geo/`, which keep the terms of
  their original sources (OpenStreetMap / ODbL, GADM, OCHA COD-AB), and the CMS content
  (articles, documents, photos), which is not part of this repository.
