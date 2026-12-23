// Construye js/geo-data.js para Argentina a partir de tools/cache.
// Uso:  node tools/build-geo.js
// Fuentes: Natural Earth 1:10m admin-1 (dominio público) para las 24 jurisdicciones;
//          IGN, departamento Islas del Atlántico Sur, para las Islas Malvinas;
//          geoBoundaries ADM0 (CC0) para los países vecinos.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const C = (f) => path.join(__dirname, 'cache', f);
const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

// ───────── Proyección: equirrectangular con paralelo estándar 38° S ─────────
const K = 120; // unidades por grado de latitud
const KX = K * Math.cos((38 * Math.PI) / 180); // unidades por grado de longitud
const PROJ = { main: { k: K, kx: KX, x0: 0, y0: 0, lonRef: -74.0, latRef: -20.5 } };
const LON_MAX = -52.0, LAT_MIN = -56.0;
const W = Math.round((LON_MAX - PROJ.main.lonRef) * KX);
const H = Math.round((PROJ.main.latRef - LAT_MIN) * K);
const project = (lon, lat) => [Math.round((lon - PROJ.main.lonRef) * KX), Math.round((PROJ.main.latRef - lat) * K)];

// ───────── Geometría ─────────
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      let t = L ? ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(pts[i][0] - (ax + t * dx), pts[i][1] - (ay + t * dy));
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
function pip(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inPoly = (x, y, polys) => polys.some((rings) => pip(x, y, rings[0]) && !rings.slice(1).some((h) => pip(x, y, h)));
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const areaRing = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
function minDistToPolys(x, y, polys) {
  let m = 1e9;
  for (const rings of polys) for (const r of rings) for (let i = 0; i < r.length - 1; i++) m = Math.min(m, segDist(x, y, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]));
  return m;
}
function labelPoint(polys) {
  const best = polys.reduce((a, b) => (Math.abs(areaRing(b[0])) > Math.abs(areaRing(a[0])) ? b : a));
  const xs = best[0].map((p) => p[0]), ys = best[0].map((p) => p[1]);
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let bp = null, bd = -1, step = Math.max(x1 - x0, y1 - y0) / 24;
  for (let pass = 0; pass < 4; pass++) {
    for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) {
      if (!inPoly(x, y, [best])) continue;
      const d = minDistToPolys(x, y, [best]);
      if (d > bd) { bd = d; bp = [x, y]; }
    }
    if (!bp) break;
    x0 = bp[0] - step; x1 = bp[0] + step; y0 = bp[1] - step; y1 = bp[1] + step; step /= 4;
  }
  return bp;
}

// ───────── Identidad de las jurisdicciones ─────────
const IDS = {
  'Buenos Aires': ['buenos-aires', 'Buenos Aires'], 'Ciudad de Buenos Aires': ['caba', 'Ciudad de Buenos Aires'], Catamarca: ['catamarca', 'Catamarca'],
  Chaco: ['chaco', 'Chaco'], Chubut: ['chubut', 'Chubut'], 'Córdoba': ['cordoba', 'Córdoba'], Corrientes: ['corrientes', 'Corrientes'],
  'Entre Ríos': ['entre-rios', 'Entre Ríos'], Formosa: ['formosa', 'Formosa'], Jujuy: ['jujuy', 'Jujuy'], 'La Pampa': ['la-pampa', 'La Pampa'],
  'La Rioja': ['la-rioja', 'La Rioja'], Mendoza: ['mendoza', 'Mendoza'], Misiones: ['misiones', 'Misiones'], 'Neuquén': ['neuquen', 'Neuquén'],
  'Río Negro': ['rio-negro', 'Río Negro'], Salta: ['salta', 'Salta'], 'San Juan': ['san-juan', 'San Juan'], 'San Luis': ['san-luis', 'San Luis'],
  'Santa Cruz': ['santa-cruz', 'Santa Cruz'], 'Santa Fe': ['santa-fe', 'Santa Fe'], 'Santiago del Estero': ['santiago-del-estero', 'Santiago del Estero'],
  'Tierra del Fuego': ['tierra-del-fuego', 'Tierra del Fuego'], 'Tucumán': ['tucuman', 'Tucumán'],
};
const raw = readJSON(C('ARG-NE-ADM1.geojson'));
const provs = raw.features.map((f) => {
  const [id, name] = IDS[f.properties.name] || (() => { throw new Error('Sin id: ' + f.properties.name); })();
  return { id, name, polys: polysOf(f.geometry) };
}).sort((a, b) => a.name.localeCompare(b.name, 'es'));
// Islas Malvinas (provincia de Tierra del Fuego): Natural Earth no las trae en la provincia; se toman del IGN.
// Del departamento Islas del Atlántico Sur solo entran las que caben en el lienzo (las Georgias y Sandwich del Sur quedan muy al este).
{
  const ias = readJSON(C('ign-departamentos.json')).features.find((f) => f.properties.in1 === '94021');
  const malvinas = polysOf(ias.geometry).filter((p) => p[0].every(([lo]) => lo < LON_MAX) && Math.abs(areaRing(p[0])) > 0.001);
  provs.find((p) => p.id === 'tierra-del-fuego').polys.push(...malvinas.map((p) => [dp(p[0], 0.003)]));
}

