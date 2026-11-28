// Construye js/partidos-data.js (las comunas, con su región y su límite simplificado; el motor del mapa las llama «partidos»)
// y js/localidades-data.js (ciudades y pueblos de más de 5 000 habitantes con su región y su comuna).
// Fuentes: BCN vía geoBoundaries, comunas (tools/cache/CHL-ADM3.geojson): límites;
//          tools/data/comunas.json (de Wikipedia, «Anexo:Comunas de Chile»): CUT, nombre oficial, provincia, población (Censo 2024);
//          GeoNames cities5000 (CC BY 4.0), con tools/correcciones-localidades.json.
// Uso: node --max-old-space-size=8000 tools/build-comunas.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js', 'geo-data.js'), 'utf8').replace('window.EC_GEO', 'global.EC_GEO'));
const G = global.EC_GEO, P = G.proj.main;
const project = (lon, lat) => [(P.x0 + (lon - P.lonRef) * P.kx), (P.y0 + (P.latRef - lat) * P.k)];
const r1 = (v) => Math.round(v * 10) / 10;
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const slug = (s) => norm(s).replace(/ /g, '-');
const fixEnc = (s) => (/Ã|Â/.test(s) ? Buffer.from(s, 'latin1').toString('utf8') : s);
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };

// ── geometría ──
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const inRing = (pt, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) ins = !ins; } return ins; };
const inPolys = (pt, ps) => ps.some((p) => inRing(pt, p[0]) && !p.slice(1).some((h) => inRing(pt, h)));
const bboxOf = (ps) => { let a = 180, b = 90, c = -180, d = -90; ps.forEach((p) => p[0].forEach(([x, y]) => { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); })); return [a, b, c, d]; };
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return s / 2; };
function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const sq = (a, b, p) => { let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y; if (dx || dy) { const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy); if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; } } return (p[0] - x) ** 2 + (p[1] - y) ** 2; };
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) { const [f, l] = st.pop(); let m = 0, k = -1; for (let i = f + 1; i < l; i++) { const d = sq(pts[f], pts[l], pts[i]); if (d > m) { m = d; k = i; } } if (m > tol * tol) { keep[k] = 1; st.push([f, k], [k, l]); } }
  return pts.filter((_, i) => keep[i]);
}
// punto interior para el nombre: el más alejado del borde (búsqueda en grilla sobre el polígono mayor)
function labelPoint(ring) {
  const segD = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((px - a[0]) * dx + (py - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy)); };
  const dist = (x, y) => { let m = Infinity; for (let i = 0; i < ring.length - 1; i++) m = Math.min(m, segD(x, y, ring[i], ring[i + 1])); return m; };
  let [x0, y0, x1, y1] = bboxOf([[ring]]), step = Math.max(x1 - x0, y1 - y0) / 20, bp = null, bd = -1;
  for (let pass = 0; pass < 3; pass++) {
    for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) { if (!inRing([x, y], ring)) continue; const d = dist(x, y); if (d > bd) { bd = d; bp = [x, y]; } }
    if (!bp) return ring[0];
    x0 = bp[0] - step; x1 = bp[0] + step; y0 = bp[1] - step; y1 = bp[1] + step; step /= 4;
  }
  return bp;
}

// ── región de cada comuna (por nombre de la tabla) ──
const REG = { 'Arica y Parinacota': 'arica-y-parinacota', 'Tarapacá': 'tarapaca', Antofagasta: 'antofagasta', Atacama: 'atacama', Coquimbo: 'coquimbo', 'Valparaíso': 'valparaiso', 'Metropolitana de Santiago': 'metropolitana', "Lib. Gral. Bernardo O'Higgins": 'ohiggins', Maule: 'maule', 'Ñuble': 'nuble', 'Biobío': 'biobio', 'La Araucanía': 'araucania', 'Los Ríos': 'los-rios', 'Los Lagos': 'los-lagos', 'Aysén del General Carlos Ibáñez del Campo': 'aysen', 'Magallanes y Antártica Chilena': 'magallanes' };
const TABLA = require('./data/comunas.json').map((c) => ({ ...c, region: REG[c.reg] }));
TABLA.filter((c) => !c.region).forEach((c) => { throw new Error('región sin id: ' + c.reg); });
// fuera del mapa: islas oceánicas y la Antártica (se nombran en la ficha de su región)
const FUERA = new Set(['05201', '05104', '12202']); // Isla de Pascua, Juan Fernández, Antártica
const CONT = (r) => r.some(([lo, la]) => lo > -76.6 && lo < -64 && la < -17 && la > -56.6);
const ZONAS = require('./zonas-santiago.json').zonas;
const zonaDe = (n) => (ZONAS.find((z) => z.comunas.some((c) => norm(c) === norm(n))) || {}).id;

