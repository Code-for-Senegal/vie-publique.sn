import { describe, expect, it } from 'vitest';
import snapshotJson from '../../../app/assets/data/migrations/snapshot.json';
import {
  annualReportLabel,
  coverageEnd,
  formatStatPeriod,
  monthIndex,
  monthRangeLabel,
  parseStatPeriod,
  reportStatusLabel,
  shortStatPeriod,
  stopsBeforeYearEnd,
  yearEndCaveat,
} from '../../../shared/migrations-periods';
import { buildMigrationsModel, latestTollPeriod } from '../../../shared/migrations';
import type { MigrationsSnapshot } from '../../../types/migrations';

const ANNUAL = { typePublication: 'annuel' as const };

describe('périodes statistiques : lecture', () => {
  it('lit une année complète déclarée par les données', () => {
    expect(parseStatPeriod('2025 · année complète')).toMatchObject({
      publication: 'annuel',
      referenceYear: 2025,
      start: '2025-01-01',
      end: '2025-12-31',
      calendarYear: true,
    });
  });

  it('n’invente pas de bornes pour une année seule', () => {
    expect(parseStatPeriod('2023')).toMatchObject({
      publication: 'annuel',
      referenceYear: 2023,
      start: null,
      end: null,
      calendarYear: false,
    });
  });

  it('garde l’année de référence d’un rapport annuel arrêté au 15 décembre', () => {
    const period = parseStatPeriod('1er janv.–15 déc. 2025', { ...ANNUAL, anneeReference: 2025 });
    expect(period).toMatchObject({
      publication: 'annuel',
      referenceYear: 2025,
      start: '2025-01-01',
      end: '2025-12-15',
      calendarYear: false,
    });
    expect(stopsBeforeYearEnd(period)).toBe(true);
  });

  it('ne déduit jamais « annuel » d’une période qui finit en décembre', () => {
    for (const raw of ['1er janv.–15 déc. 2025', '1er janv.–31 déc. 2025']) {
      expect(parseStatPeriod(raw).publication).toBe('intermediaire');
      expect(parseStatPeriod(raw, { typePublication: 'intermediaire' }).publication).toBe(
        'intermediaire',
      );
    }
    // Rapport annuel 2024 : une période de 2025 n'en fait pas partie.
    expect(
      parseStatPeriod('1er janv.–15 déc. 2025', { ...ANNUAL, anneeReference: 2024 }).publication,
    ).toBe('intermediaire');
    // Une période à cheval sur deux années n'est pas un bilan annuel.
    expect(parseStatPeriod('Déc. 2025–janv. 2026', ANNUAL).publication).toBe('bulletin');
  });

  it('lit les bulletins en mois entiers, y compris à cheval sur deux années', () => {
    expect(parseStatPeriod('Avril–mai 2026')).toMatchObject({
      publication: 'bulletin',
      start: '2026-04-01',
      end: '2026-05-31',
    });
    expect(parseStatPeriod('Déc. 2025–janv. 2026')).toMatchObject({
      start: '2025-12-01',
      end: '2026-01-31',
      referenceYear: 2026,
    });
    expect(parseStatPeriod('Févr.–mars 2026').end).toBe('2026-03-31');
  });

  it('porte le statut provisoire déclaré par la source, sans le deviner', () => {
    expect(parseStatPeriod('1er janv.–31 mai 2026', { provisoire: true }).provisional).toBe(true);
    expect(parseStatPeriod('1er janv.–31 mai 2026').provisional).toBe(false);
  });

  it('laisse intact un libellé inconnu', () => {
    const period = parseStatPeriod('Saison 2026');
    expect(period).toMatchObject({ start: null, end: null, referenceYear: 2026 });
    expect(formatStatPeriod(period, 'court')).toBe('Saison 2026');
    expect(formatStatPeriod(period, 'detaille')).toBe('Saison 2026');
  });

  it('reconnaît les mois abrégés ou entiers', () => {
    expect(['janv.', 'Déc.', 'avril', 'Févr.', 'août'].map(monthIndex)).toEqual([0, 11, 3, 1, 7]);
    expect(monthIndex('truc')).toBe(-1);
  });
});

