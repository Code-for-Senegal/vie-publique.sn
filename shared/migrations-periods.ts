/**
 * Observatoire des migrations — périodes statistiques : lecture et affichage.
 *
 * Module PUR, point unique de mise en forme des périodes de la section. Il ne
 * change aucune donnée : le libellé d'origine (`raw`) reste dans le JSON, les
 * tableaux, les exports CSV et la bibliothèque. Seule la PRÉSENTATION varie :
 *
 *   court          « 2025 »                                (bilan annuel)
 *   intermédiaire  « Janv. – mai 2026 »                     (cumul, bulletin)
 *   détaillé       « Du 1er janvier au 31 mai 2026 »        (bornes exactes)
 *
 * Règle centrale : une période n'est « annuelle » que si la PUBLICATION l'est
 * (métadonnée de la source). Elle n'est jamais déduite du seul fait qu'elle se
 * termine en décembre. Un bilan annuel arrêté avant le 31 décembre s'affiche par
 * son année de référence, sans être qualifié d'année civile complète.
 */

/** Nature de la publication dont vient la valeur. */
export type StatPublicationType = 'annuel' | 'intermediaire' | 'bulletin' | 'mensuel';
export type StatPeriodFormat = 'court' | 'intermediaire' | 'detaille';

/** Ce que la source dit d'elle-même (complément éditorial de chaque source). */
export interface StatPeriodMeta {
  typePublication?: StatPublicationType | null;
  /** Année de référence du rapport, quand il en porte une. */
  anneeReference?: number | null;
  provisoire?: boolean | null;
}

export interface StatPeriod {
  /** Libellé d'origine, tel que consigné dans les données. Jamais modifié. */
  raw: string;
  /** Année de référence (rapport annuel) ou année de fin de la période. */
  referenceYear: number | null;
  publication: StatPublicationType;
  /** Bornes exactes (AAAA-MM-JJ) ; `null` quand le libellé ne les donne pas. */
  start: string | null;
  end: string | null;
  provisional: boolean;
  /** Du 1er janvier au 31 décembre de la même année. */
  calendarYear: boolean;
}

const MONTHS = [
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
const ABBR = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
/** Intitulés de bulletin : le mois d'avril s'y écrit en entier (« Avril – mai 2026 »). */
const BULLETIN_ABBR = ABBR.map((abbr, i) => (i === 3 ? 'avril' : abbr));

const fold = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\.$/, '');
/** « déc. », « Décembre », « avr » → indice du mois (0-11), ou -1. */
export function monthIndex(name: string): number {
  const key = fold(name.trim());
  if (!key) return -1;
  return MONTHS.findIndex((month, i) => fold(month) === key || fold(ABBR[i]!) === key);
}

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;
const lastDay = (year: number, month: number) =>
  new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
const parts = (date: string) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return { y, m: m - 1, d };
};
const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const dayLabel = (day: number) => (day === 1 ? '1er' : String(day));

/**
 * Lit un libellé de période des données. Formes reconnues :
 *   « 2025 · année complète »   « 2025 »
 *   « 1er janv.–15 déc. 2024 » (cumul borné par deux jours)
 *   « Avril–mai 2026 »   « Déc. 2025–janv. 2026 » (mois entiers)
 * Tout autre libellé est gardé tel quel, sans borne.
 */
