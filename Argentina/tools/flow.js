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
  ok((await p.$$('.nav a')).length === 4, 'menú de 4 secciones');
  ok(!!(await p.$('#division')), 'inicio explica departamento y barrio');
  await go('#/provincias');
  ok((await p.$$('#plist button')).length === 24, '24 jurisdicciones');
  ok((await p.$$eval('.fill[data-pc]', (f) => new Set(f.map((x) => x.dataset.pc)).size)) >= 4, 'un color por provincia');
  await go('#/provincias/cordoba'); ok((await p.$eval('#detail h2', (e) => e.textContent)) === 'Córdoba', 'ficha de Córdoba');
  await go('#/partidos/buenos-aires'); await sleep(800);
  const np = (await p.$$('#dlist button')).length; ok(np === 135, 'Buenos Aires debe tener 135 partidos (hay ' + np + ')');
  ok((await p.$$('.area')).length === 135, 'el mapa dibuja los partidos');
  await p.type('#q', 'matanza'); await sleep(300); await p.click('#dlist button'); await sleep(900);
  ok(/La Matanza/.test(await p.$eval('#detail h2', (e) => e.textContent)), 'ficha de La Matanza');
  await go('#/partidos/caba'); await sleep(800); ok((await p.$$('#dlist button')).length === 48, 'CABA: 48 barrios');
  await go('#/localidades'); const n = (await p.$$('#llist button')).length; ok(n >= 50, 'lista de localidades');
  await p.type('#q', 'quilmes'); await sleep(400); ok((await p.$$('#llist button')).length >= 1, 'busca Quilmes');
  await go('#/localidades/rosario'); await sleep(600); ok(!!(await p.$('#detail a[href="#/barrios/rosario"]')), 'Rosario enlaza a sus barrios');
  ok(/Rosario/.test(await p.$eval('#detail', (e) => e.textContent)), 'ficha de Rosario con su departamento');
  for (const c of ['buenos-aires', 'cordoba', 'rosario']) {
    await go('#/barrios/' + c);
    const z = (await p.$$('.zone')).length, a = (await p.$$('.area.zarea')).length;
    ok(z >= 4 && a >= 20, c + ': zonas y barrios');
    console.log(c, 'zonas', z, '| barrios', a);
  }
  await p.click('.zone:nth-child(1) .zhead'); await sleep(700);
  await p.click('.zone.is-open .chip.sec'); await sleep(700);
  ok(!!(await p.$('.area.zarea.is-sel')), 'resalta el barrio');
  await go('#/buenos-aires'); await sleep(2500);
  ok((await p.$$('#bsas .zone')).length === 3, 'Buenos Aires: Capital, GBA e interior');
  ok((await p.$$('.area.zarea')).length > 150, 'Buenos Aires: dibuja barrios y partidos');
  console.log('localidades:', n);
  console.log(errs.length ? errs.join('\n') : 'sin errores');
  await b.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
