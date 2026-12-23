// Prueba de flujos (smoke test): node tools/serve.js 5195 &  PORT=5195 node tools/flow.js
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = process.env.PORT || 5195;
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
    p.busca = async (t) => { await p.$eval('#q', (e) => (e.value = '')); await p.type('#q', t); await sleep(400); return p.$$eval('#list button', (l) => l.slice(0, 5).map((e) => e.textContent)); };
    return p;
  };

  // inicio y mapa: país → departamento → provincia → distrito, sin cambiar de página
  async function mapa() {
    const p = await nueva();
    await p.go('#/');
    ok((await p.$$('.nav a')).length === 2, 'menú: Mapa y Lima');
    ok(!!(await p.$('a.to-countries')), 'enlace para elegir otro país');
    await p.go('#/mapa');
    ok((await p.$$('#list button[data-id]')).length === 25, '25 departamentos en la lista');
    await p.evaluate(() => (window.__misma = true));
    await p.clic('.hit[data-id="arequipa"]'); await sleep(1500);
    ok((await p.h2()) === 'Arequipa', 'ficha del departamento');
    ok((await p.$$('.area')).length === 8, 'Arequipa dibuja sus 8 provincias');
    await p.clic('.area[data-id="p:arequipa"]'); await sleep(1500);
    ok((await p.$$('.area:not(.vecina)')).length === 29, 'la provincia de Arequipa dibuja sus 29 distritos');
    ok((await p.$$('.area.vecina')).length === 7, 'y las 7 provincias vecinas');
    await p.clic('.area[data-id="d:cayma"]'); await sleep(1100);
    ok((await p.h2()) === 'Cayma', 'ficha del distrito');
    ok(/Perú.*Arequipa.*Arequipa.*Cayma/.test(await p.txt('#crumbs')), 'ruta de cuatro niveles');
    await p.clic('.area.vecina[data-id="p:islay"]'); await sleep(1300);
    ok((await p.h2()) === 'Islay', 'una provincia vecina abre la suya');
    await p.goBack(); await sleep(900); ok((await p.h2()) === 'Cayma', 'atrás vuelve');
    await p.click('#detail .close'); await sleep(900);
    ok(/^Provincia/.test(await p.txt('#detail .eyebrow')), 'la × sube a la provincia');
    ok(await p.evaluate(() => window.__misma === true), 'todo en la misma página');
  }

  async function datos() {
    const p = await nueva(); await p.go('#/mapa/callao');
    ok((await p.$$('.area')).length === 7, 'Callao va directo a sus 7 distritos');
    await p.click('#detail .close'); await sleep(1000);
    ok(!(await p.$('#mapa.has-detail')), 'y de ahí al país');
    const c = await p.evaluate(() => {
      const D = window.EC_DISTRITOS.filter((d) => !d.une), P = window.EC_PARTIDOS;
      return { t: D.length, p: P.length, vacias: P.filter((x) => !D.some((d) => d.dep === x.prov && d.pv === x.id)).map((x) => x.name), sin: D.filter((d) => !d.pop).map((d) => d.name), hd: D.reduce((a, d) => a + d.pop, 0), hp: P.reduce((a, d) => a + d.pop, 0) };
    });
    ok(c.t === 1892 && c.p === 196 && !c.vacias.length && !c.sin.length && c.hd === c.hp, '196 provincias y 1892 distritos, todos con población: ' + JSON.stringify(c));
    // todos los departamentos cargan sus distritos y cada distrito tiene forma
    const f = await p.evaluate(async () => {
      const m = [];
      for (const id of EC.PROV_IDS) {
        await EC.util.loadScript('js/distritos/' + id + '.js');
        window.EC_DISTRITOS.filter((d) => d.dep === id && !d.nuevo).forEach((d) => { const s = window.EC_BORDES[id][d.cod]; if (!s || s.length < 20) m.push(d.name); });
      }
      return m;
    });
    ok(!f.length, 'distritos sin forma: ' + f);
  }

  async function buscar() {
    const p = await nueva(); await p.go('#/mapa'); await sleep(500);
    ok(/Pucallpa|Callería/.test((await p.busca('pucallpa')).join()), 'busca Pucallpa');
    ok(/^San Juan de Lurigancho/.test((await p.busca('sjl'))[0]), 'busca por sigla (SJL)');
    ok(/^Santiago de Surco/.test((await p.busca('monterrico'))[0]), 'busca por zona conocida');
    ok((await p.busca('miraflores')).filter((t) => /^Miraflores/.test(t)).length >= 2, 'muestra los distritos repetidos');
    ok(/^Lurín/.test((await p.busca('lurin'))[0]), 'busca sin tildes');
    await p.click('#list button'); await sleep(1200);
    ok((await p.h2()) === 'Lurín', 'y abre el resultado');
    await p.go('#/mapa/la-libertad/trujillo/alto-trujillo');
    ok(/distrito nuevo/.test(await p.txt('#detail')), 'distrito nuevo: aclara que no tiene límite');
    await p.go('#/mapa/junin/satipo/pangoa');
    ok(/unidos/.test(await p.txt('#detail')) && !!(await p.$('.area.is-sel')), 'Pangoa: marca el área unida');
  }

  async function lima() {
    const p = await nueva(); await p.go('#/lima');
    ok((await p.$$('#ba3 .ba3-btn')).length === 6, 'Lima: total y 5 zonas');
    ok((await p.$$('.area.zarea')).length === 50, '50 distritos dibujados');
    await p.click('#ba3 .ba3-btn:nth-child(3)'); await sleep(900);
    ok((await p.$$('.area.in-sel')).length === 8, 'Lima Norte ilumina 8 distritos');
    ok(/Comas/.test(await p.txt('#info')), 'y muestra su lista');
    await p.go('#/mapa/lima/lima');
    ok((await p.$$('.area.zarea')).length === 43, 'Lima Metropolitana: 43 distritos por zona');
  }

  async function telefono() {
    const p = await nueva(390, 844);
    for (const h of ['#/', '#/mapa', '#/mapa/cusco/cusco', '#/lima']) { await p.go(h); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'teléfono sin desborde: ' + h); }
  }

  await Promise.all([mapa(), datos(), buscar(), lima(), telefono()]);
  console.log(errs.length ? errs.join('\n') : 'sin errores');
  await Promise.all(abiertos.map((b) => b.close()));
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
