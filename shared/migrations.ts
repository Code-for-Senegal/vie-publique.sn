// Observatoire des migrations — logique PURE, partagée par la page, les tests et
// le script d'import (`scripts/migrations/import-snapshot.ts`). Aucun import de
// valeur ici (seulement des types) : le fichier doit rester exécutable par Node seul.
import type {
  MigrationsArrivals,
  MigrationsAuditStatus,
  MigrationsCoverage,
  MigrationsDataRow,
  MigrationsDeparturePeriod,
  MigrationsFrontexYear,
  MigrationsGeoConfidence,
  MigrationsHeadline,
  MigrationsHeadlineFigure,
  MigrationsLibrary,
  MigrationsModel,
  MigrationsObservation,
  MigrationsPlace,
  MigrationsPlaceTotal,
  MigrationsPlacesPeriod,
  MigrationsSenegaleseYear,
  MigrationsSexAgePeriod,
  MigrationsShareItem,
  MigrationsSnapshot,
  MigrationsSource,
  MigrationsTollPeriod,
  MigrationsValue,
  MigrationsValueStatus,
  MigrationsYearValue,
} from '../types/migrations';
// Seul import de valeur du fichier. L'extension est requise par Node, qui exécute ce
// module tel quel depuis le script d'import ; tsc la refuse hors de ce cas.
// La directive ne couvre que la ligne suivante : l'import reste donc sur une seule ligne.
// prettier-ignore
// @ts-expect-error TS5097 : extension `.ts` imposée par l'exécution directe sous Node
import { annualReportLabel, coverageEnd, formatStatPeriod, parseStatPeriod } from './migrations-periods.ts';

// ─── Intitulés du classeur (un seul endroit) ─────────────────────────────────

export const IND = {
  arrivals: 'Arrivées par voie maritime',
  arrivalBoats: 'Embarcations arrivées',
  senegalese: 'Arrivées de ressortissants sénégalais',
  toll: 'Victimes documentées',
  sexAge: 'Sexe / âge selon catégories OIM',
  nationality: 'Nationalité des personnes observées',
  departurePersons: 'Personnes à bord de départs signalés',
  departureBoats: 'Embarcations parties (signalées)',
  embarkation: 'Pays d’embarquement comparés',
  arrested: 'Personnes interpellées',
  seizedBoats: 'Embarcations arraisonnées',
} as const;

export const SEG = {
  allRoutes: 'Toutes routes',
  atlantic: 'Route atlantique',
} as const;

export const MONTH_NAMES = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const UNKNOWN_RE = /^non renseign/i;

// ─── Statuts d'audit ─────────────────────────────────────────────────────────

/** Statut à partir de la pastille du classeur (🟢 / 🟠 / 🟡). */
export function parseAuditStatus(raw: string): MigrationsAuditStatus | null {
  if (raw.startsWith('🟢')) return 'verifie';
  if (raw.startsWith('🟠')) return 'secondaire';
  if (raw.startsWith('🟡')) return 'officiel-incomplet';
  return null;
}

/** Libellé public d'un statut : compréhensible sans la couleur. */
export const AUDIT_LABELS: Record<MigrationsAuditStatus, string> = {
  verifie: 'Vérifié dans le document d’origine',
  secondaire: 'Source secondaire, à confirmer',
  'officiel-incomplet': 'Site officiel, rapport complet à obtenir',
};

// ─── Périodes ────────────────────────────────────────────────────────────────

const MONTHS: Record<string, string> = {
  'janv.': 'janvier',
  'févr.': 'février',
  'avr.': 'avril',
  'juill.': 'juillet',
  'sept.': 'septembre',
  'oct.': 'octobre',
  'nov.': 'novembre',
  'déc.': 'décembre',
};

/** Dernière année citée dans un libellé de période, ou `null`. */
export function periodYear(periode: string): number | null {
  const all = periode.match(/\b(20\d{2})\b/g);
  return all ? Number(all[all.length - 1]) : null;
}

/** « 2025 · année complète » → 2025 ; autre chose → `null`. */
export function fullYearOf(periode: string): number | null {
  const m = periode.match(/^(20\d{2}) · année complète$/);
  return m ? Number(m[1]) : null;
}

/**
 * Découpe un cumul « 1er janv.–30 nov. 2026 » en plage (sans l'année) et année.
 * `null` si le libellé n'est pas un cumul borné par deux dates.
 */
export function splitRange(periode: string): { range: string; year: number } | null {
  const m = periode.match(/^(.+–.+) (20\d{2})$/);
  return m ? { range: m[1]!, year: Number(m[2]) } : null;
}

