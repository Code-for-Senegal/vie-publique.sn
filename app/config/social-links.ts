/**
 * Réseaux sociaux officiels de Vie Publique Sénégal — source UNIQUE des liens
 * affichés dans les pieds de page (site principal, Observatoire des migrations).
 */
export interface SocialLink {
  label: string;
  to: string;
  icon: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  {
    label: 'Linkedin',
    to: 'https://www.linkedin.com/company/vie-publique-sn',
    icon: 'i-simple-icons-linkedin',
  },
  {
    label: 'Twitter',
    to: 'https://twitter.com/ViePubliqueSN',
    icon: 'i-simple-icons-x',
  },
  {
    label: 'Facebook',
    to: 'https://www.facebook.com/ViePubliqueSenegal',
    icon: 'i-simple-icons-facebook',
  },
];
