// Descarga las fuentes de Chile a tools/cache/:
//  - BCN vía geoBoundaries: regiones (ADM1), provincias (ADM2) y comunas (ADM3), resolución completa (≈ 350 MB en total)
//  - geoBoundaries ADM0 de los países vecinos (Perú, Bolivia, Argentina, Paraguay, Brasil, Uruguay)
//  - Wikipedia, «Anexo:Comunas de Chile»: CUT, nombre, provincia, región y población (Censo 2024) de las 346 comunas
//  - GeoNames cities5000 (ciudades de más de 5 000 habitantes), CC BY 4.0
// Uso: node tools/fetch-fuentes.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'cache');
const UA = { 'User-Agent': 'AtlasDeCampo-Educational/1.0' };

async function get(url, file, bin) {
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return console.log('ya está', path.basename(file));
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(600000) });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  fs.writeFileSync(file, bin ? Buffer.from(await r.arrayBuffer()) : await r.text());
  console.log('descargado', path.basename(file), fs.statSync(file).size);
}
// geoBoundaries publica la dirección del archivo en su API
async function gb(iso, level) {
  const file = path.join(OUT, `${iso}-${level}.geojson`);
  if (fs.existsSync(file)) return console.log('ya está', path.basename(file));
  const meta = await (await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${iso}/${level}/`, { headers: UA })).json();
  await get(meta.gjDownloadURL, file);
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  try { for (const lv of ['ADM0', 'ADM1', 'ADM2', 'ADM3']) await gb('CHL', lv); } catch (e) { console.log('BCN/geoBoundaries falló:', e.message); }
  try { for (const iso of ['PER', 'BOL', 'ARG', 'PRY', 'BRA', 'URY']) await gb(iso, 'ADM0'); } catch (e) { console.log('vecinos falló:', e.message); }
  try { await get('https://es.wikipedia.org/w/index.php?title=Anexo:Comunas_de_Chile&action=raw', path.join(OUT, 'w-comunas.txt')); } catch (e) { console.log('Wikipedia falló:', e.message); }
  try {
    const zip5 = path.join(OUT, 'cities5000.zip');
    await get('https://download.geonames.org/export/dump/cities5000.zip', zip5, true);
    if (!fs.existsSync(path.join(OUT, 'cities5000.txt'))) execFileSync('unzip', ['-o', '-q', zip5, '-d', OUT]);
    console.log('cities5000 listo');
  } catch (e) { console.log('GeoNames falló:', e.message); }
})();
