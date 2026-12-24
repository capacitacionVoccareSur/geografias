// Prueba de flujos (smoke test): node tools/serve.js 5196 &  PORT=5196 node tools/flow.js
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = process.env.PORT || 5196;
(async () => {
  // un navegador por parte: en las pestañas de fondo las animaciones se detienen
  const abiertos = [];
  const abrir = async () => { const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] }); abiertos.push(b); return b; };
  const errs = [];
  const ok = (c, m) => { if (!c) errs.push('FALLO: ' + m); };
  const nueva = async (w = 1440, h = 900) => {
    const p = await (await abrir()).newPage(); await p.setViewport({ width: w, height: h });
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('requestfailed', (r) => errs.push('fallo de red: ' + r.url()));
    p.go = async (h2) => { await p.goto(`http://localhost:${PORT}/` + h2, { waitUntil: 'load' }); await sleep(1200); };
    p.h2 = () => p.$eval('#detail h2', (e) => e.textContent).catch(() => '');
    p.txt = (s) => p.$eval(s, (e) => e.textContent).catch(() => '');
    p.clic = (s) => p.$eval(s, (e) => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    p.busca = async (t) => { await p.$eval('#q', (e) => (e.value = '')); await p.type('#q', t); await sleep(400); return p.$$eval('#list button', (l) => l.slice(0, 8).map((e) => e.textContent)); };
    return p;
  };

  // inicio y mapa: país → departamento → municipio → lugar, sin cambiar de página
  async function mapa() {
    const p = await nueva();
    await p.go('#/');
    ok((await p.$$('.nav a')).length === 2, 'menú: Mapa y Ciudades');
    ok(!!(await p.$('a.to-countries')), 'enlace para elegir otro país');
    await p.go('#/mapa');
    ok((await p.$$('#list button[data-id]')).length === 9, '9 departamentos en la lista');
    await p.evaluate(() => (window.__misma = true));
    await p.clic('.hit[data-id="cochabamba"]'); await sleep(1500);
    ok((await p.h2()) === 'Cochabamba' && /Departamento/.test(await p.txt('#detail .aka')), 'ficha del departamento');
    ok((await p.$$('.area')).length === 48, 'Cochabamba dibuja 47 municipios y Raqaypampa');
    await p.clic('.area[data-id="sacaba"]'); await sleep(1300);
    ok((await p.h2()) === 'Sacaba', 'ficha del municipio');
    ok(/otro municipio/.test(await p.txt('#detail')), 'nota de Sacaba');
    await p.click('#list button'); await sleep(1200);
    ok((await p.$$('#crumbs a')).length === 3, 'ruta de cuatro niveles');
    await p.goBack(); await sleep(900); ok((await p.h2()) === 'Sacaba', 'atrás vuelve al municipio');
    await p.click('#detail .close'); await sleep(900);
    ok((await p.h2()) === 'Cochabamba', 'la × sube al departamento');
    ok(await p.evaluate(() => window.__misma === true), 'todo en la misma página');
  }

  async function datos() {
    const p = await nueva(); await p.go('#/mapa');
    const c = await p.evaluate(async () => {
      await EC.util.loadScript('js/ciudades-data.js');
      const M = window.EC_PARTIDOS, L = window.EC_LOCALIDADES, k = new Set(M.map((m) => m.prov + '/' + m.id)), dep = {};
      M.forEach((m) => (dep[m.prov] = (dep[m.prov] || 0) + m.pop));
      return {
        m: M.filter((m) => !m.auto).length, cod: new Set(M.filter((m) => m.cod).map((m) => m.cod)).size, sinPob: M.filter((m) => !m.pop).map((m) => m.name), sinForma: M.filter((m) => m.d.length < 20).map((m) => m.name),
        sueltos: L.filter((l) => !k.has(l.prov + '/' + l.partido)).length, ids: new Set(L.map((l) => l.prov + '/' + l.partido + '/' + l.id)).size === L.length,
        dif: EC.PROV_IDS.filter((id) => dep[id] !== EC.PROVS[id].pop).join(), notas: Object.keys(EC_GUIA.municipios).filter((x) => !k.has(x)), total: EC.TOTAL.pop,
        zonas: EC.CIUDADES.flatMap((x) => x.zonas.filter((z) => !EC_CIUDADES.some((a) => a.ciudad === x.id && a.id === z.id) || !L.some((l) => l.z === z.id && l.partido === x.muni)).map((z) => z.id)),
        cap: EC.PROV_IDS.filter((id) => !L.some((l) => !l.b && l.prov === id && l.name === EC.PROVS[id].capital)),
      };
    });
    ok(c.m === 340 && c.cod === 340 && !c.sinPob.length && !c.sinForma.length, '340 municipios con código, población y forma: ' + JSON.stringify(c));
    ok(!c.sueltos && c.ids && !c.notas.length && !c.zonas.length && !c.cap.length, 'lugares, notas, zonas y capitales calzan: ' + JSON.stringify(c));
    ok(c.dif === 'beni' && c.total === 11365333, 'los municipios suman el total oficial (salvo Beni, por el TIM): ' + c.dif + ' ' + c.total);
  }

  async function buscar() {
    const p = await nueva(); await p.go('#/mapa'); await sleep(500);
    for (const [t, re] of [['el alto', /^El Alto/], ['sopocachi', /^Sopocachi/], ['montero', /^Montero/], ['plan 3000', /^Plan 3000/], ['tiahuanaco', /^Tiwanaku/], ['ivirgarzama', /^Ivirgarzama/], ['potosi', /^Potosí/], ['chapare', /provincia Chapare/]]) {
      const r = await p.busca(t); ok(t === 'chapare' ? r.some((x) => re.test(x)) : re.test(r[0] || ''), `busca «${t}»: ${r.slice(0, 3)}`);
    }
    ok((await p.busca('san ramon')).filter((t) => /^San Ramón/.test(t)).length >= 2, 'muestra los municipios repetidos');
    await p.busca('zzzz'); ok(/Ningún/.test(await p.txt('#list')), 'avisa si no hay resultados');
    await p.busca('miraflores'); await p.click('#list button'); await sleep(1200);
    ok(/Miraflores/.test(await p.h2()) && /El mismo nombre/.test(await p.txt('#detail')), 'abre el resultado y avisa que se repite');
  }

  async function ciudades() {
    const p = await nueva(); await p.go('#/ciudades');
    ok((await p.$$('.ciu-tab')).length === 4, 'cuatro ciudades');
    ok((await p.$$('.area.zarea')).length === 8, 'Santa Cruz: 8 zonas');
    for (const [c, n] of [['la-paz', 7], ['el-alto', 2], ['cochabamba', 6]]) { await p.go('#/ciudades/' + c); ok((await p.$$('.area.zarea')).length === n, `${c}: ${n} zonas`); }
    await p.go('#/ciudades/la-paz'); await p.clic('.area[data-id="sur"]'); await sleep(1000);
    ok(/Calacoto/.test(await p.txt('#info .chips')), 'zona Sur: lista de barrios');
    await p.click('#info .chip.sec'); await sleep(900);
    ok(/ficha de/.test(await p.txt('#ver')), 'el barrio lleva a su ficha');
    await p.click('#ver a'); await sleep(1500); ok(/Macrodistrito/.test(await p.txt('#detail')), 'y la ficha dice su macrodistrito');
    await p.goBack(); await sleep(1500); ok(/Sur/.test(await p.txt('.ba-title')), 'atrás vuelve a la zona');
  }

  async function telefono() {
    const p = await nueva(390, 844);
    for (const h of ['#/', '#/mapa', '#/mapa/la-paz/el-alto', '#/ciudades/cochabamba']) { await p.go(h); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'teléfono sin desborde: ' + h); }
  }

  await Promise.all([mapa(), datos(), buscar(), ciudades(), telefono()]);
  console.log(errs.length ? errs.join('\n') : 'sin errores');
  await Promise.all(abiertos.map((b) => b.close()));
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
