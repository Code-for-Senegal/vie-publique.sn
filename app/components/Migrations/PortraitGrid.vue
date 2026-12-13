<script setup lang="ts">
import { PORTRAIT_STATUS } from '#shared/migrations-editorial';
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
 */
const props = defineProps<{ portraits: MigrationsPortraitCard[] }>();

const portraitLink = useMigrationsPortraitLink();
const withPhoto = computed(() => props.portraits.filter((p) => p.photo));
const withoutPhoto = computed(() => props.portraits.filter((p) => !p.photo));

/** Ligne de situation : « Sans nouvelles depuis mars 2025 ». */
const situation = (p: MigrationsPortraitCard) =>
  p.statut === 'disparu'
    ? `Sans nouvelles depuis ${p.dernieresNouvelles}`
    : `${PORTRAIT_STATUS[p.statut]} · dernières nouvelles : ${p.dernieresNouvelles}`;
</script>

<template>
  <div>
    <!-- Portraits avec photographie : un même cadre pour tous -->
    <ul
      v-if="withPhoto.length"
      class="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4"
    >
      <li v-for="portrait in withPhoto" :key="portrait.id">
        <NuxtLink :to="portraitLink(portrait.slug)" class="group block">
          <MigrationsPhoto
            :photo="{ ...portrait.photo!, alt: `Portrait de ${portrait.nomPublic}` }"
            ratio="4/5"
            sizes="(min-width: 1024px) 16rem, (min-width: 640px) 30vw, 46vw"
            bare
          />
          <span class="obs-serif obs-t1 mt-3 block text-lg leading-snug group-hover:underline">
            {{ portrait.nomPublic }}
          </span>
          <span class="obs-t2 mt-0.5 block text-sm">{{ situation(portrait) }}</span>
          <span v-if="portrait.localite" class="obs-t3 block text-sm">
            {{ portrait.localite }}
          </span>
        </NuxtLink>
      </li>
    </ul>

    <!-- Portraits sans photographie : cartes de texte, sans image de remplacement -->
    <ul
      v-if="withoutPhoto.length"
      class="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3"
      :class="{ 'mt-10': withPhoto.length }"
    >
      <li v-for="portrait in withoutPhoto" :key="portrait.id">
        <NuxtLink :to="portraitLink(portrait.slug)" class="obs-portrait-text group">
          <span class="obs-serif obs-t1 block text-lg leading-snug group-hover:underline">
            {{ portrait.nomPublic
            }}<template v-if="portrait.age">
              <span class="obs-t3 font-sans text-sm">, {{ portrait.age }}</span></template
            >
          </span>
          <span class="obs-t2 mt-1 block text-sm">{{ situation(portrait) }}</span>
          <span v-if="portrait.localite" class="obs-t3 block text-sm">
            {{ portrait.localite }}
          </span>
          <span class="obs-accent mt-2 block text-sm font-medium">Lire le portrait</span>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.obs-portrait-text {
  display: block;
  height: 100%;
  padding: 1rem 0 1.1rem;
  border-top: 1px solid var(--obs-rule);
}
</style>