export function parseStatPeriod(raw: string, meta: StatPeriodMeta = {}): StatPeriod {
  const text = raw.trim();
  let start: string | null = null;
  let end: string | null = null;
  let year: number | null = null;
  let guess: StatPublicationType = 'intermediaire';
  let bareYear = false;

  const full = text.match(/^(20\d{2}) · année complète$/);
  const bare = text.match(/^(20\d{2})$/);
  const days = text.match(/^(1er|\d{1,2}) (\S+?)\s*–\s*(\d{1,2}) (\S+) (20\d{2})$/);
  const months = text.match(/^(\S+?)(?: (20\d{2}))?\s*–\s*(\S+) (20\d{2})$/);

  if (full) {
    year = Number(full[1]);
    start = iso(year, 0, 1);
    end = iso(year, 11, 31);
    guess = 'annuel';
  } else if (bare) {
    // Une année seule : la source ne donne pas de bornes, on n'en invente pas.
    year = Number(bare[1]);
    bareYear = true;
    guess = 'annuel';
  } else if (days && monthIndex(days[2]!) >= 0 && monthIndex(days[4]!) >= 0) {
    year = Number(days[5]);
    start = iso(year, monthIndex(days[2]!), days[1] === '1er' ? 1 : Number(days[1]));
    end = iso(year, monthIndex(days[4]!), Number(days[3]));
  } else if (months && monthIndex(months[1]!) >= 0 && monthIndex(months[3]!) >= 0) {
    year = Number(months[4]);
    const from = monthIndex(months[1]!);
    const to = monthIndex(months[3]!);
    start = iso(months[2] ? Number(months[2]) : year, from, 1);
    end = iso(year, to, lastDay(year, to));
    guess = 'bulletin';
  } else {
    const all = text.match(/\b(20\d{2})\b/g);
    year = all ? Number(all[all.length - 1]) : null;
  }

  // « Annuel » ne vient que de la publication (ou d'un libellé qui le dit lui-même) :
  // jamais d'une période qui se trouve finir en décembre.
  const declared = meta.typePublication ?? null;
  const reference = meta.anneeReference ?? null;
  let publication: StatPublicationType = declared ?? guess;
  if (declared === 'annuel' && !full && !bareYear) {
    const sameYear = !!start && !!end && parts(start).y === parts(end).y;
    // Rapport annuel : la période doit tenir dans son année de référence.
    if (!sameYear || (reference !== null && reference !== year)) publication = guess;
  }
  if (declared && declared !== 'annuel' && (full || bareYear)) publication = 'annuel';

  return {
    raw,
    referenceYear:
      publication === 'annuel' && reference !== null && !full && !bareYear ? reference : year,
    publication,
    start,
    end,
    provisional: meta.provisoire === true,
    calendarYear:
      !!start &&
      !!end &&
      parts(start).y === parts(end).y &&
      start.endsWith('-01-01') &&
      end.endsWith('-12-31'),
  };
}

/** La période ne couvre que des mois entiers (du 1er au dernier jour). */
function wholeMonths(period: StatPeriod): boolean {
  if (!period.start || !period.end) return false;
  const a = parts(period.start);
  const b = parts(period.end);
  return a.d === 1 && b.d === lastDay(b.y, b.m);
}

/**
 * Met une période en forme. `court` réduit un bilan annuel à son année ; les
 * périodes partielles gardent toujours leurs mois, quel que soit le format.
 */
export function formatStatPeriod(period: StatPeriod, format: StatPeriodFormat = 'court'): string {
  const { start, end, referenceYear } = period;
  if (format !== 'detaille' && period.publication === 'annuel' && referenceYear !== null) {
    return String(referenceYear);
  }
  if (!start || !end) {
    return period.publication === 'annuel' && referenceYear !== null
      ? String(referenceYear)
      : period.raw;
  }
  const a = parts(start);
  const b = parts(end);
  const sameYear = a.y === b.y;

  if (format === 'detaille') {
    const from = `${dayLabel(a.d)} ${MONTHS[a.m]}${sameYear ? '' : ` ${a.y}`}`;
    return `Du ${from} au ${dayLabel(b.d)} ${MONTHS[b.m]} ${b.y}`;
  }
  const abbr = period.publication === 'bulletin' ? BULLETIN_ABBR : ABBR;
  if (wholeMonths(period)) {
    const from = `${abbr[a.m]}${sameYear ? '' : ` ${a.y}`}`;
    return a.m === b.m && sameYear
      ? `${cap(abbr[a.m]!)} ${b.y}`
      : `${cap(from)} – ${abbr[b.m]} ${b.y}`;
  }
  // Une borne qui tombe en cours de mois compte : les jours restent visibles.
  const from = `${dayLabel(a.d)} ${ABBR[a.m]}${sameYear ? '' : ` ${a.y}`}`;
  return `${from} – ${dayLabel(b.d)} ${ABBR[b.m]} ${b.y}`;
}

