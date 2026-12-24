// Descarga de OpenStreetMap (Overpass) lo que usa la sección Ciudades. Reintenta con pausas: los servidores suelen estar cargados.
//   osm-anillos.json  calles principales de Santa Cruz de la Sierra (los anillos y las radiales)
//   osm-barrios.json  barrios y zonas de Santa Cruz, La Paz, El Alto y Cochabamba
//   osm-sub.json      macrodistritos de La Paz y comunas de Cochabamba
// Uso: node tools/fetch-osm.js
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'cache');
const UA = 'GeografiasPorPais-Educational/1.0';
const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const SC = '-17.92,-63.30,-17.62,-63.02', LP = '-16.68,-68.35,-16.40,-67.98', CB = '-17.55,-66.35,-17.28,-66.02';
const barrios = (caja) => `[out:json][timeout:40];nwr[place~"^(suburb|quarter|neighbourhood)$"][name](${caja});out center tags;`;
const Q = {
  'osm-anillos.json': `[out:json][timeout:40];way[highway~"^(motorway|trunk|primary|secondary|tertiary)$"][name](${SC});out geom tags;`,
  'osm-barrios-sc.json': barrios(SC), 'osm-barrios-lp.json': barrios(LP), 'osm-barrios-cb.json': barrios(CB),
  'osm-distritos-lp.json': `[out:json][timeout:40];(rel[name~"^Distrito"](${LP});way[name~"^Distrito"](${LP}););out geom tags;`,
  'osm-sub.json': `[out:json][timeout:60];(rel[boundary=administrative][admin_level=9](${LP});rel[boundary=administrative][admin_level=9](${CB}););out geom;`,
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [f, q] of Object.entries(Q)) {
    const file = path.join(OUT, f);
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8').startsWith('{')) { console.log('ya está', f); continue; }
    let listo = false;
    for (let i = 0; i < 12 && !listo; i++) {
      try {
        const r = await fetch(HOSTS[i % HOSTS.length] + '?data=' + encodeURIComponent(q), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
        const t = await r.text();
        if (r.ok && t.startsWith('{')) { const j = JSON.parse(t); if (j.elements.length) { fs.writeFileSync(file, t); console.log(f, j.elements.length); listo = true; } }
      } catch (e) { /* se reintenta */ }
      if (!listo) await sleep(8000);
    }
    if (!listo) console.log('no se pudo', f);
  }
})();
