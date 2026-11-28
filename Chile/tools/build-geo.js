// Construye js/geo-data.js para Chile a partir de tools/cache.
// Uso:  node tools/build-geo.js
// Fuentes: Biblioteca del Congreso Nacional (BCN) vía geoBoundaries, regiones (CHL-ADM1, CC BY 3.0 IGO);
//          geoBoundaries ADM0 para los países vecinos.
// El mapa muestra el Chile continental y sus islas cercanas: no incluye la Isla de Pascua, el archipiélago Juan Fernández,
// las islas Desventuradas ni el Territorio Chileno Antártico (se aclara en la portada y en la ficha de cada región).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const C = (f) => path.join(__dirname, 'cache', f);
const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
// geoBoundaries guarda algunos nombres de Chile con la codificación rota («RegiÃ³n»)
const fixEnc = (s) => (/Ã|Â/.test(s) ? Buffer.from(s, 'latin1').toString('utf8') : s);

// ───────── Proyección: equirrectangular con paralelo estándar 37° S ─────────
const K = 120; // unidades por grado de latitud
const KX = K * Math.cos((37 * Math.PI) / 180); // unidades por grado de longitud
const PROJ = { main: { k: K, kx: KX, x0: 0, y0: 0, lonRef: -77.5, latRef: -16.2 } };
// al este llega hasta el Atlántico: el mapa es apaisado y Chile es angosto, así el fondo de relieve cubre lo que se ve
const LON_MAX = -43.0, LAT_MIN = -56.3;
const W = Math.round((LON_MAX - PROJ.main.lonRef) * KX);
const H = Math.round((PROJ.main.latRef - LAT_MIN) * K);
const project = (lon, lat) => [Math.round((lon - PROJ.main.lonRef) * KX), Math.round((PROJ.main.latRef - lat) * K)];
// ¿el anillo cae en el Chile continental? (deja fuera Pascua, Juan Fernández, Desventuradas y la Antártica)
const CONT = (r) => r.some(([lo, la]) => lo > -76.6 && lo < -64 && la < -17 && la > -56.6);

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
  const mn = (a) => a.reduce((m, v) => Math.min(m, v), Infinity), mx = (a) => a.reduce((m, v) => Math.max(m, v), -Infinity);
  const xs = best[0].map((p) => p[0]), ys = best[0].map((p) => p[1]);
  let [x0, x1, y0, y1] = [mn(xs), mx(xs), mn(ys), mx(ys)];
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

// ───────── Identidad de las regiones (de norte a sur) ─────────
const IDS = [
  [/Arica/, 'arica-y-parinacota', 'Arica y Parinacota'], [/Tarapac/, 'tarapaca', 'Tarapacá'], [/Antofagasta/, 'antofagasta', 'Antofagasta'],
  [/Atacama/, 'atacama', 'Atacama'], [/Coquimbo/, 'coquimbo', 'Coquimbo'], [/Valpara/, 'valparaiso', 'Valparaíso'],
  [/Metropolitana/, 'metropolitana', 'Metropolitana de Santiago'], [/Higgins/, 'ohiggins', "O'Higgins"], [/Maule/, 'maule', 'Maule'],
  [/uble/, 'nuble', 'Ñuble'], [/B.o-?B.o/, 'biobio', 'Biobío'], [/Araucan/, 'araucania', 'La Araucanía'], [/Los R.os/, 'los-rios', 'Los Ríos'],
  [/Los Lagos/, 'los-lagos', 'Los Lagos'], [/Ays/, 'aysen', 'Aysén'], [/Magallanes/, 'magallanes', 'Magallanes'],
];
const raw = readJSON(C('CHL-ADM1.geojson'));
const regs = raw.features.map((f) => {
  const nm = fixEnc(f.properties.shapeName);
  const hit = IDS.find(([re]) => re.test(nm));
  if (!hit) throw new Error('Sin id: ' + nm);
  // resolución completa de la BCN: se simplifica al leer (≈ 200 m), suficiente para el mapa del país
  const polys = polysOf(f.geometry).filter((p) => CONT(p[0])).map((p) => p.map((r) => dp(r, 0.002)));
  return { id: hit[1], name: hit[2], polys, order: IDS.indexOf(hit) };
}).sort((a, b) => a.order - b.order);

