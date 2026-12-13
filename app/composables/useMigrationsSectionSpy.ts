import { useMigrationsActiveSection } from '~/config/migrations';

/**
 * Section en cours de lecture d'une page de l'Observatoire (sommaire, en-tête).
 *
 * Section active = la DERNIÈRE dont le haut a passé le repère de lecture (juste
 * sous l'en-tête collant). C'est exactement la position où une ancre amène son
 * titre : le fragment de l'URL et la rubrique allumée concordent.
 * Lecture seule : aucune écriture dans l'URL ni dans l'historique.
 *
 * @param ids   identifiants des sections, dans l'ordre de la page
 * @param onHash  appelé quand un fragment est suivi (clic, lien partagé, retour arrière)
 */
export function useMigrationsSectionSpy(ids: string[], onHash?: (id: string) => void) {
  const active = useMigrationsActiveSection();
  const route = useRoute();
  // Posé dès le setup : le rendu serveur allume la première section de CETTE page.
  active.value = ids[0]!;

  onMounted(() => {
    // Section demandée par une ancre : elle reste active tant qu'on ne défile pas
    // ailleurs — même si elle est trop courte pour atteindre le haut de la fenêtre.
    let pinned: string | null = null;
    let frame = 0;

    const compute = () => {
      frame = 0;
      const line = 56 + 40;
      let current = ids[0]!;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      if (pinned && pinned !== current) {
        const rect = document.getElementById(pinned)?.getBoundingClientRect();
        const atBottom =
          window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
        // Fin de page : la section demandée est visible mais ne peut pas monter plus haut.
        if (rect && atBottom && rect.top < window.innerHeight * 0.7 && rect.top > 0)
          current = pinned;
        else pinned = null;
      }
      active.value = current;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(compute);
    };
    /** Ancre suivie : on s'aligne sur le fragment. */
    const follow = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (id) onHash?.(id);
      const section = id ? document.getElementById(id)?.closest('.obs-section, .obs-hero') : null;
      pinned = section && ids.includes(section.id) ? section.id : null;
      onScroll();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('hashchange', follow);
    window.addEventListener('popstate', follow);
    // Lien interne (NuxtLink) vers une ancre de la page : pas d'événement `hashchange`.
    const stop = watch(
      () => route.hash,
      () => nextTick(follow),
    );
    follow();

    onBeforeUnmount(() => {
      stop();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('hashchange', follow);
      window.removeEventListener('popstate', follow);
    });
  });

  return active;
}
