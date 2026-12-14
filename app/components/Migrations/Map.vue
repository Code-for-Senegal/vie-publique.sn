<script setup lang="ts">
import mapJson from '~/assets/data/migrations/map.json';

/**
 * LA carte de l'Observatoire : un seul composant, un seul fond, deux vues.
 *
 *   - `route`   : côte ouest-africaine et Canaries (ouverture + explorateur) ;
 *   - `senegal` : littoral sénégalais, avec des repères posés sur des LIEUX PLACÉS.
 *
 * Fonds réels projetés à l'avance (`scripts/migrations/build-map.mjs`), rendus en
 * SVG côté serveur : ni tuiles, ni moteur cartographique. Les couleurs viennent des
 * variables `--obs-map-*` : la même carte se lit sur fond bleu nuit ou blanc.
 *
 * Exploration (carte non `passive`) : zoom et déplacement par `d3-zoom`, chargé à
 * la demande dans le navigateur — le rendu serveur est la vue d'ensemble. Seul le
 * FOND est mis à l'échelle ; repères, cercles et libellés sont reprojetés et
 * gardent leur taille : deux localités voisines s'écartent en zoomant, les noms
 * restent lisibles. Intégrée à la page, la carte ne retient jamais le défilement :
 * molette = page (zoom avec Ctrl/⌘ ou les boutons), un doigt = page, deux doigts =
 * carte. `free` (plein écran, présentation) lève ces réserves. Le zoom est borné
 * (`MAX_ZOOM`) : un repère est le centre d'une localité, pas une adresse.
 *
 * Aucun trajet n'est tracé : aucune source n'en publie. Les courbes de la vue
 * `route` (option `arcs`) sont SCHÉMATIQUES : elles relient le repère d'un pays
 * d'embarquement cité à la destination, sans figurer d'itinéraire, de volume ni
 * de point de navigation — la légende le dit à côté de la carte.
 */
export interface MapPoint {
  /** Identifiant de sélection. */
  id: string;
  /** Clé du lieu PLACÉ qui porte le repère (par défaut : `id`). Sans position, rien n'est dessiné. */
  place?: string;
  label: string;
  /** Rayon en unités de la carte. */
  r: number;
  /** Forme du repère : cercle proportionnel, ou symbole d'événement. */
  shape?: 'circle' | 'diamond' | 'square' | 'triangle';
  /** Décalage en unités de carte, quand deux repères partagent la même localité. */
  dx?: number;
  /** Phrase complète lue au clavier / lecteur d'écran. */
  description: string;
}

/** Position d'un repère dans la fenêtre (pixels), pour l'infobulle du parent. */
export interface MapAnchor {
  id: string;
  x: number;
  y: number;
  r: number;
}

interface RouteMarker {
  id: string;
  label: string;
  role: 'destination' | 'embarquement';
  iso?: string;
  x: number;
  y: number;
}

const props = withDefaults(
  defineProps<{
    view: 'route' | 'senegal';
    /** Identifiant unique (titre et description accessibles). */
    uid: string;
    title: string;
    description: string;
    /** Vue `route` : pays d'embarquement cités par la source (libellés). */
    cited?: string[];
    /** Vue `senegal` : repères à dessiner. */
    points?: MapPoint[];
    selected?: string | null;
    /** Carte d'ambiance (ouverture) : aucun élément cliquable ni focalisable. */
    passive?: boolean;
    /** Recadrage plein cadre (ouverture) au lieu d'un ajustement complet. */
    cover?: boolean;
    /** Vue `route` : courbes schématiques pays cité → destination. */
    arcs?: boolean;
    /** Tracé discret des courbes à l'affichage (jamais si l'utilisateur réduit les animations). */
    animate?: boolean;
    /** Vue `senegal` : région mise en évidence (territoire du lieu sélectionné). */
    region?: string | null;
    /** Plein écran ou présentation : molette et un seul doigt manipulent la carte. */
    free?: boolean;
    /**
     * Habillage d'ambiance (ouverture, variante B) : paliers lumineux le long des côtes,
     * relief granuleux, halo des courbes. Décor seulement : aucune donnée, aucune position
     * ne change.
     */
    atmosphere?: boolean;
    /** Cadrage propre (`viewBox`) : recadre la carte sans rien reprojeter. */
    frame?: string | null;
  }>(),
  {
    cited: () => [],
    points: () => [],
    selected: null,
    passive: false,
    cover: false,
    arcs: false,
    animate: false,
    region: null,
    free: false,
    atmosphere: false,
    frame: null,
  },
);

const emit = defineEmits<{
  select: [id: string];
  hover: [id: string | null, anchor: MapAnchor | null];
  /** Échelle courante, et si la carte est à son cadrage initial. */
  zoom: [scale: number, atHome: boolean];
}>();

const map = mapJson as {
  attribution: string;
  route: {
    width: number;
    height: number;
    countries: { iso: string; name: string; d: string }[];
    canaries: string;
    markers: RouteMarker[];
  };
  senegal: {
    width: number;
    height: number;
    regions: { name: string; d: string }[];
    neighbours: { iso: string; name: string; d: string }[];
    places: Record<string, { x: number; y: number; region: string | null; probable: boolean }>;
  };
};

const size = computed(() => (props.view === 'route' ? map.route : map.senegal));

