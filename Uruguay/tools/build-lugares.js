// Construye js/partidos-data.js (los 62 barrios de Montevideo; el motor del mapa los llama «partidos»)
// y js/localidades-data.js (ciudades, villas y pueblos de los 19 departamentos).
// Fuentes: Intendencia de Montevideo (barrios y municipios); OpenStreetMap (localidades, con población del Censo 2023, INE).
// Uso: node tools/build-lugares.js   (requiere js/geo-data.js)
const fs = require('fs');
const path = require('path');
const { polysOf, area, bbox, inPolys, distPolys, simplify, labelPoint } = require('./lib/geom.js');
const ROOT = path.join(__dirname, '..');
global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js', 'geo-data.js'), 'utf8'));
const P = window.EC_GEO.proj.main;
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', f), 'utf8'));
const project = ([lon, lat]) => [(lon - P.lonRef) * P.kx, (P.latRef - lat) * P.k];
const r2 = (v) => Math.round(v * 100) / 100;
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const slug = (s) => norm(s).replace(/ /g, '-');
const report = [];

// ── barrios de Montevideo: la capa oficial trae los nombres en mayúsculas y sin separar los dobles ──
const NOM = {
  'MANGA TOLEDO CHICO': 'Manga, Toledo Chico', AGUADA: 'Aguada', 'COLON SURESTE ABAYUBA': 'Colón Sureste, Abayubá', 'VILLA GARCIA MANGA RURAL': 'Villa García, Manga Rural', 'PEÑAROL LAVALLEJA': 'Peñarol, Lavalleja',
  'PARQUE RODO': 'Parque Rodó', 'PRADO NUEVA SAVONA': 'Prado, Nueva Savona', ITUZAINGO: 'Ituzaingó', 'LA PALOMA TOMKINSON': 'La Paloma, Tomkinson', 'TRES OMBUES PBLO VICTORIA': 'Tres Ombúes, Pueblo Victoria', MALVIN: 'Malvín', 'MALVIN NORTE': 'Malvín Norte',
  'CASTRO CASTELLANOS': 'Castro, Pérez Castellanos', UNION: 'Unión', 'VILLA MUÑOZ RETIRO': 'Villa Muñoz, Retiro', 'BAÑADOS DE CARRASCO': 'Bañados de Carrasco', 'MAROÑAS PARQUE GUARANI': 'Maroñas, Parque Guaraní', 'PQUE BATLLE VILLA DOLORES': 'Parque Batlle, Villa Dolores',
  CONCILIACION: 'Conciliación', 'PUNTA RIELES BELLA ITALIA': 'Punta de Rieles, Bella Italia', 'JARDINES DEL HIPODROMO': 'Jardines del Hipódromo', 'MERCADO MODELO Y BOLIVAR': 'Mercado Modelo, Bolívar', CORDON: 'Cordón', 'NUEVO PARIS': 'Nuevo París', 'LEZICA MELILLA': 'Lezica, Melilla',
  'CASABO PAJAS BLANCAS': 'Casabó, Pajas Blancas', 'CAPURRO BELLA VISTA': 'Capurro, Bella Vista', 'COLON CENTRO Y NOROESTE': 'Colón Centro y Noroeste',
};
const title = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/ (De|La|Las|Los|Del|Y)(?= )/g, (m) => m.toLowerCase());
const muni = read('im-municipios.json').features.map((f) => ({ id: f.properties.municipio.toLowerCase(), ps: polysOf(f.geometry).map((p) => p.map((r) => simplify(r, 0.0001))) }));
const barrios = read('im-barrios.json').features.map((f) => {
  const name = NOM[f.properties.barrio] || title(f.properties.barrio), ps = polysOf(f.geometry);
  // municipio: el que cubre más superficie del barrio (muchos barrios están repartidos entre dos)
  const b = bbox(ps), cnt = {}; let n = 0;
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const pt = [b[0] + ((i + 0.5) / 40) * (b[2] - b[0]), b[1] + ((j + 0.5) / 40) * (b[3] - b[1])]; if (!inPolys(pt, ps)) continue; n++; const m = muni.find((q) => inPolys(pt, q.ps)); if (m) cnt[m.id] = (cnt[m.id] || 0) + 1; }
  const rank = Object.entries(cnt).filter(([, v]) => v / n > 0.08).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
  const [x, y] = project(labelPoint(ps.map((p) => p.map((r) => simplify(r, 0.0001)))));
  const km2 = ps.reduce((s, p) => s + area(p[0]), 0) * 111.32 * 111.32 * Math.cos((34.85 * Math.PI) / 180);
  const d = ps.flatMap((p) => p).map((r) => simplify(r.map(project), 0.025)).filter((r) => r.length >= 4 && area(r) > 0.02).map((r) => 'M' + r.map((q) => r2(q[0]) + ' ' + r2(q[1])).join('L') + 'Z').join('');
  return { id: slug(name), name, prov: 'montevideo', cod: f.properties.nrobarrio, zona: rank[0], munis: rank, area: +km2.toFixed(1), x: r2(x), y: r2(y), d, _ps: ps };
}).sort((a, b) => a.name.localeCompare(b.name, 'es'));
// otros nombres de uso común: se ubican por su posición (GeoNames) dentro del barrio oficial
const GN = fs.readFileSync(path.join(__dirname, 'cache', 'UY.txt'), 'utf8').split('\n').map((l) => l.split('\t'));
for (const n of ['Santiago Vázquez', 'Paso Molino', 'Santa Catalina', 'Cerro Norte', 'Pocitos Nuevo']) {
  const f = GN.find((g) => g[1] === n && g[10] === '10'), b = f && barrios.find((q) => inPolys([+f[5], +f[4]], q._ps));
  if (b) { (b.aka = b.aka || []).push(n); report.push(`alias ${n} → ${b.name}`); } else report.push('alias sin barrio: ' + n);
}
const goes = barrios.find((b) => b.name === 'Villa Muñoz, Retiro'); (goes.aka = goes.aka || []).push('Goes');

