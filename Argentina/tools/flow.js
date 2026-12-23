// Prueba de flujos (smoke test): node tools/serve.js 5192 &  node tools/flow.js
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = process.env.PORT || 5192;
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('requestfailed', (r) => errs.push('fallo de red: ' + r.url()));
  await p.setViewport({ width: 1440, height: 900 });
  const go = async (h) => { await p.goto(`http://localhost:${PORT}/` + h, { waitUntil: 'load' }); await sleep(1200); };
  const ok = (c, m) => { if (!c) errs.push('FALLO: ' + m); };
  await go('#/');
  ok((await p.$$('.nav a')).length === 2, 'menú: Mapa y Buenos Aires');
  ok(!!(await p.$('#division')), 'inicio explica departamento y barrio');
  // mapa único: país → provincia → partido → localidad, sin cambiar de página
  const h2 = () => p.$eval('#detail h2', (e) => e.textContent).catch(() => '');
  const clickMap = (sel) => p.$eval(sel, (e) => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await go('#/mapa');
  ok((await p.$$('#list button[data-id]')).length === 24, '24 jurisdicciones');
  ok((await p.$$eval('.fill[data-pc]', (f) => new Set(f.map((x) => x.dataset.pc)).size)) >= 4, 'un color por provincia');
  await p.evaluate(() => (window.__mismaPagina = true));
  await clickMap('.hit[data-id="cordoba"]'); await sleep(1500);
  ok((await h2()) === 'Córdoba', 'clic en Córdoba: ficha de Córdoba');
  const nd = (await p.$$('.area')).length; ok(nd === 26, 'Córdoba dibuja sus 26 departamentos (IGN; hay ' + nd + ')');
  // datos contra el IGN/INDEC: departamentos por provincia y casos que antes estaban mal asignados
  const chk = await p.evaluate(() => {
    const c = {}; window.EC_PARTIDOS.forEach((d) => (c[d.prov] = (c[d.prov] || 0) + 1));
    const L = (n) => window.EC_LOCALIDADES.find((l) => l.name === n) || {};
    return { c, taco: L('Taco Pozo').partido, patagones: L('Carmen de Patagones').partido, totoral: L('Villa del Totoral').partido };
  });
  const IGN = { 'buenos-aires': 135, caba: 48, catamarca: 16, chaco: 25, chubut: 15, cordoba: 26, corrientes: 25, 'entre-rios': 17, formosa: 9, jujuy: 16, 'la-pampa': 22, 'la-rioja': 18, mendoza: 18, misiones: 17, neuquen: 16, 'rio-negro': 13, salta: 23, 'san-juan': 19, 'san-luis': 9, 'santa-cruz': 7, 'santa-fe': 19, 'santiago-del-estero': 27, 'tierra-del-fuego': 4, tucuman: 17 };
  Object.entries(IGN).forEach(([k, v]) => ok(chk.c[k] === v, k + ': ' + v + ' según el IGN (hay ' + chk.c[k] + ')'));
  ok(chk.taco === 'chaco--almirante-brown', 'Taco Pozo está en Almirante Brown, Chaco');
  ok(chk.patagones === 'buenos-aires--patagones', 'Carmen de Patagones está en Patagones, Buenos Aires');
  ok(chk.totoral === 'cordoba--totoral', 'Villa del Totoral está en Totoral');
  await clickMap('.area[data-id="cordoba--punilla"]'); await sleep(1000);
  ok((await h2()) === 'Punilla', 'clic en Punilla: ficha del departamento');
  ok((await p.$$('.ref')).length >= 1, 'Punilla muestra sus localidades');
  await clickMap('.ref[data-id="villa-carlos-paz"]'); await sleep(1000);
  ok((await h2()) === 'Villa Carlos Paz', 'clic en Villa Carlos Paz: ficha de la localidad');
  ok(/Córdoba.*Punilla.*Villa Carlos Paz/.test(await p.$eval('#crumbs', (e) => e.textContent)), 'ruta Argentina › Córdoba › Punilla › Villa Carlos Paz');
  await p.goBack(); await sleep(1000); ok((await h2()) === 'Punilla', 'atrás sube a Punilla');
  await p.click('#crumbs a'); await sleep(1000); ok(!(await p.$('#mapa.has-detail')), 'la ruta vuelve al país');
  ok(await p.evaluate(() => window.__mismaPagina === true), 'todo en la misma página (sin recargar)');
  await go('#/mapa/buenos-aires'); await sleep(800);
  const np = (await p.$$('#list button')).length; ok(np === 135, 'Buenos Aires debe tener 135 partidos (hay ' + np + ')');
  ok((await p.$$('.area')).length === 135, 'el mapa dibuja los partidos');
  await p.type('#q', 'matanza'); await sleep(300); await p.click('#list button'); await sleep(900);
  ok(/La Matanza/.test(await h2()), 'busca y abre La Matanza');
  await go('#/mapa/caba'); await sleep(800); ok((await p.$$('#list button')).length === 48, 'Capital: 48 barrios');
  ok((await p.$$('.area.zarea')).length >= 40, 'Capital: barrios pintados por zona');
  await go('#/mapa'); await p.type('#q', 'quilmes'); await sleep(400); ok((await p.$$('#list button')).length >= 2, 'busca Quilmes (partido y localidad)');
  const n = (await p.$$('#list button')).length;
  await go('#/mapa/santa-fe/santa-fe--rosario/rosario'); await sleep(600);
  ok((await p.$$('.area.zarea')).length >= 20, 'Rosario: barrios por zona en el mapa');
  await p.click('#detail [data-sec]'); await sleep(700); ok(!!(await p.$('.area.zarea.is-sel')), 'resalta el barrio');
  // direcciones viejas
  for (const [from, to] of [['#/provincias/cordoba', '#/mapa/cordoba'], ['#/partidos/buenos-aires/buenos-aires--la-matanza', '#/mapa/buenos-aires/buenos-aires--la-matanza'], ['#/localidades/rosario', '#/mapa/santa-fe/santa-fe--rosario/rosario'], ['#/barrios/cordoba', '#/mapa/cordoba/cordoba--capital/cordoba']]) {
    await go(from); const h = await p.evaluate(() => location.hash); ok(h === to, from + ' → ' + to + ' (llegó a ' + h + ')');
  }
  await go('#/buenos-aires'); await sleep(2500);
  ok((await p.$$('#ba3 .ba3-btn')).length === 6, 'Buenos Aires: Capital, GBA, 3 zonas e interior');
  await p.click('#ba3 .ba3-btn:nth-child(4)'); await sleep(900);
  ok(/Zona Oeste/.test(await p.$eval('#info', (e) => e.textContent)), 'al elegir Zona Oeste se muestra su información');
  ok((await p.$$('.area.zarea.in-sel')).length >= 8, 'la Zona Oeste se ilumina en el mapa');
  ok((await p.$$('.area.zarea')).length > 150, 'Buenos Aires: dibuja barrios y partidos');
  console.log('resultados para «quilmes»:', n);
  console.log(errs.length ? errs.join('\n') : 'sin errores');
  await b.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
