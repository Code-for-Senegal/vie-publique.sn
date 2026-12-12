/**
 * Données de DÉMONSTRATION — uniquement pour les tests et pour l'aperçu local
 * `/migrations?demo=1` (serveur de développement seulement : ce module n'est
 * jamais chargé par la page en production).
 *
 * Tout est FICTIF : aucun nom, aucune photo, aucun fait réel. Les récits imitent
 * le ton et la longueur des vraies fiches pour éprouver la mise en page, et le
 * disent dès leur première ligne. Les noms sont réduits à un prénom courant et
 * une initiale, suivis de « (fiche fictive) » : ils n'empruntent l'identité de
 * personne. Ces fiches passent par les MÊMES adaptateurs que les vraies données
 * (toPublicPortraits / toPublicEvents).
 */

/** Marqueur d'une donnée de travail : ne doit JAMAIS apparaître dans une réponse du serveur. */
export const PRIVATE_MARKER = 'DONNEE-DE-TRAVAIL-NE-PAS-PUBLIER';

const FICTIF = 'Récit fictif, rédigé pour la démonstration : il ne décrit aucune personne réelle.';

interface DemoSheet {
  prenom: string;
  statut: 'disparu' | 'decede' | 'retrouve';
  age: string;
  localite: string;
  departDate: string;
  departLieu: string;
  dernieres: string;
  recit: string;
  chronologie?: string;
  liens?: string;
  evenement?: string;
}