// ─── Zoom et déplacement ───
/**
 * Zoom maximal. Vue `senegal` : une unité de carte ≈ 0,9 km ; à ×6, un repère de
 * 20 px couvre encore ≈ 3 km — l'échelle d'une localité, pas davantage. Vue
 * `route` : des pays, donc moins encore.
 */
const MAX_ZOOM = { senegal: 6, route: 3 } as const;
const svg = ref<SVGSVGElement | null>(null);

/**
 * Cadrage initial : légèrement resserré sur les repères présents (jamais au-delà
 * de `HOME_MAX`), en gardant la place des libellés. Calcul pur à partir des
 * données : le serveur rend déjà ce cadrage, sans saut à l'hydratation. Les
 * coordonnées ne changent pas — seule la fenêtre se déplace.
 */
const HOME_MAX = 1.6;
const IDENTITY = { k: 1, x: 0, y: 0 };
const home = computed(() => {
  if (props.view === 'route' || props.passive) return IDENTITY;
  const spots = props.points
    .map((p) => ({ at: map.senegal.places[p.place ?? p.id], r: p.r }))
    .filter((p) => p.at);
  if (!spots.length) return IDENTITY;
  const { width, height } = map.senegal;
  const xs = spots.map((p) => p.at!.x);
  const ys = spots.map((p) => p.at!.y);
  const reach = Math.max(...spots.map((p) => p.r));
  // Marges à l'écran : le plus grand cercle, plus un libellé de chaque côté.
  const fit = (span: number, room: number) => (span > 0 ? room / span : HOME_MAX);
  const k = Math.min(
    HOME_MAX,
    fit(Math.max(...xs) - Math.min(...xs), width - 2 * (reach + 95)),
    fit(Math.max(...ys) - Math.min(...ys), height - 2 * (reach + 30)),
  );
  if (k < 1.12) return IDENTITY;
  const clamp = (value: number, min: number) => Math.round(Math.min(0, Math.max(min, value)));
  const scale = Math.round(k * 100) / 100;
  return {
    k: scale,
    x: clamp(width / 2 - (scale * (Math.min(...xs) + Math.max(...xs))) / 2, width - scale * width),
    y: clamp(
      height / 2 - (scale * (Math.min(...ys) + Math.max(...ys))) / 2,
      height - scale * height,
    ),
  };
});
const t = ref({ ...home.value });
/** La carte suit son cadrage initial tant que l'utilisateur ne l'a pas déplacée. */
let followHome = true;
const isHome = () =>
  Math.abs(t.value.k - home.value.k) < 0.01 &&
  Math.abs(t.value.x - home.value.x) < 1 &&
  Math.abs(t.value.y - home.value.y) < 1;
