// Carrocería procedural, versión 3. La malla da la silueta (planta con esquinas redondeadas, caída del techo,
// morro y zaga con relieve, pasos de rueda abiertos) y todo lo demás está dibujado a escala, en metros, en una
// lámina por modelo: alzado lateral, planta, frontal, trasera, rueda, matrículas y muestras de color.
// Acompaña a la lámina otra de materiales: R = faros, G = pilotos, B = lisura (1 = cristal), A = suciedad.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { modelTexture } from './models.js';
import { G } from './sky.js';

// top: perfil superior [t, altura]; belt: línea de cintura. t = 0 en la zaga, 1 en el morro.
// scr: luna delantera [t arriba, t abajo]; bw: luna trasera [t abajo, t arriba]; cp: corte trasero de las lunas laterales
const STYLE = {
  hatch: { L: 4.05, W: 1.78, wb: 2.55, R: 0.32, roof: 1.5, tumble: 0.19, rc: [0.2, 0.26], scr: [0.55, 0.735], bw: [0.012, 0.075], bwRear: 1, cp: [0.1, 0.2], tB: 0.475, door: 0.712,
    top: [[0, 0.98], [0.01, 1.04], [0.055, 1.32], [0.08, 1.405], [0.2, 1.462], [0.38, 1.48], [0.5, 1.458], [0.55, 1.425], [0.735, 1.0], [0.76, 0.972], [0.87, 0.91], [0.95, 0.845], [0.985, 0.795], [1, 0.755]],
    belt: [[0, 0.95], [0.2, 0.965], [0.55, 0.93], [0.74, 0.9], [1, 0.715]],
    lampF: [0.46, 0.6, 0.725, 0.34], lampR: [0.5, 0.78, 0.96, 0.24], grille: [0.36, 0.605, 0.665], intake: [0.52, 0.27, 0.43], plate: [0.52, 0.7], rim: 'cinco' },
  sedan: { L: 4.7, W: 1.84, wb: 2.8, R: 0.32, roof: 1.47, tumble: 0.2, rc: [0.22, 0.28], scr: [0.61, 0.752], bw: [0.165, 0.315], cp: [0.225, 0.33], tB: 0.5, door: 0.722, chrome: 1,
    top: [[0, 1.0], [0.008, 1.045], [0.05, 1.075], [0.15, 1.1], [0.17, 1.11], [0.315, 1.4], [0.4, 1.44], [0.5, 1.45], [0.575, 1.42], [0.61, 1.39], [0.752, 1.015], [0.775, 0.985], [0.88, 0.915], [0.95, 0.845], [0.985, 0.79], [1, 0.75]],
    belt: [[0, 0.965], [0.2, 0.985], [0.5, 0.95], [0.76, 0.91], [1, 0.71]],
    lampF: [0.5, 0.605, 0.715, 0.38], lampR: [0.42, 0.79, 0.925, 0.3], grille: [0.42, 0.54, 0.69], intake: [0.56, 0.26, 0.4], plate: [0.47, 0.62], rim: 'diez' },
  coupe: { L: 4.45, W: 1.9, wb: 2.6, R: 0.32, roof: 1.29, tumble: 0.22, rc: [0.26, 0.32], scr: [0.565, 0.7], bw: [0.13, 0.32], cp: [0.27, 0.33], tB: 0.4, door: 0.715, two: 1,
    top: [[0, 0.88], [0.008, 0.925], [0.05, 0.95], [0.12, 0.975], [0.14, 0.99], [0.32, 1.21], [0.42, 1.262], [0.5, 1.27], [0.565, 1.235], [0.7, 0.93], [0.72, 0.905], [0.85, 0.835], [0.95, 0.745], [0.985, 0.69], [1, 0.65]],
    belt: [[0, 0.85], [0.2, 0.89], [0.5, 0.855], [0.72, 0.83], [1, 0.61]],
    lampF: [0.52, 0.53, 0.625, 0.42], lampR: [0.4, 0.72, 0.815, 0.26], grille: [0.3, 0.5, 0.545], intake: [0.66, 0.22, 0.4], plate: [0.45, 0.56], rim: 'cinco', dark: 1 },
  suv: { L: 4.55, W: 1.9, wb: 2.7, R: 0.36, roof: 1.74, tumble: 0.17, rc: [0.18, 0.24], scr: [0.56, 0.732], bw: [0.012, 0.07], bwRear: 1, cp: [0.075, 0.15], tB: 0.47, door: 0.715, clad: 1,
    top: [[0, 1.12], [0.01, 1.2], [0.05, 1.53], [0.072, 1.625], [0.2, 1.7], [0.4, 1.72], [0.51, 1.695], [0.56, 1.655], [0.732, 1.2], [0.755, 1.165], [0.87, 1.105], [0.95, 1.035], [0.985, 0.98], [1, 0.935]],
    belt: [[0, 1.1], [0.2, 1.1], [0.55, 1.07], [0.74, 1.05], [1, 0.89]],
    lampF: [0.5, 0.77, 0.885, 0.3], lampR: [0.5, 0.9, 1.07, 0.24], grille: [0.46, 0.68, 0.84], intake: [0.52, 0.34, 0.5], plate: [0.58, 0.79], rim: 'diez' },
  van: { L: 4.9, W: 1.95, wb: 3.0, R: 0.36, roof: 2.0, tumble: 0.1, rc: [0.1, 0.24], scr: [0.715, 0.862], bw: [0, 0], bwRear: 1, cp: [0.68, 0.68], tB: 0.655, door: 0.842, clad: 1, van: 1,
    top: [[0, 1.88], [0.01, 1.93], [0.05, 1.96], [0.3, 1.98], [0.6, 1.97], [0.69, 1.935], [0.715, 1.9], [0.862, 1.285], [0.88, 1.24], [0.95, 1.11], [0.985, 1.01], [1, 0.95]],
    belt: [[0, 1.12], [0.65, 1.1], [0.86, 1.06], [1, 0.89]],
    lampF: [0.54, 0.72, 0.9, 0.3], lampR: [0.78, 0.72, 1.12, 0.09], grille: [0.46, 0.66, 0.76], intake: [0.56, 0.32, 0.5], plate: [0.56, 0.72], rim: 'tapa' },
  cabrio: { L: 4.2, W: 1.8, wb: 2.5, R: 0.32, roof: 1.27, tumble: 0.2, rc: [0.26, 0.32], scr: [0.56, 0.685], bw: [0, 0], cp: [0.3, 0.3], tB: 0.4, door: 0.712, two: 1, open: [0.27, 0.665],
    top: [[0, 0.86], [0.008, 0.9], [0.08, 0.925], [0.3, 0.935], [0.66, 0.935], [0.72, 0.915], [0.86, 0.845], [0.95, 0.755], [0.985, 0.7], [1, 0.66]],
    belt: [[0, 0.83], [0.3, 0.88], [0.7, 0.87], [1, 0.62]],
    lampF: [0.52, 0.53, 0.635, 0.36], lampR: [0.44, 0.7, 0.8, 0.24], grille: [0.3, 0.5, 0.55], intake: [0.6, 0.23, 0.4], plate: [0.45, 0.55], rim: 'cinco' },
};

// interpolación cúbica monótona (sin rebotes) sobre una lista [t, y]
function curve(pts) {
  const n = pts.length, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1e-6));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const mix = (a, b, k) => a + (b - a) * k;

// medidas derivadas que comparten la malla y la lámina
const SHAPES = {};
function shape(style) {
  if (SHAPES[style]) return SHAPES[style];
  const st = STYLE[style] || STYLE.hatch, { L, W, wb, R } = st, top = curve(st.top), belt = curve(st.belt);
  const axles = [wb / 2 + (style === 'van' ? 0.25 : 0.05), -wb / 2 + 0.05], Ra = R + 0.075, [rcR, rcF] = st.rc;
  const hw = (t) => { // media anchura en planta
    const dR = t * L, dF = (1 - t) * L; let w = W / 2 - 0.02 * smooth(0.75, 1, t) - 0.015 * smooth(0.2, 0, t);
    if (dR < rcR) w -= rcR - Math.sqrt(Math.max(0, rcR * rcR - (rcR - dR) ** 2));
    if (dF < rcF) w -= rcF - Math.sqrt(Math.max(0, rcF * rcF - (rcF - dF) ** 2));
    return w;
  };
  const xg = (t, y) => hw(t) - 0.035 - st.tumble * Math.pow(clamp((y - belt(t)) / (st.roof - belt(t))), 1.15); // costado del habitáculo a una altura
  return (SHAPES[style] = { ...st, style, top, belt, axles, Ra, hw, xg, H: Math.max(st.roof, 1.3) + 0.06, sill: st.clad ? 0.25 : 0.2 });
}

// ---------------------------------------------------------------- lámina
const TW = 1536, TH = 1024, M = 4; // píxeles lógicos y margen de cada vista
const TS = globalThis.matchMedia?.('(pointer: coarse)').matches ? 0.67 : 1; // en móviles, lámina más pequeña
const REG = { side: [0, 0, 1536, 512], top: [0, 512, 1536, 240], front: [0, 752, 512, 272], rear: [512, 752, 512, 272], wheel: [1024, 752, 272, 272] };
const PL = { x: 1296, y: 752, w: 240, h: 31, n: 8 }, SW = { x: 1296, y: 1000, s: 24 };
const SWATCH = ['pintura', 'negro', 'plastico', 'cromo', 'cuero', 'cristal', 'rojo', 'blanco', 'ambar', 'goma'];
export const swatch = (n) => [(SW.x + (SWATCH.indexOf(n) + 0.5) * SW.s) / TW, (SW.y + SW.s / 2) / TH];
export const PLATE_STEP = PL.h / TH;
const plateUV = [[PL.x + 2, PL.y + 1, PL.w - 4, PL.h - 2]].map(([x, y, w, h]) => [x / TW, y / TH, (x + w) / TW, (y + h) / TH])[0];

// de metros a coordenadas de textura en cada vista
function uvOf(S, view, x, y, zt) {
  const [rx, ry, rw, rh] = REG[view], a = clamp(Math.abs(x) / (S.W / 2));
  if (view === 'side') return [(rx + M + zt * (rw - 2 * M)) / TW, (ry + rh - M - clamp(y / S.H) * (rh - 2 * M)) / TH];
  if (view === 'top') return [(rx + M + zt * (rw - 2 * M)) / TW, (ry + M + a * (rh - 2 * M)) / TH];
  return [(rx + M + clamp(y / S.H) * (rw - 2 * M)) / TW, (ry + M + a * (rh - 2 * M)) / TH];
}

// Lienzos: color, pintura (blanco = chapa que toma el color del coche), luces + lisura y suciedad.
// Cada figura se dibuja a la vez en todos: { c: color, p: 1 si es chapa, g: lisura, h: faro, t: piloto }
class Sheet {
  constructor() {
    this.cv = [1, 1, 0.5, 0.5].map(k => { const c = document.createElement('canvas'); c.width = Math.round(TW * TS * k); c.height = Math.round(TH * TS * k); const x = c.getContext('2d', { willReadFrequently: true }); x.k = k * TS; return x; });
    [this.C, this.P, this.K, this.D] = this.cv;
  }
  view(a, b, c, d, e, f, reg) { // matriz y recorte de una vista
    for (const x of this.cv) { x.restore(); x.save(); const k = x.k; x.setTransform(k, 0, 0, k, 0, 0); x.beginPath(); x.rect(...reg); x.clip(); x.setTransform(a * k, b * k, c * k, d * k, e * k, f * k); x.lineJoin = x.lineCap = 'round'; }
  }
  paint(path, o, line) {
    const go = (x, col) => { if (line) { x.lineWidth = line; x.strokeStyle = col; x.stroke(path); } else { x.fillStyle = col; x.fill(path); } };
    if (o.c) go(this.C, o.c);
    if (o.p !== undefined) go(this.P, o.p ? '#fff' : '#000');
    if (o.p === 0) go(this.K, `rgb(${(o.h || 0) * 255 | 0},${(o.t || 0) * 255 | 0},${(o.g || 0) * 255 | 0})`);
    if (o.d !== undefined) go(this.D, o.d);
  }
  fill(path, o) { this.paint(path, o); }
  line(path, w, o) { this.paint(path, o, w); }
  clip(path, fn) { for (const x of this.cv) { x.save(); x.clip(path); } fn(); for (const x of this.cv) x.restore(); }
}
const poly = (pts, close = true) => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); if (close) p.closePath(); return p; };
const rect = (x, y, w, h) => { const p = new Path2D(); p.rect(x, y, w, h); return p; };
const rrect = (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
const circ = (x, y, r, a0 = 0, a1 = Math.PI * 2) => { const p = new Path2D(); p.arc(x, y, r, a0, a1); return p; };
const ell = (x, y, a, b, r = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, r, 0, 7); return p; };
const BASE = 226; // gris de la chapa en la lámina: deja margen para dibujar brillos por encima
const lin = (s, x0, y0, x1, y1, stops) => { const g = s.C.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of stops) g.addColorStop(k, c); return g; };

