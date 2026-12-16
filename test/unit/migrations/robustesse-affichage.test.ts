import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Garde-fous de l'affichage (incident du 15/12/2026 : carte de l'ouverture presque invisible
 * en direct). Ces contrôles lisent les sources ; le rendu réellement visible est vérifié par
 * `npm run migrations:carte-verifier`.
 */
const root = process.cwd();
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const sources = [
  join(root, 'app/layouts/migrations.vue'),
  ...walk(join(root, 'app/pages/migrations')),
  ...walk(join(root, 'app/components/Migrations')),
].filter((file) => file.endsWith('.vue'));
/** Feuilles de style seulement, commentaires retirés. */
const styles = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map((m) => m[1]!.replace(/\/\*[\s\S]*?\*\//g, ''))
    .join('\n');

describe('robustesse de l’affichage : styles de la section', () => {
  it('lit bien les fichiers de la section', () => {
    expect(sources.length).toBeGreaterThan(20);
  });

  it('n’utilise jamais mask-composite (mal traduit pour les anciens navigateurs)', () => {
    const found = sources.filter((file) => /mask-composite/.test(styles(file)));
    expect(found).toEqual([]);
  });

  it('ne pose jamais plusieurs calques de masque sur un même élément', () => {
    const found = sources.filter((file) =>
      /mask(-image)?\s*:[^;]*gradient\([^;]*\)\s*,\s*[a-z-]*gradient\(/.test(styles(file)),
    );
    expect(found).toEqual([]);
  });

  it('ne met une unité de fenêtre récente dans une variable que sous @supports', () => {
    for (const file of sources) {
      const css = styles(file);
      for (const match of css.matchAll(/--[\w-]+\s*:[^;]*\d(?:svh|dvh|lvh)\b[^;]*;/g)) {
        const before = css.slice(0, match.index);
        const lastSupports = before.lastIndexOf('@supports (height: 100');
        expect(lastSupports, `${file} : ${match[0]}`).toBeGreaterThan(-1);
        // La déclaration est dans le bloc @supports encore ouvert.
        const between = before.slice(lastSupports);
        const depth = (between.match(/{/g) ?? []).length - (between.match(/}/g) ?? []).length;
        expect(depth, `${file} : ${match[0]}`).toBeGreaterThan(0);
      }
    }
  });

  it('double chaque hauteur en dvh d’un repli en vh', () => {
    for (const file of sources) {
      const lines = styles(file).split('\n');
      lines.forEach((line, i) => {
        if (!/^\s*(max-|min-)?height:.*\ddvh/.test(line)) return;
        const fallback = line.replace(/dvh/g, 'vh').trim();
        expect(lines[i - 1]?.trim(), `${file} : ${line.trim()}`).toBe(fallback);
      });
    }
  });
});

describe('robustesse de l’affichage : image de secours de la carte', () => {
  it('existe aux deux largeurs annoncées', () => {
    const config = readFileSync(join(root, 'app/config/migrations.ts'), 'utf8');
    const files = [...config.matchAll(/'(\/migrations-media\/carte\/[\w-]+\.webp)'/g)].map(
      (m) => m[1]!,
    );
    expect(files).toHaveLength(2);
    for (const file of files) {
      const path = join(root, 'public', file);
      expect(existsSync(path), file).toBe(true);
      expect(statSync(path).size, file).toBeGreaterThan(10_000);
    }
  });
});