const TOL = 0.004;
function ringPath(ring) {
  const pts = dp(ring, TOL).map(([lo, la]) => project(lo, la));
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) if (pts[i][0] !== out[out.length - 1][0] || pts[i][1] !== out[out.length - 1][1]) out.push(pts[i]);
  if (out.length < 3) return '';
  let d = `M${out[0][0]} ${out[0][1]}`, px = out[0][0], py = out[0][1];
  for (let i = 1; i < out.length; i++) { d += `l${out[i][0] - px} ${out[i][1] - py}`; px = out[i][0]; py = out[i][1]; }
  return d + 'z';
}
const out = { w: W, h: H, proj: PROJ, provinces: [], places: [], neighbors: [] };
for (const pv of provs) {
  const lat = pv.polys.flatMap((r) => r[0].map((q) => q[1])), lon = pv.polys.flatMap((r) => r[0].map((q) => q[0]));
  let d = '';
  for (const rings of pv.polys) for (const r of rings) d += ringPath(r);
  const lp = labelPoint(pv.polys);
  const pts = pv.polys.flatMap((r) => r[0]).map(([lo, la]) => project(lo, la));
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  pv.lat = [Math.min(...lat), Math.max(...lat)]; pv.lon = [Math.min(...lon), Math.max(...lon)];
  out.provinces.push({ id: pv.id, name: pv.name, d, label: project(lp[0], lp[1]), bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], latRange: pv.lat.map((v) => +v.toFixed(3)), lonRange: pv.lon.map((v) => +v.toFixed(3)), wide: pv.id === 'caba' });
}

// ───────── Capitales provinciales ─────────
const PLACES = [
  ['La Plata', 'buenos-aires', -34.9215, -57.9545, 11, 'Capital de la provincia de Buenos Aires'], ['Buenos Aires', 'caba', -34.6037, -58.3816, 25, 'Capital de la Nación'],
  ['Catamarca', 'catamarca', -28.4696, -65.7795, 520, 'San Fernando del Valle de Catamarca'], ['Resistencia', 'chaco', -27.4606, -58.9839, 53, ''],
  ['Rawson', 'chubut', -43.3002, -65.1023, 6, ''], ['Córdoba', 'cordoba', -31.4201, -64.1888, 400, ''], ['Corrientes', 'corrientes', -27.4692, -58.8306, 62, ''],
  ['Paraná', 'entre-rios', -31.7333, -60.5333, 80, ''], ['Formosa', 'formosa', -26.1775, -58.1781, 60, ''], ['Jujuy', 'jujuy', -24.1858, -65.2995, 1260, 'San Salvador de Jujuy'],
  ['Santa Rosa', 'la-pampa', -36.6167, -64.2833, 180, ''], ['La Rioja', 'la-rioja', -29.4131, -66.8558, 500, ''], ['Mendoza', 'mendoza', -32.8908, -68.8272, 750, ''],
  ['Posadas', 'misiones', -27.3671, -55.8961, 120, ''], ['Neuquén', 'neuquen', -38.9516, -68.0591, 270, ''], ['Viedma', 'rio-negro', -40.8135, -62.9967, 5, ''],
  ['Salta', 'salta', -24.7821, -65.4232, 1190, ''], ['San Juan', 'san-juan', -31.5375, -68.5364, 650, ''], ['San Luis', 'san-luis', -33.295, -66.3356, 760, ''],
  ['Río Gallegos', 'santa-cruz', -51.6226, -69.2181, 20, ''], ['Santa Fe', 'santa-fe', -31.6333, -60.7, 25, ''], ['Santiago del Estero', 'santiago-del-estero', -27.7951, -64.2615, 200, ''],
  ['Ushuaia', 'tierra-del-fuego', -54.8019, -68.303, 10, ''], ['San Miguel de Tucumán', 'tucuman', -26.8083, -65.2176, 450, ''],
  // otras ciudades de referencia
  ['Rosario', 'santa-fe', -32.9442, -60.6505, 25, 'Mayor ciudad de la provincia'], ['Mar del Plata', 'buenos-aires', -38.0055, -57.5426, 10, ''],
  ['Bahía Blanca', 'buenos-aires', -38.7183, -62.2663, 10, ''], ['Comodoro Rivadavia', 'chubut', -45.8641, -67.4966, 60, ''],
  ['San Carlos de Bariloche', 'rio-negro', -41.1335, -71.3103, 770, ''], ['Puerto Iguazú', 'misiones', -25.5991, -54.5736, 200, ''],
];
const issues = [];
const CAPITAL_NAMES = new Set(['La Plata', 'Buenos Aires', 'Catamarca', 'Resistencia', 'Rawson', 'Córdoba', 'Corrientes', 'Paraná', 'Formosa', 'Jujuy', 'Santa Rosa', 'La Rioja', 'Mendoza', 'Posadas', 'Neuquén', 'Viedma', 'Salta', 'San Juan', 'San Luis', 'Río Gallegos', 'Santa Fe', 'Santiago del Estero', 'Ushuaia', 'San Miguel de Tucumán']);
for (const [name, pid, lat, lon, alt, note] of PLACES) {
  const pr = provs.find((p) => p.id === pid);
  if (!inPoly(lon, lat, pr.polys)) issues.push(`${name} fuera de ${pid} (a ${minDistToPolys(lon, lat, pr.polys).toFixed(3)}°)`);
  const [x, y] = project(lon, lat);
  out.places.push({ name, province: pid, lat, lon, alt, capital: CAPITAL_NAMES.has(name), note, x, y });
}

