<script setup lang="ts">
import { type MigrationsSectionDef, useMigrationsActiveSection } from '~/config/migrations';

/**
 * Sommaire latéral (ordinateur) : colonne compacte, collée sous l'en-tête, avec
 * la section en cours. Des ancres natives : aucun clic n'est obligatoire, la
 * page se lit en continu. Sert au tableau de bord et à la page Ressources.
 */
defineProps<{ sections: MigrationsSectionDef[] }>();
const active = useMigrationsActiveSection();
</script>

<template>
  <nav aria-label="Sommaire de la page" class="obs-sommaire">
    <p class="obs-t3 mb-3 pl-4 text-[11px] font-semibold uppercase tracking-[0.14em]">Sommaire</p>
    <ol class="obs-rule border-l">
      <li v-for="section in sections" :key="section.id">
        <a
          :href="`#${section.id}`"
          class="obs-navlink -ml-px flex items-baseline gap-2.5 border-l-2 py-1.5 pl-4 text-[13.5px] leading-snug"
          :class="{ 'is-active': section.id === active }"
          :aria-current="section.id === active ? 'location' : undefined"
        >
          <span class="w-4 shrink-0 text-[11px] tabular-nums opacity-70">{{ section.numero }}</span>
          {{ section.label }}
        </a>
      </li>
    </ol>
    <slot />
  </nav>
</template>

<style scoped>
.obs-sommaire {
  position: sticky;
  /* Sous l'en-tête collant (3,5 rem) */
  top: 5.5rem;
  max-height: calc(100vh - 7rem);
  max-height: calc(100dvh - 7rem);
  overflow-y: auto;
}

.obs-navlink {
  border-color: transparent;
  color: var(--obs-ink-2);
}

.obs-navlink:hover {
  color: var(--obs-ink);
}

.obs-navlink.is-active {
  border-color: var(--obs-accent);
  color: var(--obs-ink);
  font-weight: 600;
}
</style>
