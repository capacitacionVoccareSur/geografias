// Construye los datos del mapa de Bolivia a partir de tools/cache:
//   js/geo-data.js          departamentos, capitales y países vecinos
//   js/partidos-data.js     municipios (el motor del mapa los llama «partidos»)
//   js/localidades-data.js  ciudades y pueblos de 300 habitantes o más, y barrios de las ciudades grandes
//   js/ciudades-data.js     zonas de La Paz, El Alto, Santa Cruz y Cochabamba
// Fuentes: Ministerio de Planificación del Desarrollo vía OCHA (límites); INE, Censo 2024, según Wikidata (municipios) y OpenStreetMap (pueblos);
//          Wikipedia (código, nombre y provincia); OpenStreetMap (barrios, macrodistritos, comunas, anillos).
// Uso: node --max-old-space-size=6000 tools/build-geo.js
const fs = require('fs');
const path = require('path');
const { polysOf, area, bbox, inPolys, distPolys, simplify, labelPoint } = require('./lib/geom.js');
const ROOT = path.join(__dirname, '..'), C = (f) => path.join(__dirname, 'cache', f);
const text = (f) => fs.readFileSync(C(f), 'utf8'), json = (f) => JSON.parse(text(f));
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const slug = (s) => norm(s).replace(/ /g, '-');
const FIX = require('./correcciones.json');
const report = [];

// ───────── Proyección: equirrectangular con paralelo estándar 17° S; el lienzo es más ancho que el país ─────────
const K = 240, KX = K * Math.cos((17 * Math.PI) / 180), LON0 = -80, LAT0 = -7.5, LON_MAX = -47, LAT_MIN = -25;
const PROJ = { main: { k: K, kx: KX, x0: 0, y0: 0, lonRef: LON0, latRef: LAT0 } };
const W = Math.round((LON_MAX - LON0) * KX), H = Math.round((LAT0 - LAT_MIN) * K);
// alrededores de las ciudades grandes: más detalle
const CAJAS = [[-68.35, -16.72, -67.95, -16.35], [-66.4, -17.6, -65.9, -17.25], [-63.4, -18.05, -62.95, -17.55]];
const enCiudad = ([x, y]) => CAJAS.some((c) => x > c[0] && x < c[2] && y > c[1] && y < c[3]);
const project = (p) => { const r = enCiudad(p) ? 100 : 10; return [Math.round((p[0] - LON0) * KX * r) / r, Math.round((LAT0 - p[1]) * K * r) / r]; };

// ───────── Límites: los bordes compartidos se simplifican una sola vez, así las áreas vecinas calzan ─────────
const A1 = json('adm/bol_admin1.geojson').features, A3 = json('adm/bol_admin3.geojson').features;
const key = (p) => p[0].toFixed(6) + ',' + p[1].toFixed(6);
const NODO = new Set();
{
  const quien = new Map(); // vértice → lista de municipios que lo usan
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
    let t = simplify(arc, arc.every(enCiudad) ? Math.min(tol, 0.00015) : tol); if (rev) t = t.slice().reverse();
    out.push(...(out.length ? t.slice(1) : t));
  }
  return out;
}
const TD = 0.0007; // ≈ 75 m
function dibujo(ps, tol, min) {
  return ps.flatMap((p) => p).filter((r) => area(r) > (r.some(enCiudad) ? 1e-6 : min)).map((r) => {
    const o = []; for (const v of arcos(r, tol)) { const q = project(v), l = o[o.length - 1]; if (!l || q[0] !== l[0] || q[1] !== l[1]) o.push(q); }
    return o.length < 4 ? '' : 'M' + o.slice(0, -1).map((q) => q.join(' ')).join('L') + 'Z';
  }).join('');
}
const punto = (ps) => project(labelPoint(ps.map((p) => p.map((r) => simplify(r, Math.sqrt(area(p[0])) / 60)))));

