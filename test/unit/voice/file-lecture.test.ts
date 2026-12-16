import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as vue from 'vue';
import type { EnoncePrepare, MoteurVocal, OptionsLecture } from '../../../app/lib/voice/types';

/**
 * La file de lecture ne se teste pas à l'oreille non plus : ce qui casse en
 * silence, c'est l'ORDRE (une phrase prête trop tôt qui double la précédente),
 * le NOMBRE d'appels à la synthèse (quota partagé) et ce qui survit à un arrêt.
 *
 * Moteur factice : chaque synthèse et chaque lecture est une promesse que le
 * test résout à la main, pour décider précisément de l'entrelacement.
 */

let moteurFactice: MoteurVocal | null = null;

// Phrases assez longues pour que le tampon les coupe une à une (il fusionne
// les phrases trop courtes), et sans chiffre ni sigle à convertir.
const P1 = 'Benn baat bu gudd la ngir seetlu toppante bi.';
const P2 = 'Ñaareel baat bi itam dafa war a gudd lool.';
const P3 = 'Ñetteel baat bi mooy mujj ci tontu bii nag.';
const P4 = 'Ñeenteel baat bi dafay yokk ci toppante bi.';
const P5 = 'Juróomeel baat bi mooy tëj toppante bu gudd bi.';
const Q1 = 'Tontu bu bees bi dafa tàmbali ak baat bii.';
const Q2 = 'Te baat bii mooy ñaareel bi ci tontu bu bees bi.';

/** Fragment de flux : chaque phrase suivie d'une espace, comme un flux SSE. */
const texte = (...phrases: string[]) => phrases.map((phrase) => `${phrase} `).join('');

// Seule la sélection du moteur est substituée : le tampon de phrases et le
// nettoyage du texte sont les vrais.
vi.mock('../../../app/lib/voice', async (original) => ({
  ...(await original<typeof import('../../../app/lib/voice')>()),
  moteurLecture: () => moteurFactice,
}));

interface Differe {
  promesse: Promise<void>;
  resoudre: () => void;
  rejeter: (erreur: unknown) => void;
}

function differe(): Differe {
  let resoudre!: () => void;
  let rejeter!: (erreur: unknown) => void;
  const promesse = new Promise<void>((ok, ko) => {
    resoudre = ok;
    rejeter = ko;
  });
  return { promesse, resoudre, rejeter };
}

/** Laisse passer les continuations en attente (microtâches comprises). */
const souffler = () => new Promise((resoudre) => setTimeout(resoudre, 0));

interface Synthese {
  texte: string;
  signal: AbortSignal;
  /** L'audio est arrivé. */
  livrer: () => void;
  echouer: () => void;
  /** La lecture de cet énoncé est finie. */
  finirLecture: () => void;
}

function creerMoteurFactice() {
  const syntheses: Synthese[] = [];
  /** Journal des lectures effectivement DÉMARRÉES, dans l'ordre. */
  const joues: string[] = [];

  const moteur: MoteurVocal = {
    id: 'factice',
    peutEcouter: () => false,
    peutParler: () => true,
    ecouter: () => Promise.reject(new Error('sans objet')),
    parler: () => Promise.reject(new Error('la file doit passer par preparer()')),
    preparer(texte: string, { signal }: OptionsLecture) {
      const audio = differe();
      const lecture = differe();
      syntheses.push({
        texte,
        signal,
        livrer: () => audio.resoudre(),
        echouer: () => audio.rejeter(new Error('speak 503')),
        finirLecture: () => lecture.resoudre(),
      });
      // Comme le vrai moteur : une synthèse annulée REJETTE.
      signal.addEventListener('abort', () => audio.rejeter(new Error('annule')));
      return audio.promesse.then(
        (): EnoncePrepare => ({
          jouer() {
            if (signal.aborted) return Promise.resolve();
            joues.push(texte);
            // Une lecture annulée RÉSOUT.
            signal.addEventListener('abort', () => lecture.resoudre());
            return lecture.promesse;
          },
        }),
      );
    },
  };

  return { moteur, syntheses, joues };
}

let app: vue.App | null = null;

async function monter() {
  const { useLectureVocale } = await import('../../../app/composables/useLectureVocale');
  let lecture!: ReturnType<typeof useLectureVocale>;
  app = vue.createApp({
    setup() {
      lecture = useLectureVocale({ lang: vue.ref('wo-SN'), memoriser: false });
      return () => null;
    },
  });
  app.mount(document.createElement('div'));
  lecture.activer();
  return lecture;
}

