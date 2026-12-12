import { describe, expect, it } from 'vitest';
import snapshotJson from '../../../app/assets/data/migrations/snapshot.json';
import {
  buildMigrationsModel,
  expandMonths,
  frontexRows,
  isPartialYear,
  observationToRow,
  periodKey,
  periodToSentence,
  toCsv,
  validateMigrationsSnapshot,
} from '../../../shared/migrations';
import type { MigrationsSnapshot } from '../../../types/migrations';

const snapshot = snapshotJson as MigrationsSnapshot;
const model = buildMigrationsModel(snapshot);
const clone = (): MigrationsSnapshot => JSON.parse(JSON.stringify(snapshot));

describe('instantané publié', () => {
  it('passe la validation', () => {
    expect(validateMigrationsSnapshot(snapshot)).toEqual([]);
  });

  it('ne contient ni lien de travail ni adresse e-mail', () => {
    const text = JSON.stringify(snapshot);
    expect(text).not.toMatch(/drive\.google|docs\.google/);
    expect(text).not.toMatch(/@[\w-]+\.\w+/);
  });
});

describe('validation', () => {
  it('refuse une répartition qui ne totalise pas 100 %', () => {
    const bad = clone();
    bad.observations.find((o) => o.segment === 'Gambienne')!.valeur = 20;
    expect(validateMigrationsSnapshot(bad).join(' ')).toMatch(/au lieu de 100 %/);
  });

  it('refuse une source inconnue, un lien Drive et une route atlantique supérieure au total', () => {
    const bad = clone();
    bad.observations[0]!.idSource = 'INCONNUE';
    bad.sources[0]!.url = 'https://drive.google.com/file/d/x/view';
    bad.observations.find((o) => o.segment === 'Route atlantique' && o.periode === '2023')!.valeur =
      99999;
    const errors = validateMigrationsSnapshot(bad).join(' ');
    expect(errors).toMatch(/source inconnue/);
    expect(errors).toMatch(/lien de travail interne/);
    expect(errors).toMatch(/route atlantique supérieure au total/);
  });

  it('distingue donnée absente et zéro', () => {
    const bad = clone();
    bad.observations.find((o) => o.valeur === null)!.unite = 'personnes';
    expect(validateMigrationsSnapshot(bad).join(' ')).toMatch(/unité sans valeur/);
  });
});

describe('arrivées', () => {
  it('ne retient que les années complètes, dans l’ordre', () => {
    expect(model.arrivals.years.map((y) => [y.year, y.value])).toEqual([
      [2023, 39910],
      [2024, 46843],
      [2025, 17788],
    ]);
  });

  it('calcule −62 % entre 2024 et 2025', () => {
    expect(Math.round(model.arrivals.changePct!)).toBe(-62);
  });

  it('compare 2026 à la même période de 2025, personnes et embarcations séparées', () => {
    const partial = model.arrivals.partial!;
    expect(partial.rangeLabel).toBe('du 1er janvier au 30 novembre');
    expect(partial.persons.map((p) => [p.year, p.value])).toEqual([
      [2025, 16807],
      [2026, 29081],
    ]);
    expect(partial.boats.map((p) => [p.year, p.value])).toEqual([
      [2025, 255],
      [2026, 315],
    ]);
    expect(Math.round(partial.changePct!)).toBe(73);
  });
});

describe('ressortissants sénégalais : deux mesures, jamais additionnées', () => {
  it('rapproche CILMI et Frontex pour 2025', () => {
    const y = model.senegalese.find((s) => s.year === 2025)!;
    expect(y.cilmi!.value).toBe(4918);
    expect(y.frontexTotal).toBe(5346);
    expect(y.frontexJanNov).toBe(4918);
    expect(y.frontexDec).toBe(428);
  });

  it('rapproche CILMI et Frontex pour 2024', () => {
    const y = model.senegalese.find((s) => s.year === 2024)!;
    expect(y.cilmi!.value).toBe(9554);
    expect(y.frontexTotal).toBe(12877);
  });
});

