<script setup lang="ts">
/**
 * Une section de la page longue : ancre, numéro, titre focalisable (le sommaire
 * mobile y porte le focus) et bouton « Partager » qui copie l'URL de la section.
 */
interface Props {
  id: string;
  numero: string;
  /** Rubrique courte, au-dessus du titre. */
  kicker: string;
  title: string;
  /** La première section porte le <h1> de la page. */
  main?: boolean;
  /** Filtres locaux à conserver dans le lien partagé. */
  shareQuery?: Record<string, string>;
}

withDefaults(defineProps<Props>(), { main: false, shareQuery: () => ({}) });
</script>

<template>
  <section
    :id="id"
    :aria-labelledby="`${id}-titre`"
    class="obs-rule scroll-mt-16 border-b py-12 last:border-b-0 sm:py-16 lg:scroll-mt-4"
  >
    <header class="mb-8">
      <div class="flex items-center justify-between gap-4">
        <p class="obs-t3 text-xs font-semibold uppercase tracking-[0.14em]">
          <span class="obs-num">{{ numero }}</span> · {{ kicker }}
        </p>
        <MigrationsShareButton :hash="id" :query="shareQuery" />
      </div>
      <component
        :is="main ? 'h1' : 'h2'"
        :id="`${id}-titre`"
        tabindex="-1"
        class="obs-t1 mt-3 max-w-3xl font-semibold tracking-tight"
        :class="
          main
            ? 'text-[32px] leading-[1.12] sm:text-[40px] lg:text-[46px]'
            : 'text-[26px] leading-tight sm:text-[32px]'
        "
      >
        {{ title }}
      </component>
    </header>
    <slot />
  </section>
</template>
