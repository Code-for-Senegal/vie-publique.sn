import { creerGestionnaireJeton, gestionnaireJetonPartage } from '../../chat/session-token';
import { ErreurVocale } from '../types';
import type { EnoncePrepare, MoteurVocal, OptionsEcoute, OptionsLecture } from '../types';

/**
 * Moteur de dictée SERVEUR — enregistre, puis fait transcrire par `POST /transcribe`.
 *
 * Il existe pour le **wolof**, qu'aucun service Web Speech ne transcrit (c'est
 * tout l'objet de l'étape 12 du RAG), et il sert de repli là où l'API du
 * navigateur manque — Firefox. Web Speech reste prioritaire en français : il est
 * gratuit, immédiat, et il rend du partiel.
 *
 * ⚠️ **Trois différences de nature avec Web Speech**, qui se voient à l'usage :
 *
 * 1. **aucune transcription partielle** — il n'y a rien à afficher pendant qu'on
 *    parle. L'état « transcription en cours » devient l'état dominant ;
 * 2. **l'arrêt est explicite** : le moteur enregistre jusqu'à `signalFin`, le
 *    plafond de durée, ou l'annulation. C'est le moteur qui impose le bouton
 *    « j'ai fini de parler », pas une préférence d'ergonomie ;
 * 3. **l'audio transite par nos serveurs** avant d'aller chez le transcripteur.
 *    Point de gouvernance, pas d'implémentation : la mention affichée avant le
 *    premier enregistrement le dit (`ChatComposer`), et
 *    `docs/modules/chat/voix.md` § Gouvernance le documente.
 *
 * **Il sait aussi lire** depuis le 2026-09-05 : `POST /speak` rend l'audio d'une
 * phrase, synthétisé par un modèle wolof auto-hébergé. Un appel par phrase —
 * c'est le tampon de phrases existant qui découpe, et la promesse de `parler()`
 * qui les sérialise, exactement comme avec Web Speech.
 *
 * Obtenir l'audio et le jouer sont deux étapes SÉPARÉES (`preparer()` puis
 * `jouer()`) : la synthèse prend 3 à 15 s, et la file lance celle de la phrase
 * suivante pendant que la phrase en cours est lue. Enchaînées, elles laissaient
 * ce temps en silence entre deux phrases.
 */

/**
 * Types que le navigateur peut produire ET que l'API accepte, par ordre de
 * préférence. Chrome et Firefox rendent du webm/opus, Safari du mp4.
 *
 * ⚠️ La liste ne s'invente pas : elle doit rester incluse dans la liste blanche
 * de `speech/formats.py` côté API, qui refuse le reste en 415.
 */
const TYPES_CANDIDATS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];

/**
 * Plafond dur de l'enregistrement. Aligné sur `RAG_TRANSCRIBE_MAX_SECONDS`
 * (120 s côté API) avec de la marge : mieux vaut arrêter nous-mêmes et
 * transcrire ce qui a été dit que se faire refuser tout l'enregistrement.
 */
const DUREE_MAX_MS = 90_000;

/**
 * 50 ms de silence (WAV 8 kHz, 16 bits), joué DANS le geste utilisateur pour
 * débloquer l'audio.
 *
 * iOS et Safari n'autorisent la lecture que si le premier `play()` d'un élément
 * part d'une interaction. Le nôtre part après l'appel réseau à `/speak` — trop
 * tard. On déverrouille donc un élément au clic, et on le RÉUTILISE ensuite :
 * une fois autorisé, il le reste.
 *
 * ⚠️ **Le silence doit contenir des échantillons.** Jusqu'au 2026-10-11 c'était
 * un WAV de 44 octets, en-tête seul : Safari ne le jouait pas, l'élément n'était
 * jamais déverrouillé, et la lecture ne tenait que si `/speak` répondait dans la
 * seconde d'activation qui suit le clic. D'où un symptôme trompeur — la voix
 * Kiriku (0,8 s) lisait, la voix par défaut (9 à 13 s sur CPU) échouait, sur
 * Safari macOS comme iOS ; Chrome, plus permissif, lisait les deux.
 */
