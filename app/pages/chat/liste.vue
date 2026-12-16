<script setup lang="ts">
import {
  CHAT_ASSISTANT_NAME,
  CHAT_ASSISTANT_TAGLINE,
  CHAT_CORPUS_RAG,
  CHAT_VOCAL_VARIANTS,
  findChatVariant,
} from '~/config/chat-variants';
import type { ChatVariant } from '~~/types/chat';

/**
 * Les boutons de la page : l'interface vocale de chaque variante, dans l'ordre
 * de `CHAT_VOCAL_VARIANTS`. Les pages `/chat/<id>` (coquille classique) ne sont
 * plus listées ici mais restent joignables par leur URL.
 */
const variantesVocales = CHAT_VOCAL_VARIANTS.map(findChatVariant).filter((v): v is ChatVariant =>
  Boolean(v?.available),
);

/**
 * Page d'atterrissage du banc d'essai, GÉNÉRÉE DEPUIS LE REGISTRE : une liste
 * écrite à la main serait périmée au deuxième POC.
 */

// Voir `chat/[variant].vue` pour le détail : noindex, hors sitemap, pas de
// Disallow robots.txt.
useHead({
  title: `${CHAT_ASSISTANT_NAME} — variantes en test`,
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
});
</script>

<template>
  <div class="mx-auto max-w-2xl px-4 py-12 sm:py-16">
    <h1 class="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
      {{ CHAT_ASSISTANT_NAME }}
    </h1>
    <p class="mt-3 text-gray-600 dark:text-gray-300">{{ CHAT_ASSISTANT_TAGLINE }}</p>

    <!-- Une seule liste : chaque bouton ouvre l'interface vocale d'une variante.
         Même recherche et même réponse pour toutes, seules la dictée et la voix
         changent : la ligne sous le libellé (`description` du registre) dit ce
         que le testeur va entendre.

         ⚠️ `<NuxtLink>` est écrit EN DUR dans le template, donc résolu à la
         compilation. Si un lien doit un jour passer par `<component :is>`,
         importer `NuxtLink` de `#components` et le passer en IDENTIFIANT, jamais
         en chaîne `'NuxtLink'` : Vue rendrait un `<NuxtLink>` littéral, sans
         `href` et SANS erreur en console (cf. etat-senegal/*). -->
    <ul v-if="variantesVocales.length" class="mt-10 space-y-3">
      <li v-for="variante in variantesVocales" :key="variante.id">
        <NuxtLink
          :to="`/chat/vocal/${variante.id}`"
          class="bg-primary-50 hover:bg-primary-100 group flex items-center gap-4 rounded-2xl p-4 transition-colors dark:bg-gray-800 dark:hover:bg-gray-700"
        >
          <span
            class="bg-primary-600 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
          >
            <UIcon name="i-lucide-mic" class="h-5 w-5" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block font-semibold text-gray-900 dark:text-white">
              {{ variante.label }}
            </span>
            <span class="mt-0.5 block text-sm text-gray-600 dark:text-gray-300">
              {{ variante.description }}
            </span>
          </span>
          <UIcon
            name="i-heroicons-arrow-right"
            class="h-5 w-5 shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5"
          />
        </NuxtLink>
      </li>
    </ul>

    <section class="mt-10 rounded-2xl bg-gray-50 p-5 dark:bg-gray-800">
      <h2 class="flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
        <UIcon name="i-heroicons-book-open" class="h-5 w-5 text-gray-500 dark:text-gray-400" />
        {{ CHAT_CORPUS_RAG.title }}
      </h2>
      <p class="mt-2 text-sm text-gray-600 dark:text-gray-300">{{ CHAT_CORPUS_RAG.summary }}</p>

      <div class="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <h3 class="font-medium text-gray-900 dark:text-white">Indexés</h3>
          <ul class="mt-1.5 space-y-1">
            <li
              v-for="item in CHAT_CORPUS_RAG.included"
              :key="item"
              class="flex items-start gap-1.5 text-gray-600 dark:text-gray-300"
            >
              <UIcon name="i-heroicons-check" class="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
              {{ item }}
            </li>
          </ul>
        </div>
        <div>
          <h3 class="font-medium text-gray-900 dark:text-white">Pas encore indexés</h3>
          <ul class="mt-1.5 space-y-1">
            <li
              v-for="item in CHAT_CORPUS_RAG.excluded"
              :key="item"
              class="flex items-start gap-1.5 text-gray-600 dark:text-gray-300"
            >
              <UIcon name="i-heroicons-minus" class="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
              {{ item }}
            </li>
          </ul>
        </div>
      </div>

      <p class="mt-4 text-xs text-gray-500 dark:text-gray-400">{{ CHAT_CORPUS_RAG.outOfScope }}</p>
    </section>

    <p class="mt-10 text-xs text-gray-400 dark:text-gray-500">
      Plusieurs moteurs sont à l’essai sous la même interface. L’URL identifie le moteur : citez-la
      dans vos retours et vos captures d’écran.
    </p>
  </div>
</template>
