/**
 * Observatoire des migrations — nationalité publiée → code ISO 3166-1 alpha-2.
 *
 * Sert uniquement à poser un petit drapeau devant une nationalité IDENTIFIÉE.
 * Une catégorie agrégée (« Autres »), une donnée non renseignée ou une
 * nationalité absente de cette table n'a pas de drapeau : `null`.
 * Pour en ajouter une : une ligne ici, et son dessin dans `Migrations/Flag.vue`.
 */
const NATIONALITIES: Record<string, string> = {
  senegalaise: 'SN',
  senegal: 'SN',
  gambienne: 'GM',
  gambie: 'GM',
  guineenne: 'GN',
  guinee: 'GN',
  malienne: 'ML',
  mali: 'ML',
  ivoirienne: 'CI',
  'cote d’ivoire': 'CI',
  "cote d'ivoire": 'CI',
  'bissau-guineenne': 'GW',
  'guinee-bissau': 'GW',
};

const fold = (value: string) => value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** « Sénégalaise » → `SN` ; « Non renseignée », « Autres » → `null`. */
export function countryCodeOf(label: string): string | null {
  return NATIONALITIES[fold(label)] ?? null;
}
