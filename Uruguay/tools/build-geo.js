// Construye js/geo-data.js para Uruguay (departamentos, capitales, vecinos) a partir de tools/cache.
// Uso: node tools/build-geo.js
// Fuentes: OpenStreetMap vía geoBoundaries (URY-ADM1, ODbL); geoBoundaries ADM0 (países vecinos); OpenStreetMap (capitales).
const fs = require('fs');
const path = require('path');
const { polysOf, area, bbox, inPolys, simplify, labelPoint } = require('./lib/geom.js');
const ROOT = path.join(__dirname, '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', f), 'utf8'));

// ───────── Proyección: equirrectangular con paralelo estándar 33° S ─────────
// el lienzo es más ancho que el país: el mapa es apaisado y así el relieve cubre lo que se ve
const K = 240, KX = K * Math.cos((33 * Math.PI) / 180);
const PROJ = { main: { k: K, kx: KX, x0: 0, y0: 0, lonRef: -62.5, latRef: -28.8 } };
const LON_MAX = -49, LAT_MIN = -36.6;
const W = Math.round((LON_MAX - PROJ.main.lonRef) * KX), H = Math.round((PROJ.main.latRef - LAT_MIN) * K);
const r1 = (v) => Math.round(v * 10) / 10;
const project = (lon, lat) => [r1((lon - PROJ.main.lonRef) * KX), r1((PROJ.main.latRef - lat) * K)];
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
function ringPath(ring, tol) {
  const p = simplify(ring, tol).map(([lo, la]) => project(lo, la));
  if (p.length < 4) return '';
  return 'M' + p.map((q) => q.join(' ')).join('L') + 'Z';
}

const deps = read('URY-ADM1.geojson').features.map((f) => ({ id: slug(f.properties.shapeName), name: f.properties.shapeName, polys: polysOf(f.geometry) })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
const out = { w: W, h: H, proj: PROJ, provinces: [], places: [], neighbors: [] };
for (const d of deps) {
  const b = bbox(d.polys), [x0, y1] = project(b[0], b[1]), [x1, y0] = project(b[2], b[3]);
  const lp = labelPoint(d.polys.map((p) => p.map((r) => simplify(r, 0.004))));
  out.provinces.push({ id: d.id, name: d.name, d: d.polys.flatMap((p) => p.filter((r) => area(r) > 0.00005)).map((r) => ringPath(r, 0.0015)).join(''), label: project(...lp), bbox: [x0, y0, x1, y1], latRange: [b[1], b[3]].map((v) => +v.toFixed(3)), lonRange: [b[0], b[2]].map((v) => +v.toFixed(3)) });
}

// ───────── Capitales departamentales (posición: OpenStreetMap) ─────────
const CAP = { artigas: 'Artigas', canelones: 'Canelones', 'cerro-largo': 'Melo', colonia: 'Colonia del Sacramento', durazno: 'Durazno', flores: 'Trinidad', florida: 'Florida', lavalleja: 'Minas', maldonado: 'Maldonado', montevideo: 'Montevideo', paysandu: 'Paysandú', 'rio-negro': 'Fray Bentos', rivera: 'Rivera', rocha: 'Rocha', salto: 'Salto', 'san-jose': 'San José', soriano: 'Mercedes', tacuarembo: 'Tacuarembó', 'treinta-y-tres': 'Treinta y Tres' };
const OSM = read('osm-localidades.json').elements.map((e) => ({ name: e.tags.name, lat: e.lat || e.center.lat, lon: e.lon || e.center.lon }));
for (const d of deps) {
  const c = OSM.find((e) => e.name === CAP[d.id] && inPolys([e.lon, e.lat], d.polys));
  if (!c) throw new Error('capital sin posición: ' + d.id);
  const [x, y] = project(c.lon, c.lat);
  out.places.push({ name: d.id === 'san-jose' ? 'San José de Mayo' : c.name, province: d.id, lat: +c.lat.toFixed(4), lon: +c.lon.toFixed(4), capital: true, note: d.id === 'montevideo' ? 'Capital de la República' : '', x, y });
}

// ───────── Países vecinos ─────────
for (const [nm, f] of [['Argentina', 'ARG'], ['Brasil', 'BRA'], ['Paraguay', 'PRY']]) {
  let d = '';
  for (const p of polysOf(read(f + '-ADM0.geojson').features[0].geometry)) if (p[0].some(([lo, la]) => lo > -66 && lo < -46 && la > -40 && la < -25)) d += ringPath(p[0], 0.006);
  out.neighbors.push({ name: nm, d });
}

// ───────── Vecindad: los límites comparten vértices ─────────
const key = ([x, y]) => x.toFixed(5) + ',' + y.toFixed(5);
const verts = deps.map((d) => new Set(d.polys.flatMap((p) => p[0].map(key))));
out.adjacency = {};
deps.forEach((a, i) => { out.adjacency[a.id] = deps.filter((b, j) => j !== i && [...verts[i]].filter((k) => verts[j].has(k)).length >= 3).map((b) => b.id); });
const AR = 'Argentina', BR = 'Brasil', RP = 'Río de la Plata', OA = 'Océano Atlántico';
out.borders = { artigas: [AR, BR], salto: [AR], paysandu: [AR], 'rio-negro': [AR], soriano: [AR], colonia: [AR, RP], rivera: [BR], 'cerro-largo': [BR], 'treinta-y-tres': [BR], rocha: [BR, OA], maldonado: [RP, OA], canelones: [RP], montevideo: [RP], 'san-jose': [RP] };

const file = path.join(ROOT, 'js', 'geo-data.js');
fs.writeFileSync(file, '/* Generado por tools/build-geo.js — no editar a mano.\n   Límites: © colaboradores de OpenStreetMap (ODbL), vía geoBoundaries; países vecinos: geoBoundaries. Referenciales. */\nwindow.EC_GEO = ' + JSON.stringify(out) + ';\n');
console.log('lienzo', W, 'x', H, '|', (fs.statSync(file).size / 1024).toFixed(0), 'KB');
for (const k in out.adjacency) console.log(k.padEnd(15), out.adjacency[k].join(', '), '|', (out.borders[k] || []).join(', '));
