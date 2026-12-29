// Árboles con follaje de verdad: copas por lóbulos hechas de tarjetas con ramas y hojas dibujadas en un
// atlas (alfa recortado, con la cobertura corregida en cada nivel de mipmap para que no clareen a lo lejos),
// normales de volumen, oclusión interior por color de vértice y luz que atraviesa la hoja a contraluz.
// Tipos: 0 árbol de alineación, 1 palmera, 2 pino carrasco. Dentro de cada tipo la especie la elige el
// sombreador por zonas: ficus / naranjo / morera, y datilera / washingtonia.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, mulberry } from './sky.js';

const AW = 2048, AH = 1024, CUT = 0.45;
// celdas del atlas en píxeles [x, y, ancho, alto]; van alineadas a 256 para que no se mezclen en los mipmaps
const C_FICUS = [0, 0, 512, 512], C_ORANGE = [512, 0, 512, 512], C_MULBERRY = [1024, 0, 512, 512], C_PINE = [1536, 0, 512, 512];
const C_DATE = [0, 512, 1024, 256], C_FAN = [0, 768, 1024, 256];
const C_BARK = [1024, 512, 256, 512], C_PINEBARK = [1280, 512, 256, 512], C_DATEBARK = [1536, 512, 256, 512], C_FANBARK = [1792, 512, 256, 512];
const LEAFY = [C_FICUS, C_ORANGE, C_MULBERRY, C_PINE, C_DATE, C_FAN];
// papel de cada vértice (atributo aFol): madera, hoja que cambia de especie, fronda, faldón, faldón solo de washingtonia, racimo solo de datilera
const WOOD = 0, LEAF = 1, FROND = 2, SKIRT = 3, FANSKIRT = 4, DATES = 5, NEEDLE = 6, STIPE = 7;

const rgb = (c, k = 1, a = 1) => `rgba(${c.map(v => Math.max(0, Math.min(255, v * k)) | 0).join(',')},${a})`;

