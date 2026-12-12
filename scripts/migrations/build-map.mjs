/**
 * Observatoire des migrations — fonds de carte (une seule carte, deux vues).
 *
 *   node scripts/migrations/build-map.mjs
 *   NE_FILE=/chemin/ne_50m_admin_0_countries.geojson node scripts/migrations/build-map.mjs
 *
 * Projette à l'avance (Mercator) des contours réels et écrit des tracés SVG prêts
 * à rendre côté serveur : app/assets/data/migrations/map.json. La page n'embarque
 * donc ni moteur cartographique ni tuiles, et la carte ne capture pas le défilement.
 *
 *   - vue `route`   : côte ouest-africaine et Canaries (Natural Earth 1:50 m) ;
 *   - vue `senegal` : littoral sénégalais (régions : public/geo/senegal-regions.geojson)
 *                     + pays voisins (Natural Earth) + lieux PLACÉS de lieux.json.
 *
 * Un lieu « suspendu » dans lieux.json n'a pas de coordonnées : il n'est jamais
 * projeté. À relancer après toute modification de lieux.json ou d'emprise.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { geoArea, geoCentroid, geoMercator, geoPath } from 'd3-geo';

const NATURAL_EARTH =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const here = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const OUTPUT = here('../../app/assets/data/migrations/map.json');

const round = (n) => Math.round(n * 10) / 10;

/** Projection Mercator calée sur une emprise, découpée au cadre. */
function frameProjection({ west, east, south, north, width }) {
  const frame = {
    type: 'Feature',
    geometry: {
      type: 'MultiPoint',
      coordinates: [
        [west, south],
        [east, north],
      ],
    },
  };
  const projection = geoMercator().fitWidth(width, frame);
  const [, top] = projection([west, north]);
  const [, bottom] = projection([west, south]);
  const height = Math.round(bottom - top);
  projection.clipExtent([
    [0, 0],
    [width, height],
  ]);
  return { projection, height, path: geoPath(projection).digits(1) };
}

let world;
if (process.env.NE_FILE) {
  world = JSON.parse(readFileSync(process.env.NE_FILE, 'utf8'));
} else {
  const response = await fetch(NATURAL_EARTH);
  if (!response.ok) throw new Error(`Natural Earth : HTTP ${response.status}`);
  world = await response.json();
}

// ─── Vue « route » ───────────────────────────────────────────────────────────
// Large à l'ouest : l'océan porte le texte de l'ouverture sur ordinateur.
const ROUTE = { west: -30, east: 0.5, south: 10.5, north: 36.6, width: 720 };

/** Repères posés sur des PAYS (pas sur des lieux de départ précis). */
const MARKERS = [
  { id: 'canaries', label: 'Îles Canaries', lon: -15.6, lat: 28.3, role: 'destination' },
  { id: 'maroc', label: 'Maroc', lon: -7.6, lat: 32.2, role: 'embarquement', iso: 'MAR' },
  { id: 'mauritanie', label: 'Mauritanie', lon: -11.3, lat: 20.2, role: 'embarquement', iso: 'MRT' },
  { id: 'senegal', label: 'Sénégal', lon: -14.6, lat: 14.9, role: 'embarquement', iso: 'SEN' },
  { id: 'gambie', label: 'Gambie', lon: -15.5, lat: 13.45, role: 'embarquement', iso: 'GMB' },
];

function buildRoute() {
  const { projection, height, path } = frameProjection(ROUTE);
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
  return {
    width: ROUTE.width,
    height,
    countries,
    canaries,
    markers: MARKERS.map(({ lon, lat, ...marker }) => {
      const [x, y] = projection([lon, lat]);
      return { ...marker, x: round(x), y: round(y) };
    }),
  };
}

// ─── Vue « senegal » ─────────────────────────────────────────────────────────
// Littoral suivi par l'OIM : de Saint-Louis à la Casamance.
const SENEGAL = { west: -18.1, east: -14.9, south: 12.2, north: 16.3, width: 420 };

