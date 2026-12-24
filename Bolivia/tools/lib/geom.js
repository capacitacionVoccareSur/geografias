// Geometría común de los generadores (coordenadas [lon, lat] o del lienzo).
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((px - a[0]) * dx + (py - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy)); };
const inRing = ([x, y], r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins; } return ins; };
const inPolys = (pt, ps) => ps.some((p) => inRing(pt, p[0]) && !p.slice(1).some((h) => inRing(pt, h)));
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(s / 2); };
const bbox = (ps) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; ps.forEach((p) => p[0].forEach(([x, y]) => { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); })); return [a, b, c, d]; };
const distPolys = (pt, ps) => { let m = Infinity; for (const p of ps) for (const r of p) for (let i = 0; i < r.length - 1; i++) m = Math.min(m, segDist(pt[0], pt[1], r[i], r[i + 1])); return m; };
// Douglas-Peucker. Los anillos cerrados se parten en el punto más lejano para no colapsar.
function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) { const [f, l] = st.pop(); let m = 0, k = -1; for (let i = f + 1; i < l; i++) { const d = segDist(pts[i][0], pts[i][1], pts[f], pts[l]); if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; st.push([f, k], [k, l]); } }
  return pts.filter((_, i) => keep[i]);
}
// punto interior para el nombre: el más alejado del borde del polígono mayor
function labelPoint(ps) {
  const ring = ps.map((p) => p[0]).sort((a, b) => area(b) - area(a))[0], one = [[ring]];
  let [x0, y0, x1, y1] = bbox(one), step = Math.max(x1 - x0, y1 - y0) / 24, bp = null, bd = -1;
  for (let pass = 0; pass < 3; pass++) {
    for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) { if (!inRing([x, y], ring)) continue; const d = distPolys([x, y], one); if (d > bd) { bd = d; bp = [x, y]; } }
    if (!bp) return ring[0];
    x0 = bp[0] - step; x1 = bp[0] + step; y0 = bp[1] - step; y1 = bp[1] + step; step /= 4;
  }
  return bp;
}
module.exports = { polysOf, segDist, inRing, inPolys, area, bbox, distPolys, simplify, labelPoint };
