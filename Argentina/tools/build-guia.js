// Construye js/guia-data.js: ciudades principales de la Argentina con su provincia y su departamento o partido.
// Ciudades: GeoNames cities15000 (CC BY 4.0): las 24 capitales y las más pobladas fuera del Gran Buenos Aires.
// Departamento o partido: geoBoundaries ADM2 (punto en polígono). Provincia: polígonos de js/geo-data.js no sirven
// para esto (están proyectados), así que se usa el código de provincia de GeoNames.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js', 'geo-data.js'), 'utf8').replace('window.EC_GEO', 'global.EC_GEO'));
const G = global.EC_GEO, P = G.proj.main;
const project = (lat, lon) => [Math.round((P.x0 + (lon - P.lonRef) * P.kx) * 10) / 10, Math.round((P.y0 + (P.latRef - lat) * P.k) * 10) / 10];
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const km = (a, b, c, d) => Math.hypot((a - c) * 111.2, (b - d) * 111.2 * Math.cos((a * Math.PI) / 180));

// código admin1 de GeoNames → id de provincia
const ADM1 = { '01': 'buenos-aires', '02': 'catamarca', '03': 'chaco', '04': 'chubut', '05': 'cordoba', '06': 'corrientes', '07': 'caba', '08': 'entre-rios', '09': 'formosa', '10': 'jujuy', '11': 'la-pampa', '12': 'la-rioja', '13': 'mendoza', '14': 'misiones', '15': 'neuquen', '16': 'rio-negro', '17': 'salta', '18': 'san-juan', '19': 'san-luis', '20': 'santa-cruz', '21': 'santa-fe', '22': 'santiago-del-estero', '23': 'tierra-del-fuego', '24': 'tucuman' };
const rows = fs.readFileSync(path.join(__dirname, 'cache', 'cities15000.txt'), 'utf8').split('\n').map((l) => l.split('\t')).filter((f) => f[8] === 'AR');
const all = rows.map((f) => ({ name: f[1], lat: +f[4], lon: +f[5], code: f[7], prov: ADM1[f[10]], pop: +f[14], alt: f[15] ? +f[15] : f[16] ? +f[16] : null })).filter((c) => c.prov);

// capitales: las de geo-data (nombre y coordenadas revisados)
const caps = G.places.filter((p) => p.capital);
const CAP_NAME = { catamarca: 'San Fernando del Valle de Catamarca', jujuy: 'San Salvador de Jujuy', tucuman: 'San Miguel de Tucumán' };
const sel = [];
for (const c of caps) {
  const g = all.filter((x) => x.prov === c.province).sort((a, b) => km(a.lat, a.lon, c.lat, c.lon) - km(b.lat, b.lon, c.lat, c.lon))[0];
  const FIX = { mendoza: [-32.8895, -68.8458] }; // plaza Independencia (el punto de origen cae en Guaymallén)
  const [la, lo] = FIX[c.province] || [c.lat, c.lon];
  sel.push({ name: CAP_NAME[c.province] || c.name, prov: c.province, lat: la, lon: lo, pop: g && km(g.lat, g.lon, c.lat, c.lon) < 8 ? g.pop : null, alt: c.alt, capital: true });
}
// las más pobladas fuera del Gran Buenos Aires (radio de 45 km del Obelisco)
const BA = [-34.6037, -58.3816];
// datos de GeoNames que no corresponden (población de otro lugar homónimo o del partido entero)
const EXCLUIR = new Set(['ituzaingo', 'mar del tuyu', 'san vicente']);
const others = all.filter((c) => !EXCLUIR.has(norm(c.name)) && km(c.lat, c.lon, BA[0], BA[1]) > 45 && !sel.some((s) => km(s.lat, s.lon, c.lat, c.lon) < 8)).sort((a, b) => b.pop - a.pop);
const seen = new Set();
for (const c of others) {
  if (sel.length >= 50) break;
  if (seen.has(norm(c.name))) continue;
  seen.add(norm(c.name));
  sel.push({ ...c, capital: false });
}

// departamento / partido por punto en polígono (geoBoundaries ADM2)
const adm2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'ARG-ADM2.geojson'), 'utf8')).features.map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  polys.forEach((p) => p[0].forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
  return { name: f.properties.shapeName, polys, bb: [x0, y0, x1, y1] };
});
const inRing = (pt, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) ins = !ins; } return ins; };
const inPoly = (pt, p) => inRing(pt, p[0]) && !p.slice(1).some((h) => inRing(pt, h));
const report = [];
for (const c of sel) {
  const pt = [c.lon, c.lat];
  const hit = adm2.find((d) => pt[0] >= d.bb[0] && pt[0] <= d.bb[2] && pt[1] >= d.bb[1] && pt[1] <= d.bb[3] && d.polys.some((p) => inPoly(pt, p)));
  c.depto = c.prov === 'caba' ? '15 comunas' : hit ? hit.name : null;
  if (!hit && c.prov !== 'caba') report.push('sin departamento: ' + c.name);
}
// nombres con que se pide la ciudad cuando difiere del oficial, y notas útiles
const EXTRA = {
  'Buenos Aires': { aka: 'CABA, Capital Federal', nota: 'No es la provincia de Buenos Aires: la Ciudad es una jurisdicción aparte. Los partidos del conurbano (La Matanza, Quilmes, Lomas de Zamora…) son de la provincia.' },
  'San Fernando del Valle de Catamarca': { aka: 'Catamarca' },
  'San Salvador de Jujuy': { aka: 'Jujuy' },
  'San Miguel de Tucumán': { aka: 'Tucumán' },
  'San Carlos de Bariloche': { aka: 'Bariloche' },
  'Resistencia': { nota: 'Frente a Corrientes, del otro lado del río Paraná (puente General Belgrano). Son dos provincias distintas.' },
  'La Plata': { nota: 'Capital de la provincia de Buenos Aires, a unos 55 km de la Ciudad de Buenos Aires.' },
};
const out = sel.map((c) => {
  const [x, y] = project(c.lat, c.lon);
  const id = norm(c.name).replace(/ /g, '-');
  return { id, name: c.name, prov: c.prov, depto: c.depto, capital: c.capital, pop: c.pop, alt: c.alt, lat: +c.lat.toFixed(4), lon: +c.lon.toFixed(4), x, y, ...(EXTRA[c.name] || {}) };
});
const js = `/* Generado por tools/build-guia.js — no editar a mano.
   Ciudades: GeoNames (CC BY 4.0); población aproximada, solo para ordenar. Departamentos y partidos: geoBoundaries. */
window.EC_GUIA = ${JSON.stringify({ ciudades: out })};
`;
fs.writeFileSync(path.join(ROOT, 'js', 'guia-data.js'), js);
console.log(out.length, 'ciudades', Math.round(js.length / 1024), 'KB');
console.log(out.map((c) => `${c.name} (${c.prov}, ${c.depto}, ${c.pop})`).join('\n'));
console.log(report.join('\n') || 'sin avisos');