describe('périodes statistiques : affichage', () => {
  const cf25 = parseStatPeriod('1er janv.–15 déc. 2025', { ...ANNUAL, anneeReference: 2025 });

  it('réduit un bilan annuel à son année, garde les bornes en détaillé', () => {
    expect(formatStatPeriod(cf25, 'court')).toBe('2025');
    expect(formatStatPeriod(cf25, 'intermediaire')).toBe('2025');
    expect(formatStatPeriod(cf25, 'detaille')).toBe('Du 1er janvier au 15 décembre 2025');
    expect(annualReportLabel(cf25)).toBe('Bilan annuel 2025');
  });

  it('garde toujours les mois d’une période partielle', () => {
    const cases: [string, string, string][] = [
      ['1er janv.–31 mai 2026', 'Janv. – mai 2026', 'Du 1er janvier au 31 mai 2026'],
      ['1er janv.–30 nov. 2026', 'Janv. – nov. 2026', 'Du 1er janvier au 30 novembre 2026'],
      ['Avril–mai 2026', 'Avril – mai 2026', 'Du 1er avril au 31 mai 2026'],
      ['Févr.–mars 2026', 'Févr. – mars 2026', 'Du 1er février au 31 mars 2026'],
      ['Déc. 2025–janv. 2026', 'Déc. 2025 – janv. 2026', 'Du 1er décembre 2025 au 31 janvier 2026'],
    ];
    for (const [raw, medium, detailed] of cases) {
      const period = parseStatPeriod(raw);
      expect(formatStatPeriod(period, 'court')).toBe(medium);
      expect(formatStatPeriod(period, 'intermediaire')).toBe(medium);
      expect(shortStatPeriod(raw)).toBe(medium);
      expect(formatStatPeriod(period, 'detaille')).toBe(detailed);
      expect(annualReportLabel(period)).toBe(medium);
    }
  });

  it('garde les jours quand une période non annuelle s’arrête en cours de mois', () => {
    expect(shortStatPeriod('1er janv.–15 déc. 2025')).toBe('1er janv. – 15 déc. 2025');
  });

  it('signale les bilans annuels arrêtés avant le 31 décembre', () => {
    const cf23 = parseStatPeriod('2023', { ...ANNUAL, anneeReference: 2023 });
    const cf24 = parseStatPeriod('1er janv.–15 déc. 2024', { ...ANNUAL, anneeReference: 2024 });
    expect(yearEndCaveat([cf23, cf24, cf25])).toBe(
      'Les bilans 2024 et 2025 sont arrêtés au 15 décembre.',
    );
    expect(yearEndCaveat([cf23, cf25])).toBe('Le bilan 2025 est arrêté au 15 décembre.');
    expect(yearEndCaveat([cf23, parseStatPeriod('2025 · année complète')])).toBeNull();
    // Un bilan intermédiaire n'est pas un bilan annuel écourté.
    expect(yearEndCaveat([parseStatPeriod('1er janv.–31 mai 2026')])).toBeNull();
  });
});

describe('périodes statistiques : données de l’Observatoire', () => {
  const sources = snapshotJson.sources as {
    id: string;
    typePublication: 'annuel' | 'intermediaire' | 'bulletin' | 'mensuel' | null;
    anneeReference: number | null;
    provisoire: boolean;
  }[];

  it('déclare le type de publication de chaque source', () => {
    for (const source of sources) {
      expect(['annuel', 'intermediaire', 'bulletin', 'mensuel']).toContain(source.typePublication);
      expect(typeof source.provisoire).toBe('boolean');
    }
  });

  it('lit toutes les périodes des observations, sans en modifier le libellé', () => {
    for (const obs of snapshotJson.observations) {
      const period = parseStatPeriod(
        obs.periode,
        sources.find((s) => s.id === obs.idSource),
      );
      expect(period.raw).toBe(obs.periode);
      expect(period.referenceYear).not.toBeNull();
      // Une période affichée ne perd jamais son année.
      expect(formatStatPeriod(period, 'court')).toContain(String(period.referenceYear));
    }
  });
});

describe('bilan mis en avant (section 03)', () => {
  const annual = parseStatPeriod('1er janvier – 15 décembre 2025', {
    typePublication: 'annuel',
    anneeReference: 2025,
  });
  const partial = parseStatPeriod('Janvier – mai 2026', {
    typePublication: 'intermediaire',
    provisoire: true,
  });

  it('écrit les mois en entier pour un bilan intermédiaire', () => {
    expect(monthRangeLabel(partial)).toBe('Janvier – mai 2026');
    expect(monthRangeLabel(annual)).toBe('2025');
  });

  it('ne dit jamais « annuel » un bilan intermédiaire', () => {
    expect(reportStatusLabel(partial)).toBe('Bilan provisoire');
    expect(reportStatusLabel(annual)).toBe('Bilan annuel 2025');
    expect(reportStatusLabel({ ...partial, provisional: false })).toBe('Bilan intermédiaire');
  });

  it('classe les bilans par dernier jour couvert', () => {
    expect(coverageEnd(partial) > coverageEnd(annual)).toBe(true);
    expect(coverageEnd(annual)).toBe('2025-12-15');
  });
});

describe('choix du bilan mis en avant, sur les données publiées', () => {
  const snapshot = snapshotJson as unknown as MigrationsSnapshot;
  const { toll } = buildMigrationsModel(snapshot);

  it('retient le bilan dont la période couverte finit le plus tard', () => {
    const lead = latestTollPeriod(toll)!;
    const ends = toll.filter((t) => t.atlantic).map((t) => coverageEnd(t.period));
    expect(coverageEnd(lead.period)).toBe(ends.sort().at(-1));
  });

  it('préfère le bilan annuel à un bilan partiel arrêté le même jour', () => {
    const annual = toll.find((t) => !t.partial && t.atlantic)!;
    const twin = { ...annual, partial: true, periode: 'copie' };
    expect(latestTollPeriod([twin, annual])).toBe(annual);
  });

  it('ne rend rien sans bilan de la route atlantique', () => {
    expect(latestTollPeriod(toll.map((t) => ({ ...t, atlantic: null })))).toBeNull();
  });
});