const SILENCE = `data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==`;

/** Messages d'erreur de l'API qu'il vaut la peine de distinguer pour l'utilisateur. */
function codeDepuisStatut(statut: number) {
  if (statut === 401 || statut === 403) return 'echec' as const;
  if (statut === 429) return 'reseau' as const;
  if (statut === 413 || statut === 415) return 'echec' as const;
  return statut >= 500 ? ('reseau' as const) : ('echec' as const);
}

function typeSupporte(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  return TYPES_CANDIDATS.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

function baseApi(): string {
  try {
    return String(useRuntimeConfig().public.ragApiUrl ?? '').replace(/\/+$/, '');
  } catch (erreur) {
    // Hors contexte Nuxt (test unitaire, rendu isolé) : pas de config, donc pas
    // d'API à joindre. Le moteur se déclare incapable plutôt que de lever —
    // mais il le DIT : sans ce message, une régression d'auto-import ferait
    // simplement disparaître la dictée wolof, sans erreur ni bouton.
    console.warn('[voix] configuration de l’API RAG illisible, dictée serveur inactive', erreur);
    return '';
  }
}

export interface DependancesMoteurRag {
  /** Base de l'API. Injectable pour les tests ; sinon la config runtime. */
  base?: () => string;
}

export function creerMoteurRagServeur(deps: DependancesMoteurRag = {}): MoteurVocal {
  const base = deps.base ?? baseApi;
  /** Élément déverrouillé par `amorcer()`, réutilisé par toutes les phrases. */
  let lecteur: HTMLAudioElement | null = null;

  const jetons = () =>
    gestionnaireJetonPartage(base(), () =>
      creerGestionnaireJeton({
        async recupererJeton(signal) {
          const reponse = await fetch(`${base()}/session`, { method: 'POST', signal });
          if (!reponse.ok) throw new ErreurVocale('reseau', `session ${reponse.status}`);
          return reponse.json();
        },
      }),
    );

  /**
   * Obtient l'audio d'une phrase, sans rien jouer.
   *
   * ⚠️ Ne rend qu'un Blob : ni élément audio ni objet URL avant `jouer()`. Une
   * phrase préparée d'avance puis abandonnée (arrêt, nouvelle question) ne
   * laisse donc rien à libérer.
   */
  async function preparer(
    texte: string,
    { lang, signal, profil }: OptionsLecture,
  ): Promise<EnoncePrepare> {
    const audio = await demander(`${base()}/speak`, {
      texte,
      lang,
      profil,
      jetons: jetons(),
      signal,
    });

    return {
      async jouer() {
        if (signal.aborted) return;

        // Un objet URL plutôt qu'une data-URL : le WAV pèse plusieurs centaines
        // de kilooctets par phrase, et l'encodage base64 en ajouterait un tiers.
        const url = URL.createObjectURL(audio);
        // ⚠️ On REJOUE l'élément amorcé plutôt que d'en créer un neuf : un
        // élément créé ici n'a jamais reçu l'autorisation de l'utilisateur, et
        // iOS refuse son `play()` — c'est ce qui rendait la lecture muette sur
        // iPhone le 2026-09-05, alors qu'elle marchait partout ailleurs.
        lecteur ??= new Audio();
        lecteur.src = url;
        lecteur.lang = lang;

        try {
          await jouer(lecteur, signal);
        } finally {
          // Sans révocation, chaque phrase lue laisse son audio en mémoire pour
          // la durée de la page.
          URL.revokeObjectURL(url);
        }
      },
    };
  }

  return {
    id: 'rag-serveur',

    peutEcouter() {
      // Détection de fonctionnalité, jamais de navigateur — et aucune restriction
      // de langue : c'est le serveur qui détecte celle qui est parlée.
      return (
        typeof window !== 'undefined' &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        typeSupporte() !== null &&
        base() !== ''
      );
    },

    peutParler() {
      // Comme pour l'écoute : aucune restriction de langue ici, c'est le
      // service qui décide de ce qu'il sait dire. Web Speech reste prioritaire
      // là où il a une voix — il est gratuit et n'appelle personne.
      return typeof window !== 'undefined' && typeof Audio !== 'undefined' && base() !== '';
    },

    amorcer() {
      // DOIT être appelée synchroniquement depuis le clic : c'est le seul
      // instant où le navigateur accorde le droit de jouer du son.
      if (typeof Audio === 'undefined') return;
      lecteur ??= new Audio();
      lecteur.src = SILENCE;
      // L'échec est sans conséquence — sur les plateformes qui n'exigent rien,
      // ce `play()` n'a simplement aucun effet visible.
      void lecteur.play().catch(() => {});
    },

    async parler(texte: string, options: OptionsLecture) {
      if (options.signal.aborted) return;
      const enonce = await preparer(texte, options);
      await enonce.jouer();
    },

    preparer,

    async ecouter({ lang, signal, signalFin, onLangue, profil }: OptionsEcoute) {
      const type = typeSupporte();
      if (!type) throw new ErreurVocale('non-supporte');

      let flux: MediaStream;
      try {
        flux = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (erreur) {
        const nom = (erreur as { name?: string })?.name;
        throw new ErreurVocale(
          nom === 'NotAllowedError' || nom === 'SecurityError' ? 'permission-refusee' : 'echec',
          String(nom ?? erreur),
        );
      }

      try {
        const morceaux = await enregistrer(flux, type, { signal, signalFin });
        if (signal.aborted) throw new ErreurVocale('annule');
        const audio = new Blob(morceaux, { type });
        // Un enregistrement vide, c'est un micro ouvert sur rien : cas banal,
        // pas une panne — et surtout pas un appel facturé pour du silence.
        if (audio.size === 0) throw new ErreurVocale('aucun-son');
        const { texte, langue } = await transcrire(audio, {
          base: base(),
          lang,
          profil,
          jetons: jetons(),
          signal,
        });
        // La langue vient du moteur qui a ENTENDU l'audio : c'est la meilleure
        // source qui existe, et elle commande ensuite la langue de la réponse
        // comme le choix du moteur de lecture.
        if (langue) onLangue?.(langue);
        return texte;
      } finally {
        // Le voyant du micro reste allumé tant que les pistes vivent.
        flux.getTracks().forEach((piste) => piste.stop());
      }
    },
  };
}

/** Enregistre jusqu'à `signalFin`, le plafond de durée, ou l'annulation. */
function enregistrer(
  flux: MediaStream,
  type: string,
  signaux: { signal: AbortSignal; signalFin?: AbortSignal },
): Promise<Blob[]> {
  return new Promise((resoudre, rejeter) => {
    const enregistreur = new MediaRecorder(flux, { mimeType: type });
    const morceaux: Blob[] = [];
    let plafond: ReturnType<typeof setTimeout> | null = null;

    const nettoyer = () => {
      if (plafond) clearTimeout(plafond);
      signaux.signal.removeEventListener('abort', surAnnulation);
      signaux.signalFin?.removeEventListener('abort', arreter);
    };

    function arreter() {
      if (enregistreur.state !== 'inactive') enregistreur.stop();
    }

    function surAnnulation() {
      arreter();
      nettoyer();
      rejeter(new ErreurVocale('annule'));
    }

    enregistreur.ondataavailable = (evenement) => {
      if (evenement.data.size > 0) morceaux.push(evenement.data);
    };
    enregistreur.onerror = () => {
      nettoyer();
      rejeter(new ErreurVocale('echec', 'enregistrement interrompu'));
    };
    enregistreur.onstop = () => {
      nettoyer();
      resoudre(morceaux);
    };

    signaux.signal.addEventListener('abort', surAnnulation);
    signaux.signalFin?.addEventListener('abort', arreter);
    plafond = setTimeout(arreter, DUREE_MAX_MS);

    enregistreur.start();
  });
}

/** Envoie l'enregistrement à `POST /transcribe` et rend le texte. */
async function transcrire(
  audio: Blob,
  contexte: {
    base: string;
    lang: string;
    profil?: string;
    jetons: ReturnType<typeof creerGestionnaireJeton>;
    signal: AbortSignal;
  },
): Promise<{ texte: string; langue: string | null }> {
  const corps = new FormData();
  // Le nom du fichier ne sert qu'aux journaux : l'API décide du format sur le
  // type déclaré ET sur les octets de tête, jamais sur l'extension.
  corps.append('file', audio, 'dictee');
  if (contexte.lang) corps.append('lang', contexte.lang);
  if (contexte.profil) corps.append('voice_profile', contexte.profil);

  let jeton: string;
  try {
    jeton = await contexte.jetons.obtenir(contexte.signal);
  } catch {
    throw new ErreurVocale('reseau', 'session indisponible');
  }

  let reponse: Response;
  try {
    reponse = await fetch(`${contexte.base}/transcribe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jeton}` },
      body: corps,
      signal: contexte.signal,
    });
  } catch (erreur) {
    if (contexte.signal.aborted) throw new ErreurVocale('annule');
    throw new ErreurVocale('reseau', String(erreur));
  }

  if (!reponse.ok) {
    // Un jeton refusé est jetable : le suivant sera redemandé.
    if (reponse.status === 401) contexte.jetons.invalider();
    throw new ErreurVocale(codeDepuisStatut(reponse.status), `transcribe ${reponse.status}`);
  }

  const charge = (await reponse.json()) as { text?: string; lang?: string | null };
  const texte = (charge.text ?? '').trim();
  // Rien entendu : même verdict qu'un enregistrement vide.
  if (!texte) throw new ErreurVocale('aucun-son');
  return { texte, langue: charge.lang?.trim() || null };
}

