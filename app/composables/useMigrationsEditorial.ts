import { toPublicEvents, toPublicPortraits } from '#shared/migrations-editorial';
import eventsJson from '~/assets/data/migrations/evenements.json';
import mapJson from '~/assets/data/migrations/map.json';
import portraitsJson from '~/assets/data/migrations/portraits.json';
import type { MigrationsEvent, MigrationsPortrait } from '~~/types/migrations';

/**
 * Contenus éditoriaux de l'Observatoire : événements validés et portraits publiés,
 * partagés par la page `/migrations` et les fiches `/migrations/visages/<slug>`.
 *
 * Trois jeux strictement séparés :
 *   - données VALIDÉES : les deux fichiers de `app/assets/data/migrations/` ;
 *   - données de TRAVAIL : jamais dans le dépôt (voir scripts/migrations/) ;
 *   - données de DÉMONSTRATION : `test/fixtures/`, chargées seulement par
 *     `?demo=1` sur le serveur de développement. `import.meta.dev` vaut `false`
 *     à la compilation de production : ce bloc et son module disparaissent du build.
 */
export async function useMigrationsEditorial() {
  const route = useRoute();
  const placedKeys = Object.keys(mapJson.senegal.places);

  let events: MigrationsEvent[] = toPublicEvents(eventsJson.evenements, placedKeys);
  let portraits = portraitsJson.portraits as MigrationsPortrait[];
  /** Mention du journaliste partenaire : seulement après son accord (portraits.json). */
  let attribution = portraitsJson.attribution?.active === true;

  const demo = import.meta.dev && route.query.demo === '1';
  if (import.meta.dev && demo) {
    const fixtures = await import('~~/test/fixtures/migrations/demo');
    events = toPublicEvents(fixtures.demoEventRows, placedKeys);
    // Une fiche fictive sur deux reçoit une image fictive, pour éprouver les deux présentations.
    portraits = toPublicPortraits(fixtures.demoPortraitRows).map((portrait, i) =>
      i % 2 === 0 ? { ...portrait, photo: fixtures.demoPhoto(i) } : portrait,
    );
    attribution = true;
  }

  return { events, portraits, attribution, demo };
}

/**
 * Adresse de la fiche d'un portrait. En démonstration (développement seulement),
 * le paramètre `demo` suit le lien pour que la fiche fictive reste lisible.
 */
export function useMigrationsPortraitLink() {
  const route = useRoute();
  const demo = import.meta.dev && route.query.demo === '1';
  return (slug: string) => ({
    path: `/migrations/visages/${slug}`,
    query: demo ? { demo: '1' } : undefined,
  });
}
