import { describe, expect, it } from 'vitest';
import { MAIN_FOOTER_SOCIAL_LINKS, SOCIAL_LINKS } from '../../../app/config/social-links';
import liens from '../../../server/data/liens.json';

/** Comptes officiels publiés sur la page `/liens` : la référence des adresses. */
const official = (liens as { section: string; status: string; url: string }[])
  .filter((l) => l.section === 'social' && l.status === 'published')
  .map((l) => l.url);

describe('réseaux sociaux des pieds de page', () => {
  it('ne contient que des adresses déjà publiées sur la page des liens officiels', () => {
    for (const link of SOCIAL_LINKS) expect(official).toContain(link.to);
  });

  it('couvre les six réseaux, sans doublon', () => {
    expect(SOCIAL_LINKS.map((l) => l.id)).toEqual([
      'facebook',
      'x',
      'instagram',
      'youtube',
      'tiktok',
      'linkedin',
    ]);
    expect(new Set(SOCIAL_LINKS.map((l) => l.to)).size).toBe(SOCIAL_LINKS.length);
  });

  it('garde la sélection du pied de page principal', () => {
    expect(MAIN_FOOTER_SOCIAL_LINKS.map((l) => l.id)).toEqual(['linkedin', 'x', 'facebook']);
  });
});
