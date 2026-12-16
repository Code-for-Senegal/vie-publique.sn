import { describe, expect, it } from 'vitest';
import {
  MIGRATIONS_MAP_DEFAULT_VIEW,
  MIGRATIONS_MAP_VIEWS,
  MIGRATIONS_SECTIONS,
} from '../../../app/config/migrations';

describe('vues de la carte', () => {
  it('ouvre sur les départs au Sénégal, puis les événements, puis la route', () => {
    expect(MIGRATIONS_MAP_VIEWS.map((v) => v.id)).toEqual(['departs', 'evenements', 'route']);
    expect(MIGRATIONS_MAP_DEFAULT_VIEW).toBe('departs');
  });

  it('garde les identifiants publics des vues (paramètre d’URL `vue`)', () => {
    expect(new Set(MIGRATIONS_MAP_VIEWS.map((v) => v.id))).toEqual(
      new Set(['route', 'departs', 'evenements']),
    );
  });

  it('donne à chaque vue un libellé court pour le téléphone', () => {
    for (const view of MIGRATIONS_MAP_VIEWS) expect(view.short.length).toBeLessThanOrEqual(10);
  });

  it('garde l’ancre publique de la section', () => {
    expect(MIGRATIONS_SECTIONS.find((s) => s.numero === '05')?.id).toBe('carte');
  });
});
