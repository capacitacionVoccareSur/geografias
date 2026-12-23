// Construye los datos del mapa del Perú a partir de tools/cache:
//   js/geo-data.js            departamentos, capitales y países vecinos
//   js/partidos-data.js       las 196 provincias (el motor del mapa las llama «partidos»)
//   js/distritos-data.js      índice liviano de los distritos (nombre, provincia, población), para buscar
//   js/distritos/<dep>.js     límites de los distritos de cada departamento; se cargan al acercarse
// Fuentes: IGN vía OCHA (límites, códigos); Wikidata (tildes y población del Censo 2025, INEI); GeoNames (código ↔ nombre);
//          catálogo de UBIGEO (capital de cada distrito y distritos nuevos).
// Uso: node --max-old-space-size=6000 tools/build-geo.js
const fs = require('fs');
const path = require('path');
const { polysOf, area, bbox, inPolys, distPolys, simplify, labelPoint } = require('./lib/geom.js');
const ROOT = path.join(__dirname, '..'), C = (f) => path.join(__dirname, 'cache', f);
const text = (f) => fs.readFileSync(C(f), 'utf8'), json = (f) => JSON.parse(text(f));
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const slug = (s) => norm(s).replace(/ /g, '-');
const report = [];

// ───────── Proyección: equirrectangular con paralelo estándar 10° S; el lienzo es más ancho que el país ─────────
const K = 240, KX = K * Math.cos((10 * Math.PI) / 180);
const PROJ = { main: { k: K, kx: KX, x0: 0, y0: 0, lonRef: -92, latRef: 1.5 } };
const LON_MAX = -58, LAT_MIN = -20.5;
const W = Math.round((LON_MAX + 92) * KX), H = Math.round((1.5 - LAT_MIN) * K);
const LIMA = [-77.25, -12.55, -76.6, -11.55]; // Lima y Callao: distritos chicos, más detalle
const enLima = ([x, y]) => x > LIMA[0] && x < LIMA[2] && y > LIMA[1] && y < LIMA[3];
const project = (p) => { const r = enLima(p) ? 100 : 10; return [Math.round((p[0] + 92) * KX * r) / r, Math.round((1.5 - p[1]) * K * r) / r]; };

// ───────── Límites: los bordes compartidos se simplifican una sola vez, así las áreas vecinas calzan ─────────
const A1 = json('adm/per_admin1.geojson').features, A2 = json('adm/per_admin2.geojson').features, A3 = json('adm/per_admin3.geojson').features;
const key = (p) => p[0].toFixed(6) + ',' + p[1].toFixed(6);
const NODO = new Set();
{
  const quien = new Map(); // vértice → lista de distritos que lo usan
  A3.forEach((f, i) => polysOf(f.geometry).forEach((p) => p.forEach((r) => r.forEach((v) => { const k = key(v), q = quien.get(k); if (q === undefined) quien.set(k, String(i)); else if (!q.split('|').includes(String(i))) quien.set(k, q + '|' + i); }))));
  A3.forEach((f) => polysOf(f.geometry).forEach((p) => p.forEach((r) => {
    const n = r.length - 1, q = r.slice(0, n).map((v) => quien.get(key(v)));
    for (let i = 0; i < n; i++) if (q[i] !== q[(i + 1) % n] || q[i] !== q[(i + n - 1) % n]) { const a = q[i].split('|').length, b = q[(i + 1) % n].split('|').length, c = q[(i + n - 1) % n].split('|').length; if (a >= b && a >= c && (a > b || a > c)) NODO.add(key(r[i])); }
  })));
}
function arcos(ring, tol) {
  const r = ring.slice(0, -1), n = r.length;
  let s = r.findIndex((v) => NODO.has(key(v))); if (s < 0) { s = 0; r.forEach((v, i) => { if (key(v) < key(r[s])) s = i; }); }
  const q = [...r.slice(s), ...r.slice(0, s), r[s]], out = [];
  let a = 0;
  for (let i = 1; i <= n; i++) if (i === n || NODO.has(key(q[i]))) {
    let arc = q.slice(a, i + 1); a = i;
    const rev = key(arc[0]) > key(arc[arc.length - 1]); if (rev) arc = arc.reverse(); // siempre en el mismo sentido
    let t = simplify(arc, arc.every(enLima) ? Math.min(tol, 0.00015) : tol); if (rev) t = t.slice().reverse();
    out.push(...(out.length ? t.slice(1) : t));
  }
  return out;
}
const TD = 0.0007; // ≈ 75 m
function dibujo(ps, tol, min) {
  return ps.flatMap((p) => p).filter((r) => area(r) > (r.some(enLima) ? 1e-6 : min)).map((r) => {
    const o = []; for (const v of arcos(r, tol)) { const q = project(v), l = o[o.length - 1]; if (!l || q[0] !== l[0] || q[1] !== l[1]) o.push(q); }
    return o.length < 4 ? '' : 'M' + o.slice(0, -1).map((q) => q.join(' ')).join('L') + 'Z';
  }).join('');
}
const punto = (ps) => project(labelPoint(ps.map((p) => p.map((r) => simplify(r, Math.sqrt(area(p[0])) / 60)))));

