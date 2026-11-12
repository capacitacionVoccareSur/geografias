// Parroquias rurales alrededor de Quito (valles): admin_level 8. Uso: node tools/fetch-rurales.js → tools/cache/bar-quito-rural.json
const fs = require('fs'); const path = require('path');
const file = path.join(__dirname, 'cache', 'bar-quito-rural.json');
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const q = '[out:json][timeout:150];(rel["boundary"="administrative"]["admin_level"="8"](-0.42,-78.60,0.08,-78.25););out geom;';
(async () => {
  for (let i = 0; i < 12; i++) {
    try {
      const res = await fetch(SERVERS[i % 3], { method: 'POST', headers: { 'User-Agent': 'AtlasDeCampo-Educational/1.0', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(160000) });
      const j = JSON.parse(await res.text());
      fs.writeFileSync(file, JSON.stringify(j.elements)); console.log('rurales', j.elements.length, j.elements.map((e) => e.tags.name).join(', ')); return;
    } catch (e) { console.log('reintento', i + 1, String(e.message).slice(0, 40)); await new Promise((r) => setTimeout(r, 4000)); }
  }
})();
