<script setup lang="ts">
import { MIGRATIONS_PATHS } from '~/config/migrations';
import type { MigrationsFeaturedPortrait } from '~~/types/migrations';

/**
 * Bandeau « Les visages du drame » : quatre portraits publiés, juste après les chiffres
 * clés du tableau de bord, sur fond sable clair. Chaque photographie mène à sa fiche, avec
 * le prénom d'affichage et l'âge court ; un lien mène à l'annuaire.
 *
 * Présence sobre : ni paragraphe, ni carte, ni ombre, ni défilement automatique. Sur
 * téléphone la rangée défile à la main (défilement natif, aucune bibliothèque). Toutes les
 * photographies partagent le même cadre (dimensions réservées) ; les légendes occupent des
 * rangées communes (`subgrid`) : un prénom sur deux lignes ne décale aucune vignette.
 *
 * Le composant ne reçoit que des portraits publiés (`pickFeaturedPortraits`). Il n'écrit
 * aucune situation (une disparition n'est pas un décès, la fiche dit ce qui est établi) et
 * ne dépend pas de l'année choisie dans les chiffres clés : rien ne rattache ces personnes
 * aux statistiques d'une période.
 */
defineProps<{ portraits: MigrationsFeaturedPortrait[] }>();

const portraitLink = useMigrationsPortraitLink();
/**
 * Clavier, sur téléphone : un portrait à moitié visible qui reçoit le focus est ramené en
 * entier dans la rangée (l'aimantation du défilement le laissait coupé). Sans effet quand
 * les quatre portraits sont déjà visibles.
 */
const reveal = (event: FocusEvent) =>
  (event.target as HTMLElement | null)
    ?.closest('li')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
/** Nom accessible du lien : toujours le nom complet, quel que soit le prénom affiché. */
const linkLabel = (p: MigrationsFeaturedPortrait) =>
  `${p.nomPublic}${p.age ? `, ${p.age}` : ''} : voir la fiche`;
</script>

<template>
  <!-- `data-nosnippet` : prénoms et âges ne sont jamais repris dans un extrait de moteur de recherche -->
  <section class="obs-faces" aria-labelledby="visages-accueil-titre" data-nosnippet>
    <div class="obs-wrap obs-faces-inner">
      <h2 id="visages-accueil-titre" class="obs-serif obs-faces-title">Les visages du drame</h2>

      <ul class="obs-faces-list" @focusin="reveal">
        <li v-for="portrait in portraits" :key="portrait.slug">
          <NuxtLink
            :to="portraitLink(portrait.slug)"
            prefetch-on="interaction"
            class="obs-face"
            :aria-label="linkLabel(portrait)"
          >
            <span class="obs-face-frame">
              <img
                :src="portrait.mini ?? portrait.src"
                :srcset="portrait.mini ? `${portrait.mini} 360w, ${portrait.src} 1000w` : undefined"
                :sizes="portrait.mini ? '(min-width: 640px) 11rem, 38vw' : undefined"
                :alt="`Portrait de ${portrait.nomPublic}`"
                width="360"
                height="450"
                loading="lazy"
                decoding="async"
                :style="{ objectPosition: portrait.cadrage }"
              />
            </span>
            <span class="obs-face-name">{{ portrait.prenom }}</span>
            <!-- Rangée toujours présente : la hauteur des légendes reste commune -->
            <span class="obs-face-age">{{ portrait.age }}</span>
          </NuxtLink>
        </li>
      </ul>

      <p class="obs-faces-more">
        <MigrationsNavLink :path="MIGRATIONS_PATHS.faces" class="obs-faces-all">
          Découvrir leurs histoires <span aria-hidden="true">→</span>
        </MigrationsNavLink>
      </p>
    </div>
  </section>
</template>

<style>
/* Styles sous la classe de thème (comme le reste de la section), sans `scoped`. Fond sable
   clair : transition entre l'ouverture marine et le contenu blanc. */
.theme-migrations .obs-faces {
  border-bottom: 1px solid var(--obs-rule);
  background: var(--obs-sand-soft);
}

