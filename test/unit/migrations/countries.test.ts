import { describe, expect, it } from 'vitest';
import snapshotJson from '../../../app/assets/data/migrations/snapshot.json';
import { countryCodeOf } from '../../../shared/migrations-countries';

describe('drapeaux des nationalités', () => {
  it('associe une nationalité identifiée à son code ISO', () => {
    expect(countryCodeOf('Sénégalaise')).toBe('SN');
    expect(countryCodeOf('Gambienne')).toBe('GM');
    expect(countryCodeOf('Guinéenne')).toBe('GN');
    expect(countryCodeOf('  sénégal ')).toBe('SN');
  });

  it('ne donne aucun drapeau à une donnée non renseignée ou agrégée', () => {
    for (const label of ['Non renseignée', 'Autres', 'Autres nationalités', 'Inconnue', '']) {
      expect(countryCodeOf(label)).toBeNull();
    }
  });

  it('couvre toutes les nationalités identifiées des données', () => {
    const labels = new Set(
      snapshotJson.observations
        .filter((o) => /ationalit/.test(o.indicateur) && !/non renseign/i.test(o.segment))
        .map((o) => o.segment),
    );
    expect(labels.size).toBeGreaterThan(0);
    for (const label of labels) expect(countryCodeOf(label)).toMatch(/^[A-Z]{2}$/);
  });
});