// ── localidades ──
const FIX = require('./correcciones-localidades.json');
const deps = read('URY-ADM1.geojson').features.map((f) => ({ id: slug(f.properties.shapeName), ps: polysOf(f.geometry).map((p) => p.map((r) => simplify(r, 0.0005))) }));
const locs = [], usados = new Set(), sinPob = [];
for (const e of read('osm-localidades.json').elements) {
  const t = e.tags, pt = [e.lon || e.center.lon, e.lat || e.center.lat];
  let dep = deps.find((d) => inPolys(pt, d.ps));
  if (!dep) { const near = deps.map((d) => [distPolys(pt, d.ps), d]).sort((a, b) => a[0] - b[0])[0]; if (near[0] < 0.02) dep = near[1]; else { report.push('fuera del país: ' + t.name); continue; } }
  const k = [dep.id + '|' + t.name, '*|' + t.name].find((q) => FIX[q]), fx = (k && FIX[k]) || {}; if (k) usados.add(k);
  if (fx.drop) continue;
  const cod = /^\d{5}$/.test(t['ref:UY:INE:codlocalidadcensal'] || '') ? t['ref:UY:INE:codlocalidadcensal'] : null;
  const pop = +String(t.population || '').replace(/\D/g, '') || 0;
  if (!pop) sinPob.push(t.name + ' (' + dep.id + (cod ? ', INE' : '') + ')');
  const aka = [...new Set([fx.aka, ...(t.alt_name || '').split(';'), t.official_name, t.old_name].filter(Boolean).map((s) => s.trim()))].filter((s) => norm(s) !== norm(fx.name || t.name));
  const [x, y] = project(pt);
  locs.push({ name: fx.name || t.name, prov: dep.id, pop, ...(cod ? { cod } : {}), x: r2(x), y: r2(y), ...(aka.length ? { aka: aka.join(', ') } : {}), _censo23: /2023/.test(t['source:population'] || ''), _t: t.place });
}
locs.sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name, 'es'));
// repetidas: mismo nombre, mismo departamento y casi el mismo lugar
const L = locs.filter((l, i) => { const o = locs.slice(0, i).find((q) => q.prov === l.prov && norm(q.name) === norm(l.name) && Math.hypot(q.x - l.x, q.y - l.y) < 12); if (o) report.push('repetida: ' + l.name + ' (' + l.prov + ')'); return !o; });
const ids = new Set();
L.forEach((l) => { let id = slug(l.name), n = 2; while (ids.has(l.prov + '/' + id)) id = slug(l.name) + '-' + n++; ids.add(l.prov + '/' + id); l.id = id; });
Object.keys(FIX).filter((k) => k !== '_' && !usados.has(k)).forEach((k) => report.push('corrección sin uso: ' + k));
const by = {}; L.forEach((l) => (by[l.prov] = (by[l.prov] || 0) + 1));

const w = (f, head, v, data) => { const s = `/* Generado por tools/build-lugares.js — no editar a mano.\n   ${head} */\nwindow.${v} = ${JSON.stringify(data)};\n`; fs.writeFileSync(path.join(ROOT, 'js', f), s); return Math.round(s.length / 1024) + ' KB'; };
console.log('barrios', barrios.length, w('partidos-data.js', 'Barrios de Montevideo: Intendencia de Montevideo (datos abiertos), límites simplificados. El motor del mapa los llama «partidos».', 'EC_PARTIDOS', barrios.map(({ _ps, ...b }) => b)));
console.log('localidades', L.length, w('localidades-data.js', 'Localidades: © colaboradores de OpenStreetMap (ODbL); población: INE, Censo 2023, según OpenStreetMap (0 = sin dato).', 'EC_LOCALIDADES', L.map(({ _censo23, _t, ...l }) => ({ id: l.id, ...l }))));
console.log(JSON.stringify(by)); console.log('población de otra fuente:', L.filter((l) => l.pop && !l._censo23).map((l) => l.name).join(', '));
console.log('sin población:', sinPob.join(', '));
const z = {}; barrios.forEach((b) => (z[b.zona] = z[b.zona] || []).push(b.name + (b.munis.length > 1 ? '*' : ''))); console.log(z);
console.log(report.join('\n'));
