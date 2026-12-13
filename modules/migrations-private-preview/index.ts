import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { addDevServerHandler, defineNuxtModule } from '@nuxt/kit';
import { defineEventHandler, getRequestHeader, sendStream, setResponseHeaders } from 'h3';
import { PRIVATE_MEDIA_RE, PRIVATE_PREVIEW_BASE, toPrivatePreview } from './adapter';
import { parseCsv } from '../../shared/migrations-editorial';

/**
 * Prévisualisation PRIVÉE des portraits de l'Observatoire des migrations.
 *
 * Actif seulement si TOUT est vrai : serveur de développement (`nuxt dev`),
 * `MIGRATIONS_PRIVATE_PREVIEW=1` (posé par `npm run migrations:preview-private`)
 * et dossier privé présent. Dans tout autre cas — `nuxt build` compris — le
 * module ne fait RIEN : aucune route, aucune clé de configuration, aucune donnée.
 *
 * Les gestionnaires sont des gestionnaires du serveur de DÉVELOPPEMENT
 * (`addDevServerHandler`) : ils n'existent pas dans `.output`. Ils ne répondent
 * qu'à une requête locale (adresse de bouclage + hôte `localhost`), lisent le
 * dossier hors dépôt à chaque requête, et interdisent tout cache.
 */
export default defineNuxtModule({
  meta: { name: 'migrations-private-preview' },
  setup(_options, nuxt) {
    if (!nuxt.options.dev || process.env.MIGRATIONS_PRIVATE_PREVIEW !== '1') return;

    const root = resolve(
      nuxt.options.rootDir,
      process.env.MIGRATIONS_PRIVATE_DIR || '../observatoire-migrations-prive',
    );
    // Jamais un dossier du dépôt : les données privées n'y ont pas leur place.
    if (root.startsWith(resolve(nuxt.options.rootDir) + '/')) {
      throw new Error('[migrations] Le dossier privé doit être HORS du dépôt.');
    }
    const sheetFile = join(root, 'signalements-relecture-interne.csv');
    const inventoryFile = join(root, 'portraits', 'inventaire.csv');
    const mediaDir = join(root, 'portraits', 'medias');
    if (!existsSync(sheetFile) || !existsSync(inventoryFile)) {
      throw new Error(
        `[migrations] Prévisualisation privée : fichiers introuvables dans ${root} (signalements-relecture-interne.csv, portraits/inventaire.csv).`,
      );
    }

    // Lu par les composables, en développement seulement (voir useMigrationsPrivate).
    (nuxt.options.runtimeConfig.public as Record<string, unknown>).migrationsPrivatePreview = true;

    const isLocal = (event: Parameters<Parameters<typeof defineEventHandler>[0]>[0]) => {
      const address = event.node.req.socket.remoteAddress ?? '';
      const host = (getRequestHeader(event, 'host') ?? '').replace(/:\d+$/, '');
      return (
        ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address) &&
        ['localhost', '127.0.0.1', '[::1]'].includes(host)
      );
    };
    const sealed = (event: Parameters<typeof isLocal>[0]) =>
      setResponseHeaders(event, {
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'Referrer-Policy': 'no-referrer',
      });
    const refuse = (event: Parameters<typeof isLocal>[0]) => {
      event.node.res.statusCode = 404;
      return 'Not found';
    };

    addDevServerHandler({
      route: `${PRIVATE_PREVIEW_BASE}/portraits.json`,
      handler: defineEventHandler((event) => {
        if (!isLocal(event)) return refuse(event);
        sealed(event);
        return toPrivatePreview(
          parseCsv(readFileSync(sheetFile, 'utf8')),
          parseCsv(readFileSync(inventoryFile, 'utf8')),
        );
      }),
    });

    addDevServerHandler({
      route: `${PRIVATE_PREVIEW_BASE}/medias`,
      handler: defineEventHandler((event) => {
        if (!isLocal(event)) return refuse(event);
        const name = decodeURIComponent((event.path || '').split('?')[0]!.replace(/^\//, ''));
        const file = join(mediaDir, name);
        // Liste blanche stricte : `<ID interne>-<n>.jpg`, donc jamais une image non attribuée.
        if (!PRIVATE_MEDIA_RE.test(name) || !existsSync(file) || !statSync(file).isFile()) {
          return refuse(event);
        }
        sealed(event);
        setResponseHeaders(event, { 'Content-Type': 'image/jpeg' });
        return sendStream(event, createReadStream(file));
      }),
    });

    console.info(`[migrations] Prévisualisation privée active — lecture de ${root}`);
  },
});
