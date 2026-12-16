import { useLocalStorage } from '@vueuse/core';
// Chemins RELATIFS : sous vitest, `~` pointe sur la racine du dépôt et non sur
// `app/`, et ce fichier doit rester importable par test/unit/voice/file-lecture.
import {
  creerTamponPhrases,
  moteurLecture,
  nettoyerPourLecture,
  vautLaPeineDEtreLu,
} from '../lib/voice';
import type { TamponPhrases } from '../lib/voice/phrases';
import type { EnoncePrepare } from '../lib/voice/types';

/**
 * Lecture vocale de la réponse AU FIL du flux SSE.
 *
 * Le point clé : on ne lit pas la réponse une fois terminée. Les tokens sont
 * bufferisés, découpés en phrases (`creerTamponPhrases`), nettoyés
 * (`nettoyerPourLecture`) et envoyés à la synthèse dès qu'une phrase est
 * complète. Sinon on attendrait la fin de la génération pour entendre le premier
 * mot, et le streaming ne servirait plus à rien.
 *
 * La file est SÉRIALISÉE par la promesse de `parler()` : sans elle, les phrases
 * se chevaucheraient.
 *
 * UNE PHRASE D'AVANCE : quand le moteur sait `preparer()` (moteur serveur), la
 * synthèse de la phrase N+1 est lancée dès que la LECTURE de N commence. Sans
 * cela elle ne partait qu'à la fin de N, et son temps de synthèse (3 à 15 s)
 * s'entendait comme un silence entre chaque phrase. Une seule d'avance, jamais
 * plus : `/speak` est limité à 60 requêtes/min par IP, la clé Kiriku d'AI Hub
 * à 30/min pour TOUS les visiteurs, et chaque phrase préparée puis coupée est
 * une requête perdue.
 */

/** Sourdine mémorisée entre les sessions. Clé versionnée pour pouvoir migrer. */
const CLE_ACTIF = 'vp-chat-voix-lecture-v1';

export interface OptionsLectureVocale {
  lang: Ref<string> | ComputedRef<string>;
  /** Profil vocal du serveur, fixé par la variante. Absent = voix par défaut. */
  profil?: string;
  /**
   * Mémoriser le son activé entre les sessions (défaut). `false` pour une
   * interface qui décide elle-même quand lire — l'interface vocale lit les
   * réponses aux questions DICTÉES —, sans toucher à la sourdine mémorisée
   * du chat classique, qui partage la même clé.
   */
  memoriser?: boolean;
}