const TOL = 0.004;
const MN = (a) => a.reduce((m, v) => Math.min(m, v), Infinity), MX = (a) => a.reduce((m, v) => Math.max(m, v), -Infinity);
function ringPath(ring, tol = TOL) {
  const pts = dp(ring, tol).map(([lo, la]) => project(lo, la));
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) if (pts[i][0] !== out[out.length - 1][0] || pts[i][1] !== out[out.length - 1][1]) out.push(pts[i]);
  if (out.length < 3) return '';
  let d = `M${out[0][0]} ${out[0][1]}`, px = out[0][0], py = out[0][1];
  for (let i = 1; i < out.length; i++) { d += `l${out[i][0] - px} ${out[i][1] - py}`; px = out[i][0]; py = out[i][1]; }
  return d + 'z';
}
// islas diminutas: con la escala del país no se ven y pesan mucho (Chile tiene miles en los canales del sur)
const bigEnough = (r) => Math.abs(areaRing(r)) > 0.0004;
const out = { w: W, h: H, proj: PROJ, provinces: [], places: [], neighbors: [] };
for (const pv of regs) {
  const lat = pv.polys.flatMap((r) => r[0].map((q) => q[1])), lon = pv.polys.flatMap((r) => r[0].map((q) => q[0]));
  let d = '';
  for (const rings of pv.polys) { if (!bigEnough(rings[0])) continue; for (const r of rings) if (bigEnough(r)) d += ringPath(r); }
  const lp = labelPoint(pv.polys);
  const pts = pv.polys.flatMap((r) => r[0]).map(([lo, la]) => project(lo, la));
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  pv.lat = [MN(lat), MX(lat)]; pv.lon = [MN(lon), MX(lon)];
  out.provinces.push({ id: pv.id, name: pv.name, d, label: project(lp[0], lp[1]), bbox: [MN(xs), MN(ys), MX(xs), MX(ys)], latRange: pv.lat.map((v) => +v.toFixed(3)), lonRange: pv.lon.map((v) => +v.toFixed(3)), wide: pv.id === 'metropolitana' });
}

// ───────── Capitales regionales y otras ciudades de referencia ─────────
const PLACES = [
  ['Arica', 'arica-y-parinacota', -18.4783, -70.3126, 10, ''], ['Iquique', 'tarapaca', -20.2133, -70.1503, 10, ''],
  ['Antofagasta', 'antofagasta', -23.6509, -70.3975, 20, ''], ['Copiapó', 'atacama', -27.3668, -70.3323, 390, ''],
  ['La Serena', 'coquimbo', -29.9027, -71.2519, 30, ''], ['Valparaíso', 'valparaiso', -33.0472, -71.6127, 10, 'Sede del Congreso Nacional'],
  ['Santiago', 'metropolitana', -33.4489, -70.6693, 570, 'Capital de la República'], ['Rancagua', 'ohiggins', -34.1708, -70.7444, 500, ''],
  ['Talca', 'maule', -35.4264, -71.6554, 100, ''], ['Chillán', 'nuble', -36.6066, -72.1034, 120, ''], ['Concepción', 'biobio', -36.8201, -73.0444, 10, ''],
  ['Temuco', 'araucania', -38.7359, -72.5904, 110, ''], ['Valdivia', 'los-rios', -39.8142, -73.2459, 10, ''], ['Puerto Montt', 'los-lagos', -41.4693, -72.9424, 10, ''],
  ['Coyhaique', 'aysen', -45.5712, -72.0685, 310, ''], ['Punta Arenas', 'magallanes', -53.1638, -70.9171, 30, ''],
  // otras ciudades de referencia
  ['Calama', 'antofagasta', -22.4544, -68.9294, 2260, ''], ['Viña del Mar', 'valparaiso', -33.0245, -71.5518, 10, ''],
  ['Coquimbo', 'coquimbo', -29.9533, -71.3436, 20, ''], ['Los Ángeles', 'biobio', -37.4697, -72.3537, 140, ''],
  ['Osorno', 'los-lagos', -40.5739, -73.1335, 30, ''], ['Puerto Natales', 'magallanes', -51.7236, -72.4875, 10, ''],
];
const CAPITALS = new Set(PLACES.slice(0, 16).map((p) => p[0]));
const issues = [];
for (const [name, pid, lat, lon, alt, note] of PLACES) {
  const pr = regs.find((p) => p.id === pid);
  if (!inPoly(lon, lat, pr.polys)) issues.push(`${name} fuera de ${pid} (a ${minDistToPolys(lon, lat, pr.polys).toFixed(3)}°)`);
  const [x, y] = project(lon, lat);
  out.places.push({ name, province: pid, lat, lon, alt, capital: CAPITALS.has(name), note, x, y });
}

