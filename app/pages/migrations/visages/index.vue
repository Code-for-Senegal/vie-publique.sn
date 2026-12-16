<script setup lang="ts">
import { PORTRAIT_SITUATION } from '#shared/migrations-editorial';
import { MIGRATIONS_PATHS, MIGRATIONS_TITLE_TEMPLATE } from '~/config/migrations';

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
const { portraits, attribution, updatedAt, demo, priv, excluded } = await useMigrationsDirectory();

// Filtres : lus dans l'URL de façon SYNCHRONE (lien partagé rendu côté serveur),
// puis gardés en mémoire. Un clic ne touche ni l'URL ni l'historique.
const queryValue = (key: string) => {
  const raw = route.query[key];
  return typeof raw === 'string' ? raw : '';
};
const search = ref(queryValue('q'));
const year = ref(queryValue('annee'));
const place = ref(queryValue('localite'));
const status = ref(queryValue('situation') in PORTRAIT_SITUATION ? queryValue('situation') : '');

const updatedLabel = updatedAt
  ? new Date(`${updatedAt}T00:00:00Z`).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
  : null;

// Mesure d'audience : l'annuaire a été ouvert. Aucun nom ni texte de recherche n'est transmis.
onMounted(() =>
  useMigrationsAnalytics().track('migrations_view_portraits', { surface: 'annuaire' }),
);

// ─── SEO (en dernier : rien au-dessus ne doit être déclaré après) ────────────

const seoTitle = 'Migrants disparus sur la route des Canaries';
const seoDescription =
  'Des familles recherchent un proche parti vers les Canaries. Des portraits publiés avec leur accord : ce que l’on sait de chaque signalement, avec sa date.';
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
  titleTemplate: MIGRATIONS_TITLE_TEMPLATE,
  link: [{ rel: 'canonical', href: `${siteUrl}${MIGRATIONS_PATHS.faces}` }],
});
</script>

<template>
  <div>
    <!-- Aperçu de développement : retiré du build de production -->
    <DevOnly>
      <p v-if="priv" class="obs-directory-demo" role="status">
        <strong>Prévisualisation privée</strong> · {{ portraits.length }} fiches en cours de
        validation, lues dans le dossier hors dépôt. Rien n’est publié ni publiable en l’état.
        <template v-if="excluded">
          Écartées : {{ excluded.mineur }} (mineur ou enfant mentionné), {{ excluded.retrait }}
          (retrait à vérifier).
        </template>
      </p>
      <p v-else-if="demo" class="obs-directory-demo" role="status">
        Aperçu de développement · portraits <strong>fictifs</strong>, absents du site public.
      </p>
    </DevOnly>

    <MigrationsPageBand title="Les visages du drame" crumb="Les visages du drame">
      <p>
        Des familles recherchent un proche parti vers les Canaries. Chaque portrait dit ce que l’on
        sait du signalement, et à quelle date.
      </p>
    </MigrationsPageBand>

    <div class="obs-wrap obs-directory">
      <section aria-labelledby="portraits-titre">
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
            Chaque portrait paraît après vérification, avec l’accord de la famille.
          </p>
        </div>
      </section>

      <footer class="obs-rule obs-t2 mt-14 border-t pt-6 text-sm leading-relaxed">
        <p class="max-w-2xl">
          Cette galerie ne réunit que les portraits publiés avec l’accord des familles. Elle n’est
          pas une liste des personnes disparues et ne s’ajoute à aucun décompte.
          <template v-if="attribution">
            Elle s’appuie sur le travail de documentation mené depuis novembre 2023 par le
            journaliste Ayoba Faye dans le cadre de l’initiative #PortésDisparus.
          </template>
        </p>
        <p class="mt-3 max-w-2xl">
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
  padding-block: 2rem 4rem;
}

.obs-directory-demo {
  padding: 0.5rem 1.25rem;
  background: var(--obs-sand);
  color: #102532;
  font-size: 0.8125rem;
  text-align: center;
}

.obs-directory-empty {
  max-width: 44rem;
  margin-top: 1.5rem;
  padding: 2rem 0 0.5rem;
  border-top: 1px solid var(--obs-rule);
}
</style>