export function useLectureVocale(options: OptionsLectureVocale) {
  const moteur = shallowRef<ReturnType<typeof moteurLecture>>(null);

  /**
   * SILENCE PAR DÉFAUT — décision, pas un oubli. Un service public ne se met pas
   * à parler sans qu'on le lui demande. Le clic d'activation sert au passage à
   * consommer l'activation utilisateur exigée par iOS : voir `basculer()`, qui
   * DOIT amorcer le moteur — lever ce drapeau ne débloque rien à lui seul.
   */
  const actif = options.memoriser === false ? ref(false) : useLocalStorage(CLE_ACTIF, false);

  const enLecture = ref(false);
  /**
   * Dernier échec de lecture, destiné à l'utilisateur.
   *
   * ⚠️ Avant le 2026-09-05, un énoncé qui échouait ne laissait qu'un
   * `console.warn` : le bouton semblait ne rien faire, et il a fallu lire le
   * réseau pour comprendre que le service de synthèse rechargeait son modèle.
   * Un silence n'est pas un message.
   */
  const erreur = ref<string | null>(null);

  let tampon: TamponPhrases = creerTamponPhrases();
  let file: string[] = [];
  /** Phrase sortie de la file et déjà en cours de synthèse. Une seule à la fois. */
  let avance: Promise<EnoncePrepare> | null = null;
  /** Vrai pendant qu'un énoncé PRÉPARÉ est joué : seule fenêtre où l'on anticipe. */
  let enonceEnCours = false;
  let vidageEnCours = false;
  let abandon: AbortController | null = null;

  onMounted(() => {
    moteur.value = moteurLecture(options.lang.value);
  });

  // La langue peut changer (variante wolof) : le moteur capable n'est alors plus
  // le même — Web Speech n'a aucune voix wolof, c'est le moteur serveur qui lit.
  watch(
    () => options.lang.value,
    (langue) => {
      if (moteur.value) moteur.value = moteurLecture(langue);
    },
  );

  const disponible = computed(() => moteur.value !== null);

  function arreter() {
    // Le même contrôleur porte la lecture en cours ET la synthèse anticipée :
    // l'abandonner coupe les deux. La phrase d'avance est oubliée ici, pour
    // qu'aucune phrase d'une réponse précédente ne soit lue après un arrêt.
    abandon?.abort();
    abandon = null;
    file = [];
    avance = null;
    enonceEnCours = false;
    tampon = creerTamponPhrases();
    enLecture.value = false;
    // ⚠️ Le message décrit L'ÉPISODE de lecture qu'on vient d'interrompre, pas
    // un état durable. Sans cette ligne il survivait indéfiniment : `basculer()`
    // était le seul à l'effacer, donc une phrase ratée laissait « la lecture
    // n'a pas abouti » affiché sous toutes les réponses SUIVANTES, lues
    // correctement — constaté le 2026-09-06, et un vestige pareil fausse tout
    // diagnostic. La frontière est ici parce que `Shell.vue` appelle `arreter()`
    // au départ de chaque nouvelle question. Surtout PAS à chaque phrase : le
    // message doit survivre à la fin de la réponse en cours, sinon la phrase
    // suivante l'efface avant que personne ne l'ait lu.
    erreur.value = null;
  }

  function signalerEchec(echec: unknown) {
    // Un énoncé qui échoue ne doit pas tuer la lecture : on passe au
    // suivant. Mais on le DIT — l'utilisateur a le texte sous les yeux,
    // il n'a aucune raison de deviner pourquoi rien ne sort.
    console.warn('[voix] énoncé non lu', echec);
    erreur.value = 'La lecture à voix haute n’a pas abouti. Le texte reste affiché.';
  }

  /**
   * Lance la synthèse de la phrase suivante, si elle existe et qu'aucune n'est
   * déjà en avance. Appelée quand la lecture d'un énoncé commence, et quand une
   * phrase entre dans la file pendant cette lecture (flux SSE : N+1 n'existe
   * souvent pas encore quand N commence).
   */
  function anticiper() {
    if (!enonceEnCours || avance || !file.length || !actif.value) return;
    const moteurCourant = moteur.value;
    if (!moteurCourant?.preparer || !abandon || abandon.signal.aborted) return;

    avance = moteurCourant.preparer(file.shift()!, {
      lang: options.lang.value,
      signal: abandon.signal,
      profil: options.profil,
    });
    // L'échec est traité à son tour dans la file, quand la phrase devrait être
    // lue. Ce `catch` évite seulement un rejet non géré d'ici là.
    avance.catch(() => {});
  }

  async function traiterFile() {
    if (vidageEnCours) return;
    vidageEnCours = true;

    try {
      // L'ordre reste strict : la phrase d'avance est sortie de la file AVANT
      // les autres, elle passe donc toujours en premier — même si sa synthèse
      // a fini bien avant la lecture de la précédente.
      while (avance || file.length) {
        const moteurCourant = moteur.value;
        if (!moteurCourant || !actif.value) {
          avance = null;
          break;
        }

        if (!abandon) abandon = new AbortController();
        const signal = abandon.signal;
        const optionsLecture = { lang: options.lang.value, signal, profil: options.profil };

        enLecture.value = true;

        // Moteur sans préparation (Web Speech) : comportement d'origine.
        if (!avance && !moteurCourant.preparer) {
          try {
            await moteurCourant.parler(file.shift()!, optionsLecture);
          } catch (echec) {
            if (!signal.aborted) signalerEchec(echec);
          }
          continue;
        }

        const preparation = avance ?? moteurCourant.preparer!(file.shift()!, optionsLecture);
        avance = null;
        try {
          const enonce = await preparation;
          // Arrêt pendant la synthèse : on ne joue pas. `continue` et non
          // `break` — une nouvelle lecture a pu remplir la file entre-temps,
          // et c'est cette boucle qui la videra.
          if (signal.aborted) continue;

          enonceEnCours = true;
          anticiper();
          try {
            await enonce.jouer();
          } finally {
            enonceEnCours = false;
          }
        } catch (echec) {
          // Une synthèse ANNULÉE rejette aussi : ce n'est pas un échec, et le
          // message ne doit pas réapparaître après `arreter()`.
          if (!signal.aborted) signalerEchec(echec);
        }
      }
    } finally {
      vidageEnCours = false;
      enLecture.value = false;
    }
  }

  function mettreEnFile(phrases: string[]) {
    for (const phrase of phrases) {
      const propre = nettoyerPourLecture(phrase);
      // Une phrase réduite à de la ponctuation (ligne de tableau, filet, URL
      // seule) produirait un silence, ou pire un « point ».
      if (vautLaPeineDEtreLu(propre)) file.push(propre);
    }
    if (!file.length) return;
    // Une lecture est en cours : la nouvelle phrase part en synthèse tout de
    // suite au lieu d'attendre la fin de l'énoncé.
    anticiper();
    void traiterFile();
  }

  /**
   * Un fragment du flux SSE. À appeler sur CHAQUE token, sans se demander s'il
   * termine une phrase : c'est le rôle du tampon.
   */
  function pousser(fragment: string) {
    // Sourdine : on ne bufferise même pas. Conséquence assumée — activer le son
    // en cours de réponse démarre la lecture à la phrase SUIVANTE, pas au début.
    if (!actif.value || !moteur.value) return;
    mettreEnFile(tampon.pousser(fragment));
  }

  /** Fin du flux : la dernière phrase n'a pas de ponctuation finale garantie. */
  function terminer() {
    if (!actif.value || !moteur.value) return;
    mettreEnFile(tampon.vider());
  }

  /**
   * ⚠️ **Appeler DIRECTEMENT depuis le gestionnaire de clic**, jamais après un
   * `await` : l'amorce ci-dessous n'a de valeur que dans le geste utilisateur.
   */
  function basculer(texteAReprendre?: string) {
    const activation = !actif.value;
    erreur.value = null;

    if (activation) {
      // iOS n'autorise la synthèse que si le PREMIER `speak()` part d'un geste
      // utilisateur. Les phrases, elles, partent d'une continuation asynchrone
      // du flux SSE : sans cette amorce, elles sont ignorées EN SILENCE — pas
      // d'erreur, pas d'événement, le bouton semble simplement ne rien faire.
      // (Symptôme observé sur l'app iOS 1.1 (5) : muet, et un bref bruit au
      // changement d'application quand la session audio se libère.)
      moteur.value?.amorcer?.();
    }

    actif.value = activation;
    // Couper le son doit couper MAINTENANT, pas à la fin de la phrase en cours.
    if (!activation) {
      arreter();
      return;
    }

    // Reprendre la dernière réponse depuis le début, plutôt que d'attendre la
    // suivante. Sans ça, activer le son après avoir lu une réponse ne produit
    // RIEN — le tampon ne bufferise pas en sourdine —, ce qui se vit comme un
    // bouton cassé. Constaté en démo le 2026-09-05.
    if (texteAReprendre?.trim()) {
      tampon = creerTamponPhrases();
      mettreEnFile(tampon.pousser(texteAReprendre));
      mettreEnFile(tampon.vider());
    }
  }

  /**
   * Active le son SANS rien lire : à appeler depuis un geste (le micro de
   * l'interface vocale), pour que la réponse puisse être lue au fil du flux.
   * Même contrainte iOS que `basculer()` : jamais après un `await`.
   */
  function activer() {
    moteur.value?.amorcer?.();
    actif.value = true;
  }

  /**
   * Lit ce texte depuis le début, en coupant toute lecture en cours (bouton
   * « Écouter » d'une réponse). Même contrainte de geste que `activer()`.
   */
  function lire(texte: string) {
    activer();
    arreter();
    if (!texte.trim()) return;
    mettreEnFile(tampon.pousser(texte));
    mettreEnFile(tampon.vider());
  }

  // La synthèse est un service GLOBAL du navigateur : elle survit au composant
  // et continuerait de parler sur la page suivante si personne ne l'annulait.
  onBeforeUnmount(arreter);

  return {
    /** Le bouton ne doit s'afficher que si `true`. */
    disponible,
    /** Son activé. Persisté entre les sessions. */
    actif,
    enLecture: readonly(enLecture),
    /** Dernier échec de lecture, à afficher. `null` quand tout va bien. */
    erreur: readonly(erreur),
    pousser,
    terminer,
    /** Barge-in et interruptions. Idempotent. */
    arreter,
    basculer,
    activer,
    lire,
    /** Diagnostic : nombre de voix installées pour la langue courante. */
    nombreDeVoix: () => moteur.value?.voixDisponibles?.(options.lang.value) ?? 0,
  };
}