function mulb(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const GLASS = { p: 0, g: 1 }, RUB = { c: '#101113', p: 0, g: 0.3 }, GAP = { c: 'rgba(8,8,10,0.86)' }, LIT = { c: 'rgba(255,255,255,0.5)' };
// junta entre piezas: ranura oscura con el canto iluminado
function seam(s, path, w = 0.007, dx = 0.006, dy = -0.004) {
  s.C.save(); s.C.translate(dx, dy); s.line(path, w * 0.7, LIT); s.C.restore(); s.line(path, w, GAP);
}

const under = (s, w) => s.fill(rect(-1, 0, w, 0.62), { c: lin(s, 0, 0.62, 0, 0.18, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,0.1)'], [1, 'rgba(0,0,0,0.4)']]) });
function drawSide(s, S) {
  const { L, W, belt, top, axles, Ra } = S, X = (t) => t * L, ys = (t) => belt(t);
  const [rx, ry, rw, rh] = REG.side; s.view((rw - 2 * M) / L, 0, 0, -(rh - 2 * M) / S.H, rx + M, ry + rh - M, REG.side);
  s.fill(rect(-1, -1, L + 2, 4), { c: `rgb(${BASE},${BASE},${BASE})`, p: 1, d: 'rgb(24,24,24)' });
  // luz y sombra de la chapa: bajos más oscuros, arista del hombro y pliegue bajo de las puertas
  const along = (f, a = 0, b = 1) => { const q = []; for (let i = 0; i <= 40; i++) { const t = mix(a, b, i / 40); q.push([X(t), f(t)]); } return q; };
  under(s, L + 2);
  const sh = (t) => ys(t) - 0.105 - 0.03 * smooth(0.5, 1, t), low = (t) => 0.44 + (S.clad ? 0.05 : 0) + 0.07 * (1 - t);
  s.fill(poly([...along(sh), ...along(t => sh(t) - 0.09).reverse()]), { c: 'rgba(0,0,0,0.07)' });
  s.line(poly(along(t => sh(t) + 0.007), false), 0.012, { c: 'rgba(255,255,255,0.55)' }); s.line(poly(along(t => sh(t) - 0.007), false), 0.013, { c: 'rgba(0,0,0,0.22)' });
  const lo = along(low, 0.3, S.door); s.line(poly(lo.map(([x, y]) => [x, y + 0.01]), false), 0.016, { c: 'rgba(0,0,0,0.14)' }); s.line(poly(lo.map(([x, y]) => [x, y - 0.012]), false), 0.016, { c: 'rgba(255,255,255,0.4)' });
  // pasos de rueda: aleta sombreada, moldura (plástica en los todocamino) y hueco negro
  const za = axles.map(z => z + L / 2);
  for (const z of za) {
    const ao = s.C.createRadialGradient(z, S.R, Ra, z, S.R, Ra + 0.16); ao.addColorStop(0, 'rgba(0,0,0,0.3)'); ao.addColorStop(0.35, 'rgba(0,0,0,0.1)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    s.fill(circ(z, S.R, Ra + 0.16), { c: ao });
    s.line(circ(z, S.R, Ra + 0.012), 0.012, { c: 'rgba(255,255,255,0.5)' });
  }
  // puertas
  const zF = X(S.door), zB = X(S.tB), arc = za[1], y0 = S.sill + 0.075, yw = (z) => ys(z / L) + 0.02;
  const d = new Path2D(); d.moveTo(zF - 0.06, yw(zF)); d.quadraticCurveTo(zF + 0.03, 0.72, zF - 0.01, 0.45); d.quadraticCurveTo(zF - 0.02, y0, zF - 0.09, y0); d.lineTo(zB + 0.03, y0); d.quadraticCurveTo(zB, y0, zB, y0 + 0.05); d.lineTo(zB - (S.two ? 0.06 : 0), yw(zB)); seam(s, d);
  if (!S.two && !S.van) {
    const e = new Path2D(), ra = Ra + 0.075, a0 = Math.asin(clamp((y0 - S.R + 0.02) / ra, -1, 1)); e.moveTo(zB, y0); e.lineTo(arc + ra + 0.02, y0); e.arc(arc, S.R, ra, Math.max(a0, 0.02), 1.12, false); e.quadraticCurveTo(arc + 0.1, 0.84, arc + 0.13, yw(arc)); seam(s, e);
  }
  if (S.van) { // puerta corredera con su guía
    seam(s, rrect(X(0.33), y0, zB - 0.02 - X(0.33), S.roof - 0.19 - y0, 0.05)); s.fill(rrect(X(0.06), 1.06, X(0.31), 0.03, 0.01), { c: 'rgba(20,20,22,0.8)' });
    s.line(rrect(X(0.075), 1.18, X(0.225), 0.55, 0.05), 0.014, { c: 'rgba(0,0,0,0.13)' }); s.line(rrect(X(0.36), 1.18, X(0.25), 0.55, 0.05), 0.014, { c: 'rgba(0,0,0,0.13)' });
  }
  // tiradores del color de la carrocería sobre su cazoleta
  const handle = (z, y) => { s.fill(ell(z, y - 0.004, 0.085, 0.03), { c: 'rgba(0,0,0,0.36)' }); s.fill(rrect(z - 0.105, y - 0.008, 0.21, 0.026, 0.012), { c: '#f4f4f4' }); s.line(rect(z - 0.095, y - 0.012, 0.19, 0.001), 0.006, { c: 'rgba(0,0,0,0.6)' }); };
  handle(zB + 0.16, sh(S.tB) - 0.035); if (S.van) handle(X(0.39), sh(0.4) - 0.035); else if (!S.two) handle(arc + 0.33, sh(0.28) - 0.03);
  // tapa del depósito, unión del paragolpes con la aleta e intermitente lateral
  if (!S.van) seam(s, rrect(arc - 0.02, sh(0.2) - 0.02, 0.15, 0.14, 0.04), 0.005);
  for (const [zc, k] of [[za[0], 1], [za[1], -1]]) { const p = new Path2D(), yb = S[k > 0 ? 'lampF' : 'lampR'][1]; p.moveTo(zc + k * (Ra - 0.03), 0.5); p.quadraticCurveTo(zc + k * (Ra + 0.1), yb - 0.04, k > 0 ? L : 0, yb - 0.035); seam(s, p, 0.006, 0, -0.006); }
  s.fill(rrect(zF + 0.03, sh(S.door) - 0.06, 0.075, 0.018, 0.008), { c: '#c98a3c', p: 0, g: 0.8 });
  // taloneras y, en los todocamino, revestimiento de plástico
  const sill = S.clad ? S.sill + 0.12 : S.sill + 0.035;
  s.fill(rect(0, 0, L, sill), { c: '#1d1e20', p: 0, g: 0.22 }); s.line(poly([[0, sill], [L, sill]], false), 0.006, { c: 'rgba(120,122,126,0.7)' });
  if (S.clad) { s.fill(rrect(zB - (S.van ? 1.2 : 0.75), sill + 0.06, zF - zB + (S.van ? 1.05 : 0.6), 0.075, 0.02), { c: '#232427', p: 0, g: 0.25 }); s.line(poly([[zB - 0.7, sill + 0.132], [zF - 0.18, sill + 0.132]], false), 0.006, { c: 'rgba(150,152,156,0.5)' }); }
  for (const z of za) {
    if (S.clad) { s.fill(circ(z, S.R, Ra + 0.055), { c: '#222326', p: 0, g: 0.22 }); s.line(circ(z, S.R, Ra + 0.05), 0.006, { c: 'rgba(130,132,136,0.6)' }); }
    s.fill(circ(z, S.R, Ra + 0.002), { c: '#060607', p: 0, g: 0 }); s.fill(rect(z - Ra, 0, Ra * 2, S.R), { c: '#060607', p: 0, g: 0 });
  }
  drawSideGlass(s, S, along);
  // vuelta de los faros y pilotos por la esquina
  const [, fy0, fy1, fz] = S.lampF, [, r0, r1, rz] = S.lampR;
  lampFront(s, poly([[L + 0.1, fy0 + 0.02], [L - 0.15, fy0 + 0.02], [L - fz * 0.72, fy0 + 0.055], [L - fz, fy1 + 0.035], [L - fz * 0.55, fy1 + 0.018], [L - 0.12, fy1 + 0.004], [L + 0.1, fy1 + 0.004]]), () => {
    lampTone(s, fy0, fy1);
    s.fill(poly([[L - fz * 0.92, fy1 + 0.022], [L - fz * 0.7, fy0 + 0.07], [L - fz * 0.6, fy0 + 0.066], [L - fz * 0.76, fy1 + 0.02]]), { c: '#b9772c', p: 0, g: 1 });
    s.fill(poly([[L - fz * 0.7, fy0 + 0.055], [L - 0.15, fy0 + 0.02], [L + 0.1, fy0 + 0.02], [L + 0.1, fy0 + 0.04], [L - 0.15, fy0 + 0.04], [L - fz * 0.7, fy0 + 0.068]]), { c: '#d5dbdf', p: 0, g: 1, h: 0.45 });
  });
  lampRear(s, S.van ? rect(-0.1, r0, rz + 0.1, r1 - r0) : poly([[-0.1, r0 + 0.01], [0.13, r0 + 0.01], [rz * 0.8, r0 + 0.05], [rz, r1 - 0.02], [rz * 0.75, r1], [-0.1, r1]]), () => s.fill(rect(-0.1, mix(r0, r1, 0.62), rz * 0.8 + 0.1, (r1 - r0) * 0.18), { c: '#d0301f', p: 0, g: 1, t: 1 }));
  grime(s, L, S);
}

// lunas laterales: goma perimetral, pilar B negro, interior insinuado y, al fondo, la luz de la luna contraria
function drawSideGlass(s, S, along) {
  const { L, belt, top } = S; if (S.open) return;
  const X = (t) => t * L, lo = (t) => belt(t) + 0.034, near = (t, a, b) => 1 - smooth(0, 0.05, Math.max(a - t, t - b)),
    hi = (t) => top(t) - 0.088 - 0.042 * Math.max(near(t, S.scr[0], S.scr[1]), S.bwRear ? 0 : near(t, S.bw[0], S.bw[1])); // junto a las lunas inclinadas el marco baja para no salirse del costado
  const bot = [], up = []; let tf = S.scr[1];
  for (let t = S.scr[1]; t > S.scr[0] - 0.02; t -= 0.002) if (hi(t) - lo(t) > 0.045) { tf = t; break; }
  for (let i = 0; i <= 30; i++) { const t = mix(S.cp[0], tf, i / 30); bot.push([X(t), lo(t)]); }
  for (let i = 0; i <= 40; i++) { const t = mix(tf, S.cp[1], i / 40); up.push([X(t), Math.max(lo(t), hi(t))]); }
  const p = poly([...bot, ...up]);
  s.line(p, 0.05, RUB); s.fill(p, { ...GLASS, c: '#0a0d0f' });
  if (S.chrome) s.line(poly(bot.map(([x, y]) => [x, y - 0.026]), false), 0.012, { c: '#c3c7ca', p: 0, g: 0.85 });
  s.clip(p, () => {
    const zB = X(S.tB), yb = belt(S.tB), yT = top(S.tB);
    // paisaje visto a través del coche, más oscuro en la parte trasera (cristal tintado)
    const thru = (z0, z1, a) => { s.C.globalAlpha = a; s.fill(rrect(z0, yb + 0.12, z1 - z0, yT - yb - 0.24, 0.05), { c: lin(s, 0, yb + 0.1, 0, yT - 0.1, [[0, '#2c3333'], [0.45, '#4d5a5c'], [1, '#667478']]) }); s.C.globalAlpha = 1; };
    thru(zB + 0.1, X(S.scr[0]) + 0.42, 0.85); if (!S.van) thru(X(S.cp[1]) + 0.05, zB - 0.12, 0.42);
    const seat = (z, k) => { const c = k ? '#121517' : '#0b0d0f'; s.fill(rrect(z - 0.1, yb - 0.2, 0.2, 0.46, 0.08), { c }); s.fill(rrect(z - 0.105, yb + 0.27, 0.12, 0.17, 0.045), { c }); s.line(poly([[z - 0.05, yb + 0.2], [z - 0.05, yb + 0.3]], false), 0.02, { c }); };
    seat(zB + 0.05, 1); if (!S.two && !S.van) seat(X(S.cp[1]) + 0.22, 0);
    s.line(ell(X(S.scr[0]) + 0.12, yb + 0.05, 0.05, 0.17, -0.35), 0.022, { c: '#0a0c0d' }); // volante
    s.fill(poly([[X(S.scr[0]) + 0.2, yb], [X(S.scr[0]) + 0.3, yb + 0.1], [L, yb + 0.12], [L, yb]]), { c: '#101315' }); // salpicadero
    s.fill(rect(0, 0, L, 3), { c: lin(s, 0, yT, 0, yb, [[0, 'rgba(6,9,11,0.55)'], [0.25, 'rgba(6,9,11,0.05)'], [1, 'rgba(6,9,11,0.35)']]) });
    // montantes: B, y el del cristal fijo de las puertas traseras
    if (!S.van) s.fill(poly([[zB - 0.055, yb - 0.1], [zB + 0.045, yb - 0.1], [zB + 0.01, yT + 0.1], [zB - 0.075, yT + 0.1]]), { c: '#0c0d0f', p: 0, g: 0.62 });
    if (!S.two && !S.van) { const z = X(S.cp[0]) + (S.bwRear ? 0.36 : 0.26); s.fill(poly([[z, yb - 0.1], [z + 0.035, yb - 0.1], [z + 0.075, yT], [z + 0.045, yT]]), { c: '#0c0d0f', p: 0, g: 0.4 }); }
  });
  s.line(p, 0.006, { c: 'rgba(120,126,130,0.35)' });
}

// polvo de los bajos, salpicaduras tras las ruedas y manchas irregulares
function grime(s, L, S) {
  const x = s.D, r = mulb(7), g = x.createLinearGradient(0, 0.85, 0, 0.2);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0.72)'); x.fillStyle = g; x.fillRect(0, 0, L, 0.85);
  for (const z of S.axles.map(a => a + L / 2)) for (let i = 0; i < 90; i++) { const a = r(), rr = 0.02 + r() * 0.05; x.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.08})`; x.beginPath(); x.ellipse(z - S.Ra - a * a * 0.75, 0.24 + r() * r() * 0.5 * (1 - a * 0.5), rr * 1.6, rr, 0, 0, 7); x.fill(); }
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.05})`; x.beginPath(); x.ellipse(r() * L, 0.2 + r() * r() * 1.3, 0.05 + r() * 0.2, 0.01 + r() * 0.04, 0, 0, 7); x.fill(); }
}

const lampTone = (s, y0, y1) => s.fill(rect(-1, y0 - 0.05, 9, y1 - y0 + 0.1), { c: lin(s, 0, y1, 0, y0, [[0, '#2a2e32'], [0.6, '#50575d'], [1, '#7d858b']]) });
function lampFront(s, p, inside) {
  s.line(p, 0.014, { c: '#0b0c0d', p: 0, g: 0.7 }); s.fill(p, { c: '#3c4146', p: 0, g: 1, d: 'rgb(12,12,12)' });
  s.clip(p, inside); s.line(p, 0.004, { c: 'rgba(210,216,220,0.6)' });
}
function lampRear(s, p, inside) {
  s.line(p, 0.012, { c: '#0b0c0d', p: 0, g: 0.6 }); s.fill(p, { c: '#5c0d0d', p: 0, g: 0.97, t: 0.3, d: 'rgb(26,26,26)' });
  s.clip(p, inside); s.line(p, 0.004, { c: 'rgba(235,120,110,0.35)' });
}

function drawFront(s, S) {
  const [rx, ry, rw, rh] = REG.front, e = S.W / 2 + 0.05; s.view(0, (rh - 2 * M) / (S.W / 2), (rw - 2 * M) / S.H, 0, rx + M, ry + M, REG.front);
  s.fill(rect(-1, -1, 4, 4), { c: `rgb(${BASE},${BASE},${BASE})`, p: 1, d: 'rgb(30,30,30)' });
  const [x0, y0, y1] = S.lampF, [gx, g0, g1] = S.grille, [ix, i0, i1] = S.intake, py = S.plate[0];
  under(s, 3);
  // línea del capó y pliegue del paragolpes
  const cap = new Path2D(); cap.moveTo(0, y1 + 0.012); cap.quadraticCurveTo(x0, y1 + 0.016, e, y1 + 0.03); seam(s, cap, 0.007, 0, -0.007);
  const fade = (c, a) => lin(s, 0.45, 0, 0.72, 0, [[0, `rgba(${c},${a})`], [1, `rgba(${c},0)`]]);
  s.fill(rect(-1, i1 + 0.04, 3, 0.016), { c: fade('255,255,255', 0.3) }); s.fill(rect(-1, i1 + 0.02, 3, 0.02), { c: fade('0,0,0', 0.12) });
  // bajos y tomas de aire con su rejilla
  s.fill(rect(-1, 0, 3, S.clad ? S.sill + 0.12 : S.sill + 0.035), { c: '#1d1e20', p: 0, g: 0.22 });
  const mesh = (p, a, b, step, dx) => { s.line(p, 0.016, { c: '#17181a', p: 0, g: 0.5 }); s.fill(p, { c: '#070809', p: 0, g: 0.15 }); s.clip(p, () => { for (let y = a; y < b; y += step) s.line(poly([[-0.1, y], [e, y]], false), 0.007, { c: '#2c2f32', p: 0, g: 0.5 }); if (dx) for (let x = dx / 2; x < e; x += dx) s.line(poly([[x, a], [x, b]], false), 0.005, { c: '#232528', p: 0, g: 0.5 }); }); };
  mesh(poly([[-0.1, i0], [ix - 0.05, i0], [ix, i1 - 0.03], [ix - 0.06, i1], [-0.1, i1]]), i0, i1, 0.028, 0.05);
  mesh(poly([[-0.1, g0], [gx - 0.05, g0], [gx, g1 - 0.02], [gx - 0.01, g1], [-0.1, g1]]), g0 + 0.012, g1, 0.024, 0);
  if (!S.dark && !S.van) { s.line(poly([[-0.1, g1 - 0.004], [gx - 0.012, g1 - 0.004]], false), 0.012, { c: '#c9cdd0', p: 0, g: 0.9 }); s.line(poly([[-0.1, g0], [gx - 0.05, g0]], false), 0.007, { c: '#9da2a6', p: 0, g: 0.85 }); }
  // emblema genérico: aro liso
  const ey = (g0 + g1) / 2; s.fill(ell(0, ey + 0.004, 0.052, 0.034), { c: '#6d7276', p: 0, g: 0.9 }); s.fill(ell(0, ey + 0.004, 0.044, 0.027), { c: '#17191b', p: 0, g: 0.9 }); s.line(poly([[0, ey - 0.02], [0, ey + 0.03]], false), 0.012, { c: '#b9bec2', p: 0, g: 0.9 });
  // antinieblas en su alojamiento
  const fx = Math.min(0.74, S.W / 2 - 0.2), fyy = (i0 + i1) / 2 + 0.01; s.fill(rrect(fx - 0.1, fyy - 0.055, 0.22, 0.11, 0.03), { c: '#121315', p: 0, g: 0.35 }); s.fill(circ(fx, fyy, 0.036), { c: '#8e979d', p: 0, g: 1 }); s.fill(circ(fx, fyy, 0.022), { c: '#dfe5e8', p: 0, g: 1 });
  // faros: carcasa oscura, reflector, proyector y luz diurna
  lampFront(s, poly([[x0, y0 + 0.022], [x0 + 0.05, y0], [e, y0 + 0.02], [e, y1 + 0.004], [x0 + 0.03, y1 - 0.012]]), () => {
    const h = y1 - y0, m = (y0 + y1) / 2 + 0.008;
    lampTone(s, y0, y1);
    for (const [x, r, hh] of [[x0 + 0.27, h * 0.42, 1], [x0 + 0.135, h * 0.36, 0.55]]) { s.fill(circ(x, m, r), { c: '#a3abb0', p: 0, g: 1, h: hh * 0.6 }); s.fill(circ(x, m, r * 0.78), { c: '#474e54', p: 0, g: 1, h: hh }); s.fill(circ(x, m, r * 0.58), { c: '#98a4ab', p: 0, g: 1, h: hh }); s.fill(ell(x - r * 0.2, m + r * 0.25, r * 0.22, r * 0.16), { c: '#f3f7f9' }); }
    s.fill(poly([[x0, y0 + 0.02], [x0 + 0.05, y0], [e, y0 + 0.02], [e, y0 + 0.04], [x0 + 0.06, y0 + 0.02], [x0 + 0.02, y0 + 0.04]]), { c: '#d5dbdf', p: 0, g: 1, h: 0.45 });
  });
  s.fill(rrect(-0.28, py - 0.068, 0.56, 0.136, 0.01), { c: '#111214', p: 0, g: 0.3 }); // soporte de la matrícula
  const x = s.D, g = x.createLinearGradient(0, 0.9, 0, 0.2); g.addColorStop(0, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(255,255,255,0.45)'); x.fillStyle = g; x.fillRect(-1, 0, 3, 0.9);
}

function drawRear(s, S) {
  const [rx, ry, rw, rh] = REG.rear, e = S.W / 2 + 0.05; s.view(0, (rh - 2 * M) / (S.W / 2), (rw - 2 * M) / S.H, 0, rx + M, ry + M, REG.rear);
  s.fill(rect(-1, -1, 4, 4), { c: `rgb(${BASE},${BASE},${BASE})`, p: 1, d: 'rgb(56,56,56)' });
  const [x0, y0, y1] = S.lampR, py = S.plate[1], bot = S.sill + 0.17, bump = Math.min(y0 - 0.05, py - 0.1);
  under(s, 3);
  // luna trasera, solo cuando está en la cara posterior
  if (S.bwRear) {
    const yA = S.van ? S.belt(0) + 0.1 : S.top(S.bw[0]) + 0.015, yB = S.van ? 1.76 : S.top(S.bw[1]) - 0.02, wA = S.van ? 0.76 : S.xg(0.03, yA) - 0.05, wB = S.van ? 0.7 : S.xg(0.08, yB) - 0.1;
    const p = poly([[-0.1, yA], [wA, yA], [wB, yB], [-0.1, yB]]); s.line(p, 0.035, RUB); s.fill(p, { ...GLASS, c: lin(s, 0, yA, 0, yB, [[0, '#0c0f11'], [0.5, '#1f2628'], [1, '#0a0c0e']]) });
    s.clip(p, () => { s.fill(rrect(0.2, yA - 0.1, 0.34, 0.27, 0.06), { c: '#0b0d0f' }); s.fill(rrect(0.27, yA + 0.14, 0.2, 0.11, 0.04), { c: '#0b0d0f' }); for (let y = yA + 0.06; y < yB - 0.04; y += 0.032) s.line(poly([[0, y], [e, y]], false), 0.0025, { c: 'rgba(120,80,60,0.35)' }); });
    if (S.van) { seam(s, poly([[0, bump], [0, 2]], false), 0.01, 0.007, 0); s.fill(rect(-1, yA - 0.1, 1.012, yB), { c: 'rgba(20,20,22,0.9)' }); }
    else { s.line(poly([[0, yA + 0.02], [0.33, yA + 0.05]], false), 0.018, { c: '#0b0c0d', p: 0, g: 0.3 }); s.fill(circ(0, yA + 0.01, 0.03), { c: '#121315', p: 0, g: 0.4 }); s.fill(rrect(-0.17, yB + 0.03, 0.34, 0.018, 0.005), { c: '#6d1210', p: 0, g: 0.9, t: 0.4 }); }
  }
  // portón, paragolpes con faldón y catadióptricos, escape
  const lid = new Path2D(); lid.moveTo(0, bump); lid.lineTo(S.W / 2 - 0.2, bump); lid.quadraticCurveTo(S.W / 2 - 0.14, bump, S.W / 2 - 0.13, y0 + 0.02); lid.lineTo(S.W / 2 - (S.bwRear ? 0.13 : 0.11), S.bwRear && !S.van ? S.top(S.bw[0]) + 0.06 : 2); seam(s, lid, 0.008, 0, -0.008);
  s.fill(rect(-1, bump - 0.045, 3, 0.03), { c: 'rgba(255,255,255,0.35)' }); s.fill(rect(-1, bump - 0.075, 3, 0.02), { c: 'rgba(0,0,0,0.12)' });
  s.fill(poly([[-0.1, 0], [e, 0], [e, bot - 0.04], [0.62, bot], [-0.1, bot]]), { c: '#1b1c1e', p: 0, g: 0.22 }); s.line(poly([[-0.1, bot], [0.62, bot], [e, bot - 0.04]], false), 0.006, { c: 'rgba(130,132,136,0.5)' });
  s.fill(rrect(0.6, bot - 0.075, 0.17, 0.032, 0.008), { c: '#8c1512', p: 0, g: 0.9 }); s.fill(rrect(0.34, S.sill + 0.03, 0.13, 0.05, 0.02), { c: '#8f9396', p: 0, g: 0.85 }); s.fill(rrect(0.355, S.sill + 0.04, 0.1, 0.03, 0.012), { c: '#050505', p: 0, g: 0 });
  // pilotos por bloques
  lampRear(s, S.van ? rect(x0, y0, e - x0, y1 - y0) : poly([[x0, y0 + 0.03], [x0 + 0.05, y0], [e, y0 + 0.01], [e, y1], [x0 + 0.02, y1]]), () => {
    const h = y1 - y0;
    if (S.van) { s.fill(rect(0, y0 + h * 0.32, 1, h * 0.17), { c: '#c98a3c', p: 0, g: 1 }); s.fill(rect(0, y0 + h * 0.14, 1, h * 0.15), { c: '#cfd3d5', p: 0, g: 1 }); s.fill(rect(x0 + 0.02, y0 + h * 0.6, 0.12, h * 0.32), { c: '#a81a14', p: 0, g: 1, t: 1 }); return; }
    s.fill(poly([[x0 + 0.03, mix(y0, y1, 0.62)], [e, mix(y0, y1, 0.62)], [e, mix(y0, y1, 0.8)], [x0 + 0.03, mix(y0, y1, 0.8)]]), { c: '#d0301f', p: 0, g: 1, t: 1 });
    s.fill(rect(x0 + 0.06, y0 + h * 0.16, 0.12, h * 0.26), { c: '#c8ccce', p: 0, g: 1 }); s.fill(rect(x0 + 0.2, y0 + h * 0.16, 0.12, h * 0.26), { c: '#a96a2a', p: 0, g: 1 });
    for (let x = x0; x < e; x += 0.02) s.line(poly([[x, y0], [x, y1]], false), 0.003, { c: 'rgba(20,0,0,0.25)' });
  });
  s.fill(rrect(-0.33, py - 0.085, 0.66, 0.17, 0.02), { c: 'rgba(0,0,0,0.3)' }); s.fill(rrect(-0.28, py - 0.065, 0.56, 0.13, 0.008), { c: '#141517', p: 0, g: 0.3 }); s.fill(rrect(-0.24, py + 0.082, 0.48, 0.022, 0.01), { c: S.chrome ? '#c3c7ca' : 'rgba(0,0,0,0.55)' });
  if (!S.van) { s.fill(ell(0, py + 0.145, 0.05, 0.034), { c: '#7d8286', p: 0, g: 0.9 }); s.fill(ell(0, py + 0.145, 0.042, 0.027), { c: '#1a1c1e', p: 0, g: 0.9 }); s.line(poly([[0, py + 0.12], [0, py + 0.17]], false), 0.011, { c: '#b9bec2', p: 0, g: 0.9 }); }
  const x = s.D, g = x.createLinearGradient(0, 1.1, 0, 0.2); g.addColorStop(0, 'rgba(255,255,255,0.04)'); g.addColorStop(1, 'rgba(255,255,255,0.6)'); x.fillStyle = g; x.fillRect(-1, 0, 3, 1.1);
}

function drawTop(s, S) {
  const { L, W, top } = S, X = (t) => t * L, [rx, ry, rw, rh] = REG.top, e = W / 2 + 0.05;
  s.view((rw - 2 * M) / L, 0, 0, (rh - 2 * M) / (W / 2), rx + M, ry + M, REG.top);
  s.fill(rect(-1, -1, L + 2, 4), { c: `rgb(${BASE},${BASE},${BASE})`, p: 1, d: 'rgb(34,34,34)' });
  const [t0, t1] = S.scr, zc = X(t1), wx = (t, m) => S.xg(t, top(t)) - m;
  // capó: juntas laterales, nervios y tiro de aire bajo la luna
  const hood = new Path2D(); hood.moveTo(L - 0.05, W / 2 - 0.42); hood.quadraticCurveTo(L - 0.3, W / 2 - 0.2, L - 0.6, W / 2 - 0.15); hood.lineTo(zc + 0.03, W / 2 - 0.12); seam(s, hood, 0.007, 0, 0.007);
  s.fill(poly([[L - 0.18, 0.3], [zc + 0.05, 0.5], [zc + 0.05, 0.47], [L - 0.18, 0.285]]), { c: 'rgba(255,255,255,0.22)' }); s.fill(poly([[L - 0.18, 0.285], [zc + 0.05, 0.47], [zc + 0.05, 0.42], [L - 0.18, 0.265]]), { c: 'rgba(0,0,0,0.06)' });
  s.fill(rect(zc - 0.06, -0.1, 0.12, W / 2 - 0.08), { c: '#0c0d0e', p: 0, g: 0.04 });
  if (S.open) drawTub(s, S);
  else {
    // luna delantera: banda serigrafiada, salpicadero, volante, asientos y parasol
    const pane = (a, b, m0, m1, dir) => {
      const p = []; for (let i = 0; i <= 12; i++) { const t = mix(a, b, i / 12); p.push([X(t), wx(t, mix(m0, m1, i / 12))]); }
      return poly([[X(a), -0.1], ...p, [X(b), -0.1]]);
    };
    const scr = pane(t1 - 0.008, t0 + 0.006, 0.09, 0.1); s.line(scr, 0.03, RUB); s.fill(scr, { ...GLASS, c: '#0b0e10', d: 'rgb(16,16,16)' });
    const len = X(t1) - X(t0), z = (k) => zc - k * len; // k: 0 abajo, 1 arriba
    s.clip(scr, () => {
      s.fill(rect(z(1), -0.1, len * 0.62, 2), { c: lin(s, z(0.35), 0, z(1), 0, [[0, '#171c1e'], [0.4, '#2a3133'], [1, '#14181a']]) });
      s.fill(rect(z(0.36), -0.1, len * 0.4, 2), { c: lin(s, z(0), 0, z(0.36), 0, [[0, '#24282a'], [1, '#33383a']]) }); s.fill(rrect(z(0.34), 0.14, 0.05, 0.42, 0.02), { c: '#15181a' });
      s.fill(rrect(z(0.92), 0.2, len * 0.42, 0.36, 0.07), { c: '#0d1011' }); s.fill(rrect(z(0.98), 0.29, len * 0.2, 0.2, 0.05), { c: '#101415' });
      s.fill(rrect(z(0.95), -0.12, 0.05, 0.22, 0.02), { c: '#0a0c0d' });
      s.fill(rect(z(1.05), -0.1, len * 0.14, 2), { c: 'rgba(4,7,9,0.75)' });
    });
    for (const x of [0.06, 0.5]) { s.line(poly([[z(-0.03), x + 0.3], [z(0.1), x - 0.18]], false), 0.02, { c: '#08090a', p: 0, g: 0.05 }); }
    if (!S.bwRear) { // luna trasera inclinada, con hilos térmicos, y tapa del maletero
      const bw = pane(S.bw[0] + 0.008, S.bw[1] - 0.006, 0.12, 0.13); s.line(bw, 0.03, RUB); s.fill(bw, { ...GLASS, c: lin(s, X(S.bw[0]), 0, X(S.bw[1]), 0, [[0, '#16191b'], [0.5, '#232a2c'], [1, '#0c0f10']]), d: 'rgb(40,40,40)' });
      s.clip(bw, () => { s.fill(rrect(X(S.bw[0]) - 0.1, 0.25, 0.42, 0.28, 0.06), { c: '#0d0f10' }); for (let q = X(S.bw[0]) + 0.06; q < X(S.bw[1]) - 0.05; q += 0.04) s.line(poly([[q, 0], [q, e]], false), 0.0025, { c: 'rgba(130,90,70,0.35)' }); });
      const lid = new Path2D(); lid.moveTo(X(S.bw[0]) - 0.03, -0.1); lid.lineTo(X(S.bw[0]) - 0.03, W / 2 - 0.2); lid.quadraticCurveTo(X(S.bw[0]) - 0.05, W / 2 - 0.13, X(S.bw[0]) - 0.15, W / 2 - 0.13); lid.lineTo(-0.1, W / 2 - 0.13); seam(s, lid, 0.008, 0.007, 0);
    }
    // techo: canales junto a los largueros, junta del portón
    const zr = X(S.bwRear ? S.bw[1] + 0.012 : S.bw[1] + 0.008), gut = poly([[zr, wx(0.3, 0.1)], [X(t0) - 0.03, wx(t0, 0.1)]], false); s.line(gut, 0.012, { c: '#121315', p: 0, g: 0.25 });
    if (S.bwRear && !S.van) { const j = new Path2D(); j.moveTo(zr + 0.02, -0.1); j.lineTo(zr, wx(0.1, 0.1)); seam(s, j); }
    if (S.van || S.style === 'suv') for (let y = 0.12; y < W / 2 - 0.35; y += 0.16) { s.fill(rrect(zr + 0.15, y, X(t0) - zr - 0.3, 0.03, 0.015), { c: 'rgba(0,0,0,0.1)' }); s.line(poly([[zr + 0.2, y + 0.032], [X(t0) - 0.2, y + 0.032]], false), 0.006, { c: 'rgba(255,255,255,0.4)' }); }
  }
  // polvo y manchas de agua secas
  const x = s.D, r = mulb(21); for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.07})`; x.beginPath(); x.ellipse(r() * L, r() * W / 2, 0.02 + r() * 0.12, 0.02 + r() * 0.08, r() * 3, 0, 7); x.fill(); }
}
// descapotable: bañera interior vista desde arriba
function drawTub(s, S) {
  const { L, W } = S, z0 = S.open[0] * L, z1 = S.open[1] * L, w = W / 2 - 0.16, p = rrect(z0, -w, z1 - z0, w * 2, 0.12);
  s.line(p, 0.045, { c: '#17181a', p: 0, g: 0.3 }); s.fill(p, { c: '#0c0b0a', p: 0, g: 0.05, d: 'rgb(20,20,20)' });
  s.clip(p, () => { s.fill(rect(z1 - 0.3, -1, 0.3, 3), { c: lin(s, z1 - 0.3, 0, z1, 0, [[0, '#0f0f10'], [0.3, '#2b2b2c'], [1, '#1c1c1d']]), p: 0, g: 0.2 }); s.fill(rrect(z0 + 0.25, -0.1, 1.3, 0.2, 0.03), { c: '#242322', p: 0, g: 0.3 }); s.fill(rrect(z0, -1, 0.2, 3, 0.05), { c: '#3a3029', p: 0, g: 0.25 }); });
}

const SPOKES = { cinco: [5, 0.1, 0.075], diez: [10, 0.045, 0.034] }; // radios: número y media anchura en el buje y en el aro
// rueda vista de frente en un círculo unidad: neumático con flanco, llanta con radios y freno al fondo
function drawWheel(s, S) {
  const [rx, ry, rw, rh] = REG.wheel, k = rw / 2 - 2; s.view(k, 0, 0, k, rx + rw / 2, ry + rh / 2, REG.wheel);
  const T = (c, g = 0.12) => ({ c, p: 0, g });
  s.fill(rect(-2, -2, 4, 4), { ...T('#191919'), d: 'rgb(62,62,62)' });
  const st = s.C.createRadialGradient(0, 0, 0.6, 0, 0, 1); for (const [q, c] of [[0, '#0c0c0c'], [0.2, '#262626'], [0.55, '#1f1f20'], [0.85, '#2b2b2c'], [1, '#161616']]) st.addColorStop(q, c); s.fill(circ(0, 0, 1), T(st));
  for (const [r, c] of [[0.93, '#101010'], [0.9, '#343435'], [0.72, '#111'], [0.7, '#2e2e2f']]) s.line(circ(0, 0, r), 0.012, T(c));
  for (let i = 0; i < 26; i++) if (i % 13 > 1 && i % 13 < 8) { const a = i / 26 * Math.PI * 2; s.line(circ(0, 0, 0.81, a, a + 0.13), 0.035, T('#363637')); }
  const rim = 0.655, al = S.dark ? ['#4b4e52', '#2b2d30', '#7c8085'] : ['#a4a8ac', '#6b6f73', '#d5d8da'];
  s.fill(circ(0, 0, rim), T(al[1], 0.7)); s.line(circ(0, 0, rim - 0.012), 0.022, T(al[2], 0.75));
  const barrel = s.C.createRadialGradient(0, 0, 0.15, 0, 0, rim); for (const [q, c] of [[0, '#0b0b0c'], [0.7, '#141516'], [1, '#2c2e30']]) barrel.addColorStop(q, c); s.fill(circ(0, 0, rim - 0.035), T(barrel, 0.2));
  if (S.rim === 'tapa') { // tapacubos de plástico con ranuras
    s.fill(circ(0, 0, rim - 0.03), T('#9a9ea2', 0.45));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, c = Math.cos, n = Math.sin, q = (r, b) => [c(a + b) * r, n(a + b) * r]; s.fill(poly([q(0.34, -0.12), q(0.54, -0.2), q(0.54, 0.1), q(0.34, 0.06)]), T('#101112', 0.1)); s.line(poly([q(0.34, 0.09), q(0.55, 0.14)], false), 0.014, T('#c6cacd', 0.5)); }
    s.line(circ(0, 0, 0.25), 0.02, T('#74787c', 0.5));
  } else {
    s.fill(circ(0, 0, 0.42), T('#4a4643', 0.5)); s.line(circ(0, 0, 0.36), 0.015, T('#6b645d', 0.5)); s.fill(circ(0, 0, 0.2), T('#161718', 0.2)); // disco de freno
    s.fill(poly([[0.2, -0.24], [0.44, -0.2], [0.44, 0.16], [0.2, 0.2]]), T('#2d2f31', 0.3));
    const [n, w0, w1] = SPOKES[S.rim];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), q = Math.sin(a), at = (r, w) => [c * r - q * w, q * r + c * w];
      s.fill(poly([at(0.1, -w0 - 0.02), at(rim - 0.02, -w1 - 0.03), at(rim - 0.02, w1 + 0.03), at(0.1, w0 + 0.02)]), T('#08090a', 0.1));
      s.fill(poly([at(0.1, -w0), at(rim - 0.02, -w1), at(rim - 0.02, w1), at(0.1, w0)]), T(al[0], 0.75));
      s.fill(poly([at(0.1, -w0), at(rim - 0.02, -w1), at(rim - 0.02, -w1 * 0.55), at(0.1, -w0 * 0.55)]), T(q > 0 ? al[1] : al[2], 0.75));
      if (n === 5) s.fill(poly([at(0.27, 0), at(rim - 0.06, -0.026), at(rim - 0.06, 0.026)]), T('#1b1c1e', 0.3));
    }
    for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * Math.PI * 2 - Math.PI / 2; s.fill(circ(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.03), T('#26282a', 0.4)); }
  }
  s.fill(circ(0, 0, 0.1), T(al[1], 0.7)); s.fill(circ(0, 0, 0.082), T('#24272a', 0.7)); s.line(circ(0, 0, 0.09), 0.01, T(al[2], 0.75));
}

const LET = 'BCDFGHJKLMNPRSTVWXYZ';
export function randomPlate() {
  const r = () => LET[Math.floor(Math.random() * LET.length)];
  return `${String(Math.floor(Math.random() * 10000)).padStart(4, '0')} ${r()}${r()}${r()}`;
}
// matrícula española: banda azul europea con la E, cuatro cifras y tres consonantes
export function drawPlate(x, w, h, txt) {
  x.fillStyle = '#e9e9e4'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b3f94'; x.fillRect(0, 0, w * 0.085, h);
  x.fillStyle = '#e8c21c'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillRect(w * 0.0425 + Math.cos(a) * h * 0.13 - h * 0.02, h * 0.3 + Math.sin(a) * h * 0.13 - h * 0.02, h * 0.045, h * 0.045); }
  x.fillStyle = '#f4f4f2'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `bold ${h * 0.34}px Arial, sans-serif`; x.fillText('E', w * 0.0425, h * 0.88);
  x.fillStyle = '#16171a'; x.font = `bold ${h * 0.86}px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif`; x.save(); x.translate(w * 0.54, h * 0.81); x.scale(w * 0.8 / x.measureText(txt).width, 1); x.fillText(txt, 0, 0); x.restore();
  x.strokeStyle = '#2a2b2e'; x.lineWidth = h * 0.045; x.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
}
function drawPlates(s) {
  s.view(1, 0, 0, 1, 0, 0, [PL.x, PL.y, PL.w, TH - PL.y]); const r = mulb(1983);
  s.fill(rect(PL.x, PL.y, PL.w, TH - PL.y), { c: '#1b1c1e', p: 0, g: 0.45, d: 'rgb(40,40,40)' });
  for (let i = 0; i < PL.n; i++) { const q = () => LET[Math.floor(r() * LET.length)], t = `${String(Math.floor(r() * 10000)).padStart(4, '0')} ${'BCDFGHJKLM'[Math.floor(r() * 10)]}${q()}${q()}`; s.C.save(); s.C.translate(PL.x + 2, PL.y + i * PL.h + 1); drawPlate(s.C, PL.w - 4, PL.h - 2, t); s.C.restore(); }
  const c = { pintura: { c: `rgb(${BASE},${BASE},${BASE})`, p: 1 }, negro: { c: '#070708', p: 0, g: 0 }, plastico: { c: '#1d1e20', p: 0, g: 0.25 }, cromo: { c: '#b9bdc0', p: 0, g: 0.9 }, cuero: { c: '#5b4433', p: 0, g: 0.35 }, cristal: { c: '#0c1012', p: 0, g: 1 }, rojo: { c: '#7a1210', p: 0, g: 0.95, t: 0.7 }, blanco: { c: '#c9ced1', p: 0, g: 0.95, h: 1 }, ambar: { c: '#b9772c', p: 0, g: 0.95 }, goma: { c: '#1a1a1a', p: 0, g: 0.1 } };
  SWATCH.forEach((n, i) => s.fill(rect(SW.x + i * SW.s, SW.y, SW.s, SW.s), c[n]));
}

const TEX = new Map();
export function carTexture(style) {
  if (TEX.has(style)) return TEX.get(style);
  const s = new Sheet();
  if (style === 'bus') drawBus(s); else { const S = shape(style); drawSide(s, S); drawTop(s, S); drawFront(s, S); drawRear(s, S); drawWheel(s, S); }
  drawPlates(s);
  const tex = (a, b, ch, srgb) => { // une dos lienzos en una textura RGBA (el alfa no puede ir en el lienzo: se premultiplica)
    const { width: w, height: h } = a.canvas, px = a.getImageData(0, 0, w, h).data, al = b.getImageData(0, 0, w, h).data;
    for (let i = 3; i < px.length; i += 4) px[i] = al[i - 3 + ch];
    const t = new THREE.DataTexture(new Uint8Array(px.buffer), w, h, THREE.RGBAFormat); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  };
  const out = { map: tex(s.C, s.P, 0, true), mask: tex(s.K, s.D, 0, false) };
  TEX.set(style, out); return out;
}

// ---------------------------------------------------------------- autobús urbano
SHAPES.bus = (() => {
  const L = 12, W = 2.55, hw = (t) => { const d = Math.min(t, 1 - t) * L, r = 0.2; return W / 2 - (d < r ? r - Math.sqrt(r * r - (r - d) ** 2) : 0); };
  return { style: 'bus', L, W, H: 3.2, R: 0.48, Ra: 0.6, axles: [L / 2 - 2.6, -L / 2 + 3], sill: 0.3, hw, rim: 'tapa', lampF: [0.72, 0.72, 0.94, 0.12], lampR: [0.98, 0.75, 1.5, 0.05], plate: [0.55, 0.62] };
})();
const DOOR = [0.5, 1.8]; // tramo (en metros) de la vista de planta donde está dibujada la puerta
function drawBus(s) {
  const S = SHAPES.bus, { L, W, H } = S, e = W / 2 + 0.05, base = { c: `rgb(${BASE},${BASE},${BASE})`, p: 1, d: 'rgb(30,30,30)' };
  let [rx, ry, rw, rh] = REG.side; s.view((rw - 2 * M) / L, 0, 0, -(rh - 2 * M) / H, rx + M, ry + rh - M, REG.side);
  s.fill(rect(-1, -1, L + 2, 5), base);
  const inside = (z0, z1, y0, y1) => { // cristal con respaldos, barras y luz de la ventana contraria
    s.fill(rect(z0, y0, z1 - z0, y1 - y0), { ...GLASS, c: lin(s, 0, y0, 0, y1, [[0, '#0b0e10'], [0.3, '#1a2022'], [0.55, '#414c4f'], [0.9, '#59676b'], [1, '#14181a']]) });
    for (let z = z0 + 0.3; z < z1 - 0.2; z += 0.75) { s.fill(rrect(z, y0 - 0.1, 0.42, 0.5, 0.09), { c: '#0e1214' }); s.fill(rrect(z + 0.06, y0 + 0.38, 0.3, 0.15, 0.06), { c: '#101517' }); }
  };
  const win = rrect(0.55, 1.32, L - 0.75, 1.3, 0.1); s.line(win, 0.05, RUB); s.fill(win, { ...GLASS, c: '#0a0d0f' });
  s.clip(win, () => { for (let z = 0.6; z < L - 0.4; z += 1.46) inside(z, z + 1.4, 1.36, 2.58); s.line(poly([[0, 2.24], [L, 2.24]], false), 0.018, { c: '#0c0e10' }); });
  for (const y of [1.12, 0.62]) seam(s, poly([[0, y], [L, y]], false), 0.01, 0, -0.01);
  for (let z = 1.3; z < L; z += 1.46) if (Math.abs(z - L / 2 - S.axles[0]) > 0.7 && Math.abs(z - L / 2 - S.axles[1]) > 0.7) seam(s, poly([[z, 0.4], [z, 1.12]], false), 0.008);
  s.fill(rect(0, 2.84, L, 0.5), { c: 'rgba(0,0,0,0.08)' }); s.fill(rect(0, 0, L, 0.42), { c: '#212326', p: 0, g: 0.25 });
  for (let i = 0; i < 6; i++) s.fill(rect(0.35, 0.7 + i * 0.055, 0.85, 0.03), { c: 'rgba(0,0,0,0.6)' }); // rejilla del motor
  for (const z of S.axles.map(a => a + L / 2)) { s.line(circ(z, S.R, S.Ra + 0.03), 0.06, { c: '#1b1c1e', p: 0, g: 0.25 }); s.fill(circ(z, S.R, S.Ra), { c: '#060607', p: 0, g: 0 }); s.fill(rect(z - S.Ra, 0, S.Ra * 2, S.R), { c: '#060607', p: 0, g: 0 }); }
  grime(s, L, S);
  // frontal: luna panorámica, letrero, faros y retícula inferior
  [rx, ry, rw, rh] = REG.front; s.view(0, (rh - 2 * M) / (W / 2), (rw - 2 * M) / H, 0, rx + M, ry + M, REG.front); s.fill(rect(-1, -1, 4, 5), base);
  const scr = rrect(-2, 1.12, 2 + W / 2 - 0.1, 1.68, 0.12); s.line(scr, 0.04, RUB); s.fill(scr, { ...GLASS, c: '#0a0d0f' });
  s.clip(scr, () => { s.fill(rect(0, 1.2, 2, 1.25), { c: lin(s, 0, 1.2, 0, 2.45, [[0, '#262b2d'], [0.25, '#1a1f21'], [0.6, '#39444a'], [1, '#1a2022']]) }); s.fill(rrect(0.42, 1.2, 0.5, 0.85, 0.1), { c: '#0d1012' }); s.line(poly([[0.04, 1.15], [0.75, 1.3]], false), 0.025, { c: '#060708' }); });
  s.fill(rrect(-1, 2.49, 1.86, 0.25, 0.03), { c: '#141414', p: 0, g: 0.9 }); for (let i = 0; i < 9; i++) s.fill(rect(0.05 + i * 0.085, 2.55, i % 3 === 2 ? 0.02 : 0.055, 0.13), { c: '#e0932e', p: 0, g: 0.9, h: 0.35 });
  s.fill(rect(-1, 0, 4, 0.42), { c: '#212326', p: 0, g: 0.25 }); s.fill(rrect(-1, 0.76, 1.55, 0.16, 0.03), { c: '#121315', p: 0, g: 0.3 }); seam(s, poly([[-1, 1.04], [e, 1.04]], false), 0.01, 0, -0.01);
  lampFront(s, rrect(0.74, 0.72, 0.42, 0.22, 0.07), () => { for (const x of [0.85, 1.03]) { s.fill(circ(x, 0.83, 0.08), { c: '#b9c1c6', p: 0, g: 1, h: 0.7 }); s.fill(circ(x, 0.83, 0.055), { c: '#7f8a91', p: 0, g: 1, h: 1 }); } });
  // trasera: luna alta, rejillas y pilotos verticales
  [rx, ry, rw, rh] = REG.rear; s.view(0, (rh - 2 * M) / (W / 2), (rw - 2 * M) / H, 0, rx + M, ry + M, REG.rear); s.fill(rect(-1, -1, 4, 5), { ...base, d: 'rgb(70,70,70)' });
  const bw = rrect(-2, 1.75, 2.95, 0.85, 0.08); s.line(bw, 0.04, RUB); s.fill(bw, { ...GLASS, c: '#12181a' });
  seam(s, rrect(-1, 0.72, 1.9, 0.92, 0.04), 0.012, 0, -0.012); for (let i = 0; i < 7; i++) s.fill(rect(0, 1.12 + i * 0.06, 0.72, 0.032), { c: 'rgba(0,0,0,0.62)' });
  s.fill(rect(-1, 0, 4, 0.42), { c: '#212326', p: 0, g: 0.25 });
  for (const [y, c, t] of [[0.78, '#a81a14', 1], [0.98, '#a96a2a', 0], [1.18, '#c8ccce', 0], [1.38, '#7a1210', 0.6]]) { s.fill(circ(1.1, y, 0.088), { c: '#101113', p: 0, g: 0.4 }); s.fill(circ(1.1, y, 0.074), { c, p: 0, g: 1, t }); }
  s.fill(rrect(-0.3, S.plate[1] - 0.07, 0.6, 0.14, 0.01), { c: '#141517', p: 0, g: 0.3 });
  // puerta doble de vidrio, en el hueco de la vista de planta
  [rx, ry, rw, rh] = REG.top; s.view((rw - 2 * M) / L, 0, 0, (rh - 2 * M) / (W / 2), rx + M, ry + M, REG.top); s.fill(rect(-1, -1, L + 2, 4), base);
  const u = (z) => z, v = (y) => (1 - y / 2.5) * W / 2, [a, b] = DOOR; s.fill(rect(a - 0.1, 0, b - a + 0.2, 2), { c: '#121416', p: 0, g: 0.5 });
  for (const k of [0, 1]) { const z = mix(a, b, k / 2) + 0.05; s.fill(rect(u(z), v(2.36), (b - a) / 2 - 0.1, v(0.22) - v(2.36)), { ...GLASS, c: lin(s, 0, v(2.36), 0, v(0.22), [[0, '#2a3336'], [0.45, '#475357'], [1, '#101416']]) }); s.fill(rect(k ? z + 0.03 : z + (b - a) / 2 - 0.17, v(1.5), 0.035, v(0.9) - v(1.5)), { c: '#c9a227', p: 0, g: 0.6 }); }
  drawWheel(s, S);
}

// ---------------------------------------------------------------- geometría
// normales suavizadas entre caras que forman poco ángulo (las aristas vivas se conservan)
function creaseNormals(g, cos = 0.55) {
  const p = g.attributes.position.array, nf = p.length / 9, F = new Float32Array(nf * 3), U = new Float32Array(nf * 3), at = new Map(), out = new Float32Array(p.length);
  const key = (i) => `${Math.round(p[i * 3] * 1000)},${Math.round(p[i * 3 + 1] * 1000)},${Math.round(p[i * 3 + 2] * 1000)}`;
  for (let f = 0; f < nf; f++) {
    const q = f * 9, ax = p[q + 3] - p[q], ay = p[q + 4] - p[q + 1], az = p[q + 5] - p[q + 2], bx = p[q + 6] - p[q], by = p[q + 7] - p[q + 1], bz = p[q + 8] - p[q + 2];
    const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx], l = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) { F[f * 3 + k] = n[k]; U[f * 3 + k] = n[k] / l; const s = key(f * 3 + k); if (!at.has(s)) at.set(s, []); at.get(s).push(f); }
  }
  for (let i = 0; i < p.length / 3; i++) {
    const f = (i / 3 | 0) * 3; let x = 0, y = 0, z = 0;
    for (const o of at.get(key(i))) { const h = o * 3; if (U[f] * U[h] + U[f + 1] * U[h + 1] + U[f + 2] * U[h + 2] < cos) continue; x += F[h]; y += F[h + 1]; z += F[h + 2]; }
    const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
// lista de triángulos sueltos con uv
class Soup {
  constructor() { this.p = []; this.u = []; }
  tri(a, b, c, ua, ub = ua, uc = ua) { this.p.push(...a, ...b, ...c); this.u.push(...ua, ...ub, ...uc); }
  quad(a, b, c, d, u) { this.tri(a, b, c, u); this.tri(a, c, d, u); }
  geo(part = 0) {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); return creaseNormals(g);
  }
}
// pieza suelta de color plano: toma una muestra de la lámina
export function piece(geo, name, part = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, [u, v] = swatch(name), a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { a[i * 2] = u; a[i * 2 + 1] = v; }
  if (!g.attributes.normal) g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); return g;
}

// secciones: extremos redondeados, bordes exactos de los pasos de rueda y quiebros de las lunas
function stations(S, lod) {
  const { L } = S, z = [], hard = (v) => z.push([v, 1]), soft = (v) => z.push([v, 0]);
  for (const d of [[0, 0.045, 0.14], [0, 0.03, 0.08, 0.16], [0, 0.02, 0.06, 0.12, 0.2]][lod]) { hard(d); hard(L - d); }
  const n = [4, 6, 10][lod];
  for (const za of S.axles) { const c = za + L / 2; for (let i = 0; i <= n; i++) hard(c + Math.cos(Math.PI * i / n) * S.Ra); hard(c - S.Ra - 0.012); hard(c + S.Ra + 0.012); }
  if (S.scr) for (const t of [S.scr[0], S.scr[1], S.bw[0], S.bw[1], S.tB - 0.05]) if (t > 0.03) soft(t * L);
  if (S.open) for (const t of S.open) { hard(t * L - 0.006); hard(t * L + 0.006); }
  z.sort((a, b) => a[0] - b[0]);
  const q = z.filter(([v, h], i) => h || !z.some(([w, k], j) => j !== i && k && Math.abs(w - v) < 0.045)).map(a => a[0]), out = [q[0]], gap = S.scr ? [9, 0.45, 0.17][lod] : 1;
  for (let i = 1; i < q.length; i++) { const m = Math.ceil((q[i] - q[i - 1]) / gap); for (let k = 1; k <= m; k++) out.push(mix(q[i - 1], q[i], k / m)); }
  return out;
}

const SIDE = [[0, 0.24, 0.6, 0.88, 1], [0, 0.24, 0.6, 0.88, 1], [0, 0.2, 0.42, 0.66, 0.88, 1]];
const CAP = [[0, 0.45, 0.7, 1], [0, 0.45, 0.58, 0.7, 1], [0, 0.22, 0.45, 0.54, 0.62, 0.7, 0.85, 1]];
// media sección en t: de los bajos al centro del techo
function contour(S, t, yb, lod) {
  if (S.style === 'bus') { const w = S.hw(t), e = 1 - smooth(0, 0.02, Math.min(t, 1 - t)); return [[w - 0.03, yb], [w, Math.max(yb + 0.02, 0.62)], [w, 1.2], [w - 0.01, 2.6], [w - 0.06, 2.88 - e * 0.05], [w - 0.3, 3.04 - e * 0.1], [0, 3.07 - e * 0.1]]; }
  const w = S.hw(t), yT = S.top(t), yB = Math.min(S.belt(t), yT - 0.03), out = [];
  for (const a of SIDE[lod]) { const y = mix(yb, yB, a); out.push([w - 0.055 * Math.pow(clamp((0.5 - y) / 0.3), 1.6) - 0.03 * clamp((y - 0.6) / Math.max(0.05, yB - 0.6)) ** 2, y]); }
  const y0 = yB + 0.012, g = S.bwRear && t < 0.3 ? 1 : smooth(0.08, 0.26, yT - yB), wb = S.hw(t) - 0.042, crown = 0.018;
  for (const u of CAP[lod]) {
    const hx = wb * (1 - u), hy = y0 + (yT - y0) * (1 - (1 - u) ** 3);
    let cx, cy; const ye = Math.max(y0, yT - 0.1), xe = S.xg(t, ye), xt = S.xg(t, yT) - 0.11;
    if (u <= 0.45) { cy = mix(y0, ye, u / 0.45); cx = S.xg(t, cy); } else if (u <= 0.7) { const a = (u - 0.45) / 0.25 * Math.PI / 2; cx = xt + (xe - xt) * Math.cos(a); cy = ye + (yT - 0.006 - ye) * Math.sin(a); } else { const k = (u - 0.7) / 0.3; cx = xt * (1 - k); cy = yT - 0.006 + crown * (1 - (1 - k) ** 2); }
    out.push([mix(hx, cx, g), mix(hy, cy, g)]);
  }
  if (S.open && t > S.open[0] && t < S.open[1]) CAP[lod].forEach((u, i) => { if (!i) return; const x = S.W / 2 - 0.16; out[SIDE[lod].length + i] = i === 1 ? [x, yT] : [(x - 0.01) * (1 - (u - CAP[lod][2]) / (1 - CAP[lod][2])), 0.4]; });
  return out;
}
// relieve longitudinal: paragolpes salientes, morro y portón retranqueados, planta abombada
function bulge(S, x, y, z) {
  const f = (1 - clamp((S.L - z) / 0.75)) ** 2, r = (1 - clamp(z / 0.6)) ** 2, q = (x / (S.W / 2)) ** 2;
  if (S.style === 'bus') return z - f * (0.07 * q + 0.1 * smooth(1.3, 3, y)) + r * 0.05 * q;
  const b = Math.min(S.lampR[1] - 0.05, S.plate[1] - 0.1), h = S.lampF[2];
  return z - f * (0.06 * smooth(S.sill + 0.24, S.sill, y) + 0.085 * smooth(S.plate[0] + 0.07, h + 0.05, y) + 0.12 * q) + r * (0.05 * smooth(S.sill + 0.24, S.sill, y) + (S.van ? 0.03 : 0.055) * smooth(b - 0.05, b + 0.05, y) + (S.van ? 0.03 : 0.08) * q);
}

// lod: 0 aparcados, 1 tráfico, 2 coche conducido
export function carBody(style, lod = 2) {
  const S = shape(style), { L, W, axles, R, Ra, sill } = S, zs = stations(S, lod), b = new Soup(), bus = S.style === 'bus', nArch = [4, 6, 10][lod];
  const secs = zs.map(z => {
    const t = z / L; let yb = sill + 0.05 * (1 - smooth(0, 0.35, Math.min(z, L - z)));
    for (const za of axles) { // arco poligonal, el mismo que sigue el forro
      const d = (z - za - L / 2) / Ra; if (Math.abs(d) > 1 + 1e-6) continue;
      const st = Math.PI / nArch, k = Math.min(nArch - 1, Math.floor(Math.acos(clamp(d, -1, 1)) / st + 1e-6)), c0 = Math.cos(k * st), c1 = Math.cos((k + 1) * st);
      yb = R + Ra * mix(Math.sin(k * st), Math.sin((k + 1) * st), clamp((c0 - d) / (c0 - c1)));
    }
    return { t, z, h: contour(S, t, yb, lod) };
  });
  const V = (q, j, s) => { const [x, y] = q.h[j]; return [x * s, y, bulge(S, x, y, q.z) - L / 2]; };
  const tri = (A, B, C, zt, u = 0) => { // elige la vista según hacia dónde mira la cara
    const [a, c, d] = [A, B, C].map(o => o.v), ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx), l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    const y = Math.max(a[1], c[1], d[1]), low = bus || y < S.belt(zt) + 0.06, end = Math.min(zt, 1 - zt) * L < (low ? 0.25 : 0.5);
    const pane = !bus && u >= 0.45 && ((zt > S.scr[0] && zt < S.scr[1] + 0.02) || (!S.bwRear && zt > S.bw[0] - 0.02 && zt < S.bw[1])); // lunas inclinadas: siempre en planta
    let view = !pane && (nx >= ny || (bus && y < 2.5)) ? 'side' : 'top';
    if (end && nz > 0.52 * l && nz >= ny && (zt < 0.5 ? low || S.bwRear : low)) view = zt < 0.5 ? 'rear' : 'front';
    if (S.open && Math.min(a[1], c[1], d[1]) < 0.7 && Math.max(Math.abs(a[0]), Math.abs(c[0]), Math.abs(d[0])) < W / 2 - 0.15 && zt > S.open[0] - 0.01 && zt < S.open[1] + 0.01 && view !== 'top') { b.tri(a, c, d, swatch('plastico')); return; }
    const uv = (o) => bus && view === 'top' ? swatch('pintura') : uvOf(S, view, o.v[0], o.v[1], o.t);
    b.tri(a, c, d, uv(A), uv(B), uv(C));
  };
  const K = secs[0].h.length, N = secs.length;
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < K - 1; j++) for (const s of [1, -1]) {
    const q = secs[i], r = secs[i + 1], P = (o, k) => ({ v: V(o, k, s), t: o.t }), A = P(q, j), B = P(q, j + 1), C = P(r, j), D = P(r, j + 1), zt = (q.t + r.t) / 2, u = CAP[lod][j - SIDE[lod].length] || 0;
    if (s > 0) { tri(A, B, C, zt, u); tri(B, D, C, zt, u); } else { tri(A, C, B, zt, u); tri(B, C, D, zt, u); }
  }
  // tapas del morro y la zaga, abombadas por el centro
  for (const [q, f] of [[secs[0], -1], [secs[N - 1], 1]]) for (let j = 0; j < K - 1; j++) for (const s of [1, -1]) {
    const mid = (k) => ({ v: [0, q.h[k][1], bulge(S, 0, q.h[k][1], q.z) - L / 2], t: q.t }), E = (k) => ({ v: V(q, k, s), t: q.t });
    const A = E(j), B = E(j + 1), C = mid(j), D = mid(j + 1); if (s * f > 0) { tri(A, B, C, q.t); tri(B, D, C, q.t); } else { tri(A, C, B, q.t); tri(B, C, D, q.t); }
  }
  const body = b.geo(), dark = new Soup(), u0 = swatch('negro');
  const edge = (z, y) => contour(S, (z + L / 2) / L, y, lod)[0][0] - 0.003; // borde de la chapa en el paso de rueda
  // forro de los pasos de rueda, con su pared interior, y bajos
  const xi = W / 2 - 0.3, n = nArch, yU = sill + 0.015;
  for (const za of axles) for (const s of [1, -1]) for (let i = -1; i <= n; i++) {
    const p = (k, x) => { const a = Math.PI * clamp(k, 0, n) / n, y = R + Math.sin(a) * Ra, z = za + Math.cos(a) * Ra, low = k < 0 || k > n; const Y = low ? yU : y, e = edge(z, Y); return x ? [x * s, Y, z] : [e * s, Y, bulge(S, e, Y, z + L / 2) - L / 2]; }, [a, c, d, e] = [p(i, xi), p(i), p(i + 1), p(i + 1, xi)], m = [xi * s, yU, za];
    if (s < 0) { dark.quad(a, c, d, e, u0); dark.tri(m, a, e, u0); } else { dark.quad(a, e, d, c, u0); dark.tri(m, e, a, u0); }
  }
  const zb = [-L / 2 + 0.12, axles[1] - Ra, axles[1] + Ra, axles[0] - Ra, axles[0] + Ra, L / 2 - 0.14];
  for (let i = 0; i < 5; i++) { const x = i % 2 ? xi : W / 2 - 0.08; dark.quad([-x, yU, zb[i]], [x, yU, zb[i]], [x, yU, zb[i + 1]], [-x, yU, zb[i + 1]], u0); }
  return { parts: [body, dark.geo()], S };
}

// matrículas (parte 1: la variante la elige el sombreador) y sombra de contacto (parte 2)
export function plates(S, lod, own = false) {
  const face = (y, f) => { // z de la tapa en el eje del coche, siguiendo sus filas de vértices
    const h = contour(S, f > 0 ? 1 : 0, S.sill + 0.05, lod).map(p => p[1]), g = (v) => bulge(S, 0, v, f > 0 ? S.L : 0) - S.L / 2; let j = 0; while (j < h.length - 2 && h[j + 1] < y) j++;
    return mix(g(h[j]), g(h[j + 1]), clamp((y - h[j]) / (h[j + 1] - h[j])));
  };
  const b = new Soup(), [u0, v0, u1, v1] = own ? [0, 0, 1, 1] : plateUV, w = 0.26, h = 0.055;
  for (const f of [1, -1]) {
    const y = S.plate[f > 0 ? 0 : 1], z = (o) => face(y + o, f) + f * 0.012, a = [-w * f, y - h, z(-h)], c = [w * f, y - h, z(-h)], d = [w * f, y + h, z(h)], e = [-w * f, y + h, z(h)];
    b.tri(a, c, d, [u0, v1], [u1, v1], [u1, v0]); b.tri(a, d, e, [u0, v1], [u1, v0], [u0, v0]);
  }
  return b.geo(1);
}
export function contact(S) {
  const b = new Soup(), x = S.W / 2 + 0.35, z = S.L / 2 + 0.35;
  b.tri([-x, 0.02, -z], [-x, 0.02, z], [x, 0.02, z], [-1, -1], [-1, 1], [1, 1]); b.tri([-x, 0.02, -z], [x, 0.02, z], [x, 0.02, -z], [-1, -1], [1, 1], [1, -1]); return b.geo(2);
}
// rueda dibujada: banda de rodadura y cara exterior con la vista de frente de la lámina
export function flatWheel(S, x, z, lod, w = 0.2) {
  const b = new Soup(), n = [13, 20][lod], s = Math.sign(x), R = S.R, [rx, ry, rw, rh] = REG.wheel, k = rw / 2 - 3;
  const rings = lod ? [[1, -w / 2], [1, w / 2 - 0.03], [0.93, w / 2], [0.68, w / 2 + 0.004], [0.62, w / 2 - 0.03], [0, w / 2 - 0.012]] : [[1, -w / 2], [1, w / 2 - 0.022], [0, w / 2 + 0.004]];
  const P = (i, j) => { const [r, o] = rings[j], a = i / n * Math.PI * 2 + 0.11; return { v: [x + s * o, R + Math.sin(a) * r * R, z + Math.cos(a) * r * R], u: j ? [(rx + rw / 2 + Math.cos(a) * r * k * s) / TW, (ry + rh / 2 - Math.sin(a) * r * k) / TH] : swatch('goma') }; };
  for (let i = 0; i < n; i++) for (let j = 0; j < rings.length - 1; j++) {
    const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1); if (!j) C.u = D.u = A.u;
    const t = (a, c, d) => s < 0 ? b.tri(a.v, c.v, d.v, a.u, c.u, d.u) : b.tri(a.v, d.v, c.v, a.u, d.u, c.u); t(A, B, C); if (rings[j + 1][0]) t(A, C, D);
  }
  return b.geo();
}
// rueda del coche conducido: centrada en su eje, con los radios de la lámina en relieve sobre el fondo de la llanta
export function deepWheel(S, side, w = 0.21) {
  const b = new Soup(), R = S.R, [rx, ry, rw, rh] = REG.wheel, k = rw / 2 - 3, sp = SPOKES[S.rim], cols = [], o = w / 2;
  if (sp) { const [n] = sp, g = n === 5 ? 4 : 1; for (let i = 0; i < n; i++) { cols.push([i, -1, 0], [i, 1, 0]); for (let q = 0; q <= g; q++) cols.push([i, 1, 1, q / g]); } } else for (let i = 0; i < 32; i++) cols.push([i / 32 * Math.PI * 2]);
  const rings = [[0.8, -o], [0.97, -o + 0.004], [1, -o + 0.03], [1, o - 0.03], [0.95, o - 0.006], [0.8, o], [0.665, o - 0.005], [0.63, o - 0.016], [0.6, o - 0.03, 1], [0.19, o - 0.032, 1], [0, o - 0.018]];
  const ang = (c, r) => {
    if (!sp) return c[0]; const [n, w0, w1] = sp, st = Math.PI * 2 / n, q = clamp(r, 0.19, 0.6), h = Math.asin(mix(w0, w1, (q - 0.1) / 0.55) / q), a = c[0] * st - Math.PI / 2;
    return c[2] ? a + mix(h + 0.02, st - h - 0.02, c[3]) : a + c[1] * h;
  };
  const P = (c, j) => { const [r, x, dish] = rings[j], a = ang(c, r), z = Math.cos(a) * r, y = Math.sin(a) * r; return { v: [side * (dish && c[2] ? x - 0.055 : x), -y * R, z * R], u: j < 3 ? swatch('goma') : [(rx + rw / 2 + z * k) / TW, (ry + rh / 2 + y * k) / TH] }; };
  for (let i = 0; i < cols.length; i++) for (let j = 0; j < rings.length - 1; j++) {
    const c = cols[i], d = cols[(i + 1) % cols.length], A = P(c, j), B = P(d, j), C = P(d, j + 1), D = P(c, j + 1);
    const t = (p, q, m) => side > 0 ? b.tri(p.v, q.v, m.v, p.u, q.u, m.u) : b.tri(p.v, m.v, q.v, p.u, m.u, q.u); if (j < 3) B.u = C.u = D.u = A.u; t(A, B, C); if (rings[j + 1][0]) t(A, C, D);
  }
  return b.geo();
}
// puerta del autobús: panel pegado al costado derecho
export function busDoor(z) {
  const S = SHAPES.bus, b = new Soup(), x = -S.W / 2 - 0.012, w = 0.65, [a, c] = DOOR, u = (q) => uvOf(S, 'top', 0, 0, q / S.L)[0], v0 = uvOf(S, 'top', 0, 0, 0)[1], v1 = uvOf(S, 'top', S.W / 2, 0, 0)[1];
  b.tri([x, 0.36, z + w], [x, 2.8, z + w], [x, 2.8, z - w], [u(a), v1], [u(a), v0], [u(c), v0]); b.tri([x, 0.36, z + w], [x, 2.8, z - w], [x, 0.36, z - w], [u(a), v1], [u(c), v0], [u(c), v1]); return b.geo();
}

// retrovisores en la base del pilar A: carcasa pintada y espejo
function mirrors(S, lod) {
  const z = S.scr[1] * S.L - S.L / 2 - 0.2, y = S.belt(S.scr[1]) + 0.095, x = S.W / 2 + 0.045, out = [];
  for (const s of [-1, 1]) {
    const g = lod > 1 ? new RoundedBoxGeometry(0.2, 0.135, 0.12, 1, 0.045) : new THREE.BoxGeometry(0.19, 0.13, 0.1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = p.getZ(i) > 0 ? 0.68 : 1; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) - s * p.getX(i) * 0.25); }
    out.push(piece(creaseNormals(g.index ? g.toNonIndexed() : g, -0.2).translate(x * s, y, z), 'pintura'));
    out.push(piece(new THREE.PlaneGeometry(0.155, 0.1).rotateY(Math.PI + s * 0.245).translate(x * s, y, z - (lod > 1 ? 0.063 : 0.053)), 'cromo'));
    if (lod > 1) out.push(piece(new THREE.BoxGeometry(0.12, 0.035, 0.06).translate((x - 0.1) * s, y - 0.06, z + 0.02), 'plastico'));
  }
  return out;
}
// piezas en relieve del coche conducido
function details(S) {
  const { L, W } = S, X = (t) => t * L - L / 2, out = [], add = (g, n) => out.push(piece(g, n));
  const handle = (z) => { const t = (z + L / 2) / L, y = S.belt(t) - 0.14 - 0.03 * smooth(0.5, 1, t); for (const s of [-1, 1]) add(creaseNormals(new THREE.BoxGeometry(0.03, 0.028, 0.2).toNonIndexed(), -0.2).translate(s * (W / 2 - 0.004), y, z), 'pintura'); };
  handle(X(S.tB) + 0.16); if (S.van) handle(X(0.39)); else if (!S.two) handle(S.axles[1] + 0.33);
  if (S.style === 'suv') for (const s of [-1, 1]) { // barras del techo, pegadas a su curva
    const g = new THREE.BoxGeometry(0.03, 0.028, 1.5, 1, 1, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + X(0.34), t = z / L + 0.5; p.setXYZ(i, p.getX(i) + s * (S.xg(t, S.top(t)) - 0.12), p.getY(i) + S.top(t) + 0.012, z); }
    add(g, 'cromo');
  }
  return out;
}
// interior del descapotable: marco del parabrisas, asientos, reposacabezas y volante
function cabrioKit(S) {
  const { L } = S, X = (t) => t * L - L / 2, out = [], add = (g, n) => out.push(piece(g, n)), [t0, t1] = S.scr, y0 = S.top(t1) - 0.01, y1 = S.roof - 0.02, z0 = X(t1), z1 = X(t0) + 0.1, w0 = 0.72, w1 = 0.58;
  const bar = (a, b, r) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const s of [-1, 1]) add(bar(V(s * w0, y0, z0), V(s * w1, y1, z1), 0.026), 'pintura');
  add(bar(V(-w1 - 0.02, y1, z1), V(w1 + 0.02, y1, z1), 0.026), 'pintura');
  for (const s of [-1, 1]) {
    for (const [x, y, z, w, h, d, r] of [[0.36, 0.84, X(0.43), 0.48, 0.62, 0.13, 0.05], [0.36, 1.2, X(0.42), 0.25, 0.15, 0.08, 0.035], [0.36, 0.5, X(0.49), 0.5, 0.17, 0.5, 0.06], [0.33, 0.78, X(0.305), 0.52, 0.48, 0.13, 0.05], [0.33, 0.5, X(0.35), 0.52, 0.17, 0.36, 0.06]]) add((y > 0.6 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d)).rotateX(-0.12).translate(x * s, y, z), 'cuero');
  }
  add(new THREE.TorusGeometry(0.17, 0.014, 4, 14).rotateX(0.35).translate(0.36, 0.93, X(0.585)), 'plastico');
  add(new THREE.BoxGeometry(1.42, 0.2, 0.26).translate(0, 0.875, X(0.64)), 'plastico');
  add(new THREE.BoxGeometry(0.2, 0.055, 0.03).translate(0, y1 - 0.06, z1 + 0.02), 'plastico');
  return out;
}
export function screenPane(S) { // luna del descapotable, suelta porque es transparente
  const y0 = S.top(S.scr[1]) - 0.01, z0 = S.scr[1] * S.L - S.L / 2, z1 = S.scr[0] * S.L - S.L / 2 + 0.1, f = new Soup();
  f.quad([-0.72, y0, z0], [0.72, y0, z0], [0.58, S.roof - 0.02, z1], [-0.58, S.roof - 0.02, z1], swatch('cristal')); return f.geo();
}
// modelo completo en una sola malla. lod 0 y 1: con ruedas dibujadas, matrículas y sombra de contacto;
// lod 2: solo la carrocería con sus accesorios (las ruedas giran aparte)
export function carModel(style, lod) {
  const { parts, S } = carBody(style, lod), bus = style === 'bus';
  if (!bus) parts.push(...mirrors(S, lod));
  if (lod > 1) parts.push(...details(S)); if (S.open) parts.push(...cabrioKit(S));
  if (bus) {
    for (const z of [S.L / 2 - 1.05, -0.4]) parts.push(busDoor(z));
    parts.push(piece(new RoundedBoxGeometry(1.5, 0.24, 3.2, 1, 0.07).translate(0, 3.17, -1.5), 'pintura'));
    for (const s of [-1, 1]) parts.push(piece(new RoundedBoxGeometry(0.12, 0.42, 0.24, 1, 0.04).translate(s * (S.W / 2 + 0.22), 2.3, S.L / 2 + 0.02), 'plastico'), piece(new THREE.BoxGeometry(0.4, 0.035, 0.05).translate(s * (S.W / 2 + 0.06), 2.53, S.L / 2 - 0.04), 'plastico'));
  }
  if (lod < 2) {
    for (const z of S.axles) for (const s of [-1, 1]) parts.push(flatWheel(S, s * (S.W / 2 - (bus ? 0.17 : 0.125)), z, lod, bus ? 0.3 : 0.2));
    parts.push(plates(S, lod), contact(S));
  }
  return mergeGeometries(parts);
}

// ---------------------------------------------------------------- material
// mode: 'quieto' (aparcados, luces apagadas), 'trafico' y 'suelto' (luces según la hora) o un objeto { head, tail } de colores (coche conducido)
export function carShader(m, style, mode) {
  const tx = carTexture(style), inst = typeof mode === 'string';
  m.defines = { ...m.defines, USE_UV: '' }; m.shadowSide = THREE.DoubleSide; // la malla no es cerrada por los pasos de rueda
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uCar: { value: tx.map }, uMk: { value: tx.mask }, uNight: G.uNight, uWet: G.uWet }, inst ? null : { uHeadC: mode.head, uTailC: mode.tail });
    const rnd = mode === 'trafico' ? 'aRnd' : mode === 'quieto' ? 'fract(sin(dot(floor(instanceMatrix[3].xz*4.0), vec2(12.9898, 78.233)))*43758.5453)' : '0.2';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float aPart; ${mode === 'trafico' ? 'attribute float aRnd;' : ''} varying vec3 vCar;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vCar = vec3(aPart, ${rnd}, 0.0); ${inst ? `if (aPart > 0.5 && aPart < 1.5) vUv.y += floor(vCar.y * ${PL.n}.0) * ${PLATE_STEP.toFixed(6)};` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vCar.z = position.y;
        if (aPart > 1.5) { float dv = length(mvPosition.xyz); vCar.z = 1.0 - smoothstep(60.0, 150.0, dv); mvPosition.xyz *= 1.0 - (0.04 + dv * 0.002) / dv; gl_Position = projectionMatrix * mvPosition; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uCar, uMk; uniform float uNight, uWet; varying vec3 vCar; vec4 kC; float kP, kD; ${inst ? '' : 'uniform vec3 uHeadC, uTailC;'}`)
      // sombra de contacto: mancha rectangular difuminada bajo el coche
      .replace('#include <clipping_planes_fragment>', `if (vCar.x > 1.5) { vec2 q = smoothstep(vec2(1.0), vec2(0.5, 0.72), abs(vUv)); gl_FragColor = vec4(0.0, 0.0, 0.0, q.x * q.y * 0.62 * vCar.z); return; }
        #include <clipping_planes_fragment>`)
      .replace('#include <color_fragment>', `vec4 tC = texture2D(uCar, vUv); kC = texture2D(uMk, vUv); kP = tC.a;
        vec3 pc = diffuseColor.rgb;
        #ifdef USE_COLOR
          pc *= vColor.rgb;
        #endif
        // en los bordes se descuenta la parte de chapa del téxel mezclado: así no asoma un filete claro
        diffuseColor.rgb = pc * mix(vec3(1.0), min(tC.rgb * 1.33, vec3(1.25)), smoothstep(0.9, 1.0, kP)) * kP + max(tC.rgb - kP * 0.75, vec3(0.0)) * (1.0 - smoothstep(0.96, 1.0, kP));
        kD = clamp(kC.a * (0.25 + 0.65 * vCar.y * vCar.y) * (1.0 - 0.6 * uWet), 0.0, 0.6) * (kC.b > 0.8 ? 0.45 : 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.26, 0.21), kD); diffuseColor.a = 1.0;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(0.9, 0.05, kC.b), roughness, kP); roughnessFactor = mix(roughnessFactor, 0.9, kD);`)
      .replace('#include <metalnessmap_fragment>', `float lumP = max(pc.r, max(pc.g, pc.b)), metalnessFactor = metalness * kP * (1.0 - smoothstep(0.45, 0.7, lumP)) * (1.0 - kD);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        float gl = smoothstep(0.88, 0.98, kC.b) * (1.0 - kP); material.specularColor = mix(material.specularColor, vec3(0.085), gl);
        #ifdef USE_CLEARCOAT
          material.specularColor *= 1.0 - 0.7 * kP; // el brillo lo pone el barniz
        #endif
        #ifdef USE_CLEARCOAT
          material.clearcoat *= mix(kC.b * kC.b, 1.0, kP) * (1.0 - kD);
        #endif`)
      .replace('#include <emissivemap_fragment>', mode === 'quieto' ? '' : inst
        ? 'totalEmissiveRadiance = (kC.r * vec3(1.0, 0.95, 0.85) * uNight * 2.6 + kC.g * kC.g * vec3(1.0, 0.05, 0.03) * (0.12 + uNight * 1.7)) * (1.0 - kP);'
        : 'totalEmissiveRadiance = (kC.r * uHeadC + kC.g * kC.g * uTailC) * (1.0 - kP);');
  };
  m.customProgramCacheKey = () => `coche4-${inst ? mode : 'propio'}`;
  return m;
}
export { shape as carShape };

