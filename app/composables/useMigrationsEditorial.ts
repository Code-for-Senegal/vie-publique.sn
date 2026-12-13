import {
  PORTRAITS_ON_DASHBOARD,
  toPortraitCard,
  toPublicEvents,
  toPublicPortraits,
} from '#shared/migrations-editorial';
import eventsJson from '~/assets/data/migrations/evenements.json';
import mapJson from '~/assets/data/migrations/map.json';
import type { MigrationsEvent, MigrationsPortraitCard } from '~~/types/migrations';

/**
 * Contenus éditoriaux du TABLEAU DE BORD : événements validés et sélection de
 * portraits (huit au plus). L'annuaire complet et les fiches ont leurs propres
 * composables (`useMigrationsDirectory`, `useMigrationsPortraitSheet`) : le
 * tableau de bord n'embarque ni l'un ni les autres.
 *
 * Trois jeux strictement séparés :
 *   - données VALIDÉES : les fichiers de `app/assets/data/migrations/` ;
 *   - données de TRAVAIL : jamais dans le dépôt (voir scripts/migrations/) ;
 *   - données de DÉMONSTRATION : `test/fixtures/`, chargées seulement par
 *     `?demo=1` sur le serveur de développement. `import.meta.dev` vaut `false`
 *     à la compilation de production : ce bloc et son module disparaissent du build.
 */
interface DashboardPortraits {
  /** Portraits présentés sur le tableau de bord (ordre éditorial du lot). */
  selection: MigrationsPortraitCard[];
  /** Portraits rattachés à un événement ou à un lieu de départ : renvois de la carte et de la chronologie. */
  linked: MigrationsPortraitCard[];
  total: number;
  attribution: boolean;
}

export async function useMigrationsEditorial() {
  const demo = useMigrationsDemo();
  const placedKeys = Object.keys(mapJson.senegal.places);

  let events: MigrationsEvent[] = toPublicEvents(eventsJson.evenements, placedKeys);

  // Chargé à la demande : au premier affichage, seule la sélection voyage dans la
  // page (charge utile) ; le fichier des cartes n'est lu qu'en navigation interne.
  const { data } = await useAsyncData<DashboardPortraits>(
    `migrations-portraits-accueil${demo ? '-demo' : ''}`,
    async () => {
      let cards: MigrationsPortraitCard[];
      let attribution: boolean;
      if (import.meta.dev && demo) {
        const fixtures = await import('~~/test/fixtures/migrations/demo');
        // Une fiche fictive sur deux reçoit une image fictive, pour éprouver les deux présentations.
        cards = toPublicPortraits(fixtures.demoPortraitRows).map((portrait, i) =>
          toPortraitCard(i % 2 === 0 ? { ...portrait, photo: fixtures.demoPhoto(i) } : portrait),
        );
        attribution = true;
      } else {
        const index = (await import('~/assets/data/migrations/portraits-index.json')).default;
        cards = index.portraits as MigrationsPortraitCard[];
        attribution = index.attribution?.active === true;
      }
      return {
        selection: cards.slice(0, PORTRAITS_ON_DASHBOARD),
        linked: cards.filter((p) => p.evenementId || p.departLieu),
        total: cards.length,
        attribution,
      };
    },
  );

  if (import.meta.dev && demo) {
    const fixtures = await import('~~/test/fixtures/migrations/demo');
    events = toPublicEvents(fixtures.demoEventRows, placedKeys);
  }

  const portraits = data.value ?? { selection: [], linked: [], total: 0, attribution: false };
  return { events, portraits, demo };
}
