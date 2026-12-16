/**
 * npm run migrations:preview-private
 *
 * Lance le serveur de DÉVELOPPEMENT avec la prévisualisation privée des
 * portraits (voir modules/migrations-private-preview/) :
 *   - écoute sur 127.0.0.1 uniquement, port 3000 ;
 *   - service worker (PWA) désactivé ;
 *   - données lues dans le dossier privé HORS dépôt, jamais copiées.
 *
 * Dossier privé : `../observatoire-migrations-prive` par défaut, ou
 * `MIGRATIONS_PRIVATE_DIR=/chemin npm run migrations:preview-private`.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd(), process.env.MIGRATIONS_PRIVATE_DIR || '../observatoire-migrations-prive');
const needed = ['signalements-relecture-interne.csv', 'portraits/inventaire.csv', 'portraits/medias'];
const missing = needed.filter((path) => !existsSync(resolve(root, path)));
if (missing.length) {
  console.error(`✖ Dossier privé incomplet (${root}) : ${missing.join(', ')}`);
  process.exit(1);
}

console.log(`Prévisualisation privée — dossier ${root}`);
console.log('→ http://localhost:3000/migrations/visages');

const child = spawn('npx', ['nuxt', 'dev', '--port', '3000', '--host', '127.0.0.1'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    MIGRATIONS_PRIVATE_PREVIEW: '1',
    MIGRATIONS_PRIVATE_DIR: root,
    PWA_ENABLED: 'false',
  },
});
child.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => child.kill(signal));