// ---------------------------------------------------------------- dibujo del atlas
function drawAtlas() {
  const c = document.createElement('canvas'); c.width = AW; c.height = AH;
  const x = c.getContext('2d', { willReadFrequently: true }), rnd = mulberry(91);
  const inCell = ([x0, y0, w, h], f) => { x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip(); x.translate(x0, y0); f(w, h); x.restore(); };
  const vary = (col, dry) => {
    if (rnd() < dry) return [100 + rnd() * 24, 90 + rnd() * 18, 58 + rnd() * 14];
    const k = 0.8 + rnd() * 0.4, y = rnd() * rnd() * 0.35;      // brillo y algo de amarillo
    return [col[0] * k * (1 + y), col[1] * k * (1 + y * 0.35), col[2] * k * (1 - y * 0.4)];
  };
  // hoja con punta, dos mitades con distinta luz, más clara hacia la punta, y nervio; ninguna toca el borde de la celda
  const leaf = (px, py, a, L, W, col, k) => {
    const ca = Math.cos(a), sa = Math.sin(a), inside = (v) => v > 7 && v < 505; if (!inside(px + ca * L) || !inside(py + sa * L) || !inside(px) || !inside(py)) return;
    const P = (u, v) => [px + ca * u - sa * v, py + sa * u + ca * v], tip = P(L, 0);
    const up = Math.sin(a + Math.PI / 2) < 0 ? 1 : -1;
    for (const s of [1, -1]) {
      const g = x.createLinearGradient(px, py, ...tip), q = k * (s === up ? 1.08 : 0.88);
      g.addColorStop(0, rgb(col, q * 0.72)); g.addColorStop(0.55, rgb(col, q)); g.addColorStop(1, rgb(col, q * 1.14)); x.fillStyle = g;
      x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(...P(L * 0.22, W * 0.62 * s), ...P(L * 0.68, W * 0.6 * s), ...tip); x.closePath(); x.fill();
    }
    x.strokeStyle = rgb([col[0] * 1.2 + 12, col[1] * 1.15 + 12, col[2] * 1.2 + 10], k, 0.6); x.lineWidth = Math.max(0.7, W * 0.045);
    x.beginPath(); x.moveTo(px, py); x.lineTo(...P(L * 0.86, 0)); x.stroke();
  };
  // ramillas cortas y desordenadas que tiran hacia fuera; tres capas, las de detrás más oscuras
  const spray = (w, h, layers, twigs, gap, put, twigCol) => {
    const ph = rnd() * 6.28, edge = (a) => w * (0.385 + 0.055 * Math.sin(a * 3 + ph) + 0.035 * Math.sin(a * 7 + ph * 2));
    for (let l = 0; l < layers; l++) {
      if (l) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(12,16,8,0.30)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
      for (let t = 0; t < twigs; t++) {
        const a0 = (t * 2.399963 + rnd()) + l * 0.7, R = edge(a0) * (0.62 + rnd() * 0.42), r0 = R * Math.pow(t / twigs, 0.6) * 0.82;
        const mid = t < twigs * 0.25; let a = a0 + (mid ? 2 + rnd() * 2.3 : (rnd() - 0.5) * 1.7), px = w / 2 + Math.cos(a0) * r0, py = h / 2 + Math.sin(a0) * r0;
        const len = mid ? w * 0.17 : Math.max(w * 0.11, R - r0), n = Math.max(4, Math.round(len / gap)), st = len / n, pts = [];
        for (let i = 0; i <= n; i++) { pts.push([px, py, a]); a += (rnd() - 0.5) * 0.28; px += Math.cos(a) * st; py += Math.sin(a) * st; }
        x.strokeStyle = rgb(twigCol, 0.7 + l * 0.15); x.lineWidth = 2.2; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
        put(pts, 0.62 + 0.19 * l + (rnd() - 0.5) * 0.12, l);
      }
    }
  };
  const broad = (cell, col, L, W, dry, layers, twigs, gap, extra) => inCell(cell, (w, h) => {
    spray(w, h, layers, twigs, gap, (pts, k) => {
      pts.forEach((p, i) => {
        for (const s of [1, -1]) if (rnd() < 0.86) leaf(p[0] + (rnd() - 0.5) * 6, p[1] + (rnd() - 0.5) * 6, p[2] + s * (0.4 + rnd() * 1.1), L * (0.75 + rnd() * 0.45), W * (0.8 + rnd() * 0.4), vary(col, dry), k);
        if (i === pts.length - 1) leaf(p[0], p[1], p[2], L, W, vary(col, 0), k * 1.1);
      });
    }, [92, 78, 58]);
    extra?.(w, h);
  });
  broad(C_FICUS, [80, 96, 54], 23, 13, 0.008, 3, 40, 12);
  broad(C_ORANGE, [66, 88, 38], 28, 14, 0.006, 3, 32, 14, (w, h) => {
    for (let i = 0; i < 9; i++) {
      const a = rnd() * 6.28, r = (0.12 + rnd() * 0.25) * w, px = w / 2 + Math.cos(a) * r, py = h / 2 + Math.sin(a) * r, R = 9 + rnd() * 3;
      const g = x.createRadialGradient(px - R * 0.3, py - R * 0.4, R * 0.1, px, py, R);
      g.addColorStop(0, '#d98a35'); g.addColorStop(0.6, '#c26a1c'); g.addColorStop(1, '#7d430f');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, R, 0, 6.3); x.fill();
      for (let k = 0; k < 3; k++) leaf(px + (rnd() - 0.5) * R, py - R * 0.9, 1.57 + (rnd() - 0.5) * 2.6, 24, 15, vary([66, 88, 38], 0), 0.95);
    }
  });
  broad(C_MULBERRY, [84, 99, 55], 30, 22, 0.01, 3, 30, 14);
  // pino carrasco: ramillas claras con acículas cortas y finas en pincel
  inCell(C_PINE, (w, h) => {
    spray(w, h, 3, 60, 13, (pts, k) => {
      pts.forEach((p, i) => {
        const end = i / (pts.length - 1), n = end < 0.15 ? 3 : 5 + end * 9;
        for (let j = 0; j < n; j++) {
          if (Math.hypot(p[0] - w / 2, p[1] - h / 2) > w * 0.42) break;
          const col = vary([90, 103, 62], 0.015), b = p[2] + (rnd() - 0.5) * 2.3, L = 20 + rnd() * 18;
          x.strokeStyle = rgb(col, k * (0.72 + rnd() * 0.6)); x.lineWidth = 1.1 + rnd() * 0.6;
          x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[0] + Math.cos(b) * L * 0.5, p[1] + Math.sin(b) * L * 0.5, p[0] + Math.cos(b + 0.15) * L, p[1] + Math.sin(b + 0.15) * L); x.stroke();
        }
      });
    }, [120, 104, 82]);
  });
  // fronda de datilera (a lo largo de u): raquis y foliolos rígidos hacia delante, cada uno con su luz
  inCell(C_DATE, (w, h) => {
    const cy = h / 2;
    for (let l = 0; l < 2; l++) for (let i = 0; i < 62; i++) {
      const t = (i + rnd() * 0.8) / 62, px = 60 + t * (w - 100), len = h * 0.47 * Math.min(1, 0.35 + t * 3.2) * Math.pow(1 - t * t * 0.86, 0.6);
      for (const s of [-1, 1]) {
        if (rnd() < 0.05) continue;
        const fwd = 0.5 + t * 0.9 + (rnd() - 0.5) * 0.7, ex = px + len * fwd, ey = cy + s * len * (0.8 + rnd() * 0.2), wd = 2.9 + rnd() * 1.5, col = vary([92, 106, 72], 0.01), k = (l ? 0.98 : 0.66) + (s > 0 ? 0 : 0.1);
        x.fillStyle = rgb(col, k);
        x.beginPath(); x.moveTo(px - wd, cy); x.quadraticCurveTo(px + len * fwd * 0.42 - wd, cy + s * len * 0.52, ex, ey); x.quadraticCurveTo(px + len * fwd * 0.5 + wd, cy + s * len * 0.44, px + wd, cy); x.fill();
      }
    }
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#8f7f50'); g.addColorStop(0.4, '#8c8c58'); g.addColorStop(1, '#6d7a48');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, cy - 9); x.lineTo(w - 30, cy - 1.5); x.lineTo(w - 30, cy + 1.5); x.lineTo(0, cy + 9); x.fill();
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { x.strokeStyle = '#7f7a4c'; x.lineWidth = 2; x.beginPath(); x.moveTo(12 + i * 6, cy); x.lineTo(30 + i * 7, cy + s * (14 + i * 4)); x.stroke(); }
  });
  // hoja de washingtonia: pecíolo largo y abanico plegado con los segmentos abiertos en la punta
  inCell(C_FAN, (w, h) => {
    const cy = h / 2, hx = w * 0.63, N = 40;
    const g = x.createLinearGradient(0, 0, hx, 0); g.addColorStop(0, '#7a5a38'); g.addColorStop(0.35, '#7f8450'); g.addColorStop(1, '#7c8a4c');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, cy - 15); x.lineTo(hx + 10, cy - 9); x.lineTo(hx + 10, cy + 9); x.lineTo(0, cy + 15); x.fill();
    for (let l = 0; l < 2; l++) for (let i = 0; i < N; i++) {
      const f = (i + 0.5) / N * 2 - 1, a = f * 2.15 + (rnd() - 0.5) * 0.05, R = w * 0.35 * (1 - 0.22 * Math.abs(f)) * (l ? 0.84 + rnd() * 0.18 : 0.78);
      const ex = Math.cos(a) * R, ey = Math.sin(a) * Math.min(R, h * 0.5) * (Math.abs(f) > 0.35 ? 0.97 : 1), col = vary([90, 106, 64], 0.03), k = (l ? 1 : 0.68) * (i % 2 ? 1.1 : 0.84);
      const nx = -ey / Math.hypot(ex, ey), ny = ex / Math.hypot(ex, ey), wd = 7;
      x.fillStyle = rgb(col, k); x.beginPath(); x.moveTo(hx, cy); x.lineTo(hx + ex * 0.48 + nx * wd, cy + ey * 0.48 + ny * wd); x.lineTo(hx + ex, cy + ey); x.lineTo(hx + ex * 0.48 - nx * wd, cy + ey * 0.48 - ny * wd); x.fill();
    }
  });
  // cortezas píxel a píxel con ruido que cierra a lo ancho; en el sombreador la luminosidad hace también de relieve
  const T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = rnd();
  const sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  const noise = (u, v, nx, ny, s) => {          // u, v en 0…1; nx, ny celdas por lado
    const a = u * nx, b = v * ny, i = Math.floor(a), j = Math.floor(b); let f = a - i, g = b - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    const h = (p, q) => T[((((p % nx) + nx) % nx) * 73 + q * 179 + s * 911) & 4095], l = h(i, j), m = h(i, j + 1);
    return (l + (h(i + 1, j) - l) * f) * (1 - g) + (m + (h(i + 1, j + 1) - m) * f) * g;
  };
  const bark = ([x0, y0, w, h], f) => {
    const im = x.createImageData(w, h), D = im.data;
    for (let y = 0, o = 0; y < h; y++) for (let i = 0; i < w; i++, o += 4) { const [r, g, b] = f(i / w, y / h); D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255; }
    x.putImageData(im, x0, y0);
  };
  const tone = (a, b, t, k) => [0, 1, 2].map(i => (a[i] + (b[i] - a[i]) * t) * k);
  // ficus: gris liso con manchas, estrías finas y lenticelas
  bark(C_BARK, (u, v) => {
    const wv = u + (noise(u, v, 4, 6, 1) - 0.5) * 0.10, st = 1 - Math.abs(noise(wv + 1, v, 15, 5, 2) * 2 - 1), fi = noise(wv + 1, v, 60, 34, 3), gr = noise(u, v, 128, 256, 4);
    const spot = noise(u, v, 5, 8, 5) * 0.6 + noise(u, v, 13, 24, 6) * 0.4, len = sm(0.72, 0.9, noise(u, v, 12, 95, 7));
    return tone([112, 104, 92], [150, 144, 130], sm(0.3, 0.7, spot), 0.80 + fi * 0.16 + gr * 0.14 - sm(0.8, 1, st) * 0.13 * fi - len * 0.14);
  });
  // pino: placas alargadas (celdas) grises con el surco rojizo y oscuro
  const NX = 10, NY = 11;
  bark(C_PINEBARK, (u, v) => {
    const a = (u + (noise(u, v, 9, 16, 8) - 0.5) * 0.05 + (noise(u, v, 34, 70, 18) - 0.5) * 0.035) * NX, b = (v + (noise(u, v, 9, 16, 9) - 0.5) * 0.06 + (noise(u, v, 34, 70, 19) - 0.5) * 0.03) * NY, i = Math.floor(a), j = Math.floor(b); let d1 = 9, d2 = 9, id = 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const k = ((((i + p) % NX) + NX) % NX) * 31 + (j + q + 2) * 57, dx = i + p + T[k & 4095] - a, dy = j + q + T[(k + 1777) & 4095] - b, d = Math.hypot(dx, dy * 0.8);
      if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
    }
    const cr = sm(0.0, 0.34, d2 - d1), fl = noise(u, v, 26, 60, 10), gr = noise(u, v, 128, 256, 11), n = T[(id + 333) & 4095];
    return tone([84, 68, 57], tone([116, 105, 95], [130, 112, 97], n, 1), cr, 0.70 + 0.16 * cr * n + fl * 0.34 + gr * 0.18);
  });
  inCell(C_DATEBARK, (w, h) => {
    x.fillStyle = '#4c4034'; x.fillRect(0, 0, w, h);
    // tabalas: bases de hoja cortadas, en espiral, cada una con su corte claro y su sombra debajo
    const nx = 6, ny = 13, cw = w / nx, ch = h / ny;
    for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) {
      const px = (i + (j & 1) * 0.5) * cw + cw / 2 + (rnd() - 0.5) * 7, py = j * ch + ch / 2 + (rnd() - 0.5) * 9, k = 0.72 + rnd() * 0.4;
      x.fillStyle = 'rgba(28,22,17,0.85)'; x.beginPath(); x.ellipse(px, py + 6, cw * 0.56, ch * 0.62, 0, 0, 6.3); x.fill();
      x.fillStyle = rgb([128, 112, 90], k); x.beginPath(); x.moveTo(px - cw * 0.52, py + ch * 0.3); x.quadraticCurveTo(px, py + ch * 0.62, px + cw * 0.52, py + ch * 0.3); x.lineTo(px + cw * 0.26, py - ch * 0.5); x.lineTo(px - cw * 0.26, py - ch * 0.5); x.fill();
      x.fillStyle = rgb([148, 131, 107], k); x.beginPath(); x.ellipse(px, py + ch * 0.24, cw * 0.38, ch * 0.12, (rnd() - 0.5) * 0.3, 0, 6.3); x.fill();
      for (let f = 0; f < 9; f++) { x.strokeStyle = `rgba(60,48,36,${0.2 + rnd() * 0.35})`; x.lineWidth = 1; const fx = px + (rnd() - 0.5) * cw * 0.8; x.beginPath(); x.moveTo(fx, py - ch * 0.4); x.lineTo(fx + (rnd() - 0.5) * 5, py + ch * 0.4); x.stroke(); }
    }
    for (let i = 0; i < 2600; i++) { const v = rnd() < 0.65 ? 20 + rnd() * 30 : 150 + rnd() * 70; x.fillStyle = `rgba(${v | 0},${v * 0.94 | 0},${v * 0.86 | 0},${0.25 * rnd()})`; x.fillRect(rnd() * w - 3, rnd() * h - 7, 1 + rnd() * 3, 1 + rnd() * 7); }
  });
  // washingtonia: gris con cicatrices anulares muy juntas y grietas verticales
  bark(C_FANBARK, (u, v) => {
    const r = v * 46 + (noise(u, v, 5, 12, 12) - 0.5) * 0.8 + (noise(u, v, 24, 60, 20) - 0.5) * 0.7, t = r - Math.floor(r), fi = noise(u, v, 70, 60, 13), gr = noise(u, v, 128, 256, 14);
    const cr = sm(0.88, 1, 1 - Math.abs(noise(u + (noise(u, v, 6, 20, 15) - 0.5) * 0.05 + 1, v, 17, 9, 16) * 2 - 1));
    return tone([106, 95, 82], [144, 134, 118], noise(u, v, 4, 9, 17), 0.72 + sm(0, 0.35, t) * 0.24 + fi * 0.16 + gr * 0.14 - cr * 0.12);
  });
  return atlasTexture(x.getImageData(0, 0, AW, AH).data);
}