/** Développe les abréviations de mois : « 30 nov. » → « 30 novembre ». */
export function expandMonths(text: string): string {
  return text.replace(/[a-zéû]+\./gi, (abbr) => {
    const full = MONTHS[abbr.toLowerCase()];
    if (!full) return abbr;
    return abbr[0] === abbr[0]!.toUpperCase() ? full[0]!.toUpperCase() + full.slice(1) : full;
  });
}

/** « 1er janv.–30 nov. » → « du 1er janvier au 30 novembre ». */
export function rangeToSentence(range: string): string {
  const [from, to] = expandMonths(range).split('–');
  return to ? `du ${from!.trim()} au ${to.trim()}` : expandMonths(range);
}

/** « du 1er janvier au 30 novembre » → « janvier – novembre » (mois entiers seulement). */
export function monthSpanLabel(range: string): string {
  const m = range.match(/^du 1er (\S+) au \d+ (\S+)$/);
  return m ? `${m[1]} – ${m[2]}` : range;
}

/** Libellé long d'une période : « 1er janv.–15 déc. 2024 » → « du 1er janvier au 15 décembre 2024 ». */
export function periodToSentence(periode: string): string {
  const split = splitRange(periode);
  if (split && /^\d|^1er/.test(split.range)) return `${rangeToSentence(split.range)} ${split.year}`;
  return expandMonths(periode);
}

