// Adapta el motor copiado de Ecuador a Argentina (proyección con kx, sin recuadro insular, línea de referencia configurable).
const fs = require('fs');
const path = require('path');
const J = (f) => path.join(__dirname, '..', 'js', f);
const must = (c, m) => { if (!c) throw new Error(m); };
const cut = (s, from, to, repl = '') => { const a = s.indexOf(from), b = s.indexOf(to, a + from.length); must(a >= 0 && b > a, 'marcador: ' + from.slice(0, 50) + ' → ' + to.slice(0, 30)); return s.slice(0, a) + repl + s.slice(b); };
const sub = (s, a, b) => { must(s.includes(a), 'no está: ' + a.slice(0, 60)); return s.replace(a, b); };

// ───── util ─────
let u = fs.readFileSync(J('ec-util.js'), 'utf8');
u = cut(u, "  U.project = (lon, lat, gal)", "})();", `  U.project = (lon, lat) => { const p = G().proj.main; return [p.x0 + (lon - p.lonRef) * p.kx, p.y0 + (p.latRef - lat) * p.k]; };
  U.unproject = (x, y) => { const p = G().proj.main; return [p.lonRef + (x - p.x0) / p.kx, p.latRef - (y - p.y0) / p.k]; };
  U.isInset = () => false;
`);
fs.writeFileSync(J('ec-util.js'), u);

