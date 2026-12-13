<script setup lang="ts">
import { PORTRAIT_STATUS } from '#shared/migrations-editorial';
import { MIGRATIONS_PATHS } from '~/config/migrations';

/**
 * Annuaire des portraits — `/migrations/visages`.
 *
 * Seules les fiches PUBLIÉES y figurent : validées, avec l'accord de diffusion de
 * la famille, sans mineur identifiable (voir toPublicPortraits). La page charge
 * les CARTES des portraits, jamais leurs récits (ils restent dans les fiches).
 *
 * La galerie n'est ni un bilan, ni une liste exhaustive des personnes disparues :
 * c'est écrit, et le nombre affiché est celui des portraits publiés.
 */
definePageMeta({ layout: 'migrations', colorMode: 'light' });

const route = useRoute();
const { portraits, attribution, updatedAt, demo } = await useMigrationsDirectory();

// Filtres : lus dans l'URL de façon SYNCHRONE (lien partagé rendu côté serveur),
// puis gardés en mémoire. Un clic ne touche ni l'URL ni l'historique.
const queryValue = (key: string) => {
  const raw = route.query[key];
  return typeof raw === 'string' ? raw : '';
};
const search = ref(queryValue('q'));
const year = ref(queryValue('annee'));
const place = ref(queryValue('localite'));
const status = ref(queryValue('situation') in PORTRAIT_STATUS ? queryValue('situation') : '');

const updatedLabel = updatedAt
  ? new Date(`${updatedAt}T00:00:00Z`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
  : null;

// ─── SEO (en dernier : rien au-dessus ne doit être déclaré après) ────────────

const seoTitle = 'Les visages du drame – Migrants disparus sur la route des Canaries';
const seoDescription =
  'Des familles recherchent un proche parti vers les Canaries. Des portraits publiés avec leur accord, après vérification : leur histoire et les dernières informations connues.';
const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://www.vie-publique.sn').replace(
  /\/$/,
  '',
);

useSeoMeta({
  title: seoTitle,
  description: seoDescription,
  ogUrl: `${siteUrl}${MIGRATIONS_PATHS.faces}`,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  twitterTitle: seoTitle,
  twitterDescription: seoDescription,
});
useHead({
  titleTemplate: '%s | Observatoire des migrations',
  link: [{ rel: 'canonical', href: `${siteUrl}${MIGRATIONS_PATHS.faces}` }],
});
</script>

<template>
  <div>
    <!-- Aperçu de développement : retiré du build de production -->
    <DevOnly>
      <p v-if="demo" class="obs-directory-demo" role="status">
        Aperçu de développement · portraits <strong>fictifs</strong>, absents du site public.
      </p>
    </DevOnly>

    <MigrationsPageBand title="Les visages du drame" crumb="Les visages du drame">
      <p>
        Derrière les chiffres, des personnes. Des familles recherchent un proche parti vers les
        Canaries et dont elles sont sans nouvelles. Ces portraits retracent leur histoire et les
        dernières informations vérifiées.
      </p>
    </MigrationsPageBand>

    <div class="obs-wrap obs-directory">
      <!-- Ce que cette rubrique est, et ce qu'elle n'est pas -->
      <section aria-labelledby="rubrique-titre" class="obs-directory-intro">
        <div class="min-w-0">
          <h2 id="rubrique-titre" class="obs-block-title">Une rubrique, pas un bilan</h2>
          <p class="obs-t2 mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base">
            Chaque portrait est publié avec l’accord de la famille, après vérification de la
            situation actuelle de la personne. Une disparition n’est pas un décès : la situation
            vérifiée est toujours écrite.
          </p>
          <p class="obs-t2 mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base">
            Cette galerie n’est pas une liste des personnes disparues : elle ne réunit que les
            portraits publiés à ce jour, et ne s’ajoute à aucun décompte de l’Observatoire.
          </p>
        </div>

        <!-- Présentation de l'initiative partenaire : affichée seulement après accord -->
        <div v-if="attribution" class="min-w-0">
          <h2 class="obs-block-title">L’initiative #PortésDisparus</h2>
          <p class="obs-t2 mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base">
            Cette rubrique s’appuie sur le travail de documentation mené depuis novembre 2023 par le
            journaliste Ayoba Faye dans le cadre de l’initiative #PortésDisparus. L’Observatoire
            n’en reprend que les portraits validés avec lui et avec les familles.
          </p>
        </div>
      </section>

      <section aria-labelledby="portraits-titre" class="mt-12">
        <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="portraits-titre" class="obs-t1 text-[24px] font-semibold tracking-tight">
            Les portraits
          </h2>
          <p v-if="updatedLabel" class="obs-t3 text-sm">
            Dernière actualisation : {{ updatedLabel }}
          </p>
        </div>

        <MigrationsPortraits
          v-if="portraits.length"
          v-model:search="search"
          v-model:year="year"
          v-model:place="place"
          v-model:status="status"
          class="mt-6"
          :portraits="portraits"
        />
        <!-- État vide : dit ce qui sera publié, sans rien simuler -->
        <div v-else class="obs-directory-empty">
          <p class="obs-serif obs-t1 text-2xl leading-snug sm:text-[28px]">
            Les premiers portraits sont en cours de vérification.
          </p>
          <p class="obs-t2 mt-4 max-w-xl text-[15px] leading-relaxed">
            Aucun portrait n’est mis en ligne automatiquement. Les premiers paraîtront ici dès que
            la situation de chaque personne aura été vérifiée et que sa famille aura donné son
            accord.
          </p>
        </div>
      </section>

      <footer class="obs-rule obs-t2 mt-14 border-t pt-6 text-sm leading-relaxed">
        <p class="max-w-2xl">
          Vous êtes un proche d’une personne présentée ici, ou vous constatez une erreur ?
          <NuxtLink to="/contact" class="obs-link">Demander une correction ou un retrait</NuxtLink>.
          Un portrait peut être retiré à tout moment à la demande de la famille.
        </p>
        <p class="mt-4">
          <MigrationsNavLink :path="MIGRATIONS_PATHS.dashboard" hash="visages" class="obs-link">
            <span aria-hidden="true">←</span> Retour au tableau de bord
          </MigrationsNavLink>
        </p>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.obs-directory {
  padding-block: 2.75rem 4rem;
}

.obs-directory-demo {
  padding: 0.5rem 1.25rem;
  background: var(--obs-sand);
  color: #102532;
  font-size: 0.8125rem;
  text-align: center;
}

.obs-directory-intro {
  display: grid;
  gap: 2rem 4rem;
}

@media (min-width: 1024px) {
  .obs-directory-intro {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.obs-directory-empty {
  max-width: 44rem;
  margin-top: 1.5rem;
  padding: 2rem 0 0.5rem;
  border-top: 2px solid var(--obs-ink);
}
</style>
