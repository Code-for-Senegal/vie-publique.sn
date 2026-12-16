import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import index from '../../../app/assets/data/migrations/portraits-index.json';
import config from '../../../app/assets/data/migrations/visages-accueil.json';
import {
  PORTRAITS_ON_DASHBOARD,
  compactAge,
  pickFeaturedPortraits,
} from '../../../shared/migrations-editorial';
import type { MigrationsPortraitCard } from '../../../types/migrations';

const card = (
  slug: string,
  over: Partial<MigrationsPortraitCard> = {},
): MigrationsPortraitCard => ({
  id: slug,
  slug,
  nomPublic: `Nom ${slug}`,
  statut: 'signale',
  age: '30 ans',
  dernieresNouvelles: '2024',
  signalement: 'octobre 2024',
  annee: 2024,
  localite: null,
  departLieu: null,
  photo: { src: `/migrations-media/portraits/${slug}.jpg`, credit: 'crédit' },
  evenementId: null,
  ...over,
});

describe('bandeau des visages : sélection éditoriale', () => {
  const cards = ['a', 'b', 'c', 'd', 'e', 'f'].map((slug) => card(slug));

  it("suit l'ordre de la sélection et s'arrête à quatre portraits", () => {
    const picked = pickFeaturedPortraits(cards, [
      { slug: 'e' },
      { slug: 'b' },
      { slug: 'a' },
      { slug: 'd' },
      { slug: 'c' },
    ]);
    expect(picked.map((p) => p.slug)).toEqual(['e', 'b', 'a', 'd']);
  });

  it('remplace un portrait qui n’est plus publié par un portrait publié restant', () => {
    const picked = pickFeaturedPortraits(cards, [
      { slug: 'e' },
      { slug: 'retire' },
      { slug: 'b' },
      { slug: 'f' },
    ]);
    expect(picked.map((p) => p.slug)).toEqual(['e', 'b', 'f', 'a']);
  });

  it('écarte les portraits sans photographie', () => {
    const picked = pickFeaturedPortraits(
      [card('a', { photo: null }), ...cards.slice(1)],
      [{ slug: 'a' }],
    );
    expect(picked.map((p) => p.slug)).not.toContain('a');
  });

  it('ne déduit jamais le prénom du nom : sans prénom saisi, le nom complet', () => {
    const [named, unnamed] = pickFeaturedPortraits(
      [card('a', { nomPublic: 'Cheikh Tidiane Faye' }), card('b', { nomPublic: 'Modou Ndiaye' })],
      [{ slug: 'a', prenom: 'Cheikh Tidiane' }, { slug: 'b' }],
    );
    expect(named!.prenom).toBe('Cheikh Tidiane');
    expect(named!.nomPublic).toBe('Cheikh Tidiane Faye');
    expect(unnamed!.prenom).toBe('Modou Ndiaye');
  });

  it("n'affiche l'âge que sous sa forme courte", () => {
    expect(compactAge('35 ans')).toBe('35 ans');
    expect(compactAge('la trentaine')).toBeNull();
    expect(compactAge(null)).toBeNull();
  });

  it('propose la vignette de 360 px et un cadrage par défaut en haut', () => {
    const [picked] = pickFeaturedPortraits(cards, [{ slug: 'a' }]);
    expect(picked!.mini).toBe('/migrations-media/portraits/a-360.jpg');
    expect(picked!.cadrage).toBe('50% 0%');
    const [other] = pickFeaturedPortraits(
      [card('x', { photo: { src: 'data:image/png;base64,AAAA', credit: 'c' } })],
      [{ slug: 'x', cadrage: '50% 30%' }],
    );
    expect(other!.mini).toBeNull();
    expect(other!.cadrage).toBe('50% 30%');
  });
});

describe('bandeau des visages : sélection publiée', () => {
  const published = index.portraits as MigrationsPortraitCard[];
  const picked = pickFeaturedPortraits(published, config.selection);

  it('désigne quatre portraits publiés, distincts, avec photographie', () => {
    expect(config.selection).toHaveLength(PORTRAITS_ON_DASHBOARD);
    expect(new Set(config.selection.map((c) => c.slug)).size).toBe(PORTRAITS_ON_DASHBOARD);
    for (const choice of config.selection) {
      const found = published.find((p) => p.slug === choice.slug);
      expect(found, `fiche publiée « ${choice.slug} »`).toBeDefined();
      expect(found!.photo, `photographie de « ${choice.slug} »`).not.toBeNull();
    }
  });

  it('le prénom affiché ouvre le nom public de la fiche', () => {
    for (const p of picked) expect(p.nomPublic.startsWith(p.prenom)).toBe(true);
  });

  it('chaque photographie publiée a sa vignette de 360 px', () => {
    for (const p of published) {
      if (!p.photo) continue;
      const mini = p.photo.src.replace(/\.jpg$/, '-360.jpg');
      // Les tests sont lancés depuis la racine du dépôt.
      const file = join(process.cwd(), 'public', mini);
      expect(existsSync(file), mini).toBe(true);
    }
  });
});