const SHEETS: DemoSheet[] = [
  {
    prenom: 'Modou S.',
    statut: 'disparu',
    age: '27 ans',
    localite: 'Localité fictive du littoral',
    departDate: 'octobre 2024',
    departLieu: 'Plage fictive',
    dernieres: 'novembre 2024',
    recit: `${FICTIF}\n\nPêcheur depuis l’adolescence, il avait repris la pirogue de son oncle après deux saisons sans prises suffisantes. Sa sœur raconte un départ préparé en quelques jours, sans adieux, « pour ne pas inquiéter la maison ».\n\nLe dernier message vocal, envoyé à un ami, parle d’une mer calme et d’une arrivée « dans trois jours ». La famille n’a plus rien reçu depuis. Elle continue d’appeler son numéro chaque vendredi.`,
    chronologie:
      'octobre 2024 | Départ rapporté par la famille.\nnovembre 2024 | Dernier message vocal reçu par un proche.\nfévrier 2025 | Signalement transmis à la rédaction ; aucune nouvelle depuis.',
    liens:
      'publication | Média de démonstration | Publication d’origine (exemple) | https://www.vie-publique.sn/\nvideo | Média de démonstration | Témoignage de la famille (exemple) | https://www.vie-publique.sn/\nreportage | Média de démonstration | Reportage associé (exemple) | https://www.vie-publique.sn/',
    evenement: 'evenement-technique-1',
  },
  {
    prenom: 'Awa D.',
    statut: 'disparu',
    age: '23 ans',
    localite: 'Quartier fictif',
    departDate: 'juillet 2024',
    departLieu: 'Ville fictive',
    dernieres: 'août 2024',
    recit: `${FICTIF}\n\nCouturière, elle économisait depuis deux ans. Sa mère dit n’avoir appris le voyage qu’à l’appel d’une cousine, une semaine plus tard.`,
    chronologie: 'juillet 2024 | Départ rapporté.\naoût 2024 | Dernier contact avec une cousine.',
  },
  {
    prenom: 'Cheikh B.',
    statut: 'decede',
    age: '31 ans',
    localite: 'Village fictif',
    departDate: 'septembre 2024',
    departLieu: 'Plage fictive',
    dernieres: 'septembre 2024',
    recit: `${FICTIF}\n\nSon décès a été confirmé à la famille après l’identification d’un corps. Ses proches ont souhaité que son histoire soit racontée.`,
    liens:
      'article | Média de démonstration | Article complémentaire (exemple) | https://www.vie-publique.sn/',
  },
  {
    prenom: 'Ibrahima N.',
    statut: 'disparu',
    age: 'la vingtaine',
    localite: '',
    departDate: '',
    departLieu: 'Ville fictive',
    dernieres: '2023',
    recit: `${FICTIF}\n\nFiche courte : seules l’année et la ville du départ ont été validées par la famille.`,
  },
  {
    prenom: 'Fatou K.',
    statut: 'retrouve',
    age: '29 ans',
    localite: 'Quartier fictif',
    departDate: 'mars 2025',
    departLieu: 'Ville fictive',
    dernieres: 'mai 2025',
    recit: `${FICTIF}\n\nSans nouvelles pendant sept semaines, elle a pu joindre sa famille depuis un centre d’accueil. La fiche est conservée, à la demande des proches, pour dire que des recherches aboutissent.`,
    chronologie:
      'mars 2025 | Départ rapporté.\navril 2025 | Signalement transmis à la rédaction.\nmai 2025 | Contact rétabli avec la famille.',
  },
  {
    prenom: 'Ousmane T.',
    statut: 'disparu',
    age: '35 ans',
    localite: 'Localité fictive du littoral',
    departDate: 'octobre 2023',
    departLieu: 'Plage fictive',
    dernieres: 'octobre 2023',
    recit: `${FICTIF}\n\nMaçon et père de deux enfants, il est parti avec trois amis du même quartier. Aucun des quatre n’a donné de nouvelles.`,
  },
  {
    prenom: 'Mariama L.',
    statut: 'disparu',
    age: '26 ans',
    localite: 'Village fictif',
    departDate: 'décembre 2024',
    departLieu: 'Ville fictive',
    dernieres: 'janvier 2025',
    recit: `${FICTIF}\n\nÉtudiante, elle avait rejoint un groupe parti d’une autre région. Son frère a transmis le signalement.`,
  },
  {
    prenom: 'Babacar G.',
    statut: 'disparu',
    age: '22 ans',
    localite: 'Quartier fictif',
    departDate: 'juin 2025',
    departLieu: 'Plage fictive',
    dernieres: 'juin 2025',
    recit: `${FICTIF}\n\nApprenti mécanicien. La famille ne connaît ni la date exacte du départ, ni les personnes qui l’accompagnaient.`,
  },
  {
    prenom: 'Aïssatou F.',
    statut: 'disparu',
    age: '30 ans',
    localite: 'Localité fictive du littoral',
    departDate: 'août 2025',
    departLieu: 'Ville fictive',
    dernieres: 'septembre 2025',
    recit: `${FICTIF}\n\nVendeuse au marché, elle est partie avec son mari. Les deux familles cherchent ensemble.`,
  },
];

const sheet = (n: number, data: DemoSheet, extra: Record<string, string> = {}) => ({
  id: `fiche-fictive-${n}`,
  validation: 'publie',
  accord_diffusion: 'oui',
  mineur: 'non',
  suspendu: 'non',
  nom_public: `${data.prenom} (fiche fictive)`,
  statut: data.statut,
  age: data.age,
  localite: data.localite,
  depart_date: data.departDate,
  depart_lieu: data.departLieu,
  dernieres_nouvelles: data.dernieres,
  recit: data.recit,
  chronologie: data.chronologie ?? '',
  photo: '',
  photo_credit: '',
  liens: data.liens ?? '',
  source_titre: '',
  source_url: '',
  mise_a_jour: '2026-12-01',
  evenement_id: data.evenement ?? '',
  // Colonnes de travail : présentes dans le lot brut, absentes de toute sortie publique.
  contact_famille: PRIVATE_MARKER,
  travail_nom_releve: PRIVATE_MARKER,
  ...extra,
});

/**
 * Image FICTIVE (dessin abstrait, aucun visage) pour éprouver le cadre des
 * photographies en démonstration. Elle n'existe que dans ce module de test.
 */
