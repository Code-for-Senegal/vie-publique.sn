/**
 * Types de « L'Observatoire des migrations » (`/migrations`).
 * Doc : `docs/modules/migrations/observatoire-migrations.md`.
 */

/** Une source de données de l'Observatoire, avec ce qu'elle compte et ses limites. */
export interface MigrationsSource {
  id: 'interieur-espagne' | 'oim' | 'cilmi' | 'caminando-fronteras';
  /** Nom de l'organisme. */
  name: string;
  /** Ce que la source compte. */
  measures: string;
  /** Ce que la source ne permet pas de dire. */
  limits: string;
}

/** Arrivées d'une année COMPLÈTE aux îles Canaries. */
export interface MigrationsArrivalsYear {
  year: number;
  persons: number;
  boats: number;
}

/** Cumul partiel (du 1er janvier à une date donnée) — ne se compare qu'à la même période. */
export interface MigrationsArrivalsCumulative {
  year: number;
  persons: number;
  boats: number;
  /** Données non consolidées. */
  provisional: boolean;
}

/** Une ligne d'une répartition (zone de départ, nationalité, sexe, âge…). */
export interface MigrationsBreakdownItem {
  label: string;
  value: number;
  /** Modalité « non renseigné » : affichée en gris, à part des modalités connues. */
  unknown?: boolean;
}

/** Un bilan publié par une ONG, sur SA propre période (non comparable aux autres). */
export interface MigrationsHumanTollEntry {
  /** Période couverte par la publication, telle que la source la donne. */
  period: string;
  /** Personnes mortes ou disparues recensées. */
  victims: number;
  /** Titre de la publication. */
  publication: string;
}

export interface MigrationsData {
  /** `true` tant que les chiffres sont fictifs : pilote le bandeau et les mentions. */
  simulated: boolean;
  sources: MigrationsSource[];
  arrivals: {
    years: MigrationsArrivalsYear[];
    /** Libellé de la date d'arrêt du cumul partiel (ex. « 30 novembre »). */
    cumulativeAsOf: string;
    cumulative: MigrationsArrivalsCumulative[];
  };
  departures: {
    /** Période d'observation des points focaux. */
    period: string;
    boats: number;
    persons: number;
    zones: MigrationsBreakdownItem[];
    /** Parts en % des personnes à bord. */
    nationalities: MigrationsBreakdownItem[];
    sex: MigrationsBreakdownItem[];
    age: MigrationsBreakdownItem[];
    /** CILMI : ressortissants sénégalais arrivés aux Canaries (autre population). */
    cilmi: { year: number; senegaleseArrivals: number };
  };
  humanToll: MigrationsHumanTollEntry[];
}
