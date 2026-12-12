import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import eventsJson from '../../../app/assets/data/migrations/evenements.json';
import mapJson from '../../../app/assets/data/migrations/map.json';
import portraitsJson from '../../../app/assets/data/migrations/portraits.json';
import snapshotJson from '../../../app/assets/data/migrations/snapshot.json';
import {
  buildMigrationsModel,
  expandMonths,
  frontexRows,
  isPartialYear,
  observationToRow,
  periodKey,
  periodToSentence,
  placeRows,
  toCsv,
  validateMigrationsSnapshot,
} from '../../../shared/migrations';
import { parseCsv, toPublicEvents, toPublicPortraits } from '../../../shared/migrations-editorial';
import type { MigrationsSnapshot } from '../../../types/migrations';
import { demoEventRows, demoPortraitRows, PRIVATE_MARKER } from '../../fixtures/migrations/demo';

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
    const [dj, fm, am] = model.departures;
    // Déc. 2025–janv. 2026 : aucune ventilation publiée → liste vide, jamais reprise d'une autre période.
    expect(dj!.nationalities).toEqual([]);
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

  it('lit les départs signalés des trois périodes, dans l’ordre chronologique', () => {
    expect(model.departures.map((d) => [d.key, d.persons, d.boats, d.totalsFromMap])).toEqual([
      ['dec-2025-janv-2026', 712, 5, true],
      ['fevr-mars-2026', 336, 2, false],
      ['avril-mai-2026', 1295, 8, false],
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

describe('cartes OIM : lieux de départ', () => {
  const sums = snapshot.cartesOIM.periodes.map((p) => ({
    periode: p.periode,
    pirogues: p.lieux.reduce((a, l) => a + l.pirogues, 0),
    personnes: p.lieux.reduce((a, l) => a + l.personnes, 0),
  }));

  it('retrouve les trois sommes géographiques', () => {
    expect(sums).toEqual([
      { periode: 'Déc. 2025–janv. 2026', pirogues: 5, personnes: 712 },
      { periode: 'Févr.–mars 2026', pirogues: 2, personnes: 336 },
      { periode: 'Avril–mai 2026', pirogues: 8, personnes: 1295 },
    ]);
  });

  it('refuse une carte dont la somme s’écarte du total publié', () => {
    const bad = clone();
    bad.cartesOIM.periodes[2]!.lieux[0]!.personnes += 1;
    expect(validateMigrationsSnapshot(bad).join(' ')).toMatch(
      /somme des lieux 1296 ≠ total publié 1295/,
    );
  });

  it('ne place que les lieux dont la position est attestée', () => {
    const places = snapshot.cartesOIM.periodes.flatMap((p) => p.lieux);
    const placed = Object.keys(mapJson.senegal.places);
    for (const place of places) {
      // Placé ⇔ présent dans le fond de carte ; suspendu ⇒ aucune coordonnée nulle part.
      expect(placed.includes(place.lieu)).toBe(place.placement === 'place');
    }
    expect(places.filter((p) => p.placement === 'suspendu').map((p) => p.lieu)).toEqual([
      'Thiallane',
      'Bakouss',
      'Niafourang',
    ]);
  });

  it('place Diamniadio dans les îles du Saloum, pas près de Dakar', () => {
    const { places } = mapJson.senegal;
    const saloum = places['Diamniadio (îles du Saloum)']!;
    // Au sud de Joal et à l'est de Dakar sur la carte (y croît vers le sud).
    expect(saloum.y).toBeGreaterThan(places['Joal Fadiouth']!.y);
    expect(saloum.x - places.Dakar!.x).toBeGreaterThan(80);
  });

  it('exporte les lieux non placés dans le tableau, avec leur statut', () => {
    const rows = placeRows(snapshot.cartesOIM.periodes[2]!, snapshot.cartesOIM.repere);
    expect(rows).toHaveLength(8);
    expect(rows.find((r) => r.segment === 'Bakouss')!.statut).toMatch(/non placé/);
  });
});

describe('Frontex : série mensuelle par nationalité', () => {
  it('garde les années complètes à 12 mois et arrête 2026 à octobre', () => {
    const y2026 = model.frontex.years.at(-1)!;
    expect(y2026.year).toBe(2026);
    expect(y2026.complete).toBe(false);
    expect(y2026.months.slice(10)).toEqual([null, null]);
    // Octobre 2026 vaut zéro : une valeur publiée, pas une donnée absente.
    expect(y2026.months[9]).toBe(0);
    expect(model.frontex.lastMonthLabel).toBe('octobre 2026');
    expect(model.frontex.years.filter((y) => !y.complete)).toHaveLength(1);
    expect(model.frontex.years[0]!.year).toBe(2009);
  });

  it('n’exporte aucune ligne au-delà du dernier mois publié', () => {
    expect(frontexRows(snapshot, 2026)).toHaveLength(10);
  });

  it('retrouve les totaux annuels de contrôle', () => {
    const total = (year: number) => model.frontex.years.find((y) => y.year === year)!.total;
    expect([total(2023), total(2024), total(2025)]).toEqual([17993, 12877, 5346]);
  });

  it('refuse une année passée incomplète ou un mois après le dernier publié', () => {
    const bad = clone();
    bad.frontex.mois['2024'] = bad.frontex.mois['2024']!.slice(0, 11);
    bad.frontex.mois['2026']!.push(12);
    const errors = validateMigrationsSnapshot(bad).join(' ');
    expect(errors).toMatch(/Frontex 2024 : 11 mois au lieu de 12/);
    expect(errors).toMatch(/Frontex 2026 : 11 mois au lieu de 10/);
  });

  it('ne rapproche CILMI et Frontex que pour les années où le CILMI publie un chiffre', () => {
    expect(model.senegalese.map((y) => y.year)).toEqual([2025, 2024]);
  });
});

describe('bilan humain : autres routes par différence', () => {
  it('calcule total − route atlantique, sans jamais dépasser le total', () => {
    expect(model.toll.map((t) => [t.year, t.partial, t.others])).toEqual([
      [2023, false, 611],
      [2024, false, 700],
      [2025, false, 1184],
      [2026, true, 682],
    ]);
  });
});

describe('sources', () => {
  it('rattache chaque donnée affichée à une source connue, avec un lien public', () => {
    const ids = new Set(snapshot.sources.map((s) => s.id));
    const used = [
      ...snapshot.observations.map((o) => o.idSource),
      ...snapshot.cartesOIM.periodes.map((p) => p.idSource),
      snapshot.frontex.idSource,
    ];
    for (const id of used) expect(ids.has(id)).toBe(true);
    for (const source of model.sources) expect(source.url).toMatch(/^https:\/\//);
  });
});

describe('portraits : seuls les champs publics validés sortent', () => {
  const portraits = toPublicPortraits(demoPortraitRows);

  it('écarte les fiches non validées, suspendues ou de mineurs', () => {
    expect(portraits.map((p) => p.id)).toEqual([
      'fiche-technique-1',
      'fiche-technique-2',
      'fiche-technique-3',
      'fiche-technique-4',
      'fiche-technique-5',
    ]);
  });

  it('ne laisse passer aucune donnée de travail', () => {
    expect(JSON.stringify(portraits)).not.toContain(PRIVATE_MARKER);
    expect(Object.keys(portraits[0]!).sort()).toEqual(
      [
        'annee',
        'dernieresNouvelles',
        'evenementId',
        'id',
        'localite',
        'miseAJour',
        'nomPublic',
        'photo',
        'recit',
        'sourcePublique',
        'statut',
      ].sort(),
    );
  });

  it('retire une fiche dès qu’elle est suspendue', () => {
    const rows = demoPortraitRows.map((r) =>
      r.id === 'fiche-technique-2' ? { ...r, suspendu: 'oui' } : r,
    );
    expect(toPublicPortraits(rows).map((p) => p.id)).not.toContain('fiche-technique-2');
  });

  it('exige accord, statut explicite et crédit photo', () => {
    const base = demoPortraitRows[0]!;
    expect(toPublicPortraits([{ ...base, accord_diffusion: 'non' }])).toEqual([]);
    expect(toPublicPortraits([{ ...base, mineur: '' }])).toEqual([]);
    expect(toPublicPortraits([{ ...base, statut: 'victime' }])).toEqual([]);
    const [withPhoto] = toPublicPortraits([{ ...base, photo: 'a.jpg', photo_credit: '' }]);
    expect(withPhoto!.photo).toBeNull();
    const [bad] = toPublicPortraits([
      { ...base, source_titre: 'x', source_url: 'https://drive.google.com/x' },
    ]);
    expect(bad!.sourcePublique).toBeNull();
  });

  it('lit le modèle CSV : vide, il ne publie rien ; rempli, il ignore les colonnes en trop', () => {
    const template = readFileSync(
      resolve(process.cwd(), 'scripts/migrations/source/modele-portraits.csv'),
      'utf8',
    );
    expect(toPublicPortraits(parseCsv(template))).toEqual([]);
    const header = template.split('\n')[0]!;
    const line =
      'p1;publie;oui;non;non;"Nom ; public";disparu;2024;;"Récit sur\ndeux lignes";;;;;2026-12-01;';
    const [row] = toPublicPortraits(parseCsv(`${header};telephone\n${line};${PRIVATE_MARKER}\n`));
    expect(row!.nomPublic).toBe('Nom ; public');
    expect(row!.recit).toBe('Récit sur\ndeux lignes');
    expect(JSON.stringify(row)).not.toContain(PRIVATE_MARKER);
  });

  it('ne publie aucune fiche réelle tant qu’aucun lot n’est importé', () => {
    expect(portraitsJson.portraits).toEqual([]);
    expect(eventsJson.evenements).toEqual([]);
  });
});

describe('événements', () => {
  const placed = Object.keys(mapJson.senegal.places);
  const events = toPublicEvents(demoEventRows, placed);

  it('ne publie que les événements validés, du plus récent au plus ancien', () => {
    expect(events.map((e) => e.id)).toEqual([
      'evenement-technique-1',
      'evenement-technique-2',
      'evenement-technique-3',
    ]);
    expect(JSON.stringify(events)).not.toContain(PRIVATE_MARKER);
  });

  it('ne place pas un événement dont le lieu n’est pas attesté', () => {
    expect(events[2]!.lieu.cle).toBeNull();
    expect(events[0]!.lieu).toEqual({
      nom: 'Joal-Fadiouth',
      nature: 'depart',
      cle: 'Joal Fadiouth',
    });
  });

  it('garde un chiffre inconnu comme inconnu, et les révisions du bilan', () => {
    expect(events[0]!.chiffres.map((c) => [c.valeur, c.statut])).toEqual([
      [100, 'provisoire'],
      [40, 'confirme'],
      [null, 'inconnu'],
    ]);
    expect(events[0]!.revisions).toHaveLength(1);
    expect(events[0]!.sources).toHaveLength(2);
  });

  it('refuse un événement sans source publique ou sans nature de lieu', () => {
    const base = demoEventRows[0]!;
    expect(toPublicEvents([{ ...base, sources: [] }], placed)).toEqual([]);
    expect(toPublicEvents([{ ...base, lieu: { nom: 'Dakar', nature: 'ville' } }], placed)).toEqual(
      [],
    );
  });
});
