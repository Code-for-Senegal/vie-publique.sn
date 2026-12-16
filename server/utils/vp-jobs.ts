import type { VpJob } from '~~/types/vp-job';

type JobStateFields = Pick<VpJob, 'job_status' | 'deadline'>;

/** Date du jour au format `YYYY-MM-DD`. Dakar est en UTC toute l'année. */
const todayIso = (): string => new Date().toISOString().slice(0, 10);

/**
 * Une offre `open` dont la date limite est dépassée est présentée comme
 * `closed` : le rédacteur n'a pas à repasser au CMS le lendemain de l'échéance.
 * Le jour de la date limite reste ouvert (échéance incluse).
 *
 * Les dates sont des `YYYY-MM-DD` : la comparaison de chaînes suffit.
 */
export function withEffectiveJobState<T extends JobStateFields>(job: T): T {
  if (job.job_status === 'open' && job.deadline && job.deadline < todayIso()) {
    return { ...job, job_status: 'closed' };
  }
  return job;
}

/**
 * Tri par date limite. Les offres sans date limite passent en dernier ;
 * à date égale, l'ordre manuel du CMS (ordre d'entrée) est conservé.
 */
export function sortJobsByDeadline<T extends JobStateFields>(
  jobs: T[],
  direction: 'asc' | 'desc',
): T[] {
  return [...jobs].sort((a, b) => {
    if (!a.deadline && !b.deadline) return 0;
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    const order = a.deadline.localeCompare(b.deadline);
    return direction === 'asc' ? order : -order;
  });
}
