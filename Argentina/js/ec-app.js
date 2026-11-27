/* Enrutador y navegación. */
(function () {
  const EC = (window.EC = window.EC || {});
  const U = EC.util;
  const root = document.getElementById('app');
  const app = (EC.app = {});

  const routes = [
    [/^\/?$|^\/inicio$/, 'inicio', () => 'Inicio', () => EC.views.home(root)],
    // un solo mapa: #/mapa/provincia/partido/localidad
    [/^\/mapa(?:\/([\w-]+(?:\/[\w-]+){0,2}))?$/, 'mapa', () => 'Mapa', (m) => EC.views.mapa(root, app, m[1])],
    [/^\/buenos-aires(?:\/([\w-]+))?$/, 'bsas', () => 'Buenos Aires', (m) => EC.views.bsas(root, app, m[1])],
    // direcciones de las secciones anteriores (Provincias, Partido, Localidad, barrios) → mapa
    [/^\/(provincias|partidos|localidades|barrios|sectores|ciudades)(?:\/(.*))?$/, 'mapa', () => 'Mapa', (m) => { location.replace(EC.views.mapaDesde(m[1] === 'sectores' ? 'barrios' : m[1], m[2])); }],
  ];

  let current = null, currentRe = null;
  function render() {
    const path = location.hash.replace(/^#/, '') || '/';
    // dentro de la misma vista (al acercarse o alejarse en el mapa) no se rehace la página
    if (current && current.update && currentRe && currentRe.test(path)) { current.update(currentRe.exec(path)); return; }
    if (current && current.destroy) { try { current.destroy(); } catch (e) { console.error(e); } }
    current = null; currentRe = null;
    root.textContent = '';
    window.scrollTo(0, 0);
    let matched = false;
    for (const [re, key, title, fn] of routes) {
      const m = re.exec(path);
      if (!m) continue;
      matched = true;
      document.title = `${title(m)} · Argentina`;
      document.querySelectorAll('.nav a').forEach((a) => (key === a.dataset.key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
      try { current = fn(m) || null; currentRe = re; } catch (e) { console.error(e); root.innerHTML = '<div class="wrap" style="padding-block:4rem"><h1>Algo salió mal</h1><p>No se pudo mostrar esta página. Intenta volver al <a href="#/">inicio</a>.</p></div>'; }
      break;
    }
    if (!matched) { document.title = 'Página no encontrada'; root.innerHTML = '<div class="wrap" style="padding-block:4rem"><h1>No encontramos esa página</h1><p><a href="#/">Volver al inicio</a></p></div>'; }
    const h = root.querySelector('.page-title');
    if (h) h.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', render);
  if (!location.hash) history.replaceState(null, '', '#/');
  render();
})();