// ───────── Nombres con tildes y población (Wikidata, Censo 2025) ─────────
const wd = {}; const id = (b) => b.i.value.split('/').pop();
const limpia = (s) => s.replace(/^distrito (de los|de las|de la|de el|del|de) (?=\S)/i, (m, a) => (/^(de|del)$/i.test(a) ? '' : a.slice(3).replace(/^./, (c) => c.toUpperCase()) + ' ')).replace(/^distrito /i, '').replace(/\s*\(.*\)$/, '').replace(/,.*$/, '').trim();
json('wd1.json').results.bindings.forEach((b) => { (wd[id(b)] = wd[id(b)] || { name: limpia(b.l.value), full: b.l.value, padre: [] }).padre.push(b.pl ? b.pl.value : ''); });
json('wd3.json').results.bindings.forEach((b) => { const m = b.c && /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.c.value); if (m && wd[id(b)]) wd[id(b)].pt = [+m[1], +m[2]]; });
json('wd2.json').results.bindings.forEach((b) => { if (b.d.value.startsWith('2025') && wd[id(b)]) wd[id(b)].pop = +b.pop.value; });
const WD = Object.entries(wd).map(([q, v]) => ({ q, ...v }));
const GN = {}; text('PE.txt').split('\n').map((l) => l.split('\t')).forEach((r) => { if (r[7] === 'ADM3') GN[r[12]] = { name: limpia(r[1]), aka: r[3] }; });
const csv = {}; text('ubigeo_distrito.csv').trim().split('\n').slice(1).forEach((l) => { const r = l.match(/("[^"]*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '')); csv[r[0] !== 'NA' ? r[0] : r[3] + r[4]] = { dep: r[2], prov: r[3], name: r[4], macro: r[6], capital: r[10], lat: +r[14], lon: +r[15] }; });
const FIX = require('./correcciones.json');
const DEP = { Ancash: 'Áncash', Apurimac: 'Apurímac', Huanuco: 'Huánuco', Junin: 'Junín', 'San Martin': 'San Martín' };
const wprov = {}; for (const m of text('w-provincias.txt').matchAll(/\|\s*(\d{4})\s*\n\|\s*([^\n|{]+)\n/g)) wprov[m[1]] = m[2].replace(/[[\]]/g, '').trim();

const deps = A1.map((f) => { const n = DEP[f.properties.adm1_name] || f.properties.adm1_name; return { id: slug(n), name: n, cod: f.properties.adm1_srcid.slice(2), polys: polysOf(f.geometry) }; }).sort((a, b) => a.name.localeCompare(b.name, 'es'));
const depBy = {}; deps.forEach((d) => (depBy[d.cod] = d));

// ───────── Distritos ─────────
const usado = new Set(), dist = [];
const nomProv = (c, ign) => FIX.provincias[c] || (wprov[c] && norm(wprov[c]) === norm(ign) ? wprov[c] : ign);
// cruce con Wikidata en dos vueltas: primero los que dicen pertenecer a la misma provincia; después, el más cercano
// (Wikidata tiene algunas coordenadas mal puestas)
const junto = (x) => norm(x).replace(/ /g, '');
const esDe = (w, pv) => w.padre.some((x) => !/^departamento/i.test(x) && x.split('/').some((y) => junto(y).replace(/^provincia(de|del)?/, '') === junto(pv)));
const variantes = (f) => { const c = f.properties.adm3_srcid.slice(2), fx = FIX.distritos[c] || {}; return [fx.name || f.properties.adm3_name, fx.wd, f.properties.adm3_name, csv[c] && csv[c].name, GN[c] && GN[c].name].filter(Boolean); };
const cruce = {};
for (const vuelta of [1, 2]) for (const f of A3) {
  const c = f.properties.adm3_srcid.slice(2), ps = polysOf(f.geometry); if (cruce[c]) continue;
  for (const n of variantes(f)) {
    let l = WD.filter((w) => !usado.has(w.q) && norm(w.name) === norm(n));
    if (vuelta === 1) l = l.filter((w) => esDe(w, f.properties.adm2_name));
    else l = l.filter((w) => w.pt).map((w) => [inPolys(w.pt, ps) ? 0 : distPolys(w.pt, ps), w]).filter((x) => x[0] < 0.35).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    if (l.length) { cruce[c] = l[0]; usado.add(l[0].q); break; }
  }
}
for (const f of A3) {
  const p = f.properties, cod = p.adm3_srcid.slice(2), dep = depBy[cod.slice(0, 2)], fx = FIX.distritos[cod] || {}, ps = polysOf(f.geometry);
  const ign = fx.name || p.adm3_name;
  const hit = cruce[cod] || null;
  const g = GN[cod];
  let name = fx.name || (hit && norm(hit.name) === norm(ign) ? hit.name : g && norm(g.name) === norm(ign) ? g.name : null);
  if (!name) { name = ign; report.push(`sin tildes confirmadas: ${cod} ${ign} (${p.adm2_name})` + (hit ? ' ~ ' + hit.name : '') + (g ? ' ~ gn ' + g.name : '')); }
  if (!hit && !fx.une) report.push(`sin población: ${cod} ${ign} (${p.adm2_name}, ${p.adm1_name})`);
  const cap = csv[cod] && csv[cod].capital && !/^(NA|S\.I\.)$/.test(csv[cod].capital) ? csv[cod].capital : '';
  dist.push({ cod, name, dep: dep.id, pc: cod.slice(0, 4), pop: hit ? hit.pop || 0 : 0, cap: cap && norm(cap) !== norm(name) ? cap : '', ps, km2: p.area_sqkm, une: fx.une });
}
// distritos creados después de la capa del IGN: van en la lista, sin límite propio
const nuevos = [];
for (const [cod, n] of Object.entries(FIX.nuevos)) {
  const h = WD.filter((w) => !usado.has(w.q) && [n.name, n.wd].filter(Boolean).some((x) => norm(x) === norm(w.name)))[0];
  if (h) usado.add(h.q); else report.push('distrito nuevo sin población: ' + cod + ' ' + n.name);
  nuevos.push({ cod, name: n.name, dep: depBy[cod.slice(0, 2)].id, pc: cod.slice(0, 4), pop: h ? h.pop || 0 : 0, nuevo: 1 });
}
WD.filter((w) => !usado.has(w.q)).forEach((w) => report.push('en Wikidata sin usar: ' + w.full + ' [' + w.padre.join('/') + '] ' + w.pop + ' ' + (w.pt || '')));

// Mazamari y Pangoa vienen unidos en la capa: la población del área es la suma
dist.filter((d) => d.une).forEach((d) => { d.pop = nuevos.filter((n) => d.une.includes(n.cod)).reduce((s, n) => s + n.pop, 0); });
const contable = [...dist.filter((d) => !d.une), ...nuevos];

// ───────── Provincias ─────────
const ZL = require('./zonas-lima.json'), zonaDe = {}; Object.entries(ZL).forEach(([z, l]) => l.forEach((c) => (zonaDe[c] = z)));
const provs = A2.map((f) => {
  const p = f.properties, cod = p.adm2_srcid.slice(2), ps = polysOf(f.geometry), [x, y] = punto(ps), name = nomProv(cod, p.adm2_name);
  const mios = contable.filter((d) => d.pc === cod);
  return { id: slug(name), name, prov: depBy[cod.slice(0, 2)].id, cod, pop: mios.reduce((s, d) => s + d.pop, 0), n: mios.length, cap: FIX.capitales[cod] || (csv[cod + '01'] ? (dist.find((d) => d.cod === cod + '01') || {}).cap || (dist.find((d) => d.cod === cod + '01') || {}).name : ''), x, y, d: dibujo(ps, 0.0018, 0.0002) };
});
const provBy = {}; provs.forEach((p) => (provBy[p.cod] = p));
const ids = new Set();
const fin = (d) => { const base = slug(d.name); let s = base, n = 2; while (ids.has(d.pc + s)) s = base + '-' + n++; ids.add(d.pc + s); d.id = s; d.pv = provBy[d.pc].id; return d; };
[...dist, ...nuevos].forEach(fin);
const borde = {};
dist.forEach((d) => { const [x, y] = punto(d.ps); d.x = x; d.y = y; (borde[d.dep] = borde[d.dep] || {})[d.cod] = dibujo(d.ps, TD, 0.00005); });

// ───────── Departamentos, capitales y vecinos ─────────
const out = { w: W, h: H, proj: PROJ, provinces: [], places: [], neighbors: [] };
for (const d of deps) {
  const b = bbox(d.polys), [x0, y1] = project([b[0], b[1]]), [x1, y0] = project([b[2], b[3]]);
  out.provinces.push({ id: d.id, name: d.name, d: dibujo(d.polys, 0.003, 0.0008), label: FIX.etiquetas[d.id] ? project(FIX.etiquetas[d.id]) : punto(d.polys), bbox: [x0, y0, x1, y1], latRange: [b[1], b[3]].map((v) => +v.toFixed(3)), lonRange: [b[0], b[2]].map((v) => +v.toFixed(3)) });
}
const CAP = FIX.capdep, GP = text('PE.txt').split('\n').map((l) => l.split('\t')).filter((r) => r[6] === 'P');
for (const d of deps) {
  const c = GP.filter((r) => norm(r[1]) === norm(CAP[d.id]) && inPolys([+r[5], +r[4]], d.polys)).sort((a, b) => b[14] - a[14])[0];
  if (!c) { report.push('capital sin posición: ' + d.id); continue; }
  const [x, y] = project([+c[5], +c[4]]);
  out.places.push({ name: CAP[d.id], province: d.id, lat: +c[4], lon: +c[5], alt: +c[16] || null, capital: true, note: '', x, y });
}
for (const [nm, f] of [['Ecuador', 'ECU'], ['Colombia', 'COL'], ['Brasil', 'BRA'], ['Bolivia', 'BOL'], ['Chile', 'CHL'], ['Venezuela', 'VEN'], ['Paraguay', 'PRY']]) {
  let d = '';
  for (const p of polysOf(json(f + '-ADM0.geojson').features[0].geometry)) if (p[0].some(([lo, la]) => lo > -91 && lo < -55 && la > -23 && la < 4) && area(p[0]) > 0.003) d += 'M' + simplify(p[0], 0.008).map((v) => project(v).join(' ')).join('L') + 'Z';
  out.neighbors.push({ name: nm, d });
}
const verts = deps.map((d) => new Set(d.polys.flatMap((p) => p[0].map(key))));
out.adjacency = {}; deps.forEach((a, i) => { out.adjacency[a.id] = deps.filter((b, j) => { if (j === i) return false; let n = 0; for (const k of verts[i]) if (verts[j].has(k)) n++; return n >= 3; }).map((b) => b.id); });
out.borders = FIX.limites;

// ───────── Archivos ─────────
const w = (f, head, v, data) => { const s = `/* Generado por tools/build-geo.js — no editar a mano.\n   ${head} */\n${v} = ${JSON.stringify(data)};\n`; fs.writeFileSync(path.join(ROOT, 'js', f), s); return Math.round(s.length / 1024); };
const FU = 'Límites: Instituto Geográfico Nacional (IGN), vía OCHA (CC BY-IGO), simplificados; referenciales.';
console.log('lienzo', W, H, '| geo', w('geo-data.js', FU, 'window.EC_GEO', out), 'KB | provincias', provs.length, w('partidos-data.js', FU + ' Población: suma de sus distritos, Censo 2025 (INEI).', 'window.EC_PARTIDOS', provs), 'KB');
const idx = [...dist, ...nuevos].map((d) => ({ id: d.id, cod: d.cod, name: d.name, dep: d.dep, pv: d.pv, pop: d.pop, ...(d.cap ? { cap: d.cap } : {}), ...(zonaDe[d.cod] ? { zona: zonaDe[d.cod] } : {}), ...(d.nuevo ? { nuevo: 1 } : { x: d.x, y: d.y }), ...(d.une ? { une: 1 } : {}) }));
console.log('distritos', dist.length, '+', nuevos.length, 'sin límite |', w('distritos-data.js', 'Distritos: IGN y catálogo de UBIGEO; población: INEI, Censo 2025, según Wikidata (0 = sin dato).', 'window.EC_DISTRITOS', idx), 'KB');
console.log(deps.map((d) => d.id + ' ' + w('distritos/' + d.id + '.js', FU, `(window.EC_BORDES = window.EC_BORDES || {})['${d.id}']`, borde[d.id])).join(', '));
console.log('habitantes', contable.reduce((s, d) => s + d.pop, 0)); const pd = {}; contable.forEach((d) => (pd[d.dep] = (pd[d.dep] || 0) + d.pop)); console.log(JSON.stringify(pd));
fs.writeFileSync(path.join(__dirname, 'data', 'poblacion-departamentos.json'), JSON.stringify(pd, null, 1));
console.log(JSON.stringify(out.adjacency)); console.log(report.length + ' avisos\n' + report.join('\n'));