/**
 * « Bilan annuel 2025 » : dit qu'il s'agit de l'année de référence d'un rapport,
 * sans l'appeler année civile. Pour toute autre période, le format intermédiaire.
 */
export function annualReportLabel(period: StatPeriod): string {
  return period.publication === 'annuel' && period.referenceYear !== null
    ? `Bilan annuel ${period.referenceYear}`
    : formatStatPeriod(period, 'intermediaire');
}

/** Bilan annuel dont la collecte s'arrête avant le 31 décembre. */
export function stopsBeforeYearEnd(period: StatPeriod): boolean {
  return period.publication === 'annuel' && !!period.end && !period.end.endsWith('-12-31');
}

/**
 * Précision à afficher près d'un comparatif annuel dont les périodes diffèrent :
 * « Les bilans 2024 et 2025 sont arrêtés au 15 décembre. » — `null` si toutes les
 * périodes couvrent la même étendue.
 */
export function yearEndCaveat(periods: StatPeriod[]): string | null {
  const early = periods.filter(stopsBeforeYearEnd);
  if (!early.length) return null;
  const years = early.map((p) => String(p.referenceYear));
  const list = years.length > 1 ? `${years.slice(0, -1).join(', ')} et ${years.at(-1)}` : years[0]!;
  const stops = [...new Set(early.map((p) => p.end!.slice(5)))];
  const many = early.length > 1;
  if (stops.length === 1) {
    const { m, d } = parts(early[0]!.end!);
    return `${many ? 'Les bilans' : 'Le bilan'} ${list} ${many ? 'sont arrêtés' : 'est arrêté'} au ${dayLabel(d)} ${MONTHS[m]}.`;
  }
  return `Les bilans ${list} sont arrêtés avant le 31 décembre.`;
}

/** Raccourci d'affichage : libellé des données → « Janv. – mai 2026 », « 2025 ». */
export function shortStatPeriod(raw: string, meta: StatPeriodMeta = {}): string {
  return formatStatPeriod(parseStatPeriod(raw, meta), 'intermediaire');
}

/**
 * Période en mois écrits en entier, pour un intitulé : « Janvier – mai 2026 ».
 * Un bilan annuel donne son année ; une borne en cours de mois, le format détaillé.
 */
export function monthRangeLabel(period: StatPeriod): string {
  if (period.publication === 'annuel' && period.referenceYear !== null) {
    return String(period.referenceYear);
  }
  if (!period.start || !period.end || !wholeMonths(period)) {
    return formatStatPeriod(period, 'detaille');
  }
  const a = parts(period.start);
  const b = parts(period.end);
  const sameYear = a.y === b.y;
  if (a.m === b.m && sameYear) return `${cap(MONTHS[a.m]!)} ${b.y}`;
  return `${cap(MONTHS[a.m]!)}${sameYear ? '' : ` ${a.y}`} – ${MONTHS[b.m]} ${b.y}`;
}

/**
 * Statut d'un bilan, en clair : « Bilan annuel 2025 », « Bilan provisoire »,
 * « Bilan intermédiaire ». Une période partielle n'est jamais dite annuelle.
 */
export function reportStatusLabel(period: StatPeriod): string {
  if (period.publication === 'annuel' && period.referenceYear !== null) {
    return `Bilan annuel ${period.referenceYear}`;
  }
  return period.provisional ? 'Bilan provisoire' : 'Bilan intermédiaire';
}

/** Dernier jour couvert, pour classer des bilans par fraîcheur (AAAA-MM-JJ). */
export function coverageEnd(period: StatPeriod): string {
  return period.end ?? (period.referenceYear !== null ? `${period.referenceYear}-12-31` : '');
}
