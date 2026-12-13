import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import libraryJson from '../../../app/assets/data/migrations/bibliotheque.json';
import draftsJson from '../../../app/assets/data/migrations/evenements-brouillons.json';
import eventsJson from '../../../app/assets/data/migrations/evenements.json';
import mapJson from '../../../app/assets/data/migrations/map.json';
import portraitsIndexJson from '../../../app/assets/data/migrations/portraits-index.json';
import portraitsJson from '../../../app/assets/data/migrations/portraits.json';
import snapshotJson from '../../../app/assets/data/migrations/snapshot.json';
import {
  buildFrontexYears,
  buildMigrationsModel,
  buildPlacesCumul,
  expandMonths,
  frontexRows,
  observationToRow,
  periodKey,
  periodToSentence,
  placeRows,
  placesCoverage,
  slugifyAnchor,
  toCsv,
  validateMigrationsLibrary,
  validateMigrationsSnapshot,
} from '../../../shared/migrations';
import {
  eventsFromCsv,
  fromWorkingSheet,
  parseCsv,
  PORTRAIT_COLUMNS,
  PORTRAIT_STATUS,
  slugify,
  toPortraitCard,
  toPublicEvents,
  toPublicPortraits,
} from '../../../shared/migrations-editorial';
import type {
  MigrationsLibrary,
  MigrationsPortrait,
  MigrationsSnapshot,
} from '../../../types/migrations';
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

  it('sépare bilans annuels et bilan intermédiaire d’après la publication', () => {
    expect(model.toll.map((t) => [t.shortLabel, t.partial, t.period.publication])).toEqual([
      ['2023', false, 'annuel'],
      ['2024', false, 'annuel'],
      ['2025', false, 'annuel'],
      ['Janv. – mai 2026', true, 'intermediaire'],
    ]);
    // La période exacte reste disponible pour la méthodologie et les sources.
    expect(model.toll.find((t) => t.year === 2025)!.label).toBe(
      'du 1er janvier au 15 décembre 2025',
    );
    expect(model.toll.find((t) => t.year === 2025)!.period.calendarYear).toBe(false);
  });

  it('donne à chaque chiffre clé une période courte, sans année civile abusive', () => {
    const of = (key: string) => model.headlines.find((h) => h.key === key)!;
    expect(of('2025').arrivals!.periodeCourte).toBe('Année 2025');
    expect(of('2025').toll!.periodeCourte).toBe('Bilan annuel 2025');
    expect(of('2026').arrivals!.periodeCourte).toBe('Janv. – nov. 2026');
    expect(of('2026').toll!.periodeCourte).toBe('Janv. – mai 2026');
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

  it('ne place que les lieux dont la position est référencée, avec un niveau de confiance', () => {
    const places = snapshot.cartesOIM.periodes.flatMap((p) => p.lieux);
    const placed = Object.keys(mapJson.senegal.places);
    for (const place of places) {
      // Placé ⇔ présent dans le fond de carte ; suspendu ⇒ aucune coordonnée nulle part.
      expect(placed.includes(place.lieu)).toBe(place.placement === 'place');
      // Un lieu placé cite ses référentiels ; une confiance faible n'est jamais placée.
      if (place.placement === 'place') {
        expect(['elevee', 'moyenne']).toContain(place.confiance);
        expect(place.references.length).toBeGreaterThan(0);
        expect(place.region).toBeTruthy();
      } else {
        expect(place.confiance).toBe('faible');
      }
    }
    // Graphies du bulletin conservées ; nom normalisé distinct.
    const byKey = Object.fromEntries(places.map((p) => [p.lieu, p]));
    expect(byKey.Thiallane!.nom).toBe('Thialane');
    expect(byKey.Bakouss!.nom).toBe('Bakous');
    expect(byKey.Niafourang!.nom).toBe('Niafarang');
    expect(byKey.Bakouss!.confiance).toBe('moyenne');
    expect(byKey.Niafourang!.confiance).toBe('elevee');
  });

  it('refuse un lieu placé sans référence, ou placé avec une confiance faible', () => {
    const bad = clone();
    bad.cartesOIM.periodes[0]!.lieux[0]!.references = [];
    bad.cartesOIM.periodes[1]!.lieux[0]!.confiance = 'faible';
    expect(validateMigrationsSnapshot(bad).length).toBeGreaterThanOrEqual(2);
  });

  it('cumule les bulletins sans changer les totaux, un lieu par nom normalisé', () => {
    const cumul = buildPlacesCumul(model.departures);
    expect(cumul.periodes).toHaveLength(3);
    expect(cumul.persons).toBe(712 + 336 + 1295);
    expect(cumul.boats).toBe(5 + 2 + 8);
    expect(cumul.places.reduce((a, p) => a + p.personnes, 0)).toBe(cumul.persons);
    expect(cumul.places.reduce((a, p) => a + p.pirogues, 0)).toBe(cumul.boats);
    expect(new Set(cumul.places.map((p) => p.nom)).size).toBe(cumul.places.length);
    for (const place of cumul.places) {
      expect(place.parPeriode.reduce((a, h) => a + h.personnes, 0)).toBe(place.personnes);
    }
    expect(model.placesCumul).toEqual(cumul);
  });

  it('mesure la couverture : le total inclut toujours les lieux non placés', () => {
    const period = snapshot.cartesOIM.periodes[2]!;
    const coverage = placesCoverage(period.lieux, 'personnes');
    expect(coverage.total).toBe(1295);
    expect(coverage.confirme + coverage.probable + coverage.nonPlace).toBe(coverage.total);
    expect(coverage.probable).toBe(300);
    // Un lieu redevenu incertain sort de la carte, pas du total.
    const lieux = period.lieux.map((l) =>
      l.lieu === 'Bakouss'
        ? { ...l, placement: 'suspendu' as const, confiance: 'faible' as const }
        : l,
    );
    const degraded = placesCoverage(lieux, 'personnes');
    expect(degraded.total).toBe(1295);
    expect(degraded.nonPlace).toBe(300);
    expect(degraded.confirme + degraded.probable).toBe(995);
  });

  it('place Diamniadio dans les îles du Saloum, pas près de Dakar', () => {
    const { places } = mapJson.senegal;
    const saloum = places['Diamniadio (îles du Saloum)']!;
    // Au sud de Joal et à l'est de Dakar sur la carte (y croît vers le sud).
    expect(saloum.y).toBeGreaterThan(places['Joal Fadiouth']!.y);
    expect(saloum.x - places.Dakar!.x).toBeGreaterThan(80);
  });

  it('exporte chaque lieu avec la graphie du bulletin et son niveau de localisation', () => {
    const rows = placeRows(snapshot.cartesOIM.periodes[2]!, snapshot.cartesOIM.repere);
    expect(rows).toHaveLength(8);
    const row = rows.find((r) => /Bakous/.test(r.segment))!;
    expect(row.statut).toMatch(/« Bakouss »/);
    expect(row.statut).toMatch(/localisation probable/);
  });
});

