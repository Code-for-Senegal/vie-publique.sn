import { slugify, toPortraitCard, toPublicPortraits } from '#shared/migrations-editorial';
import type { MigrationsPortrait, MigrationsPortraitCard } from '~~/types/migrations';

interface PortraitSheet {
  portrait: MigrationsPortrait;
  /** Événement lié : le strict nécessaire pour le citer. */
  event: { id: string; slug: string; titre: string; date: string; lieu: string } | null;
  others: MigrationsPortraitCard[];
  attribution: boolean;
}

/**
 * Fiche d'un portrait publié (`/migrations/visages/<slug>`).
 *
 * Les fichiers de fiches et d'événements sont importés À LA DEMANDE, dans la
 * fonction de chargement : au premier affichage, la page ne reçoit que CETTE
 * fiche (charge utile) ; les autres récits ne sont jamais envoyés avec elle.
 * Retourne `null` pour un slug non publié (la page répond 404).
 */
export async function useMigrationsPortraitSheet(slug: string) {
  const demo = useMigrationsDemo();
  const priv = useMigrationsPrivate();
  const loadPrivate = useMigrationsPrivateLoader();

  const { data } = await useAsyncData<PortraitSheet | null>(
    `migrations-portrait-${slug}${demo ? '-demo' : priv ? '-prive' : ''}`,
    async () => {
      let sheets: MigrationsPortrait[];
      let rawEvents: Record<string, unknown>[];
      let attribution: boolean;
      if (import.meta.dev && priv) {
        // Prévisualisation privée : la fiche vient du dossier hors dépôt.
        sheets = (await loadPrivate())?.portraits ?? [];
        rawEvents = [];
        attribution = false;
      } else if (import.meta.dev && demo) {
        const fixtures = await import('~~/test/fixtures/migrations/demo');
        sheets = toPublicPortraits(fixtures.demoPortraitRows).map((portrait, i) =>
          i % 2 === 0 ? { ...portrait, photo: fixtures.demoPhoto(i) } : portrait,
        );
        rawEvents = fixtures.demoEventRows as Record<string, unknown>[];
        attribution = true;
      } else {
        const file = (await import('~/assets/data/migrations/portraits.json')).default;
        sheets = file.portraits as MigrationsPortrait[];
        rawEvents = (await import('~/assets/data/migrations/evenements.json')).default
          .evenements as Record<string, unknown>[];
        attribution = file.attribution?.active === true;
      }

      const portrait = sheets.find((p) => p.slug === slug);
      if (!portrait) return null;
      const raw = rawEvents.find(
        (e) => e.id === portrait.evenementId && e.validation === 'publie',
      ) as
        | {
            id: string;
            slug?: string;
            titre: string;
            date_libelle?: string;
            date_fait: string;
            lieu?: { nom: string };
          }
        | undefined;
      return {
        portrait,
        event: raw
          ? {
              id: raw.id,
              // Même règle que `toPublicEvents` : colonne `slug`, sinon le titre.
              slug: raw.slug || slugify(raw.titre),
              titre: raw.titre,
              date: raw.date_libelle || raw.date_fait,
              lieu: raw.lieu?.nom ?? '',
            }
          : null,
        others: sheets
          .filter((p) => p.id !== portrait.id)
          .slice(0, 3)
          .map(toPortraitCard),
        attribution,
      };
    },
  );

  return { sheet: data.value ?? null, demo, priv };
}