const project = (x: number, y: number) => ({
  x: Math.round((x * t.value.k + t.value.x) * 10) / 10,
  y: Math.round((y * t.value.k + t.value.y) * 10) / 10,
});
const groupTransform = computed(() =>
  t.value.k === 1 && !t.value.x && !t.value.y
    ? undefined
    : `translate(${t.value.x},${t.value.y}) scale(${t.value.k})`,
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- d3 chargé à la demande
let d3: { behavior: any; selection: any; identity: any } | null = null;
/** Action demandée avant la fin du chargement de d3 (lien direct, clic très rapide). */
let pending: (() => void) | null = null;
const reducedMotion = () =>
  import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const moveTo = (next: unknown) => {
  if (!d3) return;
  const target = reducedMotion() ? d3.selection : d3.selection.transition().duration(320);
  target.call(d3.behavior.transform, next);
};
const zoomBy = (factor: number) => {
  if (!d3) return;
  followHome = false;
  const target = reducedMotion() ? d3.selection : d3.selection.transition().duration(220);
  target.call(d3.behavior.scaleBy, factor);
};
const toTransform = (view: { k: number; x: number; y: number }) =>
  d3!.identity.translate(view.x, view.y).scale(view.k);
const resetView = () => {
  followHome = true;
  if (d3) moveTo(toTransform(home.value));
  else t.value = { ...home.value };
};
// Autre période, autre vue : le cadrage suit les données, sauf si la carte a été déplacée.
watch(home, (next) => {
  if (!followHome) return;
  if (d3) moveTo(toTransform(next));
  else t.value = { ...next };
});
const panBy = (dx: number, dy: number) => {
  if (!d3) return;
  followHome = false;
  d3.selection.call(d3.behavior.translateBy, dx / t.value.k, dy / t.value.k);
};

/** Coordonnées d'origine (non zoomées) d'un repère, quelle que soit la vue. */
const baseOf = (id: string) => {
  if (props.view === 'route') return map.route.markers.find((m) => m.id === id) ?? null;
  const point = props.points.find((p) => p.id === id);
  return point ? (map.senegal.places[point.place ?? point.id] ?? null) : null;
};
/**
 * Échelle à laquelle un repère se détache des cercles qui le recouvrent à l'échelle
 * courante (`null` : il est déjà distinct). Les positions ne bougent pas : on
 * rapproche seulement la vue, dans la limite de `MAX_ZOOM`.
 */
const clearScale = (id: string) => {
  if (props.view === 'route') return null;
  const me = props.points.find((p) => p.id === id);
  const at = baseOf(id);
  if (!me || !at) return null;
  let needed = 0;
  for (const other of props.points) {
    const there = other.id === id ? null : map.senegal.places[other.place ?? other.id];
    if (!there) continue;
    const distance = Math.hypot(there.x - at.x, there.y - at.y);
    const reach = me.r + other.r;
    // Même localité (deux événements côte à côte) : rien à séparer.
    if (distance < 0.5 || distance * t.value.k >= reach) continue;
    // 1,15 : un léger jour entre les deux cercles, pas un simple contact.
    needed = Math.max(needed, (reach * 1.15) / distance);
  }
  return needed ? Math.min(MAX_ZOOM[props.view], needed) : null;
};
/**
 * Centre la carte sur un repère choisi dans le classement, en zoomant au moins à
 * `minScale` — davantage s'il est recouvert par un voisin.
 */
const centerOn = (id: string, minScale = 2.4) => {
  const at = baseOf(id);
  if (!at) return;
  if (!d3) {
    pending = () => centerOn(id, minScale);
    return;
  }
  followHome = false;
  const k = Math.min(MAX_ZOOM[props.view], Math.max(t.value.k, minScale, clearScale(id) ?? 0));
  moveTo(
    d3.identity
      .translate(size.value.width / 2, size.value.height / 2)
      .scale(k)
      .translate(-at.x, -at.y),
  );
};
/** Un repère atteint au clavier hors du cadre y est ramené. */
const reveal = (id: string) => {
  const at = baseOf(id);
  if (!at || t.value.k === 1) return;
  const p = project(at.x, at.y);
  const { width, height } = size.value;
  if (p.x < 24 || p.x > width - 24 || p.y < 24 || p.y > height - 24) centerOn(id, t.value.k);
};
defineExpose({
  zoomIn: () => zoomBy(1.6),
  zoomOut: () => zoomBy(1 / 1.6),
  resetView,
  centerOn,
});

const onKey = (event: KeyboardEvent) => {
  if (props.passive || event.ctrlKey || event.metaKey || event.altKey) return;
  const step = 60;
  if (event.key === '+' || event.key === '=') zoomBy(1.6);
  else if (event.key === '-') zoomBy(1 / 1.6);
  else if (event.key === '0') resetView();
  else if (t.value.k > 1 && event.key === 'ArrowLeft') panBy(step, 0);
  else if (t.value.k > 1 && event.key === 'ArrowRight') panBy(-step, 0);
  else if (t.value.k > 1 && event.key === 'ArrowUp') panBy(0, step);
  else if (t.value.k > 1 && event.key === 'ArrowDown') panBy(0, -step);
  else return;
  event.preventDefault();
};

onMounted(async () => {
  if (props.passive || !svg.value) return;
  const [{ zoom, zoomIdentity }, { select }] = await Promise.all([
    import('d3-zoom'),
    import('d3-selection'),
  ]);
  if (!svg.value) return;
  const { width, height } = size.value;
  const behavior = zoom<SVGSVGElement, unknown>()
    .scaleExtent([1, MAX_ZOOM[props.view]])
    .extent([
      [0, 0],
      [width, height],
    ])
    .translateExtent([
      [0, 0],
      [width, height],
    ])
    .filter((event: Event) => {
      if (event.type === 'wheel') return props.free || (event as WheelEvent).ctrlKey;
      if (event.type.startsWith('touch')) {
        return props.free || (event as TouchEvent).touches.length > 1;
      }
      if (event.type === 'dblclick') return props.free;
      return !(event as MouseEvent).button;
    })
    .on(
      'zoom',
      (event: { transform: { k: number; x: number; y: number }; sourceEvent: unknown }) => {
        const { k, x, y } = event.transform;
        t.value = { k, x, y };
        // Un geste de l'utilisateur (pas une animation) détache la carte de son cadrage.
        if (event.sourceEvent) followHome = isHome();
        emit('zoom', k, isHome());
      },
    );
  const selection = select(svg.value).call(behavior);
  d3 = { behavior, selection, identity: zoomIdentity };
  // d3 reprend le cadrage rendu par le serveur.
  selection.call(behavior.transform, toTransform(t.value));
  pending?.();
  pending = null;
});
onBeforeUnmount(() => d3?.selection.on('.zoom', null));

// ─── Vue « route » ───
// On ne montre que la destination et les pays réellement cités par la source.
const markers = computed(() =>
  map.route.markers.filter((m) => m.role === 'destination' || props.cited.includes(m.label)),
);
/** Repères reprojetés : taille constante à l'écran, quel que soit le zoom. */
const markersShown = computed(() => markers.value.map((m) => ({ ...m, ...project(m.x, m.y) })));
const citedIso = computed(() => new Set(markers.value.map((m) => m.iso).filter(Boolean)));
const markerOfIso = (iso: string) => markers.value.find((m) => m.iso === iso);

/** Position de l'étiquette de chaque repère (évite la côte et les voisins). */
const ROUTE_LABELS: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> =
  {
    canaries: { dx: 0, dy: -30, anchor: 'middle' },
    maroc: { dx: 12, dy: 5, anchor: 'start' },
    mauritanie: { dx: 12, dy: 5, anchor: 'start' },
    senegal: { dx: 12, dy: 5, anchor: 'start' },
    gambie: { dx: -42, dy: 22, anchor: 'end' },
  };

/**
 * Courbes schématiques : du repère de chaque pays cité vers la destination, bombées
 * côté océan. Géométrie purement décorative, calculée entre deux repères de PAYS.
 */
/** Largeurs des paliers côtiers de l'habillage d'ambiance (unités de carte). */
const COAST_STEPS = [120, 88, 60, 36, 18];
/** Madère, hors du sujet, n'est pas auréolée. */
const coastCountries = map.route.countries.filter((country) => country.iso !== 'PRT');
const arcPaths = computed(() => {
  const target = map.route.markers.find((m) => m.role === 'destination');
  if (!props.arcs || !target) return [];
  return markers.value
    .filter((m) => m.role === 'embarquement')
    .map((m, i) => {
      const dx = target.x - m.x;
      const dy = target.y - m.y;
      const length = Math.hypot(dx, dy);
      // Normale au segment, orientée vers l'ouest (le large).
      let nx = -dy / length;
      let ny = dx / length;
      if (nx > 0) {
        nx = -nx;
        ny = -ny;
      }
      const cx = (m.x + target.x) / 2 + nx * length * 0.24;
      const cy = (m.y + target.y) / 2 + ny * length * 0.24;
      return {
        id: m.id,
        d: `M${m.x},${m.y}Q${Math.round(cx)},${Math.round(cy)} ${target.x},${target.y}`,
        delay: `${0.25 + i * 0.18}s`,
      };
    });
});

// ─── Vue « senegal » ───
const placed = computed(() =>
  props.points
    .filter((p) => map.senegal.places[p.place ?? p.id])
    .map((p) => {
      const at = map.senegal.places[p.place ?? p.id]!;
      const { x, y } = project(at.x, at.y);
      return { ...p, x: x + (p.dx ?? 0), y, probable: at.probable };
    })
    // Les grands cercles d'abord : un petit n'est jamais caché sous un grand,
    // et c'est lui qui reçoit le clic quand deux cercles se recouvrent.
    .sort((a, b) => b.r - a.r),
);

/**
 * Côté préféré de l'étiquette (quand il est libre) : choisi à la main pour la vue
 * d'ensemble. Le placement lui-même est calculé : voir `labels`.
 */
type Side = 'right' | 'left' | 'top' | 'bottom';
const PREFERRED: Record<string, Side> = {
  'Joal Fadiouth': 'left',
  Joal: 'left',
  Thiallane: 'left',
  Bakouss: 'left',
  'mboro-sur-mer': 'left',
};
const LABEL_HEIGHT = 15;
/** Largeur estimée d'un libellé (12,5 px, graisse 500), en unités de carte. */
const labelWidth = (text: string) => text.length * 7 + 4;
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
  Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/**
 * Étiquettes sans collision : pour chaque repère visible, on essaie huit positions
 * autour du cercle et on garde celle qui recouvre le moins les autres repères, les
 * étiquettes déjà posées et le bord du cadre. Calcul pur, identique au rendu
 * serveur ; refait à chaque pas de zoom (une vingtaine de repères au plus).
 */
const labels = computed(() => {
  const { width, height } = size.value;
  const circles: (Box & { id: string })[] = placed.value.map((p) => ({
    id: p.id,
    x0: p.x - p.r,
    y0: p.y - p.r,
    x1: p.x + p.r,
    y1: p.y + p.r,
  }));
  const done: Box[] = [];
  const out: {
    id: string;
    text: string;
    x: number;
    y: number;
    anchor: 'start' | 'middle' | 'end';
  }[] = [];
  // Du nord au sud : ordre stable, indépendant de la taille des cercles.
  const queue = placed.value
    .filter((p) => p.label && p.x > -20 && p.x < width + 20 && p.y > -20 && p.y < height + 20)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  for (const p of queue) {
    const w = labelWidth(p.label);
    const gap = p.r + 5;
    const diag = p.r * 0.72 + 4;
    const options: Record<string, { x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = {
      right: { x: p.x + gap, y: p.y + 4, anchor: 'start' },
      left: { x: p.x - gap, y: p.y + 4, anchor: 'end' },
      top: { x: p.x, y: p.y - gap - 1, anchor: 'middle' },
      bottom: { x: p.x, y: p.y + gap + 10, anchor: 'middle' },
      'right-up': { x: p.x + diag, y: p.y - diag, anchor: 'start' },
      'right-down': { x: p.x + diag, y: p.y + diag + 10, anchor: 'start' },
      'left-up': { x: p.x - diag, y: p.y - diag, anchor: 'end' },
      'left-down': { x: p.x - diag, y: p.y + diag + 10, anchor: 'end' },
    };
    const first = PREFERRED[p.place ?? p.id] ?? 'right';
    const order = [first, ...Object.keys(options).filter((key) => key !== first)];
    let best: { cost: number; key: string; box: Box } | null = null;
    order.forEach((key, rank) => {
      const o = options[key]!;
      const x0 = o.anchor === 'start' ? o.x : o.anchor === 'end' ? o.x - w : o.x - w / 2;
      const box = { x0, y0: o.y - LABEL_HEIGHT + 3, x1: x0 + w, y1: o.y + 3 };
      let cost = rank * 0.5;
      for (const c of circles) if (c.id !== p.id) cost += overlap(box, c);
      for (const d of done) cost += overlap(box, d) * 3;
      // Hors du cadre : fortement pénalisé (un nom coupé ne se lit pas).
      const outside =
        Math.max(0, -box.x0) +
        Math.max(0, box.x1 - width) +
        Math.max(0, -box.y0) +
        Math.max(0, box.y1 - height);
      cost += outside * 40;
      if (!best || cost < best.cost) best = { cost, key, box };
    });
    const chosen = best as { cost: number; key: string; box: Box } | null;
    if (!chosen) continue;
    done.push(chosen.box);
    out.push({ id: p.id, text: p.label, ...options[chosen.key]! });
  }
  return out;
});

/** Mentions de contexte (mers, pays voisins) : reprojetées, taille constante. */
const CONTEXT = [
  { text: 'Océan', x: 34, y: 120, sea: true },
  { text: 'Atlantique', x: 34, y: 136, sea: true },
  { text: 'Gambie', x: 330, y: 386, sea: false },
  { text: 'Guinée-Bissau', x: 300, y: 540, sea: false },
];
const context = computed(() =>
  CONTEXT.map((c, i) => {
    // Les deux lignes « Océan / Atlantique » restent solidaires.
    const anchor = c.sea ? project(34, 120) : project(c.x, c.y);
    return { ...c, x: anchor.x, y: anchor.y + (c.sea ? i * 16 : 0) };
  }),
);
const seaLabel = computed(() => (props.atmosphere ? project(236, 470) : project(150, 330)));

const diamond = (x: number, y: number, r: number) =>
  `M${x},${y - r}L${x + r},${y}L${x},${y + r}L${x - r},${y}Z`;
const triangle = (x: number, y: number, r: number) =>
  `M${x},${y - r}L${x + r * 0.95},${y + r * 0.8}L${x - r * 0.95},${y + r * 0.8}Z`;

const pick = (id: string) => {
  if (props.passive) return;
  // Repère pris dans un amas : la vue se rapproche jusqu'à le détacher de ses voisins.
  const closer = id === props.selected ? null : clearScale(id);
  emit('select', id);
  if (closer && closer > t.value.k + 0.05) centerOn(id, closer);
};
// Survol : souris uniquement (au toucher, c'est l'appui qui sélectionne). Le focus
// clavier appelle `hover` sans événement.
/** Dernier pointeur posé sur la carte : un toucher donne le focus, pas d'infobulle. */
let lastPointer = 'mouse';
const notePointer = (event: PointerEvent) => (lastPointer = event.pointerType);
const hover = (id: string | null, event?: PointerEvent | FocusEvent) => {
  if (props.passive) return;
  if (event?.type === 'focus' && lastPointer !== 'mouse') return;
  if (event && 'pointerType' in event && event.pointerType !== 'mouse') return;
  if (!id) return emit('hover', null, null);
  if (event?.type === 'focus') reveal(id);
  // Position du repère dans la fenêtre : le parent y accroche son infobulle.
  const target = event?.currentTarget as SVGGraphicsElement | null;
  const hit = target?.classList.contains('obs-map-hit')
    ? target
    : (svg.value?.querySelector<SVGGraphicsElement>(`[data-hit="${CSS.escape(id)}"]`) ?? null);
  const box = hit?.getBoundingClientRect();
  emit(
    'hover',
    id,
    box ? { id, x: box.left + box.width / 2, y: box.top + box.height / 2, r: box.width / 2 } : null,
  );
};
</script>

<template>
  <svg
    ref="svg"
    :viewBox="frame ?? `0 0 ${size.width} ${size.height}`"
    :preserveAspectRatio="cover ? 'xMidYMid slice' : 'xMidYMid meet'"
    role="img"
    :aria-label="title"
    :aria-describedby="`${uid}-desc`"
    class="obs-map block"
    :class="{ 'is-passive': passive, 'is-free': free, 'is-zoomed': t.k > 1, 'is-atmo': atmosphere }"
    @keydown="onKey"
    @pointerdown="notePointer"
  >
    <!-- Pas de <title> : il déclencherait l'infobulle native du navigateur au survol.
         Le nom accessible est porté par `aria-label`, la description par <desc>. -->
    <desc :id="`${uid}-desc`">{{ description }}</desc>

    <defs>
      <!-- Houle stylisée : un motif fin, sans valeur de donnée -->
      <pattern :id="`${uid}-houle`" width="44" height="16" patternUnits="userSpaceOnUse">
        <path d="M0 8q11-5 22 0t22 0" class="obs-map-wave" />
      </pattern>
      <template v-if="atmosphere && view === 'route'">
        <!-- Contours des terres, dessinés une fois et repris par les paliers côtiers -->
        <g :id="`${uid}-terres`">
          <path v-for="country in coastCountries" :key="country.iso" :d="country.d" />
          <path :d="map.route.canaries" />
        </g>
        <filter :id="`${uid}-lueur`" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <!-- Relief granuleux : un bruit éclairé de biais, limité aux terres. Statique. -->
        <filter
          :id="`${uid}-relief`"
          x="0"
          y="0"
          width="100%"
          height="100%"
          color-interpolation-filters="sRGB"
        >
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="7" />
          <feDiffuseLighting surfaceScale="0.86" diffuseConstant="1.05" lighting-color="#fff">
            <feDistantLight azimuth="225" elevation="58" />
          </feDiffuseLighting>
          <feComposite in2="SourceAlpha" operator="in" result="grain" />
          <feBlend in="SourceGraphic" in2="grain" mode="multiply" />
        </filter>
      </template>
    </defs>
    <rect :width="size.width" :height="size.height" class="obs-map-ocean" />
    <rect
      :width="size.width"
      :height="size.height"
      :fill="`url(#${uid}-houle)`"
      aria-hidden="true"
      class="obs-map-swell"
    />

    <!-- ══ Route atlantique ══ -->
    <template v-if="view === 'route'">
      <!-- Fond : seul élément mis à l'échelle par le zoom -->
      <g :transform="groupTransform" class="obs-map-base">
        <!-- Plateau côtier : deux halos sous les terres, pour détacher la côte de l'océan -->
        <g v-if="atmosphere" aria-hidden="true" class="obs-map-coast">
          <!-- Paliers du plus large au plus étroit : la mer s'éclaircit vers la côte -->
          <use
            v-for="width in COAST_STEPS"
            :key="width"
            :href="`#${uid}-terres`"
            :stroke-width="width"
            class="obs-map-coast-step"
          />
          <use :href="`#${uid}-terres`" :filter="`url(#${uid}-lueur)`" class="obs-map-coast-glow" />
        </g>
        <g v-else aria-hidden="true" class="obs-map-shelf">
          <path v-for="country in map.route.countries" :key="country.iso" :d="country.d" />
          <path :d="map.route.canaries" />
        </g>
        <g :filter="atmosphere ? `url(#${uid}-relief)` : undefined">
          <path
            v-for="country in map.route.countries"
            :key="country.iso"
            :d="country.d"
            class="obs-map-land"
            :class="{
              'is-cited': citedIso.has(country.iso),
              'is-focus': country.iso === 'SEN' && citedIso.has('SEN'),
              'is-selected': Boolean(selected) && markerOfIso(country.iso)?.id === selected,
            }"
            @click="markerOfIso(country.iso) && pick(markerOfIso(country.iso)!.id)"
            @pointerenter="markerOfIso(country.iso) && hover(markerOfIso(country.iso)!.id, $event)"
            @pointerleave="hover(null, $event)"
          />
        </g>
        <path
          :d="map.route.canaries"
          class="obs-map-islands"
          :class="{ 'is-selected': selected === 'canaries' }"
          @click="pick('canaries')"
          @pointerenter="hover('canaries', $event)"
          @pointerleave="hover(null, $event)"
        />

        <!-- Courbes schématiques (ni itinéraires, ni volumes) -->
        <g v-if="arcPaths.length" aria-hidden="true" :style="{ '--k': t.k }">
          <template v-if="atmosphere">
            <path
              v-for="arc in arcPaths"
              :key="`${arc.id}-halo`"
              :d="arc.d"
              class="obs-map-arc-halo"
              :class="{ 'is-focus': arc.id === 'senegal' }"
            />
          </template>
          <path
            v-for="arc in arcPaths"
            :key="arc.id"
            :d="arc.d"
            pathLength="1"
            class="obs-map-arc"
            :class="{
              'is-drawn': animate,
              'is-on': selected === arc.id,
              'is-focus': atmosphere && arc.id === 'senegal',
            }"
            :style="animate ? { animationDelay: arc.delay } : undefined"
          />
        </g>
      </g>

      <text
        :x="seaLabel.x"
        :y="seaLabel.y"
        class="obs-map-sea"
        :transform="atmosphere ? `rotate(-76 ${seaLabel.x} ${seaLabel.y})` : undefined"
      >
        Océan Atlantique
      </text>

      <g v-for="marker in markersShown" :key="marker.id">
        <line
          v-if="marker.id === 'gambie'"
          :x1="marker.x"
          :y1="marker.y"
          :x2="marker.x + ROUTE_LABELS.gambie!.dx + 4"
          :y2="marker.y + ROUTE_LABELS.gambie!.dy - 6"
          class="obs-map-leader"
        />
        <circle
          v-if="marker.id !== 'canaries'"
          :cx="marker.x"
          :cy="marker.y"
          r="4.5"
          class="obs-map-dot"
        />
        <!-- Zone de contact focalisable : même information au clavier qu'au clic -->
        <circle
          :cx="marker.x"
          :cy="marker.id === 'canaries' ? marker.y - 4 : marker.y"
          :r="marker.id === 'canaries' ? 28 : 13"
          class="obs-map-hit"
          :data-hit="marker.id"
          :tabindex="passive ? undefined : 0"
          :role="passive ? undefined : 'button'"
          :aria-label="passive ? undefined : marker.label"
          :aria-pressed="passive ? undefined : selected === marker.id"
          @click="pick(marker.id)"
          @keydown.enter.prevent="pick(marker.id)"
          @keydown.space.prevent="pick(marker.id)"
          @focus="hover(marker.id, $event)"
          @blur="hover(null)"
          @pointerenter="hover(marker.id, $event)"
          @pointerleave="hover(null, $event)"
        />
        <text
          :x="marker.x + (ROUTE_LABELS[marker.id]?.dx ?? 12)"
          :y="marker.y + (ROUTE_LABELS[marker.id]?.dy ?? 5)"
          :text-anchor="ROUTE_LABELS[marker.id]?.anchor ?? 'start'"
          class="obs-map-label"
          :class="{
            'is-strong': selected === marker.id || marker.id === 'senegal',
            'is-on-focus': atmosphere && marker.id === 'senegal',
          }"
        >
          {{ marker.label }}
        </text>
      </g>
    </template>

    <!-- ══ Littoral sénégalais ══ -->
    <template v-else>
      <g :transform="groupTransform" class="obs-map-base">
        <path v-for="n in map.senegal.neighbours" :key="n.iso" :d="n.d" class="obs-map-neighbour" />
        <path
          v-for="r in map.senegal.regions"
          :key="r.name"
          :d="r.d"
          class="obs-map-land"
          :class="{ 'is-region-on': r.name === region }"
        />
      </g>

      <text
        v-for="c in context"
        :key="c.text"
        :x="c.x"
        :y="c.y"
        :class="c.sea ? 'obs-map-sea' : 'obs-map-context'"
      >
        {{ c.text }}
      </text>

      <g v-for="point in placed" :key="point.id">
        <path
          v-if="point.shape === 'diamond'"
          :d="diamond(point.x, point.y, point.r)"
          class="obs-map-point"
          :class="{ 'is-selected': selected === point.id }"
        />
        <path
          v-else-if="point.shape === 'triangle'"
          :d="triangle(point.x, point.y, point.r)"
          class="obs-map-point"
          :class="{ 'is-selected': selected === point.id }"
        />
        <rect
          v-else-if="point.shape === 'square'"
          :x="point.x - point.r * 0.8"
          :y="point.y - point.r * 0.8"
          :width="point.r * 1.6"
          :height="point.r * 1.6"
          class="obs-map-point"
          :class="{ 'is-selected': selected === point.id }"
        />
        <circle
          v-else
          :cx="point.x"
          :cy="point.y"
          :r="point.r"
          class="obs-map-point"
          :class="{ 'is-selected': selected === point.id, 'is-probable': point.probable }"
        />
        <!-- Zone de contact plus large que le repère, focalisable -->
        <circle
          :cx="point.x"
          :cy="point.y"
          :r="Math.max(point.r, 12)"
          class="obs-map-hit"
          :data-hit="point.id"
          :tabindex="passive ? undefined : 0"
          :role="passive ? undefined : 'button'"
          :aria-label="passive ? undefined : point.description"
          :aria-pressed="passive ? undefined : selected === point.id"
          @click="pick(point.id)"
          @keydown.enter.prevent="pick(point.id)"
          @keydown.space.prevent="pick(point.id)"
          @focus="hover(point.id, $event)"
          @blur="hover(null)"
          @pointerenter="hover(point.id, $event)"
          @pointerleave="hover(null, $event)"
        />
      </g>
      <!-- Anneau du repère sélectionné : au-dessus de tous les cercles voisins -->
      <circle
        v-for="point in placed.filter((p) => p.id === selected)"
        :key="`${point.id}-ring`"
        :cx="point.x"
        :cy="point.y"
        :r="point.r + 4"
        class="obs-map-ring"
      />
      <!-- Étiquettes au-dessus de tous les repères -->
      <text
        v-for="label in labels"
        :key="`${label.id}-label`"
        :x="label.x"
        :y="label.y"
        :text-anchor="label.anchor"
        class="obs-map-label is-small"
        :class="{ 'is-strong': selected === label.id }"
      >
        {{ label.text }}
      </text>
    </template>
  </svg>
