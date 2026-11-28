// Construye js/frecuencia-data.js: casos del reporte de asistencias por provincia, partido/barrio y localidad,
// con el desglose por tipo de servicio. Entrada: tools/data/frecuencia.json (conteos agregados, sin datos de personas),
// js/partidos-data.js y js/localidades-data.js (para cruzar los nombres que usa el sistema).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const F = require('./data/frecuencia.json');
global.window = {};
for (const f of ['geo-data.js', 'partidos-data.js', 'localidades-data.js']) eval(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').replace('window.EC_GEO', 'global.EC_GEO'));
const G = global.EC_GEO, PART = window.EC_PARTIDOS, LOC = window.EC_LOCALIDADES;
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const close = (a, b) => a === b || (a.length > 6 && lev(a, b) <= 2);

// zona de Buenos Aires según el sistema
const BA = { 'BS. AS. CAPITAL FEDERAL': ['caba', 'capital'], 'BS. AS. GBA': ['buenos-aires', 'gba'], 'BS. AS. INTERIOR': ['buenos-aires', 'interior'] };
const provOf = (e1) => (BA[e1] ? BA[e1][0] : (G.provinces.find((p) => norm(p.name) === norm(e1)) || {}).id);
const add = (o, k, v) => { const t = (o[k] = o[k] || { n: 0, s: {} }); t.n += v.n; for (const [s, n] of Object.entries(v.s)) t.s[s] = (t.s[s] || 0) + n; };

const out = { total: F.total, desde: F.desde, hasta: F.hasta, servicios: F.servicios, prov: {}, ba: {}, partido: {}, localidad: {}, gbaSistema: [] };
const sin = [];
for (const [e1, v] of Object.entries(F.e1)) {
  const p = provOf(e1);
  if (!p) { sin.push(e1); continue; }
  add(out.prov, p, v);
  if (BA[e1]) add(out.ba, BA[e1][1], v);
}
for (const [k, v] of Object.entries(F.pares)) {
  const [e1, e2] = k.split('|');
  const p = provOf(e1); if (!p || !e2) continue;
  if (e1 === 'BS. AS. GBA') out.gbaSistema.push(e2);
  const n2 = norm(e2);
  const par = PART.find((d) => d.prov === p && close(norm(d.name), n2));
  // el sistema puede usar el nombre de uso común («Laferrere», «Veinticinco de Mayo») en lugar del oficial
  const loc = LOC.find((l) => l.prov === p && close(norm(l.name), n2)) || LOC.find((l) => l.prov === p && l.aka && close(norm(l.aka), n2));
  if (loc) add(out.localidad, loc.id, v);
  if (par) add(out.partido, par.id, v);
  else if (loc && loc.partido) add(out.partido, loc.partido, v);
  if (!par && !loc) sin.push(`${e1} › ${e2} (${v.n})`);
}
const js = `/* Generado por tools/build-frecuencia.js — no editar a mano.
   Casos del reporte de asistencias (${F.desde} a ${F.hasta}), agregados por lugar y tipo de servicio; sin datos de personas. */
window.EC_FREQ = ${JSON.stringify(out)};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'frecuencia-data.js'), js);
console.log(Math.round(js.length / 1024), 'KB; partidos con casos', Object.keys(out.partido).length, '; localidades', Object.keys(out.localidad).length);
console.log('ba', JSON.stringify(Object.fromEntries(Object.entries(out.ba).map(([k, v]) => [k, v.n]))));
console.log('sin cruzar:', sin.length, '\n' + sin.slice(0, 60).join('\n'));
