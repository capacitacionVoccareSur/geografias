/* Vistas: inicio, mapa único (departamento → municipio → localidad o barrio) y ciudades. Versión Bolivia. */
(function () {
  const EC = (window.EC = window.EC || {});
  const U = EC.util, el = U.el, G = window.EC_GEO, NOTAS = window.EC_GUIA.municipios, LOC = window.EC_LOCALIDADES;
  const V = (EC.views = {});
  const P = EC.PROVS;
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const millones = (n) => (n >= 1e6 ? U.num(n / 1e6, 1) + ' M' : n >= 1e4 ? U.num(Math.round(n / 1000)) + ' mil' : U.num(n));
  const hab = (n) => (n ? millones(n) + ' hab.' : '');
  const abc = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
  const porPob = (a, b) => b.pop - a.pop || abc(a, b);
  const zsw = (color) => `<span class="zsw" style="--zc:${color}"></span>`;
  // desplaza solo la lista lateral (scrollIntoView movía toda la página)
  const scrollSide = (b) => { const s = b && b.closest('.atlas-side'); if (s) s.scrollTop = b.offsetTop - s.clientHeight / 2; };
  // caja (en unidades del lienzo) de un grupo de áreas o de puntos
  const bboxOf = (map, ids) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ids.forEach((id) => { const e = map.areaEl && map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
    return x0 === Infinity ? null : { x: x0, y: y0, w: Math.max(x1 - x0, 4), h: Math.max(y1 - y0, 4) };
  };
  const bboxPts = (l) => { const x = l.map((p) => p.x), y = l.map((p) => p.y), x0 = Math.min(...x), y0 = Math.min(...y); return { x: x0, y: y0, w: Math.max(Math.max(...x) - x0, 4), h: Math.max(Math.max(...y) - y0, 4) }; };
  const CIU = {}; EC.CIUDADES.forEach((c) => (CIU[c.prov + '/' + c.muni] = c));
  const N_MUNI = 340, BARRIOS = LOC.filter((l) => l.b).length, PUEBLOS = LOC.length - BARRIOS;

  /* ═════════════ Inicio ═════════════ */
  V.home = function (root) {
    root.innerHTML = `
      <section class="hero">
        <div class="wrap hero-grid">
          <div class="hero-copy">
            <div>
              <p class="eyebrow rise">Guía de consulta para ubicar direcciones</p>
              <h1 class="page-title rise d1" tabindex="-1">Geografía<em>de Bolivia</em></h1>
              <p class="lede rise d2">Las direcciones se toman en este orden: <b>departamento, municipio y zona</b> (o localidad, fuera de las ciudades). Todo está en un solo mapa: toque un departamento y se acerca.</p>
              <div class="hero-actions rise d3">
                <a class="btn arrow" href="#/mapa">Abrir el mapa</a>
                <a class="btn ghost arrow" href="#/ciudades">Ciudades por zona</a>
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
            <p>Lo mínimo para ubicarse. El detalle de cada departamento está en el mapa.</p>
          </div>
          <dl class="fact-list">
            ${[
              ['Población', `≈ ${U.num(EC.TOTAL.pop / 1e6, 1)} millones`, 'Censo 2024, INE'],
              ['División', '9 departamentos', `112 provincias y ${N_MUNI} municipios; en las direcciones se usa el departamento y el municipio`],
              ['Capital', 'Sucre', 'La sede de gobierno es La Paz'],
              ['Más poblado', 'Santa Cruz', `${U.num((P['santa-cruz'].pop / EC.TOTAL.pop) * 100, 0)} % de los habitantes del país; La Paz tiene casi los mismos`],
              ['Ciudad más poblada', 'Santa Cruz de la Sierra', 'Le siguen El Alto, La Paz y Cochabamba'],
              ['Fronteras', 'Cinco países', 'Perú, Brasil, Paraguay, Argentina y Chile. No tiene costa'],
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
            <li><span class="num">01</span><div><h3><a href="#/mapa">Departamento</a></h3><p>Los 9 departamentos, con su capital y sus municipios más poblados. Es el primer nivel del mapa.</p></div><div class="meta"><span>9</span></div></li>
            <li><span class="num">02</span><div><h3><a href="#/mapa/cochabamba">Municipio</a></h3><p>Al tocar un departamento aparecen sus municipios, con sus límites y su población. Es el dato que separa La Paz de El Alto, o Cochabamba de Sacaba y Quillacollo.</p></div><div class="meta"><span>${N_MUNI}</span></div></li>
            <li><span class="num">03</span><div><h3><a href="#/mapa/santa-cruz/warnes">Zona o localidad</a></h3><p>Al tocar un municipio aparecen sus ciudades y pueblos y, en las ciudades grandes, sus barrios. El buscador los encuentra por nombre.</p></div><div class="meta"><span>${U.num(LOC.length)}</span></div></li>
            <li><span class="num">04</span><div><h3><a href="#/ciudades">Ciudades por zona</a></h3><p>Sección aparte: Santa Cruz de la Sierra por anillos, La Paz por macrodistritos, El Alto a cada lado de La Ceja y Cochabamba por comunas.</p></div><div class="meta"><span>${EC.CIUDADES.length}</span></div></li>
          </ol>
          <div class="extras two" id="division">
            <div class="extra"><h3>Además: el departamento y su capital</h3><p>En 6 de los 9 departamentos la capital <b>se llama igual</b> o casi igual (La Paz, Cochabamba, Santa Cruz…). «Soy de Santa Cruz» puede ser el departamento o la ciudad: por eso se pregunta el municipio. Las que tienen otro nombre son Sucre (Chuquisaca), Trinidad (Beni) y Cobija (Pando).</p></div>
            <div class="extra"><h3>Además: la referencia</h3><p>Muchas direcciones se completan con una <b>referencia</b>: una avenida, una plaza, un mercado o una parada. En Santa Cruz se dan con el <b>anillo</b> y la avenida que lo cruza; en El Alto, con la urbanización y su <b>sección o unidad vecinal</b>.</p></div>
          </div>
          <p class="foot-note" style="margin-top:var(--s5)">Es una ayuda de contexto: la dirección exacta se confirma siempre con el mapa de despacho o la ubicación que comparte el cliente. Las regiones del país (Altiplano, Valles y Llanos) son orientativas: varios departamentos tienen más de una.</p>
        </div>
      </section>

      <section class="credits">
        <div class="wrap cols">
          <div><h4>Mapas</h4><p>Límites de departamentos y municipios: Ministerio de Planificación del Desarrollo, vía OCHA (CC BY-IGO), simplificados; referenciales. Relieve calculado con teselas Terrarium (SRTM y GEBCO, vía AWS Open Data).</p></div>
          <div><h4>Localidades y zonas</h4><p>Ciudades, pueblos, barrios, macrodistritos, comunas y avenidas: © colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL). Algunas cabeceras de municipio: GeoNames (CC BY 4.0).</p></div>
          <div><h4>Cifras</h4><p>Población: INE, Censo 2024; la de los municipios, según Wikidata, y la de las localidades, según OpenStreetMap. Los barrios no tienen dato.</p></div>
        </div>
      </section>`;
    const map = new EC.AtlasMap(root.querySelector('#heroMap'), { wheel: 'ctrl', touchPan: false, controls: false, label: 'Mapa de los departamentos de Bolivia' });
    map.setScene({ focus: BOX_PAIS, tint: 0.62, labels: 'provinces', places: false }, { animate: false });
    const cap = root.querySelector('#heroCaption');
    map.on('hover', (id) => { cap.textContent = id ? `${P[id].name} · capital ${P[id].capital}` : 'Pasa el cursor por el mapa'; });
    map.on('select', (id) => { if (id) location.hash = '#/mapa/' + id; });
    return { destroy: () => map.destroy() };
  };

  /* ═════════════ Mapa único: país → departamento → municipio → localidad o barrio ═════════════
     Un solo mapa que se acerca al hacer clic. La dirección (#/mapa/departamento/municipio/lugar) guarda el nivel,
     así «atrás» sube un nivel y un enlace abre directo el lugar. (El motor llama «partidos» a los municipios.) */
  const BOX_PAIS = { box: [-69.9, -23.1, -57.2, -9.5] };
  const href = (dep, mun, loc) => '#/mapa' + (dep ? '/' + dep + (mun ? '/' + mun + (loc ? '/' + loc : '') : '') : '');
  const munHref = (m) => href(m.prov, m.id);
  const locHref = (l) => href(l.prov, l.partido, l.id);

  V.mapa = function (root, app, param) {
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Mapa de Bolivia: departamento, municipio y zona</h1>
      <div class="atlas cities" id="mapa">
        <aside class="atlas-side" aria-label="Lugares">
          <div class="side-block">
            <nav class="crumbs-map" id="crumbs" aria-label="Nivel del mapa"></nav>
            <input class="search" type="search" id="q" placeholder="Buscar un lugar…" aria-label="Buscar departamento, municipio, localidad o barrio" autocomplete="off">
          </div>
          <div class="side-block" style="border-bottom:none"><h2 id="lhead"></h2><ul class="plist" id="list"></ul></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        <aside class="detail" id="detail" aria-label="Ficha" aria-live="polite"></aside>
      </div>`;
    const A = root.querySelector('#mapa'), crumbs = root.querySelector('#crumbs'), q = root.querySelector('#q'), list = root.querySelector('#list'), lhead = root.querySelector('#lhead'), detail = root.querySelector('#detail');
    const map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de departamentos, municipios y localidades' });
    // al acercarse se aclaran los colores y se quitan los nombres de departamentos para dar lugar a los municipios
    const layers = (zoom) => { map.layerOverride = zoom ? { tint: 0.3, labels: false, places: false } : {}; map.applyLayers(); };
    map.setScene({ tint: 0.6, labels: 'provinces', places: 'capitals', equator: false, cantones: false, regions: 'provinces', focus: BOX_PAIS }, { animate: false });

    // los límites de los municipios pesan: se cargan aparte, una sola vez
    let MUN = window.EC_PARTIDOS || null, destroyed = false;
    const munReady = MUN ? Promise.resolve() : U.loadScript('js/partidos-data.js').then(() => { MUN = window.EC_PARTIDOS; if (!destroyed && !st.dep) renderList(); });
    munReady.catch(() => {});
    const munsOf = (dep) => MUN.filter((m) => m.prov === dep).sort(porPob);
    const lugares = (m, b) => LOC.filter((l) => l.prov === m.prov && l.partido === m.id && !!l.b === b).sort(b ? abc : porPob);
    const munDe = (l) => MUN.find((m) => m.prov === l.prov && m.id === l.partido);

    let st = { dep: null, mun: null, loc: null };
    let capa = null, puntosDe = null, first = true, tok = 0;
    const go = (h) => { if (location.hash !== h) location.hash = h; };
    const up = () => (st.loc ? munHref(st.mun) : st.mun ? href(st.dep) : href());
    const fly = (b, animate, pad = 0.08) => { if (!b) return; const f = map.fit(b, pad); if (animate) map.flyTo(f, 750); else map.setView(map.clampView(f)); };

    /* capas del mapa */
    function dibujar(dep) {
      if (capa === dep) return;
      capa = dep;
      const ms = dep ? munsOf(dep) : [];
      map.setAreas(ms.map((m) => ({ id: m.id, d: m.d })));
      // los nombres de los municipios más poblados primero: si chocan, se ocultan los de los menos poblados
      map.setSectors(ms.map((m) => ({ name: m.name, x: m.x, y: m.y })));
    }
    // si los nombres chocan queda el de la localidad más grande; el lugar elegido va siempre primero
    function puntos(m, loc) {
      const k = m ? m.prov + '/' + m.id + (loc ? '/' + loc.id : '') : '';
      if (k === puntosDe) return;
      puntosDe = k;
      if (!m) { map.setMarkers([]); return; }
      const ls = lugares(m, false).concat(lugares(m, true).sort((a, b) => (b.g || 0) - (a.g || 0)));
      map.setMarkers(ls.sort((a, b) => (b === loc) - (a === loc)).map((l) => ({ id: l.id, x: l.x, y: l.y, type: 'loc' + (l.b ? (l.g ? ' ref-med' : '') : norm(l.name) === norm(P[l.prov].capital) ? ' ref-cap' : l.pop >= 5000 ? ' ref-med' : ''), glyph: '', typeName: l.b ? 'Barrio o zona' : 'Localidad', label: l.name, note: hab(l.pop), force: l === loc })));
      map.markActive(loc ? loc.id : null);
    }

    /* lista de la izquierda */
    const item = (label, sub, right, h, current) => {
      const b = el('button', { type: 'button', 'aria-current': current ? 'true' : 'false' }, [sub ? el('span', null, [label, el('em', { class: 'sub' }, sub)]) : label, el('small', null, right || '')]);
      b.addEventListener('click', () => { q.value = ''; go(h); });
      return b;
    };
    const add = (n) => list.append(el('li', null, n));
    const lh = (t) => list.append(el('li', { class: 'lh' }, t));
    const head = (t, n) => { lhead.innerHTML = `${esc(t)} <span class="mono" style="color:var(--muted)">(${n})</span>`; };
    function renderList() {
      list.innerHTML = '';
      const f = norm(q.value.trim());
      if (f) return renderSearch(f);
      const { dep, mun, loc } = st;
      if (!dep) {
        head('Departamentos', EC.PROV_IDS.length);
        EC.PROV_IDS.forEach((id) => {
          const b = item(P[id].name, P[id].capital === P[id].name ? null : 'capital ' + P[id].capital, hab(P[id].pop), href(id));
          b.dataset.id = id;
          b.addEventListener('pointerenter', () => map.setHover(id));
          b.addEventListener('pointerleave', () => map.setHover(null));
          add(b);
        });
        if (MUN) { lh('Municipios más poblados'); MUN.slice().sort(porPob).slice(0, 12).forEach((m) => add(item(m.name, P[m.prov].name, hab(m.pop), munHref(m)))); }
        return;
      }
      if (mun) {
        const ls = lugares(mun, false), bs = lugares(mun, true);
        const fila = (l) => add(item(l.name, null, hab(l.pop), locHref(l), loc === l));
        if (bs.length) {
          head('Barrios y zonas de ' + mun.name, bs.length); bs.forEach(fila);
          if (ls.length) { lh('Ciudades y pueblos del municipio'); ls.forEach(fila); }
        } else { head('Localidades de ' + mun.name, ls.length); ls.forEach(fila); }
        if (!ls.length && !bs.length) list.append(el('li', { class: 'empty' }, 'Sin localidades de 300 habitantes o más.'));
      } else {
        const ms = munsOf(dep);
        head('Municipios por población', ms.length);
        ms.forEach((m) => add(item(m.name, null, hab(m.pop), munHref(m))));
      }
      scrollSide(list.querySelector('[aria-current="true"]'));
    }
    function renderSearch(f) {
      const hits = [];
      // primero los nombres que empiezan con lo buscado; luego los que lo contienen; al final, otros nombres
      const rank = (name, aka) => { const n = norm(name); return n === f ? 0 : n.startsWith(f) ? 1 : n.includes(f) ? 2 : aka && norm(aka).includes(f) ? 3 : 9; };
      const cual = (aka) => aka.split(/, /).find((s) => norm(s).includes(f)) || aka;
      EC.PROV_IDS.forEach((id) => { const r = rank(P[id].name); if (r < 9) hits.push([r, 0, -P[id].pop, () => item(P[id].name, 'Departamento', hab(P[id].pop), href(id))]); });
      (MUN || []).forEach((m) => {
        const r = rank(m.name, m.aka);
        if (r < 9) hits.push([r, 1, -m.pop, () => item(m.name, (r === 3 ? cual(m.aka) + ' · ' : '') + 'Municipio · ' + P[m.prov].name, hab(m.pop), munHref(m))]);
        else if (f.length > 3 && norm(m.provincia).includes(f)) hits.push([4, 1, -m.pop, () => item(m.name, `Municipio de la provincia ${m.provincia} · ${P[m.prov].name}`, hab(m.pop), munHref(m))]);
      });
      LOC.forEach((l) => {
        const r = rank(l.name, l.aka); if (r === 9) return;
        const m = MUN && munDe(l);
        if (m && !l.b && norm(m.name) === norm(l.name)) return; // la cabecera ya sale como municipio
        hits.push([r, 2, l.b ? (l.g ? -9000 : -500) : -l.pop, () => item(l.name, (r === 3 ? cual(l.aka) + ' · ' : '') + (l.b ? 'Barrio · ' : '') + (m ? m.name + ', ' : '') + P[l.prov].name, hab(l.pop), locHref(l))]);
      });
      hits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      head('Resultados', hits.length);
      hits.slice(0, 60).forEach((h) => add(h[3]()));
      if (hits.length > 60) list.append(el('li', { class: 'empty' }, 'Hay más resultados: escriba una parte más larga del nombre.'));
      if (!hits.length) list.append(el('li', { class: 'empty' }, 'Ningún lugar con ese nombre. Pruebe con parte del nombre o pregunte el municipio.'));
    }

    /* ruta de arriba: Bolivia › departamento › municipio › lugar */
    function renderCrumbs() {
      const c = [['Bolivia', href()]];
      if (st.dep) c.push([P[st.dep].name, href(st.dep)]);
      if (st.mun) c.push([st.mun.name, munHref(st.mun)]);
      if (st.loc) c.push([st.loc.name, null]);
      crumbs.innerHTML = c.map(([t, h], i) => (i === c.length - 1 ? `<span aria-current="location">${esc(t)}</span>` : `<a href="${h}">${esc(t)}</a><i aria-hidden="true">›</i>`)).join('');
    }

    /* ficha de la derecha */
    const cerrar = (a) => `<button class="close" type="button" aria-label="Volver a ${esc(a)}">×</button>`;
    const filas = (xs) => `<ul class="reflist">${xs.map(([t, s, h]) => `<li><a class="rowlink" href="${h}"><span>${esc(t)}</span><small>${esc(s)}</small></a></li>`).join('')}</ul>`;
    // el mismo nombre en otro municipio: hay que confirmar departamento y municipio
    function repetido(d, esMun) {
      const n = norm(d.name), miMun = esMun ? d : munDe(d), o = [];
      MUN.forEach((m) => { if (m !== miMun && norm(m.name) === n) o.push([m.name, 'Municipio · ' + P[m.prov].name, munHref(m)]); });
      LOC.filter((l) => l !== d && norm(l.name) === n).sort((a, b) => b.pop - a.pop).forEach((l) => { const m = munDe(l); if (m !== miMun && norm(m.name) !== n) o.push([l.name, (l.b ? 'Barrio · ' : '') + m.name + ', ' + P[l.prov].name, locHref(l)]); });
      return o.length ? `<h3>El mismo nombre en otro lugar</h3>${filas(o.slice(0, 6))}<p class="foot-note">${o.length > 6 ? `Y ${o.length - 6} más. ` : ''}Confirme siempre el departamento y el municipio.</p>` : '';
    }
    const cercanas = (l, n) => LOC.filter((o) => o !== l && !!o.b === !!l.b).map((o) => [Math.hypot(o.x - l.x, o.y - l.y), o]).sort((a, b) => a[0] - b[0]).slice(0, n);
    const km = (d) => (d / G.proj.main.k) * 111.2;
    function fichaDep(id) {
      const p = P[id], reg = EC.REGIONS[p.region], ms = munsOf(id);
      const ciu = EC.CIUDADES.filter((c) => c.prov === id);
      return `
        ${cerrar('Bolivia')}
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${p.name}</h2>
        <p class="aka">Departamento</p>
        <dl class="grid">
          <div><dt>Capital</dt><dd>${esc(p.capital)}${p.capitalAlt ? `<br><small>≈ ${U.num(p.capitalAlt)} m s. n. m.</small>` : ''}</dd></div>
          <div><dt>Población</dt><dd>${millones(p.pop)}<br><small>Censo 2024</small></dd></div>
        </dl>
        <p style="margin-top:1.1rem">${esc(p.resumen)}</p>
        ${id === 'beni' ? '<p class="note-plain">El total incluye el Territorio Indígena Multiétnico (≈ 4 mil hab.), que no está en ningún municipio de la lista.</p>' : ''}
        <p class="note-plain">Se divide en <b>${ms.filter((m) => !m.auto).length} municipios</b>${ms.some((m) => m.auto) ? ' y un territorio indígena autónomo' : ''}. Toque uno en el mapa o en la lista para acercarse.</p>
        ${ciu.length ? `<h3>Ciudades por zona</h3>${filas(ciu.map((c) => [c.name, 'ver zonas', '#/ciudades/' + c.id]))}` : ''}
        <h3>Municipios más poblados</h3>${filas(ms.slice(0, 6).map((m) => [m.name, hab(m.pop), munHref(m)]))}
        <h3>Limita con</h3>
        <div class="neigh">${G.adjacency[id].map((a) => `<a class="chip" href="${href(a)}">${P[a].name}</a>`).join('')}${(G.borders[id] || []).map((e) => `<span class="chip ext">${e}</span>`).join('')}</div>`;
    }
    function fichaMun(m) {
      const ls = lugares(m, false), bs = lugares(m, true), c = CIU[m.prov + '/' + m.id], nota = NOTAS[m.prov + '/' + m.id];
      const esCap = norm(P[m.prov].capital) === norm(m.name);
      return `
        ${cerrar(P[m.prov].name)}
        <p class="eyebrow" style="margin:0">${m.auto ? 'Territorio indígena autónomo' : 'Municipio'} · ${P[m.prov].name}</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(m.name)}</h2>
        ${m.aka ? `<p class="aka">También: ${esc(m.aka)}</p>` : ''}
        <dl class="grid">
          <div><dt>Población</dt><dd>${U.num(m.pop)}<br><small>Censo 2024</small></dd></div>
          <div><dt>Provincia</dt><dd>${esc(m.provincia)}</dd></div>
        </dl>
        ${esCap ? '<p class="note-plain">Es la capital del departamento.</p>' : ''}
        ${nota ? `<p class="note-plain">${esc(nota)}</p>` : ''}
        ${c ? `<h3>Para ubicar la zona</h3><p class="note-plain">${esc(c.pregunta)}</p><p><a class="btn ghost sm arrow" href="#/ciudades/${c.id}">Ver ${esc(c.short)} por zona</a></p>` : ''}
        ${bs.length && !c ? `<p class="note-plain">Tiene <b>${bs.length} ${bs.length === 1 ? 'barrio' : 'barrios'}</b> en el mapa y en la lista.</p>` : ''}
        ${ls.length ? `<h3>Ciudades y pueblos</h3>${filas(ls.slice(0, 8).map((l) => [l.name, hab(l.pop), locHref(l)]))}<p class="foot-note">${ls.length > 8 ? `Y ${ls.length - 8} más en la lista. ` : ''}Solo los de 300 habitantes o más.</p>` : ''}
        ${repetido(m, true)}`;
    }
    function fichaLoc(l) {
      const m = st.mun, p = P[l.prov], c = l.z && CIU[m.prov + '/' + m.id], z = c && c.zonas.find((x) => x.id === l.z);
      return `
        ${cerrar(m.name)}
        <p class="eyebrow" style="margin:0">${l.b ? 'Barrio o zona' : 'Localidad'} · ${esc(m.name)}</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(l.name)}</h2>
        ${l.aka ? `<p class="aka">También: ${esc(l.aka)}</p>` : ''}
        <dl class="grid">
          <div><dt>Departamento</dt><dd><a href="${href(p.id)}">${p.name}</a></dd></div>
          <div><dt>Municipio</dt><dd><a href="${munHref(m)}">${esc(m.name)}</a></dd></div>
          ${z ? `<div><dt>${esc(c.unidad[0].toUpperCase() + c.unidad.slice(1))}</dt><dd>${zsw(z.color)}<a href="#/ciudades/${c.id}/${z.id}">${esc(z.name)}</a></dd></div>` : ''}
          ${l.b ? '' : `<div><dt>Habitantes</dt><dd>${l.pop ? U.num(l.pop) : 'Sin dato'}</dd></div>`}
        </dl>
        ${!l.b && norm(p.capital) === norm(l.name) ? '<p class="note-plain">Es la capital del departamento.</p>' : ''}
        ${repetido(l, false)}
        ${l.b
          ? `<h3>Barrios cercanos</h3><div class="neigh">${cercanas(l, 6).map(([, o]) => `<a class="chip" href="${locHref(o)}">${esc(o.name)}</a>`).join('')}</div>`
          : `<h3>Localidades cercanas</h3>${filas(cercanas(l, 5).map(([d, o]) => [o.name, `≈ ${U.num(Math.max(1, Math.round(km(d))))} km${o.partido !== l.partido || o.prov !== l.prov ? ' · ' + munDe(o).name : ''}`, locHref(o)]))}<p class="foot-note">Distancia en línea recta.</p>`}`;
    }
    function renderDetail() {
      A.classList.toggle('has-detail', !!st.dep);
      if (!st.dep) { detail.innerHTML = ''; return; }
      detail.innerHTML = st.loc ? fichaLoc(st.loc) : st.mun ? fichaMun(st.mun) : fichaDep(st.dep);
      detail.querySelector('.close').onclick = () => go(up());
      detail.scrollTop = 0;
    }

    /* aplica el nivel que dice la dirección */
    async function apply(p) {
      const my = ++tok;
      let [dep, munId, locId] = (p || '').split('/');
      if (!P[dep]) dep = null;
      if (dep && !MUN) {
        lhead.textContent = 'Cargando municipios…'; list.innerHTML = '';
        try { await munReady; } catch (e) { console.error(e); lhead.textContent = 'No se pudieron cargar los municipios.'; return; }
        if (my !== tok || destroyed) return;
      }
      const mun = (dep && MUN.find((m) => m.prov === dep && m.id === munId)) || null;
      const loc = (mun && LOC.find((l) => l.prov === dep && l.partido === mun.id && l.id === locId)) || null;
      const canon = href(dep, mun && mun.id, loc && loc.id);
      if (location.hash !== canon) history.replaceState(null, '', canon);
      st = { dep, mun, loc };
      const animate = !first; first = false;
      dibujar(dep); puntos(mun, loc);
      A.classList.toggle('zoom', !!dep);
      map.select(dep, { announce: false });
      layers(!!dep);
      if (!dep) map.flyTo(BOX_PAIS, animate ? 900 : 0);
      else {
        // al acercarse, el color del departamento lo llevan sus municipios
        A.style.setProperty('--pfill', getComputedStyle(map.fillEl[dep]).getPropertyValue('--rc') || 'var(--paper)');
        if (mun) map.selPath.setAttribute('d', '');
        map.markArea(mun ? mun.id : null);
        if (loc) {
          const r = loc.b ? 0.02 : 0.13, [lo, la] = U.unproject(loc.x, loc.y);
          map.flyTo(map.resolveFocus({ box: [lo - r * 1.4, la - r, lo + r * 1.4, la + r] }), animate ? 750 : 0);
        } else if (mun) {
          // en las ciudades se encuadran los barrios: el municipio puede ser mucho más grande
          const bs = lugares(mun, true);
          fly(bs.length > 20 ? bboxPts(bs) : bboxOf(map, [mun.id]), animate);
        } else fly(bboxOf(map, Object.keys(map.areaEl)), animate);
      }
      renderCrumbs(); renderList(); renderDetail();
      if (animate) { const h = detail.querySelector('h2'); if (h && A.classList.contains('has-detail')) h.focus({ preventScroll: true }); }
    }

    map.on('select', (id) => { if (id && id !== st.dep) go(href(id)); });
    map.on('area', (id) => { if (st.dep) go(href(st.dep, id)); });
    map.on('marker', (id) => { if (st.mun) go(href(st.dep, st.mun.id, id)); });
    map.on('hover', (id) => { if (!st.dep) list.querySelectorAll('button[data-id]').forEach((b) => b.classList.toggle('is-hover', b.dataset.id === id)); });
    q.addEventListener('input', renderList);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = list.querySelector('button'); if (b) b.click(); } });
    apply(param);
    return {
      update: (m) => apply(m[1]),
      destroy: () => { destroyed = true; map.destroy(); },
    };
  };

  /* ═════════════ Ciudades: Santa Cruz, La Paz, El Alto y Cochabamba por zona ═════════════ */
  V.ciudades = function (root, app, param) {
    root.innerHTML = '<h1 class="sr-only page-title" tabindex="-1">Ciudades por zona</h1><div class="wrap"><p class="empty" style="padding-top:3rem">Cargando…</p></div>';
    let map = null, destroyed = false, abrir = null, pend = param;
    Promise.all([U.loadScript('js/ciudades-data.js'), U.loadScript('js/partidos-data.js')]).then(() => {
      if (destroyed) return;
      root.innerHTML = `
        <h1 class="sr-only page-title" tabindex="-1">Ciudades por zona: Santa Cruz, La Paz, El Alto y Cochabamba</h1>
        <div class="atlas sectors" id="ciudades">
          <aside class="atlas-side" aria-label="Zonas de la ciudad">
            <div class="side-block"><p class="step-tag">Ciudad</p>
              <div class="ciu-tabs" id="tabs" role="group" aria-label="Elegir ciudad"></div>
              <div class="ba3" id="ba3" role="group" aria-label="Elegir zona"></div>
            </div>
            <div class="side-block" style="border-bottom:none"><div id="info" aria-live="polite"></div><p class="foot-note" id="nota"></p></div>
          </aside>
          <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        </div>`;
      const tabs = root.querySelector('#tabs'), ba3 = root.querySelector('#ba3'), info = root.querySelector('#info'), notaEl = root.querySelector('#nota');
      map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de la ciudad por zonas' });
      map.setScene({ tint: 0.25, labels: false, places: false, equator: false, cantones: false, regions: false, focus: 'all' }, { animate: false });
      const tab = {}; let btns = {}, C = null, zona = null, BAR = [];
      const barriosDe = (z) => BAR.filter((l) => l.z === z);
      EC.CIUDADES.forEach((c) => {
        const b = el('button', { type: 'button', class: 'ciu-tab', 'aria-pressed': 'false' }, c.short);
        b.addEventListener('click', () => ir(c.id));
        tab[c.id] = b; tabs.append(b);
      });
      const ir = (c, z) => { const h = '#/ciudades/' + c + (z ? '/' + z : ''); if (location.hash !== h) location.hash = h; else abrir(c + (z ? '/' + z : '')); };

      function ciudad(c) {
        C = c; zona = null;
        BAR = LOC.filter((l) => l.b && l.prov === c.prov && l.partido === c.muni).sort(abc);
        const areas = window.EC_CIUDADES.filter((a) => a.ciudad === c.id);
        map.setAreas(areas.map((a) => { const z = c.zonas.find((x) => x.id === a.id); return { id: a.id, d: a.d, z: z.i, color: z.color }; }));
        map.setSectors(areas.map((a) => ({ name: c.zonas.find((x) => x.id === a.id).name, x: a.x, y: a.y })));
        Object.entries(tab).forEach(([k, b]) => b.setAttribute('aria-pressed', k === c.id ? 'true' : 'false'));
        ba3.textContent = ''; btns = {};
        [{ id: '', name: 'Toda la ciudad', color: 'var(--ink)', n: BAR.length }, ...c.zonas.map((z) => ({ ...z, sub: 1, n: barriosDe(z.id).length }))].forEach((z) => {
          const b = el('button', { type: 'button', class: 'ba3-btn' + (z.sub ? ' sub' : ''), 'aria-pressed': 'false' }, [el('span', { class: 'zsw', style: `--zc:${z.color}` }), el('b', null, z.name), el('small', null, z.sub ? String(z.n) : z.n + ' barrios')]);
          b.addEventListener('click', () => ir(c.id, z.id)); btns[z.id] = b; ba3.append(b);
        });
        notaEl.textContent = c.nota + ' Barrios: OpenStreetMap; la lista puede no estar completa.';
      }
      const marcas = (ls) => map.setMarkers(ls.slice().sort((a, b) => (b.g || 0) - (a.g || 0)).map((l) => ({ id: l.id, x: l.x, y: l.y, type: 'loc' + (l.g ? ' ref-med' : ''), glyph: '', typeName: 'Barrio o zona', label: l.name, note: '' })));
      const chips = (ls) => { const box = el('div', { class: 'chips' }); ls.forEach((l) => { const z = C.zonas.find((x) => x.id === l.z), k = el('button', { type: 'button', class: 'chip sec', style: `--zc:${z ? z.color : 'var(--muted)'}`, 'data-id': l.id }, l.name); k.addEventListener('click', () => barrio(l)); box.append(k); }); return box; };
      function render() {
        const z = zona; info.textContent = '';
        info.append(el('h2', { class: 'ba-title', tabindex: '-1' }, [el('span', { class: 'zsw', style: `--zc:${z ? z.color : 'var(--ink)'}` }), z ? z.name : C.name]));
        const p = el('p', { class: 'ba-txt' }); p.innerHTML = z ? z.txt : C.txt; info.append(p);
        if (!z) { const k = el('p', { class: 'note-plain' }); k.innerHTML = `Pregunta útil: <b>${esc(C.pregunta)}</b>`; info.append(k); }
        info.append(el('p', { id: 'ver', style: 'margin:.6rem 0' }));
        if (z) info.append(chips(barriosDe(z.id)));
        else {
          C.zonas.forEach((x) => { const ls = barriosDe(x.id), h = el('button', { type: 'button', class: 'bhead2' }, [el('span', { class: 'zsw', style: `--zc:${x.color}` }), x.name, el('small', null, String(ls.length))]); h.addEventListener('click', () => ir(C.id, x.id)); info.append(h); });
          const otros = BAR.filter((l) => !l.z); if (otros.length) { info.append(el('p', { class: 'foot-note' }, 'Más afuera, sin zona asignada:')); info.append(chips(otros)); }
        }
        ver(null);
      }
      function ver(l) {
        const v = info.querySelector('#ver'); v.textContent = '';
        v.append(el('a', { class: 'btn ghost sm arrow', href: l ? locHref(l) : href(C.prov, C.muni) }, l ? 'Ver la ficha de ' + l.name : 'Ver el municipio en el mapa'));
      }
      function barrio(l) {
        if (!zona) marcas([l]);
        map.markActive(l.id); ver(l);
        info.querySelectorAll('.chip.sec').forEach((c) => c.classList.toggle('is-active', c.dataset.id === l.id));
        const [lo, la] = U.unproject(l.x, l.y);
        map.flyTo(map.resolveFocus({ box: [lo - 0.028, la - 0.02, lo + 0.028, la + 0.02] }), 650);
      }
      let primera = true;
      abrir = (p) => {
        const [cid, zid] = (p || '').split('/'), c = EC.CIUDADES.find((x) => x.id === cid) || EC.CIUDADES[0], otra = c !== C;
        if (otra) ciudad(c);
        zona = c.zonas.find((z) => z.id === zid) || null;
        const canon = '#/ciudades/' + c.id + (zona ? '/' + zona.id : ''); if (location.hash !== canon) history.replaceState(null, '', canon);
        Object.entries(btns).forEach(([k, b]) => b.setAttribute('aria-pressed', k === (zona ? zona.id : '') ? 'true' : 'false'));
        map.markArea(null); map.markZone(zona ? zona.i : null);
        // con toda la ciudad a la vista se leen las zonas; los barrios aparecen al elegir una
        marcas(zona ? barriosDe(zona.id) : []);
        render();
        const ls = zona ? barriosDe(zona.id) : BAR, caja = zona && !(c.id === 'el-alto') && !/^fuera/.test(zona.id) ? bboxOf(map, [zona.id]) : bboxPts(ls), f = map.fit(caja, 0.07);
        if (primera || otra) map.setView(map.clampView(f)); else map.flyTo(f, 650);
        primera = false;
      };
      map.on('area', (id) => ir(C.id, id));
      map.on('marker', (id) => { const l = BAR.find((x) => x.id === id); if (l) barrio(l); });
      // un barrio sin zona no está entre los puntos dibujados: se agrega al tocarlo

      abrir(pend);
    }).catch((e) => { console.error(e); root.innerHTML = '<div class="wrap"><p class="empty">No se pudo cargar el mapa de las ciudades.</p></div>'; });
    return { update: (m) => { pend = m[1]; if (abrir) abrir(pend); }, destroy: () => { destroyed = true; map && map.destroy(); } };
  };
})();