// Mipmaps propios: promedio ponderado por alfa (sin halos), color extendido bajo los huecos y alfa reescalado por
// celda para que en todos los niveles sobreviva al recorte la misma superficie de hoja.
function atlasTexture(base) {
  const raw = [{ data: new Uint8ClampedArray(base.buffer), width: AW, height: AH }];
  for (let w = AW / 2, h = AH / 2; h >= 2; w /= 2, h /= 2) {
    const S = raw[raw.length - 1].data, W = w * 2, D = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y * 2 * W + x * 2) * 4; let r = 0, g = 0, b = 0, a = 0;
      for (const q of [p, p + 4, p + W * 4, p + W * 4 + 4]) { const k = S[q + 3]; if (k) { a += k; r += S[q] * S[q] * k; g += S[q + 1] * S[q + 1] * k; b += S[q + 2] * S[q + 2] * k; } }
      const o = (y * w + x) * 4; if (a) { D[o] = Math.sqrt(r / a); D[o + 1] = Math.sqrt(g / a); D[o + 2] = Math.sqrt(b / a); D[o + 3] = a / 4; }
    }
    raw.push({ data: D, width: w, height: h });
  }
  for (let l = raw.length - 2; l >= 0; l--) {
    const { data: D, width: w, height: h } = raw[l], up = raw[l + 1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (D[o + 3] < 8) { const q = ((y >> 1) * up.width + (x >> 1)) * 4; D[o] = up.data[q]; D[o + 1] = up.data[q + 1]; D[o + 2] = up.data[q + 2]; } }
  }
  const thr = CUT * 255;
  for (const c of LEAFY) {
    let cover = 0;
    raw.forEach(({ data: D, width: w }, l) => {
      const k = w / AW, x0 = c[0] * k, y0 = c[1] * k, cw = c[2] * k, ch = c[3] * k, hist = new Uint32Array(256);
      for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) hist[D[(y * w + x) * 4 + 3]]++;
      if (!l) { for (let i = Math.ceil(thr); i < 256; i++) cover += hist[i]; cover /= cw * ch; return; }
      let n = 0, t = 255; const goal = Math.min(0.95, cover * 1.04) * cw * ch; while (t > 8 && (n += hist[t]) < goal) t--;
      const s = thr / t;
      for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) D[(y * w + x) * 4 + 3] *= s;
    });
  }
  const mips = raw.map(m => ({ data: new Uint8Array(m.data.buffer), width: m.width, height: m.height }));
  const t = new THREE.DataTexture(mips[0].data, AW, AH, THREE.RGBAFormat);
  t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- geometría
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UV = ([x, y, w, h], u, v, pad = 3) => [(x + pad + u * (w - pad * 2)) / AW, (y + pad + v * (h - pad * 2)) / AH];
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.f = []; }
  // vértice: posición, normal, uv, brillo o color y papel
  vert(p, n, uv, k, fol) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.t.push(uv[0], uv[1]); if (Array.isArray(k)) this.c.push(...k); else this.c.push(k, k, k); this.f.push(fol); }
  quad(a, b, c, d) { for (const v of [a, b, c, a, c, d]) this.vert(...v); }
  geo() {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('uv', this.t, 2); A('aFol', this.f, 1);
    return mergeGeometries([g]);
  }
  // tubo por una lista de centros y radios; la corteza va y vuelve cada `per` tramos para no cortar la textura
  tube(pts, rad, sides, cell, per, fol, shade = () => 1, bump = 0) {
    const rings = pts.map((c, i) => {
      const d = (pts[i + 1] || c).clone().sub(pts[i - 1] || c).normalize(), e = Math.abs(d.y) > 0.6 ? V(1, 0, 0) : V(0, 1, 0);
      const s = e.clone().cross(d).normalize(), q = d.clone().cross(s), out = [];
      const m = i % (per * 2), v = (m > per ? per * 2 - m : m) / per;
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(q, Math.sin(a));
        out.push([c.clone().addScaledVector(n, rad[i] * (1 + bump * Math.sin(a * 3 + i * 1.3))), n, UV(cell, j / sides, v), shade(c.y), fol]);
      }
      return out;
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]);
  }
  // copa por lóbulos: tarjetas repartidas por la piel de cada lóbulo; las normales mezclan lóbulo y copa,
  // y el color de vértice se oscurece hacia dentro y hacia abajo
  crown(center, R, lobes, size, cell, fol, rnd, out = 0.55) {
    const q = new THREE.Quaternion(), z = V(0, 0, 1);
    for (const { c, r, n } of lobes) for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.3 + rnd() * 0.4) / n * 1.75, a = i * 2.399963 + rnd() * 0.7, s = Math.sqrt(Math.max(0, 1 - y * y)), k = 0.55 + 0.45 * Math.sqrt(rnd());
      const dir = V(s * Math.cos(a), y, s * Math.sin(a)), pos = V(c.x + dir.x * r.x * k, c.y + dir.y * r.y * k, c.z + dir.z * r.z * k);
      const far = Math.hypot((pos.x - center.x) / R.x, (pos.y - center.y) / R.y, (pos.z - center.z) / R.z);
      if (far > 0.72) pos.sub(center).multiplyScalar(0.72 / far).add(center);      // ninguna rama se queda suelta fuera de la copa
      const face = dir.clone().multiplyScalar(out).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)).normalize();
      q.setFromUnitVectors(z, face); const roll = rnd() * 6.283, S = size * (0.78 + rnd() * 0.44) / 2, tone = 0.84 + rnd() * 0.3, flip = rnd() < 0.5;
      const vs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => {
        const p = V(u * S * Math.cos(roll) - w * S * Math.sin(roll), u * S * Math.sin(roll) + w * S * Math.cos(roll), 0).applyQuaternion(q).add(pos);
        const g = V((p.x - center.x) / R.x, (p.y - center.y) / R.y, (p.z - center.z) / R.z), d = Math.min(1.15, g.length());
        const nl = V((p.x - c.x) / r.x, (p.y - c.y) / r.y, (p.z - c.z) / r.z).normalize();
        const nn = nl.multiplyScalar(0.75).add(g.clone().normalize().multiplyScalar(0.6)).add(V(0, 0.22, 0)).normalize();
        const ao = (0.58 + 0.42 * THREE.MathUtils.smoothstep(d, 0.25, 1.05)) * (0.74 + 0.26 * THREE.MathUtils.smoothstep(g.y, -0.9, 0.5));
        return [p, nn, UV(cell, (flip ? -u : u) / 2 + 0.5, w / 2 + 0.5), ao * tone, fol];
      });
      this.quad(...vs);
    }
  }
  // fronda: nervio que arranca con un ángulo y va cayendo; dos bandas plegadas en V por el nervio
  frond(o, az, el, droop, L, W, fold, roll, segs, cell, fol, col, base = 0.12) {
    const h = V(Math.cos(az), 0, Math.sin(az)), side = V(-Math.sin(az), 0, Math.cos(az)), rows = [];
    let p = o.clone().addScaledVector(h, base);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, th = el - droop * Math.pow(t, 1.25), d = h.clone().multiplyScalar(Math.cos(th)).setY(Math.sin(th)), up = side.clone().cross(d).negate();
      if (up.y < 0 && Math.abs(th) < 1.5) up.negate();
      const w = side.clone().multiplyScalar(Math.cos(roll * t)).addScaledVector(up, Math.sin(roll * t)), k = 0.55 + 0.45 * Math.min(1, t * 2.4);
      const nn = up.clone().multiplyScalar(0.8).add(V(h.x * 0.45, 0.45, h.z * 0.45)).normalize(), c = col.map(v => v * k);
      rows.push([-1, 0, 1].map(s => [p.clone().addScaledVector(w, s * W / 2).addScaledVector(up, s ? fold * W : 0), nn.clone().addScaledVector(w, -s * Math.sign(fold) * 0.35).normalize(), UV(cell, t, (s + 1) / 2, 1), c, fol]));
      p = p.clone().addScaledVector(d, L / segs);
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < 2; j++) this.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
  }
}