</template>

<style scoped>
.obs-map {
  width: 100%;
  height: auto;
  /* Un doigt fait défiler la page ; deux doigts manipulent la carte. */
  touch-action: pan-y;
}

/* Plein écran, présentation : la carte reçoit tous les gestes. */
.obs-map.is-free {
  touch-action: none;
}

.obs-map.is-zoomed:not(.is-passive) {
  cursor: grab;
}

.obs-map.is-zoomed:not(.is-passive):active {
  cursor: grabbing;
}

.obs-map:focus {
  outline: none;
}

/* Le fond grossit, pas ses traits : frontières et courbes gardent leur finesse. */
.obs-map-base :is(.obs-map-land, .obs-map-neighbour, .obs-map-islands) {
  vector-effect: non-scaling-stroke;
}

.obs-map-ring {
  fill: none;
  stroke: var(--obs-map-focus);
  stroke-width: 2;
  pointer-events: none;
}

.obs-map-ocean {
  fill: var(--obs-map-ocean);
}

.obs-map-wave {
  fill: none;
  stroke: var(--obs-map-wave);
  stroke-width: 0.7;
  stroke-linecap: round;
}

.obs-map-swell {
  pointer-events: none;
}

.obs-map-shelf path {
  fill: none;
  stroke: var(--obs-map-shelf);
  stroke-width: 26;
  stroke-linejoin: round;
  pointer-events: none;
}