/** Allège un anneau : écarte les points à moins de `min` px du précédent. */
function thin(ring, projection, min) {
  const out = [];
  let last = null;
  for (const point of ring) {
    const p = projection(point);
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= min) {
      out.push(point);
      last = p;
    }
  }
  if (out.length < 4) return null;
  out.push(out[0]);
  return out;
}

function buildSenegal() {
  const { projection, height, path } = frameProjection(SENEGAL);
  // Projection sans découpe pour mesurer les écarts entre points.
  const raw = geoMercator().scale(projection.scale()).translate(projection.translate());

  const regionsFile = JSON.parse(readFileSync(here('../../public/geo/senegal-regions.geojson'), 'utf8'));
  const regions = [];
  for (const feature of regionsFile.features) {
    const polygons =
      feature.geometry.type === 'MultiPolygon'
        ? feature.geometry.coordinates
        : [feature.geometry.coordinates];
    const coordinates = polygons
      .map((polygon) => polygon.map((ring) => thin(ring, raw, 1.2)).filter(Boolean))
      .filter((polygon) => polygon.length)
      // d3-geo attend des anneaux extérieurs dans le sens horaire ; ce fichier suit la
      // convention inverse (RFC 7946). Sans ce retournement, chaque région « couvre »
      // le globe entier et remplit tout le cadre.
      .map((polygon) =>
        geoArea({ type: 'Polygon', coordinates: polygon }) > 2 * Math.PI
          ? polygon.map((ring) => [...ring].reverse())
          : polygon,
      );
    const d = path({ type: 'MultiPolygon', coordinates });
    if (d) regions.push({ name: feature.properties.name, d });
  }

  const neighbours = [];
  for (const feature of world.features) {
    const iso = feature.properties.ADM0_A3;
    if (iso === 'SEN') continue;
    const d = path(feature.geometry);
    if (d) neighbours.push({ iso, name: feature.properties.NAME_FR ?? feature.properties.NAME, d });
  }

  // Lieux de départ (cartes OIM) et repères d'événements : mêmes règles de placement.
  const registry = JSON.parse(readFileSync(here('./source/lieux.json'), 'utf8'));
  const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/-/g, ' ');
  const places = {};
  for (const [lieu, entry] of Object.entries({ ...registry.lieux, ...registry.reperes })) {
    if (entry.placement !== 'place') continue;
    if (typeof entry.lat !== 'number' || typeof entry.lon !== 'number' || !entry.osm) {
      throw new Error(`lieux.json : « ${lieu} » est placé sans coordonnées référencées`);
    }
    if (!['elevee', 'moyenne'].includes(entry.confiance)) {
      throw new Error(`lieux.json : « ${lieu} » est placé avec une confiance « ${entry.confiance} »`);
    }
    const [x, y] = projection([entry.lon, entry.lat]);
    // Région du fond de carte qui porte le lieu (mise en évidence du territoire).
    const region = regions.find((r) => fold(r.name) === fold(entry.region ?? ''))?.name ?? null;
    places[lieu] = { x: round(x), y: round(y), region, probable: entry.confiance === 'moyenne' };
  }

  return { width: SENEGAL.width, height, regions, neighbours, places };
}

const map = {
  attribution:
    'Fond de carte : Natural Earth (domaine public) ; régions du Sénégal : découpage administratif.',
  route: buildRoute(),
  senegal: buildSenegal(),
};

writeFileSync(OUTPUT, `${JSON.stringify(map)}\n`);
console.log(
  `✔ Carte écrite — route ${map.route.width}×${map.route.height} (${map.route.countries.length} pays), ` +
    `Sénégal ${map.senegal.width}×${map.senegal.height} (${map.senegal.regions.length} régions, ` +
    `${Object.keys(map.senegal.places).length} lieux placés), ${Math.round(JSON.stringify(map).length / 1024)} Ko`,
);
