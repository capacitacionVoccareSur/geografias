/* Vistas: inicio, mapa único (departamento → provincia → distrito) y Lima. Versión Perú. */
(function () {
  const EC = (window.EC = window.EC || {});
  const U = EC.util, el = U.el, G = window.EC_GEO, GUIA = window.EC_GUIA;
  const V = (EC.views = {});
  const P = EC.PROVS, DIST = window.EC_DISTRITOS;
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const millones = (n) => (n >= 1e6 ? U.num(n / 1e6, 1) + ' M' : n >= 1e4 ? U.num(Math.round(n / 1000)) + ' mil' : U.num(n));
  const hab = (n) => (n ? millones(n) + ' hab.' : '');
  // desplaza solo la lista lateral (scrollIntoView movía toda la página)
  const scrollSide = (b) => { const s = b && b.closest('.atlas-side'); if (s) s.scrollTop = b.offsetTop - s.clientHeight / 2; };
  const ZONA = {}; EC.ZONAS.forEach((z, i) => (ZONA[z.id] = { ...z, i }));
  const zsw = (color) => `<span class="zsw" style="--zc:${color}"></span>`;
  // los límites de los distritos pesan: se carga un archivo por departamento, cuando hace falta
  const bordes = (dep) => U.loadScript(`js/distritos/${dep}.js`).then(() => window.EC_BORDES[dep]);
  const guiaD = (d) => GUIA.distritos[d.cod] || {};
  const guiaP = (p) => GUIA.provincias[p.prov + '/' + p.id] || {};
  const depNom = (id) => (id === 'callao' ? 'Callao' : P[id].name);

  /* ═════════════ Inicio ═════════════ */
  V.home = function (root) {
    root.innerHTML = `
      <section class="hero">
        <div class="wrap hero-grid">
          <div class="hero-copy">
            <div>
              <p class="eyebrow rise">Guía de consulta para ubicar direcciones</p>
              <h1 class="page-title rise d1" tabindex="-1">Geografía<em>del Perú</em></h1>
              <p class="lede rise d2">Las direcciones se toman en este orden: <b>departamento, provincia y distrito</b>. Están los tres en un solo mapa: toque un departamento y se acerca hasta sus provincias y distritos.</p>
              <div class="hero-actions rise d3">
                <a class="btn arrow" href="#/mapa">Abrir el mapa</a>
                <a class="btn ghost arrow" href="#/lima">Lima y Callao</a>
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
              ['Población', `≈ ${U.num(EC.TOTAL.pop / 1e6, 1)} millones`, 'Censo 2025, INEI'],
              ['División', '24 departamentos y el Callao', `196 provincias y ${U.num(EC.TOTAL.nd)} distritos`],
              ['Capital', 'Lima', 'Lima Metropolitana son 43 distritos; el Callao, al lado, es otra provincia'],
              ['Más poblado', 'Lima', `${U.num((P.lima.pop / EC.TOTAL.pop) * 100, 0)} % de los habitantes viven en el departamento de Lima`],
              ['Más extenso', 'Loreto', 'En la selva norte; su capital es Iquitos'],
              ['Regiones naturales', 'Costa, sierra y selva', 'Muchos departamentos tienen dos o las tres'],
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
            <li><span class="num">01</span><div><h3><a href="#/mapa">Departamento</a></h3><p>Los 24 departamentos y el Callao, con su capital y sus distritos más poblados. Es el primer nivel del mapa.</p></div><div class="meta"><span>25</span></div></li>
            <li><span class="num">02</span><div><h3><a href="#/mapa/arequipa">Provincia</a></h3><p>Al tocar un departamento aparecen sus provincias. Muchas se llaman igual que su capital o que el departamento.</p></div><div class="meta"><span>196</span></div></li>
            <li><span class="num">03</span><div><h3><a href="#/mapa/arequipa/arequipa">Distrito</a></h3><p>Al tocar una provincia aparecen sus distritos, con sus límites y su población. Es el dato que más ayuda a ubicar una dirección.</p></div><div class="meta"><span>${U.num(EC.TOTAL.nd)}</span></div></li>
            <li><span class="num">04</span><div><h3><a href="#/lima">Lima y Callao</a></h3><p>Sección aparte: los 43 distritos de Lima Metropolitana y los 7 del Callao, por zona (centro, norte, este, sur y Callao).</p></div><div class="meta"><span>50</span></div></li>
          </ol>
          <div class="extras two" id="division">
            <div class="extra"><h3>Además: el mismo nombre en tres niveles</h3><p>En el Perú es común que el departamento, la provincia y el distrito se llamen igual: <b>Lima, Lima, Lima</b> o <b>Cusco, Cusco, Cusco</b>. Si el cliente dice solo «Arequipa», puede ser cualquiera de los tres: por eso se pregunta el <b>distrito</b>.</p></div>
            <div class="extra"><h3>Además: ciudad y distrito</h3><p>Las ciudades grandes se reparten en varios distritos, cada uno con su municipalidad. Algunas ni siquiera tienen un distrito con su nombre: <b>Pucallpa</b> se reparte entre Callería, Yarinacocha y Manantay. También hay nombres repetidos: hay un <b>Miraflores</b> en Lima y otro en Arequipa.</p></div>
          </div>
          <p class="foot-note" style="margin-top:var(--s5)">Es una ayuda de contexto: la dirección exacta se confirma siempre con el mapa de despacho o la ubicación que comparte el cliente. Los distritos creados en los últimos años están en las listas y en el buscador, pero todavía sin límite propio en el mapa.</p>
        </div>
      </section>

      <section class="credits">
        <div class="wrap cols">
          <div><h4>Mapas</h4><p>Límites de departamentos, provincias y distritos: Instituto Geográfico Nacional (IGN), vía OCHA (CC BY-IGO), simplificados; referenciales. Países vecinos: geoBoundaries. Relieve calculado con teselas Terrarium (SRTM y GEBCO, vía AWS Open Data).</p></div>
          <div><h4>Nombres</h4><p>Código y capital de cada distrito: catálogo de UBIGEO del INEI. Tildes y nombres de uso común: Wikidata (CC0) y GeoNames (CC BY 4.0).</p></div>
          <div><h4>Cifras</h4><p>Población: INEI, Censo 2025, por distrito (según Wikidata); la de provincias y departamentos es la suma de sus distritos.</p></div>
        </div>
      </section>`;
    const map = new EC.AtlasMap(root.querySelector('#heroMap'), { wheel: 'ctrl', touchPan: false, controls: false, label: 'Mapa de los departamentos del Perú' });
    map.setScene({ focus: BOX_PAIS, tint: 0.62, labels: 'provinces', places: false }, { animate: false });
    const cap = root.querySelector('#heroCaption');
    map.on('hover', (id) => { cap.textContent = id ? `${P[id].name} · ${EC.REGIONS[P[id].region].name}` : 'Pasa el cursor por el mapa'; });
    map.on('select', (id) => { if (id) location.hash = '#/mapa/' + id; });
    return { destroy: () => map.destroy() };
  };

  /* ═════════════ Mapa único: país → departamento → provincia → distrito ═════════════
     Un solo mapa que se acerca al hacer clic. La dirección (#/mapa/departamento/provincia/distrito) guarda el nivel,
     así «atrás» sube un nivel y un enlace abre directo el lugar. (El motor llama «provincias» a los departamentos.) */
  const BOX_PAIS = { box: [-82.2, -18.7, -67.8, 0.3] };
  const href = (dep, prov, dist) => '#/mapa' + (dep ? '/' + dep + (prov ? '/' + prov + (dist ? '/' + dist : '') : '') : '');
  const distHref = (d) => href(d.dep, d.pv, d.id);

  V.mapa = function (root, app, param) {
    root.innerHTML = `
      <h1 class="sr-only page-title" tabindex="-1">Mapa del Perú: departamento, provincia y distrito</h1>
      <div class="atlas cities" id="mapa">
        <aside class="atlas-side" aria-label="Lugares">
          <div class="side-block">
            <nav class="crumbs-map" id="crumbs" aria-label="Nivel del mapa"></nav>
            <input class="search" type="search" id="q" placeholder="Buscar un lugar…" aria-label="Buscar departamento, provincia o distrito" autocomplete="off">
          </div>
          <div class="side-block" style="border-bottom:none"><h2 id="lhead"></h2><ul class="plist" id="list"></ul></div>
        </aside>
        <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        <aside class="detail" id="detail" aria-label="Ficha" aria-live="polite"></aside>
      </div>`;
    const A = root.querySelector('#mapa'), crumbs = root.querySelector('#crumbs'), q = root.querySelector('#q'), list = root.querySelector('#list'), lhead = root.querySelector('#lhead'), detail = root.querySelector('#detail');
    const map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de departamentos, provincias y distritos' });
    // al acercarse se aclaran los colores y se quitan los nombres de los departamentos para dar lugar a los de adentro
    const layers = (zoom) => { map.layerOverride = zoom ? { tint: 0.3, labels: false, places: false } : {}; map.applyLayers(); };
    map.setScene({ tint: 0.6, labels: 'provinces', places: 'capitals', equator: false, cantones: false, regions: 'provinces', focus: BOX_PAIS }, { animate: false });

    let PROV = window.EC_PARTIDOS || null;
    const provReady = PROV ? Promise.resolve() : U.loadScript('js/partidos-data.js').then(() => { PROV = window.EC_PARTIDOS; });
    provReady.catch(() => {});
    const byPop = (a, b) => b.pop - a.pop || a.name.localeCompare(b.name, 'es');
    const provsOf = (dep) => PROV.filter((p) => p.prov === dep).sort(byPop);
    const distOf = (p) => DIST.filter((d) => d.dep === p.prov && d.pv === p.id && !d.une).sort(byPop);
    const sola = (dep) => { const l = provsOf(dep); return l.length === 1 ? l[0] : null; }; // el Callao tiene una sola provincia: se va directo a sus distritos

    let st = { dep: null, prov: null, dist: null };
    let areasKey = null, first = true, destroyed = false, tok = 0;
    const go = (h) => { if (location.hash !== h) location.hash = h; };
    const up = () => (st.dist ? href(st.dep, st.prov.id) : st.prov && !sola(st.dep) ? href(st.dep) : href());

    const bbox = (ids) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      ids.forEach((id) => { const e = map.areaEl && map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
      return x0 === Infinity ? null : { x: x0, y: y0, w: Math.max(x1 - x0, 4), h: Math.max(y1 - y0, 4) };
    };
    const fly = (b, animate) => { if (!b) return; const f = map.fit(b, 0.08); if (animate) map.flyTo(f, 750); else map.setView(map.clampView(f)); };

    /* capas del mapa: las provincias llevan «p:» y los distritos «d:» en su identificador */
    function areasDep(dep) {
      if (areasKey === dep) return; areasKey = dep;
      const ps = provsOf(dep);
      map.setAreas(ps.map((p) => ({ id: 'p:' + p.id, d: p.d })));
      map.setSectors(ps.map((p) => ({ name: p.name, x: p.x, y: p.y })));
    }
    function areasProv(p, B) {
      const k = p.prov + '/' + p.id; if (areasKey === k) return; areasKey = k;
      const ds = DIST.filter((d) => d.dep === p.prov && d.pv === p.id && !d.nuevo).sort(byPop), otras = provsOf(p.prov).filter((o) => o !== p);
      map.setAreas([
        ...otras.map((o) => ({ id: 'p:' + o.id, d: o.d, cls: 'vecina' })),
        // en Lima Metropolitana y el Callao, los distritos se pintan por zona
        ...ds.map((d) => ({ id: 'd:' + d.id, d: B[d.cod], ...(d.zona ? { z: ZONA[d.zona].i, color: ZONA[d.zona].color } : {}) })),
      ]);
      map.setSectors([...ds, ...otras].map((d) => ({ name: d.name, x: d.x, y: d.y })));
    }
    function areasNone() { if (areasKey === null) return; areasKey = null; map.setAreas([]); map.setSectors([]); }

    /* lista de la izquierda */
    const item = (label, sub, right, h, current) => {
      const b = el('button', { type: 'button', 'aria-current': current ? 'true' : 'false' }, [sub ? el('span', null, [label, el('em', { class: 'sub' }, sub)]) : label, el('small', null, right || '')]);
      b.addEventListener('click', () => { q.value = ''; go(h); });
      return b;
    };
    const add = (n) => list.append(el('li', null, n));
    const head = (t, n) => { lhead.innerHTML = `${esc(t)} <span class="mono" style="color:var(--muted)">(${U.num(n)})</span>`; };
    const lh = (t) => el('li', { class: 'lh' }, t);
    function renderList() {
      list.innerHTML = '';
      const f = norm(q.value.trim());
      if (f) return renderSearch(f);
      const { dep, prov, dist } = st;
      if (!dep) {
        head('Departamentos', EC.PROV_IDS.length);
        EC.PROV_IDS.forEach((id) => {
          const b = item(P[id].name, id === 'callao' ? 'Provincia Constitucional' : null, P[id].capital === P[id].name ? '' : P[id].capital, href(id));
          b.dataset.id = id;
          b.addEventListener('pointerenter', () => map.setHover(id));
          b.addEventListener('pointerleave', () => map.setHover(null));
          add(b);
        });
        return;
      }
      if (!prov) { const ps = provsOf(dep); head('Provincias por población', ps.length); ps.forEach((p) => add(item(p.name, norm(p.cap) !== norm(p.name) ? 'Capital: ' + p.cap : null, hab(p.pop), href(dep, p.id)))); return; }
      const ds = distOf(prov);
      head('Distritos por población', ds.length);
      ds.forEach((d) => add(item(d.name, d.zona && d.zona !== 'callao' ? ZONA[d.zona].name : null, hab(d.pop), distHref(d), dist && dist.id === d.id)));
      const cur = list.querySelector('[aria-current="true"]'); if (cur) scrollSide(cur);
    }
    function renderSearch(f) {
      const hits = [];
      // primero lo que se llama así, después lo que empieza así, y al final lo que lo contiene (o lo tiene como otro nombre)
      const rank = (name, otros) => { const n = norm(name); return n === f ? 0 : n.startsWith(f) ? 1 : n.includes(f) ? 2 : norm(otros || '').includes(f) ? 1.5 : -1; };
      const push = (r, nivel, pop, node) => { if (r >= 0) hits.push([r, nivel, -pop, node]); };
      EC.PROV_IDS.forEach((id) => push(rank(P[id].name, P[id].capital), 0, P[id].pop, () => item(P[id].name, 'Departamento', '', href(id))));
      if (PROV) PROV.forEach((p) => { const g = guiaP(p); push(rank(p.name, [p.cap, g.ciudad, g.aka].filter(Boolean).join(', ')), 1, p.pop, () => item(p.name, 'Provincia · ' + depNom(p.prov) + (g.ciudad && norm(g.ciudad) !== norm(p.name) ? ' · ciudad de ' + g.ciudad : ''), hab(p.pop), href(p.prov, p.id))); });
      DIST.forEach((d) => { if (d.une) return; const g = guiaD(d); push(rank(d.name, [d.cap, g.aka].filter(Boolean).join(', ')), 2, d.pop, () => item(d.name, 'Distrito · ' + nomProv(d) + ', ' + depNom(d.dep), hab(d.pop), distHref(d))); });
      hits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      head('Resultados', hits.length);
      hits.slice(0, 60).forEach((h) => add(h[3]()));
      if (hits.length > 60) list.append(el('li', { class: 'empty' }, 'Se muestran los primeros 60: escriba un poco más.'));
      if (!hits.length) list.append(el('li', { class: 'empty' }, 'Ningún departamento, provincia ni distrito con ese nombre.'));
    }
    const nomProv = (d) => { const p = PROV && PROV.find((x) => x.prov === d.dep && x.id === d.pv); return p ? p.name : ''; };

    /* ruta de arriba: Perú › departamento › provincia › distrito */
    function renderCrumbs() {
      const c = [['Perú', href()]];
      if (st.dep) c.push([P[st.dep].name, href(st.dep)]);
      if (st.prov && !sola(st.dep)) c.push([st.prov.name, href(st.dep, st.prov.id)]);
      if (st.dist) c.push([st.dist.name, null]);
      crumbs.innerHTML = c.map(([t, h], i) => (i === c.length - 1 ? `<span aria-current="location">${esc(t)}</span>` : `<a href="${h}">${esc(t)}</a><i aria-hidden="true">›</i>`)).join('');
    }

    /* ficha de la derecha */
    const row = (d) => `<li><a class="rowlink" href="${distHref(d)}"><span>${esc(d.name)}</span><small>${hab(d.pop)}</small></a></li>`;
    function fichaDep(id) {
      const p = P[id], reg = EC.REGIONS[p.region], ps = provsOf(id), top = DIST.filter((d) => d.dep === id && !d.une).sort(byPop).slice(0, 6);
      const adj = (G.adjacency[id] || []).slice().sort((a, b) => P[a].name.localeCompare(P[b].name, 'es')), ext = G.borders[id] || [];
      return `
        <button class="close" type="button" aria-label="Volver al país">×</button>
        <span class="chip region-chip"><i class="dot" style="--c:${reg.color}"></i>${reg.name}</span>
        <h2 tabindex="-1">${esc(p.name)}</h2>
        ${id === 'callao' ? '<p class="aka">Provincia Constitucional del Callao</p>' : ''}
        <dl class="grid">
          <div><dt>Capital</dt><dd>${esc(p.capital)}${p.capitalAlt >= 100 ? `<br><small>≈ ${U.num(Math.round(p.capitalAlt / 10) * 10)} m s. n. m.</small>` : ''}</dd></div>
          <div><dt>Población</dt><dd>${millones(p.pop)}<br><small>Censo 2025</small></dd></div>
        </dl>
        <p style="margin-top:1.1rem">${p.resumen}</p>
        ${id === 'lima' || id === 'callao' ? '<p class="note-plain"><a href="#/lima">Ver Lima y Callao por zonas</a></p>' : ''}
        <p class="note-plain">Se divide en ${ps.length > 1 ? `<b>${ps.length} provincias</b> y ` : ''}<b>${p.nd} distritos</b>. Toque ${ps.length > 1 ? 'una provincia' : 'un distrito'} en el mapa o en la lista para acercarse.</p>
        <h3>Distritos más poblados</h3><ul class="reflist">${top.map(row).join('')}</ul>
        <h3>Limita con</h3>
        <div class="neigh">${adj.map((a) => `<a class="chip" href="${href(a)}">${P[a].name}</a>`).join('')}${ext.map((e) => `<span class="chip ext">${e}</span>`).join('')}</div>`;
    }
    function fichaProv(p) {
      const g = guiaP(p), ds = distOf(p), nuevos = ds.filter((d) => d.nuevo);
      return `
        <button class="close" type="button" aria-label="Volver a ${esc(P[p.prov].name)}">×</button>
        <p class="eyebrow" style="margin:0">Provincia · ${esc(depNom(p.prov))}</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(p.name)}</h2>
        <dl class="grid">
          <div><dt>Capital</dt><dd>${esc(p.cap)}</dd></div>
          <div><dt>Población</dt><dd>${millones(p.pop)}<br><small>Censo 2025</small></dd></div>
        </dl>
        ${g.nota ? `<p class="note-plain">${esc(g.nota)}</p>` : ''}
        ${p.prov === 'lima' && p.id === 'lima' ? `<h3>Zonas</h3><ul class="zleg">${EC.ZONAS.filter((z) => z.id !== 'callao').map((z) => `<li>${zsw(z.color)}${esc(z.name)}</li>`).join('')}</ul><p class="note-plain"><a href="#/lima">Ver Lima y Callao por zonas</a></p>` : ''}
        <p class="note-plain">Tiene <b>${ds.length} distrito${ds.length === 1 ? '' : 's'}</b>. Toque uno en el mapa o en la lista para acercarse.</p>
        ${nuevos.length ? `<h3>Sin límite en el mapa</h3><p class="note-plain">${nuevos.map((d) => `<a href="${distHref(d)}">${esc(d.name)}</a>`).join(', ')}: ${ds.some((d) => d.nuevo && /^12060[46]$/.test(d.cod)) ? 'el IGN los trae unidos, sin el límite entre los dos.' : nuevos.length === 1 ? 'es un distrito nuevo; el mapa todavía lo muestra dentro del distrito del que se separó.' : 'son distritos nuevos; el mapa todavía los muestra dentro de los distritos de los que se separaron.'}</p>` : ''}`;
    }
    function fichaDist(d) {
      const p = st.prov, g = guiaD(d), z = d.zona ? ZONA[d.zona] : null;
      const igual = DIST.filter((o) => o !== d && !o.une && norm(o.name) === norm(d.name)).sort(byPop);
      const gp = guiaP(p), enCiudad = gp.ciudad && gp.ciudad !== 'Lima' && gp.nota.includes(d.name) && norm(gp.ciudad) !== norm(d.name);
      return `
        <button class="close" type="button" aria-label="Volver a ${esc(p.name)}">×</button>
        <p class="eyebrow" style="margin:0">Distrito · ${esc(p.name)}</p>
        <h2 tabindex="-1" style="margin-top:.2rem">${esc(d.name)}</h2>
        ${g.aka ? `<p class="aka">También: ${esc(g.aka)}</p>` : ''}
        ${z ? `<p class="aka">${zsw(z.color)}${esc(z.name)}</p>` : ''}
        <dl class="grid">
          <div><dt>Departamento</dt><dd><a href="${href(d.dep)}">${esc(depNom(d.dep))}</a></dd></div>
          <div><dt>Provincia</dt><dd><a href="${href(d.dep, p.id)}">${esc(p.name)}</a></dd></div>
          <div><dt>Población</dt><dd>${d.pop ? millones(d.pop) + '<br><small>Censo 2025</small>' : 'Sin dato'}</dd></div>
          ${d.cap ? `<div><dt>Capital</dt><dd>${esc(d.cap)}</dd></div>` : ''}
        </dl>
        ${d.nuevo ? `<p class="note-plain">${/^12060[46]$/.test(d.cod) ? 'El IGN trae Mazamari y Pangoa unidos, sin el límite entre los dos: el mapa muestra toda la provincia.' : 'Es un distrito nuevo: todavía no tiene límite propio en el mapa, que muestra toda la provincia.'}</p>` : ''}
        ${enCiudad ? `<p class="note-plain">Es parte de la ciudad de <b>${esc(gp.ciudad)}</b>.</p>` : ''}
        ${g.nota ? `<p class="note-plain">${esc(g.nota)}</p>` : ''}
        ${igual.length ? `<h3>Otros distritos llamados igual</h3><ul class="reflist">${igual.slice(0, 8).map((o) => `<li><a class="rowlink" href="${distHref(o)}"><span>${esc(nomProv(o))}, ${esc(depNom(o.dep))}</span><small>${hab(o.pop)}</small></a></li>`).join('')}</ul>${igual.length > 8 ? `<p class="foot-note">Y ${igual.length - 8} más.</p>` : ''}` : ''}`;
    }
    function renderDetail() {
      A.classList.toggle('has-detail', !!st.dep);
      if (!st.dep) { detail.innerHTML = ''; return; }
      detail.innerHTML = st.dist ? fichaDist(st.dist) : st.prov && !sola(st.dep) ? fichaProv(st.prov) : fichaDep(st.dep);
      detail.querySelector('.close').onclick = () => go(up());
      detail.scrollTop = 0;
    }

    /* aplica el nivel que dice la dirección */
    async function apply(p) {
      const my = ++tok;
      let [dep, provId, distId] = (p || '').split('/');
      if (!P[dep]) dep = null;
      let prov = null, B = null;
      if (dep) {
        try {
          if (!PROV) { lhead.textContent = 'Cargando…'; list.innerHTML = ''; await provReady; }
          prov = (provId && PROV.find((x) => x.prov === dep && x.id === provId)) || sola(dep);
          if (prov) B = await bordes(dep);
        } catch (e) { console.error(e); if (my === tok) { list.innerHTML = ''; lhead.textContent = 'No se pudieron cargar los límites.'; } return; }
        if (my !== tok || destroyed) return;
      }
      const dist = prov && distId ? DIST.find((d) => d.dep === dep && d.pv === prov.id && d.id === distId && !d.une) || null : null;
      const canon = href(dep, prov && (dist || !sola(dep)) ? prov.id : null, dist && dist.id);
      if (location.hash !== canon) history.replaceState(null, '', canon);
      st = { dep, prov, dist };
      const animate = !first; first = false;
      if (!dep) {
        areasNone();
        A.classList.remove('zoom');
        map.select(null, { announce: false });
        layers(false);
        map.flyTo(BOX_PAIS, animate ? 900 : 0);
      } else {
        map.select(dep, { announce: false });
        if (prov) map.selPath.setAttribute('d', '');
        if (prov) areasProv(prov, B); else areasDep(dep);
        // al acercarse, el color del departamento lo llevan sus provincias y distritos
        A.classList.add('zoom'); A.style.setProperty('--pfill', getComputedStyle(map.fillEl[dep]).getPropertyValue('--rc') || 'var(--paper)');
        layers(true);
        // Mazamari y Pangoa comparten un área; los demás distritos nuevos no tienen ninguna
        const area = dist && (dist.nuevo ? (/^12060[46]$/.test(dist.cod) ? 'd:mazamari-y-pangoa' : null) : 'd:' + dist.id);
        map.markArea(area);
        fly(bbox(area ? [area] : Object.keys(map.areaEl).filter((k) => !prov || k.startsWith('d:'))), animate);
      }
      renderCrumbs(); renderList(); renderDetail();
      if (animate) { const h = detail.querySelector('h2'); if (h && A.classList.contains('has-detail')) h.focus({ preventScroll: true }); }
    }

    map.on('select', (id) => { if (id && id !== st.dep) go(href(id)); });
    map.on('area', (id) => {
      if (!st.dep) return;
      if (id === 'd:mazamari-y-pangoa') return go(href(st.dep, st.prov.id));
      go(id.startsWith('p:') ? href(st.dep, id.slice(2)) : href(st.dep, st.prov.id, id.slice(2)));
    });
    map.on('hover', (id) => { if (!st.dep) list.querySelectorAll('button[data-id]').forEach((b) => b.classList.toggle('is-hover', b.dataset.id === id)); });
    q.addEventListener('input', () => { renderList(); if (!PROV) provReady.then(() => { if (!destroyed && q.value) renderList(); }); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = list.querySelector('button'); if (b) b.click(); } });
    apply(param);
    return {
      update: (m) => apply(m[1]),
      destroy: () => { destroyed = true; map.destroy(); },
    };
  };

  /* ═════════════ Lima y Callao por zonas ═════════════ */
  V.lima = function (root, app, param) {
    root.innerHTML = '<h1 class="sr-only page-title" tabindex="-1">Lima y Callao</h1><div class="wrap"><p class="empty" style="padding-top:3rem">Cargando…</p></div>';
    let map = null, destroyed = false;
    Promise.all([bordes('lima'), bordes('callao')]).then(([bl, bc]) => {
      if (destroyed) return;
      const RM = DIST.filter((d) => d.zona).map((d) => ({ ...d, id: d.cod, d: bl[d.cod] || bc[d.cod] }));
      const byId = {}; RM.forEach((d) => (byId[d.id] = d));
      const zOf = {}; RM.forEach((d) => (zOf[d.id] = ZONA[d.zona].i));
      const colorOf = (i) => EC.ZONAS[i].color;
      const idsOf = (i) => RM.filter((d) => zOf[d.id] === i).map((d) => d.id);
      const popOf = (ids) => ids.reduce((a, id) => a + byId[id].pop, 0);
      const todas = EC.ZONAS.map((z, i) => i);
      const ITEMS = [
        { key: 'todo', title: 'Lima y Callao', short: 'Lima y Callao', z: todas, color: EC.ZONAS[0].color,
          txt: 'La ciudad de Lima son <b>43 distritos</b>, cada uno con su municipalidad, más los <b>7 del Callao</b>, que es otra provincia. Se pregunta siempre el <b>distrito</b>.',
          groups: todas.map((i) => ({ label: EC.ZONAS[i].name, key: EC.ZONAS[i].id, ids: idsOf(i), color: EC.ZONAS[i].color })) },
        ...EC.ZONAS.map((z, i) => ({ key: z.id, title: z.name, short: z.name, sub: true, z: [i], color: z.color, txt: z.txt, groups: [{ ids: idsOf(i), color: z.color }] })),
      ];
      root.innerHTML = `
        <h1 class="sr-only page-title" tabindex="-1">Lima y Callao: distritos por zona</h1>
        <div class="atlas sectors" id="lima">
          <aside class="atlas-side" aria-label="Zonas de Lima y Callao">
            <div class="side-block"><p class="step-tag">Lima Metropolitana y Callao</p>
              <p class="resumen">«Lima» puede ser el <b>distrito de Lima</b> (el Cercado), la <b>provincia</b> (la ciudad entera, 43 distritos) o el <b>departamento</b>. Hay que preguntar el distrito.</p>
              <div class="ba3" id="ba3" role="group" aria-label="Elegir zona"></div>
            </div>
            <div class="side-block" style="border-bottom:none"><div id="info" aria-live="polite"></div>
              <p class="foot-note">La división por zonas es la de uso habitual, no una división oficial; un mismo distrito puede aparecer en otra zona según quién la use. Población: Censo 2025.</p></div>
          </aside>
          <div class="atlas-stage"><div class="stage-map"><div id="map" style="height:100%"></div></div></div>
        </div>`;
      const ba3 = root.querySelector('#ba3'), info = root.querySelector('#info');
      map = new EC.AtlasMap(root.querySelector('#map'), { label: 'Mapa de Lima y Callao por zonas' });
      map.setScene({ tint: 0.25, labels: false, places: false, equator: false, cantones: false, regions: false, focus: 'all' }, { animate: false });
      map.setAreas(RM.map((d) => ({ id: d.id, d: d.d, z: zOf[d.id], color: colorOf(zOf[d.id]) })));
      map.setSectors(RM.slice().sort((a, b) => b.pop - a.pop).map((d) => ({ name: d.name, x: d.x, y: d.y })));
      const bbox = (ids) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; ids.forEach((id) => { const e = map.areaEl[id]; if (!e) return; const b = e.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
      const go = (ids, animate = true) => { const f = map.fit(bbox(ids), 0.06); if (animate) map.flyTo(f, 650); else map.setView(map.clampView(f)); };
      const markSet = (set) => { map.gAreas.classList.toggle('has-sel', !!set); Object.values(map.areaEl).forEach((p) => p.classList.toggle('in-sel', !!set && set.has(+p.dataset.z))); };
      const right = (ids) => millones(popOf(ids)) + ' hab.';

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
        const s = el('div'); const nw = (t) => `<span style="white-space:nowrap">${t}</span>`;
        s.innerHTML = `<p class="casos">${nw(`<b>${ids.length}</b> distritos`)} · ${nw(`<b>${millones(popOf(ids))}</b> hab.`)}</p>`; info.append(s);
        it.groups.forEach((g) => {
          if (g.label) { const h = el('button', { type: 'button', class: 'bhead2' }, [el('span', { class: 'zsw', style: `--zc:${g.color}` }), g.label, el('small', null, right(g.ids))]); h.addEventListener('click', () => select(g.key)); info.append(h); }
          const box = el('div', { class: 'chips' });
          g.ids.slice().sort((a, b) => byId[b].pop - byId[a].pop).forEach((id) => {
            const c = el('button', { type: 'button', class: 'chip sec', style: `--zc:${g.color}`, 'data-id': id }, byId[id].name);
            c.addEventListener('click', () => focusPart(id));
            box.append(c);
          });
          info.append(box);
        });
        info.append(el('a', { class: 'btn ghost sm arrow', href: '#/mapa/lima/lima', style: 'margin:.9rem 0 .4rem' }, 'Ver la provincia en el mapa'));
      }
      function select(key, animate = true) {
        const it = ITEMS.find((x) => x.key === key) || ITEMS[0];
        Object.entries(btns).forEach(([k, b]) => b.setAttribute('aria-pressed', k === it.key ? 'true' : 'false'));
        map.markArea(null);
        markSet(new Set(it.z));
        go(it.z.flatMap(idsOf), animate);
        render(it);
        history.replaceState(null, '', '#/lima/' + it.key);
      }
      function focusPart(id) {
        map.markArea(id);
        info.querySelectorAll('.chip.sec').forEach((c) => c.classList.toggle('is-active', c.dataset.id === id));
        go([id]);
      }
      map.on('area', (id) => {
        const key = EC.ZONAS[zOf[id]].id;
        const cur = Object.keys(btns).find((k) => btns[k].getAttribute('aria-pressed') === 'true');
        // con toda la ciudad a la vista no se cambia de botón: solo se marca el distrito
        if (cur !== 'todo' && cur !== key) select(key, false);
        focusPart(id);
      });
      select(param || 'todo', false);
    }).catch((e) => { console.error(e); root.innerHTML = '<div class="wrap"><p class="empty">No se pudo cargar el mapa de Lima.</p></div>'; });
    return { destroy: () => { destroyed = true; map && map.destroy(); } };
  };
})();