beforeEach(() => {
  // Auto-imports de Nuxt, absents hors de l'application.
  for (const nom of [
    'ref',
    'shallowRef',
    'computed',
    'watch',
    'readonly',
    'onMounted',
    'onBeforeUnmount',
  ] as const) {
    vi.stubGlobal(nom, vue[nom]);
  }
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  app?.unmount();
  app = null;
  moteurFactice = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('file de lecture — une phrase d’avance', () => {
  it('synthétise la phrase suivante pendant la lecture, sans jamais changer l’ordre', async () => {
    const { moteur, syntheses, joues } = creerMoteurFactice();
    moteurFactice = moteur;
    const lecture = await monter();

    lecture.pousser(texte(P1, P2, P3));
    await souffler();
    // Tant que la première phrase n'est pas LUE, rien d'autre n'est demandé.
    expect(syntheses.map((s) => s.texte)).toEqual([P1]);

    syntheses[0].livrer();
    await souffler();
    expect(joues).toEqual([P1]);
    expect(syntheses.map((s) => s.texte)).toEqual([P1, P2]);

    // L'audio de la suivante arrive AVANT la fin de la lecture en cours : il
    // attend son tour.
    syntheses[1].livrer();
    await souffler();
    expect(joues).toEqual([P1]);

    syntheses[0].finirLecture();
    await souffler();
    expect(joues).toEqual([P1, P2]);
    expect(syntheses.map((s) => s.texte)).toEqual([P1, P2, P3]);

    syntheses[1].finirLecture();
    syntheses[2].livrer();
    await souffler();
    expect(joues).toEqual([P1, P2, P3]);

    syntheses[2].finirLecture();
    await souffler();
    expect(lecture.enLecture.value).toBe(false);
    expect(lecture.erreur.value).toBeNull();
  });

  it('n’a jamais plus d’une phrase d’avance, même avec une longue file', async () => {
    const { moteur, syntheses, joues } = creerMoteurFactice();
    moteurFactice = moteur;
    const lecture = await monter();

    lecture.pousser(texte(P1, P2, P3, P4, P5));
    await souffler();
    syntheses[0].livrer();
    await souffler();
    // Lecture de la 1re en cours : la 2e est demandée, et elle seule.
    expect(syntheses).toHaveLength(2);

    syntheses[1].livrer();
    await souffler();
    // La 2e est prête mais pas encore lue : toujours pas de 3e.
    expect(syntheses).toHaveLength(2);
    expect(joues).toEqual([P1]);

    syntheses[0].finirLecture();
    await souffler();
    expect(syntheses).toHaveLength(3);
  });

  it('lance la synthèse d’une phrase qui arrive pendant la lecture (flux SSE)', async () => {
    const { moteur, syntheses, joues } = creerMoteurFactice();
    moteurFactice = moteur;
    const lecture = await monter();

    lecture.pousser(texte(P1));
    await souffler();
    syntheses[0].livrer();
    await souffler();
    expect(joues).toEqual([P1]);
    expect(syntheses).toHaveLength(1);

    // La phrase suivante n'existait pas quand la lecture a commencé.
    lecture.pousser(texte(P2));
    expect(syntheses.map((s) => s.texte)).toEqual([P1, P2]);
    // Et celle d'après attend : une seule d'avance.
    lecture.pousser(texte(P3));
    expect(syntheses).toHaveLength(2);
  });

  it('un arrêt annule la synthèse anticipée et ne lit plus rien de cette réponse', async () => {
    const { moteur, syntheses, joues } = creerMoteurFactice();
    moteurFactice = moteur;
    const lecture = await monter();

    lecture.pousser(texte(P1, P2, P3));
    await souffler();
    syntheses[0].livrer();
    await souffler();
    expect(syntheses).toHaveLength(2);

    lecture.arreter();
    expect(syntheses[0].signal.aborted).toBe(true);
    expect(syntheses[1].signal.aborted).toBe(true);

    // Même si l'audio anticipé finit par arriver, il n'est pas joué.
    syntheses[1].livrer();
    await souffler();
    expect(joues).toEqual([P1]);
    expect(syntheses).toHaveLength(2);
    expect(lecture.enLecture.value).toBe(false);
    // Une annulation n'est pas un échec : aucun message.
    expect(lecture.erreur.value).toBeNull();
  });

  it('une nouvelle lecture après un arrêt repart de sa propre première phrase', async () => {
    const { moteur, syntheses, joues } = creerMoteurFactice();
    moteurFactice = moteur;
    const lecture = await monter();

    lecture.pousser(texte(P1, P2));
    await souffler();
    syntheses[0].livrer();
    await souffler();

    // « Écouter » sur une autre réponse : arrêt puis nouvelle file, d'un geste.
    lecture.lire(texte(Q1, Q2));
    await souffler();
    expect(syntheses.map((s) => s.texte)).toEqual([P1, P2, Q1]);
    expect(syntheses[2].signal.aborted).toBe(false);

    syntheses[2].livrer();
    await souffler();
    expect(joues).toEqual([P1, Q1]);
  });

  it('une synthèse anticipée qui échoue est sautée, signalée, et la suite est lue', async () => {
    const { moteur, syntheses, joues } = creerMoteurFactice();
    moteurFactice = moteur;
    const lecture = await monter();

    lecture.pousser(texte(P1, P2, P3));
    await souffler();
    syntheses[0].livrer();
    await souffler();

    syntheses[1].echouer();
    await souffler();
    // L'échec n'interrompt pas la phrase en cours.
    expect(joues).toEqual([P1]);

    syntheses[0].finirLecture();
    await souffler();
    expect(lecture.erreur.value).toMatch(/n’a pas abouti/);
    expect(syntheses.map((s) => s.texte)).toEqual([P1, P2, P3]);

    syntheses[2].livrer();
    await souffler();
    expect(joues).toEqual([P1, P3]);
  });

  it('un moteur sans préparation (Web Speech) garde la lecture phrase à phrase', async () => {
    const dits: string[] = [];
    const fins: Array<() => void> = [];
    moteurFactice = {
      id: 'sans-preparation',
      peutEcouter: () => false,
      peutParler: () => true,
      ecouter: () => Promise.reject(new Error('sans objet')),
      parler(texte: string) {
        dits.push(texte);
        return new Promise<void>((resoudre) => fins.push(resoudre));
      },
    };
    const lecture = await monter();

    lecture.pousser(texte(P1, P2));
    await souffler();
    expect(dits).toEqual([P1]);

    fins[0]();
    await souffler();
    expect(dits).toEqual([P1, P2]);
  });
});