describe('Frontex : série mensuelle par nationalité', () => {
  it('garde les années complètes à 12 mois et arrête 2026 à octobre', () => {
    const y2026 = model.frontex.years.at(-1)!;
    expect(y2026.year).toBe(2026);
    expect(y2026.complete).toBe(false);
    expect(y2026.months.slice(10)).toEqual([null, null]);
    // Octobre 2026 : zéro dans le fichier, mais tenu pour « à confirmer » par décision
    // éditoriale — ni tracé ni additionné. La valeur brute, elle, reste dans l'instantané.
    expect(snapshot.frontex.mois['2026']![9]).toBe(0);
    expect(y2026.statuses[9]).toBe('a_confirmer');
    expect(y2026.months[9]).toBeNull();
    expect(y2026.statuses.slice(10)).toEqual(['indisponible', 'indisponible']);
    expect(y2026.total).toBe(1961);
    expect(model.frontex.lastMonthLabel).toBe('septembre 2026');
    expect(model.frontex.years.filter((y) => !y.complete)).toHaveLength(1);
    expect(model.frontex.years[0]!.year).toBe(2009);
  });

  it('n’exporte aucune ligne au-delà du dernier mois retenu', () => {
    const rows = frontexRows(snapshot, 2026);
    expect(rows).toHaveLength(9);
    expect(rows.at(-1)!.periode).toBe('septembre 2026');
  });

  it('ne met en doute aucun autre zéro du jeu de données', () => {
    // Une décision éditoriale par mois, jamais une règle automatique sur les zéros.
    expect(snapshot.frontex.statuts.map((f) => f.mois)).toEqual(['2026-10']);
    const y2021 = model.frontex.years.find((y) => y.year === 2021)!;
    expect(y2021.months.every((v) => v === 0)).toBe(true);
    expect(y2021.statuses.every((st) => st === 'observe')).toBe(true);
    expect(y2021.complete).toBe(true);
  });

  it('distingue zéro observé, valeur provisoire, à confirmer et indisponible', () => {
    const flag = (statut: 'provisoire' | 'a_confirmer' | 'indisponible') => ({
      mois: '2026-08',
      statut,
      motif: 'test',
      references: ['FRONTEX'],
      decideLe: '2026-12-13',
      reexamen: 'prochain rafraîchissement',
    });
    const withFlag = (statut: 'provisoire' | 'a_confirmer' | 'indisponible') =>
      buildFrontexYears({
        ...snapshot,
        frontex: { ...snapshot.frontex, statuts: [flag(statut)] },
      }).at(-1)!;
    // Provisoire : la valeur reste affichée et additionnée (octobre redevient un zéro observé).
    expect(withFlag('provisoire').months[7]).toBe(15);
    expect(withFlag('provisoire').months[9]).toBe(0);
    expect(withFlag('provisoire').total).toBe(1961);
    // À confirmer ou indisponible : la valeur sort de l'affichage et du total.
    expect(withFlag('a_confirmer').months[7]).toBeNull();
    expect(withFlag('a_confirmer').total).toBe(1961 - 15);
    expect(withFlag('indisponible').months[7]).toBeNull();
  });

  it('refuse une décision éditoriale mal formée', () => {
    const bad = {
      ...snapshot,
      frontex: {
        ...snapshot.frontex,
        statuts: [{ ...snapshot.frontex.statuts[0]!, mois: '2026-12', references: ['INCONNUE'] }],
      },
    };
    const errors = validateMigrationsSnapshot(bad);
    expect(errors.some((e) => e.includes('mois non publié'))).toBe(true);
    expect(errors.some((e) => e.includes('INCONNUE'))).toBe(true);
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
    expect(portraits.map((p) => p.id)).toEqual(
      Array.from({ length: 9 }, (_, i) => `fiche-fictive-${i + 1}`),
    );
  });

  it('n’emploie que des fiches de démonstration déclarées fictives', () => {
    for (const portrait of portraits) {
      expect(portrait.nomPublic).toMatch(/\(fiche fictive\)$/);
      expect(portrait.recit).toMatch(/^Récit fictif/);
    }
  });

  it('donne à chaque fiche une adresse unique et stable', () => {
    const slugs = portraits.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs[0]).toBe('modou-s-fiche-fictive');
    expect(slugify('Aïssatou  N’Diaye-Sow ')).toBe('aissatou-n-diaye-sow');
    // Deux homonymes : la seconde adresse est distinguée par l'identifiant.
    const base = demoPortraitRows[0]!;
    const twins = toPublicPortraits([base, { ...base, id: 'autre-7' }]);
    expect(twins.map((p) => p.slug)).toEqual([
      'modou-s-fiche-fictive',
      'modou-s-fiche-fictive-autre-7',
    ]);
  });

  it('distingue trois situations vérifiées, dont le contact rétabli', () => {
    expect([...new Set(portraits.map((p) => p.statut))].sort()).toEqual([
      'decede',
      'disparu',
      'retrouve',
    ]);
  });

  it('ne laisse passer aucune donnée de travail', () => {
    expect(JSON.stringify(portraits)).not.toContain(PRIVATE_MARKER);
    expect(Object.keys(portraits[0]!).sort()).toEqual(
      [
        'age',
        'annee',
        'chronologie',
        'departDate',
        'departLieu',
        'dernieresNouvelles',
        'evenementId',
        'id',
        'liens',
        'localite',
        'miseAJour',
        'nomPublic',
        'photo',
        'recit',
        'signalement',
        'slug',
        'sourcePublique',
        'statut',
      ].sort(),
    );
  });

  it('accepte un signalement daté sans récit, jamais sans son mois', () => {
    const base = {
      ...demoPortraitRows[0]!,
      statut: 'signale',
      recit: '',
      dernieres_nouvelles: '',
      signalement: 'octobre 2024',
    };
    const [sheet] = toPublicPortraits([base]);
    expect(sheet).toMatchObject({
      statut: 'signale',
      signalement: 'octobre 2024',
      recit: '',
      dernieresNouvelles: '',
      annee: 2024,
    });
    expect(toPortraitCard(sheet!).signalement).toBe('octobre 2024');
    expect(toPublicPortraits([{ ...base, signalement: '' }])).toEqual([]);
    // Une situation vérifiée exige toujours la date des dernières nouvelles.
    expect(toPublicPortraits([{ ...base, statut: 'disparu' }])).toEqual([]);
  });

  it('retire une fiche dès qu’elle est suspendue', () => {
    const rows = demoPortraitRows.map((r) =>
      r.id === 'fiche-fictive-2' ? { ...r, suspendu: 'oui' } : r,
    );
    expect(toPublicPortraits(rows).map((p) => p.id)).not.toContain('fiche-fictive-2');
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
    const header = template.split('\n').find((l) => l.startsWith('id;'))!;
    expect(header.split(';')).toEqual([...PORTRAIT_COLUMNS]);
    const cells: Record<string, string> = {
      id: 'p1',
      validation: 'publie',
      accord_diffusion: 'oui',
      mineur: 'non',
      suspendu: 'non',
      nom_public: '"Nom ; public"',
      statut: 'disparu',
      dernieres_nouvelles: '2024',
      recit: '"Récit sur\ndeux lignes"',
      chronologie: '"2024 | Départ rapporté.\n2025 | Signalement."',
      liens: '"video | Média | Témoignage | https://exemple.sn/v\narticle | | Sans adresse | "',
      mise_a_jour: '2026-12-01',
    };
    const line = PORTRAIT_COLUMNS.map((c) => cells[c] ?? '').join(';');
    const [row] = toPublicPortraits(
      parseCsv(`# commentaire\n${header};telephone\n${line};${PRIVATE_MARKER}\n`),
    );
    expect(row!.nomPublic).toBe('Nom ; public');
    expect(row!.slug).toBe('nom-public');
    expect(row!.recit).toBe('Récit sur\ndeux lignes');
    expect(row!.chronologie).toHaveLength(2);
    // Un lien sans adresse publique n'est pas repris.
    expect(row!.liens).toEqual([
      { type: 'video', media: 'Média', titre: 'Témoignage', url: 'https://exemple.sn/v' },
    ]);
    expect(JSON.stringify(row)).not.toContain(PRIVATE_MARKER);
  });

  it('garde les fiches publiées cohérentes : index, situation datée, photo créditée', () => {
    const published = portraitsJson.portraits as unknown as MigrationsPortrait[];
    // L'index (annuaire, tableau de bord) est écrit du même geste : il ne peut pas diverger.
    expect(portraitsIndexJson.portraits).toEqual(published.map(toPortraitCard));
    expect(portraitsIndexJson.attribution.active).toBe(portraitsJson.attribution.active);
    expect(new Set(published.map((p) => p.slug)).size).toBe(published.length);
    for (const portrait of published) {
      expect(Object.keys(PORTRAIT_STATUS)).toContain(portrait.statut);
      // Un signalement ne s'affiche jamais sans son mois ; une situation vérifiée, jamais sans date.
      expect(
        portrait.statut === 'signale' ? portrait.signalement : portrait.dernieresNouvelles,
      ).toBeTruthy();
      expect(portrait.miseAJour).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (portrait.photo) {
        expect(portrait.photo.credit).toBeTruthy();
        expect(portrait.photo.src).toMatch(/^\/migrations-media\/portraits\/[\w.-]+$/);
        expect(existsSync(`public${portrait.photo.src}`)).toBe(true);
      }
      // Jamais le miroir d'un réseau social, jamais un lien interne.
      for (const link of portrait.liens) expect(link.url).not.toMatch(/teapawt|drive\.google/);
    }
  });

  it('réduit une fiche à sa carte : ni récit, ni chronologie, ni liens', () => {
    const [sheet] = toPublicPortraits(demoPortraitRows);
    const card = toPortraitCard(sheet!);
    expect(Object.keys(card).sort()).toEqual(
      [
        'age',
        'annee',
        'departLieu',
        'dernieresNouvelles',
        'evenementId',
        'id',
        'localite',
        'nomPublic',
        'photo',
        'signalement',
        'slug',
        'statut',
      ].sort(),
    );
    expect(JSON.stringify(card)).not.toContain(sheet!.recit.slice(0, 40));
  });
});

