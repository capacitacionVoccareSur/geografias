// Construye js/partidos-data.js (partidos, departamentos y comunas con su provincia y su límite simplificado)
// y js/localidades-data.js (localidades de más de 5 000 habitantes con su provincia y su partido).
// Fuentes: IGN, capa «departamento» en resolución completa (tools/cache/ign-departamentos.json): límites oficiales;
//          Georef (datos.gob.ar, tools/cache/georef/departamentos.json): nombre oficial y provincia de cada código del IGN;
//          GeoNames cities5000 (CC BY 4.0), corregido contra el INDEC con tools/correcciones-localidades.json.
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

// ── geometría ──
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const inRing = (pt, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) ins = !ins; } return ins; };
const inPolys = (pt, ps) => ps.some((p) => inRing(pt, p[0]) && !p.slice(1).some((h) => inRing(pt, h)));
const bboxOf = (ps) => { let a = 180, b = 90, c = -180, d = -90; ps.forEach((p) => p[0].forEach(([x, y]) => { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); })); return [a, b, c, d]; };
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return s / 2; };
function centroid(r) { let a = 0, cx = 0, cy = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f; } a *= 3; return a ? [cx / a, cy / a] : r[0]; }
function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const sq = (a, b, p) => { let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y; if (dx || dy) { const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy); if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; } } return (p[0] - x) ** 2 + (p[1] - y) ** 2; };
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) { const [f, l] = st.pop(); let m = 0, k = -1; for (let i = f + 1; i < l; i++) { const d = sq(pts[f], pts[l], pts[i]); if (d > m) { m = d; k = i; } } if (m > tol * tol) { keep[k] = 1; st.push([f, k], [k, l]); } }
  return pts.filter((_, i) => keep[i]);
}

// ── provincias: código del INDEC → id del módulo ──
const provIdOf = (name) => { const n = norm(name); if (n.includes('autonoma')) return 'caba'; if (n.startsWith('tierra del fuego')) return 'tierra-del-fuego'; const g = G.provinces.find((p) => norm(p.name) === n); return g ? g.id : null; };

// ── partidos y departamentos (IGN) ──
// El mapa no incluye la Antártida; de las islas del Atlántico Sur entran las Malvinas (las Georgias y Sandwich quedan fuera del lienzo). La Capital va por barrios (más abajo), no por comunas.
const FUERA = new Set(['94028']); // Antártida Argentina
const MALVINAS = '94021'; // departamento Islas del Atlántico Sur
const OFICIAL = {};
JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'georef', 'departamentos.json'), 'utf8')).departamentos.forEach((d) => (OFICIAL[d.id] = d));
const IGN = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'ign-departamentos.json'), 'utf8')).features;
const partidos = [];
const report = [];
for (const f of IGN) {
  const cod = f.properties.in1, of = OFICIAL[cod];
  if (!of) { report.push('código del IGN sin nombre oficial: ' + cod + ' ' + f.properties.nam); continue; }
  const prov = provIdOf(of.provincia.nombre);
  if (!prov) { report.push('provincia desconocida: ' + of.provincia.nombre); continue; }
  if (prov === 'caba' || FUERA.has(cod)) continue;
  const ps = polysOf(f.geometry).filter((p) => cod !== MALVINAS || p[0].every(([lo]) => lo < -52));
  const nombre = cod === MALVINAS ? of.nombre + ' (Malvinas)' : of.nombre;
  const main = ps.map((p) => p[0]).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0];
  // punto para el nombre: el centroide oficial si cae dentro; si no (forma cóncava), el del polígono mayor o un vértice
  let c = [of.centroide.lon, of.centroide.lat];
  if (!inPolys(c, ps)) { c = centroid(main); if (!inRing(c, main)) c = main[Math.floor(main.length / 2)]; }
  const rings = [];
  ps.forEach((p) => p.forEach((r) => { const s = simplify(r.map(([x, y]) => project(x, y)), cod === MALVINAS ? 0.6 : 0.3); if (s.length >= 4 && Math.abs(area(s)) > (cod === MALVINAS ? 3 : 0.02)) rings.push(s); }));
  if (!rings.length) { report.push('sin forma: ' + of.nombre); continue; }
  const pc = project(c[0], c[1]);
  partidos.push({
    id: prov + '--' + slug(of.nombre), name: nombre, prov, cod,
    x: r1(pc[0]), y: r1(pc[1]),
    d: rings.map((r) => 'M' + r.map(([x, y]) => r1(x) + ' ' + r1(y)).join('L') + 'Z').join(''),
    _ps: ps, _bb: bboxOf(ps),
  });
}
// ids únicos (por si dos departamentos de una provincia normalizan igual)
const seen = {};
partidos.forEach((p) => { if (seen[p.id]) p.id += '-' + ++seen[p.id]; else seen[p.id] = 1; });

