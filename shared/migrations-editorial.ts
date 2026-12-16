/**
 * Observatoire des migrations — adaptateurs des contenus éditoriaux (événements,
 * portraits). Module PUR, partagé par la page, les scripts d'import et les tests.
 *
 * Règle unique : LISTE BLANCHE. Une fiche brute peut contenir n'importe quelle
 * colonne de travail ; seuls les champs publics nommés ici sont recopiés, et
 * seulement pour une fiche expressément validée. Tout le reste est ignoré.
 */
import type {
  MigrationsEvent,
  MigrationsEventFigure,
  MigrationsEventPhoto,
  MigrationsEventRevision,
  MigrationsEventSource,
  MigrationsEventVideo,
  MigrationsFigureStatus,
  MigrationsPlaceNature,
  MigrationsPortrait,
  MigrationsFeaturedChoice,
  MigrationsFeaturedPortrait,
  MigrationsPortraitCard,
  MigrationsPortraitLink,
  MigrationsPortraitLinkType,
  MigrationsPortraitSituation,
  MigrationsPortraitStatus,
} from '../types/migrations';

type Raw = Record<string, unknown>;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const textOrNull = (value: unknown): string | null => text(value) || null;
const yes = (value: unknown): boolean => /^(oui|true|1)$/i.test(text(value));
const httpsOrNull = (value: unknown): string | null => {
  const url = text(value);
  if (!/^https:\/\//.test(url)) return null;
  // Un lien de travail (Drive, Docs) n'est jamais une source publique.
  return /drive\.google|docs\.google/.test(url) ? null : url;
};
const numberOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** Valeur de `validation` qui autorise la publication. Toute autre valeur = non publié. */
export const PUBLISHED = 'publie';
/** Fiche en cours de rédaction : prévisualisable en développement, jamais publiée. */
export const DRAFT = 'brouillon';

// ─── Portraits ───────────────────────────────────────────────────────────────

/**
 * Situation, en clair. Une disparition n'est pas un décès ; « contact rétabli » =
 * la personne a été retrouvée ou a pu joindre ses proches. « Signalé sans
 * nouvelles » reprend un signalement DATÉ sans rien affirmer de la situation
 * d'aujourd'hui : il s'affiche toujours avec son mois (`signalement`).
 */
export const PORTRAIT_STATUS: Record<MigrationsPortraitStatus, string> = {
  disparu: 'Sans nouvelles',
  decede: 'Décès confirmé',
  retrouve: 'Contact rétabli',
  signale: 'Signalé sans nouvelles',
};
const PORTRAIT_STATUSES = Object.keys(PORTRAIT_STATUS) as MigrationsPortraitStatus[];
/**
 * Libellés d'affichage. `a-verifier` n'existe que dans la prévisualisation privée
 * locale : `toPublicPortraits` ne l'accepte jamais.
 */
export const PORTRAIT_SITUATION: Record<MigrationsPortraitSituation, string> = {
  ...PORTRAIT_STATUS,
  'a-verifier': 'Situation à vérifier',
};
const LINK_TYPES: MigrationsPortraitLinkType[] = ['publication', 'reportage', 'article', 'video'];

/** « Prénom Nom » → « prenom-nom » (ASCII, minuscules, tirets). */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Cellule multi-lignes « a | b | c » → tableau de cellules par ligne. */
const lines = (value: unknown): string[][] =>
  text(value)
    .split(/\r?\n|\s*\|\|\s*/)
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .filter((cells) => cells.some(Boolean));

/**
 * Fiches publiables d'un lot brut. Une fiche est écartée si elle n'est pas
 * validée, si l'accord de diffusion n'est pas acquis, si elle est suspendue, si
 * elle concerne une personne mineure, ou s'il lui manque un champ public requis.
 * Le récit est facultatif : sans récit, la fiche ne montre que les faits validés.
 */
export function toPublicPortraits(rows: Raw[]): MigrationsPortrait[] {
  const out: MigrationsPortrait[] = [];
  const seen = new Set<string>();
  const slugs = new Set<string>();
  for (const row of rows) {
    const id = text(row.id);
    if (!id || seen.has(id)) continue;
    if (text(row.validation).toLowerCase() !== PUBLISHED) continue;
    if (!yes(row.accord_diffusion)) continue;
    if (yes(row.suspendu)) continue;
    // Pas de fiche identifiable de mineur : champ vide ou autre que « non » = écartée.
    if (text(row.mineur).toLowerCase() !== 'non') continue;

    const nomPublic = text(row.nom_public);
    const statut = text(row.statut).toLowerCase() as MigrationsPortraitStatus;
    const recit = text(row.recit);
    const dernieresNouvelles = text(row.dernieres_nouvelles);
    const miseAJour = text(row.mise_a_jour);
    const signalement = text(row.signalement);
    if (!nomPublic || !miseAJour) continue;
    if (!PORTRAIT_STATUSES.includes(statut)) continue;
    // Un signalement se date par son mois ; une situation vérifiée, par les dernières nouvelles.
    if (statut === 'signale' ? !signalement : !dernieresNouvelles) continue;

    const photoSrc = text(row.photo);
    const photoCredit = text(row.photo_credit);
    const sourceUrl = httpsOrNull(row.source_url);
    const year = (dernieresNouvelles || signalement).match(/\b(19|20)\d{2}\b/);

    // Adresse stable : celle du lot si elle est fournie, sinon le nom ; l'identifiant
    // lève les homonymies.
    let slug = slugify(text(row.slug) || nomPublic) || slugify(id);
    if (slugs.has(slug)) slug = `${slug}-${slugify(id)}`;
    slugs.add(slug);

    seen.add(id);
    out.push({
      id,
      slug,
      nomPublic,
      statut,
      age: textOrNull(row.age),
      dernieresNouvelles,
      signalement: signalement || null,
      annee: year ? Number(year[0]) : null,
      localite: textOrNull(row.localite),
      departDate: textOrNull(row.depart_date),
      departLieu: textOrNull(row.depart_lieu),
      recit,
      chronologie: lines(row.chronologie)
        .filter((cells) => cells[0] && cells[1])
        .map((cells) => ({ date: cells[0]!, texte: cells.slice(1).join(' | ') })),
      // Une photo sans crédit n'est pas publiée.
      photo:
        photoSrc && photoCredit && /^[\w.-]+\.(jpe?g|png|webp)$/i.test(photoSrc)
          ? { src: `/migrations-media/portraits/${photoSrc}`, credit: photoCredit }
          : null,
      liens: lines(row.liens)
        .map((cells): MigrationsPortraitLink | null => {
          const type = (cells[0] ?? '').toLowerCase() as MigrationsPortraitLinkType;
          const url = httpsOrNull(cells[3]);
          return LINK_TYPES.includes(type) && cells[2] && url
            ? { type, media: cells[1] || null, titre: cells[2], url }
            : null;
        })
        .filter((link): link is MigrationsPortraitLink => link !== null),
      sourcePublique:
        sourceUrl && text(row.source_titre)
          ? { titre: text(row.source_titre), url: sourceUrl }
          : null,
      miseAJour,
      evenementId: textOrNull(row.evenement_id),
    });
  }
  return out;
}

/** Colonnes PUBLIQUES du lot de portraits, dans l'ordre du modèle CSV. */
/**
 * Carte d'un portrait (galerie, annuaire, renvois) : liste blanche des champs
 * courts. Le récit, la chronologie et les liens restent dans la fiche.
 */
export function toPortraitCard(portrait: MigrationsPortrait): MigrationsPortraitCard {
  return {
    id: portrait.id,
    slug: portrait.slug,
    nomPublic: portrait.nomPublic,
    statut: portrait.statut,
    age: portrait.age,
    dernieresNouvelles: portrait.dernieresNouvelles,
    signalement: portrait.signalement,
    annee: portrait.annee,
    localite: portrait.localite,
    departLieu: portrait.departLieu,
    photo: portrait.photo,
    evenementId: portrait.evenementId,
  };
}

/** Nombre maximal de portraits présentés sur le tableau de bord. */
export const PORTRAITS_ON_DASHBOARD = 4;

/** Âge affichable sous une vignette : seulement la forme courte « 35 ans ». */
export const compactAge = (age: string | null): string | null =>
  age && /^\d{1,3} ans$/.test(age) ? age : null;

/** Photographies de la section : chacune a une vignette de 360 px (`<slug>-360.jpg`). */
const PORTRAIT_PHOTO = /^(\/migrations-media\/portraits\/[^/]+)\.jpg$/;

/**
 * Bandeau des visages : les portraits choisis par la rédaction, dans son ordre, parmi les
 * seules cartes publiées qui ont une photographie. Un choix qui n'est plus publié est
 * remplacé par le premier portrait publié restant. Le prénom n'est jamais déduit du nom :
 * sans prénom saisi, le nom public complet est affiché.
 */
export function pickFeaturedPortraits(
  cards: MigrationsPortraitCard[],
  choices: MigrationsFeaturedChoice[],
  count = PORTRAITS_ON_DASHBOARD,
): MigrationsFeaturedPortrait[] {
  const withPhoto = cards.filter((card) => card.photo);
  const chosen = choices
    .map((choice) => ({ choice, card: withPhoto.find((card) => card.slug === choice.slug) }))
    .filter((entry): entry is { choice: MigrationsFeaturedChoice; card: MigrationsPortraitCard } =>
      Boolean(entry.card),
    );
  const taken = new Set(chosen.map((entry) => entry.card.slug));
  const rest = withPhoto
    .filter((card) => !taken.has(card.slug))
    .map((card) => ({ choice: { slug: card.slug } as MigrationsFeaturedChoice, card }));
  return [...chosen, ...rest].slice(0, count).map(({ choice, card }) => ({
    slug: card.slug,
    nomPublic: card.nomPublic,
    prenom: choice.prenom?.trim() || card.nomPublic,
    age: compactAge(card.age),
    src: card.photo!.src,
    mini: PORTRAIT_PHOTO.test(card.photo!.src)
      ? card.photo!.src.replace(PORTRAIT_PHOTO, '$1-360.jpg')
      : null,
    cadrage: choice.cadrage?.trim() || '50% 0%',
  }));
}

export const PORTRAIT_COLUMNS = [
  'id',
  'validation',
  'accord_diffusion',
  'mineur',
  'suspendu',
  'nom_public',
  'slug',
  'statut',
  'age',
  'localite',
  'depart_date',
  'depart_lieu',
  'dernieres_nouvelles',
  'signalement',
  'recit',
  'chronologie',
  'photo',
  'photo_credit',
  'liens',
  'source_titre',
  'source_url',
  'mise_a_jour',
  'evenement_id',
] as const;

/** Colonnes de TRAVAIL ajoutées au lot pré-rempli : jamais lues par `toPublicPortraits`. */
export const WORK_COLUMNS = [
  'travail_nom_releve',
  'travail_repere',
  'travail_publication',
  'travail_a_verifier',
] as const;

const SOCIAL_RE =
  /(^|\.)(x|twitter|facebook|instagram|tiktok|threads|youtube|t)\.(com|co|me|net)$/i;
const isPressUrl = (value: unknown): boolean => {
  const url = httpsOrNull(value);
  if (!url) return false;
  // Une publication de réseau social, ou son miroir, reste reconnaissable à son chemin.
  if (/\/status\/\d+/.test(url)) return false;
  try {
    return !SOCIAL_RE.test(new URL(url).hostname.replace(/^www\./, ''));
  } catch {
    return false;
  }
};

/**
 * Fichier de TRAVAIL (relecture interne) → lot à faire valider, au format du
 * modèle. Rien n'est jamais publiable en sortie :
 *   - `validation` vaut « a-valider », `accord_diffusion` et `statut` restent vides
 *     (une ancienne publication ne dit rien de la situation actuelle) ;
 *   - le nom relevé va dans une colonne de travail, pas dans `nom_public` ;
 *   - une personne mineure, ou sans nom, est marquée `mineur = oui` et vidée de
 *     toute identité ;
 *   - une publication sur un réseau social n'est jamais reprise comme source.
 * Le résultat est destiné à un fichier HORS dépôt, complété par le journaliste.
 */
export function fromWorkingSheet(rows: Raw[]): Record<string, string>[] {
  const pick = (row: Raw, start: string) => {
    const key = Object.keys(row).find((name) => name.trim().toLowerCase().startsWith(start));
    return key ? text(row[key]) : '';
  };
  return rows
    .map((row) => {
      const id = pick(row, 'id');
      if (!id) return null;
      const name = pick(row, 'nom');
      const age = pick(row, 'âge') || pick(row, 'age');
      const years = /^\d+$/.test(age) ? Number(age) : null;
      const minor = (years !== null && years < 18) || !name || /mineur/i.test(pick(row, 'repère'));
      const press = [pick(row, 'source compl'), pick(row, 'publication'), pick(row, 'lien')].find(
        isPressUrl,
      );
      const out: Record<string, string> = Object.fromEntries(
        [...PORTRAIT_COLUMNS, ...WORK_COLUMNS].map((column) => [column, '']),
      );
      out.id = id;
      out.validation = 'a-valider';
      out.mineur = minor ? 'oui' : '';
      if (minor) {
        out.travail_a_verifier = 'Personne mineure ou non identifiée : ne pas diffuser.';
        return out;
      }
      out.age = years !== null ? `${years} ans` : age;
      out.depart_lieu = pick(row, 'départ');
      out.dernieres_nouvelles = pick(row, 'dernier contact');
      if (press) {
        out.source_url = press;
        out.travail_publication = press;
      }
      out.travail_nom_releve = name;
      out.travail_repere = pick(row, 'repère');
      out.travail_a_verifier = pick(row, 'contrôle');
      return out;
    })
    .filter((row): row is Record<string, string> => row !== null);
}

// ─── Événements ──────────────────────────────────────────────────────────────

const NATURES: MigrationsPlaceNature[] = ['depart', 'dernieres-nouvelles', 'incident', 'residence'];
const STATUSES: MigrationsFigureStatus[] = ['confirme', 'provisoire', 'inconnu'];
const FIGURE_KEYS: MigrationsEventFigure['cle'][] = [
  'embarcations',
  'a-bord',
  'secourus',
  'deces',
  'disparus',
  'autre',
];

const list = (value: unknown): Raw[] =>
  Array.isArray(value) ? value.filter((v): v is Raw => typeof v === 'object' && v !== null) : [];

/** Identifiant d'une vidéo YouTube (adresses `watch?v=`, `youtu.be/`, `shorts/`, `embed/`). */
export function youtubeIdOf(url: string): string | null {
  const match = url.match(
    /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/,
  );
  return match ? match[1]! : null;
}

/**
 * Photographie d'un événement. Sans crédit ni texte alternatif, elle n'est pas
 * publiée. `illustration` : l'image montre le lieu, pas le fait — la mention est
 * alors affichée avec le crédit.
 */
const eventPhoto = (value: unknown): MigrationsEventPhoto | null => {
  const photo = (typeof value === 'object' && value !== null ? value : {}) as Raw;
  const src = text(photo.src);
  if (!/^\/migrations-media\/[\w./-]+$/.test(src) || !text(photo.credit) || !text(photo.alt)) {
    return null;
  }
  return {
    src,
    credit: text(photo.credit),
    alt: text(photo.alt),
    legende: textOrNull(photo.legende),
    illustration: photo.illustration === true || yes(photo.illustration),
    source: textOrNull(photo.source),
    sourceUrl: httpsOrNull(photo.source_url),
  };
};

/**
 * Événements publiables. `placedKeys` = lieux réellement placés sur la carte :
 * une clé inconnue est ramenée à `null` (l'événement reste dans la chronologie,
 * sans repère), jamais à une position approximative.
 */
export function toPublicEvents(
  rows: Raw[],
  placedKeys: string[] = [],
  options: { drafts?: boolean } = {},
): MigrationsEvent[] {
  const out: MigrationsEvent[] = [];
  const seen = new Set<string>();
  const slugs = new Set<string>();
  for (const row of rows) {
    const id = text(row.id);
    if (!id || seen.has(id)) continue;
    const validation = text(row.validation).toLowerCase();
    // Un brouillon n'est rendu que si l'appelant le demande (prévisualisation en
    // développement) ; tout autre statut est écarté.
    const brouillon = validation === DRAFT;
    if (validation !== PUBLISHED && !(brouillon && options.drafts)) continue;

    const titre = text(row.titre);
    const dateFait = text(row.date_fait);
    const place = (typeof row.lieu === 'object' && row.lieu !== null ? row.lieu : {}) as Raw;
    const nature = text(place.nature) as MigrationsPlaceNature;
    const sources = list(row.sources)
      .map((s): MigrationsEventSource | null => {
        const url = httpsOrNull(s.url);
        return url && text(s.titre)
          ? { titre: text(s.titre), media: text(s.media), url, date: textOrNull(s.date) }
          : null;
      })
      .filter((s): s is MigrationsEventSource => s !== null);

    // Un événement sans date, sans lieu qualifié ou sans source publique n'est pas publié.
    if (!titre || !/^\d{4}-\d{2}-\d{2}$/.test(dateFait)) continue;
    if (!text(place.nom) || !NATURES.includes(nature) || !sources.length) continue;

    const key = text(place.cle);
    // Adresse de la fiche : colonne `slug`, sinon le titre ; un doublon reçoit l'identifiant.
    let slug = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(text(row.slug)) ? text(row.slug) : slugify(titre);
    if (!slug || slugs.has(slug)) slug = slugify(`${slug} ${id}`);
    slugs.add(slug);

    seen.add(id);
    out.push({
      id,
      slug,
      brouillon,
      titre,
      type: textOrNull(row.type),
      resume: text(row.resume),
      recitTexte: Array.isArray(row.recit_texte)
        ? row.recit_texte.map(text).filter(Boolean)
        : text(row.recit_texte)
            .split(/\n{2,}/)
            .map((paragraph) => paragraph.trim())
            .filter(Boolean),
      dateFait,
      dateLibelle: textOrNull(row.date_libelle),
      dateMaj: text(row.date_maj) || dateFait,
      datePublication: /^\d{4}-\d{2}-\d{2}$/.test(text(row.date_publication))
        ? text(row.date_publication)
        : null,
      attribution: textOrNull(row.attribution),
      lieu: { nom: text(place.nom), nature, cle: placedKeys.includes(key) ? key : null },
      chiffres: list(row.chiffres)
        .map((c): MigrationsEventFigure | null => {
          const statut = text(c.statut) as MigrationsFigureStatus;
          if (!text(c.libelle) || !STATUSES.includes(statut)) return null;
          const valeur = statut === 'inconnu' ? null : numberOrNull(c.valeur);
          const cle = text(c.cle) as MigrationsEventFigure['cle'];
          return {
            cle: FIGURE_KEYS.includes(cle) ? cle : 'autre',
            libelle: text(c.libelle),
            valeur,
            statut: valeur === null ? 'inconnu' : statut,
          };
        })
        .filter((c): c is MigrationsEventFigure => c !== null),
      revisions: list(row.revisions)
        .map((r): MigrationsEventRevision | null =>
          text(r.date) && text(r.libelle)
            ? {
                date: text(r.date),
                libelle: text(r.libelle),
                valeur: numberOrNull(r.valeur),
                source: text(r.source),
              }
            : null,
        )
        .filter((r): r is MigrationsEventRevision => r !== null),
      sources,
      photo: eventPhoto(row.photo),
      photos: list(row.photos)
        .map(eventPhoto)
        .filter((p): p is MigrationsEventPhoto => p !== null),
      videos: list(row.videos)
        .map((v): MigrationsEventVideo | null => {
          const url = httpsOrNull(v.url);
          const youtubeId = url ? youtubeIdOf(url) : null;
          return url && youtubeId && text(v.titre)
            ? { titre: text(v.titre), youtubeId, url }
            : null;
        })
        .filter((v): v is MigrationsEventVideo => v !== null),
      // Articles du site : chemin interne seulement, jamais une adresse externe.
      articles: list(row.articles)
        .filter((a) => text(a.titre) && /^\/[\w/-]+$/.test(text(a.to)))
        .map((a) => ({ titre: text(a.titre), to: text(a.to) })),
      lies: Array.isArray(row.lies) ? row.lies.map(text).filter(Boolean) : [],
      recit: /^\/[\w/-]+$/.test(text(row.recit)) ? text(row.recit) : null,
      aLaUne: row.a_la_une === true,
    });
  }
  // Du plus récent au plus ancien.
  return out.sort((a, b) => b.dateFait.localeCompare(a.dateFait));
}

const EVENT_FIGURES: [MigrationsEventFigure['cle'], string, string][] = [
  ['a-bord', 'a_bord', 'Personnes à bord'],
  ['secourus', 'secourus', 'Personnes secourues ou rescapées'],
  ['deces', 'deces', 'Décès rapportés'],
  ['disparus', 'disparus', 'Personnes sans nouvelles'],
];

/**
 * Lignes du CSV d'événements (modèle : modele-evenements.csv) → fiches brutes
 * attendues par `toPublicEvents`. Un chiffre sans valeur ET sans statut n'existe
 * pas ; « inconnu » s'écrit explicitement. Aucun chiffre n'est calculé ici.
 */
export function eventsFromCsv(rows: Raw[]): Raw[] {
  return rows.map((row) => {
    const chiffres: Raw[] = [];
    const boats = text(row.embarcations);
    if (/^\d+$/.test(boats)) {
      chiffres.push({
        cle: 'embarcations',
        libelle: Number(boats) > 1 ? 'Embarcations' : 'Embarcation',
        valeur: Number(boats),
        statut: 'confirme',
      });
    }
    for (const [cle, column, libelle] of EVENT_FIGURES) {
      const raw = text(row[column]);
      const statut = text(row[`${column}_statut`]).toLowerCase();
      if (!raw && !statut) continue;
      chiffres.push({
        cle,
        libelle,
        valeur: /^\d+$/.test(raw) ? Number(raw) : null,
        statut: /^\d+$/.test(raw) ? statut || 'provisoire' : 'inconnu',
      });
    }
    const photo = text(row.photo);
    return {
      id: row.id,
      slug: row.slug,
      validation: row.validation,
      titre: row.titre,
      type: row.type,
      resume: row.resume,
      recit_texte: row.recit_texte,
      date_fait: row.date_fait,
      date_libelle: row.date_libelle,
      date_maj: row.date_maj,
      date_publication: row.date_publication,
      attribution: row.attribution_bilan,
      lieu: { nom: row.lieu_nom, nature: row.lieu_nature, cle: row.lieu_cle },
      chiffres,
      revisions: lines(row.revisions).map((cells) => ({
        date: cells[0],
        libelle: cells[1],
        valeur: /^\d+$/.test(cells[2] ?? '') ? Number(cells[2]) : null,
        source: cells[3] ?? '',
      })),
      sources: lines(row.sources).map((cells) => ({
        media: cells[0],
        titre: cells[1],
        url: cells[2],
        date: cells[3] ?? null,
      })),
      photo: photo
        ? {
            src: `/migrations-media/evenements/${photo}`,
            credit: row.photo_credit,
            alt: row.photo_alt,
            legende: row.photo_legende,
            illustration: yes(row.photo_illustration),
            source: row.photo_source,
            source_url: row.photo_source_url,
          }
        : null,
      videos: lines(row.videos).map((cells) => ({ titre: cells[0], url: cells[1] })),
      articles: lines(row.articles).map((cells) => ({ titre: cells[0], to: cells[1] })),
      lies: text(row.evenements_lies)
        .split(/[\s,|]+/)
        .filter(Boolean),
      a_la_une: yes(row.a_la_une),
    };
  });
}

// ─── CSV ─────────────────────────────────────────────────────────────────────

/**
 * Lecture d'un CSV (séparateur « ; » ou « , », guillemets doubles, retours à la
 * ligne dans les cellules). Première ligne = noms de colonnes. Les lignes dont
 * la première cellule commence par « # » sont des commentaires.
 */
export function parseCsv(input: string): Raw[] {
  const source = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const firstLine = source.split(/\r?\n/).find((line) => !line.trim().startsWith('#')) ?? '';
  const separator = firstLine.split(';').length >= firstLine.split(',').length ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === separator) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  // Les lignes de commentaire sont ignorées partout, y compris avant l'en-tête.
  const [header, ...body] = rows.filter(
    (r) => r.some((c) => c.trim()) && !r[0]?.trim().startsWith('#'),
  );
  if (!header) return [];
  const names = header.map((name) => name.trim());
  return body.map((line) =>
    Object.fromEntries(names.map((name, i) => [name, (line[i] ?? '').trim()])),
  );
}