// ───── mapa ─────
let m = fs.readFileSync(J('ec-map.js'), 'utf8');
m = cut(m, '  const FULL = {', '  class AtlasMap {', `  const CFG = EC.CFG;
  const FULL = CFG.views.all;
  const MAX_W = CFG.maxW, MIN_W = CFG.minW;
  const lonX = (lon) => (lon - G.proj.main.lonRef) * G.proj.main.kx;
  const latY = (lat) => (G.proj.main.latRef - lat) * G.proj.main.k;
  const REGION_LABELS = CFG.regionLabels;
  const CONTEXT_LABELS = CFG.contextLabels;

`);
m = sub(m, "label: 'Mapa interactivo de las provincias del Ecuador' }", "label: 'Mapa interactivo de las provincias de ' + CFG.country }");
// relieve y cuadrícula
m = cut(m, "      svg('image', { href: 'assets/relief-main.webp'", '      // Vecinos', `      svg('image', { href: CFG.relief.href, x: CFG.relief.x, y: CFG.relief.y, width: CFG.relief.w, height: CFG.relief.h, preserveAspectRatio: 'none', class: 'relief-img' }, this.gRelief);
      this.gGrat = svg('g', { class: 'grat' }, s);
      for (let lon = -75; lon <= -50; lon += CFG.gratStep) svg('path', { d: \`M\${lonX(lon)} 0V\${G.h}\` }, this.gGrat);
      for (let lat = -20; lat >= -60; lat -= CFG.gratStep) svg('path', { d: \`M0 \${latY(lat)}H\${G.w}\` }, this.gGrat);

`);
m = sub(m, "      this.gIslands = svg('g', { class: 'isl-fills' }, s);\n      // Islas (contorno propio para dar más peso visual a Galápagos)\n", '');
// línea de referencia
m = cut(m, '      // Línea equinoccial y corte', '      // Capa de interacción', `      // Línea de referencia (trópico)
      this.gEq = svg('g', { class: 'equator' }, s);
      svg('path', { class: 'eq-line', d: \`M0 \${latY(CFG.refLine.lat)}H\${G.w}\` }, this.gEq);
      const eqT = svg('g', { transform: \`translate(\${lonX(CFG.refLine.lon)} \${latY(CFG.refLine.lat)})\` }, this.gEq);
      svg('text', { class: 'eq-text', x: 0, y: -8, 'text-anchor': CFG.refLine.anchor }, svg('g', { class: 'inv' }, eqT)).textContent = CFG.refLine.label;

`);
m = sub(m, "class: 'hit' + (p.inset ? ' hit-wide' : '')", "class: 'hit' + (p.wide ? ' hit-wide' : '')");
// vistas
m = sub(m, "      if (f === 'main') return this.fit(MAIN, 0);\n      if (f === 'gal') return this.fit(GAL, 0);\n", "      if (f === 'main') return this.fit(FULL, 0);\n");
m = sub(m, "if (f.box) { const [lo0, la0, lo1, la1] = f.box;", "if (f.box) { const [lo0, la0, lo1, la1] = f.box;");
// límites de la vista
m = sub(m, "v.x = U.clamp(v.x, -420, Math.max(-420, G.w - v.w));\n      v.y = U.clamp(v.y, -60, Math.max(-60, G.h - v.h));", "v.x = v.w > G.w + 400 ? (G.w - v.w) / 2 : U.clamp(v.x, -200, G.w - v.w + 200);\n      v.y = v.h > G.h + 300 ? (G.h - v.h) / 2 : U.clamp(v.y, -150, G.h - v.h + 150);");
// marcas del marco
m = cut(m, '    drawTicks() {', '    drawScale() {', `    drawTicks() {
      if (!this.ticks) return;
      const fr = this.frame.getBoundingClientRect(), vr = this.view.getBoundingClientRect();
      const W = fr.width, H = fr.height, ox = vr.left - fr.left, oy = vr.top - fr.top;
      this.ticks.setAttribute('width', W); this.ticks.setAttribute('height', H);
      this.ticks.setAttribute('viewBox', \`0 0 \${W} \${H}\`);
      this.ticks.textContent = '';
      const v = this.vb, ppu = this.ppu, p = G.proj.main;
      const sx = (x) => ox + (x - v.x) * ppu + (vr.width - v.w * ppu) / 2;
      const sy = (y) => oy + (y - v.y) * ppu + (vr.height - v.h * ppu) / 2;
      const lon0 = p.lonRef + (v.x - p.x0) / p.kx, lon1 = p.lonRef + (v.x + v.w - p.x0) / p.kx;
      const lat1 = p.latRef - (v.y - p.y0) / p.k, lat0 = p.latRef - (v.y + v.h - p.y0) / p.k;
      const steps = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10];
      const stepLon = steps.find((s) => s * p.kx * ppu >= 64) || 10, stepLat = steps.find((s) => s * p.k * ppu >= 64) || 10;
      const line = (x1, y1, x2, y2, cls) => svg('line', { x1, y1, x2, y2, class: cls }, this.ticks);
      const each = (a, b, step, fn) => { const sub = step / 4; for (let v_ = Math.ceil(a / sub) * sub; v_ <= b; v_ += sub) fn(v_, Math.abs(v_ / step - Math.round(v_ / step)) < 1e-6); };
      each(lon0, lon1, stepLon, (lon, major) => {
        const px = sx((lon - p.lonRef) * p.kx + p.x0);
        if (px < ox || px > ox + vr.width) return;
        const len = major ? 9 : 4;
        line(px, oy + vr.height, px, oy + vr.height + len, 'tick' + (major ? ' major' : ''));
        line(px, oy, px, oy - len, 'tick' + (major ? ' major' : ''));
        if (major) { const t = svg('text', { x: px, y: oy + vr.height + 21, 'text-anchor': 'middle', class: 'tick-label' }, this.ticks); t.textContent = U.dms(lon, 'lon').replace(/ /g, '\\u00a0'); }
      });
      each(lat0, lat1, stepLat, (lat, major) => {
        const py = sy((p.latRef - lat) * p.k + p.y0);
        if (py < oy || py > oy + vr.height) return;
        const len = major ? 9 : 4;
        line(ox, py, ox - len, py, 'tick' + (major ? ' major' : ''));
        line(ox + vr.width, py, ox + vr.width + len, py, 'tick' + (major ? ' major' : ''));
        if (major) { const e = svg('text', { x: ox - 14, y: py, 'text-anchor': 'middle', class: 'tick-label', transform: \`rotate(-90 \${ox - 14} \${py})\` }, this.ticks); e.textContent = U.dms(lat, 'lat').replace(/ /g, '\\u00a0'); }
      });
    }

`);
m = cut(m, '    drawScale() {', '    layoutLabels() {', `    drawScale() {
      if (!this.scaleEl) return;
      const kmPerPx = 111.2 / (G.proj.main.k * this.ppu);
      const nice = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
      let km = nice[0];
      for (const n of nice) { if (n / kmPerPx <= 150) km = n; }
      this.scaleEl.innerHTML = \`<span class="sb" style="width:\${(km / kmPerPx).toFixed(0)}px"></span><span class="sl">\${km} km</span>\`;
    }

`);
// etiquetas: sin lógica de Galápagos
m = sub(m, "        const galZ = this.vb.w < 1500 && U.isInset(this.vb.x + this.vb.w / 2, this.vb.y + this.vb.h / 2);\n        const show = mode === 'provinces' && (!hl || hl.has(L.p.id)) && !(L.p.id === 'galapagos' && galZ);", "        const show = mode === 'provinces' && (!hl || hl.has(L.p.id));");
if (m.includes('      // Islas\n')) m = cut(m, '      // Islas\n', '      // Regiones (grandes)', '');
m = sub(m, "        const west = pl && pl.province === 'galapagos';\n", "        const west = false;\n");
m = sub(m, "      const gal = U.isInset(x, y);\n      const [lon, lat] = U.unproject(x, y, gal);", "      const [lon, lat] = U.unproject(x, y);");
m = sub(m, "      this.islLabels = [];\n", '');
fs.writeFileSync(J('ec-map.js'), m);
console.log('motor adaptado');
