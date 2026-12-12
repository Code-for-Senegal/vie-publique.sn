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
  MigrationsEventRevision,
  MigrationsEventSource,
  MigrationsFigureStatus,
  MigrationsPlaceNature,
  MigrationsPortrait,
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

// ─── Portraits ───────────────────────────────────────────────────────────────

/**
 * Fiches publiables d'un lot brut. Une fiche est écartée si elle n'est pas
 * validée, si l'accord de diffusion n'est pas acquis, si elle est suspendue, si
 * elle concerne une personne mineure, ou s'il lui manque un champ public requis.
 */
export function toPublicPortraits(rows: Raw[]): MigrationsPortrait[] {
  const out: MigrationsPortrait[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const id = text(row.id);
    if (!id || seen.has(id)) continue;
    if (text(row.validation).toLowerCase() !== PUBLISHED) continue;
    if (!yes(row.accord_diffusion)) continue;
    if (yes(row.suspendu)) continue;
    // Pas de fiche identifiable de mineur : champ vide ou autre que « non » = écartée.
    if (text(row.mineur).toLowerCase() !== 'non') continue;

    const nomPublic = text(row.nom_public);
    const statut = text(row.statut).toLowerCase();
    const recit = text(row.recit);
    const dernieresNouvelles = text(row.dernieres_nouvelles);
    const miseAJour = text(row.mise_a_jour);
    if (!nomPublic || !recit || !dernieresNouvelles || !miseAJour) continue;
    if (statut !== 'disparu' && statut !== 'decede') continue;

    const photoSrc = text(row.photo);
    const photoCredit = text(row.photo_credit);
    const sourceUrl = httpsOrNull(row.source_url);
    const year = dernieresNouvelles.match(/\b(19|20)\d{2}\b/);

    seen.add(id);
    out.push({
      id,
      nomPublic,
      statut,
      dernieresNouvelles,
      annee: year ? Number(year[0]) : null,
      localite: textOrNull(row.localite),
      recit,
      // Une photo sans crédit n'est pas publiée.
      photo:
        photoSrc && photoCredit && /^[\w.-]+\.(jpe?g|png|webp)$/i.test(photoSrc)
          ? { src: `/migrations/portraits/${photoSrc}`, credit: photoCredit }
          : null,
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

// ─── Événements ──────────────────────────────────────────────────────────────

const NATURES: MigrationsPlaceNature[] = ['depart', 'dernieres-nouvelles', 'incident'];
const STATUSES: MigrationsFigureStatus[] = ['confirme', 'provisoire', 'inconnu'];

const list = (value: unknown): Raw[] =>
  Array.isArray(value) ? value.filter((v): v is Raw => typeof v === 'object' && v !== null) : [];

/**
 * Événements publiables. `placedKeys` = lieux réellement placés sur la carte :
 * une clé inconnue est ramenée à `null` (l'événement reste dans la chronologie,
 * sans repère), jamais à une position approximative.
 */
export function toPublicEvents(rows: Raw[], placedKeys: string[] = []): MigrationsEvent[] {
  const out: MigrationsEvent[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const id = text(row.id);
    if (!id || seen.has(id)) continue;
    if (text(row.validation).toLowerCase() !== PUBLISHED) continue;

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
    const photo = (typeof row.photo === 'object' && row.photo !== null ? row.photo : {}) as Raw;

    seen.add(id);
    out.push({
      id,
      titre,
      resume: text(row.resume),
      dateFait,
      dateMaj: text(row.date_maj) || dateFait,
      lieu: { nom: text(place.nom), nature, cle: placedKeys.includes(key) ? key : null },
      chiffres: list(row.chiffres)
        .map((c): MigrationsEventFigure | null => {
          const statut = text(c.statut) as MigrationsFigureStatus;
          if (!text(c.libelle) || !STATUSES.includes(statut)) return null;
          const valeur = statut === 'inconnu' ? null : numberOrNull(c.valeur);
          return { libelle: text(c.libelle), valeur, statut: valeur === null ? 'inconnu' : statut };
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
      photo:
        text(photo.src) && text(photo.credit)
          ? { src: text(photo.src), credit: text(photo.credit), alt: text(photo.alt) }
          : null,
      recit: /^\/[\w/-]+$/.test(text(row.recit)) ? text(row.recit) : null,
      aLaUne: row.a_la_une === true,
    });
  }
  // Du plus récent au plus ancien.
  return out.sort((a, b) => b.dateFait.localeCompare(a.dateFait));
}

// ─── CSV ─────────────────────────────────────────────────────────────────────

/**
 * Lecture d'un CSV (séparateur « ; » ou « , », guillemets doubles, retours à la
 * ligne dans les cellules). Première ligne = noms de colonnes. Les lignes dont
 * la première cellule commence par « # » sont des commentaires.
 */
export function parseCsv(input: string): Raw[] {
  const source = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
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

  const [header, ...lines] = rows.filter((r) => r.some((c) => c.trim()));
  if (!header) return [];
  const names = header.map((name) => name.trim());
  return lines
    .filter((line) => !line[0]?.trim().startsWith('#'))
    .map((line) => Object.fromEntries(names.map((name, i) => [name, (line[i] ?? '').trim()])));
}