.obs-map-shelf path + path {
  stroke-width: 12;
}

.obs-map-arc {
  fill: none;
  stroke: var(--obs-map-arc);
  /* Finesse constante à l'écran (le tracé pointillé interdit `non-scaling-stroke`). */
  stroke-width: calc(1.3px / var(--k, 1));
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  pointer-events: none;
}

.obs-map-arc.is-on {
  stroke: var(--obs-map-focus);
  stroke-width: calc(2px / var(--k, 1));
}

/* ── Habillage d'ambiance (ouverture, variante B) : décor, aucune donnée ── */
.obs-map-coast-step {
  fill: none;
  stroke: var(--obs-map-islands);
  stroke-linejoin: round;
  opacity: 0.045;
  pointer-events: none;
}

.obs-map-coast-glow {
  fill: none;
  stroke: var(--obs-map-islands);
  stroke-width: 7;
  stroke-linejoin: round;
  opacity: 0.6;
  pointer-events: none;
}

.obs-map.is-atmo .obs-map-swell {
  display: none;
}

.obs-map.is-atmo .obs-map-land {
  stroke-width: 0.5;
}

.obs-map-arc-halo {
  fill: none;
  stroke: var(--obs-map-islands);
  stroke-width: 7;
  stroke-linecap: round;
  opacity: 0.13;
  pointer-events: none;
}