// ── localidades: GeoNames, corregidas contra el INDEC; provincia y partido según el polígono del IGN ──
const ADM1 = { '01': 'buenos-aires', '02': 'catamarca', '03': 'chaco', '04': 'chubut', '05': 'cordoba', '06': 'corrientes', '07': 'caba', '08': 'entre-rios', '09': 'formosa', '10': 'jujuy', '11': 'la-pampa', '12': 'la-rioja', '13': 'mendoza', '14': 'misiones', '15': 'neuquen', '16': 'rio-negro', '17': 'salta', '18': 'san-juan', '19': 'san-luis', '20': 'santa-cruz', '21': 'santa-fe', '22': 'santiago-del-estero', '23': 'tierra-del-fuego', '24': 'tucuman' };
const FIX = require('./correcciones-localidades.json');
const rows = fs.readFileSync(path.join(__dirname, 'cache', 'cities5000.txt'), 'utf8').split('\n').map((l) => l.split('\t')).filter((f) => f[8] === 'AR' && f[7] !== 'PPLX'); // PPLX = barrio de una ciudad (Palermo, Belgrano…), no localidad
// punto sobre la costa o un río, apenas fuera de todo polígono: el partido con el borde más cercano (hasta ≈ 3 km)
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
  const par = partidos.find((p) => pt[0] >= p._bb[0] && pt[0] <= p._bb[2] && pt[1] >= p._bb[1] && pt[1] <= p._bb[3] && inPolys(pt, p._ps)) || (ADM1[f[10]] === 'caba' ? null : near(pt));
  const prov = par ? par.prov : ADM1[f[10]];
  if (!prov) continue;
  if (!par && prov !== 'caba') report.push('localidad fuera de los partidos del IGN: ' + name);
  const key = prov + '|' + norm(name);
  if (lseen.has(key)) { report.push('localidad repetida (se deja la primera): ' + name + ' ' + f[0]); continue; }
  lseen.add(key);
  const [x, y] = project(pt[0], pt[1]);
  const l = { id: slug(name) + (locs.some((q) => slug(q.name) === slug(name)) ? '-' + prov : ''), name, prov, partido: par && prov !== 'caba' ? par.id : null, pop: +f[14], x: r1(x), y: r1(y) };
  if (fx.aka) l.aka = fx.aka;
  locs.push(l);
}
Object.keys(FIX).filter((k) => /^\d+$/.test(k) && !usados.has(k)).forEach((k) => report.push('corrección sin localidad en GeoNames: ' + k));
locs.sort((a, b) => b.pop - a.pop);

// ── Ciudad de Buenos Aires: por barrios (48, OpenStreetMap) en lugar de comunas ──
{
  const POLY = require('./lib/poligonos.js')((lat, lon) => project(lon, lat).map(r1), path.join(__dirname, 'cache'), { caba: 'Buenos Aires' });
  const nombres = require('./zonas-sectores.json')['buenos-aires'].zonas.flatMap((z) => z.sectores);
  for (let i = partidos.length - 1; i >= 0; i--) if (partidos[i].prov === 'caba') partidos.splice(i, 1);
  const barrios = [];
  for (const n of nombres) {
    const hit = (POLY.caba || []).filter((p) => norm(p.name) === norm(n) && p.level >= 9).sort((a, b) => a.level - b.level)[0];
    if (!hit) { report.push('CABA sin límite: ' + n); continue; }
    barrios.push({ id: 'caba--' + slug(n), name: n, prov: 'caba', x: hit.cx, y: hit.cy, d: hit.d, rings: hit.rings });
  }
  for (const l of locs.filter((x) => x.prov === 'caba')) { const b = barrios.find((q) => POLY.pip([l.x, l.y], q.rings)); l.partido = b ? b.id : null; }
  barrios.forEach(({ rings, ...b }) => partidos.push({ ...b, _ps: [], _bb: [0, 0, 0, 0] }));
}
const counts = {};
locs.forEach((l) => { if (l.partido) counts[l.partido] = (counts[l.partido] || 0) + 1; });

const outP = partidos.map(({ _ps, _bb, ...p }) => ({ ...p, n: counts[p.id] || 0 }));
const js1 = `/* Generado por tools/build-partidos.js — no editar a mano.
   Partidos (Buenos Aires) y departamentos: IGN (límites oficiales, simplificados), nombres de Georef (datos.gob.ar).
   Barrios de la Ciudad de Buenos Aires: OpenStreetMap. */
window.EC_PARTIDOS = ${JSON.stringify(outP)};
`;
const js2 = `/* Generado por tools/build-partidos.js — no editar a mano.
   Localidades de más de 5 000 habitantes: GeoNames (CC BY 4.0); población aproximada. */
window.EC_LOCALIDADES = ${JSON.stringify(locs)};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'partidos-data.js'), js1);
fs.writeFileSync(path.join(ROOT, 'js', 'localidades-data.js'), js2);
const byProv = {};
outP.forEach((p) => (byProv[p.prov] = (byProv[p.prov] || 0) + 1));
console.log('partidos', outP.length, Math.round(js1.length / 1024) + ' KB', JSON.stringify(byProv));
console.log('localidades', locs.length, Math.round(js2.length / 1024) + ' KB', 'sin partido:', locs.filter((l) => !l.partido).length);
console.log(report.join('\n') || 'sin avisos');
