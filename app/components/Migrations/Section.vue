<script setup lang="ts">
/**
 * Une section de la page longue : ancre, numéro, titre focalisable (le sommaire
 * mobile y porte le focus), chapeau d'une phrase et bouton « Partager » qui copie
 * l'URL de la section avec ses filtres locaux.
 */
interface Props {
  id: string;
  numero: string;
  /** Rubrique courte, au-dessus du titre. */
  kicker: string;
  title: string;
  /** Une phrase, sous le titre. */
  lead?: string;
  /** Filtres locaux à conserver dans le lien partagé. */
  shareQuery?: Record<string, string>;
}

withDefaults(defineProps<Props>(), { lead: undefined, shareQuery: () => ({}) });
</script>

<template>
  <section
    :id="id"
    :aria-labelledby="`${id}-titre`"
    class="obs-section obs-rule scroll-mt-14 border-b py-12 last:border-b-0 sm:py-16"
  >
    <header class="mb-9">
      <div class="flex items-center justify-between gap-4">
        <p class="obs-t3 text-xs font-semibold uppercase tracking-[0.14em]">
          <span class="obs-num">{{ numero }}</span> · {{ kicker }}
        </p>
        <MigrationsShareButton :hash="id" :query="shareQuery" class="text-xs" />
      </div>
      <h2
        :id="`${id}-titre`"
        tabindex="-1"
        class="obs-t1 mt-3 max-w-3xl text-[27px] font-semibold leading-tight tracking-tight sm:text-[34px]"
      >
        {{ title }}
      </h2>
      <p v-if="lead || $slots.lead" class="obs-lead mt-4">
        <slot name="lead">{{ lead }}</slot>
      </p>
    </header>
    <slot />
  </section>
</template>
