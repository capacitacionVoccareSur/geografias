// Prueba de flujos (smoke test): node tools/serve.js 5194 &  PORT=5194 node tools/flow.js
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = process.env.PORT || 5194;
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('requestfailed', (r) => errs.push('fallo de red: ' + r.url()));
  await p.setViewport({ width: 1440, height: 900 });
  const go = async (h) => { await p.goto(`http://localhost:${PORT}/` + h, { waitUntil: 'load' }); await sleep(900); };
  const ok = (c, m) => { if (!c) errs.push('FALLO: ' + m); };
  const n = async (s) => (await p.$$(s)).length;
  const txt = (s) => p.$eval(s, (e) => e.textContent).catch(() => '');
  const clic = (s) => p.$eval(s, (e) => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  const buscar = async (t) => { await p.$eval('#q', (e) => (e.value = '')); await p.type('#q', t); await sleep(250); return txt('#list li:first-child'); };

  await go('#/');
  ok((await n('.nav a')) === 2, 'menú: Mapa y Montevideo');
  ok((await n('.fill')) === 19, 'inicio dibuja 19 departamentos');

  // mapa único: país → departamento → localidad o barrio, sin cambiar de página
  await go('#/mapa');
  ok((await n('#list button[data-id]')) === 19, '19 departamentos en la lista');
  await p.evaluate(() => { window.__misma = true; });
  await clic('.hit[data-id="canelones"]'); await sleep(1100);
  ok((await txt('#detail h2')) === 'Canelones', 'clic en Canelones: ficha del departamento');
  const nl = await p.evaluate(() => window.EC_LOCALIDADES.filter((l) => l.prov === 'canelones').length);
  ok((await n('.ref')) === nl && (await n('#list button')) === nl, 'Canelones: todas sus localidades en mapa y lista');
  await clic('.ref[data-id="ciudad-de-la-costa"]'); await sleep(1100);
  ok((await txt('#detail h2')) === 'Ciudad de la Costa', 'clic en el punto: ficha de la localidad');
  ok(/Uruguay.*Canelones.*Ciudad de la Costa/.test(await txt('#crumbs')), 'ruta de tres niveles');
  await p.goBack(); await sleep(1000); ok((await txt('#detail .aka')) === 'Departamento', 'atrás sube al departamento');
  await p.click('#crumbs a'); await sleep(1100); ok(!(await p.$('#mapa.has-detail')), 'la ruta vuelve al país');
  await clic('.hit[data-id="montevideo"]'); await sleep(1100);
  ok((await n('.area')) === 62 && (await n('#list button')) === 62, 'Montevideo: 62 barrios');
  await clic('.area[data-id="pocitos"]'); await sleep(1000);
  ok((await txt('#detail h2')) === 'Pocitos', 'clic en Pocitos: ficha del barrio');
  await clic('.hit[data-id="salto"]'); await sleep(1000);
  ok((await n('.area')) === 0 && /Salto/.test(await txt('#detail h2')), 'de Montevideo a Salto: se quitan los barrios');
  ok(await p.evaluate(() => window.__misma === true), 'todo en la misma página (sin recargar)');

  // buscador
  ok(/Ciudad de la Costa.*Solymar.*Canelones/.test(await buscar('solymar')), 'busca Solymar → Ciudad de la Costa');
  ok(/Paysandú/.test(await buscar('paysandu')), 'busca sin tildes');
  ok(/Goes/.test(await buscar('goes')), 'busca Goes → Villa Muñoz');
  ok(/La Paloma/.test(await buscar('la paloma')) && (await n('#list button')) >= 2, 'La Paloma: localidad y barrio');
  await go('#/mapa/rocha/la-paloma'); ok(/Barrio de Montevideo/.test(await txt('#detail')), 'La Paloma avisa el nombre repetido');

  // datos: cada localidad con código del INE cae en el departamento que dice su código
  const mal = await p.evaluate(() => {
    const D = { '02': 'artigas', '03': 'canelones', '04': 'cerro-largo', '05': 'colonia', '06': 'durazno', '07': 'flores', '08': 'florida', '09': 'lavalleja', 10: 'maldonado', 11: 'paysandu', 12: 'rio-negro', 13: 'rivera', 14: 'rocha', 15: 'salto', 16: 'san-jose', 17: 'soriano', 18: 'tacuarembo', 19: 'treinta-y-tres' };
    return window.EC_LOCALIDADES.filter((l) => l.cod && D[l.cod.slice(0, 2)] !== l.prov).map((l) => l.name + ' ' + l.cod + ' en ' + l.prov);
  });
  ok(!mal.length, 'departamento distinto al del código INE: ' + mal.join('; '));
  ok(await p.evaluate(() => window.EC_GUIA.ciudades.every((c) => window.EC_LOCALIDADES.some((l) => l.name === c.name && l.prov === c.prov))), 'cada nota de la guía tiene su localidad');
  ok(await p.evaluate(() => window.EC.PROV_IDS.every((id) => window.EC_LOCALIDADES.some((l) => l.prov === id && l.name === window.EC.PROVS[id].capital))), 'cada capital está en las localidades');

  await go('#/montevideo'); await sleep(500);
  ok((await n('#ba3 .ba3-btn')) === 9, 'Montevideo: todo y 8 municipios');
  await p.click('#ba3 .ba3-btn:nth-child(3)'); await sleep(900);
  ok((await n('.area.in-sel')) === 5 && /Pocitos/.test(await txt('#info')), 'Municipio CH: 5 barrios iluminados');
  await clic('.area[data-id="cerro"]'); await sleep(900);
  ok((await txt('#ver a')) === 'Ficha de Cerro', 'tocar el Cerro cambia de municipio y ofrece su ficha');

  await p.setViewport({ width: 390, height: 844 });
  for (const h of ['#/', '#/mapa/canelones', '#/montevideo']) { await go(h); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'teléfono sin corrimiento lateral: ' + h); }
  console.log(errs.length ? errs.join('\n') : 'sin errores');
  await b.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