// ── comunas (BCN) ──
const BCN = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'CHL-ADM3.geojson'), 'utf8')).features;
const report = [];
const usadas = new Set();
const partidos = [];
for (const f of BCN) {
  const nm = fixEnc(f.properties.shapeName);
  // resolución completa: se simplifica al leer (≈ 100 m); fuera las islas oceánicas
  const ps = polysOf(f.geometry).filter((p) => CONT(p[0])).map((p) => p.map((r) => simplify(r, 0.001)));
  if (!ps.length) { report.push('fuera del mapa (isla oceánica o Antártica): ' + nm); continue; }
  const main = ps.map((p) => p[0]).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0];
  const c = labelPoint(main);
  // la fila de la tabla: mismo nombre (o casi) y la más cercana (la BCN repite «Tocopilla» donde va Pozo Almonte)
  const cand = TABLA.filter((t) => !usadas.has(t.cut) && t.lat != null && (norm(t.name) === norm(nm) || lev(norm(t.name), norm(nm)) <= 2 || norm(t.name).replace(/ /g, '') === norm(nm).replace(/ /g, '') || norm(t.name).replace(/^la /, '') === norm(nm)));
  const dd = (t) => (t.lon - c[0]) ** 2 + (t.lat - c[1]) ** 2;
  const repetido = BCN.filter((g) => fixEnc(g.properties.shapeName) === nm).length > 1;
  let t = cand.find((x) => inPolys([x.lon, x.lat], ps)) // mismo nombre y su cabecera cae dentro
    || (cand.length === 1 && !repetido ? cand[0] : null)
    || null;
  if (!t) {
    // nombre repetido o distinto: la comuna de la tabla cuya cabecera cae dentro del polígono
    t = TABLA.find((x) => !usadas.has(x.cut) && x.lat != null && inPolys([x.lon, x.lat], ps)) || cand.sort((a, b) => dd(a) - dd(b))[0];
    report.push(`BCN «${nm}» → tabla «${t ? t.name : '?'}» (por posición)`);
  }
  // sin coordenadas en la tabla (Peñaflor): solo por nombre
  if (!t) t = TABLA.find((x) => !usadas.has(x.cut) && norm(x.name) === norm(nm)) || null;
  if (!t) continue;
  usadas.add(t.cut);
  if (FUERA.has(t.cut)) continue;
  // más detalle en Santiago (comunas chicas); menos en los archipiélagos de Aysén y Magallanes (miles de islas)
  const austral = t.region === 'aysen' || t.region === 'magallanes';
  // las comunas urbanas chicas (Gran Valparaíso, Gran Concepción…) con el detalle de Santiago
  const tol = t.region === 'metropolitana' || t.area < 200 ? 0.1 : austral ? 0.7 : t.region === 'los-lagos' ? 0.45 : 0.35, minA = austral ? 10 : 2;
  const rings = [];
  ps.forEach((p) => {
    const outer = simplify(p[0].map(([x, y]) => project(x, y)), tol);
    // islas muy chicas (los canales del sur tienen miles): fuera, salvo que sea la única forma de la comuna
    if (Math.abs(area(outer)) < minA && ps.length > 1) return;
    if (outer.length >= 4) rings.push(outer);
    p.slice(1).forEach((h) => { const s = simplify(h.map(([x, y]) => project(x, y)), tol); if (s.length >= 4 && Math.abs(area(s)) > minA) rings.push(s); });
  });
  if (!rings.length) { report.push('sin forma: ' + t.name); continue; }
  const pc = project(c[0], c[1]);
  const z = t.region === 'metropolitana' ? zonaDe(t.name) : null;
  partidos.push({
    id: t.region + '--' + slug(t.name), name: t.name, prov: t.region, cod: t.cut, provincia: t.prov, pop: t.pop, area: t.area,
    ...(z ? { zona: z } : {}),
    x: r1(pc[0]), y: r1(pc[1]),
    d: rings.map((r) => 'M' + r.map(([x, y]) => r1(x) + ' ' + r1(y)).join('L') + 'Z').join(''),
    _ps: ps, _bb: bboxOf(ps),
  });
}
TABLA.filter((t) => !usadas.has(t.cut)).forEach((t) => report.push('comuna de la tabla sin límite en la BCN: ' + t.name + ' (' + t.cut + ')'));
ZONAS.flatMap((z) => z.comunas).filter((n) => !partidos.some((p) => p.zona && norm(p.name) === norm(n))).forEach((n) => report.push('zona sin comuna: ' + n));
partidos.sort((a, b) => a.cod.localeCompare(b.cod));

