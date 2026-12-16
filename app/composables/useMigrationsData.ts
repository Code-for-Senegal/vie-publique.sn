import snapshotJson from '~/assets/data/migrations/snapshot.json';
import { buildMigrationsModel } from '#shared/migrations';
import type { MigrationsModel, MigrationsSnapshot } from '~~/types/migrations';

/**
 * Données de l'Observatoire des migrations.
 *
 * Source unique : l'instantané local `app/assets/data/migrations/snapshot.json`,
 * produit par `npm run migrations:import` (voir scripts/migrations/). Le site ne
 * contacte jamais le classeur de référence : aucune requête, donc rendu serveur
 * complet et aucun état de chargement.
 */
const snapshot = snapshotJson as MigrationsSnapshot;
const model: MigrationsModel = buildMigrationsModel(snapshot);

export function useMigrationsData() {
  return { snapshot, model };
}