describe('fichier de travail → lot à valider : rien n’est publiable', () => {
  // Lignes FICTIVES au format du fichier de relecture interne.
  const working = [
    {
      ID: 'T-001',
      'Nom relevé': 'Personne Fictive',
      Âge: '31',
      'Départ signalé': 'Ville fictive',
      'Dernier contact': 'octobre 2024',
      'Repère de recherche': 'Repère fictif',
      Publication: 'https://x.com/compte/status/1234567890',
      'Source complémentaire': 'https://www.exemple-presse.sn/article',
      'Contrôle à faire': 'Vérifier la situation actuelle',
    },
    { ID: 'T-002', 'Nom relevé': 'Enfant Fictif', Âge: '15', Publication: 'https://exemple.sn/a' },
    { ID: 'T-003', 'Nom relevé': '', Âge: '', Publication: 'https://miroir.net/x/status/99887766' },
    { ID: '', 'Nom relevé': 'Sans identifiant' },
  ];
  const lot = fromWorkingSheet(working);

  it('ne produit aucune fiche publiable, même après passage par l’adaptateur public', () => {
    expect(lot).toHaveLength(3);
    for (const row of lot) {
      expect(row.validation).toBe('a-valider');
      expect(row.nom_public).toBe('');
      expect(row.statut).toBe('');
      expect(row.accord_diffusion).toBe('');
    }
    expect(toPublicPortraits(lot)).toEqual([]);
    // Même « validée » par erreur, une fiche sans nom public, statut ni accord ne sort pas.
    expect(toPublicPortraits(lot.map((row) => ({ ...row, validation: 'publie' })))).toEqual([]);
  });

  it('vide de toute identité une personne mineure ou non identifiée', () => {
    for (const row of lot.slice(1)) {
      expect(row.mineur).toBe('oui');
      expect(row.travail_nom_releve).toBe('');
      expect(row.age).toBe('');
      expect(row.source_url).toBe('');
    }
  });

  it('ne reprend jamais une publication de réseau social comme source', () => {
    expect(lot[0]!.source_url).toBe('https://www.exemple-presse.sn/article');
    expect(JSON.stringify(lot)).not.toMatch(/x\.com|\/status\//);
  });
});

describe('événements réels publiés', () => {
  const placed = Object.keys(mapJson.senegal.places);
  const published = toPublicEvents(eventsJson.evenements, placed);
  // Fiches en attente de validation : relues en développement, jamais publiées.
  const drafts = toPublicEvents(draftsJson.evenements, placed, { drafts: true });
  const all = [...published, ...drafts];

  it('ont tous une date, un lieu qualifié et au moins une source de presse ou d’agence', () => {
    expect(published).toHaveLength(eventsJson.evenements.length);
    for (const event of published) {
      expect(event.dateFait).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(event.sources.length).toBeGreaterThan(0);
      expect(JSON.stringify(event)).not.toMatch(
        /drive\.google|docs\.google|x\.com|facebook\.com|tiktok\.com/,
      );
    }
  });

  it('ne présentent jamais un lieu de résidence comme un lieu de départ', () => {
    const fassBoye = all.find((e) => e.id === 'EVT-001')!;
    expect(fassBoye.lieu.nature).toBe('residence');
    expect(all.find((e) => e.id === 'EVT-006')!.lieu.nature).toBe('depart');
  });

  it('gardent inconnu ce qui n’est pas publié, et provisoire ce qui n’est pas consolidé', () => {
    const bargny = all.find((e) => e.id === 'EVT-006')!;
    const figure = (cle: string) => bargny.chiffres.find((c) => c.cle === cle)!;
    expect(figure('deces')).toMatchObject({ valeur: null, statut: 'inconnu' });
    expect(figure('disparus').statut).toBe('provisoire');
    // Bilan évolutif de Lompoul : l'historique reste lisible.
    expect(all.find((e) => e.id === 'EVT-004')!.revisions.length).toBeGreaterThan(1);
  });

  it('sont reproduits à l’identique par l’import du fichier CSV', () => {
    const csv = readFileSync(
      resolve(process.cwd(), 'scripts/migrations/source/evenements.csv'),
      'utf8',
    );
    const rows = eventsFromCsv(parseCsv(csv));
    expect(toPublicEvents(rows, placed)).toEqual(published);
    expect(toPublicEvents(rows, placed, { drafts: true })).toEqual(all);
  });

  it('ne publient jamais un brouillon : il n’existe que pour la relecture', () => {
    const csv = readFileSync(
      resolve(process.cwd(), 'scripts/migrations/source/evenements.csv'),
      'utf8',
    );
    const rows = eventsFromCsv(parseCsv(csv));
    const validated = rows.map((row) => ({ ...row, validation: 'publie' }));
    expect(toPublicEvents(validated, placed)).toHaveLength(rows.length);
    const oneDraft = validated.map((row, i) =>
      i === 0 ? { ...row, validation: 'brouillon' } : row,
    );
    expect(toPublicEvents(oneDraft, placed)).toHaveLength(rows.length - 1);
    // Relecture : le brouillon revient, marqué comme tel.
    const preview = toPublicEvents(oneDraft, placed, { drafts: true });
    expect(preview.filter((e) => e.brouillon)).toHaveLength(1);
    for (const event of drafts) expect(event.brouillon).toBe(true);
    for (const event of published) expect(event.brouillon).toBe(false);
  });

  it('donnent à chaque fiche une adresse stable et unique', () => {
    const slugs = all.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(slugs).toContain('naufrage-lompoul-novembre-2026');
    expect(slugs).toContain('pirogue-bargny-novembre-2026');
  });
});

describe('chiffres clés de l’ouverture', () => {
  const byKey = Object.fromEntries(model.headlines.map((h) => [h.key, h]));

  it('propose 2026 en provisoire, puis les années complètes', () => {
    expect(model.headlines.map((h) => [h.key, h.provisional])).toEqual([
      ['2026', true],
      ['2025', false],
      ['2024', false],
      ['2023', false],
    ]);
  });

  it('ne compare jamais une année incomplète à une année complète', () => {
    const current = byKey['2026']!;
    expect(current.arrivals!.value).toBe(29081);
    expect(Math.round(current.change!.pct)).toBe(73);
    expect(current.change!.basis).toMatch(/même période/);
    expect(current.change!.basis).not.toMatch(/année complète/);
    // 29 081 (onze mois) contre 17 788 (année 2025 complète) donnerait +63 % : jamais affiché.
    expect(Math.round(current.change!.pct)).not.toBe(Math.round((29081 / 17788 - 1) * 100));
  });

  it('donne à chaque organisme sa propre période pour 2026', () => {
    const current = byKey['2026']!;
    expect(current.arrivals!.periode).toBeTruthy();
    expect(current.arrivals!.periode).not.toBe(current.toll!.periode);
    expect(current.toll!.value).toBe(635);
  });

  it('compare les années complètes entre elles, et signale l’année sans référence', () => {
    expect(Math.round(byKey['2025']!.change!.pct)).toBe(-62);
    expect(Math.round(byKey['2024']!.change!.pct)).toBe(17);
    expect(byKey['2023']!.change).toBeNull();
    expect(byKey['2023']!.changeMissing).toBeTruthy();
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

describe('bibliothèque documentaire (/migrations/ressources)', () => {
  const library = libraryJson as MigrationsLibrary;
  const root = resolve(__dirname, '../../..');
  const dashboard = readFileSync(resolve(root, 'app/pages/migrations/index.vue'), 'utf8');
  const cloneLibrary = (): MigrationsLibrary => JSON.parse(JSON.stringify(library));

  it('passe la validation', () => {
    expect(validateMigrationsLibrary(library, snapshot, dashboard)).toEqual([]);
  });

  it('reprend chaque source de l’instantané, sans en perdre', () => {
    expect(library.documents.map((d) => d.id)).toEqual(snapshot.sources.map((s) => s.id));
    expect(library.dateConsolidation).toBe(snapshot.dateConsolidation);
  });

  it('garde hors de l’instantané les champs propres à la bibliothèque', () => {
    for (const source of snapshot.sources) {
      expect(Object.keys(source).sort()).toEqual(
        [
          'anneeReference',
          'groupe',
          'id',
          'organisme',
          'periode',
          'provisoire',
          'publication',
          'typePublication',
          'url',
          'urlDocument',
        ].sort(),
      );
    }
  });

  it('dérive les indicateurs d’un document de ses observations', () => {
    const es26 = library.documents.find((d) => d.id === 'ES26')!;
    expect(es26.indicateurs).toEqual(['Arrivées par voie maritime', 'Embarcations arrivées']);
    // Cité pour le recoupement : aucun chiffre repris, aucun indicateur déclaré.
    expect(library.documents.find((d) => d.id === 'HCR25')!.indicateurs).toEqual([]);
    expect(library.organismes.find((o) => o.id === 'hcr')!.indicateurs).toEqual([]);
  });

  it('ne propose une couverture que pour un document effectivement récupéré', () => {
    const covered = library.documents.filter((d) => d.couverture);
    expect(covered.map((d) => d.id)).toEqual(['CF23', 'CF24', 'CF25', 'CF26']);
    expect(covered.every((d) => d.recupere)).toBe(true);
  });

  it('n’invente ni date de publication, ni fréquence', () => {
    // Une date non attestée reste absente ; le tri retombe sur la période couverte.
    const undated = library.documents.filter((d) => !d.publieLe);
    expect(undated.length).toBeGreaterThan(0);
    expect(undated.every((d) => /^\d{4}-\d{2}$/.test(d.tri))).toBe(true);
    expect(library.organismes.find((o) => o.id === 'cilmi')!.frequence).toBeNull();
  });

  it('rattache chaque organisme à ses documents et à des graphiques existants', () => {
    expect(library.organismes.map((o) => o.id)).toEqual([
      'interieur-espagne',
      'cilmi',
      'oim',
      'caminando-fronteras',
      'frontex',
      'hcr',
    ]);
    for (const org of library.organismes) {
      expect(org.documents.length).toBeGreaterThan(0);
      for (const figure of org.figures) expect(dashboard).toContain(`id="${figure.ancre}"`);
    }
  });

  it('définit dans le glossaire chaque sigle des infobulles, par ordre alphabétique', () => {
    const terms = library.glossaire.map((g) => g.terme);
    for (const sigle of snapshot.sigles) expect(terms).toContain(sigle.sigle);
    expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, 'fr')));
    expect(slugifyAnchor('Pays d’embarquement')).toBe('pays-d-embarquement');
  });

  it('refuse un lien de travail, un graphique inconnu ou un organisme sans document', () => {
    const drive = cloneLibrary();
    drive.documents[0]!.description = 'Voir https://drive.google.com/file/d/x';
    expect(validateMigrationsLibrary(drive, snapshot, dashboard).join(' ')).toMatch(/Drive/);

    const figure = cloneLibrary();
    figure.organismes[0]!.figures = [{ ancre: 'fig-inexistante', libelle: 'X' }];
    expect(validateMigrationsLibrary(figure, snapshot, dashboard).join(' ')).toMatch(
      /fig-inexistante/,
    );

    const orphan = cloneLibrary();
    orphan.organismes[0]!.groupe = 'Inconnu';
    expect(validateMigrationsLibrary(orphan, snapshot, dashboard).length).toBeGreaterThan(0);
  });
});

describe('architecture des pages : chaque route ne charge que ses données', () => {
  const root = resolve(__dirname, '../../..');
  const read = (file: string) => readFileSync(resolve(root, file), 'utf8');

  it('le tableau de bord n’importe ni la bibliothèque, ni les fiches complètes', () => {
    const files = [
      'app/pages/migrations/index.vue',
      'app/composables/useMigrationsEditorial.ts',
      'app/composables/useMigrationsData.ts',
      'app/layouts/migrations.vue',
    ].map(read);
    for (const source of files) {
      expect(source).not.toMatch(/bibliotheque\.json/);
      expect(source).not.toMatch(/portraits\.json/);
      // L'index des cartes n'est lu qu'à la demande, jamais en import statique.
      expect(source).not.toMatch(/^import .*portraits-index\.json/m);
    }
  });

  it('l’annuaire charge les cartes, pas les récits', () => {
    const directory = read('app/composables/useMigrationsDirectory.ts');
    expect(directory).toMatch(/portraits-index\.json/);
    expect(directory).not.toMatch(/portraits\.json/);
  });

  it('garde les sept sections du tableau de bord et les quatre de Ressources', () => {
    const config = read('app/config/migrations.ts');
    const ids = [...config.matchAll(/\{ id: '([a-z-]+)', numero: '(\d\d)'/g)].map((m) => m[1]);
    expect(ids).toEqual([
      'vue-ensemble',
      'arrivees',
      'bilan-humain',
      'profils',
      'carte',
      'actualites',
      'visages',
      'documents',
      'sources',
      'methodologie',
      'glossaire',
    ]);
    const dashboard = read('app/pages/migrations/index.vue');
    for (const id of ids.slice(0, 7)) expect(dashboard).toContain(`id="${id}"`);
    const resources = read('app/pages/migrations/ressources.vue');
    for (const id of ids.slice(7)) expect(resources).toContain(`id="${id}"`);
  });

  it('offre une ancre stable à chacune des questions de méthode', () => {
    const config = read('app/config/migrations.ts');
    const resources = read('app/pages/migrations/ressources.vue');
    const methods = [...config.matchAll(/\{ id: '([a-z-]+)', question:/g)].map((m) => m[1]);
    expect(methods).toHaveLength(11);
    for (const id of methods) expect(resources).toContain(`id="methode-${id}"`);
    // Chaque graphique du tableau de bord renvoie vers une question existante.
    const dashboard = read('app/pages/migrations/index.vue');
    for (const [, id] of dashboard.matchAll(/method="([a-z-]+)"/g)) expect(methods).toContain(id);
  });
});