/** Clé d'URL stable : « Avril–mai 2026 » → `avril-mai-2026`. */
export function periodKey(periode: string): string {
  return periode
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ─── Calculs ─────────────────────────────────────────────────────────────────

/** Variation de `value` par rapport à `base`, en % non arrondi (`null` si base nulle). */
export function changePct(value: number, base: number): number | null {
  return base === 0 ? null : ((value - base) / base) * 100;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

// ─── Construction du modèle ──────────────────────────────────────────────────

function toValue(obs: MigrationsObservation | undefined): MigrationsValue | null {
  return obs && obs.valeur !== null ? { value: obs.valeur, obs } : null;
}

function buildArrivals(observations: MigrationsObservation[]): MigrationsArrivals {
  const persons = observations.filter((o) => o.indicateur === IND.arrivals && o.valeur !== null);
  const boats = observations.filter((o) => o.indicateur === IND.arrivalBoats && o.valeur !== null);

  const years: MigrationsYearValue[] = persons
    .map((obs) => ({ year: fullYearOf(obs.periode), value: obs.valeur as number, obs }))
    .filter((y): y is MigrationsYearValue => y.year !== null)
    .sort((a, b) => a.year - b.year);

  const latest = years.at(-1) ?? null;
  const previous = years.at(-2) ?? null;

  const ranged = (list: MigrationsObservation[]) =>
    list
      .map((obs) => ({ split: splitRange(obs.periode), obs }))
      .filter((r): r is { split: { range: string; year: number }; obs: MigrationsObservation } =>
        Boolean(r.split),
      );
  const personRanges = ranged(persons);
  // La plage retenue est celle de l'année la plus récente ; on ne compare qu'à date égale.
  const lastRange = personRanges.sort((a, b) => b.split.year - a.split.year)[0]?.split.range;

  const sameRange = (list: MigrationsObservation[]): MigrationsYearValue[] =>
    ranged(list)
      .filter((r) => r.split.range === lastRange)
      .map((r) => ({ year: r.split.year, value: r.obs.valeur as number, obs: r.obs }))
      .sort((a, b) => a.year - b.year);

  const partialPersons = lastRange ? sameRange(persons) : [];
  const pLast = partialPersons.at(-1);
  const pPrev = partialPersons.at(-2);

  return {
    years,
    latest,
    previous,
    changePct: latest && previous ? changePct(latest.value, previous.value) : null,
    partial:
      lastRange && partialPersons.length
        ? {
            rangeLabel: rangeToSentence(lastRange),
            persons: partialPersons,
            boats: sameRange(boats),
            changePct: pLast && pPrev ? changePct(pLast.value, pPrev.value) : null,
          }
        : null,
  };
}

function buildSenegalese(snapshot: MigrationsSnapshot): MigrationsSenegaleseYear[] {
  // On ne rapproche que les années pour lesquelles les DEUX mesures existent côté CILMI.
  const cilmi = snapshot.observations.filter((o) => o.indicateur === IND.senegalese);
  const frontexYears = buildFrontexYears(snapshot);
  return cilmi
    .map((obs) => ({ obs, year: periodYear(obs.periode) }))
    .filter((c): c is { obs: MigrationsObservation; year: number } => c.year !== null)
    .sort((a, b) => b.year - a.year)
    .map(({ obs, year }) => {
      // Année entière seulement, et sur les valeurs RETENUES (aucun mois à confirmer).
      const fy = frontexYears.find((y) => y.year === year);
      const months = fy?.complete ? (fy.months as number[]) : null;
      return {
        year,
        cilmi: toValue(obs),
        frontexTotal: months ? sum(months) : null,
        frontexJanNov: months ? sum(months.slice(0, 11)) : null,
        frontexDec: months ? months[11]! : null,
      };
    });
}

/** Libellé d'un mois sans valeur retenue : jamais « 0 », jamais un tiret muet. */
export const MONTH_STATUS_LABEL: Record<MigrationsValueStatus, string> = {
  observe: '',
  provisoire: 'provisoire',
  a_confirmer: 'à confirmer',
  indisponible: 'non publié',
};

/** Une valeur dans cet état est affichée et additionnée. */
const isRetained = (status: MigrationsValueStatus) =>
  status === 'observe' || status === 'provisoire';

/**
 * Série mensuelle Frontex : 12 cases par année. Une valeur n'est RETENUE que si
 * elle est publiée et qu'aucune décision éditoriale ne la met en attente
 * (`frontex.statuts`). La valeur brute reste dans l'instantané ; elle n'est ni
 * tracée, ni additionnée, ni exportée tant qu'elle est « à confirmer ».
 */
export function buildFrontexYears(snapshot: MigrationsSnapshot): MigrationsFrontexYear[] {
  const flags = new Map((snapshot.frontex.statuts ?? []).map((f) => [f.mois, f.statut]));
  return Object.entries(snapshot.frontex.mois)
    .map(([year, published]) => {
      const statuses = Array.from({ length: 12 }, (_, i): MigrationsValueStatus => {
        if (i >= published.length) return 'indisponible';
        return flags.get(`${year}-${String(i + 1).padStart(2, '0')}`) ?? 'observe';
      });
      const months = statuses.map((status, i) => (isRetained(status) ? published[i]! : null));
      return {
        year: Number(year),
        months,
        statuses,
        total: sum(months.filter((v): v is number => v !== null)),
        complete: statuses.every(isRetained),
      };
    })
    .sort((a, b) => a.year - b.year);
}

function buildToll(
  observations: MigrationsObservation[],
  sources: MigrationsSource[],
): MigrationsTollPeriod[] {
  const rows = observations.filter((o) => o.indicateur === IND.toll);
  const periods = [...new Set(rows.map((o) => o.periode))];
  return periods
    .map((periode) => {
      // La nature du bilan (annuel ou intermédiaire) vient de la publication citée.
      const idSource = rows.find((o) => o.periode === periode)?.idSource;
      const period = parseStatPeriod(periode, sources.find((s) => s.id === idSource) ?? {});
      return { periode, period };
    })
    .map(({ periode, period }) => ({
      periode,
      label: periodToSentence(periode),
      shortLabel: formatStatPeriod(period, 'court'),
      period,
      year: period.referenceYear ?? periodYear(periode) ?? 0,
      // Un bilan arrêté au 15 décembre reste le bilan ANNUEL de son année de référence.
      partial: period.publication !== 'annuel',
      total: toValue(rows.find((o) => o.periode === periode && o.segment === SEG.allRoutes)),
      atlantic: toValue(rows.find((o) => o.periode === periode && o.segment === SEG.atlantic)),
    }))
    .map((p) => ({
      ...p,
      others: p.total && p.atlantic ? p.total.value - p.atlantic.value : null,
    }))
    .sort((a, b) => a.year - b.year);
}

/**
 * Bilan humain à mettre en avant : le plus RÉCENT par période couverte sur la
 * route atlantique, qu'il soit annuel ou intermédiaire. À date de fin égale, le
 * bilan annuel l'emporte. Rien n'est extrapolé : la valeur reste celle publiée.
 */
export function latestTollPeriod(toll: MigrationsTollPeriod[]): MigrationsTollPeriod | null {
  return (
    toll
      .filter((t) => t.atlantic)
      .sort(
        (a, b) =>
          coverageEnd(b.period).localeCompare(coverageEnd(a.period)) ||
          Number(a.partial) - Number(b.partial),
      )[0] ?? null
  );
}

/** Parts d'une répartition : classées par valeur, « non renseignée » toujours en dernier. */
function toShares(rows: MigrationsObservation[], ranked: boolean): MigrationsShareItem[] {
  const items = rows
    .filter((o) => o.valeur !== null)
    .map((obs) => ({
      label: obs.segment,
      value: obs.valeur as number,
      unknown: UNKNOWN_RE.test(obs.segment),
      obs,
    }));
  if (!ranked) return items;
  return items.sort((a, b) => Number(a.unknown) - Number(b.unknown) || b.value - a.value);
}

/** Libellé public du niveau de confiance d'une géolocalisation. */
export const GEO_STATUS: Record<MigrationsGeoConfidence, string> = {
  elevee: 'localisation confirmée',
  moyenne: 'localisation probable, à confirmer',
  faible: 'localité à confirmer, non placée sur la carte',
};

/**
 * Cumul des lieux de départ sur plusieurs bulletins. Il n'a de sens que si les
 * périodes sont DISJOINTES et issues du même dispositif : on ne retient que les
 * cartes OIM, et un toponyme repris sous deux graphies (« Joal », « Joal Fadiouth »)
 * est réuni sous son nom normalisé.
 */
export function buildPlacesCumul(
  departures: MigrationsDeparturePeriod[],
): MigrationsModel['placesCumul'] {
  const periods = departures.filter((d) => d.places.length > 0);
  const byName = new Map<string, MigrationsPlaceTotal>();
  for (const period of periods) {
    for (const place of period.places) {
      const known = byName.get(place.nom);
      const detail = {
        periode: period.periode,
        idSource: period.idSource,
        pirogues: place.pirogues,
        personnes: place.personnes,
      };
      if (known) {
        known.pirogues += place.pirogues;
        known.personnes += place.personnes;
        known.parPeriode.push(detail);
      } else {
        // Clé de sélection et de repère : la graphie du premier bulletin qui cite le lieu.
        byName.set(place.nom, { ...place, parPeriode: [detail] });
      }
    }
  }
  const places = [...byName.values()];
  return {
    periodes: periods.map((p) => p.periode),
    persons: sum(places.map((p) => p.personnes)),
    boats: sum(places.map((p) => p.pirogues)),
    places,
  };
}

/**
 * Couverture géographique : ce que la carte représente du total recensé. Le total
 * inclut TOUJOURS les lieux non placés.
 */
export function placesCoverage(
  places: MigrationsPlace[],
  pick: 'personnes' | 'pirogues',
): MigrationsCoverage {
  const of = (confiance: MigrationsGeoConfidence) =>
    sum(places.filter((p) => p.confiance === confiance).map((p) => p[pick]));
  const confirme = of('elevee');
  const probable = of('moyenne');
  const total = sum(places.map((p) => p[pick]));
  return { total, confirme, probable, nonPlace: total - confirme - probable };
}

/**
 * Chiffres clés de l'ouverture, par période. Règle : l'année en cours n'est
 * comparée qu'à la même période de l'année précédente ; une année complète qu'à
 * une année complète. Chaque chiffre garde SA période et SA source — les
 * organismes n'arrêtent pas leurs comptes à la même date.
 */
export function buildHeadlines(
  arrivals: MigrationsArrivals,
  toll: MigrationsTollPeriod[],
  sources: MigrationsSource[],
): MigrationsHeadline[] {
  const groupOf = (id: string) => sources.find((s) => s.id === id)?.groupe ?? id;
  const tollOf = (year: number): MigrationsHeadlineFigure | null => {
    const period = toll.find((t) => t.year === year && t.atlantic);
    return period?.atlantic
      ? {
          value: period.atlantic.value,
          periode: period.label === String(year) ? 'année complète' : period.label,
          // « Bilan annuel 2025 » : année de référence du rapport, pas une année civile.
          periodeCourte: annualReportLabel(period.period),
          source: groupOf(period.atlantic.obs.idSource),
          idSource: period.atlantic.obs.idSource,
        }
      : null;
  };

  const out: MigrationsHeadline[] = [];
  const partial = arrivals.partial;
  const pLast = partial?.persons.at(-1);
  const pPrev = partial?.persons.at(-2);
  // Année en cours : seulement si elle dépasse la dernière année complète.
  if (partial && pLast && (!arrivals.latest || pLast.year > arrivals.latest.year)) {
    out.push({
      key: String(pLast.year),
      year: pLast.year,
      provisional: true,
      arrivals: {
        value: pLast.value,
        periode: `${partial.rangeLabel} ${pLast.year}`,
        periodeCourte: formatStatPeriod(parseStatPeriod(pLast.obs.periode), 'intermediaire'),
        source: groupOf(pLast.obs.idSource),
        idSource: pLast.obs.idSource,
      },
      toll: tollOf(pLast.year),
      change:
        pPrev && partial.changePct !== null
          ? { pct: partial.changePct, basis: `par rapport à la même période de ${pPrev.year}` }
          : null,
      changeMissing: pPrev ? null : 'Aucune période comparable n’est publiée.',
      boats: partial.boats.find((b) => b.year === pLast.year)?.value ?? null,
    });
  }
  for (const current of [...arrivals.years].reverse()) {
    const previous = arrivals.years.find((y) => y.year === current.year - 1);
    const pct = previous ? changePct(current.value, previous.value) : null;
    out.push({
      key: String(current.year),
      year: current.year,
      provisional: false,
      arrivals: {
        value: current.value,
        periode: 'année complète',
        periodeCourte: `Année ${current.year}`,
        source: groupOf(current.obs.idSource),
        idSource: current.obs.idSource,
      },
      toll: tollOf(current.year),
      change:
        previous && pct !== null
          ? { pct, basis: `par rapport à ${previous.year}, années complètes` }
          : null,
      changeMissing: previous
        ? null
        : `L’année ${current.year - 1} n’est pas dans les données de l’Observatoire.`,
      boats: null,
    });
  }
  return out;
}

/** Lignes de tableau des lieux d'une carte OIM (personnes puis embarcations, par lieu). */
export function placeRows(period: MigrationsPlacesPeriod, repere: string): MigrationsDataRow[] {
  return period.lieux.flatMap((place) =>
    (
      [
        ['Personnes estimées, par lieu de départ signalé', place.personnes, 'personnes'],
        ['Embarcations, par lieu de départ signalé', place.pirogues, 'embarcations'],
      ] as const
    ).map(([indicateur, valeur, unite]) => ({
      indicateur,
      segment: place.nom,
      periode: period.periode,
      valeur,
      unite,
      perimetre: 'Littoral sénégalais suivi',
      idSource: period.idSource,
      repere,
      statut: `Transcrit de la carte du bulletin (« ${place.lieu} ») · ${GEO_STATUS[place.confiance]}`,
    })),
  );
}

function buildDepartures(snapshot: MigrationsSnapshot): MigrationsDeparturePeriod[] {
  const { observations, cartesOIM } = snapshot;
  const persons = observations.filter((o) => o.indicateur === IND.departurePersons);
  const boats = observations.filter((o) => o.indicateur === IND.departureBoats);
  const nationalities = observations.filter((o) => o.indicateur === IND.nationality);
  const sexAge = observations.filter((o) => o.indicateur === IND.sexAge);

  // Ordre des bulletins = ordre chronologique. Une période connue seulement par
  // un total (sans carte) est ajoutée à la suite.
  const periodes = [
    ...new Set([...cartesOIM.periodes.map((p) => p.periode), ...persons.map((o) => o.periode)]),
  ];

  return periodes.map((periode) => {
    const map = cartesOIM.periodes.find((p) => p.periode === periode);
    const p = persons.find((o) => o.periode === periode);
    const b = boats.find((o) => o.periode === periode);
    const observed = Boolean(p || b);
    const places = map?.lieux ?? [];
    return {
      key: periodKey(periode),
      periode,
      idSource: p?.idSource ?? b?.idSource ?? map?.idSource ?? '',
      persons: p?.valeur ?? (places.length ? sum(places.map((l) => l.personnes)) : null),
      boats: b?.valeur ?? (places.length ? sum(places.map((l) => l.pirogues)) : null),
      totalsFromMap: !observed && places.length > 0,
      rows: observed
        ? [p, b].filter((o): o is MigrationsObservation => Boolean(o)).map(observationToRow)
        : map
          ? placeRows(map, cartesOIM.repere)
          : [],
      nationalities: toShares(
        nationalities.filter((o) => o.periode === periode),
        true,
      ),
      sexAge: toShares(
        sexAge.filter((o) => o.periode === periode),
        false,
      ),
      places,
    };
  });
}

function buildSexAge(observations: MigrationsObservation[]): MigrationsSexAgePeriod[] {
  const rows = observations.filter((o) => o.indicateur === IND.sexAge);
  return [...new Set(rows.map((o) => o.periode))].map((periode) => ({
    periode,
    segments: toShares(
      rows.filter((o) => o.periode === periode),
      false,
    ),
  }));
}

export function buildMigrationsModel(snapshot: MigrationsSnapshot): MigrationsModel {
  const { observations } = snapshot;
  const arrested = observations.find((o) => o.indicateur === IND.arrested);
  const seized = observations.find((o) => o.indicateur === IND.seizedBoats);
  const embarkation = observations.find((o) => o.indicateur === IND.embarkation);

  const usedIds = new Set<string>([
    ...observations.map((o) => o.idSource),
    ...snapshot.cartesOIM.periodes.map((p) => p.idSource),
    snapshot.frontex.idSource,
  ]);

  const arrivals = buildArrivals(observations);
  const toll = buildToll(observations, snapshot.sources);
  const departures = buildDepartures(snapshot);

  return {
    dateConsolidation: snapshot.dateConsolidation,
    arrivals,
    senegalese: buildSenegalese(snapshot),
    toll,
    departures,
    headlines: buildHeadlines(arrivals, toll, snapshot.sources),
    placesCumul: buildPlacesCumul(departures),
    sexAge: buildSexAge(observations),
    operations: {
      year: arrested?.periode ?? seized?.periode ?? '',
      arrested: toValue(arrested),
      boats: toValue(seized),
    },
    embarkation: embarkation
      ? { countries: embarkation.segment.split(',').map((c) => c.trim()), obs: embarkation }
      : null,
    frontex: (() => {
      const years = buildFrontexYears(snapshot);
      // Dernier mois RETENU : un mois à confirmer ne clôt pas la série.
      const last = [...years].reverse().find((fy) => fy.months.some((v) => v !== null));
      const lastMonth = last ? last.months.findLastIndex((v) => v !== null) : -1;
      return {
        years,
        max: Math.max(...years.flatMap((fy) => fy.months.map((v) => v ?? 0)), 1),
        lastMonthLabel: last ? `${MONTH_NAMES[lastMonth]} ${last.year}` : '',
      };
    })(),
    sources: snapshot.sources.filter((s) => usedIds.has(s.id)),
  };
}

// ─── Lignes de tableau & export CSV ──────────────────────────────────────────

export function observationToRow(obs: MigrationsObservation): MigrationsDataRow {
  return {
    indicateur: obs.indicateur,
    segment: obs.segment,
    periode: obs.periode,
    valeur: obs.valeur,
    unite: obs.unite,
    perimetre: obs.perimetre,
    idSource: obs.idSource,
    repere: obs.repere,
    statut: obs.auditLibelle,
  };
}

/**
 * Lignes mensuelles Frontex d'une année : mois dont la valeur est RETENUE seulement.
 * Un mois absent ou à confirmer n'est pas une ligne (ni au tableau, ni au CSV).
 */
export function frontexRows(snapshot: MigrationsSnapshot, year: number): MigrationsDataRow[] {
  const { frontex } = snapshot;
  const fy = buildFrontexYears(snapshot).find((y) => y.year === year);
  return (fy?.months ?? []).flatMap((valeur, i) =>
    valeur === null
      ? []
      : [
          {
            indicateur: 'Détections de franchissements irréguliers (non dédoublonnées)',
            segment: 'Nationalité sénégalaise',
            periode: `${MONTH_NAMES[i]} ${year}`,
            valeur,
            unite: frontex.unite,
            perimetre: 'Route ouest-africaine, voie maritime',
            idSource: frontex.idSource,
            repere: frontex.repere,
            statut:
              fy!.statuses[i] === 'provisoire'
                ? 'Extrait du fichier public de l’éditeur · valeur provisoire'
                : 'Extrait du fichier public de l’éditeur',
          },
        ],
  );
}

const CSV_COLUMNS = [
  'indicateur',
  'segment',
  'periode',
  'valeur',
  'unite',
  'perimetre',
  'organisme',
  'publication',
  'repere',
  'statut',
  'url_source',
  'date_consolidation',
] as const;

const csvCell = (value: string | number | null) => {
  if (value === null) return '';
  const text = String(value);
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * CSV des lignes affichées (séparateur « ; », lisible par un tableur français),
 * avec les seules métadonnées publiques. Les nombres restent bruts ; une donnée
 * absente est une cellule vide, jamais un zéro.
 */
export function toCsv(
  rows: MigrationsDataRow[],
  sources: MigrationsSource[],
  dateConsolidation: string,
): string {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const lines = rows.map((row) => {
    const source = byId.get(row.idSource);
    return [
      row.indicateur,
      row.segment,
      row.periode,
      row.valeur,
      row.unite,
      row.perimetre,
      source?.organisme ?? '',
      source?.publication ?? '',
      row.repere,
      row.statut,
      source?.url ?? '',
      dateConsolidation,
    ]
      .map(csvCell)
      .join(';');
  });
  return [CSV_COLUMNS.join(';'), ...lines].join('\r\n');
}

/** Identifiant d'ancre à partir d'un terme : minuscules, sans accent, tirets. */
export function slugifyAnchor(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ─── Validation de l'instantané ──────────────────────────────────────────────

const PRIVATE_URL_RE = /drive\.google\.com|docs\.google\.com/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;

/**
 * Contrôle un instantané avant publication. Retourne la liste des anomalies
 * (vide = publiable). Utilisée par le script d'import et par les tests.
 */
export function validateMigrationsSnapshot(snapshot: MigrationsSnapshot): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(snapshot.dateConsolidation)) {
    errors.push(`Date de consolidation invalide : « ${snapshot.dateConsolidation} »`);
  }

  for (const source of snapshot.sources) {
    if (ids.has(source.id)) errors.push(`ID source en double : ${source.id}`);
    ids.add(source.id);
    if (!/^https:\/\//.test(source.url)) errors.push(`${source.id} : lien d’origine absent`);
    for (const url of [source.url, source.urlDocument]) {
      if (url && PRIVATE_URL_RE.test(url)) errors.push(`${source.id} : lien de travail interne`);
    }
  }

  const texts = JSON.stringify(snapshot);
  if (PRIVATE_URL_RE.test(texts)) errors.push('Un lien Drive ou Docs figure dans l’instantané');
  if (EMAIL_RE.test(texts)) errors.push('Une adresse e-mail figure dans l’instantané');

  snapshot.observations.forEach((obs, i) => {
    const where = `Observation ${i + 1} (${obs.indicateur} · ${obs.segment} · ${obs.periode})`;
    if (!ids.has(obs.idSource)) errors.push(`${where} : source inconnue « ${obs.idSource} »`);
    if (obs.valeur === null) {
      if (obs.unite !== null) errors.push(`${where} : unité sans valeur`);
      return;
    }
    if (typeof obs.valeur !== 'number' || !Number.isFinite(obs.valeur)) {
      errors.push(`${where} : la valeur n’est pas un nombre`);
      return;
    }
    if (obs.valeur < 0) errors.push(`${where} : valeur négative`);
    if (!obs.unite) errors.push(`${where} : unité absente`);
    if (obs.unite === '%' && obs.valeur > 100) errors.push(`${where} : pourcentage hors 0–100`);
  });

  // Une répartition en % doit totaliser 100 (part « non renseignée » comprise).
  const distributions = new Map<string, number>();
  for (const obs of snapshot.observations) {
    if (obs.unite !== '%' || obs.valeur === null) continue;
    const key = `${obs.indicateur} · ${obs.periode}`;
    distributions.set(key, (distributions.get(key) ?? 0) + obs.valeur);
  }
  for (const [key, total] of distributions) {
    if (total !== 100) errors.push(`Répartition « ${key} » : total ${total} % au lieu de 100 %`);
  }

  // La route atlantique est incluse dans le total des routes.
  for (const period of buildToll(snapshot.observations, snapshot.sources)) {
    if (period.total && period.atlantic && period.atlantic.value > period.total.value) {
      errors.push(`Bilan humain ${period.periode} : route atlantique supérieure au total`);
    }
  }

  // Frontex : années passées complètes, dernière année arrêtée au dernier mois publié.
  const [lastYear, lastMonth] = snapshot.frontex.dernierMois.split('-').map(Number);
  for (const [year, months] of Object.entries(snapshot.frontex.mois)) {
    const expected = Number(year) === lastYear ? lastMonth : 12;
    if (Number(year) > (lastYear ?? 0))
      errors.push(`Frontex ${year} : année après le dernier mois publié`);
    if (months.length !== expected) {
      errors.push(`Frontex ${year} : ${months.length} mois au lieu de ${expected}`);
    }
    if (months.some((m) => !Number.isInteger(m) || m < 0)) {
      errors.push(`Frontex ${year} : valeur mensuelle invalide`);
    }
  }
  if (!ids.has(snapshot.frontex.idSource)) errors.push('Complément Frontex : source inconnue');
  // Décisions éditoriales : un mois réellement publié, un motif, des sources connues.
  for (const flag of snapshot.frontex.statuts ?? []) {
    const [fy, fm] = flag.mois.split('-').map(Number);
    const published = snapshot.frontex.mois[String(fy)];
    if (!published || !fm || fm > published.length) {
      errors.push(`Frontex ${flag.mois} : statut posé sur un mois non publié`);
    }
    if (!['provisoire', 'a_confirmer', 'indisponible'].includes(flag.statut)) {
      errors.push(`Frontex ${flag.mois} : statut inconnu « ${flag.statut} »`);
    }
    if (!flag.motif || !flag.reexamen) {
      errors.push(`Frontex ${flag.mois} : motif ou échéance de réexamen manquant`);
    }
    for (const ref of flag.references) {
      if (!ids.has(ref)) errors.push(`Frontex ${flag.mois} : source « ${ref} » inconnue`);
    }
  }

  // Cartes OIM : les lieux VENTILENT le total du bulletin, ils doivent le retrouver.
  for (const period of snapshot.cartesOIM.periodes) {
    if (!ids.has(period.idSource)) errors.push(`Carte ${period.periode} : source inconnue`);
    const totals: [string, number][] = [
      [IND.departurePersons, sum(period.lieux.map((l) => l.personnes))],
      [IND.departureBoats, sum(period.lieux.map((l) => l.pirogues))],
    ];
    for (const [indicateur, total] of totals) {
      const published = snapshot.observations.find(
        (o) => o.indicateur === indicateur && o.periode === period.periode,
      );
      if (published && published.valeur !== total) {
        errors.push(
          `Carte ${period.periode} : somme des lieux ${total} ≠ total publié ${published.valeur} (${indicateur})`,
        );
      }
    }
    for (const place of period.lieux) {
      if (place.personnes < 0 || place.pirogues < 0) {
        errors.push(`Carte ${period.periode} : valeur négative pour ${place.lieu}`);
      }
      // Un repère suppose une localisation au moins probable, et une source citée.
      const placed = place.placement === 'place';
      if (placed !== (place.confiance !== 'faible')) {
        errors.push(
          `Carte ${period.periode} : placement et confiance incohérents pour ${place.lieu}`,
        );
      }
      if (placed && !place.references?.length) {
        errors.push(`Carte ${period.periode} : ${place.lieu} placé sans source de géolocalisation`);
      }
    }
  }

  return errors;
}

/**
 * Contrôle la bibliothèque documentaire avant publication. `dashboardSource` est
 * le code de la page principale : chaque graphique cité par un organisme doit y
 * exister (une ancre renommée casserait le lien « voir le graphique »).
 */
export function validateMigrationsLibrary(
  library: MigrationsLibrary,
  snapshot: MigrationsSnapshot,
  dashboardSource: string,
): string[] {
  const errors: string[] = [];
  const texts = JSON.stringify(library);
  if (PRIVATE_URL_RE.test(texts)) errors.push('Un lien Drive ou Docs figure dans la bibliothèque');
  if (EMAIL_RE.test(texts)) errors.push('Une adresse e-mail figure dans la bibliothèque');

  const sourceIds = snapshot.sources.map((s) => s.id);
  const documentIds = library.documents.map((d) => d.id);
  if (sourceIds.join() !== documentIds.join()) {
    errors.push(
      'Les documents de la bibliothèque ne correspondent pas aux sources de l’instantané',
    );
  }
  for (const doc of library.documents) {
    if (!/^\d{4}-\d{2}$/.test(doc.tri)) errors.push(`${doc.id} : clé de tri absente (AAAA-MM)`);
    if (!doc.description) errors.push(`${doc.id} : description absente`);
    if (!doc.annees.length) errors.push(`${doc.id} : années couvertes absentes`);
    if (doc.couverture && !doc.recupere)
      errors.push(`${doc.id} : couverture sans document récupéré`);
  }

  const groups = new Set(library.documents.map((d) => d.groupe));
  for (const group of groups) {
    if (!library.organismes.some((o) => o.groupe === group)) {
      errors.push(`Organisme « ${group} » absent du catalogue`);
    }
  }
  for (const org of library.organismes) {
    if (!groups.has(org.groupe)) errors.push(`${org.id} : aucun document rattaché`);
    if (!/^https:\/\//.test(org.site.url)) errors.push(`${org.id} : site officiel absent`);
    for (const figure of org.figures) {
      if (!dashboardSource.includes(`id="${figure.ancre}"`)) {
        errors.push(`${org.id} : graphique « ${figure.ancre} » introuvable sur le tableau de bord`);
      }
    }
  }

  const terms = new Set(library.glossaire.map((g) => g.terme));
  for (const sigle of snapshot.sigles) {
    if (!terms.has(sigle.sigle)) errors.push(`Sigle « ${sigle.sigle} » absent du glossaire`);
  }
  if (new Set(library.glossaire.map((g) => g.id)).size !== library.glossaire.length) {
    errors.push('Deux entrées du glossaire ont le même identifiant');
  }
  return errors;
}
