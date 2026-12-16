import type { VpJob, VpJobsResponse } from '~~/types/vp-job';

/**
 * Composable pour la LISTE des offres de recrutement (page /a-propos/recrutement).
 *
 * Les groupes `open` / `expired` sont constitués côté serveur (l'endpoint filtre
 * aussi les brouillons). Fetch SSR pour que le contenu soit dans le HTML servi
 * aux crawlers.
 */
export const useVpJobs = () => {
  const { data, pending, error, refresh } = useAsyncData('vp-jobs', () =>
    $fetch<VpJobsResponse>('/api/vp-jobs'),
  );

  return {
    openJobs: computed(() => data.value?.open ?? []),
    expiredJobs: computed(() => data.value?.expired ?? []),
    total: computed(() => data.value?.total ?? 0),
    loading: pending,
    error,
    refresh,
  };
};

/**
 * Composable pour le DÉTAIL d'une offre (page /a-propos/recrutement/[slug]).
 *
 * ⚠️ `await` DÉLIBÉRÉ : la page doit pouvoir décider d'un 404 de façon
 * SYNCHRONE dans son setup. Sans cette attente, le `throw createError` part
 * après que Nitro a figé le statut de la réponse → la page d'erreur s'affiche
 * mais le serveur répond **200** (soft 404 : indexable, brûle du crawl budget).
 * Mesuré sur ce repo : c'est le défaut du pattern `watchEffect` utilisé par
 * `/dossiers/[slug]`, qui renvoie lui aussi 200 sur un slug inconnu.
 *
 * @example
 * const { job, error } = await useVpJob(() => route.params.slug as string);
 */
export const useVpJob = async (slug: string | Ref<string>) => {
  const key = computed(() => `vp-job-${unref(slug)}`);

  const asyncData = useAsyncData(
    key.value,
    () => $fetch<{ job: VpJob }>(`/api/vp-jobs/${unref(slug)}`),
    { watch: [() => unref(slug)] },
  );

  // Bloque le rendu SSR jusqu'à la résolution : l'appelant peut alors lire
  // `job`/`error` immédiatement et lever un vrai 404.
  await asyncData;

  const { data, pending, error, refresh } = asyncData;

  return {
    job: computed<VpJob | undefined>(() => data.value?.job),
    loading: pending,
    error,
    refresh,
  };
};