// ───────── Países vecinos ─────────
const NEIGH = [['Perú', 'PER-ADM0.geojson'], ['Bolivia', 'BOL-ADM0.geojson'], ['Argentina', 'ARG-ADM0.geojson'], ['Paraguay', 'PRY-ADM0.geojson'], ['Brasil', 'BRA-ADM0.geojson'], ['Uruguay', 'URY-ADM0.geojson']];
const neighPolys = {};
for (const [nm, f] of NEIGH) {
  const g = readJSON(C(f)).features[0].geometry;
  neighPolys[nm] = polysOf(g).map((x) => [x[0]]);
  let d = '';
  for (const rings of polysOf(g)) {
    const r = rings[0];
    if (!r.some(([lo, la]) => lo > -80 && lo < -48 && la > -58 && la < -15)) continue;
    d += ringPath(r, 0.01);
  }
  out.neighbors.push({ name: nm, d });
}

// ───────── Vecindad y fronteras ─────────
// (los anillos grandes alcanzan: las islas no cambian quién limita con quién)
const mainRings = (pv) => pv.polys.filter((p) => Math.abs(areaRing(p[0])) > 0.05).map((p) => [dp(p[0], 0.01)]);
const adj = {}, borders = {};
for (const a of regs) {
  adj[a.id] = [];
  const ra = mainRings(a);
  for (const b of regs) {
    if (a === b) continue;
    const rb = mainRings(b);
    let c = 0;
    for (const r of ra) for (const q of r[0]) if (minDistToPolys(q[0], q[1], rb) < 0.02) c++;
    if (c >= 3) adj[a.id].push(b.id);
  }
  for (const [nm] of NEIGH) {
    let c = 0;
    for (const r of ra) for (const q of r[0]) if (minDistToPolys(q[0], q[1], neighPolys[nm]) < 0.05) c++;
    if (c >= 8) (borders[a.id] = borders[a.id] || []).push(nm);
  }
}
out.adjacency = adj; out.borders = borders;

fs.writeFileSync(path.join(ROOT, 'js', 'geo-data.js'), '/* Generado por tools/build-geo.js — no editar a mano.\n   Límites: BCN vía geoBoundaries (CC BY 3.0 IGO) y geoBoundaries (países vecinos); referenciales. */\nwindow.EC_GEO = ' + JSON.stringify(out) + ';\n');
console.log('lienzo', W, 'x', H, '| geo-data.js', (fs.statSync(path.join(ROOT, 'js', 'geo-data.js')).size / 1024).toFixed(0), 'KB');
console.log('Avisos de ciudades:', issues.length ? issues.join('; ') : 'ninguno');
for (const k of Object.keys(adj)) console.log(k.padEnd(20), adj[k].join(', '), '|', (borders[k] || []).join(','));
const tropic = -23.4378;
console.log('Cruzan el Trópico de Capricornio:', out.provinces.filter((p) => p.latRange[0] < tropic && p.latRange[1] > tropic).map((p) => p.name).join(', '));
