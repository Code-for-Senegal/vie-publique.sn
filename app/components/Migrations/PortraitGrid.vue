<script setup lang="ts">
import { PORTRAIT_SITUATION } from '#shared/migrations-editorial';
import type { MigrationsPortraitCard } from '~~/types/migrations';

/**
 * Grille de portraits, commune au tableau de bord (sélection) et à l'annuaire.
 * Chaque portrait mène à sa fiche (/migrations/visages/<slug>).
 *
 * Ne reçoit que des CARTES publiques : nom d'affichage autorisé, date ou année
 * des dernières nouvelles, localité si validée. Pas de mise en scène : ni
 * animation, ni compteur. Une disparition n'est pas un décès : la situation
 * vérifiée de chaque personne est toujours écrite.
 *
 * Les portraits avec photographie partagent un même cadre (dimensions réservées :
 * aucun décalage au chargement) ; ceux qui n'en ont pas sont présentés en cartes
 * de texte compactes, sans image de remplacement.
 *
 * Alignement : photographie, nom et précisions occupent trois rangées communes à toute
 * une ligne de cartes (`subgrid`). Un nom sur deux lignes ne décale donc plus les
 * précisions des cartes voisines ; le nom complet reste affiché en entier.
 */
const props = defineProps<{ portraits: MigrationsPortraitCard[] }>();

const portraitLink = useMigrationsPortraitLink();
const withPhoto = computed(() => props.portraits.filter((p) => p.photo));
const withoutPhoto = computed(() => props.portraits.filter((p) => !p.photo));

/** Ligne de situation : « Sans nouvelles depuis mars 2025 ». */
const situation = (p: MigrationsPortraitCard) => {
  // Fiche en attente (prévisualisation privée) : rien n'est affirmé sur la situation.
  if (p.statut === 'a-verifier')
    return [
      p.dernieresNouvelles && `Dernier contact : ${p.dernieresNouvelles}`,
      p.departLieu && `Départ rapporté : ${p.departLieu}`,
    ]
      .filter(Boolean)
      .join(' · ');
  // Signalement daté : la situation d'aujourd'hui n'est pas affirmée.
  if (p.statut === 'signale') return `Signalé sans nouvelles en ${p.signalement}`;
  return p.statut === 'disparu'
    ? `Sans nouvelles depuis ${p.dernieresNouvelles}`
    : `${PORTRAIT_SITUATION[p.statut]} · dernières nouvelles : ${p.dernieresNouvelles}`;
};
/** « 23 ans · Thiaroye » : seulement ce qui est connu. */
const identity = (p: MigrationsPortraitCard) => [p.age, p.localite].filter(Boolean).join(' · ');
</script>

<template>
  <div>
    <!-- Portraits avec photographie : un même cadre pour tous -->
    <ul
      v-if="withPhoto.length"
      class="obs-portrait-grid grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4"
    >
      <li v-for="portrait in withPhoto" :key="portrait.id">
        <NuxtLink :to="portraitLink(portrait.slug)" class="group block">
          <MigrationsPhoto
            :photo="{ ...portrait.photo!, alt: `Portrait de ${portrait.nomPublic}` }"
            ratio="4/5"
            sizes="(min-width: 1024px) 16rem, 46vw"
            bare
          />
          <span class="obs-serif obs-t1 mt-3 block text-lg leading-snug group-hover:underline">
            {{ portrait.nomPublic }}
          </span>
          <!-- Précisions regroupées : elles partent de la même hauteur sur toute la ligne -->
          <span class="block">
            <span v-if="identity(portrait)" class="obs-t2 mt-0.5 block text-sm">
              {{ identity(portrait) }}
            </span>
            <span v-if="situation(portrait)" class="obs-t3 block text-sm">
              {{ situation(portrait) }}
            </span>
            <span v-if="portrait.statut === 'a-verifier'" class="obs-portrait-pending">
              À vérifier
            </span>
          </span>
        </NuxtLink>
      </li>
    </ul>

    <!-- Portraits sans photographie : cartes de texte, sans image de remplacement -->
    <ul
      v-if="withoutPhoto.length"
      class="grid grid-cols-2 gap-x-4 sm:gap-x-6 lg:grid-cols-4"
      :class="{ 'mt-10': withPhoto.length }"
    >
      <li v-for="portrait in withoutPhoto" :key="portrait.id">
        <NuxtLink :to="portraitLink(portrait.slug)" class="obs-portrait-text group">
          <span class="obs-serif obs-t1 block text-lg leading-snug group-hover:underline">
            {{ portrait.nomPublic }}
          </span>
          <span v-if="identity(portrait)" class="obs-t2 mt-0.5 block text-sm">
            {{ identity(portrait) }}
          </span>
          <span v-if="situation(portrait)" class="obs-t3 block text-sm">
            {{ situation(portrait) }}
          </span>
          <span v-if="portrait.statut === 'a-verifier'" class="obs-portrait-pending">
            À vérifier
          </span>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* Trois rangées par carte (photographie, nom, précisions), partagées par toute la ligne. */
@supports (grid-template-rows: subgrid) {
  .obs-portrait-grid > li,
  .obs-portrait-grid > li > a {
    display: grid;
    grid-row: span 3;
    grid-template-rows: subgrid;
    row-gap: 0;
  }
}

/* Prévisualisation privée : fiche en attente de vérification. */
.obs-portrait-pending {
  display: inline-block;
  margin-top: 0.35rem;
  padding: 0.05rem 0.45rem;
  border: 1px dashed var(--obs-ink-3);
  border-radius: 999px;
  color: var(--obs-ink-3);
  font-size: 0.6875rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.obs-portrait-text {
  display: block;
  height: 100%;
  padding: 1rem 0 1.1rem;
  border-top: 1px solid var(--obs-rule);
}
</style>
