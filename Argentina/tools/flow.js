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
  ok((await p.$$('.nav a')).length === 3, 'menú de 3 secciones');
  ok(!!(await p.$('#division')), 'inicio explica departamento y barrio');
  await go('#/provincias');
  ok((await p.$$('#plist button')).length === 24, '24 jurisdicciones');
  ok((await p.$$eval('.fill[data-pc]', (f) => new Set(f.map((x) => x.dataset.pc)).size)) >= 4, 'un color por provincia');
  await go('#/provincias/cordoba'); ok((await p.$eval('#detail h2', (e) => e.textContent)) === 'Córdoba', 'ficha de Córdoba');
  await go('#/ciudades'); const n = (await p.$$('#clist button')).length; ok(n >= 40, 'ciudades principales');
  await go('#/ciudades/rosario'); ok(/Rosario/.test(await p.$eval('#detail', (e) => e.textContent)), 'ficha de Rosario');
  ok(!!(await p.$('#detail a[href="#/sectores/rosario"]')), 'Rosario enlaza a sus barrios');
  for (const c of ['buenos-aires', 'cordoba', 'rosario']) {
    await go('#/sectores/' + c);
    const z = (await p.$$('.zone')).length, a = (await p.$$('.area.zarea')).length;
    ok(z >= 4 && a >= 20, c + ': zonas y barrios');
    console.log(c, 'zonas', z, '| barrios', a);
  }
  await p.click('.zone:nth-child(1) .zhead'); await sleep(700);
  await p.click('.zone.is-open .chip.sec'); await sleep(700);
  ok(!!(await p.$('.area.zarea.is-sel')), 'resalta el barrio');
  console.log('ciudades:', n);
  console.log(errs.length ? errs.join('\n') : 'sin errores');
  await b.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
