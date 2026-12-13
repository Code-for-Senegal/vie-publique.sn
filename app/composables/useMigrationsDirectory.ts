import { toPortraitCard, toPublicPortraits } from '#shared/migrations-editorial';
import indexJson from '~/assets/data/migrations/portraits-index.json';
import type { MigrationsPortraitCard } from '~~/types/migrations';

/**
 * Annuaire des portraits publiés (`/migrations/visages`) : les CARTES de toutes
 * les fiches validées, sans leur récit. Chargé par l'annuaire seulement.
 */
export async function useMigrationsDirectory() {
  const demo = useMigrationsDemo();
  const priv = useMigrationsPrivate();
  const loadPrivate = useMigrationsPrivateLoader();

  let portraits = indexJson.portraits as MigrationsPortraitCard[];
  /** Mention du journaliste partenaire : seulement après son accord. */
  let attribution = indexJson.attribution?.active === true;
  let updatedAt = (indexJson.dateActualisation as string | null) ?? null;

  if (import.meta.dev && demo) {
    const fixtures = await import('~~/test/fixtures/migrations/demo');
    portraits = toPublicPortraits(fixtures.demoPortraitRows).map((portrait, i) =>
      toPortraitCard(i % 2 === 0 ? { ...portrait, photo: fixtures.demoPhoto(i) } : portrait),
    );
    attribution = true;
    updatedAt = '2026-12-13';
  }

  // Prévisualisation privée (développement seulement) : fiches en cours de validation.
  let excluded: { mineur: number; retrait: number } | null = null;
  if (import.meta.dev && priv) {
    const { data } = await useAsyncData('migrations-prive-annuaire', loadPrivate);
    portraits = (data.value?.portraits ?? []).map(toPortraitCard);
    excluded = data.value?.ecartees ?? null;
    attribution = false;
    updatedAt = null;
  }

  return { portraits, attribution, updatedAt, demo, priv, excluded };
}
