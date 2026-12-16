import { useMigrationsActiveSection } from '~/config/migrations';

/**
 * Mesure d'audience de l'Observatoire des migrations (GA4, par l'intégration du site :
 * `nuxt-gtag`, initialisation différée dans `app/plugins/analytics-idle.client.ts`).
 *
 * Règles :
 *  - une liste FERMÉE d'événements (ci-dessous) : pas d'événement improvisé dans un composant ;
 *  - jamais de donnée personnelle : ni nom, ni prénom, ni identifiant de portrait, ni texte
 *    saisi dans un champ de recherche. Les paramètres sont des identifiants techniques
 *    (section, figure, vue de carte, période statistique) ;
 *  - pas de mesure en continu : un zoom ou un déplacement de carte compte UNE fois par vue,
 *    une section UNE fois par visite de la page, après un temps de lecture minimal.
 *
 * Les événements et leurs paramètres sont documentés dans
 * `docs/modules/migrations/observatoire-migrations.md` (« Mesure d'audience »).
 */
export const MIGRATIONS_ANALYTICS_EVENTS = [
  'migrations_explore_data',
  'migrations_select_year',
  'migrations_map_view',
  'migrations_map_interaction',
  'migrations_download_csv',
  'migrations_download_png',
  'migrations_share',
  'migrations_view_sources',
  'migrations_view_methodology',
  'migrations_view_timeline',
  'migrations_view_portraits',
  'migrations_presentation_start',
  'migrations_section_view',
] as const;
export type MigrationsAnalyticsEvent = (typeof MIGRATIONS_ANALYTICS_EVENTS)[number];

type Params = Record<string, string | number | boolean>;

/** Temps passé sur une section avant de la compter comme consultée. */
const SECTION_DWELL_MS = 1500;

/**
 * File d'attente : l'intégration du site n'initialise gtag qu'à la première interaction ou
 * au repos du navigateur (3,5 s au plus). Avant cela, `gtag()` ignore silencieusement ce
 * qu'on lui donne : un événement émis à l'ouverture de la page serait perdu. On le garde
 * donc jusqu'à l'initialisation — ou on l'abandonne si la mesure est désactivée.
 */
const pending: [MigrationsAnalyticsEvent, Params][] = [];
let flushTimer: ReturnType<typeof setInterval> | undefined;
const QUEUE_MAX = 40;
const QUEUE_GIVE_UP_MS = 20_000;

export function useMigrationsAnalytics() {
  const { gtag } = useGtag();
  const ready = () => Array.isArray((window as unknown as { dataLayer?: unknown[] }).dataLayer);

  const flush = () => {
    if (!ready()) return false;
    for (const [name, params] of pending.splice(0)) gtag('event', name, params);
    return true;
  };

  const track = (name: MigrationsAnalyticsEvent, params: Params = {}) => {
    if (!import.meta.client) return;
    if (ready()) {
      flush();
      gtag('event', name, params);
      return;
    }
    if (pending.length < QUEUE_MAX) pending.push([name, params]);
    if (flushTimer) return;
    const started = Date.now();
    flushTimer = setInterval(() => {
      if (flush() || Date.now() - started > QUEUE_GIVE_UP_MS) {
        clearInterval(flushTimer);
        flushTimer = undefined;
        pending.length = 0;
      }
    }, 400);
  };

  /** Même événement, une seule fois par clé pendant la vie du composant appelant. */
  const sent = new Set<string>();
  const trackOnce = (key: string, name: MigrationsAnalyticsEvent, params: Params = {}) => {
    if (sent.has(key)) return;
    sent.add(key);
    track(name, params);
  };

  return { track, trackOnce };
}

/**
 * Consultation des sections d'une page à sommaire : `migrations_section_view` une fois par
 * section et par visite, après `SECTION_DWELL_MS` de lecture. `named` associe certaines
 * sections à un événement dédié (sources, méthodologie, chronologie, portraits).
 */
export function useMigrationsSectionAnalytics(
  page: 'tableau-de-bord' | 'ressources',
  named: Partial<Record<string, MigrationsAnalyticsEvent>> = {},
) {
  const { trackOnce } = useMigrationsAnalytics();
  const active = useMigrationsActiveSection();
  let timer: ReturnType<typeof setTimeout> | undefined;

  onMounted(() => {
    watch(
      active,
      (section) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          trackOnce(`section:${section}`, 'migrations_section_view', { page, section });
          const event = named[section];
          if (event) trackOnce(`named:${section}`, event, { surface: page, section });
        }, SECTION_DWELL_MS);
      },
      { immediate: true },
    );
  });
  onBeforeUnmount(() => clearTimeout(timer));
}
