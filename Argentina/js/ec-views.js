/* Vistas: inicio y las tres secciones (Provincia → Ciudad → Sector). Versión Argentina. */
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
              <p class="lede rise d2">Las direcciones se toman en este orden: <b>provincia, partido y localidad</b>. Aquí están las tres, en un mapa.</p>
              <div class="hero-actions rise d3">
                <a class="btn arrow" href="#/provincias">Empezar por la provincia</a>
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
            <p>Lo mínimo para ubicarse. El detalle de cada provincia está en la primera sección.</p>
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
            <li><span class="num">01</span><div><h3><a href="#/provincias">Provincia</a></h3><p>Las 23 provincias y la Ciudad de Buenos Aires en el mapa, con su capital y sus localidades más pobladas.</p></div><div class="meta"><span>24</span></div></li>
            <li><span class="num">02</span><div><h3><a href="#/partidos">Partido</a></h3><p>Los partidos de la provincia de Buenos Aires, los departamentos del resto del país y las comunas de la Ciudad, con sus límites y sus localidades.</p></div><div class="meta"><span>525</span></div></li>
            <li><span class="num">03</span><div><h3><a href="#/localidades">Localidad / ciudad</a></h3><p>Las ${window.EC_LOCALIDADES.length} localidades de más de 5 000 habitantes, con su partido y su provincia. En Buenos Aires, Córdoba y Rosario, además, sus barrios por zona.</p></div><div class="meta"><span>${window.EC_LOCALIDADES.length}</span></div></li>
            <li><span class="num">04</span><div><h3><a href="#/buenos-aires">Buenos Aires</a></h3><p>La diferencia entre la Capital Federal, el Gran Buenos Aires (zonas norte, oeste y sur) y el interior de la provincia, con los casos de cada uno.</p></div><div class="meta"><span>3</span></div></li>
          </ol>
          <div class="extras two" id="division">
            <div class="extra"><h3>Además: partido, departamento, comuna</h3><p>Es lo mismo con distinto nombre: en la provincia de Buenos Aires se dice <b>partido</b>; en el resto del país, <b>departamento</b>; en la Ciudad de Buenos Aires, <b>comuna</b> (15), aunque en la Capital se pregunta el <b>barrio</b>. Un partido reúne varias localidades: «Quilmes» puede ser el partido o la localidad, por eso se pregunta en orden.</p></div>
            <div class="extra"><h3>Además: el barrio</h3><p>La <b>localidad</b> es el pueblo o la ciudad del domicilio. Dentro de una ciudad grande, el <b>barrio</b> ayuda a ubicarlo (en Buenos Aires, Palermo, Caballito o Flores), pero no reemplaza a la localidad: un barrio no es otra ciudad.</p></div>
          </div>
          <p class="foot-note" style="margin-top:var(--s5)">Es una ayuda de contexto: la dirección exacta se confirma siempre con el mapa de despacho o la ubicación que comparte el cliente. El mapa no incluye la Antártida ni las islas del Atlántico Sur.</p>
        </div>
      </section>

      <section class="credits">
        <div class="wrap cols">
          <div><h4>Mapas</h4><p>Límites de provincias: Natural Earth (dominio público), referenciales; no sustituyen la cartografía oficial del IGN. Relieve calculado con teselas Terrarium (SRTM y GEBCO, vía AWS Open Data).</p></div>
          <div><h4>Partidos, localidades y barrios</h4><p>Localidades: GeoNames (CC BY 4.0). Partidos, departamentos y comunas: geoBoundaries. Barrios: © colaboradores de OpenStreetMap (ODbL). Pueden tener posiciones aproximadas.</p></div>
          <div><h4>Cifras</h4><p>Población y superficie por provincia: INDEC, Censo 2022. La población de cada localidad es aproximada (GeoNames) y solo sirve para ordenarlas.</p></div>
        </div>
      </section>`;
    const map = new EC.AtlasMap(root.querySelector('#heroMap'), { wheel: 'ctrl', touchPan: false, controls: false, label: 'Mapa de las regiones de la Argentina' });
    map.setScene({ focus: 'all', tint: 0.62, labels: 'provinces', places: 'capitals' }, { animate: false });
    const cap = root.querySelector('#heroCaption');
    map.on('hover', (id) => { cap.textContent = id ? `${P[id].name} · ${EC.REGIONS[P[id].region].name}` : 'Pasa el cursor por el mapa'; });
    map.on('select', (id) => { if (id) location.hash = '#/provincias/' + id; });
    return { destroy: () => map.destroy() };
  };

  /* ═════════════ 1 · Provincia ═════════════ */
  V.provincias = function (root, app, param) {
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Provincias de la Argentina</h1>
      <div class="atlas" id="atlas">
        <aside class="atlas-side" aria-label="Provincias">
          <div class="side-block"><p class="step-tag">1 · Provincias</p><input class="search" type="search" id="q" placeholder="Buscar provincia o capital…" aria-label="Buscar provincia o capital" autocomplete="off"></div>
          <div class="side-block" style="border-bottom:none"><h2>Por número de casos <span id="count" class="mono" style="color:var(--muted)"></span></h2><ul class="plist" id="plist"></ul></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        <aside class="detail" id="detail" aria-label="Ficha de la provincia" aria-live="polite"></aside>
      </div>`;
    const A = root.querySelector('#atlas'), detail = root.querySelector('#detail'), plist = root.querySelector('#plist'), q = root.querySelector('#q'), count = root.querySelector('#count');
    const map = new EC.AtlasMap(root.querySelector('#map'));
    map.setScene({ focus: { box: [-75.5, -55.6, -52.5, -21.3] }, tint: 0.6, labels: 'provinces', places: 'capitals', equator: false, cantones: false, regions: 'provinces' }, { animate: false });
    const buttons = {};
    function buildList(filter = '') {
      plist.innerHTML = ''; let n = 0;
      for (const id of PROV_ORDER) {
        if (filter && !norm(P[id].name + ' ' + P[id].capital).includes(filter)) continue;
        n++;
        const b = el('button', { type: 'button', 'data-id': id, 'aria-current': map.selected === id ? 'true' : 'false' }, [P[id].name, el('small', null, nProv(id) ? U.num(nProv(id)) + ' casos' : P[id].capitalShort)]);
        b.addEventListener('click', () => map.select(id, { fly: true }));
        b.addEventListener('pointerenter', () => map.setHover(id));
        b.addEventListener('pointerleave', () => map.setHover(null));
        buttons[id] = b; plist.append(el('li', null, b));
      }
      count.textContent = `(${n})`;
    }
    buildList();
    q.addEventListener('input', () => buildList(norm(q.value.trim())));

    function showDetail(id) {
      A.classList.toggle('has-detail', !!id);
      if (!id) { detail.innerHTML = ''; return; }
      const p = P[id], reg = EC.REGIONS[p.region];
      const adj = (G.adjacency[id] || []).slice().sort((a, b) => P[a].name.localeCompare(P[b].name, 'es'));
      const ext = (G.borders[id] || []).concat(water(id));
      const cities = window.EC_LOCALIDADES.filter((x) => x.prov === id).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop).slice(0, 6);
      detail.innerHTML = `
        <button class="close" type="button" aria-label="Cerrar ficha">×</button>
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${p.name}</h2>
        <dl class="grid">
          <div><dt>Capital</dt><dd>${esc(p.capital)}${p.capitalAlt != null ? `<br><small>≈ ${U.num(p.capitalAlt)} m s. n. m.</small>` : ''}</dd></div>
          <div><dt>Población</dt><dd>${millones(p.pop)}<br><small>Censo 2022</small></dd></div>
        </dl>
        <p style="margin-top:1.1rem">${U.tidy(short(p.resumen))}</p>
        ${id === 'buenos-aires' || id === 'caba' ? '<p class="note-plain">«Buenos Aires» puede ser la Capital, el Gran Buenos Aires o el interior de la provincia: <a href="#/buenos-aires">ver la diferencia</a>.</p>' : ''}
        ${casosHTML(FREQ.prov[id], 'en la provincia')}
        <a class="btn arrow" href="#/partidos/${id}" style="margin-top:1rem">Ver sus ${div2(id) === 'Partido' ? 'partidos' : div2(id) === 'Barrio' ? 'barrios' : 'departamentos'}</a>
        ${cities.length ? `<h3>Localidades más pobladas</h3><ul class="reflist">${cities.map((x) => `<li><a class="rowlink" href="#/localidades/${x.id}"><span>${esc(x.name)}</span><small>≈ ${millones(x.pop)}</small></a></li>`).join('')}</ul>` : ''}
        <h3>Limita con</h3>
        <div class="neigh">${adj.map((a) => `<button class="chip" type="button" data-go="${a}">${P[a].name}</button>`).join('')}${ext.map((e) => `<span class="chip ext">${e}</span>`).join('')}</div>`;
      detail.querySelector('.close').onclick = () => map.select(null);
      detail.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => map.select(b.dataset.go, { fly: true })));
      detail.scrollTop = 0;
    }
    map.on('select', (id) => {
      showDetail(id);
      Object.entries(buttons).forEach(([k, b]) => b.setAttribute('aria-current', k === id ? 'true' : 'false'));
      if (id && buttons[id]) buttons[id].scrollIntoView({ block: 'nearest' });
      history.replaceState(null, '', id ? '#/provincias/' + id : '#/provincias');
    });
    map.on('hover', (id) => Object.entries(buttons).forEach(([k, b]) => b.classList.toggle('is-hover', k === id)));
    if (param && P[param]) setTimeout(() => map.select(param, { fly: true }), 60);
    return { destroy: () => map.destroy() };
  };

  /* ═════════════ 2 · Partido (departamento, comuna) ═════════════ */
  V.partidos = function (root, app, param) {
    root.innerHTML = '<h1 class="sr-only page-title" tabindex="-1">Partidos y departamentos</h1><div class="wrap"><p class="empty" style="padding-top:3rem">Cargando partidos…</p></div>';
    let map = null, destroyed = false;
    const [p0, d0] = (param || '').split('/');
    U.loadScript('js/partidos-data.js').then(() => {
      if (destroyed) return;
      const ALL = window.EC_PARTIDOS;
      root.innerHTML = `
        <h1 class="sr-only page-title" tabindex="-1">Partidos y departamentos</h1>
        <div class="atlas has-detail cities" id="partidos">
          <aside class="atlas-side" aria-label="Partidos">
            <div class="side-block"><p class="step-tag">2 · Partido</p><label class="lbl" for="prov">Provincia</label>
              <select class="search" id="prov">${PROV_ORDER.map((id) => `<option value="${id}">${P[id].name}</option>`).join('')}</select>
              <input class="search" type="search" id="q" placeholder="Buscar partido o departamento…" aria-label="Buscar partido o departamento" autocomplete="off" style="margin-top:.6rem"></div>
            <div class="side-block" style="border-bottom:none"><h2 id="lhead"></h2><ul class="plist" id="dlist"></ul></div>
          </aside>
          <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
          <aside class="detail" id="detail" aria-label="Ficha del partido" aria-live="polite"></aside>
        </div>`;
      const sel = root.querySelector('#prov'), q = root.querySelector('#q'), dlist = root.querySelector('#dlist'), lhead = root.querySelector('#lhead'), detail = root.querySelector('#detail');
      map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de partidos y departamentos' });
      const SCENE = { tint: 0.3, labels: false, places: false, equator: false, cantones: false, regions: true };
      map.setScene({ ...SCENE, focus: 'all' }, { animate: false });
      let prov = null, list = [], cur = null;
      const buttons = {};
      const fitTo = (ids, animate = true) => {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        ids.forEach((id) => { const e = map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
        if (x0 === Infinity) return;
        const f = map.fit({ x: x0, y: y0, w: Math.max(x1 - x0, 6), h: Math.max(y1 - y0, 6) }, 0.06);
        if (animate) map.flyTo(f, 650); else map.setView(map.clampView(f));
      };
      function buildList() {
        const f = norm(q.value.trim());
        dlist.innerHTML = ''; let n = 0;
        for (const d of list) {
          if (f && !norm(d.name).includes(f)) continue;
          n++;
          const b = el('button', { type: 'button', 'aria-current': cur && cur.id === d.id ? 'true' : 'false' }, [d.name, el('small', null, FREQ.partido[d.id] ? U.num(FREQ.partido[d.id].n) + ' casos' : '')]);
          b.addEventListener('click', () => pickDepto(d.id));
          buttons[d.id] = b; dlist.append(el('li', null, b));
        }
        if (!n) dlist.append(el('li', { class: 'empty' }, 'Ninguno con ese nombre.'));
      }
      function showDetail() {
        const p = P[prov];
        if (!cur) {
          detail.innerHTML = `
            <span class="chip region-chip"><i class="dot" style="--c:${EC.REGIONS[p.region].color}"></i>${EC.REGIONS[p.region].name}</span>
            <h2 tabindex="-1">${p.name}</h2>
            <p>${div2(prov) === 'Partido' ? 'La provincia de Buenos Aires se divide en <b>partidos</b>' : div2(prov) === 'Barrio' ? 'La Ciudad de Buenos Aires se divide en <b>barrios</b>' : 'La provincia se divide en <b>departamentos</b>'}: ${list.length} en total. Elija uno en la lista o en el mapa para ver sus localidades.</p>
            ${prov === 'buenos-aires' ? '<p class="note-plain">Los partidos que rodean a la Ciudad de Buenos Aires forman el <b>conurbano</b> (La Matanza, Quilmes, Lomas de Zamora, Morón…). El cliente suele decir el partido y la localidad: «Lanús, Remedios de Escalada».</p>' : ''}`;
          return;
        }
        const d = cur;
        const locs = window.EC_LOCALIDADES.filter((l) => l.partido === d.id).sort((a, b) => nLoc(b.id) - nLoc(a.id) || b.pop - a.pop);
        detail.innerHTML = `
          <button class="close" type="button" aria-label="Volver a la provincia">×</button>
          <p class="eyebrow" style="margin:0">${div2(prov)} · <a href="#/provincias/${prov}">${p.name}</a></p>
          <h2 tabindex="-1" style="margin-top:.2rem">${esc(d.name)}</h2>
          ${casosHTML(FREQ.partido[d.id], 'en ' + (prov === 'caba' ? 'el barrio' : 'el ' + div2(prov).toLowerCase()))}
          ${prov === 'caba' ? '' : '<h3>Localidades</h3>'}
          ${locs.length ? `<ul class="reflist">${locs.map((l) => `<li><a class="rowlink" href="#/localidades/${l.id}"><span>${esc(l.name)}</span><small>≈ ${millones(l.pop)}</small></a></li>`).join('')}</ul><p class="foot-note">Solo las localidades de más de 5 000 habitantes.</p>` : (prov === 'caba' ? '' : '<p class="note-plain">No tiene localidades de más de 5 000 habitantes en esta lista.</p>')}`;
        detail.querySelector('.close').onclick = () => pickDepto(null);
        detail.scrollTop = 0;
      }
      function pickDepto(id, animate = true) {
        cur = id ? list.find((d) => d.id === id) : null;
        Object.entries(buttons).forEach(([k, b]) => b.setAttribute('aria-current', cur && k === cur.id ? 'true' : 'false'));
        map.markArea(cur ? cur.id : null);
        if (cur) { fitTo([cur.id], animate); scrollSide(buttons[cur.id]); }
        else fitTo(list.map((d) => d.id), animate);
        showDetail();
        history.replaceState(null, '', '#/partidos/' + prov + (cur ? '/' + cur.id : ''));
      }
      function pickProv(id, animate = true) {
        prov = P[id] ? id : 'buenos-aires';
        sel.value = prov; q.value = '';
        list = ALL.filter((d) => d.prov === prov).sort((a, b) => nPart(b.id) - nPart(a.id) || a.name.localeCompare(b.name, 'es', { numeric: true }));
        lhead.innerHTML = `${div2(prov) === 'Partido' ? 'Partidos' : div2(prov) === 'Barrio' ? 'Barrios' : 'Departamentos'} <span class="mono" style="color:var(--muted)">(${list.length})</span>`;
        Object.keys(buttons).forEach((k) => delete buttons[k]);
        map.setAreas(list.map((d) => ({ id: d.id, d: d.d })));
        map.setSectors(list.map((d) => ({ name: d.name, x: d.x, y: d.y })));
        buildList();
        pickDepto(null, animate);
      }
      sel.addEventListener('change', () => pickProv(sel.value));
      q.addEventListener('input', buildList);
      map.on('area', (id) => pickDepto(id));
      pickProv(p0 || 'buenos-aires', false);
      if (d0) pickDepto(d0, false);
    }).catch((e) => { console.error(e); root.innerHTML = '<div class="wrap"><p class="empty">No se pudieron cargar los partidos.</p></div>'; });
    return { destroy: () => { destroyed = true; map && map.destroy(); } };
  };

  /* ═════════════ 3 · Localidad / ciudad ═════════════ */
  V.localidades = function (root, app, param) {
    const LOC = window.EC_LOCALIDADES;
    const extra = (l) => GUIA.ciudades.find((c) => c.prov === l.prov && norm(c.name) === norm(l.name)) || {};
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Localidades y ciudades</h1>
      <div class="atlas has-detail cities" id="locs">
        <aside class="atlas-side" aria-label="Localidades">
          <div class="side-block"><p class="step-tag">3 · Localidad / ciudad</p><input class="search" type="search" id="q" placeholder="Buscar localidad, partido o provincia…" aria-label="Buscar localidad" autocomplete="off"></div>
          <div class="side-block" style="border-bottom:none"><h2 id="lhead"></h2><ul class="plist" id="llist"></ul></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        <aside class="detail" id="detail" aria-label="Ficha de la localidad" aria-live="polite"></aside>
      </div>`;
    const q = root.querySelector('#q'), llist = root.querySelector('#llist'), lhead = root.querySelector('#lhead'), detail = root.querySelector('#detail');
    const map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de localidades' });
    const SCENE = { tint: 0.5, labels: 'provinces', places: false, equator: false, cantones: false, regions: true };
    map.setScene({ ...SCENE, focus: 'all' }, { animate: false });
    let cur = null, shown = [];
    const partidoName = (l) => { const d = window.EC_PARTIDOS && window.EC_PARTIDOS.find((x) => x.id === l.partido); return d ? d.name : l.partido ? l.partido.split('--')[1].replace(/-/g, ' ') : null; };
    function buildList() {
      const f = norm(q.value.trim());
      const hits = LOC.filter((l) => !f || norm(l.name + ' ' + P[l.prov].name + ' ' + (l.partido || '').replace(/-/g, ' ') + ' ' + (extra(l).aka || '')).includes(f));
      const nc = (l) => (FREQ.localidad[l.id] ? FREQ.localidad[l.id].n : 0);
      hits.sort((a, b) => nc(b) - nc(a) || b.pop - a.pop);
      shown = hits.slice(0, 80);
      lhead.innerHTML = `${f ? 'Resultados' : 'Por número de casos'} <span class="mono" style="color:var(--muted)">(${hits.length}${hits.length > shown.length ? ', se muestran ' + shown.length : ''})</span>`;
      llist.innerHTML = '';
      for (const l of shown) {
        const b = el('button', { type: 'button', 'aria-current': cur && cur.id === l.id ? 'true' : 'false' }, [el('span', null, [l.name, el('em', { class: 'sub' }, P[l.prov].name)]), el('small', null, FREQ.localidad[l.id] ? U.num(FREQ.localidad[l.id].n) + ' casos' : '≈ ' + millones(l.pop))]);
        b.addEventListener('click', () => pick(l.id));
        llist.append(el('li', null, b));
      }
      if (!shown.length) llist.append(el('li', { class: 'empty' }, 'Ninguna localidad con ese nombre en la lista (más de 5 000 habitantes).'));
      map.setMarkers(shown.map((l) => ({ id: l.id, x: l.x, y: l.y, type: 'ciudad', glyph: '', typeName: 'Localidad', label: l.name, note: P[l.prov].name })));
      if (cur) map.markActive(cur.id);
    }
    function render() {
      const l = cur, p = P[l.prov], reg = EC.REGIONS[p.region], x = extra(l);
      const pn = partidoName(l);
      const barrios = window.EC_SECTORES.ciudades.find((c) => c.prov === l.prov && norm(c.name) === norm(l.name));
      detail.innerHTML = `
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${esc(l.name)}</h2>
        ${x.aka ? `<p class="aka">También: ${esc(x.aka)}</p>` : ''}
        <dl class="grid">
          <div><dt>Provincia</dt><dd><a href="#/provincias/${p.id}">${p.name}</a></dd></div>
          <div><dt>${div2(l.prov)}</dt><dd>${pn ? `<a href="#/partidos/${l.prov}/${l.partido}">${esc(pn)}</a>` : '—'}</dd></div>
          <div><dt>Habitantes</dt><dd>≈ ${millones(l.pop)}<br><small>aproximado</small></dd></div>
          <div><dt>Capital</dt><dd>${norm(p.capital) === norm(l.name) || norm(p.capitalShort || '') === norm(l.name) ? 'Sí, de la provincia' : 'No'}</dd></div>
        </dl>
        ${x.nota ? `<p class="note-plain">${esc(x.nota)}</p>` : ''}
        ${FREQ.localidad[l.id] ? casosHTML(FREQ.localidad[l.id], 'en la localidad') : casosHTML(FREQ.partido[l.partido], 'en ' + (l.prov === 'caba' ? 'el barrio' : 'el ' + div2(l.prov).toLowerCase()))}
        ${barrios ? `<a class="btn arrow" href="#/barrios/${barrios.id}" style="margin-top:1.2rem">Ver sus barrios por zona</a>` : ''}`;
      detail.scrollTop = 0;
    }
    function pick(id, animate = true) {
      const l = LOC.find((x) => x.id === id); if (!l) return;
      cur = l;
      llist.querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', 'false'));
      if (!shown.some((s) => s.id === id)) { q.value = l.name; buildList(); }
      const i = shown.findIndex((s) => s.id === id);
      if (i >= 0) { const b = llist.querySelectorAll('button')[i]; b.setAttribute('aria-current', 'true'); scrollSide(b); }
      map.markActive(id);
      const [lo, la] = U.unproject(l.x, l.y);
      map.setScene({ ...SCENE, focus: { box: [lo - 0.9, la - 0.75, lo + 0.9, la + 0.75] } }, { animate });
      render();
      history.replaceState(null, '', '#/localidades/' + id);
    }
    q.addEventListener('input', buildList);
    map.on('marker', (id) => pick(id));
    // los nombres de partido se muestran mejor con los datos de partidos cargados
    U.loadScript('js/partidos-data.js').then(() => { if (cur) render(); }).catch(() => {});
    buildList();
    pick(param && LOC.some((l) => l.id === param) ? param : shown[0].id, false);
    return { destroy: () => map.destroy() };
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
          groups: [{ ids: Z[0].ids, color: Z[0].color }], link: ['#/barrios/buenos-aires', 'Ver barrios por zona'] },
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

  /* ═════════════ 3 · Sector (zonas de color con sus sectores) ═════════════ */
  V.sectores = function (root, app, param) {
    const CITYS = window.EC_SECTORES.ciudades;
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Zonas y sectores de la ciudad</h1>
      <div class="atlas sectors" id="sectors">
        <aside class="atlas-side" aria-label="Zonas y sectores">
          <div class="side-block"><p class="step-tag">3 · Localidad · barrios</p>
            <div class="filters" id="tabs" role="group" aria-label="Ciudad">${CITYS.map((c) => `<button type="button" class="chip tab" data-city="${c.id}">${esc(c.name)}</button>`).join('')}</div>
            <p class="foot-note" style="margin-top:.8rem">Cada color es una zona de la ciudad; dentro, sus barrios más comunes. Toque una zona o un barrio para verlo en el mapa.</p></div>
          <div class="side-block" style="border-bottom:none"><ul class="zones" id="zones"></ul><p class="foot-note" id="snote"></p></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
      </div>`;
    const tabs = root.querySelector('#tabs'), zones = root.querySelector('#zones'), snote = root.querySelector('#snote');
    const map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de zonas y sectores' });
    const SCENE = { tint: 0.25, labels: false, places: false, equator: false, cantones: false, regions: false };
    map.setScene({ ...SCENE, focus: 'all' }, { animate: false });
    let city = null;
    const secBtns = {};
    const bbox = (ids) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      ids.forEach((id) => { const e = map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
      return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };
    const go = (b, animate = true) => { if (!b) return; const f = map.fit(b, 0.06); if (animate) map.flyTo(f, 650); else map.setView(map.clampView(f)); };
    function openZone(i, fly = true) {
      zones.querySelectorAll('.zone').forEach((li, k) => { const on = k === i; li.classList.toggle('is-open', on); li.querySelector('.zhead').setAttribute('aria-expanded', on); });
      map.markZone(i); map.markArea(null);
      Object.values(secBtns).forEach((b) => b.classList.remove('is-active'));
      if (fly) go(bbox(city.zonas[i].sectores.map((s) => s.id)));
    }
    function focusSector(id) {
      const zi = city.zonas.findIndex((z) => z.sectores.some((s) => s.id === id));
      if (zi < 0) return;
      openZone(zi, false);
      map.markArea(id);
      Object.entries(secBtns).forEach(([k, b]) => b.classList.toggle('is-active', k === id));
      go(bbox([id]));
    }
    function pick(id, animate = true) {
      city = CITYS.find((c) => c.id === id) || CITYS[0];
      tabs.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-pressed', b.dataset.city === city.id));
      zones.innerHTML = ''; Object.keys(secBtns).forEach((k) => delete secBtns[k]);
      city.zonas.forEach((z, i) => {
        if (!z.sectores.length) return;
        const head = el('button', { type: 'button', class: 'zhead', 'aria-expanded': 'false' }, [el('span', { class: 'zsw', style: `--zc:${z.color}` }), z.name, el('small', null, z.sectores.length + (z.sectores.length === 1 ? ' barrio' : ' barrios'))]);
        head.addEventListener('click', () => openZone(i));
        const box = el('div', { class: 'secs' });
        z.sectores.slice().sort((a, b) => (city.id === 'buenos-aires' ? nPart('caba--' + norm(b.name).replace(/[^a-z0-9]+/g, '-')) - nPart('caba--' + norm(a.name).replace(/[^a-z0-9]+/g, '-')) : 0) || a.name.localeCompare(b.name, 'es')).forEach((s) => {
          const b = el('button', { type: 'button', class: 'chip sec', style: `--zc:${z.color}` }, s.name);
          b.addEventListener('click', () => focusSector(s.id));
          secBtns[s.id] = b; box.append(b);
        });
        zones.append(el('li', { class: 'zone', 'data-z': i }, [head, box]));
      });
      map.setMarkers([]);
      map.setAreas(city.areas.map((a) => ({ ...a, color: city.zonas[a.z].color })));
      map.setSectors(city.zonas.flatMap((z) => z.sectores.map((s) => ({ name: s.name, x: s.x, y: s.y }))));
      snote.textContent = `${city.name}, ${P[city.prov].name}. Límites de barrios de OpenStreetMap: referenciales, no oficiales.`;
      map.markZone(null);
      go(bbox(city.areas.map((a) => a.id)), animate);
      zones.querySelectorAll('.zone').forEach((li) => li.classList.remove('is-open'));
      history.replaceState(null, '', '#/barrios/' + city.id);
    }
    tabs.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => pick(b.dataset.city)));
    map.on('area', (id) => focusSector(id));
    pick(param, false);
    return { destroy: () => map.destroy() };
  };
})();
