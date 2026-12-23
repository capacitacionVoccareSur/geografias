/* Vistas: inicio, mapa único (departamento → localidad o barrio) y Montevideo. Versión Uruguay. */
(function () {
  const EC = (window.EC = window.EC || {});
  const U = EC.util, el = U.el, G = window.EC_GEO, GUIA = window.EC_GUIA || { ciudades: [] };
  const V = (EC.views = {});
  const P = EC.PROVS, LOC = window.EC_LOCALIDADES, MVD = 'montevideo';
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const millones = (n) => (n >= 1e6 ? U.num(n / 1e6, 1) + ' M' : n >= 1e4 ? U.num(Math.round(n / 1000)) + ' mil' : U.num(n));
  // desplaza solo la lista lateral (scrollIntoView movía toda la página)
  const scrollSide = (b) => { const s = b && b.closest('.atlas-side'); if (s) s.scrollTop = b.offsetTop - s.clientHeight / 2; };
  const ZONA = {}; EC.ZONAS.forEach((z, i) => (ZONA[z.id] = { ...z, i }));
  const zsw = (color) => `<span class="zsw" style="--zc:${color}"></span>`;
  const abc = (a, b) => a.name.localeCompare(b.name, 'es');
  const hab = (l) => (l.pop ? millones(l.pop) + ' hab.' : '');
  // caja (en unidades del lienzo) que ocupa un grupo de áreas del mapa
  const bboxOf = (map, ids) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ids.forEach((id) => { const e = map.areaEl && map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
    return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  /* ═════════════ Inicio ═════════════ */
  V.home = function (root) {
    root.innerHTML = `
      <section class="hero">
        <div class="wrap hero-grid">
          <div class="hero-copy">
            <div>
              <p class="eyebrow rise">Guía de consulta para ubicar direcciones</p>
              <h1 class="page-title rise d1" tabindex="-1">Geografía<em>de Uruguay</em></h1>
              <p class="lede rise d2">Las direcciones se toman en este orden: <b>departamento y localidad</b>; en Montevideo, <b>departamento y barrio</b>. Todo está en un solo mapa: toque un departamento y se acerca.</p>
              <div class="hero-actions rise d3">
                <a class="btn arrow" href="#/mapa">Abrir el mapa</a>
                <a class="btn ghost arrow" href="#/montevideo">Montevideo</a>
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
              ['Población', `≈ ${U.num(EC.TOTAL.pop / 1e6, 1)} millones`, 'Censo 2023, INE'],
              ['División', '19 departamentos', 'Es el dato que ordena todas las direcciones'],
              ['Capital', 'Montevideo', `${U.num((P[MVD].pop / EC.TOTAL.pop) * 100, 0)} % de los habitantes del país`],
              ['Segundo departamento', 'Canelones', 'Rodea a Montevideo: Ciudad de la Costa, Las Piedras, Pando…'],
              ['Barrios de Montevideo', '62', 'Los de la división oficial; muchos llevan dos nombres'],
              ['Fronteras', 'Argentina y Brasil', 'Con Brasil hay ciudades unidas: Rivera y Chuy'],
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
            <li><span class="num">01</span><div><h3><a href="#/mapa">Departamento</a></h3><p>Los 19 departamentos, con su capital y sus localidades más pobladas. Es el primer nivel del mapa.</p></div><div class="meta"><span>19</span></div></li>
            <li><span class="num">02</span><div><h3><a href="#/mapa/canelones">Localidad</a></h3><p>Al tocar un departamento aparecen sus ciudades, villas, pueblos y balnearios. El buscador los encuentra por nombre, también por otros nombres de uso común.</p></div><div class="meta"><span>${LOC.length}</span></div></li>
            <li><span class="num">03</span><div><h3><a href="#/montevideo">Barrio, en Montevideo</a></h3><p>Sección aparte: los 62 barrios de Montevideo, agrupados por municipio. También aparecen en el mapa al tocar el departamento.</p></div><div class="meta"><span>62</span></div></li>
          </ol>
          <div class="extras two" id="division">
            <div class="extra"><h3>Además: el departamento y su capital</h3><p>En 14 de los 19 departamentos la capital <b>se llama igual</b> o casi igual (Salto, Rivera, San José de Mayo…). «Soy de Canelones» puede ser el departamento o la ciudad: por eso se pregunta la localidad. Las que tienen otro nombre son Melo (Cerro Largo), Trinidad (Flores), Minas (Lavalleja), Fray Bentos (Río Negro) y Mercedes (Soriano).</p></div>
            <div class="extra"><h3>Además: parece Montevideo, pero no es</h3><p>Varias ciudades están pegadas a la capital y son de otro departamento: <b>Ciudad de la Costa, Paso Carrasco, La Paz y Las Piedras</b> son de Canelones; <b>Ciudad del Plata</b> es de San José. Además hay nombres repetidos en varios departamentos: la ficha de cada localidad lo avisa.</p></div>
          </div>
          <p class="foot-note" style="margin-top:var(--s5)">Es una ayuda de contexto: la dirección exacta se confirma siempre con el mapa de despacho o la ubicación que comparte el cliente. Las zonas del país (Metropolitana, Este, Centro, Litoral oeste y Noreste) son orientativas, no una división oficial.</p>
        </div>
      </section>

      <section class="credits">
        <div class="wrap cols">
          <div><h4>Mapas</h4><p>Límites de los departamentos: © colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL), vía geoBoundaries, simplificados; referenciales. Relieve calculado con teselas Terrarium (SRTM y GEBCO, vía AWS Open Data).</p></div>
          <div><h4>Localidades y barrios</h4><p>Localidades: OpenStreetMap (ODbL). Barrios y municipios de Montevideo: datos abiertos de la Intendencia de Montevideo.</p></div>
          <div><h4>Cifras</h4><p>Población: INE, Censo 2023; la de las localidades, según figura en OpenStreetMap. Algunas localidades muy chicas no tienen dato.</p></div>
        </div>
      </section>`;
    const map = new EC.AtlasMap(root.querySelector('#heroMap'), { wheel: 'ctrl', touchPan: false, controls: false, label: 'Mapa de los departamentos de Uruguay' });
    map.setScene({ focus: BOX_PAIS, tint: 0.62, labels: 'provinces', places: false }, { animate: false });
    const cap = root.querySelector('#heroCaption');
    map.on('hover', (id) => { cap.textContent = id ? `${P[id].name} · capital ${P[id].capital}` : 'Pasa el cursor por el mapa'; });
    map.on('select', (id) => { if (id) location.hash = '#/mapa/' + id; });
    return { destroy: () => map.destroy() };
  };

  /* ═════════════ Mapa único: país → departamento → localidad (o barrio, en Montevideo) ═════════════
     Un solo mapa que se acerca al hacer clic. La dirección (#/mapa/departamento/lugar) guarda el nivel,
     así «atrás» sube un nivel y un enlace abre directo el lugar. (El motor llama «partidos» a los barrios.) */
  const BOX_PAIS = { box: [-58.6, -35.1, -53.0, -30.0] };
  const href = (prov, id) => '#/mapa' + (prov ? '/' + prov + (id ? '/' + id : '') : '');
  // la ciudad de Montevideo es todo su departamento
  const locHref = (l) => (l.prov === MVD ? href(MVD) : href(l.prov, l.id));
  const nota = (l) => GUIA.ciudades.find((c) => c.prov === l.prov && c.name === l.name) || {};
  const akaOf = (l) => [nota(l).aka, l.aka].filter(Boolean).join(', ');
  const locsOf = (prov) => LOC.filter((l) => l.prov === prov);
  // nombres que se repiten en otro departamento o como barrio de Montevideo
  const nombres = (d) => d.name.split(', ').map(norm);

  V.mapa = function (root, app, param) {
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Mapa de Uruguay: departamento, localidad y barrio</h1>
      <div class="atlas cities" id="mapa">
        <aside class="atlas-side" aria-label="Lugares">
          <div class="side-block">
            <nav class="crumbs-map" id="crumbs" aria-label="Nivel del mapa"></nav>
            <input class="search" type="search" id="q" placeholder="Buscar un lugar…" aria-label="Buscar departamento, localidad o barrio" autocomplete="off">
          </div>
          <div class="side-block" style="border-bottom:none"><h2 id="lhead"></h2><ul class="plist" id="list"></ul></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        <aside class="detail" id="detail" aria-label="Ficha" aria-live="polite"></aside>
      </div>`;
    const A = root.querySelector('#mapa'), crumbs = root.querySelector('#crumbs'), q = root.querySelector('#q'), list = root.querySelector('#list'), lhead = root.querySelector('#lhead'), detail = root.querySelector('#detail');
    const map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de departamentos, localidades y barrios' });
    // al acercarse se aclaran los colores y se quitan los nombres de departamentos para dar lugar a las localidades
    const layers = (zoom) => { map.layerOverride = zoom ? { tint: 0.3, labels: false, places: false } : {}; map.applyLayers(); };
    map.setScene({ tint: 0.6, labels: 'provinces', places: 'capitals', equator: false, cantones: false, regions: 'provinces', focus: BOX_PAIS }, { animate: false });

    // los límites de los barrios se cargan aparte, una sola vez
    let BAR = window.EC_PARTIDOS || null;
    const barReady = BAR ? Promise.resolve() : U.loadScript('js/partidos-data.js').then(() => { BAR = window.EC_PARTIDOS; if (!destroyed && q.value) renderList(); });
    barReady.catch(() => {});

    let st = { prov: null, bar: null, loc: null };
    let capa = null, first = true, destroyed = false, tok = 0;
    const go = (h) => { if (location.hash !== h) location.hash = h; };
    const up = () => (st.bar || st.loc ? href(st.prov) : href());
    const fly = (b, animate) => { if (!b) return; const f = map.fit(b, 0.08); if (animate) map.flyTo(f, 750); else map.setView(map.clampView(f)); };

    /* capas del mapa: barrios en Montevideo, puntos en los demás departamentos */
    function dibujar(prov) {
      if (capa === prov) return;
      capa = prov;
      const bs = prov === MVD ? BAR : [];
      map.setAreas(bs.map((d) => ({ id: d.id, d: d.d, z: ZONA[d.zona].i, color: ZONA[d.zona].color })));
      // los nombres de los barrios más grandes primero: si chocan, se ocultan los de los más chicos
      map.setSectors(bs.slice().sort((a, b) => b.area - a.area).map((d) => ({ name: d.name, x: d.x, y: d.y })));
    }
    // de más a menos población: si los nombres chocan, queda el de la localidad más grande; la elegida va siempre primero
    function puntos(prov, loc) {
      if (!prov || prov === MVD) { map.setMarkers([]); return; }
      map.setMarkers(locsOf(prov).sort((a, b) => (b === loc) - (a === loc)).map((l) => ({ id: l.id, x: l.x, y: l.y, type: 'loc' + (l.name === P[prov].capital ? ' ref-cap' : l.pop >= 5000 ? ' ref-med' : ''), glyph: '', typeName: 'Localidad', label: l.name, note: hab(l), force: l === loc })));
      map.markActive(loc ? loc.id : null);
    }

    /* lista de la izquierda */
    const item = (label, sub, right, h, current) => {
      const b = el('button', { type: 'button', 'aria-current': current ? 'true' : 'false' }, [sub ? el('span', null, [label, el('em', { class: 'sub' }, sub)]) : label, el('small', null, right || '')]);
      b.addEventListener('click', () => { q.value = ''; go(h); });
      return b;
    };
    const add = (n) => list.append(el('li', null, n));
    const head = (t, n) => { lhead.innerHTML = `${t} <span class="mono" style="color:var(--muted)">(${n})</span>`; };
    function renderList() {
      list.innerHTML = '';
      const f = norm(q.value.trim());
      if (f) return renderSearch(f);
      const { prov, bar, loc } = st;
      if (!prov) {
        head('Departamentos', EC.PROV_IDS.length);
        EC.PROV_IDS.forEach((id) => {
          const b = item(P[id].name, P[id].capital === P[id].name ? null : 'capital ' + P[id].capital, millones(P[id].pop) + ' hab.', href(id));
          b.dataset.id = id;
          b.addEventListener('pointerenter', () => map.setHover(id));
          b.addEventListener('pointerleave', () => map.setHover(null));
          add(b);
        });
        list.append(el('li', { class: 'lh' }, 'Ciudades más pobladas'));
        LOC.slice(0, 12).forEach((l) => add(item(l.name, P[l.prov].name, hab(l), locHref(l))));
        return;
      }
      if (prov === MVD) {
        head('Barrios de Montevideo', BAR.length);
        BAR.slice().sort(abc).forEach((d) => add(item(d.name, ZONA[d.zona].name, '', href(MVD, d.id), bar === d)));
      } else {
        const ls = locsOf(prov);
        head('Localidades por población', ls.length);
        ls.forEach((l) => add(item(l.name, null, hab(l), locHref(l), loc === l)));
      }
      scrollSide(list.querySelector('[aria-current="true"]'));
    }
    function renderSearch(f) {
      const hits = [];
      // primero los nombres que empiezan con lo buscado; luego los que lo contienen; al final, otros nombres de uso común
      const rank = (name, aka) => { const n = norm(name); return n.startsWith(f) ? 0 : n.includes(f) ? 1 : aka && norm(aka).includes(f) ? 2 : 9; };
      const cual = (aka) => aka.split(/, /).find((s) => norm(s).includes(f)) || aka;
      EC.PROV_IDS.forEach((id) => { const r = rank(P[id].name); if (r < 9) hits.push([r, 0, -P[id].pop, item(P[id].name, 'Departamento', millones(P[id].pop) + ' hab.', href(id))]); });
      LOC.forEach((l) => { if (l.prov === MVD) return; const a = akaOf(l), r = rank(l.name, a); if (r < 9) hits.push([r, 1, -l.pop, item(l.name, (r === 2 ? cual(a) + ' · ' : '') + P[l.prov].name, hab(l), locHref(l))]); });
      (BAR || []).forEach((d) => { const a = (d.aka || []).join(', '), r = rank(d.name, a); if (r < 9) hits.push([r, 1, -1e4, item(d.name, (r === 2 ? cual(a) + ' · ' : '') + 'Barrio de Montevideo', '', href(MVD, d.id))]); });
      hits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      head('Resultados', hits.length);
      hits.slice(0, 60).forEach((h) => add(h[3]));
      if (!hits.length) list.append(el('li', { class: 'empty' }, 'Ningún lugar con ese nombre. Pruebe con parte del nombre o pregunte el departamento.'));
    }

    /* ruta de arriba: Uruguay › departamento › localidad o barrio */
    function renderCrumbs() {
      const c = [['Uruguay', href()]];
      if (st.prov) c.push([P[st.prov].name, href(st.prov)]);
      if (st.bar || st.loc) c.push([(st.bar || st.loc).name, null]);
      crumbs.innerHTML = c.map(([t, h], i) => (i === c.length - 1 ? `<span aria-current="location">${esc(t)}</span>` : `<a href="${h}">${esc(t)}</a><i aria-hidden="true">›</i>`)).join('');
    }

    /* ficha de la derecha */
    const cerrar = (a) => `<button class="close" type="button" aria-label="Volver a ${esc(a)}">×</button>`;
    const filas = (xs) => `<ul class="reflist">${xs.map(([t, s, h]) => `<li><a class="rowlink" href="${h}"><span>${esc(t)}</span><small>${esc(s)}</small></a></li>`).join('')}</ul>`;
    // el mismo nombre en otro lado: hay que preguntar el departamento
    function repetido(d) {
      const ns = nombres(d);
      const o = LOC.filter((x) => x !== d && x.prov !== MVD && x.prov !== d.prov && ns.includes(norm(x.name))).map((x) => [x.name, P[x.prov].name, locHref(x)]);
      if (d.prov !== MVD) BAR.forEach((b) => { if (nombres(b).includes(ns[0])) o.push([b.name, 'Barrio de Montevideo', href(MVD, b.id)]); });
      return o.length ? `<h3>El mismo nombre en otro lugar</h3>${filas(o)}<p class="foot-note">Confirme siempre el departamento.</p>` : '';
    }
    function fichaProv(id) {
      const p = P[id], reg = EC.REGIONS[p.region];
      const mvd = id === MVD, ls = mvd ? [] : locsOf(id);
      return `
        ${cerrar('Uruguay')}
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${p.name}</h2>
        <p class="aka">Departamento</p>
        <dl class="grid">
          <div><dt>Capital</dt><dd>${esc(p.capital)}</dd></div>
          <div><dt>Población</dt><dd>${millones(p.pop)}<br><small>Censo 2023</small></dd></div>
        </dl>
        <p style="margin-top:1.1rem">${esc(p.resumen)}</p>
        ${mvd
          ? `<p class="note-plain">Se divide en <b>62 barrios</b>. Toque uno en el mapa o en la lista.</p><h3>Barrios por municipio</h3><ul class="zleg col">${EC.ZONAS.map((z) => `<li>${zsw(z.color)}<a href="#/montevideo/${z.id}">${z.name} · ${z.lugar}</a></li>`).join('')}</ul>`
          : `<p class="note-plain">Tiene <b>${ls.length} localidades</b> en el mapa. Toque una en el mapa o en la lista para acercarse.</p><h3>Localidades más pobladas</h3>${filas(ls.slice(0, 6).map((l) => [l.name, hab(l), locHref(l)]))}`}
        <h3>Limita con</h3>
        <div class="neigh">${G.adjacency[id].map((a) => `<a class="chip" href="${href(a)}">${P[a].name}</a>`).join('')}${(G.borders[id] || []).map((e) => `<span class="chip ext">${e}</span>`).join('')}</div>`;
    }
    function fichaBarrio(d) {
      const z = ZONA[d.zona], otros = d.munis.slice(1).map((m) => ZONA[m].name.replace('Municipio ', ''));
      const c = BAR.filter((b) => b !== d).map((b) => [Math.hypot(b.x - d.x, b.y - d.y), b]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((x) => x[1]);
      return `
        ${cerrar('Montevideo')}
        <p class="eyebrow" style="margin:0">Barrio · Montevideo</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(d.name)}</h2>
        ${d.aka ? `<p class="aka">También: ${esc(d.aka.join(', '))}</p>` : ''}
        <dl class="grid">
          <div><dt>Departamento</dt><dd><a href="${href(MVD)}">Montevideo</a></dd></div>
          <div><dt>Municipio</dt><dd>${zsw(z.color)}<a href="#/montevideo/${z.id}">${z.name.replace('Municipio ', '')}</a>${otros.length ? `<br><small>y parte del ${otros.join(' y ')}</small>` : ''}</dd></div>
        </dl>
        ${d.name.includes(', ') ? '<p class="note-plain">La división oficial junta varios nombres en un solo barrio: el cliente puede decir cualquiera de ellos.</p>' : ''}
        <h3>Barrios cercanos</h3><div class="neigh">${c.map((b) => `<a class="chip" href="${href(MVD, b.id)}">${esc(b.name)}</a>`).join('')}</div>
        ${repetido(d)}`;
    }
    function fichaLoc(l) {
      const p = P[l.prov], x = nota(l), aka = akaOf(l);
      const c = LOC.filter((o) => o !== l && o.prov !== MVD).map((o) => [Math.hypot(o.x - l.x, o.y - l.y), o]).sort((a, b) => a[0] - b[0]).slice(0, 5)
        .map(([d, o]) => [o.name, `≈ ${U.num(Math.max(1, Math.round((d / G.proj.main.k) * 111.2)))} km${o.prov !== l.prov ? ' · ' + P[o.prov].name : ''}`, locHref(o)]);
      return `
        ${cerrar(p.name)}
        <p class="eyebrow" style="margin:0">Localidad · ${p.name}</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(l.name)}</h2>
        ${aka ? `<p class="aka">También: ${esc(aka)}</p>` : ''}
        <dl class="grid">
          <div><dt>Departamento</dt><dd><a href="${href(p.id)}">${p.name}</a></dd></div>
          <div><dt>Habitantes</dt><dd>${l.pop ? U.num(l.pop) : 'Sin dato'}</dd></div>
        </dl>
        ${l.name === p.capital ? '<p class="note-plain">Es la capital del departamento.</p>' : ''}
        ${x.nota ? `<p class="note-plain">${esc(x.nota)}</p>` : ''}
        ${repetido(l)}
        <h3>Localidades cercanas</h3>${filas(c)}<p class="foot-note">Distancia en línea recta.</p>`;
    }
    function renderDetail() {
      A.classList.toggle('has-detail', !!st.prov);
      if (!st.prov) { detail.innerHTML = ''; return; }
      detail.innerHTML = st.loc ? fichaLoc(st.loc) : st.bar ? fichaBarrio(st.bar) : fichaProv(st.prov);
      detail.querySelector('.close').onclick = () => go(up());
      detail.scrollTop = 0;
    }

    /* aplica el nivel que dice la dirección */
    async function apply(p) {
      const my = ++tok;
      let [prov, id] = (p || '').split('/');
      if (!P[prov]) prov = null;
      if (prov && !BAR) {
        lhead.textContent = 'Cargando…'; list.innerHTML = '';
        try { await barReady; } catch (e) { console.error(e); lhead.textContent = 'No se pudo cargar el mapa.'; return; }
        if (my !== tok || destroyed) return;
      }
      const bar = (prov === MVD && BAR.find((d) => d.id === id)) || null;
      const loc = (prov && prov !== MVD && LOC.find((l) => l.prov === prov && l.id === id)) || null;
      const canon = href(prov, (bar || loc || {}).id);
      if (location.hash !== canon) history.replaceState(null, '', canon);
      st = { prov, bar, loc };
      const animate = !first; first = false;
      dibujar(prov); puntos(prov, loc);
      A.classList.toggle('zoom', prov === MVD); // en Montevideo el color lo llevan los barrios
      map.select(prov, { announce: false });
      layers(!!prov);
      if (!prov) map.flyTo(BOX_PAIS, animate ? 900 : 0);
      else {
        map.markArea(bar ? bar.id : null);
        if (prov === MVD) map.selPath.setAttribute('d', '');
        if (bar) {
          // el barrio con algo de su entorno, para reconocer los vecinos
          const b = bboxOf(map, [bar.id]), m = Math.max(b.w, b.h, 6) * 0.35;
          fly({ x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }, animate);
        } else if (loc) {
          const [lo, la] = U.unproject(loc.x, loc.y);
          map.flyTo(map.resolveFocus({ box: [lo - 0.22, la - 0.16, lo + 0.22, la + 0.16] }), animate ? 750 : 0);
        } else {
          const [x0, y0, x1, y1] = G.provinces.find((g) => g.id === prov).bbox;
          fly({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, animate);
        }
      }
      renderCrumbs(); renderList(); renderDetail();
      if (animate) { const h = detail.querySelector('h2'); if (h && A.classList.contains('has-detail')) h.focus({ preventScroll: true }); }
    }

    map.on('select', (id) => { if (id && id !== st.prov) go(href(id)); });
    map.on('area', (id) => go(href(MVD, id)));
    map.on('marker', (id) => go(href(st.prov, id)));
    map.on('hover', (id) => { if (!st.prov) list.querySelectorAll('button[data-id]').forEach((b) => b.classList.toggle('is-hover', b.dataset.id === id)); });
    q.addEventListener('input', renderList);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = list.querySelector('button'); if (b) b.click(); } });
    apply(param);
    return {
      update: (m) => apply(m[1]),
      destroy: () => { destroyed = true; map.destroy(); },
    };
  };

  /* ═════════════ Montevideo: los 62 barrios por municipio ═════════════ */
  V.montevideo = function (root, app, param) {
    root.innerHTML = '<h1 class="sr-only page-title" tabindex="-1">Montevideo</h1><div class="wrap"><p class="empty" style="padding-top:3rem">Cargando…</p></div>';
    let map = null, destroyed = false;
    U.loadScript('js/partidos-data.js').then(() => {
      if (destroyed) return;
      const BAR = window.EC_PARTIDOS, byId = {};
      BAR.forEach((d) => (byId[d.id] = d));
      const idsOf = (z) => BAR.filter((d) => d.zona === z).sort(abc).map((d) => d.id);
      const ITEMS = [
        { key: 'todo', title: 'Todo Montevideo', short: 'Todo Montevideo', zs: EC.ZONAS, color: 'var(--ink)', txt: 'Montevideo tiene <b>62 barrios</b> en su división oficial. Aquí están agrupados por <b>municipio</b>, solo para encontrarlos más rápido: al cliente se le pregunta el <b>barrio</b>, no el municipio.' },
        ...EC.ZONAS.map((z) => ({ key: z.id, title: z.name + ' · ' + z.lugar, short: z.lugar, sub: true, zs: [z], color: z.color, txt: z.txt })),
      ];
      root.innerHTML = `
        <h1 class="sr-only page-title" tabindex="-1">Montevideo: barrios por municipio</h1>
        <div class="atlas sectors" id="montevideo">
          <aside class="atlas-side" aria-label="Barrios de Montevideo">
            <div class="side-block"><p class="step-tag">Departamento de Montevideo</p>
              <p class="resumen">Elija una parte de la ciudad o toque un barrio en el mapa.</p>
              <div class="ba3" id="ba3" role="group" aria-label="Elegir municipio"></div>
            </div>
            <div class="side-block" style="border-bottom:none"><div id="info" aria-live="polite"></div>
              <p class="foot-note">Muchos barrios están repartidos entre dos municipios: aquí cada uno aparece en el que ocupa más superficie. Fuente: Intendencia de Montevideo.</p></div>
          </aside>
          <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        </div>`;
      const ba3 = root.querySelector('#ba3'), info = root.querySelector('#info');
      map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de los barrios de Montevideo' });
      map.setScene({ tint: 0.25, labels: false, places: false, equator: false, cantones: false, regions: false, focus: 'all' }, { animate: false });
      map.setAreas(BAR.map((d) => ({ id: d.id, d: d.d, z: ZONA[d.zona].i, color: ZONA[d.zona].color })));
      map.setSectors(BAR.slice().sort((a, b) => b.area - a.area).map((d) => ({ name: d.name, x: d.x, y: d.y })));
      const go = (ids, animate, pad = 0.06) => { const f = map.fit(bboxOf(map, ids), pad); if (animate) map.flyTo(f, 650); else map.setView(map.clampView(f)); };

      let cur = null;
      const btns = {};
      ITEMS.forEach((it) => {
        const n = it.zs.reduce((a, z) => a + idsOf(z.id).length, 0);
        const b = el('button', { type: 'button', class: 'ba3-btn' + (it.sub ? ' sub' : ''), 'aria-pressed': 'false' }, [el('span', { class: 'zsw', style: `--zc:${it.color}` }), el('b', null, it.short), el('small', null, it.sub ? it.zs[0].name.replace('Municipio ', 'Mun. ') + ' · ' + n : n + ' barrios')]);
        b.addEventListener('click', () => select(it.key));
        btns[it.key] = b; ba3.append(b);
      });
      function render(it) {
        info.textContent = '';
        info.append(el('h2', { class: 'ba-title', tabindex: '-1' }, [el('span', { class: 'zsw', style: `--zc:${it.color}` }), it.title]));
        const p = el('p', { class: 'ba-txt' }); p.innerHTML = it.txt; info.append(p);
        it.zs.forEach((z) => {
          const ids = idsOf(z.id);
          if (!it.sub) { const h = el('button', { type: 'button', class: 'bhead2' }, [el('span', { class: 'zsw', style: `--zc:${z.color}` }), z.lugar, el('small', null, String(ids.length))]); h.addEventListener('click', () => select(z.id)); info.append(h); }
          const box = el('div', { class: 'chips' });
          ids.forEach((id) => { const c = el('button', { type: 'button', class: 'chip sec', style: `--zc:${z.color}`, 'data-id': id }, byId[id].name); c.addEventListener('click', () => focusBar(id)); box.append(c); });
          info.append(box);
        });
        info.append(el('p', { id: 'ver', style: 'margin:.9rem 0 .4rem' }));
      }
      function select(key, animate = true) {
        const it = ITEMS.find((x) => x.key === key) || ITEMS[0];
        cur = it.key;
        Object.entries(btns).forEach(([k, b]) => b.setAttribute('aria-pressed', k === cur ? 'true' : 'false'));
        map.markArea(null);
        map.markZone(it.sub ? ZONA[it.key].i : null);
        go(it.zs.flatMap((z) => idsOf(z.id)), animate);
        render(it);
        history.replaceState(null, '', '#/montevideo/' + it.key);
      }
      function focusBar(id) {
        map.markArea(id);
        info.querySelectorAll('.chip.sec').forEach((c) => c.classList.toggle('is-active', c.dataset.id === id));
        info.querySelector('#ver').innerHTML = `<a class="btn ghost sm arrow" href="${href(MVD, id)}">Ficha de ${esc(byId[id].name)}</a>`;
        go([id], true, 0.35);
      }
      map.on('area', (id) => {
        // con todo Montevideo a la vista no se cambia de botón: solo se marca el barrio
        if (cur !== 'todo' && cur !== byId[id].zona) select(byId[id].zona, false);
        focusBar(id);
      });
      select(param || 'todo', false);
    }).catch((e) => { console.error(e); root.innerHTML = '<div class="wrap"><p class="empty">No se pudo cargar el mapa de Montevideo.</p></div>'; });
    return { destroy: () => { destroyed = true; map && map.destroy(); } };
  };
})();
