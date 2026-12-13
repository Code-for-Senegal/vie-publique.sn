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

/**
 * Prévisualisation PRIVÉE des portraits en cours de validation : vraie seulement sur
 * le serveur de développement lancé par `npm run migrations:preview-private` (le
 * module `modules/migrations-private-preview/` pose alors la clé). `import.meta.dev`
 * vaut `false` à la compilation de production : ce code et ses adresses disparaissent du build.
 */
export function useMigrationsPrivate(): boolean {
  if (!import.meta.dev) return false;
  return (
    (useRuntimeConfig().public as Record<string, unknown>).migrationsPrivatePreview === true &&
    useRoute().query.demo !== '1'
  );
}

/**
 * Chargeur des fiches privées (à créer AVANT tout `await`). Les données viennent du
 * dossier hors dépôt, lues à chaque requête par le serveur de développement.
 */
export function useMigrationsPrivateLoader() {
  if (!import.meta.dev) return async () => null;
  const origin = import.meta.server ? useRequestURL().origin : '';
  return () =>
    $fetch<{
      portraits: import('~~/types/migrations').MigrationsPortrait[];
      ecartees: { mineur: number; retrait: number };
      total: number;
    }>(`${origin}/__migrations-prive/portraits.json`, { cache: 'no-store' });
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
