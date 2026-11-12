// Construye js/sectores-data.js: zonas de Quito, Guayaquil y Cuenca (norte, centro, sur…) formadas por sus sectores más comunes,
// con los límites de parroquias y barrios de OpenStreetMap (tools/cache/bar-*.json) y la agrupación de tools/zonas-sectores.json.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const CFG = require('./zonas-sectores.json');
global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js', 'geo-data.js'), 'utf8').replace('window.EC_GEO', 'global.EC_GEO'));
const P = global.EC_GEO.proj.main;
const project = (lat, lon) => [Math.round((P.x0 + (lon - P.lonRef) * P.k) * 10) / 10, Math.round((P.y0 + (P.latRef - lat) * P.k) * 10) / 10];
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const POLYS = require('./lib/poligonos.js')(project, path.join(__dirname, 'cache'), { quito: 'Quito', 'quito-rural': 'Quito', guayaquil: 'Guayaquil', cuenca: 'Cuenca' });

const out = [];
const report = [];
for (const [id, c] of Object.entries(CFG)) {
  const polys = (POLYS[id] || []).concat(id === 'quito' ? POLYS['quito-rural'] || [] : []);
  const areas = [];
  const zonas = c.zonas.map((z, zi) => {
    const sectores = [];
    for (const name of z.sectores) {
      // si hay varios con el mismo nombre: primero la parroquia urbana (9), luego la rural (8), luego el barrio (10)
      const hit = polys.filter((p) => norm(p.name) === norm(name)).sort((a, b) => [9, 8, 10].indexOf(a.level) - [9, 8, 10].indexOf(b.level))[0];
      if (!hit) { report.push(`${c.name}: sin límite para «${name}»`); continue; }
      if (areas.some((a) => a.id === hit.id)) continue;
      areas.push({ id: hit.id, z: zi, name, d: hit.d });
      sectores.push({ id: hit.id, name, x: hit.cx, y: hit.cy });
    }
    return { name: z.name, color: z.color, sectores };
  });
  out.push({ id, name: c.name, prov: c.prov, zonas, areas });
}
const js = `/* Generado por tools/build-sectores.js — no editar a mano.
   Zonas y sectores frecuentes. Límites: © colaboradores de OpenStreetMap (ODbL); referenciales, no oficiales. */
window.EC_SECTORES = ${JSON.stringify({ ciudades: out })};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'sectores-data.js'), js);
console.log(out.map((c) => `${c.name}: ${c.zonas.map((z) => z.name + ' ' + z.sectores.length).join(', ')}`).join('\n'));
console.log(Math.round(js.length / 1024), 'KB');
console.log(report.join('\n') || 'sin avisos');
