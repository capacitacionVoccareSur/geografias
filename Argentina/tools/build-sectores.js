// Construye js/sectores-data.js: zonas de Buenos Aires, Córdoba y Rosario con sus barrios más comunes,
// a partir de los límites de OpenStreetMap (tools/cache/bar-*.json) y la agrupación de tools/zonas-sectores.json.
//  - Buenos Aires: zonas por lista de barrios.
//  - Rosario: zonas = distritos municipales (el barrio va al distrito que contiene su centro).
//  - Córdoba: zona según la posición del barrio respecto de la plaza San Martín (centro, norte, este, sur, oeste).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const CFG = require('./zonas-sectores.json');
global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js', 'geo-data.js'), 'utf8').replace('window.EC_GEO', 'global.EC_GEO'));
const P = global.EC_GEO.proj.main;
const project = (lat, lon) => [Math.round((P.x0 + (lon - P.lonRef) * P.kx) * 10) / 10, Math.round((P.y0 + (P.latRef - lat) * P.k) * 10) / 10];
const unproject = (x, y) => [P.latRef - (y - P.y0) / P.k, P.lonRef + (x - P.x0) / P.kx];
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const files = {};
for (const c of Object.values(CFG)) files[c.file] = c.skip;
const POLYS = require('./lib/poligonos.js')(project, path.join(__dirname, 'cache'), files);

const out = [];
const report = [];
for (const [id, c] of Object.entries(CFG)) {
  const polys = POLYS[c.file] || [];
  // el de nivel más alto disponible entre 9 y 10 para cada nombre (barrios), nunca el 8 (municipios)
  const find = (name) => polys.filter((p) => norm(p.name) === norm(name) && p.level >= 9).sort((a, b) => a.level - b.level)[0];
  const zonas = c.zonas.map((z) => ({ name: z.name, color: z.color, sectores: [] }));
  const areas = [];
  const add = (zi, name, hit) => { if (areas.some((a) => a.id === hit.id)) return; areas.push({ id: hit.id, z: zi, name, d: hit.d }); zonas[zi].sectores.push({ id: hit.id, name, x: hit.cx, y: hit.cy }); };
  if (c.porDistrito) {
    const dist = c.zonas.map((z) => polys.find((p) => norm(p.name) === norm(z.name)));
    dist.forEach((d, i) => { if (!d) report.push(`${c.name}: sin límite para el ${c.zonas[i].name}`); });
    for (const name of c.sectores) {
      const hit = polys.filter((p) => norm(p.name) === norm(name) && p.level === 10)[0] || find(name);
      if (!hit) { report.push(`${c.name}: sin límite para «${name}»`); continue; }
      const zi = dist.findIndex((d) => d && POLYS.pip([hit.cx, hit.cy], d.rings));
      if (zi < 0) { report.push(`${c.name}: «${name}» fuera de los distritos`); continue; }
      add(zi, name, hit);
    }
  } else if (c.geo) {
    const [clat, clon] = c.geo.center;
    for (const name of c.sectores) {
      const hit = find(name);
      if (!hit) { report.push(`${c.name}: sin límite para «${name}»`); continue; }
      const [lat, lon] = unproject(hit.cx, hit.cy);
      const dy = (lat - clat) * 111.2, dx = (lon - clon) * 111.2 * Math.cos((clat * Math.PI) / 180);
      const dist = Math.hypot(dx, dy);
      if (dist > 14) { report.push(`${c.name}: «${name}» queda a ${dist.toFixed(0)} km, se omite`); continue; }
      const ang = (Math.atan2(dx, dy) * 180) / Math.PI; // 0 = norte, 90 = este
      const zname = dist <= c.geo.centroKm ? 'Centro' : ang >= -45 && ang < 45 ? 'Norte' : ang >= 45 && ang < 135 ? 'Este' : ang >= -135 && ang < -45 ? 'Oeste' : 'Sur';
      add(c.zonas.findIndex((z) => z.name === zname), name, hit);
    }
  } else {
    c.zonas.forEach((z, zi) => z.sectores.forEach((name) => { const hit = find(name); if (!hit) report.push(`${c.name}: sin límite para «${name}»`); else add(zi, name, hit); }));
  }
  out.push({ id, name: c.name, prov: c.prov, zonas, areas });
}
const js = `/* Generado por tools/build-sectores.js — no editar a mano.
   Zonas y barrios frecuentes. Límites: © colaboradores de OpenStreetMap (ODbL); referenciales, no oficiales. */
window.EC_SECTORES = ${JSON.stringify({ ciudades: out })};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'sectores-data.js'), js);
console.log(out.map((c) => `${c.name}: ${c.zonas.map((z) => z.name + ' ' + z.sectores.length).join(', ')}`).join('\n'));
console.log(Math.round(js.length / 1024), 'KB');
console.log(report.join('\n') || 'sin avisos');