.theme-migrations .obs-faces-inner {
  display: grid;
  grid-template-areas: 'titre' 'liste' 'lien';
  grid-template-columns: minmax(0, 1fr);
  gap: 0.9rem;
  padding-block: 1.5rem 1.25rem;
}

.theme-migrations .obs-faces-title {
  grid-area: titre;
  color: var(--obs-ink);
  font-size: 1.4rem;
  line-height: 1.2;
}

.theme-migrations .obs-faces-more {
  grid-area: lien;
}

.theme-migrations .obs-faces-all {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.4rem;
  color: var(--obs-ink);
  font-size: 0.9375rem;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-color: var(--obs-ink-3);
  text-decoration-thickness: 1px;
  text-underline-offset: 0.3em;
}

.theme-migrations .obs-faces-all:hover {
  text-decoration-color: currentColor;
}

/* Téléphone : rangée qui défile à la main, deux portraits et le début du troisième. La
   rangée va jusqu'aux bords de l'écran ; l'aimantation reste souple (`proximity`). */
.theme-migrations .obs-faces-list {
  display: grid;
  grid-area: liste;
  grid-auto-columns: clamp(7.25rem, 37vw, 10rem);
  grid-auto-flow: column;
  grid-template-rows: auto auto auto;
  gap: 0 0.75rem;
  margin-inline: -1.25rem;
  padding-inline: 1.25rem;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-padding-inline: 1.25rem;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
}

.theme-migrations .obs-faces-list::-webkit-scrollbar {
  display: none;
}

/* Trois rangées communes à tous les portraits : photographie, prénom, âge. */
.theme-migrations .obs-faces-list > li,
.theme-migrations .obs-face {
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
}

.theme-migrations .obs-faces-list > li {
  scroll-snap-align: start;
}

.theme-migrations .obs-face {
  color: var(--obs-ink);
}

/* Même cadre pour tous : 4 / 5, image recadrée, visage gardé en haut par défaut. */
.theme-migrations .obs-face-frame {
  display: block;
  overflow: hidden;
  aspect-ratio: 4 / 5;
  background: var(--obs-surface-2);
}

.theme-migrations .obs-face-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.theme-migrations .obs-face-name {
  margin-top: 0.55rem;
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.25;
}

.theme-migrations .obs-face:hover .obs-face-name {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.theme-migrations .obs-face-age {
  min-height: 1.25rem;
  color: var(--obs-ink-3);
  font-size: 0.8125rem;
  line-height: 1.25rem;
}

@media (min-width: 640px) {
  .theme-migrations .obs-faces-inner {
    grid-template-areas: 'titre lien' 'liste liste';
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 1rem 2rem;
    padding-block: 2rem;
  }

  .theme-migrations .obs-faces-title {
    font-size: 1.6rem;
  }

  /* Quatre portraits sur une ligne : plus de défilement. */
  .theme-migrations .obs-faces-list {
    grid-auto-flow: row;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0 1.25rem;
    margin-inline: 0;
    padding-inline: 0;
    overflow: visible;
  }
}

/* Ordinateur : titre et lien à gauche (≈ 30 %), les quatre portraits à droite (≈ 70 %),
   répartis sur toute la largeur de leur colonne. La largeur des photographies est bornée :
   le bandeau reste compact. */
@media (min-width: 1024px) {
  .theme-migrations .obs-faces-inner {
    grid-template-areas: 'titre liste' 'lien liste';
    grid-template-columns: minmax(0, 3fr) minmax(0, 7fr);
    grid-template-rows: auto 1fr;
    align-items: start;
    gap: 0.5rem 2.5rem;
    padding-block: 1.75rem;
  }

  .theme-migrations .obs-faces-title {
    align-self: end;
    font-size: 1.9rem;
    line-height: 1.15;
    text-wrap: balance;
  }

  .theme-migrations .obs-faces-list {
    grid-row: 1 / -1;
    grid-template-columns: repeat(4, minmax(0, 10rem));
    justify-content: space-between;
  }
}
</style>
