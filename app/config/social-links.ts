/**
 * Réseaux sociaux officiels de Vie Publique Sénégal — source UNIQUE des liens
 * affichés dans les pieds de page (site principal, Observatoire des migrations).
 *
 * Mêmes adresses que la section « social » de `server/data/liens.json` (page
 * `/liens`) : un test vérifie que les deux restent alignées. N'ajouter un compte
 * que s'il y figure déjà — ne jamais deviner une adresse.
 */
export interface SocialLink {
  id: string;
  label: string;
  to: string;
  icon: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'facebook',
    label: 'Facebook',
    to: 'https://www.facebook.com/ViePubliqueSenegal',
    icon: 'i-simple-icons-facebook',
  },
  {
    id: 'x',
    label: 'X',
    to: 'https://x.com/ViePubliqueSN',
    icon: 'i-simple-icons-x',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    to: 'https://www.instagram.com/viepubliquesn',
    icon: 'i-simple-icons-instagram',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    to: 'https://www.youtube.com/@ViePubliqueSenegal',
    icon: 'i-simple-icons-youtube',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    to: 'https://www.tiktok.com/@viepubliquesenegal',
    icon: 'i-simple-icons-tiktok',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    to: 'https://www.linkedin.com/company/vie-publique-sn',
    icon: 'i-simple-icons-linkedin',
  },
];

/** Pied de page du site principal : sélection historique, dans son ordre d'origine. */
export const MAIN_FOOTER_SOCIAL_LINKS: SocialLink[] = ['linkedin', 'x', 'facebook'].map(
  (id) => SOCIAL_LINKS.find((link) => link.id === id)!,
);