// ───────── Tabla de municipios (código, nombre, provincia) y población definitiva del Censo 2024 ─────────
const wt = (s) => s.replace(/<ref.*?(<\/ref>|\/>)/g, '').replace(/'{3}/g, '').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').trim();
const TAB = [];
for (const m of text('w-municipios.txt').matchAll(/\n\|\s*(\d{6})\s*\n\|([^\n]*)\n\|([^\n]*)\n\|([^\n]*)\n\|([^\n]*)\n\|([^\n]*)\n/g)) TAB.push({ cod: m[1], name: wt(m[2]), link: (/\[\[([^\]|]+)/.exec(m[2]) || [])[1], prov: wt(m[3]), prev: +m[6].replace(/\D/g, '') });
const cl = (s) => norm(s.replace(/\(.*?\)/g, '').replace(/,.*$/, '').replace(/(municipio|municipality|munisipyu)( (de(l)?|of))?/gi, ''));
const B = (f) => json(f).results.bindings, WD = {};
B('wd1.json').forEach((b) => (WD[b.i.value] = { q: b.i.value.split('/').pop(), ls: (b.ls ? b.ls.value : '').split('|').map(cl).filter(Boolean), ps: norm(b.ps ? b.ps.value : '') }));
B('wd3.json').forEach((b) => (WD[b.i.value].t = b.t.value));
B('wd2.json').forEach((b) => { if (b.d.value.startsWith('2024') && WD[b.i.value]) WD[b.i.value].pop = +b.pop.value; });
{
  // por artículo de Wikipedia; por nombre y provincia; por nombre. La cifra preliminar de la tabla sirve de control.
  const L = Object.values(WD).filter((o) => o.pop), us = new Set();
  const reglas = [(x, o) => FIX.wd[x.cod] === o.q, (x, o) => o.t && o.t === x.link, (x, o) => o.ls.includes(cl(x.name)) && o.ps.includes(norm(x.prov)), (x, o) => o.ls.includes(cl(x.name)), (x, o) => o.ps.includes(norm(x.prov)) && o.ls.some((a) => a.length > 4 && (a.includes(cl(x.name)) || cl(x.name).includes(a)))];
  reglas.forEach((f) => TAB.forEach((x) => {
    if (x.pop) return;
    const c = L.filter((o) => !us.has(o) && f(x, o)).sort((a, b) => Math.abs(a.pop - x.prev) - Math.abs(b.pop - x.prev))[0];
    if (c && Math.abs(c.pop / x.prev - 1) < 0.25) { x.pop = c.pop; us.add(c); }
  }));
  TAB.filter((x) => !x.pop).forEach((x) => report.push('sin población: ' + x.cod + ' ' + x.name));
}

// ───────── Departamentos y municipios ─────────
const deps = A1.map((f) => { const n = f.properties.adm1_name === 'Potosi' ? 'Potosí' : f.properties.adm1_name; return { id: slug(n), name: n, cod: f.properties.adm1_srcid.slice(2), polys: polysOf(f.geometry) }; }).sort((a, b) => a.name.localeCompare(b.name, 'es'));
const depBy = {}; deps.forEach((d) => (depBy[d.cod] = d));
const usados = new Set(), ids = new Set(), muni = [];
for (const f of A3) {
  const p = f.properties, dc = p.adm1_srcid.slice(2), dep = depBy[dc], n = p.adm3_name, au = FIX.autonomias[n], ps = polysOf(f.geometry);
  const pc = p.adm2_srcid ? p.adm2_srcid.slice(2) : null;
  let t = au ? { name: au.name, prov: au.prov, pop: au.pop, cod: '' } : null;
  if (!t) { const c = FIX.capa[n + '/' + p.adm1_name] || FIX.capa[n]; t = (c && c.startsWith(dc) && TAB.find((x) => x.cod === c)) || TAB.find((x) => !usados.has(x.cod) && x.cod.startsWith(pc || dc) && norm(x.name) === norm(n)); }
  if (!t) { report.push('municipio sin cruce: ' + n + ' (' + p.adm2_name + ')'); continue; }
  if (t.cod && usados.has(t.cod)) report.push('código repetido: ' + t.cod + ' ' + n);
  usados.add(t.cod);
  const name = FIX.nombres[t.cod] || t.name; let id = slug(name); if (ids.has(dep.id + id)) id += '-2'; ids.add(dep.id + id);
  const [x, y] = punto(ps);
  muni.push({ id, name, prov: dep.id, cod: t.cod, provincia: t.prov, pop: t.pop || 0, ...(FIX.aka[t.cod] ? { aka: FIX.aka[t.cod] } : {}), ...(au ? { auto: 1 } : {}), x, y, d: dibujo(ps, 0.0018, 0.0002), ps });
}
TAB.filter((x) => !usados.has(x.cod)).forEach((x) => report.push('municipio sin área: ' + x.cod + ' ' + x.name));
const sum = {}; muni.forEach((m) => (sum[m.prov] = (sum[m.prov] || 0) + m.pop));
deps.forEach((d) => { if (sum[d.id] !== FIX.poblacion[d.id]) report.push(`población de ${d.id}: municipios ${sum[d.id]}, oficial ${FIX.poblacion[d.id]} (dif. ${FIX.poblacion[d.id] - sum[d.id]})`); });

// ───────── Ciudades y pueblos (300 habitantes o más) ─────────
muni.forEach((m) => (m.bb = bbox(m.ps)));
const muniDe = ([x, y]) => muni.find((m) => x >= m.bb[0] && x <= m.bb[2] && y >= m.bb[1] && y <= m.bb[3] && inPolys([x, y], m.ps));
const LOC = [], lids = new Set();
const nuevoId = (m, name) => { const b = slug(name) || 'lugar'; let s = b, n = 2; while (lids.has(m.prov + '/' + m.id + '/' + s)) s = b + '-' + n++; lids.add(m.prov + '/' + m.id + '/' + s); return s; };
const pos = (e) => [e.lon || e.center.lon, e.lat || e.center.lat];
json('osm-places.json').elements.filter((e) => /^(city|town|village)$/.test(e.tags.place) && e.tags.name).map((e) => ({ e, pop: parseInt(e.tags.population, 10) || 0 }))
  .filter((o) => o.pop >= 300 || /^(city|town)$/.test(o.e.tags.place)).sort((a, b) => b.pop - a.pop).forEach(({ e, pop }) => {
    const c = pos(e), m = muniDe(c); if (!m) return;
    // «Santa Cruz de la Sierra» en OpenStreetMap suma otros municipios: manda la cifra del municipio
    if (pop > m.pop) pop = norm(e.tags.name) === norm(m.name) ? m.pop : 0;
    const [x, y] = project(c), aka = (e.tags.alt_name || '').split(';').map((s) => s.trim()).filter((s) => s && norm(s) !== norm(e.tags.name)).slice(0, 3).join(', ');
    LOC.push({ id: nuevoId(m, e.tags.name), name: e.tags.name, prov: m.prov, partido: m.id, pop, x, y, ...(aka ? { aka } : {}) });
  });

// cabeceras que OpenStreetMap no trae como ciudad o pueblo: posición de GeoNames, sin población propia
const GP = text('BO.txt').split('\n').map((l) => l.split('\t')).filter((r) => r[6] === 'P'), puestas = [];
muni.filter((m) => m.cod && !LOC.some((l) => l.prov === m.prov && l.partido === m.id && (norm(l.name).includes(norm(m.name)) || norm(m.name).includes(norm(l.name))))).forEach((m) => {
  const g = GP.filter((r) => norm(r[1]) === norm(m.name) && inPolys([+r[5], +r[4]], m.ps)).sort((x, y) => y[14] - x[14])[0]; if (!g) return;
  const [x, y] = project([+g[5], +g[4]]); LOC.push({ id: nuevoId(m, m.name), name: m.name, prov: m.prov, partido: m.id, pop: 0, x, y }); puestas.push(m.name);
});
console.log('cabeceras de GeoNames:', puestas.join(', '));

// ───────── Zonas de las ciudades grandes ─────────
const LP = muni.find((m) => m.cod === '020101'), EA = muni.find((m) => m.cod === '020105'), CB = muni.find((m) => m.cod === '030101'), SC = muni.find((m) => m.cod === '070101');
const ZON = []; // { ciudad, id, ps, d }
const trazo = (ps) => ps.flatMap((p) => p.map((r) => 'M' + simplify(r, 0.00012).slice(0, -1).map((v) => { const [x, y] = [(v[0] - LON0) * KX, (LAT0 - v[1]) * K]; return x.toFixed(2) + ' ' + y.toFixed(2); }).join('L') + 'Z')).join('');
// une los tramos de una relación de OpenStreetMap en anillos cerrados
function anillos(rel) {
  const segs = rel.members.filter((m) => m.type === 'way' && m.geometry && m.role !== 'inner').map((m) => m.geometry.map((g) => [g.lon, g.lat])), out = [], k = (p) => p[0].toFixed(7) + ',' + p[1].toFixed(7);
  while (segs.length) {
    let r = segs.pop();
    while (k(r[0]) !== k(r[r.length - 1])) {
      const i = segs.findIndex((s) => k(s[0]) === k(r[r.length - 1]) || k(s[s.length - 1]) === k(r[r.length - 1]));
      if (i < 0) break; let s = segs.splice(i, 1)[0]; if (k(s[0]) !== k(r[r.length - 1])) s = s.slice().reverse(); r = r.concat(s.slice(1));
    }
    if (k(r[0]) === k(r[r.length - 1])) out.push([r]); else report.push('contorno abierto: ' + rel.tags.name);
  }
  return out;
}
const SUB = json('osm-sub.json').elements.filter((e) => e.tags.admin_level === '9');
const deOSM = (ciudad, nombres) => nombres.forEach(([id, nm]) => { const r = SUB.find((e) => e.tags.name === nm); if (!r) return report.push('falta zona ' + nm); const ps = anillos(r); ZON.push({ ciudad, id, ps, d: trazo(ps) }); });
deOSM('la-paz', [['centro', 'Centro'], ['cotahuma', 'Cotahuma'], ['max-paredes', 'Max Paredes'], ['periferica', 'Periférica'], ['san-antonio', 'San Antonio'], ['sur', 'Sur'], ['mallasa', 'Mallasa']]);
deOSM('cochabamba', [['adela-zamudio', 'Adela Zamudio'], ['tunari', 'Tunari'], ['molle', 'Molle'], ['alejo-calatayud', 'Alejo Calatayud'], ['valle-hermoso', 'Valle Hermoso'], ['itocta', 'Itocta']]);
// El Alto: al norte y al sur de La Ceja (los distritos no están completos en ninguna fuente abierta)
const CEJA = -16.505;
const recorta = (r, dentro) => { const o = []; for (let i = 0; i < r.length - 1; i++) { const a = r[i], b = r[i + 1], A = dentro(a[1]), Bb = dentro(b[1]); if (A) o.push(a); if (A !== Bb) { const t = (CEJA - a[1]) / (b[1] - a[1]); o.push([a[0] + t * (b[0] - a[0]), CEJA]); } } if (o.length) o.push(o[0]); return o; };
for (const [id, f] of [['norte', (y) => y > CEJA], ['sur', (y) => y <= CEJA]]) { const ps = EA.ps.map((p) => [recorta(p[0], f)]).filter((p) => p[0].length > 3); ZON.push({ ciudad: 'el-alto', id, ps, d: trazo(ps) }); }
// Santa Cruz: cada anillo es el radio de sus avenidas, medido desde la plaza 24 de Septiembre cada 10 grados
const PLAZA = [-63.1821, -17.7834], KS = Math.cos((17.78 * Math.PI) / 180), N = 36;
const polar = ([lo, la]) => { const x = (lo - PLAZA[0]) * KS, y = la - PLAZA[1]; return [Math.hypot(x, y) * 111.32, (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI)]; };
const AN = [
  [/^Avenida (Cañoto|Argomosa|Irala|Uruguay|Viedma)$/, 0.6, 1.5], [/^Avenida (Cristóbal de Mendoza|26 de Febrero|El Trompillo)$/, 1.2, 2.4],
  [/^Tercer Anillo (Interno|Externo)$/, 2.3, 3.7], [/^(Avenida )?Cuarto Anillo$/, 3.4, 5],
].map(([re, a, b]) => {
  const cub = Array.from({ length: N }, () => []);
  json('osm-anillos.json').elements.filter((e) => re.test(e.tags.name)).forEach((e) => e.geometry.forEach((g, i) => {
    const n = e.geometry[i + 1]; if (!n) return;
    for (let t = 0; t < 1; t += 0.1) { const [r, w] = polar([g.lon + t * (n.lon - g.lon), g.lat + t * (n.lat - g.lat)]); if (r > a && r < b) cub[Math.floor((w / (2 * Math.PI)) * N) % N].push(r); }
  }));
  const R = cub.map((c) => (c.length ? c.sort((p, q) => p - q)[c.length >> 1] : null)), con = R.filter((r) => r != null).length;
  for (let i = 0; i < N; i++) if (cub[i].length === 0) { let p = 1, q = 1; while (!cub[(i - p + N) % N].length) p++; while (!cub[(i + q) % N].length) q++; R[i] = (R[(i - p + N) % N] * q + R[(i + q) % N] * p) / (p + q); }
  console.log('anillo', re.source.slice(0, 40), 'tramos con calle', con + '/' + N, 'radio', Math.min(...R).toFixed(1), '-', Math.max(...R).toFixed(1));
  return R;
});
const radio = (R, w) => { const u = (w / (2 * Math.PI)) * N - 0.5, i = Math.floor(u), f = u - i; return R[(i + N) % N] * (1 - f) + R[(i + 1) % N] * f; };
const enRumbo = (r, w) => [PLAZA[0] + (r / 111.32 / KS) * Math.cos(w), PLAZA[1] + (r / 111.32) * Math.sin(w)];
const vuelta = (R) => { const o = []; for (let i = 0; i <= 120; i++) o.push(enRumbo(radio(R, ((i % 120) / 120) * 2 * Math.PI), ((i % 120) / 120) * 2 * Math.PI)); return o; };
const BANDAS = ['anillo-1', 'anillo-2', 'anillo-3', 'anillo-4'];
AN.forEach((R, i) => { const p = [vuelta(R)]; if (i) p.push(vuelta(AN[i - 1]).reverse()); ZON.push({ ciudad: 'santa-cruz', id: BANDAS[i], ps: [p], d: trazo([p]) }); });
// fuera del cuarto anillo, por rumbo; el borde de afuera es orientativo
const RUMBO = [['este', -45], ['norte', 45], ['oeste', 135], ['sur', 225]], FUERA = 12;
RUMBO.forEach(([id, a]) => {
  const w0 = (a * Math.PI) / 180, o = [], q = []; for (let i = 0; i <= 30; i++) { const w = (w0 + (i / 30) * (Math.PI / 2) + 2 * Math.PI) % (2 * Math.PI); o.push(enRumbo(FUERA, w)); q.push(enRumbo(radio(AN[3], w), w)); }
  const r = [...o, ...q.reverse(), o[0]]; ZON.push({ ciudad: 'santa-cruz', id: 'fuera-' + id, ps: [[r]], d: trazo([[r]]) });
});
// punto para el nombre: en los anillos, hacia el norte de la plaza
ZON.forEach((z) => { const i = BANDAS.indexOf(z.id), up = Math.PI / 2, c = i >= 0 ? enRumbo(((i ? radio(AN[i - 1], up) : 0) + radio(AN[i], up)) / 2, up) : labelPoint(z.ps); [z.x, z.y] = project(c); });
const zonaDe = (ciudad, c) => { const z = ZON.find((q) => q.ciudad === ciudad && inPolys(c, q.ps)); return z ? z.id : ''; };

// ───────── Barrios ─────────
const CIUDAD = new Map([[LP, 'la-paz'], [EA, 'el-alto'], [SC, 'santa-cruz'], [CB, 'cochabamba']]), vistos = {}, sinZona = {};
for (const f of ['sc', 'lp', 'cb']) json('osm-barrios-' + f + '.json').elements.forEach((e) => {
  const c = pos(e), m = muniDe(c); if (!m) return;
  // quitan espacio y no son nombres de zona: distritos numerados
  let name = e.tags.name.trim().replace(/\s+/g, ' ').replace(/^Barrio (?=\S)/, ''); if (/^Distrito \d+$/.test(name)) return;
  const [x, y] = project(c), k = m.prov + m.id + norm(name);
  if ((vistos[k] = vistos[k] || []).some((v) => Math.hypot(v[0] - x, v[1] - y) < 1.5)) return; vistos[k].push([x, y]); // el mismo barrio cargado dos veces (≈ 700 m)
  const ciudad = CIUDAD.get(m), z = ciudad ? zonaDe(ciudad, c) : ''; if (ciudad && !z) (sinZona[ciudad] = sinZona[ciudad] || []).push(name);
  const aka = (e.tags.alt_name || '').split(';').map((s) => s.trim()).filter(Boolean).slice(0, 3).join(', ');
  LOC.push({ id: nuevoId(m, name), name, prov: m.prov, partido: m.id, pop: 0, x, y, b: 1, ...(/suburb|quarter/.test(e.tags.place) ? { g: 1 } : {}), ...(z ? { z } : {}), ...(aka ? { aka } : {}) });
});
Object.entries(sinZona).forEach(([c, l]) => report.push(`barrios sin zona en ${c}: ${l.length} ${l.join(', ').slice(0, 300)}`));

// ───────── Departamentos, capitales y vecinos ─────────
const out = { w: W, h: H, proj: PROJ, provinces: [], places: [], neighbors: [] };
for (const d of deps) {
  const b = bbox(d.polys), [x0, y1] = project([b[0], b[1]]), [x1, y0] = project([b[2], b[3]]);
  out.provinces.push({ id: d.id, name: d.name, d: dibujo(d.polys, 0.003, 0.0008), label: punto(d.polys), bbox: [x0, y0, x1, y1], latRange: [b[1], b[3]].map((v) => +v.toFixed(3)), lonRange: [b[0], b[2]].map((v) => +v.toFixed(3)) });
}
for (const d of deps) {
  const n = FIX.capdep[d.id], c = GP.filter((r) => norm(r[1]) === norm(n) && inPolys([+r[5], +r[4]], d.polys)).sort((a, b) => b[14] - a[14])[0];
  if (!c) { report.push('capital sin posición: ' + d.id); continue; }
  const l = LOC.find((q) => !q.b && q.prov === d.id && norm(q.name) === norm(n)), [x, y] = l ? [l.x, l.y] : project([+c[5], +c[4]]);
  if (!l) report.push('capital sin localidad: ' + n);
  out.places.push({ name: n, province: d.id, lat: +c[4], lon: +c[5], alt: +c[16] || null, capital: true, note: '', x, y });
}
for (const [nm, f] of [['Perú', 'PER'], ['Brasil', 'BRA'], ['Paraguay', 'PRY'], ['Argentina', 'ARG'], ['Chile', 'CHL']]) {
  let d = '';
  for (const p of polysOf(json(f + '-ADM0.geojson').features[0].geometry)) if (p[0].some(([lo, la]) => lo > -84 && lo < -43 && la > -29 && la < -4) && area(p[0]) > 0.003) d += 'M' + simplify(p[0], 0.008).map((v) => project(v).join(' ')).join('L') + 'Z';
  out.neighbors.push({ name: nm, d });
}
const verts = deps.map((d) => new Set(d.polys.flatMap((p) => p[0].map(key))));
out.adjacency = {}; deps.forEach((a, i) => { out.adjacency[a.id] = deps.filter((b, j) => { if (j === i) return false; let n = 0; for (const k of verts[i]) if (verts[j].has(k)) n++; return n >= 3; }).map((b) => b.id); });
out.borders = FIX.limites;

// ───────── Archivos ─────────
const w = (f, head, v, data) => { const s = `/* Generado por tools/build-geo.js — no editar a mano.\n   ${head} */\n${v} = ${JSON.stringify(data)};\n`; fs.writeFileSync(path.join(ROOT, 'js', f), s); return f + ' ' + Math.round(s.length / 1024) + ' KB'; };
const FU = 'Límites: Ministerio de Planificación del Desarrollo, vía OCHA (CC BY-IGO), simplificados; referenciales.';
console.log('lienzo', W, H, '|', w('geo-data.js', FU, 'window.EC_GEO', out));
console.log('municipios', muni.length, w('partidos-data.js', FU + ' Población: INE, Censo 2024, según Wikidata.', 'window.EC_PARTIDOS', muni.map(({ ps, bb, ...m }) => m)));
console.log('lugares', LOC.filter((l) => !l.b).length, 'barrios', LOC.filter((l) => l.b).length, w('localidades-data.js', 'Ciudades, pueblos y barrios: © colaboradores de OpenStreetMap (ODbL); población: INE, Censo 2024, según OpenStreetMap (0 = sin dato).', 'window.EC_LOCALIDADES', LOC));
const cuenta = {}; LOC.forEach((l) => { if (l.z) cuenta[l.partido + ':' + l.z] = (cuenta[l.partido + ':' + l.z] || 0) + 1; });
console.log(w('ciudades-data.js', 'Macrodistritos de La Paz, comunas de Cochabamba y avenidas de Santa Cruz: © colaboradores de OpenStreetMap (ODbL).', 'window.EC_CIUDADES', ZON.map((z) => ({ ciudad: z.ciudad, id: z.id, x: z.x, y: z.y, d: z.d }))), JSON.stringify(cuenta));
console.log(JSON.stringify(out.adjacency)); console.log(report.length + ' avisos\n' + report.join('\n'));
