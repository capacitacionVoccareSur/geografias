// Lee la tabla de Wikipedia «Anexo:Comunas de Chile» (tools/cache/w-comunas.txt) → tools/data/comunas.json
// Por comuna: CUT, nombre, provincia, región, superficie (km²), población (Censo 2024), latitud y longitud.
const fs = require('fs');
const path = require('path');
const txt = fs.readFileSync(path.join(__dirname, 'cache', 'w-comunas.txt'), 'utf8');
const dms = (s) => { const m = s.match(/(-?)\s*(\d+)°\s*(\d+)'\s*([\d.]+)"/); if (!m) return null; const v = +m[2] + m[3] / 60 + m[4] / 3600; return +(m[1] ? -v : v).toFixed(4); };
const link = (s) => { const m = s.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/); return m ? (m[2] || m[1]).trim() : s.replace(/'''/g, '').trim(); };
const out = [];
for (const row of txt.split(/\n\|-/)) {
  const cut = (row.match(/<code>(\d{5})<\/code>/) || [])[1];
  if (!cut) continue;
  // celdas: «||» o salto de línea con «|» (en Ñuble el nombre va en otra línea)
  const cells = row.slice(row.indexOf('</code>') + 7).split(/\|\||\n\|/).map((c) => c.trim()).filter(Boolean);
  const name = link(cells[0]);
  const prov = link(cells[2]);
  const reg = ((cells[3].match(/nombre=([^}|]+)/) || cells[3].match(/[Bb]andera2\|([^}|]+)/) || [])[1] || '').trim();
  const sv = (c) => +(c.match(/data-sort-value=\s*([\d.]+)/) || [])[1];
  const area = sv(cells[4]);
  const pop = +cells[5].split('|').pop().replace(/\D/g, '');
  const ll = cells.slice(-2).map((l) => dms(l));
  out.push({ cut, name, prov, reg, area, pop, lat: ll[0], lon: ll[1] });
}
fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'data', 'comunas.json'), '[\n' + out.map((c) => JSON.stringify(c)).join(',\n') + '\n]\n');
const regs = {}; out.forEach((c) => (regs[c.reg] = (regs[c.reg] || 0) + 1));
console.log(out.length, 'comunas;', Object.keys(regs).length, 'regiones', JSON.stringify(regs));
console.log('población total', out.reduce((a, c) => a + c.pop, 0), '| sin coordenadas:', out.filter((c) => c.lat == null || c.lon == null).map((c) => c.name).join(', ') || 'ninguna');
console.log(out.filter((c) => /^(Santiago|Antártica|Puente Alto|Arica|Chillán)$/.test(c.name)));
