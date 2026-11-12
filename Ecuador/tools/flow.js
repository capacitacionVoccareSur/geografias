// Prueba de flujos (smoke test): node tools/serve.js 5191 &  node tools/flow.js
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('requestfailed', (r) => errs.push('fallo de red: ' + r.url()));
  await p.setViewport({ width: 1440, height: 900 });
  const go = async (h) => { await p.goto('http://localhost:5191/' + h, { waitUntil: 'load' }); await sleep(1200); };
  const ok = (cond, msg) => { if (!cond) errs.push('FALLO: ' + msg); };

  await go('#/');
  ok((await p.$$('.nav a')).length === 3, 'el menú debe tener exactamente 3 secciones');
  ok((await p.$$('.route li')).length === 3, 'el inicio debe listar 3 pasos');

  await go('#/provincias');
  ok((await p.$$('#plist button')).length === 24, 'deben listarse 24 provincias');
  await p.type('#q', 'azuay'); await sleep(300);
  await p.click('#plist button'); await sleep(1200);
  ok((await p.$eval('#detail h2', (e) => e.textContent)) === 'Azuay', 'debe abrir la ficha de Azuay');
  await go('#/provincias/pichincha');
  console.log('provincia:', await p.$eval('#detail h2', (e) => e.textContent), '| ciudades:', await p.$$eval('#detail .rowlink', (r) => r.length));

  await go('#/ciudades');
  const nCities = (await p.$$('#clist button')).length;
  ok(nCities >= 20, 'deben listarse las ciudades frecuentes');
  await go('#/ciudades/guayaquil');
  ok((await p.$eval('#detail h2', (e) => e.textContent)) === 'Guayaquil', 'debe abrir Guayaquil');
  await go('#/ciudades/el-coca'); ok((await p.$eval('#detail h2', (e) => e.textContent)) === 'El Coca', 'El Coca debe existir con ese nombre');
  await go('#/ciudades/quito'); ok(!!(await p.$('#detail a[href="#/sectores/quito"]')), 'Quito debe enlazar a sus zonas');
  await go('#/'); ok(!!(await p.$('#division')), 'el inicio debe explicar cantón y parroquia');
  console.log('ciudades:', nCities);

  await go('#/provincias');
  ok((await p.$$eval('.fill[data-pc]', (f) => new Set(f.map((x) => x.dataset.pc)).size)) >= 4, 'cada provincia debe tener su color');

  await go('#/sectores/quito');
  const nz = (await p.$$('.zone')).length, na = (await p.$$('.area.zarea')).length;
  ok(nz >= 4, 'Quito debe tener sus zonas'); ok(na >= 25, 'Quito debe dibujar sus sectores');
  ok((await p.$$('.ref')).length === 0, 'no debe haber clínicas');
  await p.click('.zone:nth-child(4) .zhead'); await sleep(800);
  ok((await p.$$('.area.zarea.in-sel')).length >= 5, 'la zona Sur debe resaltarse');
  await p.click('.zone.is-open .chip.sec'); await sleep(800);
  ok(!!(await p.$('.area.zarea.is-sel')), 'debe resaltar el sector');
  console.log('sectores Quito: zonas', nz, '| áreas', na);
  await go('#/sectores/guayaquil'); ok((await p.$$('.zone')).length === 4, 'Guayaquil debe tener 4 zonas');
  await go('#/sectores/cuenca'); ok((await p.$$('.zone')).length === 5, 'Cuenca debe tener 5 zonas');

  await go('#/atlas');
  ok((await p.evaluate(() => location.hash)) === '#/provincias', 'las rutas antiguas deben redirigir');
  console.log(errs.length ? errs.join('\n') : 'sin errores');
  await b.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
