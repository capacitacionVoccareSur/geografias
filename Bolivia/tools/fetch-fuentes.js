// Descarga las fuentes de Bolivia a tools/cache/ (no se publica). Lo que ya está no se vuelve a bajar.
//  - Ministerio de Planificación del Desarrollo vía OCHA (HDX, cod-ab-bol): departamentos y municipios, CC BY-IGO
//  - Wikipedia: tabla de municipios (código INE, nombre, provincia)
//  - Wikidata: población de cada municipio (Censo 2024, INE), CC0
//  - OpenStreetMap: ciudades y pueblos con su población (ODbL); barrios, macrodistritos, comunas y anillos en fetch-osm.js
//  - GeoNames BO: cabeceras que faltan en OpenStreetMap y altitud de las capitales, CC BY 4.0
//  - geoBoundaries ADM0: países vecinos
// Uso: node tools/fetch-fuentes.js && node tools/fetch-osm.js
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
  await intenta('Límites', async () => {
    await get('https://data.humdata.org/dataset/67333305-5479-4936-a7a3-1713ec3b7398/resource/c9a2f3aa-7228-4a79-9120-763bf9354a7a/download/bol_admin_boundaries.geojson.zip', 'adm.zip');
    if (!fs.existsSync(path.join(OUT, 'adm', 'bol_admin3.geojson'))) execFileSync('unzip', ['-o', '-q', path.join(OUT, 'adm.zip'), '-d', path.join(OUT, 'adm')]);
  });
  await intenta('Wikipedia', () => get('https://es.wikipedia.org/w/index.php?title=Anexo:Municipios_de_Bolivia&action=raw', 'w-municipios.txt'));
  // Q1062710 = municipio de Bolivia
  await intenta('Wikidata', async () => {
    await sparql('SELECT ?i (GROUP_CONCAT(DISTINCT ?l;separator="|") AS ?ls) (GROUP_CONCAT(DISTINCT ?pl;separator="|") AS ?ps) (SAMPLE(?c) AS ?co) WHERE { ?i wdt:P31 wd:Q1062710 . OPTIONAL { ?i rdfs:label ?l } OPTIONAL { ?i wdt:P131 ?p . ?p rdfs:label ?pl FILTER(lang(?pl)="es") } OPTIONAL { ?i wdt:P625 ?c } } GROUP BY ?i', 'wd1.json');
    await sparql('SELECT ?i ?pop ?d WHERE { ?i wdt:P31 wd:Q1062710 . ?i p:P1082 ?s . ?s ps:P1082 ?pop . ?s pq:P585 ?d }', 'wd2.json');
    await sparql('SELECT ?i ?t WHERE { ?i wdt:P31 wd:Q1062710 . ?a schema:about ?i ; schema:isPartOf <https://es.wikipedia.org/> ; schema:name ?t }', 'wd3.json');
  });
  await intenta('OpenStreetMap', () => get('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent('[out:json][timeout:60];area["ISO3166-1"="BO"][admin_level=2]->.a;node(area.a)[place~"^(city|town|village|suburb|quarter)$"];out;'), 'osm-places.json'));
  await intenta('GeoNames', async () => {
    await get('https://download.geonames.org/export/dump/BO.zip', 'BO.zip');
    if (!fs.existsSync(path.join(OUT, 'BO.txt'))) execFileSync('unzip', ['-o', '-q', path.join(OUT, 'BO.zip'), 'BO.txt', '-d', OUT]);
  });
  for (const iso of ['PER', 'BRA', 'PRY', 'ARG', 'CHL']) await intenta(iso, async () => {
    if (fs.existsSync(path.join(OUT, iso + '-ADM0.geojson'))) return console.log('ya está', iso);
    const m = await (await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${iso}/ADM0/`, { headers: UA })).json();
    await get(m.simplifiedGeometryGeoJSON, iso + '-ADM0.geojson');
  });
})();