// ---------------------------------------------------------------- modelos de Blender
// tools/blender/coches.py exporta coche_<tipo>.glb (piezas cuerpo, rueda y lejos; cada vértice lleva el número de su
// material) y coche_<tipo>.jpg (R, G relieve; B juntas y oclusión). Si algo falla al cargar se sigue con lo de arriba.
const KIT_OF = { hatch: 'util', sedan: 'berlina', suv: 'todo', familiar: 'familiar', van: 'furgoneta', furgon: 'furgon', moto: 'moto', bike: 'bici' };
const KITS = new Map();
let kitsP = null;
/** Descarga los coches modelados; hay que esperarla antes de crear World y Traffic. Nunca rechaza. */
export function preloadCars(base = document.baseURI) {
  return kitsP ||= Promise.all(Object.entries(KIT_OF).map(async ([style, id]) => {
    try {
      const [g, tex] = await Promise.all([new GLTFLoader().loadAsync(new URL(`assets/models/coche_${id}.glb`, base).href), modelTexture(`coche_${id}.jpg`, false)]);
      const part = {}; g.scene.traverse(o => { if (o.isMesh) part[o.name] = o; });
      const K = JSON.parse(part.cuerpo.userData.medidas), geo = (n) => { const q = part[n].geometry; q.setAttribute('aMat', q.attributes._mat); q.deleteAttribute('_mat'); return withAxle(q, 0); };
      const body = geo('cuerpo'), wheel = K.dos ? null : geo('rueda'), far = geo('lejos'), mark = (q) => { // ruedas del modelo lejano: su eje, para que giren
        const a = q.attributes.aEje, p = q.attributes.position, m = q.attributes.aMat; for (let i = 0; i < a.count; i++) if (m.getX(i) === 15 || m.getX(i) === 16 || m.getX(i) === 22) a.setX(i, p.getZ(i) > 0 ? K.ejes[0] : K.ejes[1]); return q; };
      if (K.dos) { KITS.set(style, { ...K, style, tex, near: mergeGeometries([kitContact(K), mark(body)]), far: mergeGeometries([kitContact(K), mark(far)]) }); return; }
      const wheels = K.ejes.flatMap(z => [-1, 1].map(s => { const q = placed(wheel, s, s * K.via, K.R, z); return withAxle(q, z); }));
      KITS.set(style, { ...K, style, tex, body, wheel: [wheel, placed(wheel, -1, 0, 0, 0)], near: mergeGeometries([kitContact(K), ...wheels, body]), far: mergeGeometries([kitContact(K), mark(far)]) });
    } catch (e) { console.warn('coche', id, e.message); }
  })).then(() => KITS.size);
}
export const carKit = (style) => KITS.get(style);
function withAxle(g, z) { g.setAttribute('aEje', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(z), 1)); return g; }
function placed(g, s, x, y, z) { // copia movida; s = -1 la refleja al otro costado
  g = g.clone(); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) * s + x, p.getY(i) + y, p.getZ(i) + z); n.setX(i, n.getX(i) * s); }
  if (s < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } return g;
}
function kitContact(K) {
  const b = K.dos ? 0.12 : 0.35, x = K.W / 2 + b, z = K.L / 2 + b, g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
  const f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f([-x, 0.02, -z, -x, 0.02, z, x, 0.02, z, x, 0.02, -z], 3)); g.setAttribute('normal', f([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', f([-1, -1, -1, 1, 1, 1, 1, -1], 2)); g.setAttribute('aMat', f([19, 19, 19, 19], 1)); return withAxle(g, 0);
}
// copia que comparte los búferes: cada malla instanciada lleva sus propios atributos por coche
export function shareGeo(g) { const q = new THREE.BufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.boundingSphere = g.boundingSphere; return q; }

let plateTex = null;
function plateAtlas() {
  if (plateTex) return plateTex; const c = document.createElement('canvas'), w = 256, h = 54, r = mulb(1983), q = () => LET[Math.floor(r() * LET.length)]; c.width = w; c.height = h * 16; const x = c.getContext('2d');
  for (let i = 0; i < 16; i++) { x.save(); x.beginPath(); x.rect(0, i * h, w, h); x.clip(); x.translate(0, i * h); drawPlate(x, w, h, `${String(Math.floor(r() * 10000)).padStart(4, '0')} ${'BCDFGHJKLM'[Math.floor(r() * 10)]}${q()}${q()}`); x.restore(); }
  plateTex = new THREE.CanvasTexture(c); plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.flipY = false; plateTex.anisotropy = 8; return plateTex;
}
// materiales por número (mismo orden que en coches.py): r, g, b (lineal), rugosidad | metal, faro, piloto, clase
// clase: 0 opaco, 1 pintura, 2 cristal, 3 tulipa del faro, 4 matrícula, 5 sombra; 6 chaqueta, 7 pantalón y 8 casco: color según el conductor
const MATS = [
  [1, 1, 1, 0.3, 0, 0, 0, 1], [0.022, 0.022, 0.023, 0.62, 0, 0, 0, 0], [0.006, 0.006, 0.007, 0.12, 0, 0, 0, 0], [0.012, 0.012, 0.012, 0.75, 0, 0, 0, 0],
  [0.012, 0.018, 0.016, 0.03, 0, 0, 0, 2], [0.006, 0.008, 0.008, 0.03, 0, 0, 0, 2.5], [0.5, 0.55, 0.58, 0.03, 0, 0.003, 0, 3], [0.10, 0.11, 0.12, 0.04, 0, 1, 0, 0],
  [0.72, 0.75, 0.78, 0.2, 0, 0.85, 0, 0], [0.16, 0.004, 0.004, 0.06, 0, 0, 0.3, 0], [0.42, 0.012, 0.008, 0.08, 0, 0, 1, 0], [0.42, 0.13, 0.01, 0.08, 0, 0, 0, 0],
  [0.5, 0.5, 0.5, 0.1, 0, 0, 0, 0], [0.6, 0.61, 0.62, 0.16, 1, 0, 0, 0], [0.016, 0.016, 0.018, 0.92, 0, 0, 0, 0], [0.017, 0.017, 0.017, 0.84, 0, 0, 0, 0],
  [0.4, 0.41, 0.42, 0.3, 0.75, 0, 0, 0], [0.004, 0.004, 0.004, 0.95, 0, 0, 0, 0], [0.8, 0.8, 0.8, 0.4, 0, 0, 0, 4], [0, 0, 0, 1, 0, 0, 0, 5],
  [0.7, 0.72, 0.74, 0.03, 1, 0, 0, 0], [0.013, 0.013, 0.014, 0.6, 0, 0, 0, 0], [0.13, 0.125, 0.12, 0.42, 0.8, 0, 0, 0], [0.03, 0.03, 0.03, 0.5, 0, 0, 0, 0],
  [0.05, 0.055, 0.065, 0.85, 0, 0, 0, 6], [0.03, 0.04, 0.065, 0.9, 0, 0, 0, 7], [0.47, 0.27, 0.18, 0.55, 0, 0, 0, 0], [0.6, 0.6, 0.6, 0.18, 0, 0, 0, 8], [0.02, 0.02, 0.022, 0.6, 0, 0, 0, 0], [0.03, 0.018, 0.01, 0.8, 0, 0, 0, 0]];
const table = (k) => `vec4[${MATS.length}](${MATS.map(m => `vec4(${m.slice(k, k + 4).map(v => v.toFixed(4)).join(',')})`).join(',')})`;

/** Material de los coches de Blender. mode: como en carShader; en 'trafico' cada coche lleva aFx = (azar, giro de rueda, freno) */
export function kitShader(m, K, mode, plate = null) {
  const inst = typeof mode === 'string', fx = mode === 'trafico' ? 'aFx' : mode === 'quieto' ? 'vec3(fract(sin(dot(floor(instanceMatrix[3].xz*4.0), vec2(12.9898, 78.233)))*43758.5453), instanceMatrix[3].x, 0.0)' : 'vec3(0.2, 0.0, 0.0)';
  m.defines = { ...m.defines, USE_UV: '' }; m.side = THREE.DoubleSide; m.forceSinglePass = true; m.transparent = true; m.premultipliedAlpha = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uKit: { value: K.tex }, uPl: { value: plate || plateAtlas() }, uPn: { value: plate ? 1 : 16 }, uRw: { value: K.R }, uTint: { value: K.tinte }, uNight: G.uNight, uWet: G.uWet }, inst ? null : { uHeadC: mode.head, uTailC: mode.tail });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute float aMat, aEje; ${mode === 'trafico' ? 'attribute vec3 aFx;' : ''} uniform float uRw, uPn; varying vec3 vObj; varying vec2 vFx; flat varying vec4 vMc, vMp;
        const vec4 MC[${MATS.length}] = ${table(0)}; const vec4 MP[${MATS.length}] = ${table(4)};
        vec3 gira(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 fx = ${fx}; if (aEje != 0.0) objectNormal = gira(objectNormal, fx.y);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (aEje != 0.0) { vec3 cw = vec3(0.0, uRw, aEje); transformed = gira(transformed - cw, fx.y) + cw; }
        int mi = int(aMat + 0.5); vMc = MC[mi]; vMp = MP[mi]; vObj = position; vFx = fx.xz;
        if (vMp.w > 5.5) { // ropa y casco: cuatro colores corrientes de cada cosa, al azar de la instancia
          float h = fract(fx.x * 13.7 + vMp.w * 0.37) * 4.0; vec3 a = vMp.w < 6.5 ? vec3(0.025, 0.028, 0.034) : vMp.w < 7.5 ? vec3(0.03, 0.045, 0.085) : vec3(0.75), b = vMp.w < 6.5 ? vec3(0.05, 0.085, 0.16) : vMp.w < 7.5 ? vec3(0.02) : vec3(0.02);
          vec3 c = vMp.w < 6.5 ? vec3(0.42, 0.41, 0.39) : vMp.w < 7.5 ? vec3(0.2, 0.165, 0.12) : vec3(0.35, 0.36, 0.38), d = vMp.w < 6.5 ? vec3(0.32, 0.035, 0.03) : vMp.w < 7.5 ? vec3(0.09, 0.12, 0.18) : vec3(0.4, 0.03, 0.02);
          vMc.rgb = h < 1.0 ? a : h < 2.0 ? b : h < 3.0 ? c : d; }
        if (vMp.w == 4.0) vUv.y = (vUv.y * 0.98 + 0.01 + floor(fx.x * uPn * 0.999)) / uPn;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (vMp.w == 5.0) { float dv = length(mvPosition.xyz); vObj.x = 1.0 - smoothstep(60.0, 150.0, dv); mvPosition.xyz *= 1.0 - (0.04 + dv * 0.002) / dv; gl_Position = projectionMatrix * mvPosition; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uKit, uPl; uniform float uTint, uNight, uWet; varying vec3 vObj; varying vec2 vFx; flat varying vec4 vMc, vMp; vec3 kT; float kP, kD, kA; ${inst ? '' : 'uniform vec3 uHeadC, uTailC;'}
        float kh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float kn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(kh(i), kh(i + vec3(1,0,0)), f.x), mix(kh(i + vec3(0,1,0)), kh(i + vec3(1,1,0)), f.x), f.y), mix(mix(kh(i + vec3(0,0,1)), kh(i + vec3(1,0,1)), f.x), mix(kh(i + vec3(0,1,1)), kh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <clipping_planes_fragment>', `if (vMp.w == 5.0) { vec2 q = smoothstep(vec2(1.0), vec2(0.5, 0.72), abs(vUv)); gl_FragColor = vec4(0.0, 0.0, 0.0, q.x * q.y * 0.62 * vObj.x); return; }
        #include <clipping_planes_fragment>`)
      .replace('#include <color_fragment>', `kP = vMp.w == 1.0 && gl_FrontFacing ? 1.0 : 0.0; kA = 1.0; kT = texture2D(uKit, vUv).rgb;
        vec3 pc = diffuseColor.rgb;
        #ifdef USE_COLOR
          pc *= vColor.rgb;
        #endif
        vec3 kc = kP > 0.5 ? pc : vMc.rgb;
        if (!gl_FrontFacing && (vMp.w < 0.5 || vMp.w == 1.0 || vMp.w == 3.0) && uTint > 0.7001) kc = vec3(vMp.w == 1.0 ? 0.035 : 0.012); // forrado interior
        if (vMp.w == 4.0) { kc = gl_FrontFacing ? texture2D(uPl, vUv).rgb : vec3(0.02); kT = vec3(0.5, 0.5, 1.0); }
        kc *= kT.b;
        // polvo: sube desde los bajos, a manchas; también algo sobre lunas y techo
        float nz = kn(vObj * 5.0) * 0.55 + kn(vObj * 17.0) * 0.3 + kn(vObj * 61.0) * 0.15, su = vFx.x * vFx.x;
        kD = (1.0 - smoothstep(0.12, 0.5 + 0.55 * su, vObj.y)) * (0.16 + 0.5 * su) * smoothstep(0.2, 0.8, nz + 0.08) + 0.10 * su * smoothstep(0.35, 0.8, nz);
        if (vMp.x > 0.5 || vMp.y > 0.0 || vMp.z > 0.0) kD *= 0.4; kD = clamp(kD * (1.0 - 0.6 * uWet), 0.0, 0.75);
        kc = mix(kc, vec3(0.19, 0.155, 0.115) * (vMc.a > 0.8 ? 0.35 : 1.0), kD);
        if (vMp.w >= 2.0 && vMp.w < 4.0) { float far = smoothstep(35.0, 90.0, length(vViewPosition)); kA = vMp.w > 2.9 ? 0.10 : mix(vMp.w > 2.2 ? uTint : 0.36, 1.0, far); kA = max(kA, kD + 0.03 * nz); }
        diffuseColor = vec4(kc, 1.0);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kP > 0.5 ? roughness : vMc.a; roughnessFactor = mix(roughnessFactor, 0.9, kD);')
      .replace('#include <metalnessmap_fragment>', 'float lumP = max(pc.r, max(pc.g, pc.b)), metalnessFactor = (kP > 0.5 ? metalness * (1.0 - smoothstep(0.45, 0.7, lumP)) : vMp.x) * (1.0 - kD);')
      .replace('#include <normal_fragment_maps>', `vec3 kq = kT * 2.0 - 1.0; if (abs(kq.x) + abs(kq.y) > 0.012 && vMp.w != 4.0) {
          vec3 q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv); vec3 a = cross(q1, nonPerturbedNormal), b = cross(nonPerturbedNormal, q0);
          vec3 T = a * s0.x + b * s1.x, Bt = a * s0.y + b * s1.y; float dm = max(dot(T, T), dot(Bt, Bt)), sc = dm == 0.0 ? 0.0 : inversesqrt(dm);
          normal = normalize(-(T * kq.x + Bt * kq.y) * sc * faceDirection + normal * max(kq.z, 0.2)); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if (vMp.w >= 2.0 && vMp.w < 4.0) material.specularColor = vec3(0.045);
        #ifdef USE_CLEARCOAT
          material.specularColor *= 1.0 - 0.7 * kP; material.clearcoat *= kP * (1.0 - kD) * mix(0.3, 1.0, kT.b);
        #endif`)
      .replace('#include <emissivemap_fragment>', mode === 'quieto' ? '' : inst
        ? 'if (gl_FrontFacing) totalEmissiveRadiance = vMp.y * vec3(1.0, 0.95, 0.85) * (uNight * 2.8 + (vMp.y == 0.85 ? 0.9 : 0.0)) + vec3(1.0, 0.045, 0.03) * (vMp.z * uNight * 1.3 + (vMp.z > 0.9 ? vFx.y * 3.0 : vMp.z * vFx.y));'
        : 'if (gl_FrontFacing) totalEmissiveRadiance = vMp.y * uHeadC + vMp.z * vMp.z * uTailC;')
      .replace('vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', 'vec3 totalDiffuse = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * kA;')
      .replace('#include <opaque_fragment>', 'if (kA < 1.0) kA = clamp(kA + 0.9 * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 5.0), 0.0, 1.0); gl_FragColor = vec4(outgoingLight, kA);')
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => `coche5-${inst ? mode : 'propio'}`; return m;
}
/** Material de coche instanciado o suelto: barniz de verdad en los cercanos, corriente en los lejanos */
export function kitMaterial(K, mode, near) {
  const o = { color: 0xffffff, roughness: near ? 0.42 : 0.24, metalness: 0.45 };
  return kitShader(near ? new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: 0.03 }) : new THREE.MeshStandardMaterial(o), K, mode);
}

// Parche ceñido a los costados del modelo (rótulos, bandas): devuelve una geometría con los dos lados, a `sep` metros de la chapa.
export function skinPatch(style, zc, yc, w, h, sep = 0.006) {
  const K = KITS.get(style); if (!K) return null;
  const hit = new THREE.Mesh(K.body, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), D = new THREE.Vector3(), O = new THREE.Vector3(), parts = [];
  const n = Math.max(2, Math.round(w / 0.16)), m = Math.max(2, Math.round(h / 0.08));
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(w, h, n, m), P = g.attributes.position; let last = K.W / 2;
    for (let i = 0; i < P.count; i++) {
      const z = zc - s * P.getX(i), y = yc + P.getY(i); ray.set(O.set(s * (K.W / 2 + 0.3), y, z), D.set(-s, 0, 0));
      const r = ray.intersectObject(hit, false).find(q => Math.abs(q.point.x) > K.W / 2 - 0.22); if (r) last = Math.abs(r.point.x); P.setXYZ(i, s * (last + sep), y, z);
    }
    g.computeVertexNormals(); parts.push(g);
  }
  return mergeGeometries(parts);
}
