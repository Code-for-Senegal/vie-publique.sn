/**
 * Observatoire des migrations — fond de carte (côte ouest-africaine → Canaries).
 *
 *   node scripts/migrations/build-map.mjs
 *
 * Télécharge les contours de pays Natural Earth (1:50 m, domaine public), les
 * projette (Mercator) sur la zone utile et écrit des tracés SVG prêts à rendre
 * côté serveur : app/assets/data/migrations/map.json. La page n'embarque donc
 * ni bibliothèque cartographique ni tuiles, et la carte ne capture pas le défilement.
 * À relancer seulement pour changer l'emprise ou les repères.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { geoCentroid, geoMercator, geoPath } from 'd3-geo';

const NATURAL_EARTH =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const OUTPUT = fileURLToPath(
  new URL('../../app/assets/data/migrations/map.json', import.meta.url),
);

// Emprise : du sud de la Gambie au détroit de Gibraltar.
const WEST = -21;
const EAST = -3;
const SOUTH = 10.5;
const NORTH = 36.6;
const WIDTH = 420;

/** Repères posés sur des PAYS (pas sur des lieux de départ précis). */
const MARKERS = [
  { id: 'canaries', label: 'Îles Canaries', lon: -15.6, lat: 28.3, role: 'destination' },
  { id: 'maroc', label: 'Maroc', lon: -7.6, lat: 32.2, role: 'embarquement', iso: 'MAR' },
  { id: 'mauritanie', label: 'Mauritanie', lon: -11.3, lat: 20.2, role: 'embarquement', iso: 'MRT' },
  { id: 'senegal', label: 'Sénégal', lon: -14.6, lat: 14.9, role: 'embarquement', iso: 'SEN' },
  { id: 'gambie', label: 'Gambie', lon: -15.5, lat: 13.45, role: 'embarquement', iso: 'GMB' },
];

const response = await fetch(NATURAL_EARTH);
if (!response.ok) throw new Error(`Natural Earth : HTTP ${response.status}`);
const world = await response.json();

const frame = {
  type: 'Feature',
  geometry: {
    type: 'MultiPoint',
    coordinates: [
      [WEST, SOUTH],
      [EAST, NORTH],
    ],
  },
};
const projection = geoMercator().fitWidth(WIDTH, frame);
const [, top] = projection([WEST, NORTH]);
const [, bottom] = projection([WEST, SOUTH]);
const height = Math.round(bottom - top);
projection.clipExtent([
  [0, 0],
  [WIDTH, height],
]);
const path = geoPath(projection).digits(1);

const countries = [];
let canaries = '';
for (const feature of world.features) {
  const iso = feature.properties.ADM0_A3;
  let geometry = feature.geometry;

  // Les Canaries font partie du multipolygone « Espagne » : on les isole.
  if (iso === 'ESP') {
    const islands = geometry.coordinates.filter(
      (polygon) => geoCentroid({ type: 'Polygon', coordinates: polygon })[1] < 30,
    );
    canaries = path({ type: 'MultiPolygon', coordinates: islands }) ?? '';
    geometry = {
      type: 'MultiPolygon',
      coordinates: geometry.coordinates.filter((polygon) => !islands.includes(polygon)),
    };
  }

  const d = path(geometry);
  if (d) countries.push({ iso, name: feature.properties.NAME_FR ?? feature.properties.NAME, d });
}

const round = (n) => Math.round(n * 10) / 10;
const map = {
  attribution: 'Fond de carte : Natural Earth (domaine public)',
  width: WIDTH,
  height,
  countries,
  canaries,
  markers: MARKERS.map(({ lon, lat, ...marker }) => {
    const [x, y] = projection([lon, lat]);
    return { ...marker, x: round(x), y: round(y) };
  }),
};

writeFileSync(OUTPUT, `${JSON.stringify(map)}\n`);
console.log(
  `✔ Carte écrite — ${countries.length} pays, ${WIDTH}×${height}, ${Math.round(JSON.stringify(map).length / 1024)} Ko`,
);