export const demoPhoto = (n: number) => {
  const hue = 190 + ((n * 23) % 40);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><rect width="400" height="500" fill="hsl(${hue} 32% 82%)"/><circle cx="200" cy="205" r="78" fill="hsl(${hue} 30% 68%)"/><path d="M60 500c0-96 62-160 140-160s140 64 140 160z" fill="hsl(${hue} 30% 68%)"/><text x="200" y="476" text-anchor="middle" font-family="sans-serif" font-size="20" fill="hsl(${hue} 40% 26%)">Image fictive</text></svg>`;
  return {
    src: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    credit: 'image fictive de démonstration',
  };
};

export const demoPortraitRows = [
  ...SHEETS.map((data, i) => sheet(i + 1, data)),
  // Fiche NON validée : ne doit apparaître nulle part.
  sheet(20, SHEETS[0]!, { validation: 'a-valider', nom_public: `Brouillon ${PRIVATE_MARKER}` }),
  // Fiche RETIRÉE (suspendue) : ne doit apparaître nulle part.
  sheet(21, SHEETS[1]!, { suspendu: 'oui', nom_public: `Retiree ${PRIVATE_MARKER}` }),
  // Fiche de mineur : jamais publiée.
  sheet(22, SHEETS[2]!, { mineur: 'oui', nom_public: `Mineur ${PRIVATE_MARKER}` }),
];

const source = (n: number) => ({
  titre: `Article de démonstration ${n}`,
  media: 'Média de démonstration',
  url: 'https://www.vie-publique.sn/',
  date: '2026-11-0' + n,
});

export const demoEventRows = [
  {
    id: 'evenement-technique-1',
    validation: 'publie',
    titre: 'Événement fictif 1 : une pirogue portée disparue',
    type: 'Drame en mer',
    resume: 'Résumé de démonstration, sans rapport avec un fait réel.',
    date_fait: '2026-11-02',
    date_maj: '2026-11-05',
    attribution: 'Autorité de démonstration',
    lieu: { nom: 'Joal-Fadiouth', nature: 'depart', cle: 'Joal Fadiouth' },
    chiffres: [
      { cle: 'a-bord', libelle: 'Personnes à bord', valeur: 100, statut: 'provisoire' },
      {
        cle: 'secourus',
        libelle: 'Personnes secourues ou rescapées',
        valeur: 40,
        statut: 'confirme',
      },
      { cle: 'disparus', libelle: 'Personnes sans nouvelles', valeur: null, statut: 'inconnu' },
    ],
    revisions: [
      {
        date: '2026-11-03',
        libelle: 'Personnes à bord',
        valeur: 90,
        source: 'Média de démonstration',
      },
    ],
    sources: [source(1), source(2)],
    a_la_une: true,
    note_interne: PRIVATE_MARKER,
  },
  {
    id: 'evenement-technique-2',
    validation: 'publie',
    titre: 'Événement fictif 2 : dernières nouvelles',
    type: 'Perte de contact',
    resume: 'Résumé de démonstration.',
    date_fait: '2025-08-14',
    lieu: { nom: 'Dakar', nature: 'dernieres-nouvelles', cle: 'Dakar' },
    chiffres: [{ cle: 'a-bord', libelle: 'Personnes à bord', valeur: null, statut: 'inconnu' }],
    sources: [source(3)],
  },
  {
    id: 'evenement-technique-3',
    validation: 'publie',
    titre: 'Événement fictif 3 (sans position publique fiable)',
    resume: 'Résumé de démonstration.',
    date_fait: '2025-03-01',
    lieu: { nom: 'Lieu non placé', nature: 'incident', cle: 'Inconnu' },
    chiffres: [],
    sources: [source(4)],
  },
  // Non validé : ne doit apparaître nulle part.
  {
    id: 'evenement-technique-4',
    validation: 'brouillon',
    titre: `Brouillon ${PRIVATE_MARKER}`,
    date_fait: '2026-01-01',
    lieu: { nom: 'Dakar', nature: 'depart', cle: 'Dakar' },
    sources: [source(5)],
  },
];
