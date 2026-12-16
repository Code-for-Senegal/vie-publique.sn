<script setup lang="ts">
import { MIGRATIONS_NAME, MIGRATIONS_PATHS } from '~/config/migrations';

/**
 * Bandeau d'ouverture d'une page secondaire de l'Observatoire (Ressources,
 * annuaire des portraits) : bleu océan, plus compact que celui du tableau de
 * bord. Porte le fil d'Ariane (retour au tableau de bord) et l'unique <h1>.
 */
defineProps<{
  title: string;
  /** Page en cours, dernier élément du fil d'Ariane. */
  crumb: string;
}>();
</script>

<template>
  <header class="obs-dark obs-band">
    <div class="obs-wrap">
      <nav aria-label="Fil d’Ariane" class="text-[13px]">
        <ol class="obs-t3 flex flex-wrap items-center gap-x-2 gap-y-1">
          <li>
            <MigrationsNavLink :path="MIGRATIONS_PATHS.dashboard" class="obs-band-crumb obs-touch">
              {{ MIGRATIONS_NAME }}
            </MigrationsNavLink>
          </li>
          <li aria-hidden="true">›</li>
          <li class="obs-t2" aria-current="page">{{ crumb }}</li>
        </ol>
      </nav>
      <h1
        id="page-titre"
        tabindex="-1"
        class="obs-serif obs-t1 mt-5 max-w-3xl text-[32px] leading-[1.1] sm:text-[44px]"
      >
        {{ title }}
      </h1>
      <div class="obs-t2 mt-4 max-w-2xl text-[17px] leading-relaxed sm:text-lg">
        <slot />
      </div>
      <slot name="nav" />
    </div>
  </header>
</template>

<style scoped>
.obs-band {
  padding-block: 1.5rem 2.25rem;
}

@media (min-width: 640px) {
  .obs-band {
    padding-block: 2rem 3rem;
  }
}

.obs-band-crumb {
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 3px;
}

.obs-band-crumb:hover {
  color: var(--obs-ink);
  text-decoration-color: currentcolor;
}
</style>
