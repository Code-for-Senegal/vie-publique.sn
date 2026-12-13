import { toPublicEvents } from '#shared/migrations-editorial';
import eventsJson from '~/assets/data/migrations/evenements.json';
import mapJson from '~/assets/data/migrations/map.json';
import type { MigrationsEvent } from '~~/types/migrations';

/**
 * Événements de la chronologie, pour le tableau de bord, la carte, la page
 * `/migrations/evenements` et les fiches.
 *
 * Trois jeux strictement séparés :
 *   - PUBLIÉS : `evenements.json`, seules fiches validées par la rédaction — le
 *     seul fichier embarqué dans le build de production ;
 *   - BROUILLONS : `evenements-brouillons.json`, fiches en attente de validation.
 *     Chargées uniquement par le serveur de développement, pour relecture, et
 *     marquées `brouillon` ;
 *   - DÉMONSTRATION : fiches fictives de `test/fixtures/`, avec `?demo=1`.
 * `import.meta.dev` vaut `false` à la compilation de production : les deux
 * derniers blocs et leurs fichiers disparaissent du build.
 */
export async function useMigrationsEvents(demoMode?: boolean) {
  // `demoMode` est fourni quand l'appel suit un `await` : le contexte Nuxt n'y est plus accessible.
  const demo = demoMode ?? useMigrationsDemo();
  const placedKeys = Object.keys(mapJson.senegal.places);

  let events: MigrationsEvent[] = toPublicEvents(eventsJson.evenements, placedKeys);
  if (import.meta.dev) {
    if (demo) {
      const fixtures = await import('~~/test/fixtures/migrations/demo');
      events = toPublicEvents(fixtures.demoEventRows, placedKeys);
    } else {
      const drafts = (await import('~/assets/data/migrations/evenements-brouillons.json')).default;
      events = toPublicEvents([...eventsJson.evenements, ...drafts.evenements], placedKeys, {
        drafts: true,
      });
    }
  }

  return {
    events,
    /** Nombre de brouillons affichés (toujours 0 hors développement). */
    drafts: events.filter((event) => event.brouillon).length,
    demo,
  };
}