.obs-map-arc-halo.is-focus {
  stroke: var(--obs-map-focus);
  opacity: 0.2;
}

.obs-map.is-atmo .obs-map-arc {
  stroke-width: calc(1.6px / var(--k, 1));
}

.obs-map.is-atmo .obs-map-arc.is-focus {
  stroke: var(--obs-map-focus);
  stroke-width: calc(2px / var(--k, 1));
}

/* Libellé posé sur le pays mis en évidence (sable) : texte sombre, liseré clair. */
.obs-map-label.is-on-focus {
  fill: #071d2b;
  stroke: #fbf1d8;
  stroke-width: 3px;
}

.obs-map.is-atmo .obs-map-sea {
  font-family: 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
  letter-spacing: 0.04em;
}

/* Tracé discret à l'ouverture ; sans effet si les animations sont réduites. */
.obs-map-arc.is-drawn {
  animation: obs-arc-draw 1.4s ease-out backwards;
}

@keyframes obs-arc-draw {
  from {
    stroke-dashoffset: 1;
  }
}

.obs-map-land.is-region-on {
  fill: var(--obs-map-cited);
}

.obs-map-point.is-probable {
  stroke: var(--obs-ink);
  stroke-width: 1.4;
  stroke-dasharray: 3 2.5;
}

