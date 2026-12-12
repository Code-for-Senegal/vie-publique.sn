/**
 * Fiches TECHNIQUES anonymes — uniquement pour les tests et pour l'aperçu local
 * `/migrations?demo=1` (serveur de développement seulement : ce module n'est
 * jamais chargé par la page en production).
 *
 * Aucun nom réel, aucune photo, aucun fait réel : ces fiches servent à vérifier
 * la galerie, la fiche de lecture, la chronologie, la carte des événements et le
 * retrait d'une fiche. Elles passent par les MÊMES adaptateurs que les vraies
 * données (toPublicPortraits / toPublicEvents).
 */

/** Marqueur d'une donnée de travail : ne doit JAMAIS apparaître dans une réponse du serveur. */
export const PRIVATE_MARKER = 'DONNEE-DE-TRAVAIL-NE-PAS-PUBLIER';

const sheet = (n: number, extra: Record<string, string> = {}) => ({
  id: `fiche-technique-${n}`,
  validation: 'publie',
  accord_diffusion: 'oui',
  mineur: 'non',
  suspendu: 'non',
  nom_public: `Fiche technique ${String.fromCharCode(64 + n)}`,
  statut: n % 3 === 0 ? 'decede' : 'disparu',
  dernieres_nouvelles: n % 2 ? '2024' : 'mars 2025',
  localite: n % 2 ? 'Localité de démonstration' : '',
  recit:
    'Texte de démonstration, sans rapport avec une personne réelle. Il occupe la place du récit validé par la famille et sert à vérifier la mise en page de la fiche de lecture.',
  photo: '',
  photo_credit: '',
  source_titre: '',
  source_url: '',
  mise_a_jour: '2026-12-01',
  evenement_id: n === 1 ? 'evenement-technique-1' : '',
  // Colonne de travail : présente dans le lot brut, absente de toute sortie publique.
  contact_famille: PRIVATE_MARKER,
  ...extra,
});

export const demoPortraitRows = [
  sheet(1),
  sheet(2),
  sheet(3),
  sheet(4),
  sheet(5),
  // Fiche NON validée : ne doit apparaître nulle part.
  sheet(6, { validation: 'brouillon', nom_public: `Brouillon ${PRIVATE_MARKER}` }),
  // Fiche RETIRÉE (suspendue) : ne doit apparaître nulle part.
  sheet(7, { suspendu: 'oui', nom_public: `Retiree ${PRIVATE_MARKER}` }),
  // Fiche de mineur : jamais publiée.
  sheet(8, { mineur: 'oui', nom_public: `Mineur ${PRIVATE_MARKER}` }),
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
    titre: 'Événement technique 1',
    resume: 'Résumé de démonstration, sans rapport avec un fait réel.',
    date_fait: '2026-11-02',
    date_maj: '2026-11-05',
    lieu: { nom: 'Joal-Fadiouth', nature: 'depart', cle: 'Joal Fadiouth' },
    chiffres: [
      { libelle: 'Personnes à bord', valeur: 100, statut: 'provisoire' },
      { libelle: 'Personnes secourues', valeur: 40, statut: 'confirme' },
      { libelle: 'Personnes disparues', valeur: null, statut: 'inconnu' },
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
    titre: 'Événement technique 2',
    resume: 'Résumé de démonstration.',
    date_fait: '2025-08-14',
    lieu: { nom: 'Dakar', nature: 'dernieres-nouvelles', cle: 'Dakar' },
    chiffres: [{ libelle: 'Personnes à bord', valeur: null, statut: 'inconnu' }],
    sources: [source(3)],
  },
  {
    id: 'evenement-technique-3',
    validation: 'publie',
    titre: 'Événement technique 3 (sans position publique fiable)',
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