const TOP = [0.9, 9, 0];     // centro del penacho de la palmera
export function makeTreeGeos() {
  const rnd = mulberry(5), lobe = (x, y, z, rx, ry, n) => ({ c: V(x, y, z), r: V(rx, ry, rx), n });
  // 0) árbol de alineación: tronco con cuello, cruz de cuatro ramas y copa de siete lóbulos
  const b0 = new Build();
  const dim = (y) => 1 - 0.45 * THREE.MathUtils.smoothstep(y, 2.6, 4.2);
  b0.tube([V(0, 0, 0), V(0.02, 0.35, 0), V(0.05, 1.7, 0.03), V(0, 3.3, 0)], [0.27, 0.19, 0.16, 0.19], 8, C_BARK, 2, WOOD, dim, 0.06);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * 6.283 + 0.5 + rnd() * 0.5, r = 0.85 + rnd() * 0.4, ca = Math.cos(a), sa = Math.sin(a);
    b0.tube([V(ca * 0.05, 3.05, sa * 0.05), V(ca * r * 0.55, 3.9, sa * r * 0.55), V(ca * r * 1.25, 5.1 + rnd() * 0.4, sa * r * 1.25)], [0.12, 0.08, 0.035], 4, C_BARK, 1, WOOD, dim);
  }
  b0.crown(V(0, 5.0, 0), V(3.05, 2.3, 3.05), [lobe(0.15, 5.95, -0.1, 1.4, 1.0, 12), lobe(1.45, 4.95, 0.5, 1.3, 1.1, 10), lobe(-0.25, 4.75, 1.6, 1.25, 1.05, 10),
    lobe(-1.6, 5.05, 0.25, 1.2, 1.1, 10), lobe(-0.5, 4.7, -1.55, 1.25, 1.1, 10), lobe(1.15, 4.8, -1.25, 1.2, 1.0, 9), lobe(0, 4.5, 0, 1.3, 0.9, 11)], 1.9, C_FICUS, LEAF, rnd);

  // 1) palmera: estípite curvado con ensanche bajo el penacho, frondas en espiral, faldón seco y racimos
  const b1 = new Build(), pts = [], rad = [];
  for (let i = 0; i <= 12; i++) { const y = 9.05 * i / 12; pts.push(V((y / 9) ** 2 * 0.9, y, 0)); rad.push(i === 0 ? 0.30 : 0.225 - y * 0.007 + 0.12 * THREE.MathUtils.smoothstep(y, 7.4, 8.7)); }
  b1.tube(pts, rad, 9, C_DATEBARK, 2, STIPE, (y) => 1 - 0.35 * THREE.MathUtils.smoothstep(y, 7.6, 9), 0.03);
  const top = V(...TOP), N = 28;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), el = THREE.MathUtils.lerp(1.38, -0.42, Math.pow(f, 0.85)) + (rnd() - 0.5) * 0.16, k = (1.08 - f * 0.26) * (0.9 + rnd() * 0.2);
    b1.frond(top.clone().add(V(0, 0.12 - f * 0.45, 0)), i * 2.399963 + rnd() * 0.3, el, 0.75 + rnd() * 0.45 + f * 0.1, 2.9 + 1.2 * Math.sin(Math.min(1, f * 1.6 + 0.12) * 1.57) + rnd() * 0.4, 1.12, 0.2 - f * 0.28, (rnd() - 0.5) * 0.9, 5, C_DATE, FROND,
      f > 0.86 ? [k * 1.25, k * 1.02, k * 0.8] : [k, k, k]);
  }
  for (let i = 0; i < 22; i++) {
    const always = i % 5 === 0, lay = (i % 3) / 2;
    b1.frond(top.clone().add(V(0, -0.05 - lay * 0.8, 0)), i * 2.399963 + rnd() * 0.4, -1.0 - rnd() * 0.25, 0.42, 2.1 + rnd() * 0.5, 0.95, -0.1, (rnd() - 0.5) * 0.7, 2, C_DATE, always ? SKIRT : FANSKIRT, Array(3).fill(1.1 + rnd() * 0.5), 0.14);
  }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.283 + rnd() * 0.5, c = V(top.x + Math.cos(a) * 0.62, top.y - 0.72 - rnd() * 0.2, Math.sin(a) * 0.62), s = V(-Math.sin(a), 0, Math.cos(a)), n = V(Math.cos(a), 0.4, Math.sin(a)).normalize();
    const at = (u, v) => [c.clone().addScaledVector(s, u * 0.34).add(V(Math.cos(a) * -v * 0.18, v * 0.62, Math.sin(a) * -v * 0.18)), n, UV(C_PINE, 0.18 + (u + 1) * 0.32, 0.18 + (v + 1) * 0.32), [1.85, 1.15, 0.65], DATES];
    b1.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
  }

  // 2) pino carrasco: tronco torcido, ramas a la vista y copa abierta por pisos
  const b2 = new Build(), stem = (y) => V(Math.sin(y * 0.5) * 0.4, y, y * 0.08), dimP = (y) => 1 - 0.4 * THREE.MathUtils.smoothstep(y, 5.4, 7);
  b2.tube([0, 0.5, 2.3, 4.2, 5.9, 7.1].map(stem), [0.36, 0.27, 0.24, 0.2, 0.16, 0.09], 7, C_PINEBARK, 1, WOOD, dimP, 0.05);
  for (const [y0, a, r, y1] of [[4.6, 0.6, 2.0, 6.2], [5.0, 2.7, 1.9, 6.6], [5.4, 4.5, 2.1, 6.7]]) {
    const o = stem(y0); b2.tube([o, V(o.x + Math.cos(a) * r * 0.5, y0 + (y1 - y0) * 0.35, o.z + Math.sin(a) * r * 0.5), V(o.x + Math.cos(a) * r, y1, o.z + Math.sin(a) * r)], [0.1, 0.075, 0.03], 4, C_PINEBARK, 1, WOOD, dimP);
  }
  b2.crown(V(0.2, 7.0, 0.55), V(3.4, 1.7, 3.4), [lobe(0.1, 8.0, 0.5, 1.5, 0.75, 13), lobe(1.9, 6.75, 1.4, 1.25, 0.65, 10), lobe(-1.6, 7.05, 1.4, 1.35, 0.7, 11), lobe(-0.4, 7.15, -1.35, 1.4, 0.7, 11),
    lobe(1.8, 7.35, -0.5, 1.2, 0.65, 9), lobe(0.3, 7.2, 0.7, 1.5, 0.6, 9)], 1.75, C_PINE, NEEDLE, rnd, 0.5);
  return [b0.geo(), b1.geo(), b2.geo()];
}