.obs-map:not(.is-passive) .obs-map-land.is-cited:hover,
.obs-map:not(.is-passive) .obs-map-islands:hover {
  filter: brightness(1.12);
}

.obs-map-land {
  fill: var(--obs-map-land);
  stroke: var(--obs-map-border);
  stroke-width: 0.6;
  stroke-linejoin: round;
}

.obs-map-neighbour {
  fill: var(--obs-map-land-2);
  stroke: var(--obs-map-border);
  stroke-width: 0.6;
}

.obs-map-land.is-cited {
  fill: var(--obs-map-cited);
}

.obs-map-land.is-focus {
  fill: var(--obs-map-focus);
}

.obs-map:not(.is-passive) .obs-map-land.is-cited,
.obs-map:not(.is-passive) .obs-map-islands {
  cursor: pointer;
}

.obs-map-land.is-selected {
  stroke: var(--obs-ink);
  stroke-width: 1.6;
}

.obs-map-islands {
  fill: var(--obs-map-islands);
  stroke: var(--obs-map-islands);
  stroke-width: 1.2;
  stroke-linejoin: round;
}

.obs-map-islands.is-selected {
  stroke: var(--obs-ink);
}

.obs-map-hit {
  fill: transparent;
  cursor: pointer;
}

.obs-map.is-passive .obs-map-hit {
  cursor: default;
  pointer-events: none;
}

