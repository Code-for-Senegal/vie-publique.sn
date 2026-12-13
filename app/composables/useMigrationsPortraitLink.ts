/**
 * Adresse de la fiche d'un portrait. En démonstration (développement seulement),
 * le paramètre `demo` suit le lien pour que la fiche fictive reste lisible.
 *
 * Module à part : il ne tire aucune donnée derrière lui (les pages qui ne font
 * que créer un lien ne chargent ni événements, ni carte, ni portraits).
 */
export function useMigrationsDemo() {
  const route = useRoute();
  return import.meta.dev && route.query.demo === '1';
}

export function useMigrationsPortraitLink() {
  const demo = useMigrationsDemo();
  return (slug: string) => ({
    path: `/migrations/visages/${slug}`,
    query: demo ? { demo: '1' } : undefined,
  });
}

/** Adresse de la fiche d'un événement (`/migrations/evenements/<slug>`), mêmes règles. */
export const useMigrationsEventLink = () => {
  const demo = useMigrationsDemo();
  return (slug: string) => ({
    path: `/migrations/evenements/${slug}`,
    query: demo ? { demo: '1' } : undefined,
  });
};
