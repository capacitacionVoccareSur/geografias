/* Vistas: inicio, mapa único (provincia → partido → localidad) y Buenos Aires. Versión Argentina. */
(function () {
  const EC = (window.EC = window.EC || {});
  const U = EC.util, el = U.el, G = window.EC_GEO, GUIA = window.EC_GUIA;
  const V = (EC.views = {});
  const P = EC.PROVS;
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CITIES = GUIA.ciudades.slice().sort((a, b) => (b.pop || 0) - (a.pop || 0));
  const cityById = (id) => CITIES.find((c) => c.id === id);
  const short = (t) => { const s = t.match(/[^.]+\.(\s|$)/g) || [t]; return (s[0].length < 70 && s[1] ? s[0] + s[1] : s[0]).trim(); };
  const millones = (n) => (n >= 1e6 ? U.num(n / 1e6, 1) + ' M' : U.num(Math.round(n / 1000)) + ' mil');
  // nombre de la división de segundo nivel según la jurisdicción
  const div2 = (prov) => (prov === 'buenos-aires' ? 'Partido' : prov === 'caba' ? 'Barrio' : 'Departamento');
  const FREQ = window.EC_FREQ;
  // todas las listas se ordenan por número de casos (y luego por nombre o población)
  const nProv = (id) => (FREQ.prov[id] ? FREQ.prov[id].n : 0);
  const nPart = (id) => (FREQ.partido[id] ? FREQ.partido[id].n : 0);
  const nLoc = (id) => (FREQ.localidad[id] ? FREQ.localidad[id].n : 0);
  const PROV_ORDER = ['caba'].concat(EC.PROV_IDS.filter((x) => x !== 'caba').sort((a, b) => nProv(b) - nProv(a) || P[a].name.localeCompare(P[b].name, 'es')));
  // casos y servicios más repetidos (barras horizontales)
  const svcHTML = (o, top = 4) => {
    if (!o || !o.n) return '';
    const list = Object.entries(o.s).sort((a, b) => b[1] - a[1]).slice(0, top);
    return `<ul class="svc">${list.map(([k, v]) => `<li><span>${k}</span><i style="--w:${Math.max(3, Math.round((v / o.n) * 100))}%"></i><b>${U.num(Math.round((v / o.n) * 100))} %</b></li>`).join('')}</ul>`;
  };
  const casosHTML = (o, label) => (o && o.n ? `<h3>Casos ${label}</h3><p class="casos"><b>${U.num(o.n)}</b> en el reporte de asistencias</p>${svcHTML(o)}` : '');
  // desplaza solo la lista lateral (scrollIntoView movía toda la página)
  const scrollSide = (b) => { const s = b && b.closest('.atlas-side'); if (s) s.scrollTop = b.offsetTop - s.clientHeight / 2; };
  const water = (id) => (id === 'caba' ? ['Río de la Plata'] : EC.CFG.atlanticCoast.includes(id) ? ['Océano Atlántico'] : []);

  /* ═════════════ Inicio ═════════════ */
  V.home = function (root) {
    const S = EC.STATS;
    root.innerHTML = `
      <section class="hero">
        <div class="wrap hero-grid">
          <div class="hero-copy">
            <div>
              <p class="eyebrow rise">Guía de consulta para ubicar direcciones</p>
              <h1 class="page-title rise d1" tabindex="-1">Geografía<em>de la Argentina</em></h1>
              <p class="lede rise d2">Las direcciones se toman en este orden: <b>provincia, partido y localidad</b>. Están las tres en un solo mapa: toque una provincia y se acerca hasta sus partidos y localidades.</p>
              <div class="hero-actions rise d3">
                <a class="btn arrow" href="#/mapa">Abrir el mapa</a>
              </div>
            </div>
            <div class="hero-meta rise d4">
              ${['noa', 'nea', 'cuyo', 'pampeana', 'patagonia'].map((r) => `<span class="chip"><i class="dot" style="--c:${EC.REGIONS[r].color}"></i>${EC.REGIONS[r].name}</span>`).join('')}
            </div>
          </div>
          <div class="hero-map rise d2"><div class="caption" id="heroCaption">Pasa el cursor por el mapa</div><div id="heroMap" style="height:100%"></div></div>
        </div>
      </section>

      <section class="section" id="ficha">
        <div class="wrap">
          <div class="section-head">
            <h2>El país en seis datos</h2>
            <p>Lo mínimo para ubicarse. El detalle de cada provincia está en el mapa.</p>
          </div>
          <dl class="fact-list">
            ${[
              ['Población', '≈ 46 millones', 'Censo 2022, INDEC'],
              ['División', '24 jurisdicciones', '23 provincias y la Ciudad Autónoma de Buenos Aires (CABA)'],
              ['Regiones', 'Cinco', 'Noroeste, Noreste, Cuyo, Pampeana y Patagonia'],
              ['Capital', 'Buenos Aires', 'La Ciudad Autónoma; no pertenece a ninguna provincia'],
              ['Más poblada', 'Prov. de Buenos Aires', `${U.num((P['buenos-aires'].pop / S.total.pop) * 100, 0)} % de los habitantes, sobre todo en el conurbano`],
              ['Hora', 'UTC−3', 'La misma en todo el país'],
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
            <li><span class="num">01</span><div><h3><a href="#/mapa">Provincia</a></h3><p>Las 23 provincias y la Ciudad de Buenos Aires, con su capital, sus casos y sus localidades más pobladas. Es el primer nivel del mapa.</p></div><div class="meta"><span>24</span></div></li>
            <li><span class="num">02</span><div><h3><a href="#/mapa/buenos-aires">Partido</a></h3><p>Al tocar una provincia aparecen sus partidos (en Buenos Aires), sus departamentos (en el resto del país) o sus 48 barrios (en la Capital), con sus límites y sus localidades.</p></div><div class="meta"><span>560</span></div></li>
            <li><span class="num">03</span><div><h3><a href="#/mapa">Localidad / ciudad</a></h3><p>Al tocar un partido aparecen sus localidades de más de 5 000 habitantes; el buscador del mapa las encuentra por nombre. En Córdoba y Rosario, además, sus barrios por zona.</p></div><div class="meta"><span>${window.EC_LOCALIDADES.length}</span></div></li>
            <li><span class="num">04</span><div><h3><a href="#/buenos-aires">Buenos Aires</a></h3><p>Sección aparte: la diferencia entre la Capital Federal, el Gran Buenos Aires (zonas norte, oeste y sur) y el interior de la provincia, con los casos de cada uno.</p></div><div class="meta"><span>3</span></div></li>
          </ol>
          <div class="extras two" id="division">
            <div class="extra"><h3>Además: partido, departamento, comuna</h3><p>Es lo mismo con distinto nombre: en la provincia de Buenos Aires se dice <b>partido</b>; en el resto del país, <b>departamento</b>; en la Ciudad de Buenos Aires, <b>comuna</b> (15), aunque en la Capital se pregunta el <b>barrio</b>. Un partido reúne varias localidades: «Quilmes» puede ser el partido o la localidad, por eso se pregunta en orden.</p></div>
            <div class="extra"><h3>Además: el barrio</h3><p>La <b>localidad</b> es el pueblo o la ciudad del domicilio. Dentro de una ciudad grande, el <b>barrio</b> ayuda a ubicarlo (en Buenos Aires, Palermo, Caballito o Flores), pero no reemplaza a la localidad: un barrio no es otra ciudad.</p></div>
          </div>
          <p class="foot-note" style="margin-top:var(--s5)">Es una ayuda de contexto: la dirección exacta se confirma siempre con el mapa de despacho o la ubicación que comparte el cliente. El mapa no incluye la Antártida ni las islas Georgias y Sandwich del Sur.</p>
        </div>
      </section>

      <section class="credits">
        <div class="wrap cols">
          <div><h4>Mapas</h4><p>Límites de provincias: Natural Earth (dominio público), referenciales; no sustituyen la cartografía oficial del IGN. Relieve calculado con teselas Terrarium (SRTM y GEBCO, vía AWS Open Data).</p></div>
          <div><h4>Partidos, localidades y barrios</h4><p>Partidos y departamentos: Instituto Geográfico Nacional (IGN), con los nombres oficiales de Georef (datos.gob.ar). Localidades: GeoNames (CC BY 4.0), con los nombres corregidos según el INDEC. Barrios: © colaboradores de OpenStreetMap (ODbL). Pueden tener posiciones aproximadas.</p></div>
          <div><h4>Cifras</h4><p>Población y superficie por provincia: INDEC, Censo 2022. La población de cada localidad es aproximada (GeoNames) y solo sirve para ordenarlas.</p></div>
        </div>
      </section>`;
    const map = new EC.AtlasMap(root.querySelector('#heroMap'), { wheel: 'ctrl', touchPan: false, controls: false, label: 'Mapa de las regiones de la Argentina' });
    map.setScene({ focus: 'all', tint: 0.62, labels: 'provinces', places: 'capitals' }, { animate: false });
    const cap = root.querySelector('#heroCaption');
    map.on('hover', (id) => { cap.textContent = id ? `${P[id].name} · ${EC.REGIONS[P[id].region].name}` : 'Pasa el cursor por el mapa'; });
    map.on('select', (id) => { if (id) location.hash = '#/mapa/' + id; });
    return { destroy: () => map.destroy() };
  };

  /* ═════════════ Mapa único: país → provincia → partido → localidad ═════════════
     Un solo mapa que se acerca al hacer clic. La dirección (#/mapa/prov/partido/localidad) guarda el nivel,
     así «atrás» sube un nivel y un enlace abre directo el lugar. */
  const LOC = window.EC_LOCALIDADES, CITYS = window.EC_SECTORES.ciudades;
  const divPl = (prov) => (div2(prov) === 'Partido' ? 'partidos' : div2(prov) === 'Barrio' ? 'barrios' : 'departamentos');
  const mapaHref = (prov, part, loc) => '#/mapa' + (prov ? '/' + prov + (part ? '/' + part + (loc ? '/' + loc : '') : '') : '');
  // la Capital es una sola localidad: se abre en el nivel de sus barrios
  const locHref = (l) => (l.prov === 'caba' ? mapaHref('caba') : mapaHref(l.prov, l.partido, l.id));
  const cityOf = (l) => l && CITYS.find((c) => c.prov === l.prov && norm(c.name) === norm(l.name));
  // direcciones de las secciones anteriores → mapa único
  V.mapaDesde = function (kind, param) {
    const [a, b] = (param || '').split('/');
    if (kind === 'provincias' || kind === 'partidos') return P[a] ? mapaHref(a, b) : kind === 'partidos' ? mapaHref('buenos-aires') : mapaHref();
    if (kind === 'localidades') { const l = LOC.find((x) => x.id === a); return l ? locHref(l) : mapaHref(); }
    if (kind === 'barrios') { const c = CITYS.find((x) => x.id === a); const l = c && LOC.find((x) => x.prov === c.prov && norm(x.name) === norm(c.name)); return l ? locHref(l) : mapaHref(); }
    return mapaHref();
  };

  V.mapa = function (root, app, param) {
    // notas de la guía y nombre de uso común (el nombre principal es el oficial del INDEC)
    const extra = (l) => { const g = GUIA.ciudades.find((c) => c.prov === l.prov && norm(c.name) === norm(l.name)) || {}; return l.aka && !g.aka ? { ...g, aka: l.aka } : g; };
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Mapa de la Argentina: provincia, partido y localidad</h1>
      <div class="atlas cities" id="mapa">
        <aside class="atlas-side" aria-label="Lugares">
          <div class="side-block">
            <nav class="crumbs-map" id="crumbs" aria-label="Nivel del mapa"></nav>
            <input class="search" type="search" id="q" placeholder="Buscar un lugar…" aria-label="Buscar provincia, partido o localidad" autocomplete="off">
          </div>
          <div class="side-block" style="border-bottom:none"><h2 id="lhead"></h2><ul class="plist" id="list"></ul></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        <aside class="detail" id="detail" aria-label="Ficha" aria-live="polite"></aside>
      </div>`;
    const A = root.querySelector('#mapa'), crumbs = root.querySelector('#crumbs'), q = root.querySelector('#q'), list = root.querySelector('#list'), lhead = root.querySelector('#lhead'), detail = root.querySelector('#detail');
    const map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de provincias, partidos y localidades' });
    const SC_PAIS = { tint: 0.6, labels: 'provinces', places: 'capitals', equator: false, cantones: false, regions: 'provinces' };
    // al acercarse se aclaran los colores y se quitan los nombres de provincias para dar lugar a los partidos
    const layers = (zoom) => { map.layerOverride = zoom ? { tint: 0.3, labels: false, places: false } : {}; map.applyLayers(); };
    const BOX_PAIS = { box: [-75.5, -55.6, -52.5, -21.3] };
    map.setScene({ ...SC_PAIS, focus: BOX_PAIS }, { animate: false });

    // los límites de partidos pesan: se cargan aparte, una sola vez
    let PART = window.EC_PARTIDOS || null;
    const partReady = PART ? Promise.resolve() : U.loadScript('js/partidos-data.js').then(() => { PART = window.EC_PARTIDOS; });
    partReady.catch(() => {});
    const partsOf = (prov) => PART.filter((d) => d.prov === prov).sort((a, b) => nPart(b.id) - nPart(a.id) || a.name.localeCompare(b.name, 'es', { numeric: true }));
    const locsOf = (partId) => LOC.filter((l) => l.partido === partId).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop);
    // la Capital se pinta por zonas (centro, norte, oeste, sur)
    const CABA = CITYS.find((c) => c.prov === 'caba');
    const cabaZone = {};
    if (CABA) CABA.zonas.forEach((z, i) => z.sectores.forEach((s) => (cabaZone[norm(s.name)] = i)));

    let st = { prov: null, part: null, loc: null }, city = null;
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
      map.setAreas(ds.map((d) => { const z = prov === 'caba' ? cabaZone[norm(d.name)] : undefined; return z != null ? { id: d.id, d: d.d, z, color: CABA.zonas[z].color } : { id: d.id, d: d.d }; }));
      // los nombres de más casos primero: si chocan, se ocultan los de menos casos
      map.setSectors(ds.map((d) => ({ name: d.name, x: d.x, y: d.y })));
    }
    function areasCity(c) {
      if (areasKey === 'c:' + c.id) return;
      areasKey = 'c:' + c.id;
      map.setAreas(c.areas.map((a) => ({ ...a, color: c.zonas[a.z].color })));
      map.setSectors(c.zonas.flatMap((z) => z.sectores.map((s) => ({ name: s.name, x: s.x, y: s.y }))));
    }
    function areasNone() { if (areasKey === null) return; areasKey = null; map.setAreas([]); map.setSectors([]); }
    const marker = (l) => ({ id: l.id, x: l.x, y: l.y, type: 'ciudad', glyph: '', typeName: 'Localidad', label: l.name, note: P[l.prov].name });

    /* lista de la izquierda */
    const item = (label, sub, right, href, current) => {
      const b = el('button', { type: 'button', 'aria-current': current ? 'true' : 'false' }, [sub ? el('span', null, [label, el('em', { class: 'sub' }, sub)]) : label, el('small', null, right || '')]);
      b.addEventListener('click', () => { q.value = ''; go(href); });
      return b;
    };
    const casos = (n, alt) => (n ? U.num(n) + ' casos' : alt || '');
    const head = (t, n) => { lhead.innerHTML = `${t} <span class="mono" style="color:var(--muted)">(${n})</span>`; };
    const lh = (t) => el('li', { class: 'lh' }, t);
    function renderList() {
      list.innerHTML = '';
      const f = norm(q.value.trim());
      if (f) return renderSearch(f);
      const { prov, part, loc } = st;
      if (!prov) {
        head('Provincias por número de casos', PROV_ORDER.length);
        PROV_ORDER.forEach((id) => {
          const b = item(P[id].name, null, casos(nProv(id), P[id].capitalShort), mapaHref(id));
          b.dataset.id = id;
          b.addEventListener('pointerenter', () => map.setHover(id));
          b.addEventListener('pointerleave', () => map.setHover(null));
          list.append(el('li', null, b));
        });
        list.append(lh('Localidades con más casos'));
        LOC.filter((l) => nLoc(l.id)).sort((a, b) => nLoc(b.id) - nLoc(a.id)).slice(0, 12)
          .forEach((l) => list.append(el('li', null, item(l.name, P[l.prov].name, casos(nLoc(l.id)), locHref(l)))));
        return;
      }
      const locs = part && prov !== 'caba' ? locsOf(part.id) : [];
      if (part && locs.length) {
        head('Localidades de ' + part.name, locs.length);
        locs.forEach((l) => list.append(el('li', null, item(l.name, null, casos(nLoc(l.id), '≈ ' + millones(l.pop)), locHref(l), loc && loc.id === l.id))));
        return;
      }
      const ds = partsOf(prov);
      head(divPl(prov)[0].toUpperCase() + divPl(prov).slice(1) + ' por número de casos', ds.length);
      ds.forEach((d) => list.append(el('li', null, item(d.name, null, casos(nPart(d.id)), mapaHref(prov, d.id), part && part.id === d.id))));
      const cur = list.querySelector('[aria-current="true"]'); if (cur) scrollSide(cur);
    }
    function renderSearch(f) {
      const hits = [];
      PROV_ORDER.forEach((id) => { if (norm(P[id].name + ' ' + P[id].capital).includes(f)) hits.push([0, -nProv(id), item(P[id].name, 'Provincia', casos(nProv(id)), mapaHref(id))]); });
      if (PART) PART.forEach((d) => { if (norm(d.name).includes(f)) hits.push([1, -nPart(d.id), item(d.name, div2(d.prov) + ' · ' + P[d.prov].name, casos(nPart(d.id)), mapaHref(d.prov, d.id))]); });
      LOC.forEach((l) => { if (norm(l.name + ' ' + (extra(l).aka || '')).includes(f)) hits.push([2, -nLoc(l.id) * 1e7 - l.pop, item(l.name, 'Localidad · ' + P[l.prov].name, casos(nLoc(l.id), '≈ ' + millones(l.pop)), locHref(l))]); });
      hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      head('Resultados', hits.length);
      hits.slice(0, 60).forEach((h) => list.append(el('li', null, h[2])));
      if (!hits.length) list.append(el('li', { class: 'empty' }, 'Ningún lugar con ese nombre (las localidades son las de más de 5 000 habitantes).'));
    }

    /* ruta de arriba: Argentina › provincia › partido › localidad */
    function renderCrumbs() {
      const c = [['Argentina', mapaHref()]];
      if (st.prov) c.push([P[st.prov].name, mapaHref(st.prov)]);
      if (st.part) c.push([st.part.name, mapaHref(st.prov, st.part.id)]);
      if (st.loc) c.push([st.loc.name, null]);
      crumbs.innerHTML = c.map(([t, h], i) => (i === c.length - 1 ? `<span aria-current="location">${esc(t)}</span>` : `<a href="${h}">${esc(t)}</a><i aria-hidden="true">›</i>`)).join('');
    }

    /* ficha de la derecha */
    const zsw = (color) => `<span class="zsw" style="--zc:${color}"></span>`;
    function fichaProv(id) {
      const p = P[id], reg = EC.REGIONS[p.region];
      const adj = (G.adjacency[id] || []).slice().sort((a, b) => P[a].name.localeCompare(P[b].name, 'es'));
      const ext = (G.borders[id] || []).concat(water(id));
      const cities = id === 'caba' ? [] : LOC.filter((x) => x.prov === id).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop).slice(0, 6);
      return `
        <button class="close" type="button" aria-label="Volver al país">×</button>
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${p.name}</h2>
        <dl class="grid">
          <div><dt>Capital</dt><dd>${esc(p.capital)}${p.capitalAlt != null ? `<br><small>≈ ${U.num(p.capitalAlt)} m s. n. m.</small>` : ''}</dd></div>
          <div><dt>Población</dt><dd>${millones(p.pop)}<br><small>Censo 2022</small></dd></div>
        </dl>
        <p style="margin-top:1.1rem">${U.tidy(short(p.resumen))}</p>
        ${id === 'buenos-aires' || id === 'caba' ? '<p class="note-plain">«Buenos Aires» puede ser la Capital, el Gran Buenos Aires o el interior de la provincia: <a href="#/buenos-aires">ver la diferencia</a>.</p>' : ''}
        ${casosHTML(FREQ.prov[id], 'en la provincia')}
        <p class="note-plain">Se divide en <b>${PART ? partsOf(id).length + ' ' : ''}${divPl(id)}</b>. Toque uno en el mapa o en la lista para acercarse.</p>
        ${id === 'caba' && CABA ? `<h3>Zonas de la Capital</h3><ul class="zleg">${CABA.zonas.map((z) => `<li>${zsw(z.color)}${esc(z.name)}</li>`).join('')}</ul>` : ''}
        ${cities.length ? `<h3>Localidades más pobladas</h3><ul class="reflist">${cities.map((x) => `<li><a class="rowlink" href="${locHref(x)}"><span>${esc(x.name)}</span><small>≈ ${millones(x.pop)}</small></a></li>`).join('')}</ul>` : ''}
        <h3>Limita con</h3>
        <div class="neigh">${adj.map((a) => `<a class="chip" href="${mapaHref(a)}">${P[a].name}</a>`).join('')}${ext.map((e) => `<span class="chip ext">${e}</span>`).join('')}</div>`;
    }
    function fichaPart(d) {
      const prov = d.prov, locs = prov === 'caba' ? [] : locsOf(d.id);
      const z = prov === 'caba' ? cabaZone[norm(d.name)] : undefined;
      return `
        <button class="close" type="button" aria-label="Volver a ${esc(P[prov].name)}">×</button>
        <p class="eyebrow" style="margin:0">${div2(prov)} · ${P[prov].name}</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(d.name)}</h2>
        ${z != null ? `<p class="aka">${zsw(CABA.zonas[z].color)}Zona ${esc(CABA.zonas[z].name.toLowerCase())} de la Capital</p>` : ''}
        ${casosHTML(FREQ.partido[d.id], 'en ' + (prov === 'caba' ? 'el barrio' : 'el ' + div2(prov).toLowerCase()))}
        ${prov === 'caba' ? '' : locs.length
          ? `<h3>Localidades</h3><ul class="reflist">${locs.map((l) => `<li><a class="rowlink" href="${locHref(l)}"><span>${esc(l.name)}</span><small>${nLoc(l.id) ? U.num(nLoc(l.id)) + ' casos' : '≈ ' + millones(l.pop)}</small></a></li>`).join('')}</ul><p class="foot-note">Solo las localidades de más de 5 000 habitantes.</p>`
          : '<p class="note-plain">No tiene localidades de más de 5 000 habitantes en esta lista.</p>'}`;
    }
    function fichaLoc(l) {
      const p = P[l.prov], reg = EC.REGIONS[p.region], x = extra(l);
      const nz = city ? city.zonas.filter((z) => z.sectores.length) : [];
      return `
        <button class="close" type="button" aria-label="Volver a ${esc(st.part.name)}">×</button>
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${esc(l.name)}</h2>
        ${x.aka ? `<p class="aka">También: ${esc(x.aka)}</p>` : ''}
        <dl class="grid">
          <div><dt>Provincia</dt><dd><a href="${mapaHref(p.id)}">${p.name}</a></dd></div>
          <div><dt>${div2(l.prov)}</dt><dd><a href="${mapaHref(l.prov, st.part.id)}">${esc(st.part.name)}</a></dd></div>
          <div><dt>Habitantes</dt><dd>≈ ${millones(l.pop)}<br><small>aproximado</small></dd></div>
          <div><dt>Capital</dt><dd>${norm(p.capital) === norm(l.name) || norm(p.capitalShort || '') === norm(l.name) ? 'Sí, de la provincia' : 'No'}</dd></div>
        </dl>
        ${x.nota ? `<p class="note-plain">${esc(x.nota)}</p>` : ''}
        ${FREQ.localidad[l.id] ? casosHTML(FREQ.localidad[l.id], 'en la localidad') : casosHTML(FREQ.partido[l.partido], 'en el ' + div2(l.prov).toLowerCase())}
        ${nz.length ? `<h3>Barrios por zona</h3>${nz.map((z) => `<p class="zname">${zsw(z.color)}${esc(z.name)}</p><div class="chips">${z.sectores.map((s) => `<button type="button" class="chip sec" style="--zc:${z.color}" data-sec="${s.id}">${esc(s.name)}</button>`).join('')}</div>`).join('')}<p class="foot-note">Toque un barrio para verlo en el mapa. Límites de OpenStreetMap: referenciales, no oficiales.</p>` : ''}`;
    }
    function renderDetail() {
      A.classList.toggle('has-detail', !!st.prov);
      if (!st.prov) { detail.innerHTML = ''; return; }
      detail.innerHTML = st.loc ? fichaLoc(st.loc) : st.part ? fichaPart(st.part) : fichaProv(st.prov);
      detail.querySelector('.close').onclick = () => go(up());
      detail.querySelectorAll('[data-sec]').forEach((b) => (b.onclick = () => focusSector(b.dataset.sec)));
      detail.scrollTop = 0;
    }
    function focusSector(id) {
      map.markArea(id);
      detail.querySelectorAll('[data-sec]').forEach((b) => b.classList.toggle('is-active', b.dataset.sec === id));
      fly(bbox([id]), true);
    }

    /* aplica el nivel que dice la dirección */
    async function apply(p) {
      const my = ++tok;
      let [prov, partId, locId] = (p || '').split('/');
      if (!P[prov]) prov = null;
      if (prov && !PART) {
        lhead.textContent = 'Cargando partidos…'; list.innerHTML = '';
        try { await partReady; } catch (e) { console.error(e); lhead.textContent = 'No se pudieron cargar los partidos.'; return; }
        if (my !== tok || destroyed) return;
      }
      const part = prov && partId ? PART.find((d) => d.id === partId && d.prov === prov) || null : null;
      const loc = part && locId ? LOC.find((l) => l.id === locId && l.partido === part.id) || null : null;
      const canon = mapaHref(prov, part && part.id, loc && loc.id);
      if (location.hash !== canon) history.replaceState(null, '', canon);
      st = { prov, part, loc };
      // el contorno de la Capital de Natural Earth es mucho más grande que la ciudad y tapa partidos del conurbano
      A.classList.toggle('in-caba', prov === 'caba' || prov === 'buenos-aires');
      city = cityOf(loc);
      const animate = !first; first = false;
      if (!prov) {
        areasNone(); map.setMarkers([]);
        A.classList.remove('zoom');
        map.select(null, { announce: false });
        layers(false);
        map.flyTo(BOX_PAIS, animate ? 900 : 0);
      } else {
        map.select(prov, { announce: false });
        // el contorno de la provincia (Natural Earth) es muy simplificado: al acercarse, o donde no coincide
        // con los partidos (Capital y conurbano), mandan los límites de los partidos
        if (part || prov === 'caba' || prov === 'buenos-aires') map.selPath.setAttribute('d', '');
        if (city) areasCity(city); else areasProv(prov);
        // al acercarse, el color de la provincia lo llevan los partidos del IGN (el relleno de Natural Earth no coincide con sus límites)
        A.classList.toggle('zoom', !city); A.style.setProperty('--pfill', getComputedStyle(map.fillEl[prov]).getPropertyValue('--rc') || 'var(--paper)');
        layers(true);
        map.markZone(null);
        map.markArea(part && !city ? part.id : null);
        if (loc) {
          map.setMarkers(locsOf(part.id).map(marker)); map.markActive(loc.id);
          if (city) fly(bbox(city.areas.map((a) => a.id)), animate);
          else { const [lo, la] = U.unproject(loc.x, loc.y); map.flyTo(map.resolveFocus({ box: [lo - 0.45, la - 0.35, lo + 0.45, la + 0.35] }), animate ? 750 : 0); }
        } else if (part) {
          map.setMarkers(prov === 'caba' ? [] : locsOf(part.id).map(marker));
          fly(bbox([part.id]), animate);
        } else {
          map.setMarkers(prov === 'caba' ? [] : LOC.filter((l) => l.prov === prov).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop).slice(0, 10).map(marker));
          fly(bbox(Object.keys(map.areaEl)), animate);
        }
      }
      renderCrumbs(); renderList(); renderDetail();
      if (animate) { const h = detail.querySelector('h2'); if (h && A.classList.contains('has-detail')) h.focus({ preventScroll: true }); }
    }

    map.on('select', (id) => { if (id && id !== st.prov) go(mapaHref(id)); });
    map.on('area', (id) => { if (city) focusSector(id); else if (st.prov) go(mapaHref(st.prov, id)); });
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

  /* ═════════════ 4 · Buenos Aires: Capital, GBA por zonas e interior ═════════════ */
  V.bsas = function (root, app, param) {
    root.innerHTML = '<h1 class="sr-only page-title" tabindex="-1">Buenos Aires</h1><div class="wrap"><p class="empty" style="padding-top:3rem">Cargando…</p></div>';
    let map = null, destroyed = false;
    U.loadScript('js/partidos-data.js').then(() => {
      if (destroyed) return;
      const PART = window.EC_PARTIDOS;
      const byName = (n) => PART.find((d) => d.prov === 'buenos-aires' && norm(d.name) === norm(n));
      const Z = [
        { color: '#8a5a2b', ids: PART.filter((d) => d.prov === 'caba').map((d) => d.id) },
        { color: '#3f7da6', names: ['Vicente López', 'San Isidro', 'San Fernando', 'Tigre', 'General San Martín', 'San Miguel', 'Malvinas Argentinas', 'José C. Paz', 'Pilar', 'Escobar'] },
        { color: '#5f8f55', names: ['La Matanza', 'Morón', 'Tres de Febrero', 'Hurlingham', 'Ituzaingó', 'Merlo', 'Moreno', 'General Rodríguez', 'Marcos Paz'] },
        { color: '#c75b3c', names: ['Avellaneda', 'Lanús', 'Lomas de Zamora', 'Quilmes', 'Berazategui', 'Florencio Varela', 'Almirante Brown', 'Esteban Echeverría', 'Ezeiza', 'Presidente Perón', 'San Vicente', 'Cañuelas', 'La Plata'] },
      ];
      Z.slice(1).forEach((z) => { z.ids = z.names.map(byName).filter(Boolean).map((d) => d.id); });
      const gbaIds = new Set(Z.slice(1).flatMap((z) => z.ids));
      Z.push({ color: '#b9a774', ids: PART.filter((d) => d.prov === 'buenos-aires' && !gbaIds.has(d.id)).map((d) => d.id) });
      const zOf = {}; Z.forEach((z, i) => z.ids.forEach((id) => (zOf[id] = i)));
      const cases = (id) => (FREQ.partido[id] ? FREQ.partido[id].n : 0);
      const nameOf = (id) => PART.find((d) => d.id === id).name;
      // casos y servicios sumados de varios partidos
      const agg = (ids) => { const o = { n: 0, s: {} }; ids.forEach((id) => { const f = FREQ.partido[id]; if (!f) return; o.n += f.n; Object.entries(f.s).forEach(([k, v]) => (o.s[k] = (o.s[k] || 0) + v)); }); return o; };
      const B = FREQ.ba || {};
      const ITEMS = [
        { key: 'capital', title: 'Capital Federal (CABA)', short: 'Capital Federal', z: [0], color: Z[0].color, o: B.capital,
          txt: 'La <b>Ciudad Autónoma de Buenos Aires</b> («Capital Federal») no es parte de la provincia: es una jurisdicción aparte. Se divide en <b>48 barrios</b>. Se pregunta el barrio.',
          groups: [{ ids: Z[0].ids, color: Z[0].color }], link: ['#/mapa/caba', 'Ver sus barrios en el mapa'] },
        { key: 'gba', title: 'Gran Buenos Aires (GBA)', short: 'Gran Buenos Aires', z: [1, 2, 3], color: Z[2].color, o: B.gba,
          txt: 'El <b>Gran Buenos Aires</b> («conurbano») son los partidos de la provincia que rodean a la Capital. Se dividen en <b>Zona Norte, Zona Oeste y Zona Sur</b>. Se pregunta el partido y la localidad.',
          groups: [1, 2, 3].map((i) => ({ label: ['', 'Zona Norte', 'Zona Oeste', 'Zona Sur'][i], key: ['', 'norte', 'oeste', 'sur'][i], ids: Z[i].ids, color: Z[i].color })) },
        { key: 'norte', title: 'GBA · Zona Norte', short: 'Zona Norte', sub: true, z: [1], color: Z[1].color, o: agg(Z[1].ids),
          txt: 'Al norte de la Capital, sobre el Río de la Plata y hacia Pilar y Escobar: Vicente López, San Isidro, San Fernando, Tigre, San Martín, San Miguel…',
          groups: [{ ids: Z[1].ids, color: Z[1].color }] },
        { key: 'oeste', title: 'GBA · Zona Oeste', short: 'Zona Oeste', sub: true, z: [2], color: Z[2].color, o: agg(Z[2].ids),
          txt: 'Al oeste de la Capital: La Matanza (el partido más poblado del país), Morón, Tres de Febrero, Merlo, Moreno…',
          groups: [{ ids: Z[2].ids, color: Z[2].color }] },
        { key: 'sur', title: 'GBA · Zona Sur', short: 'Zona Sur', sub: true, z: [3], color: Z[3].color, o: agg(Z[3].ids),
          txt: 'Al sur del Riachuelo: Avellaneda, Lanús, Lomas de Zamora, Quilmes, Almirante Brown… hasta La Plata.',
          groups: [{ ids: Z[3].ids, color: Z[3].color }] },
        { key: 'interior', title: 'Interior de la provincia', short: 'Interior', z: [4], color: Z[4].color, o: B.interior,
          txt: 'El resto de la <b>provincia de Buenos Aires</b>, fuera del conurbano: La Costa, Mar del Plata (partido de General Pueyrredón), Bahía Blanca, Tandil, Junín… Se pregunta el partido y la localidad.',
          groups: [{ ids: Z[4].ids.filter((id) => cases(id) >= 3), color: Z[4].color }] },
      ];
      root.innerHTML = `
        <h1 class="sr-only page-title" tabindex="-1">Buenos Aires: Capital, Gran Buenos Aires e interior</h1>
        <div class="atlas sectors" id="bsas">
          <aside class="atlas-side" aria-label="Capital, GBA e interior">
            <div class="side-block"><p class="step-tag">Buenos Aires</p>
              <p class="resumen">«Buenos Aires» puede ser tres cosas distintas: la <b>Capital</b>, el <b>Gran Buenos Aires</b> que la rodea o el <b>interior</b> de la provincia. Hay que aclararlo siempre.</p>
              <div class="ba3" id="ba3" role="group" aria-label="Elegir zona"></div>
            </div>
            <div class="side-block" style="border-bottom:none"><div id="info" aria-live="polite"></div>
              <p class="foot-note">Casos: reporte de asistencias de ${FREQ.desde.split('-').reverse().join('/')} a ${FREQ.hasta.split('-').reverse().join('/')}. En el sistema, «GBA» incluye ${Z.slice(1, 4).reduce((a, z) => a + z.ids.length, 0)} partidos: los 24 del conurbano y otros cercanos, como Pilar, Escobar y La Plata.</p></div>
          </aside>
          <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        </div>`;
      const ba3 = root.querySelector('#ba3'), info = root.querySelector('#info');
      map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de Capital, Gran Buenos Aires e interior' });
      map.setScene({ tint: 0.25, labels: false, places: false, equator: false, cantones: false, regions: false, focus: 'all' }, { animate: false });
      map.setAreas(PART.filter((d) => zOf[d.id] != null).map((d) => ({ id: d.id, d: d.d, z: zOf[d.id], color: Z[zOf[d.id]].color })));
      const labels = PART.filter((d) => zOf[d.id] > 0 && zOf[d.id] < 4).map((d) => ({ name: d.name, x: d.x, y: d.y }));
      const cabaC = PART.filter((d) => d.prov === 'caba'); labels.push({ name: 'CAPITAL', x: cabaC.reduce((a, d) => a + d.x, 0) / cabaC.length, y: cabaC.reduce((a, d) => a + d.y, 0) / cabaC.length });
      // interior: todos los partidos, los de más casos primero (si chocan, se ocultan los de menos casos)
      PART.filter((d) => zOf[d.id] === 4).sort((a, b) => cases(b.id) - cases(a.id) || a.name.localeCompare(b.name, 'es'))
        .forEach((d) => labels.push({ name: d.name, x: d.x, y: d.y }));
      map.setSectors(labels);
      const bbox = (ids) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; ids.forEach((id) => { const e = map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
      const go = (ids, animate = true) => { const f = map.fit(bbox(ids), 0.06); if (animate) map.flyTo(f, 650); else map.setView(map.clampView(f)); };
      const markSet = (set) => { map.gAreas.classList.toggle('has-sel', !!set); Object.values(map.areaEl).forEach((p) => p.classList.toggle('in-sel', !!set && set.has(+p.dataset.z))); };

      // botones de arriba: siempre visibles
      const btns = {};
      ITEMS.forEach((it) => {
        const b = el('button', { type: 'button', class: 'ba3-btn' + (it.sub ? ' sub' : ''), 'aria-pressed': 'false' }, [el('span', { class: 'zsw', style: `--zc:${it.color}` }), el('b', null, it.short), el('small', null, it.o && it.o.n ? U.num(it.o.n) + ' casos' : '')]);
        b.addEventListener('click', () => select(it.key));
        btns[it.key] = b; ba3.append(b);
      });

      // información de abajo: lo seleccionado
      function render(it) {
        info.textContent = '';
        info.append(el('h2', { class: 'ba-title', tabindex: '-1' }, [el('span', { class: 'zsw', style: `--zc:${it.color}` }), it.title]));
        const p = el('p', { class: 'ba-txt' }); p.innerHTML = it.txt; info.append(p);
        if (it.o && it.o.n) { const s = el('div'); s.innerHTML = `<p class="casos"><b>${U.num(it.o.n)}</b> casos en el reporte</p>${svcHTML(it.o)}`; info.append(s); }
        if (it.link) info.append(el('a', { class: 'btn ghost sm arrow', href: it.link[0], style: 'margin:.2rem 0 .8rem' }, it.link[1]));
        it.groups.forEach((g) => {
          if (g.label) { const h = el('button', { type: 'button', class: 'bhead2' }, [el('span', { class: 'zsw', style: `--zc:${g.color}` }), g.label, el('small', null, U.num(agg(g.ids).n) + ' casos')]); h.addEventListener('click', () => select(g.key)); info.append(h); }
          const box = el('div', { class: 'chips' });
          g.ids.slice().sort((a, b) => cases(b) - cases(a) || nameOf(a).localeCompare(nameOf(b), 'es')).forEach((id) => {
            const n = cases(id);
            const c = el('button', { type: 'button', class: 'chip sec', style: `--zc:${g.color}`, 'data-id': id }, nameOf(id) + (n ? ' · ' + n : ''));
            c.addEventListener('click', () => focusPart(id));
            box.append(c);
          });
          info.append(box);
        });
      }
      function select(key, animate = true) {
        const it = ITEMS.find((x) => x.key === key) || ITEMS[1];
        Object.entries(btns).forEach(([k, b]) => b.setAttribute('aria-pressed', k === it.key ? 'true' : 'false'));
        map.markArea(null);
        markSet(new Set(it.z));
        go(it.z.flatMap((z) => Z[z].ids), animate);
        render(it);
        history.replaceState(null, '', '#/buenos-aires/' + it.key);
      }
      function focusPart(id) {
        map.markArea(id);
        info.querySelectorAll('.chip.sec').forEach((c) => c.classList.toggle('is-active', c.dataset.id === id));
        go([id]);
      }
      map.on('area', (id) => {
        const z = zOf[id];
        const key = z === 0 ? 'capital' : z === 4 ? 'interior' : ['', 'norte', 'oeste', 'sur'][z];
        if (!btns[key] || btns[key].getAttribute('aria-pressed') !== 'true') select(key, false);
        focusPart(id);
      });
      select(param || 'gba', false);
    }).catch((e) => { console.error(e); root.innerHTML = '<div class="wrap"><p class="empty">No se pudo cargar el mapa de Buenos Aires.</p></div>'; });
    return { destroy: () => { destroyed = true; map && map.destroy(); } };
  };

})();