// ───────── Países vecinos ─────────
const NEIGH = [['Chile', 'CHL-ADM0.geojson'], ['Bolivia', 'BOL-ADM0.geojson'], ['Paraguay', 'PRY-ADM0.geojson'], ['Brasil', 'BRA-ADM0.geojson'], ['Uruguay', 'URY-ADM0.geojson']];
const neighPolys = {};
for (const [nm, f] of NEIGH) {
  const g = readJSON(C(f)).features[0].geometry;
  neighPolys[nm] = polysOf(g).map((x) => [x[0]]);
  let d = '';
  for (const rings of polysOf(g)) {
    const r = rings[0];
    if (!r.some(([lo, la]) => lo > -76 && lo < -50 && la > -57 && la < -19)) continue;
    d += ringPath(r);
  }
  out.neighbors.push({ name: nm, d });
}

// ───────── Vecindad y fronteras ─────────
const adj = {}, borders = {};
for (const a of provs) {
  adj[a.id] = [];
  for (const b of provs) {
    if (a === b) continue;
    let c = 0;
    for (const ra of a.polys) for (const q of ra[0]) if (minDistToPolys(q[0], q[1], b.polys.map((x) => [x[0]])) < 0.02) c++;
    if (c >= 3) adj[a.id].push(b.id);
  }
  for (const [nm] of NEIGH) {
    let c = 0;
    for (const ra of a.polys) for (const q of ra[0]) if (minDistToPolys(q[0], q[1], neighPolys[nm]) < 0.05) c++;
    if (c >= 8) (borders[a.id] = borders[a.id] || []).push(nm);
  }
}
out.adjacency = adj; out.borders = borders;

fs.writeFileSync(path.join(ROOT, 'js', 'geo-data.js'), '/* Generado por tools/build-geo.js — no editar a mano.\n   Límites: Natural Earth (dominio público), IGN (Islas Malvinas) y geoBoundaries (CC0); referenciales. */\nwindow.EC_GEO = ' + JSON.stringify(out) + ';\n');
console.log('lienzo', W, 'x', H, '| geo-data.js', (fs.statSync(path.join(ROOT, 'js', 'geo-data.js')).size / 1024).toFixed(0), 'KB');
console.log('Avisos de ciudades:', issues.length ? issues.join('; ') : 'ninguno');
for (const k of Object.keys(adj)) console.log(k.padEnd(20), adj[k].join(', '), '|', (borders[k] || []).join(','));
const tropic = -23.4378;
console.log('Cruzan el Trópico de Capricornio:', out.provinces.filter((p) => p.latRange[0] < tropic && p.latRange[1] > tropic).map((p) => p.name).join(', '));
