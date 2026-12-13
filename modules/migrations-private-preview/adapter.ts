/**
 * Prévisualisation PRIVÉE des portraits en cours de validation — lecture du
 * dossier de travail HORS dépôt (fichier de relecture + inventaire des médias).
 *
 * Fonctions pures : aucune écriture, aucun appel réseau, aucun statut modifié.
 * Utilisées par `./index.ts`, module qui n'agit que sur le
 * serveur de développement lancé par `npm run migrations:preview-private`.
 *
 * Ce qui est montré : uniquement ce que le fichier de relecture contient. Aucun
 * récit n'est rédigé, aucune situation n'est déduite (« à vérifier » partout).
 * Ce qui est écarté :
 *   - les fiches de mineurs, sans nom, ou dont le repère mentionne un enfant ;
 *   - les fiches signalées pour un éventuel retrait ;
 *   - toute photographie dont le rattachement n'est pas « explicite » dans
 *     l'inventaire, et celles des fiches d'homonymes à distinguer.
 */
import { slugify } from '../../shared/migrations-editorial';
import type { MigrationsPortrait, MigrationsPortraitLink } from '../../types/migrations';

type Row = Record<string, unknown>;

/** Préfixe des adresses servies par le module (jamais par le site public). */
export const PRIVATE_PREVIEW_BASE = '/__migrations-prive';
/** Seuls ces fichiers peuvent être servis : `<ID interne>-<n>.jpg`. */
export const PRIVATE_MEDIA_RE = /^[A-Z]{2,5}-\d{1,4}-\d{1,2}\.jpe?g$/;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const pick = (row: Row, start: string) => {
  const key = Object.keys(row).find((name) => name.trim().toLowerCase().startsWith(start));
  return key ? text(row[key]) : '';
};
/** « 28/10/2023 » → « 2023-10-28 » ; autre chose → null. */
const isoDate = (value: string) => {
  const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]!.padStart(2, '0')}-${match[1]!.padStart(2, '0')}` : null;
};
const frDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

export interface PrivatePreview {
  portraits: MigrationsPortrait[];
  /** Décompte des fiches écartées, par motif (pour le bandeau de relecture). */
  ecartees: { mineur: number; retrait: number };
  total: number;
}

export function toPrivatePreview(sheet: Row[], inventory: Row[]): PrivatePreview {
  const portraits: MigrationsPortrait[] = [];
  const ecartees = { mineur: 0, retrait: 0 };
  const slugs = new Set<string>();

  for (const row of sheet) {
    const id = pick(row, 'id');
    if (!id) continue;
    const name = pick(row, 'nom');
    const age = pick(row, 'âge') || pick(row, 'age');
    const years = /^\d+$/.test(age) ? Number(age) : null;
    const repere = pick(row, 'repère');
    const controle = pick(row, 'contrôle');

    if (
      !name ||
      (years !== null && years < 18) ||
      /mineur|enfant|bébé|fillette|nourrisson/i.test(`${repere} ${controle}`)
    ) {
      ecartees.mineur++;
      continue;
    }
    if (/retrait demandé|priorité un éventuel retrait/i.test(controle)) {
      ecartees.retrait++;
      continue;
    }

    const mine = inventory.filter((line) => text(line.id_interne) === id);
    // Photo : rattachement explicite seulement, jamais pour des homonymes à distinguer.
    const homonym = /homonyme/i.test(`${repere} ${controle}`);
    const media = homonym
      ? undefined
      : mine.find(
          (line) =>
            text(line.correspondance).toLowerCase() === 'explicite' &&
            PRIVATE_MEDIA_RE.test(text(line.fichier_local).replace(/^medias\//, '')),
        );

    // Liens : publications d'origine (jamais un miroir), puis source complémentaire.
    const liens: MigrationsPortraitLink[] = [];
    const seen = new Set<string>();
    const published = isoDate(pick(row, 'date de publication'));
    const addLink = (url: string) => {
      const host = hostOf(url);
      // Une même publication peut être citée sous deux écritures : une seule entrée.
      const key =
        url.match(/\/status\/(\d+)/)?.[1] ?? url.replace(/[?#].*$/, '').replace(/\/$/, '');
      if (!/^https:\/\//.test(url) || !host || seen.has(key) || /teapawt/i.test(host)) return;
      seen.add(key);
      const social = host === 'x.com' || host === 'twitter.com';
      liens.push({
        type: social ? 'publication' : 'article',
        media: social ? 'Ayoba Faye sur X' : host,
        titre: social
          ? `Publication d’origine${published ? ` du ${frDate(published)}` : ''}`
          : `Article sur ${host}`,
        url,
      });
    };
    for (const line of mine) addLink(text(line.publication_originale));
    addLink(pick(row, 'publication'));
    addLink(pick(row, 'source compl'));

    const lastContact = isoDate(pick(row, 'dernier contact'));
    const year = (lastContact ?? published)?.slice(0, 4);
    let slug = slugify(name) || slugify(id);
    if (slugs.has(slug)) slug = `${slug}-${slugify(id)}`;
    slugs.add(slug);

    portraits.push({
      id,
      slug,
      nomPublic: name,
      statut: 'a-verifier',
      age: years !== null ? `${years} ans` : age || null,
      dernieresNouvelles: lastContact ? frDate(lastContact) : '',
      signalement: null,
      annee: year ? Number(year) : null,
      localite: null,
      departDate: null,
      departLieu: pick(row, 'départ') || null,
      // Aucun récit n'est rédigé ici : la fiche n'affiche que les éléments relevés.
      recit: '',
      chronologie:
        published && repere ? [{ date: `Publication du ${frDate(published)}`, texte: repere }] : [],
      photo: media
        ? {
            src: `${PRIVATE_PREVIEW_BASE}/medias/${text(media.fichier_local).replace(/^medias\//, '')}`,
            credit: text(media.credit) || 'Crédit à établir',
          }
        : null,
      liens,
      sourcePublique: null,
      miseAJour: isoDate(pick(row, 'revue')) ?? '',
      evenementId: null,
    });
  }

  // Les fiches avec photographie d'abord, puis les plus récentes.
  portraits.sort(
    (a, b) => Number(!!b.photo) - Number(!!a.photo) || (b.annee ?? 0) - (a.annee ?? 0),
  );
  return { portraits, ecartees, total: sheet.length };
}
