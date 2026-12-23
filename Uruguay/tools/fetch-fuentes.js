// Descarga las fuentes de Uruguay a tools/cache/ (lo que ya está no se vuelve a bajar).
// Uso: node tools/fetch-fuentes.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'cache');
const UA = { 'User-Agent': 'GeografiasPorPais-Educational/1.0' };

async function get(file, url, opts = {}) {
  const f = path.join(OUT, file);
  if (fs.existsSync(f) && fs.statSync(f).size > 1000) return console.log('ya está', file);
  const r = await fetch(url, { ...opts, headers: { ...UA, ...opts.headers }, signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error(file + ': HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  // los servidores de mapas a veces responden 200 con una página de error
  if (/json$/.test(file)) JSON.parse(buf.toString('utf8'));
  fs.writeFileSync(f, buf);
  console.log('descargado', file, buf.length);
}
// geoBoundaries publica la dirección del archivo en su API
async function gb(iso, nivel) {
  const meta = await (await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${iso}/${nivel}/`, { headers: UA })).json();
  await get(`${iso}-${nivel}.geojson`, meta.gjDownloadURL);
}
const IM = 'https://montevideo.gub.uy/app/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&typeName=mapstore-tematicas:';
const LOCALIDADES = '[out:json][timeout:90];area["ISO3166-1"="UY"][admin_level=2]->.a;nwr(area.a)["place"~"^(city|town|village|hamlet)$"]["name"];out tags center;';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tareas = [
    gb('URY', 'ADM1'), gb('ARG', 'ADM0'), gb('BRA', 'ADM0'), gb('PRY', 'ADM0'),
    get('im-barrios.json', IM + 'zon_v_sig_barrios'),
    get('im-municipios.json', IM + 'zon_v_sig_municipios'),
    // si este servidor está ocupado, sirve cualquier otra instancia de Overpass
    get('osm-localidades.json', 'https://overpass.kumi.systems/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: LOCALIDADES }) }),
    get('UY.zip', 'https://download.geonames.org/export/dump/UY.zip').then(() => { if (!fs.existsSync(path.join(OUT, 'UY.txt'))) execFileSync('unzip', ['-o', '-q', path.join(OUT, 'UY.zip'), 'UY.txt', '-d', OUT]); }),
  ];
  for (const r of await Promise.allSettled(tareas)) if (r.status === 'rejected') { console.error('falló:', r.reason.message); process.exitCode = 1; }
})();