// ── localidades: GeoNames; región y comuna según el polígono de la BCN ──
const FIX = fs.existsSync(path.join(__dirname, 'correcciones-localidades.json')) ? require('./correcciones-localidades.json') : {};
const rows = fs.readFileSync(path.join(__dirname, 'cache', 'cities5000.txt'), 'utf8').split('\n').map((l) => l.split('\t')).filter((f) => f[8] === 'CL' && f[7] !== 'PPLX');
const near = (pt) => {
  let best = null, bd = Infinity;
  for (const p of partidos) {
    if (pt[0] < p._bb[0] - 0.05 || pt[0] > p._bb[2] + 0.05 || pt[1] < p._bb[1] - 0.05 || pt[1] > p._bb[3] + 0.05) continue;
    for (const poly of p._ps) for (const [x, y] of poly[0]) { const d = (x - pt[0]) ** 2 + (y - pt[1]) ** 2; if (d < bd) { bd = d; best = p; } }
  }
  return bd < 0.0009 ? best : null;
};
const locs = [];
const lseen = new Set();
const usados = new Set();
for (const f of rows) {
  const fx = FIX[f[0]] || {};
  if (FIX[f[0]]) usados.add(f[0]);
  if (fx.drop) continue;
  const name = fx.name || f[1];
  const pt = fx.lon != null ? [fx.lon, fx.lat] : [+f[5], +f[4]];
  const par = partidos.find((p) => pt[0] >= p._bb[0] && pt[0] <= p._bb[2] && pt[1] >= p._bb[1] && pt[1] <= p._bb[3] && inPolys(pt, p._ps)) || near(pt);
  if (!par) { report.push('localidad fuera de las comunas del mapa: ' + name + ' ' + f[0]); continue; }
  const key = par.prov + '|' + norm(name);
  if (lseen.has(key)) { report.push('localidad repetida (se deja la primera): ' + name + ' ' + f[0]); continue; }
  lseen.add(key);
  const [x, y] = project(pt[0], pt[1]);
  const l = { id: slug(name) + (locs.some((q) => slug(q.name) === slug(name)) ? '-' + par.prov : ''), name, prov: par.prov, partido: par.id, pop: +f[14], x: r1(x), y: r1(y) };
  if (fx.aka) l.aka = fx.aka;
  locs.push(l);
}
Object.keys(FIX).filter((k) => /^\d+$/.test(k) && !usados.has(k)).forEach((k) => report.push('corrección sin localidad en GeoNames: ' + k));
locs.sort((a, b) => b.pop - a.pop);
const counts = {};
locs.forEach((l) => (counts[l.partido] = (counts[l.partido] || 0) + 1));

const outP = partidos.map(({ _ps, _bb, ...p }) => ({ ...p, n: counts[p.id] || 0 }));
const js1 = `/* Generado por tools/build-comunas.js — no editar a mano.
   Comunas: límites de la Biblioteca del Congreso Nacional (BCN) vía geoBoundaries (CC BY 3.0 IGO), simplificados;
   CUT, nombre, provincia y población (Censo 2024) de la tabla de comunas. El motor del mapa las llama «partidos». */
window.EC_PARTIDOS = ${JSON.stringify(outP)};
`;
const js2 = `/* Generado por tools/build-comunas.js — no editar a mano.
   Ciudades y pueblos de más de 5 000 habitantes: GeoNames (CC BY 4.0); población aproximada. */
window.EC_LOCALIDADES = ${JSON.stringify(locs)};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'partidos-data.js'), js1);
fs.writeFileSync(path.join(ROOT, 'js', 'localidades-data.js'), js2);
const byProv = {};
outP.forEach((p) => (byProv[p.prov] = (byProv[p.prov] || 0) + 1));
console.log('comunas', outP.length, Math.round(js1.length / 1024) + ' KB', JSON.stringify(byProv));
console.log('zonas', JSON.stringify(ZONAS.map((z) => [z.id, outP.filter((p) => p.zona === z.id).length])));
console.log('localidades', locs.length, Math.round(js2.length / 1024) + ' KB');
console.log(report.join('\n') || 'sin avisos');
