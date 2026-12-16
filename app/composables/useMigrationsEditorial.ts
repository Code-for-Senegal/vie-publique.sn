import {
  PORTRAITS_ON_DASHBOARD,
  pickFeaturedPortraits,
  toPortraitCard,
  toPublicPortraits,
} from '#shared/migrations-editorial';
import type {
  MigrationsFeaturedChoice,
  MigrationsFeaturedPortrait,
  MigrationsPortraitCard,
} from '~~/types/migrations';

/**
 * Contenus éditoriaux du TABLEAU DE BORD : événements validés et sélection de
 * portraits (quatre au plus). L'annuaire complet et les fiches ont leurs propres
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
  /** Bandeau des visages, après les chiffres clés : quatre portraits, ou aucun. */
  featured: MigrationsFeaturedPortrait[];
  /** Portraits rattachés à un événement ou à un lieu de départ : renvois de la carte et de la chronologie. */
  linked: MigrationsPortraitCard[];
  total: number;
  attribution: boolean;
}

export async function useMigrationsEditorial() {
  const demo = useMigrationsDemo();
  const priv = useMigrationsPrivate();
  const loadPrivate = useMigrationsPrivateLoader();

  // Chargé à la demande : au premier affichage, seule la sélection voyage dans la
  // page (charge utile) ; le fichier des cartes n'est lu qu'en navigation interne.
  const { data } = await useAsyncData<DashboardPortraits>(
    `migrations-portraits-accueil${demo ? '-demo' : priv ? '-prive' : ''}`,
    async () => {
      let cards: MigrationsPortraitCard[];
      let attribution: boolean;
      // Sélection éditoriale du bandeau : seulement pour les portraits publiés.
      let choices: MigrationsFeaturedChoice[] = [];
      if (import.meta.dev && priv) {
        // Prévisualisation privée : fiches en cours de validation, d'abord celles qui ont une photo.
        cards = ((await loadPrivate())?.portraits ?? []).map(toPortraitCard);
        attribution = false;
      } else if (import.meta.dev && demo) {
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
        choices = (await import('~/assets/data/migrations/visages-accueil.json')).default.selection;
      }
      const featured = pickFeaturedPortraits(cards, choices);
      return {
        selection: cards.slice(0, PORTRAITS_ON_DASHBOARD),
        // Le bandeau montre quatre portraits ou n'apparaît pas.
        featured: featured.length === PORTRAITS_ON_DASHBOARD ? featured : [],
        // Prévisualisation privée : un « départ rapporté » non vérifié ne rattache personne à un lieu.
        linked: import.meta.dev && priv ? [] : cards.filter((p) => p.evenementId || p.departLieu),
        total: cards.length,
        attribution,
      };
    },
  );

  // Événements : publiés, plus les brouillons sur le serveur de développement.
  const { events, drafts } = await useMigrationsEvents(demo);

  const portraits = data.value ?? {
    selection: [],
    featured: [],
    linked: [],
    total: 0,
    attribution: false,
  };
  return { events, drafts, portraits, demo, priv };
}