.obs-map-dot {
  fill: var(--obs-ink);
  stroke: var(--obs-surface);
  stroke-width: 2;
  pointer-events: none;
}

.obs-map-hit:focus-visible {
  outline: none;
  stroke: var(--obs-ink);
  stroke-width: 2;
  stroke-dasharray: 3 2;
}

.obs-map-point {
  fill: var(--obs-map-mark);
  fill-opacity: 0.78;
  /* Anneau de la couleur du fond : deux repères voisins restent distincts. */
  stroke: var(--obs-surface);
  stroke-width: 2;
  pointer-events: none;
}

.obs-map-point.is-selected {
  fill: var(--obs-map-focus);
  fill-opacity: 1;
  stroke: var(--obs-ink);
}

.obs-map-leader {
  stroke: var(--obs-ink-2);
  stroke-width: 0.8;
}

.obs-map-label {
  fill: var(--obs-ink);
  font-size: 20px;
  font-weight: 500;
  paint-order: stroke;
  stroke: var(--obs-map-halo);
  stroke-width: 3.5px;
  stroke-linejoin: round;
  pointer-events: none;
}

.obs-map-label.is-small {
  font-size: 12.5px;
}

/* Petit écran : la carte de la route est réduite de moitié, ses étiquettes compensent. */
@media (max-width: 639px) {
  .obs-map-label:not(.is-small) {
    font-size: 26px;
  }
}

.obs-map-label.is-strong {
  font-weight: 700;
}

.obs-map-sea,
.obs-map-context {
  fill: var(--obs-ink-3);
  font-size: 12px;
  font-style: italic;
  letter-spacing: 0.04em;
  pointer-events: none;
}

.obs-map-context {
  font-size: 11px;
  font-style: normal;
  letter-spacing: 0.02em;
}
</style>
