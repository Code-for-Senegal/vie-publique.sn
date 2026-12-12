import type { MigrationsData } from '~~/types/migrations';

/**
 * Données de « L'Observatoire des migrations ».
 *
 * ⚠️ MAQUETTE — TOUS LES CHIFFRES CI-DESSOUS SONT FICTIFS. Ils servent à mettre
 * au point la mise en page et les graphiques ; aucun ne provient des organismes
 * cités. `simulated: true` affiche le bandeau « données simulées » du layout et
 * la mention portée par chaque figure.
 *
 * Quand les sources réelles seront branchées : remplacer ce retour par un
 * `useAsyncData` + `$fetch('/api/migrations/…')`, passer `simulated` à `false`,
 * et seulement alors lever le `noindex` (voir docs/modules/migrations/).
 */
const DATA: MigrationsData = {
  simulated: true,

  sources: [
    {
      id: 'interieur-espagne',
      name: 'Ministère espagnol de l’Intérieur',
      measures:
        'Les personnes et les embarcations arrivées par la mer aux îles Canaries, toutes nationalités confondues.',
      limits: 'Ne dit rien du pays de départ, ni des personnes qui ne sont jamais arrivées.',
    },
    {
      id: 'oim',
      name: 'OIM — points focaux au Sénégal',
      measures: 'Les départs d’embarcations signalés et le profil des personnes à bord.',
      limits:
        'Observations non exhaustives, qui ne correspondent pas aux arrivées. Une part importante des nationalités n’est pas renseignée.',
    },
    {
      id: 'cilmi',
      name: 'CILMI',
      measures:
        'Les ressortissants sénégalais arrivés aux Canaries, quel que soit leur point de départ.',
      limits: 'Une autre population que celle des départs observés au Sénégal.',
    },
    {
      id: 'caminando-fronteras',
      name: 'Caminando Fronteras',
      measures:
        'Les personnes mortes ou disparues sur les routes vers l’Espagne, notamment à partir des alertes et des familles.',
      limits:
        'Comptage distinct des statistiques officielles ; les périodes varient d’une publication à l’autre.',
    },
  ],

  arrivals: {
    years: [
      { year: 2020, persons: 21400, boats: 690 },
      { year: 2021, persons: 20900, boats: 540 },
      { year: 2022, persons: 14800, boats: 340 },
      { year: 2023, persons: 37600, boats: 590 },
      { year: 2024, persons: 44200, boats: 660 },
      { year: 2025, persons: 17300, boats: 290 },
    ],
    cumulativeAsOf: '30 novembre',
    cumulative: [
      { year: 2025, persons: 15900, boats: 262, provisional: false },
      { year: 2026, persons: 12400, boats: 211, provisional: true },
    ],
  },

  departures: {
    period: 'janvier – novembre 2026',
    boats: 148,
    persons: 9850,
    zones: [
      { label: 'Mbour', value: 2640 },
      { label: 'Saint-Louis', value: 2180 },
      { label: 'Dakar et banlieue', value: 1720 },
      { label: 'Kafountine', value: 1430 },
      { label: 'Joal-Fadiouth', value: 980 },
      { label: 'Kayar', value: 900 },
    ],
    nationalities: [
      { label: 'Sénégal', value: 41 },
      { label: 'Gambie', value: 9 },
      { label: 'Guinée', value: 7 },
      { label: 'Mali', value: 6 },
      { label: 'Autres nationalités', value: 3 },
      { label: 'Non renseignée', value: 34, unknown: true },
    ],
    sex: [
      { label: 'Hommes', value: 88 },
      { label: 'Femmes', value: 8 },
      { label: 'Non renseigné', value: 4, unknown: true },
    ],
    age: [
      { label: 'Moins de 18 ans', value: 7 },
      { label: '18 – 24 ans', value: 38 },
      { label: '25 – 34 ans', value: 36 },
      { label: '35 ans et plus', value: 9 },
      { label: 'Non renseigné', value: 10, unknown: true },
    ],
    cilmi: { year: 2025, senegaleseArrivals: 6200 },
  },

  humanToll: [
    {
      period: 'Janvier – décembre 2024',
      victims: 8700,
      publication: 'Bilan annuel 2024',
    },
    {
      period: 'Janvier – mai 2025',
      victims: 1650,
      publication: 'Bilan intermédiaire 2025',
    },
    {
      period: 'Janvier – décembre 2025',
      victims: 2900,
      publication: 'Bilan annuel 2025',
    },
  ],
};

export function useMigrationsData(): MigrationsData {
  return DATA;
}
