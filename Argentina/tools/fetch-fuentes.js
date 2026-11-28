// Descarga las fuentes que faltan para Argentina a tools/cache/:
//  - IGN: departamentos y partidos (WFS) y Georef (datos.gob.ar): nombres oficiales y localidades del INDEC
//  - GeoNames cities15000 (ciudades de más de 15 000 habitantes), CC BY 4.0
//  - OpenStreetMap: barrios de CABA, Córdoba y Rosario (límites administrativos)
// Uso: node tools/fetch-fuentes.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'cache');
const UA = { 'User-Agent': 'AtlasDeCampo-Educational/1.0' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

async function get(url, file, bin) {
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return console.log('ya está', path.basename(file));
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(180000) });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  fs.writeFileSync(file, bin ? Buffer.from(await r.arrayBuffer()) : await r.text());
  console.log('descargado', path.basename(file), fs.statSync(file).size);
}
async function overpass(id, q) {
  const file = path.join(OUT, `bar-${id}.json`);
  if (fs.existsSync(file) && fs.statSync(file).size > 5000) return console.log('ya está', id);
  for (let i = 0; i < 12; i++) {
    try {
      const r = await fetch(SERVERS[i % 3], { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(170000) });
      const j = JSON.parse(await r.text());
      fs.writeFileSync(file, JSON.stringify(j.elements));
      return console.log(id, j.elements.length, 'relaciones:', j.elements.map((e) => e.tags.name + '(' + e.tags.admin_level + ')').slice(0, 60).join(', '));
    } catch (e) { console.log(id, 'reintento', i + 1, String(e.message).slice(0, 40)); await sleep(5000); }
  }
}
(async () => {
  // partidos y departamentos oficiales: IGN (límites, resolución completa, ≈ 140 MB) y Georef (nombre y provincia de cada código)
  try {
    const wfs = 'https://wms.ign.gob.ar/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=ign:departamento&outputFormat=application/json';
    await get(wfs, path.join(OUT, 'ign-departamentos.json'));
  } catch (e) { console.log('IGN falló:', e.message); }
  try {
    fs.mkdirSync(path.join(OUT, 'georef'), { recursive: true });
    for (const f of ['departamentos', 'localidades']) await get(`https://infra.datos.gob.ar/georef/${f}.json`, path.join(OUT, 'georef', f + '.json'));
  } catch (e) { console.log('Georef falló:', e.message); }
  try {
    const zip = path.join(OUT, 'cities15000.zip');
    await get('https://download.geonames.org/export/dump/cities15000.zip', zip, true);
    if (!fs.existsSync(path.join(OUT, 'cities15000.txt'))) execFileSync('unzip', ['-o', '-q', zip, '-d', OUT]);
    console.log('cities15000 listo');
    const zip5 = path.join(OUT, 'cities5000.zip');
    await get('https://download.geonames.org/export/dump/cities5000.zip', zip5, true);
    if (!fs.existsSync(path.join(OUT, 'cities5000.txt'))) execFileSync('unzip', ['-o', '-q', zip5, '-d', OUT]);
    console.log('cities5000 listo');
  } catch (e) { console.log('GeoNames falló:', e.message); }
  const rel = (lv, b) => `[out:json][timeout:160];(rel["boundary"="administrative"]["admin_level"~"^(${lv})$"](${b}););out geom;`;
  await overpass('caba', rel('8|9|10', '-34.71,-58.54,-34.52,-58.33'));
  await overpass('rosario', rel('8|9|10', '-33.05,-60.79,-32.86,-60.60'));
  await overpass('cordoba', rel('8|9|10', '-31.53,-64.32,-31.30,-64.07'));
})();
