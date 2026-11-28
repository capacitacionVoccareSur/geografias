// Genera el relieve sombreado (assets/relief-main.webp) a partir de teselas Terrarium (z=7).
// Uso:  node tools/build-relief.js   (requiere js/geo-data.js)
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { loadDEM } = require('./lib/dem.js');

const ROOT = path.join(__dirname, '..');
global.window = {};
eval(fs.readFileSync(path.join(ROOT, 'js', 'geo-data.js'), 'utf8').replace('window.EC_GEO', 'global.EC_GEO'));
const GEO = global.EC_GEO;

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const SEA_DEEP = hex('#b9cac6'), SEA_SHELF = hex('#d6e1da');
const STOPS = [[0, hex('#ece4cf')], [400, hex('#e7dcc0')], [1200, hex('#dccaa4')], [2400, hex('#d0b88c')], [3500, hex('#c6a77f')], [4400, hex('#cdb99a')], [5400, hex('#e6e0d4')]];
function landColor(h) {
  for (let i = 1; i < STOPS.length; i++) if (h <= STOPS[i][0]) return mix(STOPS[i - 1][1], STOPS[i][1], clamp01((h - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0])));
  return STOPS[STOPS.length - 1][1];
}

async function landMask(w, h, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${GEO.w} ${GEO.h}" preserveAspectRatio="none"><g fill="#000" stroke="#000" stroke-width="3" stroke-linejoin="round">${body}</g></svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = data[i * info.channels + 3] > 40 ? 1 : 0;
  return m;
}

(async () => {
  fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
  const BB = [-77.5, -43.0, -56.3, -16.2], step = 0.012, zEx = 2.6;
  const [lon0, lon1, lat0, lat1] = BB;
  const dem = await loadDEM(lon0 - 0.2, lon1 + 0.2, lat0 - 0.2, lat1 + 0.2);
  const w = Math.round((lon1 - lon0) / step), h = Math.round((lat1 - lat0) / step);
  const body = GEO.provinces.map((p) => '<path d="' + p.d + '"/>').join('') + GEO.neighbors.map((n) => '<path d="' + n.d + '"/>').join('');
  const MASK = await landMask(w, h, body);
  const E = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let v = dem.at(lon0 + (i + 0.5) * step, lat1 - (j + 0.5) * step);
    if (MASK[j * w + i]) { if (v < 1) v = 1; } else v = v < 0 ? v : -1; // fuera de los países dibujados: mar
    E[j * w + i] = v;
  }
  const S = new Float32Array(w * h);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    let s = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) s += E[(j + dj) * w + i + di] * (di === 0 && dj === 0 ? 4 : di === 0 || dj === 0 ? 2 : 1);
    S[j * w + i] = s / 16;
  }
  const cellY = step * 111320;
  const az = (315 * Math.PI) / 180, alt = (38 * Math.PI) / 180, flat = Math.sin(alt);
  const buf = Buffer.alloc(w * h * 3);
  const z = (ii, jj) => { const k = Math.max(0, Math.min(h - 1, jj)) * w + Math.max(0, Math.min(w - 1, ii)); return S[k] || E[k]; };
  for (let j = 0; j < h; j++) {
    const lat = lat1 - (j + 0.5) * step, cellX = cellY * Math.cos((lat * Math.PI) / 180);
    for (let i = 0; i < w; i++) {
      const k = j * w + i, e = S[k] || E[k];
      let col;
      if (e <= 0) col = mix(SEA_SHELF, SEA_DEEP, Math.pow(clamp01((-e - 20) / 1900), 0.6));
      else {
        const dzdx = ((z(i + 1, j - 1) + 2 * z(i + 1, j) + z(i + 1, j + 1)) - (z(i - 1, j - 1) + 2 * z(i - 1, j) + z(i - 1, j + 1))) / (8 * cellX);
        const dzdy = ((z(i - 1, j + 1) + 2 * z(i, j + 1) + z(i + 1, j + 1)) - (z(i - 1, j - 1) + 2 * z(i, j - 1) + z(i + 1, j - 1))) / (8 * cellY);
        const sx = dzdx * zEx, sy = dzdy * zEx, slope = Math.atan(Math.hypot(sx, sy)), aspect = Math.atan2(sy, -sx);
        let sh = Math.sin(alt) * Math.cos(slope) + Math.cos(alt) * Math.sin(slope) * Math.cos(az - aspect);
        sh = clamp01(sh) / flat;
        const shade = 0.34 + 0.66 * Math.min(1.12, sh), base = landColor(e);
        col = [base[0] * shade, base[1] * shade, base[2] * shade * 0.985];
      }
      buf[k * 3] = Math.round(col[0]); buf[k * 3 + 1] = Math.round(col[1]); buf[k * 3 + 2] = Math.round(col[2]);
    }
  }
  const file = path.join(ROOT, 'assets', 'relief-main.webp');
  await sharp(buf, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 80, effort: 6 }).toFile(file);
  console.log('relief-main', w + '×' + h, (fs.statSync(file).size / 1024).toFixed(0) + ' KB');
})().catch((e) => { console.error(e); process.exit(1); });
