import type { MigrationsEvent, MigrationsPortraitCard } from '~~/types/migrations';

/**
 * Fiche d'un événement — `/migrations/evenements/<slug>`.
 *
 * Renvoie l'événement, les événements qui lui sont liés (déclarés dans le fichier
 * source, puis ceux de la même localité) et les portraits PUBLIÉS que la rédaction
 * lui a explicitement rattachés. Aucun rapprochement n'est déduit : sans lien
 * établi dans les données, la rubrique « Portraits » n'existe pas sur la fiche.
 *
 * Un slug inconnu — ou un brouillon hors du serveur de développement — renvoie
 * `sheet: null` : la page répond 404.
 */
export async function useMigrationsEventSheet(slug: string) {
  const demo = useMigrationsDemo();

  // Cartes des portraits (jamais les récits) : avant tout `await`, le contexte Nuxt est encore là.
  const { data: cards } = await useAsyncData<MigrationsPortraitCard[]>(
    `migrations-evenement-portraits${demo ? '-demo' : ''}`,
    async () => {
      if (import.meta.dev && demo) return [];
      const index = (await import('~/assets/data/migrations/portraits-index.json')).default;
      return (index.portraits as MigrationsPortraitCard[]).filter((p) => p.evenementId);
    },
  );

  const { events } = await useMigrationsEvents(demo);
  const event = events.find((e) => e.slug === slug) ?? null;
  if (!event) return { sheet: null, demo };

  const declared = event.lies
    .map((id) => events.find((e) => e.id === id))
    .filter((e): e is MigrationsEvent => !!e && e.id !== event.id);
  const samePlace = events.filter(
    (e) => e.id !== event.id && e.lieu.nom === event.lieu.nom && !declared.includes(e),
  );

  return {
    sheet: {
      event,
      related: [...declared, ...samePlace].slice(0, 3),
      portraits: (cards.value ?? []).filter((p) => p.evenementId === event.id),
      /** Voisins dans la chronologie (du plus récent au plus ancien). */
      total: events.length,
    },
    demo,
  };
}