describe('bilan humain', () => {
  it('associe total et route atlantique par période, et isole la période partielle', () => {
    expect(
      model.toll.map((t) => [t.periode, t.total?.value, t.atlantic?.value, t.partial]),
    ).toEqual([
      ['2023', 6618, 6007, false],
      ['1er janv.–15 déc. 2024', 10457, 9757, false],
      ['1er janv.–15 déc. 2025', 3090, 1906, false],
      ['1er janv.–31 mai 2026', 1317, 635, true],
    ]);
  });
});

describe('départs et profils', () => {
  it('classe les nationalités, « non renseignée » en dernier, sans inventer de zéro', () => {
    const [fm, am] = model.departures;
    expect(fm!.nationalities.map((n) => [n.label, n.value])).toEqual([
      ['Sénégalaise', 60],
      ['Gambienne', 9],
      ['Non renseignée', 31],
    ]);
    expect(am!.nationalities.map((n) => n.label)).toEqual([
      'Sénégalaise',
      'Gambienne',
      'Guinéenne',
      'Non renseignée',
    ]);
    expect(am!.nationalities.at(-1)!.unknown).toBe(true);
  });

  it('lit les départs signalés des deux périodes', () => {
    expect(model.departures.map((d) => [d.key, d.persons?.value, d.boats?.value])).toEqual([
      ['fevr-mars-2026', 336, 2],
      ['avril-mai-2026', 1295, 8],
    ]);
  });

  it('garde trois périodes pour hommes, femmes et enfants, chacune à 100 %', () => {
    expect(model.sexAge).toHaveLength(3);
    for (const period of model.sexAge) {
      expect(period.segments.reduce((a, s) => a + s.value, 0)).toBe(100);
    }
  });

  it('lit la liste des pays d’embarquement et les opérations recensées', () => {
    expect(model.embarkation!.countries).toEqual(['Maroc', 'Mauritanie', 'Sénégal', 'Gambie']);
    expect(model.operations.arrested!.value).toBe(6662);
    expect(model.operations.boats!.value).toBe(63);
  });
});

describe('sources', () => {
  it('ne liste que les sources effectivement utilisées', () => {
    const ids = model.sources.map((s) => s.id);
    expect(ids).toContain('FRONTEX');
    expect(ids).not.toContain('HCR25');
  });
});

describe('périodes', () => {
  it('développe les abréviations', () => {
    expect(expandMonths('Févr.–mars 2026')).toBe('Février–mars 2026');
    expect(periodToSentence('1er janv.–15 déc. 2024')).toBe('du 1er janvier au 15 décembre 2024');
    expect(periodToSentence('2023')).toBe('2023');
  });

  it('repère les périodes infra-annuelles', () => {
    expect(isPartialYear('1er janv.–31 mai 2026')).toBe(true);
    expect(isPartialYear('1er janv.–15 déc. 2025')).toBe(false);
    expect(isPartialYear('2023')).toBe(false);
  });

  it('produit des clés d’URL stables', () => {
    expect(periodKey('Avril–mai 2026')).toBe('avril-mai-2026');
  });
});

describe('export CSV', () => {
  it('exporte les lignes avec leurs métadonnées publiques', () => {
    const rows = model.arrivals.years.map((y) => observationToRow(y.obs));
    const csv = toCsv(rows, snapshot.sources, snapshot.dateConsolidation);
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatch(/^indicateur;segment;periode;valeur;unite/);
    expect(lines[1]).toContain(';39910;personnes;');
    expect(lines[1]).toContain('2026-12-12');
    expect(csv).not.toMatch(/drive\.google/);
  });

  it('laisse vide une donnée absente', () => {
    const csv = toCsv([observationToRow(model.embarkation!.obs)], snapshot.sources, '2026-12-12');
    expect(csv.split('\r\n')[1]).toMatch(/Avril–mai 2026;;;Route atlantique/);
  });

  it('fournit les douze mois Frontex', () => {
    const rows = frontexRows(snapshot, 2025);
    expect(rows).toHaveLength(12);
    expect(rows[11]!.valeur).toBe(428);
  });
});