/** Demande la synthèse d'une phrase et rend l'audio brut. */
async function demander(
  url: string,
  contexte: {
    texte: string;
    lang: string;
    profil?: string;
    jetons: ReturnType<typeof creerGestionnaireJeton>;
    signal: AbortSignal;
  },
): Promise<Blob> {
  let jeton: string;
  try {
    jeton = await contexte.jetons.obtenir(contexte.signal);
  } catch {
    throw new ErreurVocale('reseau', 'session indisponible');
  }

  let reponse: Response;
  try {
    reponse = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: contexte.texte,
        lang: contexte.lang || undefined,
        voice_profile: contexte.profil || undefined,
      }),
      signal: contexte.signal,
    });
  } catch (erreur) {
    if (contexte.signal.aborted) throw new ErreurVocale('annule');
    throw new ErreurVocale('reseau', String(erreur));
  }

  if (!reponse.ok) {
    if (reponse.status === 401) contexte.jetons.invalider();
    // 503 est le cas ORDINAIRE au démarrage du service : son modèle met une
    // minute à se charger. C'est une indisponibilité, pas une panne du client.
    throw new ErreurVocale(codeDepuisStatut(reponse.status), `speak ${reponse.status}`);
  }

  return reponse.blob();
}

/**
 * Joue l'audio et résout quand l'énoncé est TERMINÉ.
 *
 * C'est cette promesse qui sérialise la file de phrases : sans elle, les
 * phrases se chevaucheraient. Une annulation résout — elle n'est pas un échec,
 * même contrat que Web Speech.
 */
function jouer(lecteur: HTMLAudioElement, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resoudre, rejeter) => {
    const nettoyer = () => {
      signal.removeEventListener('abort', arreter);
      lecteur.onended = null;
      lecteur.onerror = null;
    };
    function arreter() {
      lecteur.pause();
      nettoyer();
      resoudre();
    }

    lecteur.onended = () => {
      nettoyer();
      resoudre();
    };
    lecteur.onerror = () => {
      nettoyer();
      rejeter(new ErreurVocale('echec', 'lecture audio impossible'));
    };
    signal.addEventListener('abort', arreter);

    // `play()` peut être refusée si aucun geste utilisateur n'a eu lieu — c'est
    // la même restriction qui impose `amorcer()` à Web Speech sur iOS. Ici, la
    // lecture part toujours d'un clic sur le bouton son.
    lecteur.play().catch((erreur) => {
      nettoyer();
      rejeter(new ErreurVocale('echec', String(erreur)));
    });
  });
}
