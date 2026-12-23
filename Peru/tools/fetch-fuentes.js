// Descarga las fuentes del Perú a tools/cache/ (no se publica):
//  - IGN vía OCHA (HDX, cod-ab-per): departamentos, provincias y distritos, CC BY-IGO
//  - Wikidata: nombres con tildes, posición y población (Censo 2025, INEI) de cada distrito, CC0
//  - GeoNames PE: nombre y código de cada distrito; posición de las capitales, CC BY 4.0
//  - catálogo de UBIGEO (INEI/RENIEC) recopilado por jmcastagnetto: capital de cada distrito y distritos nuevos
//  - Wikipedia: tabla de provincias (tildes)
//  - geoBoundaries ADM0: países vecinos
// Uso: node tools/fetch-fuentes.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'cache');
const UA = { 'User-Agent': 'GeografiasPorPais-Educational/1.0' };

async function get(url, name, headers = {}) {
  const file = path.join(OUT, name);
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return console.log('ya está', name);
  const r = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  console.log('descargado', name, fs.statSync(file).size);
}
const sparql = (q, name) => get('https://query.wikidata.org/sparql?query=' + encodeURIComponent(q), name, { Accept: 'application/json' });
const intenta = async (que, fn) => { try { await fn(); } catch (e) { console.log(que + ' falló:', e.message); } };

(async () => {
  fs.mkdirSync(path.join(OUT, 'adm'), { recursive: true });
  await intenta('IGN/OCHA', async () => {
    await get('https://data.humdata.org/dataset/54fc7f4d-f4c0-4892-91f6-2fe7c1ecf363/resource/760d9671-f602-4e77-86ae-7c05ebb1d86b/download/per_admin_boundaries.geojson.zip', 'adm.zip');
    if (!fs.existsSync(path.join(OUT, 'adm', 'per_admin3.geojson'))) execFileSync('unzip', ['-o', '-q', path.join(OUT, 'adm.zip'), '-d', path.join(OUT, 'adm')]);
  });
  // Q2179958 = distrito del Perú
  await intenta('Wikidata', async () => {
    await sparql('SELECT ?i ?l ?pl WHERE { ?i wdt:P31 wd:Q2179958 . ?i rdfs:label ?l FILTER(lang(?l)="es") OPTIONAL { ?i wdt:P131 ?p . ?p rdfs:label ?pl FILTER(lang(?pl)="es") } }', 'wd1.json');
    await sparql('SELECT ?i ?pop ?d WHERE { ?i wdt:P31 wd:Q2179958 . ?i p:P1082 ?s . ?s ps:P1082 ?pop . ?s pq:P585 ?d }', 'wd2.json');
    await sparql('SELECT ?i ?c ?a WHERE { ?i wdt:P31 wd:Q2179958 . OPTIONAL { ?i wdt:P625 ?c } OPTIONAL { ?i wdt:P1566 ?a } }', 'wd3.json');
  });
  await intenta('GeoNames', async () => {
    await get('https://download.geonames.org/export/dump/PE.zip', 'PE.zip');
    if (!fs.existsSync(path.join(OUT, 'PE.txt'))) execFileSync('unzip', ['-o', '-q', path.join(OUT, 'PE.zip'), 'PE.txt', '-d', OUT]);
  });
  await intenta('UBIGEO', () => get('https://raw.githubusercontent.com/jmcastagnetto/ubigeo-peru-aumentado/main/ubigeo_distrito.csv', 'ubigeo_distrito.csv'));
  await intenta('Wikipedia', () => get('https://es.wikipedia.org/w/index.php?title=Anexo:Provincias_del_Per%C3%BA&action=raw', 'w-provincias.txt'));
  for (const iso of ['ECU', 'COL', 'BRA', 'BOL', 'CHL', 'VEN', 'PRY']) await intenta(iso, async () => {
    if (fs.existsSync(path.join(OUT, iso + '-ADM0.geojson'))) return console.log('ya está', iso);
    const m = await (await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${iso}/ADM0/`, { headers: UA })).json();
    await get(m.simplifiedGeometryGeoJSON, iso + '-ADM0.geojson');
  });
})();
