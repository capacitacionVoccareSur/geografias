/* Vistas: inicio, mapa único (región → comuna → ciudad) y Santiago. Versión Chile. */
(function () {
  const EC = (window.EC = window.EC || {});
  const U = EC.util, el = U.el, G = window.EC_GEO, GUIA = window.EC_GUIA || { ciudades: [] };
  const V = (EC.views = {});
  const P = EC.PROVS;
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const short = (t) => { const s = t.match(/[^.]+\.(\s|$)/g) || [t]; return (s[0].length < 70 && s[1] ? s[0] + s[1] : s[0]).trim(); };
  const millones = (n) => (n >= 1e6 ? U.num(n / 1e6, 1) + ' M' : n >= 1000 ? U.num(Math.round(n / 1000)) + ' mil' : U.num(n));
  // casos del reporte de asistencias: todavía no hay para Chile; si se agrega js/frecuencia-data.js, las listas se ordenan por casos
  const FREQ = window.EC_FREQ || { prov: {}, partido: {}, localidad: {} };
  const HAY_CASOS = !!FREQ.total;
  const nProv = (id) => (FREQ.prov[id] ? FREQ.prov[id].n : 0);
  const nPart = (id) => (FREQ.partido[id] ? FREQ.partido[id].n : 0);
  const nLoc = (id) => (FREQ.localidad[id] ? FREQ.localidad[id].n : 0);
  // regiones de norte a sur (o por casos, si los hay)
  const PROV_ORDER = HAY_CASOS ? EC.PROV_IDS.slice().sort((a, b) => nProv(b) - nProv(a)) : EC.PROV_IDS.slice();
  const svcHTML = (o, top = 4) => {
    if (!o || !o.n) return '';
    const list = Object.entries(o.s).sort((a, b) => b[1] - a[1]).slice(0, top);
    return `<ul class="svc">${list.map(([k, v]) => `<li><span>${k}</span><i style="--w:${Math.max(3, Math.round((v / o.n) * 100))}%"></i><b>${U.num(Math.round((v / o.n) * 100))} %</b></li>`).join('')}</ul>`;
  };
  const casosHTML = (o, label) => (o && o.n ? `<h3>Casos ${label}</h3><p class="casos"><b>${U.num(o.n)}</b> en el reporte de asistencias</p>${svcHTML(o)}` : '');
  // desplaza solo la lista lateral (scrollIntoView movía toda la página)
  const scrollSide = (b) => { const s = b && b.closest('.atlas-side'); if (s) s.scrollTop = b.offsetTop - s.clientHeight / 2; };
  const water = (id) => (EC.CFG.inland.includes(id) ? [] : id === 'magallanes' ? ['Océano Pacífico', 'Océano Atlántico'] : ['Océano Pacífico']);
  const ZONA = {}; EC.ZONAS.forEach((z, i) => (ZONA[z.id] = { ...z, i }));
  const zsw = (color) => `<span class="zsw" style="--zc:${color}"></span>`;

  /* ═════════════ Inicio ═════════════ */
  V.home = function (root) {
    const S = EC.STATS;
    root.innerHTML = `
      <section class="hero">
        <div class="wrap hero-grid">
          <div class="hero-copy">
            <div>
              <p class="eyebrow rise">Guía de consulta para ubicar direcciones</p>
              <h1 class="page-title rise d1" tabindex="-1">Geografía<em>de Chile</em></h1>
              <p class="lede rise d2">Las direcciones se toman en este orden: <b>región, comuna y ciudad</b>. Están las tres en un solo mapa: toque una región y se acerca hasta sus comunas y ciudades.</p>
              <div class="hero-actions rise d3">
                <a class="btn arrow" href="#/mapa">Abrir el mapa</a>
                <a class="btn ghost arrow" href="#/santiago">Gran Santiago</a>
              </div>
            </div>
            <div class="hero-meta rise d4">
              ${EC.CFG.regionOrder.map((r) => `<span class="chip"><i class="dot" style="--c:${EC.REGIONS[r].color}"></i>${EC.REGIONS[r].name}</span>`).join('')}
            </div>
          </div>
          <div class="hero-map rise d2"><div class="caption" id="heroCaption">Pasa el cursor por el mapa</div><div id="heroMap" style="height:100%"></div></div>
        </div>
      </section>

      <section class="section" id="ficha">
        <div class="wrap">
          <div class="section-head">
            <h2>El país en seis datos</h2>
            <p>Lo mínimo para ubicarse. El detalle de cada región está en el mapa.</p>
          </div>
          <dl class="fact-list">
            ${[
              ['Población', '≈ 18,5 millones', 'Censo 2024, INE'],
              ['División', '16 regiones', '56 provincias y 346 comunas; en las direcciones se usa la región y la comuna'],
              ['Macrozonas', 'Seis', 'Norte Grande, Norte Chico, Zona Central, Centro Sur, Zona Sur y Zona Austral'],
              ['Capital', 'Santiago', 'En la Región Metropolitana; el Congreso Nacional está en Valparaíso'],
              ['Más poblada', 'Región Metropolitana', `${U.num((P.metropolitana.pop / S.total.pop) * 100, 0)} % de los habitantes, casi todos en el Gran Santiago`],
              ['Largo', '≈ 4 300 km', 'De Arica a Punta Arenas; en promedio, unos 180 km de ancho'],
            ].map(([k, v, s]) => `<div class="fact"><dt>${k}</dt><dd>${v}<small>${s}</small></dd></div>`).join('')}
          </dl>
        </div>
      </section>

      <section class="section" id="ruta">
        <div class="wrap">
          <div class="section-head">
            <h2>Cómo se toma una dirección</h2>
            <p>Siempre de lo general a lo particular. Si el cliente salta un paso, se le pregunta en este mismo orden.</p>
          </div>
          <ol class="route">
            <li><span class="num">01</span><div><h3><a href="#/mapa">Región</a></h3><p>Las 16 regiones, de norte a sur, con su número romano, su capital y sus ciudades más pobladas. Es el primer nivel del mapa.</p></div><div class="meta"><span>16</span></div></li>
            <li><span class="num">02</span><div><h3><a href="#/mapa/metropolitana">Comuna</a></h3><p>Al tocar una región aparecen sus comunas, con sus límites, su población y su provincia. Es el dato que más ayuda a ubicar una dirección.</p></div><div class="meta"><span>346</span></div></li>
            <li><span class="num">03</span><div><h3><a href="#/mapa">Ciudad</a></h3><p>Al tocar una comuna aparecen sus ciudades y pueblos de más de 5 000 habitantes; el buscador del mapa los encuentra por nombre.</p></div><div class="meta"><span>${window.EC_LOCALIDADES.length}</span></div></li>
            <li><span class="num">04</span><div><h3><a href="#/santiago">Gran Santiago</a></h3><p>Sección aparte: las 34 comunas del Gran Santiago por zona (centro, norte, oriente, poniente, sur y suroriente) y el resto de la Región Metropolitana.</p></div><div class="meta"><span>34</span></div></li>
          </ol>
          <div class="extras two" id="division">
            <div class="extra"><h3>Además: región, provincia y comuna</h3><p>Chile se divide en <b>regiones</b> (16), cada región en <b>provincias</b> (56) y cada provincia en <b>comunas</b> (346). En una dirección se pregunta la región y la <b>comuna</b>; la provincia casi nunca se usa. Las regiones también se nombran por número: la <b>V</b> es Valparaíso, la <b>RM</b> es la Metropolitana, la <b>VIII</b> es el Biobío.</p></div>
            <div class="extra"><h3>Además: comuna y ciudad</h3><p>En las ciudades grandes, una ciudad reúne varias comunas: el <b>Gran Santiago</b> son 34 comunas y el Gran Concepción, una decena. «Santiago» puede ser la ciudad entera o la comuna de Santiago (el centro): por eso se pregunta la comuna, no solo la ciudad.</p></div>
          </div>
          <p class="foot-note" style="margin-top:var(--s5)">Es una ayuda de contexto: la dirección exacta se confirma siempre con el mapa de despacho o la ubicación que comparte el cliente. El mapa no incluye la Isla de Pascua, el archipiélago Juan Fernández ni el Territorio Chileno Antártico.</p>
        </div>
      </section>

      <section class="credits">
        <div class="wrap cols">
          <div><h4>Mapas</h4><p>Límites de regiones y comunas: Biblioteca del Congreso Nacional (BCN), vía geoBoundaries (CC BY 3.0 IGO), simplificados; referenciales. Relieve calculado con teselas Terrarium (SRTM y GEBCO, vía AWS Open Data).</p></div>
          <div><h4>Comunas y ciudades</h4><p>Código, nombre, provincia y población de cada comuna: tabla de comunas de Chile (INE, Censo 2024). Ciudades y pueblos: GeoNames (CC BY 4.0); pueden tener posiciones aproximadas.</p></div>
          <div><h4>Cifras</h4><p>Población por región: INE, Censo 2024 (suma de sus comunas). La población de cada ciudad es aproximada (GeoNames) y solo sirve para ordenarlas.</p></div>
        </div>
      </section>`;
    const map = new EC.AtlasMap(root.querySelector('#heroMap'), { wheel: 'ctrl', touchPan: false, controls: false, label: 'Mapa de las regiones de Chile' });
    map.setScene({ focus: 'all', tint: 0.62, labels: 'provinces', places: 'capitals' }, { animate: false });
    const cap = root.querySelector('#heroCaption');
    map.on('hover', (id) => { cap.textContent = id ? `${P[id].num} · ${P[id].name} · ${EC.REGIONS[P[id].region].name}` : 'Pasa el cursor por el mapa'; });
    map.on('select', (id) => { if (id) location.hash = '#/mapa/' + id; });
    return { destroy: () => map.destroy() };
  };

  /* ═════════════ Mapa único: país → región → comuna → ciudad ═════════════
     Un solo mapa que se acerca al hacer clic. La dirección (#/mapa/region/comuna/ciudad) guarda el nivel,
     así «atrás» sube un nivel y un enlace abre directo el lugar. (El motor llama «partidos» a las comunas.) */
  const LOC = window.EC_LOCALIDADES;
  const mapaHref = (prov, part, loc) => '#/mapa' + (prov ? '/' + prov + (part ? '/' + part + (loc ? '/' + loc : '') : '') : '');
  const locHref = (l) => mapaHref(l.prov, l.partido, l.id);
  const extra = (l) => { const g = GUIA.ciudades.find((c) => c.prov === l.prov && norm(c.name) === norm(l.name)) || {}; return l.aka && !g.aka ? { ...g, aka: l.aka } : g; };

  V.mapa = function (root, app, param) {
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Mapa de Chile: región, comuna y ciudad</h1>
      <div class="atlas cities" id="mapa">
        <aside class="atlas-side" aria-label="Lugares">
          <div class="side-block">
            <nav class="crumbs-map" id="crumbs" aria-label="Nivel del mapa"></nav>
            <input class="search" type="search" id="q" placeholder="Buscar un lugar…" aria-label="Buscar región, comuna o ciudad" autocomplete="off">
          </div>
          <div class="side-block" style="border-bottom:none"><h2 id="lhead"></h2><ul class="plist" id="list"></ul></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        <aside class="detail" id="detail" aria-label="Ficha" aria-live="polite"></aside>
      </div>`;
    const A = root.querySelector('#mapa'), crumbs = root.querySelector('#crumbs'), q = root.querySelector('#q'), list = root.querySelector('#list'), lhead = root.querySelector('#lhead'), detail = root.querySelector('#detail');
    const map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de regiones, comunas y ciudades' });
    const SC_PAIS = { tint: 0.6, labels: 'provinces', places: 'capitals', equator: false, cantones: false, regions: 'provinces' };
    // al acercarse se aclaran los colores y se quitan los nombres de regiones para dar lugar a las comunas
    const layers = (zoom) => { map.layerOverride = zoom ? { tint: 0.3, labels: false, places: false } : {}; map.applyLayers(); };
    const BOX_PAIS = { box: [-77.2, -56.1, -64.2, -16.8] };
    map.setScene({ ...SC_PAIS, focus: BOX_PAIS }, { animate: false });

    // los límites de las comunas pesan: se cargan aparte, una sola vez
    let PART = window.EC_PARTIDOS || null;
    const partReady = PART ? Promise.resolve() : U.loadScript('js/partidos-data.js').then(() => { PART = window.EC_PARTIDOS; });
    partReady.catch(() => {});
    const partsOf = (prov) => PART.filter((d) => d.prov === prov).sort((a, b) => nPart(b.id) - nPart(a.id) || b.pop - a.pop);
    const locsOf = (partId) => LOC.filter((l) => l.partido === partId).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop);

    let st = { prov: null, part: null, loc: null };
    let areasKey = null, first = true, destroyed = false, tok = 0;
    const go = (h) => { if (location.hash !== h) location.hash = h; };
    const up = () => (st.loc ? mapaHref(st.prov, st.part.id) : st.part ? mapaHref(st.prov) : mapaHref());

    const bbox = (ids) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      ids.forEach((id) => { const e = map.areaEl && map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
      return x0 === Infinity ? null : { x: x0, y: y0, w: Math.max(x1 - x0, 6), h: Math.max(y1 - y0, 6) };
    };
    const fly = (b, animate) => { if (!b) return; const f = map.fit(b, 0.08); if (animate) map.flyTo(f, 750); else map.setView(map.clampView(f)); };

    /* capas del mapa */
    function areasProv(prov) {
      if (areasKey === 'p:' + prov) return;
      areasKey = 'p:' + prov;
      const ds = partsOf(prov);
      // en la Región Metropolitana, las comunas del Gran Santiago se pintan por zona
      map.setAreas(ds.map((d) => (d.zona ? { id: d.id, d: d.d, z: ZONA[d.zona].i, color: ZONA[d.zona].color } : { id: d.id, d: d.d })));
      // los nombres de las comunas más pobladas primero: si chocan, se ocultan los de las menos pobladas
      map.setSectors(ds.map((d) => ({ name: d.name, x: d.x, y: d.y })));
    }
    function areasNone() { if (areasKey === null) return; areasKey = null; map.setAreas([]); map.setSectors([]); }
    const marker = (l) => ({ id: l.id, x: l.x, y: l.y, type: 'ciudad', glyph: '', typeName: 'Ciudad', label: l.name, note: P[l.prov].name });

    /* lista de la izquierda */
    const item = (label, sub, right, href, current) => {
      const b = el('button', { type: 'button', 'aria-current': current ? 'true' : 'false' }, [sub ? el('span', null, [label, el('em', { class: 'sub' }, sub)]) : label, el('small', null, right || '')]);
      b.addEventListener('click', () => { q.value = ''; go(href); });
      return b;
    };
    const casosO = (n, alt) => (n ? U.num(n) + ' casos' : alt || '');
    const hab = (n) => '≈ ' + millones(n);
    const head = (t, n) => { lhead.innerHTML = `${t} <span class="mono" style="color:var(--muted)">(${n})</span>`; };
    const lh = (t) => el('li', { class: 'lh' }, t);
    const orden = HAY_CASOS ? 'por número de casos' : 'por población';
    function renderList() {
      list.innerHTML = '';
      const f = norm(q.value.trim());
      if (f) return renderSearch(f);
      const { prov, part, loc } = st;
      if (!prov) {
        head(HAY_CASOS ? 'Regiones por número de casos' : 'Regiones de norte a sur', PROV_ORDER.length);
        PROV_ORDER.forEach((id) => {
          const b = item(P[id].name, P[id].num, casosO(nProv(id), P[id].capitalShort), mapaHref(id));
          b.dataset.id = id;
          b.addEventListener('pointerenter', () => map.setHover(id));
          b.addEventListener('pointerleave', () => map.setHover(null));
          list.append(el('li', null, b));
        });
        list.append(lh(HAY_CASOS ? 'Ciudades con más casos' : 'Ciudades más pobladas'));
        LOC.slice().sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop).slice(0, 12)
          .forEach((l) => list.append(el('li', null, item(l.name, P[l.prov].name, casosO(nLoc(l.id), hab(l.pop)), locHref(l)))));
        return;
      }
      const locs = part ? locsOf(part.id) : [];
      if (part && locs.length) {
        head('Ciudades de ' + part.name, locs.length);
        locs.forEach((l) => list.append(el('li', null, item(l.name, null, casosO(nLoc(l.id), hab(l.pop)), locHref(l), loc && loc.id === l.id))));
        return;
      }
      const ds = partsOf(prov);
      head('Comunas ' + orden, ds.length);
      ds.forEach((d) => list.append(el('li', null, item(d.name, d.zona ? ZONA[d.zona].name : null, casosO(nPart(d.id), hab(d.pop)), mapaHref(prov, d.id), part && part.id === d.id))));
      const cur = list.querySelector('[aria-current="true"]'); if (cur) scrollSide(cur);
    }
    function renderSearch(f) {
      const hits = [];
      PROV_ORDER.forEach((id) => { if (norm(P[id].name + ' ' + P[id].capital + ' region ' + P[id].num).split(/\s+/).some((w) => w.startsWith(f)) || norm(P[id].name).includes(f)) hits.push([0, -P[id].pop, item(P[id].name, 'Región ' + P[id].num, casosO(nProv(id)), mapaHref(id))]); });
      if (PART) PART.forEach((d) => { if (norm(d.name).includes(f)) hits.push([1, -nPart(d.id) * 1e8 - d.pop, item(d.name, 'Comuna · ' + P[d.prov].name, casosO(nPart(d.id), hab(d.pop)), mapaHref(d.prov, d.id))]); });
      LOC.forEach((l) => { if (norm(l.name + ' ' + (extra(l).aka || '')).includes(f)) hits.push([2, -nLoc(l.id) * 1e8 - l.pop, item(l.name, 'Ciudad · ' + P[l.prov].name, casosO(nLoc(l.id), hab(l.pop)), locHref(l))]); });
      hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      head('Resultados', hits.length);
      hits.slice(0, 60).forEach((h) => list.append(el('li', null, h[2])));
      if (!hits.length) list.append(el('li', { class: 'empty' }, 'Ningún lugar con ese nombre (las ciudades son las de más de 5 000 habitantes).'));
    }

    /* ruta de arriba: Chile › región › comuna › ciudad */
    function renderCrumbs() {
      const c = [['Chile', mapaHref()]];
      if (st.prov) c.push([P[st.prov].name, mapaHref(st.prov)]);
      if (st.part) c.push([st.part.name, mapaHref(st.prov, st.part.id)]);
      if (st.loc) c.push([st.loc.name, null]);
      crumbs.innerHTML = c.map(([t, h], i) => (i === c.length - 1 ? `<span aria-current="location">${esc(t)}</span>` : `<a href="${h}">${esc(t)}</a><i aria-hidden="true">›</i>`)).join('');
    }

    /* ficha de la derecha */
    function fichaProv(id) {
      const p = P[id], reg = EC.REGIONS[p.region];
      const adj = (G.adjacency[id] || []).slice().sort((a, b) => EC.PROV_IDS.indexOf(a) - EC.PROV_IDS.indexOf(b));
      const ext = (G.borders[id] || []).concat(water(id));
      const cities = LOC.filter((x) => x.prov === id).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop).slice(0, 6);
      const nCom = PART ? partsOf(id).length : 0;
      return `
        <button class="close" type="button" aria-label="Volver al país">×</button>
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${p.name}</h2>
        <p class="aka">Región ${p.num === 'RM' ? 'Metropolitana (RM)' : p.num}</p>
        <dl class="grid">
          <div><dt>Capital</dt><dd>${esc(p.capital)}${p.capitalAlt != null ? `<br><small>≈ ${U.num(p.capitalAlt)} m s. n. m.</small>` : ''}</dd></div>
          <div><dt>Población</dt><dd>${millones(p.pop)}<br><small>Censo 2024</small></dd></div>
        </dl>
        <p style="margin-top:1.1rem">${U.tidy(id === 'valparaiso' || id === 'magallanes' ? p.resumen : short(p.resumen))}</p>
        ${id === 'metropolitana' ? '<p class="note-plain">Las comunas del <b>Gran Santiago</b> están pintadas por zona: <a href="#/santiago">ver las zonas</a>.</p>' : ''}
        ${casosHTML(FREQ.prov[id], 'en la región')}
        <p class="note-plain">Se divide en <b>${nCom ? nCom + ' ' : ''}comunas</b>${id === 'valparaiso' ? ' en el mapa (y dos islas fuera de él)' : ''}. Toque una en el mapa o en la lista para acercarse.</p>
        ${id === 'metropolitana' ? `<h3>Zonas del Gran Santiago</h3><ul class="zleg">${EC.ZONAS.map((z) => `<li>${zsw(z.color)}${esc(z.name)}</li>`).join('')}</ul>` : ''}
        ${cities.length ? `<h3>Ciudades más pobladas</h3><ul class="reflist">${cities.map((x) => `<li><a class="rowlink" href="${locHref(x)}"><span>${esc(x.name)}</span><small>≈ ${millones(x.pop)}</small></a></li>`).join('')}</ul>` : ''}
        <h3>Limita con</h3>
        <div class="neigh">${adj.map((a) => `<a class="chip" href="${mapaHref(a)}">${P[a].name}</a>`).join('')}${ext.map((e) => `<span class="chip ext">${e}</span>`).join('')}</div>`;
    }
    function fichaPart(d) {
      const prov = d.prov, locs = locsOf(d.id), z = d.zona ? ZONA[d.zona] : null;
      return `
        <button class="close" type="button" aria-label="Volver a ${esc(P[prov].name)}">×</button>
        <p class="eyebrow" style="margin:0">Comuna · ${P[prov].name}</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(d.name)}</h2>
        ${z ? `<p class="aka">${zsw(z.color)}${esc(z.name)} del Gran Santiago</p>` : ''}
        <dl class="grid">
          <div><dt>Población</dt><dd>${millones(d.pop)}<br><small>Censo 2024</small></dd></div>
          <div><dt>Provincia</dt><dd>${esc(d.provincia)}</dd></div>
        </dl>
        ${casosHTML(FREQ.partido[d.id], 'en la comuna')}
        ${locs.length
          ? `<h3>Ciudades y pueblos</h3><ul class="reflist">${locs.map((l) => `<li><a class="rowlink" href="${locHref(l)}"><span>${esc(l.name)}</span><small>${nLoc(l.id) ? U.num(nLoc(l.id)) + ' casos' : '≈ ' + millones(l.pop)}</small></a></li>`).join('')}</ul><p class="foot-note">Solo los de más de 5 000 habitantes.</p>`
          : '<p class="note-plain">No tiene ciudades de más de 5 000 habitantes en esta lista.</p>'}`;
    }
    function fichaLoc(l) {
      const p = P[l.prov], reg = EC.REGIONS[p.region], x = extra(l), d = st.part;
      // una ciudad que lleva el nombre de su comuna y tiene casi toda su población: se aclara
      const multi = l.pop > d.pop * 1.3;
      return `
        <button class="close" type="button" aria-label="Volver a ${esc(d.name)}">×</button>
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${esc(l.name)}</h2>
        ${x.aka ? `<p class="aka">También: ${esc(x.aka)}</p>` : ''}
        <dl class="grid">
          <div><dt>Región</dt><dd><a href="${mapaHref(p.id)}">${p.name}</a></dd></div>
          <div><dt>Comuna</dt><dd><a href="${mapaHref(l.prov, d.id)}">${esc(d.name)}</a></dd></div>
          <div><dt>Habitantes</dt><dd>≈ ${millones(l.pop)}<br><small>aproximado</small></dd></div>
          <div><dt>Capital</dt><dd>${norm(p.capital) === norm(l.name) ? 'Sí, de la región' + (l.prov === 'metropolitana' ? ' y del país' : '') : 'No'}</dd></div>
        </dl>
        ${multi ? `<p class="note-plain">La ciudad de ${esc(l.name)} abarca varias comunas: la cifra de habitantes es la de toda la ciudad. Se pregunta siempre la comuna.</p>` : ''}
        ${x.nota ? `<p class="note-plain">${esc(x.nota)}</p>` : ''}
        ${FREQ.localidad[l.id] ? casosHTML(FREQ.localidad[l.id], 'en la ciudad') : casosHTML(FREQ.partido[l.partido], 'en la comuna')}`;
    }
    function renderDetail() {
      A.classList.toggle('has-detail', !!st.prov);
      if (!st.prov) { detail.innerHTML = ''; return; }
      detail.innerHTML = st.loc ? fichaLoc(st.loc) : st.part ? fichaPart(st.part) : fichaProv(st.prov);
      detail.querySelector('.close').onclick = () => go(up());
      detail.scrollTop = 0;
    }

    /* aplica el nivel que dice la dirección */
    async function apply(p) {
      const my = ++tok;
      let [prov, partId, locId] = (p || '').split('/');
      if (!P[prov]) prov = null;
      if (prov && !PART) {
        lhead.textContent = 'Cargando comunas…'; list.innerHTML = '';
        try { await partReady; } catch (e) { console.error(e); lhead.textContent = 'No se pudieron cargar las comunas.'; return; }
        if (my !== tok || destroyed) return;
      }
      const part = prov && partId ? PART.find((d) => d.id === partId && d.prov === prov) || null : null;
      const loc = part && locId ? LOC.find((l) => l.id === locId && l.partido === part.id) || null : null;
      const canon = mapaHref(prov, part && part.id, loc && loc.id);
      if (location.hash !== canon) history.replaceState(null, '', canon);
      st = { prov, part, loc };
      const animate = !first; first = false;
      if (!prov) {
        areasNone(); map.setMarkers([]);
        A.classList.remove('zoom');
        map.select(null, { announce: false });
        layers(false);
        map.flyTo(BOX_PAIS, animate ? 900 : 0);
      } else {
        map.select(prov, { announce: false });
        if (part) map.selPath.setAttribute('d', '');
        areasProv(prov);
        // al acercarse, el color de la región lo llevan sus comunas
        A.classList.add('zoom'); A.style.setProperty('--pfill', getComputedStyle(map.fillEl[prov]).getPropertyValue('--rc') || 'var(--paper)');
        layers(true);
        map.markZone(null);
        map.markArea(part ? part.id : null);
        if (loc) {
          map.setMarkers(locsOf(part.id).map(marker)); map.markActive(loc.id);
          // la ciudad dentro de su comuna (o la comuna dentro de la ciudad, si es más grande)
          const b = bbox([part.id]), [lo, la] = U.unproject(loc.x, loc.y);
          const box = map.resolveFocus({ box: [lo - 0.3, la - 0.22, lo + 0.3, la + 0.22] });
          if (b && b.w < box.w && b.h < box.h) fly(b, animate); else map.flyTo(box, animate ? 750 : 0);
        } else if (part) {
          map.setMarkers(locsOf(part.id).map(marker));
          fly(bbox([part.id]), animate);
        } else {
          // en el Gran Santiago cada comuna ya lleva su nombre: solo se marca Santiago, para no tapar el mapa
          const enGS = new Set(PART.filter((d) => d.zona && d.zona !== 'centro').map((d) => d.id));
          map.setMarkers(LOC.filter((l) => l.prov === prov && !enGS.has(l.partido)).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop).slice(0, 10).map(marker));
          fly(bbox(Object.keys(map.areaEl)), animate);
        }
      }
      renderCrumbs(); renderList(); renderDetail();
      if (animate) { const h = detail.querySelector('h2'); if (h && A.classList.contains('has-detail')) h.focus({ preventScroll: true }); }
    }

    map.on('select', (id) => { if (id && id !== st.prov) go(mapaHref(id)); });
    map.on('area', (id) => { if (st.prov) go(mapaHref(st.prov, id)); });
    map.on('marker', (id) => { const l = LOC.find((x) => x.id === id); if (l) go(locHref(l)); });
    map.on('hover', (id) => { if (!st.prov) list.querySelectorAll('button[data-id]').forEach((b) => b.classList.toggle('is-hover', b.dataset.id === id)); });
    q.addEventListener('input', renderList);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = list.querySelector('button'); if (b) b.click(); } });
    apply(param);
    return {
      update: (m) => apply(m[1]),
      destroy: () => { destroyed = true; map.destroy(); },
    };
  };

  /* ═════════════ Santiago: el Gran Santiago por zonas y el resto de la Región Metropolitana ═════════════ */
  V.santiago = function (root, app, param) {
    root.innerHTML = '<h1 class="sr-only page-title" tabindex="-1">Gran Santiago</h1><div class="wrap"><p class="empty" style="padding-top:3rem">Cargando…</p></div>';
    let map = null, destroyed = false;
    U.loadScript('js/partidos-data.js').then(() => {
      if (destroyed) return;
      const RM = window.EC_PARTIDOS.filter((d) => d.prov === 'metropolitana');
      const byId = {}; RM.forEach((d) => (byId[d.id] = d));
      const NZ = EC.ZONAS.length; // índice de «resto de la región»
      const zOf = {}; RM.forEach((d) => (zOf[d.id] = d.zona ? ZONA[d.zona].i : NZ));
      const colorOf = (i) => (i === NZ ? EC.ZONA_RESTO.color : EC.ZONAS[i].color);
      const idsOf = (i) => RM.filter((d) => zOf[d.id] === i).map((d) => d.id);
      const popOf = (ids) => ids.reduce((a, id) => a + byId[id].pop, 0);
      const cases = (id) => nPart(id);
      const agg = (ids) => { const o = { n: 0, s: {} }; ids.forEach((id) => { const f = FREQ.partido[id]; if (!f) return; o.n += f.n; Object.entries(f.s).forEach(([k, v]) => (o.s[k] = (o.s[k] || 0) + v)); }); return o; };
      const gran = EC.ZONAS.map((z, i) => i);
      const ITEMS = [
        { key: 'gran', title: 'Gran Santiago', short: 'Gran Santiago', z: gran, color: EC.ZONAS[0].color,
          txt: 'La ciudad de Santiago no es una sola comuna: el <b>Gran Santiago</b> son <b>34 comunas</b>, cada una con su municipalidad. Se agrupan por zona. Se pregunta siempre la <b>comuna</b>.',
          groups: gran.map((i) => ({ label: EC.ZONAS[i].name, key: EC.ZONAS[i].id, ids: idsOf(i), color: EC.ZONAS[i].color })) },
        ...EC.ZONAS.map((z, i) => ({ key: z.id, title: z.id === 'centro' ? 'Centro · comuna de Santiago' : 'Gran Santiago · ' + z.name, short: z.name, sub: true, z: [i], color: z.color, txt: z.txt, groups: [{ ids: idsOf(i), color: z.color }] })),
        { key: 'resto', title: 'Resto de la Región Metropolitana', short: 'Resto de la región', z: [NZ], color: EC.ZONA_RESTO.color,
          txt: 'Las comunas de la región fuera del Gran Santiago: ciudades como <b>Colina, Melipilla, Talagante, Buin o Paine</b>, y comunas rurales hacia la cordillera y la costa. Se pregunta la comuna y la ciudad o el pueblo.',
          groups: [{ ids: idsOf(NZ), color: EC.ZONA_RESTO.color }] },
      ];
      root.innerHTML = `
        <h1 class="sr-only page-title" tabindex="-1">Gran Santiago: comunas por zona</h1>
        <div class="atlas sectors" id="santiago">
          <aside class="atlas-side" aria-label="Zonas del Gran Santiago">
            <div class="side-block"><p class="step-tag">Región Metropolitana</p>
              <p class="resumen">«Santiago» puede ser la <b>comuna de Santiago</b> (el centro), la ciudad entera (el <b>Gran Santiago</b>, 34 comunas) o la <b>Región Metropolitana</b>. Hay que preguntar la comuna.</p>
              <div class="ba3" id="ba3" role="group" aria-label="Elegir zona"></div>
            </div>
            <div class="side-block" style="border-bottom:none"><div id="info" aria-live="polite"></div>
              <p class="foot-note">Gran Santiago: las 32 comunas de la provincia de Santiago, más Puente Alto y San Bernardo. La división por zonas es la de uso habitual, no una división oficial. Población: Censo 2024.</p></div>
          </aside>
          <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        </div>`;
      const ba3 = root.querySelector('#ba3'), info = root.querySelector('#info');
      map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa del Gran Santiago por zonas' });
      map.setScene({ tint: 0.25, labels: false, places: false, equator: false, cantones: false, regions: false, focus: 'all' }, { animate: false });
      map.setAreas(RM.map((d) => ({ id: d.id, d: d.d, z: zOf[d.id], color: colorOf(zOf[d.id]) })));
      // nombres: primero el Gran Santiago (de más a menos población), después el resto
      map.setSectors(RM.slice().sort((a, b) => (zOf[a.id] === NZ) - (zOf[b.id] === NZ) || b.pop - a.pop).map((d) => ({ name: d.name, x: d.x, y: d.y })));
      const bbox = (ids) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; ids.forEach((id) => { const e = map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
      const go = (ids, animate = true) => { const f = map.fit(bbox(ids), 0.06); if (animate) map.flyTo(f, 650); else map.setView(map.clampView(f)); };
      const markSet = (set) => { map.gAreas.classList.toggle('has-sel', !!set); Object.values(map.areaEl).forEach((p) => p.classList.toggle('in-sel', !!set && set.has(+p.dataset.z))); };
      const right = (ids) => { const o = agg(ids); return o.n ? U.num(o.n) + ' casos' : '≈ ' + millones(popOf(ids)); };

      // botones de arriba: siempre visibles
      const btns = {};
      ITEMS.forEach((it) => {
        const ids = it.z.flatMap(idsOf);
        const b = el('button', { type: 'button', class: 'ba3-btn' + (it.sub ? ' sub' : ''), 'aria-pressed': 'false' }, [el('span', { class: 'zsw', style: `--zc:${it.color}` }), el('b', null, it.short), el('small', null, right(ids))]);
        b.addEventListener('click', () => select(it.key));
        btns[it.key] = b; ba3.append(b);
      });

      // información de abajo: lo seleccionado
      function render(it) {
        info.textContent = '';
        const ids = it.z.flatMap(idsOf);
        info.append(el('h2', { class: 'ba-title', tabindex: '-1' }, [el('span', { class: 'zsw', style: `--zc:${it.color}` }), it.title]));
        const p = el('p', { class: 'ba-txt' }); p.innerHTML = it.txt; info.append(p);
        const o = agg(ids);
        const s = el('div'); const nw = (t) => `<span style="white-space:nowrap">${t}</span>`;
        s.innerHTML = `<p class="casos">${nw(`<b>${ids.length}</b> comuna${ids.length === 1 ? '' : 's'}`)} · ${nw(`<b>${millones(popOf(ids))}</b> hab.`)}${o.n ? ` · ${nw(`<b>${U.num(o.n)}</b> casos`)}` : ''}</p>${svcHTML(o)}`; info.append(s);
        it.groups.forEach((g) => {
          if (g.label) { const h = el('button', { type: 'button', class: 'bhead2' }, [el('span', { class: 'zsw', style: `--zc:${g.color}` }), g.label, el('small', null, right(g.ids))]); h.addEventListener('click', () => select(g.key)); info.append(h); }
          const box = el('div', { class: 'chips' });
          g.ids.slice().sort((a, b) => cases(b) - cases(a) || byId[b].pop - byId[a].pop).forEach((id) => {
            const c = el('button', { type: 'button', class: 'chip sec', style: `--zc:${g.color}`, 'data-id': id }, byId[id].name);
            c.addEventListener('click', () => focusPart(id));
            box.append(c);
          });
          info.append(box);
        });
        info.append(el('a', { class: 'btn ghost sm arrow', href: '#/mapa/metropolitana', style: 'margin:.9rem 0 .4rem' }, 'Ver la región en el mapa'));
      }
      function select(key, animate = true) {
        const it = ITEMS.find((x) => x.key === key) || ITEMS[0];
        Object.entries(btns).forEach(([k, b]) => b.setAttribute('aria-pressed', k === it.key ? 'true' : 'false'));
        map.markArea(null);
        markSet(new Set(it.z));
        go(it.z.flatMap(idsOf), animate);
        render(it);
        history.replaceState(null, '', '#/santiago/' + it.key);
      }
      function focusPart(id) {
        map.markArea(id);
        info.querySelectorAll('.chip.sec').forEach((c) => c.classList.toggle('is-active', c.dataset.id === id));
        go([id]);
      }
      map.on('area', (id) => {
        const z = zOf[id], key = z === NZ ? 'resto' : EC.ZONAS[z].id;
        const cur = Object.keys(btns).find((k) => btns[k].getAttribute('aria-pressed') === 'true');
        // dentro del Gran Santiago completo no se cambia de botón: solo se marca la comuna
        if (!(cur === 'gran' && z !== NZ) && cur !== key) select(key, false);
        focusPart(id);
      });
      select(param || 'gran', false);
    }).catch((e) => { console.error(e); root.innerHTML = '<div class="wrap"><p class="empty">No se pudo cargar el mapa de Santiago.</p></div>'; });
    return { destroy: () => { destroyed = true; map && map.destroy(); } };
  };
})();