export function treeMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: drawAtlas(), vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, alphaTest: CUT, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform float uTime; attribute float aFol; varying float vFol;
        float th(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFol = aFol;
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
          // la especie se elige por manzanas (con alguna suelta) y el tono, árbol a árbol
          float r1 = th(floor(ip*2.0)*0.013), zone = r1 < 0.12 ? th(ip*0.017 + 3.1) : th(floor(ip/85.0) + 0.5);
          if (aFol == ${LEAF}.0) vMapUv.x += zone < 0.5 ? 0.0 : (zone < 0.72 ? 0.25 : 0.5);
          bool fan = zone > 0.55;
          if (fan && aFol >= ${FROND}.0 && aFol <= ${FANSKIRT}.0) vMapUv.y += 0.25;
          if (fan && aFol == ${STIPE}.0) vMapUv.x += 0.125;
          if ((!fan && aFol == ${FANSKIRT}.0) || (fan && aFol == ${DATES}.0)) transformed = vec3(${TOP.map(v => v.toFixed(1)).join(',')});
          if (aFol != ${WOOD}.0) { float r2 = th(ip*0.021 + 7.7); vColor.rgb *= (0.86 + 0.26*r1)*mix(vec3(0.94, 1.0, 1.04), vec3(1.06, 1.0, 0.88), r2); }
          float ph = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.11;
          float sw = max(0., position.y-2.5)*0.014;
          float gust = 0.7 + 0.3*sin(uTime*0.37 + ph*0.2);
          transformed.x += sin(uTime*1.3+ph)*sw*gust*(1.0+0.35*sin(uTime*3.1+position.y*1.7+position.x));
          transformed.z += cos(uTime*1.1+ph)*sw*0.6*gust;
          transformed.y += sin(uTime*2.7+position.x*2.0+position.z*1.3)*sw*0.25;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFol;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        bool wood = vFol < 0.5 || vFol > 6.5;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
        if (wood) diffuseColor.a = 1.0;
        // las tarjetas de copa vistas de canto se deshacen: no asoman como láminas
        else if (vFol < 1.5 || vFol > 5.5) diffuseColor.a *= smoothstep(0.16, 0.55, abs(dot(normalize(cross(sx, sy)), normalize(vViewPosition))));
        else if (vFol > 2.5 && vFol < 4.5) diffuseColor.rgb = mix(vec3(diffuseColor.g), diffuseColor.rgb, 0.35)*vec3(1.12, 0.82, 0.52);`)
      // las tarjetas de hojas usan normales de volumen: no se invierten en la cara trasera
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      // relieve de la corteza a partir de su luminosidad
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv);
        if (wood) {
          float h0 = sampledDiffuseColor.g;
          vec2 dh = vec2(textureGrad(map, vMapUv + ux, ux, uy).g - h0, textureGrad(map, vMapUv + uy, ux, uy).g - h0)*0.07;
          vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1)*faceDirection;
          normal = normalize(abs(dt)*normal - sign(dt)*(dh.x*R1 + dh.y*R2));
        }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if (!wood) { material.specularColor *= 0.5; material.specularF90 = 0.06; }`)
      // luz envolvente y luz que atraviesa la hoja a contraluz, con parte de la sombra propia
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        if (!wood) {
          vec3 sl = directionalLights[0].color, sd = directionalLights[0].direction;
          float lit = clamp(directLight.color.g/max(sl.g, 1e-4), 0.0, 1.0), nl = dot(normal, sd);
          float wrap = clamp((nl + 0.5)/1.5, 0.0, 1.0) - clamp(nl, 0.0, 1.0), thru = pow(clamp(dot(-geometryViewDir, sd), 0.0, 1.0), 3.0);
          reflectedLight.directDiffuse += sl*material.diffuseColor*vec3(1.25, 1.3, 0.6)*RECIPROCAL_PI*(wrap*0.8*lit + thru*0.9*(0.2 + 0.8*lit));
        }
        #endif`);
  };
  m.customProgramCacheKey = () => 'tree3';
  return m;
}
