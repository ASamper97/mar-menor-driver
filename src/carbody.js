// Carrocería procedural, versión 2: proporciones de coches reales por estilo, planta con esquinas
// redondeadas, sección con hombro y caída del techo (tumblehome), pasos de rueda con forro oscuro,
// lunas opacas integradas y una textura de detalle (juntas de puertas, tiradores, calandra, faros
// y pilotos dibujados sobre la chapa). La textura lleva además un mapa de luces: R = faros, G = pilotos.
import * as THREE from 'three';

// perfil superior (altura del techo/capó) y línea de cintura, en función de t (0 = trasera, 1 = frontal)
const STYLE = {
  //       top: [t, h]                                                                                         belt: [t, h]
  hatch: { top: [[0, 0.98], [0.03, 1.12], [0.1, 1.37], [0.19, 1.46], [0.5, 1.47], [0.58, 1.42], [0.72, 1.03], [0.77, 0.98], [0.95, 0.9], [0.985, 0.85], [1, 0.79]],
           belt: [[0, 0.95], [0.3, 0.96], [0.72, 0.94], [1, 0.84]], rc: [0.24, 0.3], cab: [0.1, 0.68], tumble: 0.17 },
  sedan: { top: [[0, 0.93], [0.06, 1.0], [0.16, 1.03], [0.27, 1.38], [0.36, 1.45], [0.58, 1.45], [0.66, 1.38], [0.74, 1.04], [0.8, 0.98], [0.95, 0.88], [0.985, 0.83], [1, 0.77]],
           belt: [[0, 0.98], [0.2, 0.97], [0.74, 0.93], [1, 0.82]], rc: [0.26, 0.32], cab: [0.24, 0.72], tumble: 0.17 },
  coupe: { top: [[0, 0.86], [0.08, 0.92], [0.2, 1.0], [0.33, 1.24], [0.42, 1.29], [0.55, 1.28], [0.66, 1.06], [0.72, 0.92], [0.94, 0.78], [1, 0.62]],
           belt: [[0, 0.88], [0.25, 0.88], [0.7, 0.86], [1, 0.74]], rc: [0.26, 0.34], cab: [0.24, 0.7], tumble: 0.2 },
  suv:   { top: [[0, 1.1], [0.02, 1.3], [0.07, 1.66], [0.12, 1.71], [0.56, 1.72], [0.64, 1.62], [0.73, 1.24], [0.8, 1.17], [0.95, 1.1], [0.985, 1.05], [1, 0.98]],
           belt: [[0, 1.13], [0.4, 1.12], [0.74, 1.1], [1, 1.02]], rc: [0.22, 0.28], cab: [0.07, 0.72], tumble: 0.14 },
  van:   { top: [[0, 1.86], [0.02, 1.96], [0.72, 1.98], [0.8, 1.6], [0.86, 1.22], [0.96, 1.1], [1, 0.95]],
           belt: [[0, 1.12], [0.7, 1.12], [0.86, 1.1], [1, 1.02]], rc: [0.16, 0.28], cab: [0.08, 0.84], tumble: 0.08 },
  // familiar (ranchera): frontal de berlina con el techo prolongado hasta atrás
  wagon: { top: [[0, 0.98], [0.025, 1.2], [0.06, 1.42], [0.1, 1.46], [0.58, 1.46], [0.66, 1.38], [0.74, 1.04], [0.8, 0.98], [0.95, 0.88], [0.985, 0.83], [1, 0.77]],
           belt: [[0, 0.99], [0.2, 0.98], [0.74, 0.93], [1, 0.82]], rc: [0.2, 0.32], cab: [0.06, 0.72], tumble: 0.16 },
  // furgoneta pequeña (tipo combi): techo alto y recto, morro corto
  combi: { top: [[0, 1.02], [0.015, 1.68], [0.04, 1.8], [0.62, 1.82], [0.7, 1.6], [0.79, 1.17], [0.85, 1.08], [0.96, 1.0], [0.99, 0.94], [1, 0.88]],
           belt: [[0, 1.07], [0.7, 1.07], [0.84, 1.03], [1, 0.95]], rc: [0.18, 0.28], cab: [0.04, 0.78], tumble: 0.09 },
  cabrio:{ top: [[0, 0.86], [0.08, 0.9], [0.3, 0.92], [0.4, 0.92], [0.5, 0.93], [0.6, 0.94], [0.7, 0.92], [0.94, 0.78], [1, 0.62]],
           belt: [[0, 0.88], [0.3, 0.89], [0.7, 0.88], [1, 0.74]], rc: [0.26, 0.34], cab: [0.36, 0.62], tumble: 0.2 },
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

// ---------------------------------------------------------------- textura de detalle
const TEX = new Map();
export const TW = 1024, TH = 512;
// regiones: lateral (arriba, v 0.5..1), frontal (abajo izquierda), trasera (abajo derecha)
export function carTexture(style) {
  if (TEX.has(style)) return TEX.get(style);
  const S = STYLE[style] || STYLE.hatch;
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; let x = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = TW; e.height = TH; let xe = e.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, TW, TH); xe.fillStyle = '#000'; xe.fillRect(0, 0, TW, TH);
  // lateral: u = t (0..1 → 0..TW), v = fracción del contorno (0 abajo, 1 centro del techo) → y = 256*(1-v)
  const sx = (t) => t * TW, sy = (v) => 256 * (1 - v);
  const V = { rocker: 0.12, shoulder: 0.42, belt: 0.53 };
  x.strokeStyle = 'rgba(20,20,22,0.85)'; x.lineWidth = 2.2;
  const seam = (t, v0, v1) => { x.fillStyle = '#26262a'; x.fillRect(Math.round(sx(t)) - 1, Math.round(sy(v1)), 2, Math.round(sy(v0) - sy(v1))); };
  const [c0, c1] = S.cab, tB = c0 + (c1 - c0) * (style === 'hatch' || style === 'coupe' || style === 'cabrio' ? 0.62 : 0.52);
  // puertas: delantera y trasera (o una sola en coupé/cabrio), con tiradores
  const doors = style === 'coupe' || style === 'cabrio' || style === 'hatch' && false ? [[c0 + 0.1, c1 + 0.01]] : style === 'van' ? [[0.68, 0.84], [0.36, 0.64]] : [[tB, c1 + 0.01], [c0 + 0.12, tB]];
  for (const [a, b] of doors) {
    seam(a, V.rocker + 0.02, V.belt); seam(b, V.rocker + 0.02, V.belt);
    x.fillStyle = 'rgba(25,25,28,0.8)'; x.fillRect(sx(b) - 34, sy(V.belt - 0.06) - 5, 22, 6);
  }
  // línea de hombro y moldura baja
  x.fillStyle = 'rgba(0,0,0,0.13)'; x.fillRect(0, Math.round(sy(V.shoulder)) - 1, TW, 3);
  x.fillStyle = 'rgba(30,30,32,0.85)'; x.fillRect(0, sy(V.rocker + 0.03), TW, sy(0) - sy(V.rocker + 0.03));
  // tapón de gasolina, intermitente lateral
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(Math.round(sx(0.16)) - 9, Math.round(sy(0.47)) - 9, 18, 2); x.fillRect(Math.round(sx(0.16)) - 9, Math.round(sy(0.47)) + 7, 18, 2); x.fillRect(Math.round(sx(0.16)) - 9, Math.round(sy(0.47)) - 9, 2, 18); x.fillRect(Math.round(sx(0.16)) + 7, Math.round(sy(0.47)) - 9, 2, 18);
  const indic = () => { x.fillStyle = '#e8a33c'; x.fillRect(sx(0.82), sy(0.4) - 3, 14, 5); };
  indic();
  // frontal (cuadrante inferior izquierdo): x ∈ [-W/2, W/2] → [0, 512], y ∈ [0, 1.4 m] → [512, 256]
  const fx = (u) => u * 512, fy = (h) => 512 - h / 1.4 * 256;
  const front = (hb) => {
    // paragolpes inferior y toma de aire
    x.fillStyle = '#1a1b1e'; x.fillRect(fx(0.16), fy(0.34), fx(0.68), fy(0.26) - fy(0.34));
    x.fillStyle = '#2b2d31'; for (let i = 0; i < 14; i++) x.fillRect(fx(0.17 + i * 0.047), fy(0.335), 14, fy(0.265) - fy(0.335));
    // calandra
    const gy0 = hb * 0.56, gy1 = hb * 0.74;
    x.fillStyle = '#141518'; x.beginPath(); x.roundRect(fx(0.3), fy(gy1), fx(0.4), fy(gy0) - fy(gy1), 10); x.fill();
    x.strokeStyle = '#3a3d42'; x.lineWidth = 2; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(fx(0.31), fy(gy0 + (gy1 - gy0) * i / 6)); x.lineTo(fx(0.69), fy(gy0 + (gy1 - gy0) * i / 6)); x.stroke(); }
    x.fillStyle = '#e6e8ea'; x.beginPath(); x.ellipse(fx(0.5), fy((gy0 + gy1) / 2), 16, 10, 0, 0, 7); x.fill(); // emblema
    // faros: carcasa cromada y lente
    for (const s of [0, 1]) {
      const u0 = s ? 0.7 : 0.08, u1 = s ? 0.92 : 0.3, y0 = hb * 0.76, y1 = hb * 0.95;
      x.fillStyle = '#9aa1a8'; x.beginPath(); x.roundRect(fx(u0), fy(y1), fx(u1 - u0), fy(y0) - fy(y1), 8); x.fill();
      x.fillStyle = '#eef3f8'; x.beginPath(); x.roundRect(fx(u0) + 5, fy(y1) + 4, fx(u1 - u0) - 10, fy(y0) - fy(y1) - 8, 6); x.fill();
      x.fillStyle = '#d8b25a'; x.fillRect(s ? fx(u1) - 22 : fx(u0) + 4, fy(y1) + 6, 16, fy(y0) - fy(y1) - 12);
      xe.fillStyle = '#ff0000'; xe.fillRect(fx(u0) + 5, fy(y1) + 4, fx(u1 - u0) - 10, fy(y0) - fy(y1) - 8);
      // antiniebla
      x.fillStyle = '#eceff2'; x.beginPath(); x.arc(fx(s ? 0.86 : 0.14), fy(0.3), 10, 0, 7); x.fill();
    }
    // matrícula
    x.fillStyle = '#f4f4f0'; x.fillRect(fx(0.36), fy(0.44), fx(0.28), fy(0.34) - fy(0.44)); x.fillStyle = '#1d4fb0'; x.fillRect(fx(0.36), fy(0.44), 12, fy(0.34) - fy(0.44));
    x.fillStyle = '#111'; x.font = 'bold 22px Arial'; x.textAlign = 'center'; x.fillText('1234 KLM', fx(0.5) + 6, fy(0.36));
  };
  const rear = (hb) => {
    const ox = 512;
    x.fillStyle = '#1a1b1e'; x.fillRect(ox + fx(0.12), fy(0.42), fx(0.76), fy(0.3) - fy(0.42));
    for (const s of [0, 1]) {
      const u0 = s ? 0.74 : 0.04, u1 = s ? 0.96 : 0.26, y0 = hb * 0.68, y1 = hb * 0.92;
      x.fillStyle = '#8c1010'; x.beginPath(); x.roundRect(ox + fx(u0), fy(y1), fx(u1 - u0), fy(y0) - fy(y1), 8); x.fill();
      x.fillStyle = '#d42a1e'; x.fillRect(ox + fx(u0) + 5, fy(y1) + 5, fx(u1 - u0) - 10, (fy(y0) - fy(y1)) * 0.45);
      x.fillStyle = '#f0f0f0'; x.fillRect(ox + fx(s ? u0 + 0.02 : u1 - 0.08), fy(y0) - 14, 30, 9); // marcha atrás
      xe.fillStyle = '#00ff00'; xe.fillRect(ox + fx(u0) + 5, fy(y1) + 5, fx(u1 - u0) - 10, fy(y0) - fy(y1) - 10);
    }
    x.fillStyle = '#f4f4f0'; x.fillRect(ox + fx(0.36), fy(0.62), fx(0.28), fy(0.52) - fy(0.62)); x.fillStyle = '#1d4fb0'; x.fillRect(ox + fx(0.36), fy(0.62), 12, fy(0.52) - fy(0.62));
    x.fillStyle = '#111'; x.font = 'bold 22px Arial'; x.textAlign = 'center'; x.fillText('1234 KLM', ox + fx(0.5) + 6, fy(0.54));
    x.strokeStyle = 'rgba(20,20,22,0.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(ox + fx(0.1), fy(hb * 0.62)); x.lineTo(ox + fx(0.9), fy(hb * 0.62)); x.stroke(); // portón
  };
  const tb = curve(S.belt), tt = curve(S.top);
  front(tt(1)); rear(Math.min(tt(0), tb(0) * 1.05));
  // máscara de piezas con color propio (faros, pilotos, matrícula, plásticos): se guarda en el alfa
  const mc = document.createElement('canvas'); mc.width = TW; mc.height = TH; const mctx = mc.getContext('2d');
  mctx.fillStyle = '#000'; mctx.fillRect(0, 0, TW, TH); mctx.fillStyle = '#fff'; mctx.strokeStyle = '#fff';
  const realX = x, realE = xe;
  x = new Proxy(mctx, { set(t, k, v) { if (k !== 'fillStyle' && k !== 'strokeStyle') t[k] = v; return true; }, get(t, k) { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
  xe = { fillRect() {}, set fillStyle(v) {} };
  front(tt(1)); rear(Math.min(tt(0), tb(0) * 1.05)); indic();
  x = realX; xe = realE;
  // parche blanco para piezas sin textura propia
  x.fillStyle = '#fff'; x.fillRect(TW - 8, TH - 8, 8, 8); xe.fillStyle = '#000'; xe.fillRect(TW - 8, TH - 8, 8, 8);
  const id = x.getImageData(0, 0, TW, TH).data, md = mctx.getImageData(0, 0, TW, TH).data;
  const px = new Uint8Array(TW * TH * 4);
  for (let r = 0; r < TH; r++) {
    const src = r * TW * 4, dst = (TH - 1 - r) * TW * 4; // filas invertidas: v = 0 abajo
    for (let i = 0; i < TW * 4; i += 4) {
      px[dst + i] = id[src + i]; px[dst + i + 1] = id[src + i + 1]; px[dst + i + 2] = id[src + i + 2];
      px[dst + i + 3] = md[src + i] > 127 ? 0 : 255;
    }
  }
  const map = new THREE.DataTexture(px, TW, TH, THREE.RGBAFormat); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const emi = new THREE.CanvasTexture(e);
  const out = { map, emi };
  TEX.set(style, out);
  return out;
}
// las zonas no blancas de la textura (faros, calandra, matrícula, plásticos) conservan su color propio:
// el color de la pintura (material o instancia) solo tiñe la chapa
export function paintMask(sh) {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <map_fragment>', `vec4 sdcP = texture2D( map, vMapUv ); diffuseColor *= sdcP;
      float pwP = smoothstep( 0.3, 0.7, sdcP.a );`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix( sdcP.rgb, diffuseColor.rgb, pwP );`);
}
export const WHITE_UV = [1 - 4 / TW, 4 / TH];

// ---------------------------------------------------------------- geometría
export function carBody(spec, S = 64) {
  const { L, W, wb } = spec;
  const st = STYLE[spec.style] || STYLE.hatch;
  const top = curve(st.top), beltC = curve(st.belt);
  const R = spec.style === 'suv' || spec.style === 'van' ? 0.36 : 0.32;
  const axles = [wb / 2 + (spec.style === 'van' ? 0.25 : 0.05), -wb / 2 + 0.05];
  const Ra = R + 0.07;
  const K = 9; // puntos por media sección
  const pos = [], uv = [], sec = [];
  // tramos más densos en los extremos (esquinas redondeadas) y en los pasos de rueda
  const ts = [];
  for (let s = 0; s <= S; s++) { const u = s / S; ts.push(0.5 - 0.5 * Math.cos(u * Math.PI) * 0.35 + (u - 0.5) * 0.65); }
  ts[0] = 0; ts[S] = 1;
  for (const t of ts) {
    const z = -L / 2 + t * L;
    const dR = t * L, dF = (1 - t) * L, [rcR, rcF] = st.rc;
    let hw = W / 2;
    if (dR < rcR) hw = W / 2 - rcR + Math.sqrt(Math.max(0, rcR * rcR - (rcR - dR) ** 2));
    if (dF < rcF) hw = W / 2 - rcF + Math.sqrt(Math.max(0, rcF * rcF - (rcF - dF) ** 2));
    const yT = top(t), yB = Math.min(beltC(t), yT);
    let yb = 0.27 + Math.max(0, 0.08 - Math.min(dR, dF) * 0.12);
    // paso de rueda: el borde inferior sigue el arco
    for (const za of axles) { const d = Math.abs(z - za); if (d < Ra) yb = Math.max(yb, R + Math.sqrt(Ra * Ra - d * d)); }
    yb = Math.min(yb, yB - 0.22);
    const g = Math.max(0, Math.min(1, (yT - yB - 0.05) / 0.28)); // cuánto habitáculo hay en esta sección
    const rw = hw - st.tumble - 0.04;
    const yS = Math.max(yb + 0.1, yB - 0.2);
    const half = [
      [0, yb - 0.02],
      [hw * 0.9, yb],
      [hw * 0.985, Math.min(yb + 0.1, yS - 0.02)],
      [hw, yS],
      [hw * 0.975, yB],
      [hw - 0.045 - (1 - g) * hw * 0.06, yB + 0.02 + (1 - g) * 0.005],
      [g * (rw + 0.04) + (1 - g) * hw * 0.82, g * (yT - 0.05) + (1 - g) * Math.min(yT, yB + 0.035)],
      [g * (rw - 0.06) + (1 - g) * hw * 0.5, yT],
      [0, yT + 0.02 + g * 0.02],
    ];
    // longitud del contorno para la coordenada v de la textura
    const cum = [0]; for (let i = 1; i < half.length; i++) cum.push(cum[i - 1] + Math.hypot(half[i][0] - half[i - 1][0], half[i][1] - half[i - 1][1]));
    const tot = cum[cum.length - 1];
    // sección completa: lado derecho (x negativo) de abajo a arriba y lado izquierdo de arriba a abajo
    const ring = half.map(([x, y], i) => [-x, y, cum[i] / tot]).concat(half.slice(1, -1).reverse().map(([x, y], i) => [x, y, cum[half.length - 2 - i] / tot]));
    for (const [x, y, v] of ring) { pos.push(x, y, z); uv.push(t, 0.5 + v * 0.5); }
    sec.push({ t, z, yT, yB, g, hw, half });
  }
  const RING = 2 * K - 2;
  const idx = { paint: [], glass: [], trim: [] }, band = [];
  const [c0, c1] = st.cab;
  const tB = c0 + (c1 - c0) * (spec.style === 'hatch' || spec.style === 'coupe' || spec.style === 'cabrio' ? 0.62 : 0.52);
  const slope = (t) => (top(Math.min(1, t + 0.01)) - top(Math.max(0, t - 0.01))) / (0.02 * L);
  for (let s = 0; s < S; s++) {
    const q = sec[s], q2 = sec[s + 1], tm = (q.t + q2.t) / 2, sl = slope(tm);
    for (let k = 0; k < RING; k++) {
      const a = s * RING + k, b = s * RING + (k + 1) % RING, cc = a + RING, d = b + RING;
      const kk = k < K - 1 ? k : RING - 1 - k;
      let mat = 'paint';
      if (kk === 0) mat = 'trim';
      const cabin = tm > c0 && tm < c1 && Math.min(q.g, q2.g) > 0.45;
      if (cabin && kk === 5) mat = Math.abs(tm - tB) < 0.016 ? 'trim' : 'glass';
      // parabrisas y luna trasera: la parte superior donde el techo cae con fuerza
      if (kk >= 6 && Math.abs(sl) > 0.5 && Math.min(q.g, q2.g) > 0.3) mat = 'glass';
      if (kk === 5 && Math.abs(sl) > 0.5 && Math.min(q.g, q2.g) > 0.3) mat = 'trim'; // pilares A y C
      if (kk === 4 && cabin) mat = 'trim'; // moldura de la cintura
      if (spec.style === 'cabrio' && tm > c0 && tm < c1 - 0.04 && kk >= 6) mat = 'trim';
      idx[mat].push(a, b, cc, b, d, cc);
      if (mat === 'paint') { const bd = kk < 3 ? 0 : 1; band.push(bd, bd); }
    }
  }
  const nPaintBody = idx.paint.length;
  // tapas delantera y trasera: polígono de la sección extrema, con uv en sus cuadrantes de la textura
  const capTris = [], P = pos, UV = uv;
  for (const [si, front] of [[S, true], [0, false]]) {
    const q = sec[si], base = P.length / 3;
    const pts = q.half.map(([x, y]) => [x, y]).concat(q.half.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
    // abanico desde el centro
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const off = front ? 0 : 0.5;
    const mapU = (x) => off * 1 + (front ? (x / W + 0.5) : (0.5 - x / W)) * 0.5, mapV = (y) => Math.min(0.499, y / 1.4 * 0.5);
    P.push(0, cy, q.z); UV.push(mapU(0), mapV(cy));
    for (const [x, y] of pts) { P.push(front ? -x : x, y, q.z); UV.push(mapU(front ? -x : x), mapV(y)); }
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const i1 = base + 1 + i, i2 = base + 1 + (i + 1) % n;
      capTris.push(base, i1, i2);
    }
  }
  // forro oscuro de los pasos de rueda (medio cilindro por dentro del arco)
  const liner = [];
  for (const za of axles) for (const sx of [-1, 1]) {
    const seg = 10, x0 = sx * (W / 2 - 0.3), x1 = sx * (W / 2 - 0.03);
    for (let i = 0; i < seg; i++) {
      const a0 = Math.PI * i / seg, a1 = Math.PI * (i + 1) / seg;
      const p = (a, x) => [x, R + Math.sin(a) * Ra * 0.98, za + Math.cos(a) * Ra * 0.98];
      const base = P.length / 3;
      for (const v of [p(a0, x0), p(a0, x1), p(a1, x1), p(a1, x0)]) { P.push(...v); UV.push(...WHITE_UV); }
      liner.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  const all = [...idx.paint, ...capTris, ...idx.glass, ...idx.trim, ...liner];
  g.setIndex(all);
  // orientar las caras hacia fuera: se comprueba con la normal media de la carrocería
  g.computeVertexNormals();
  let out = 0; const nrm = g.attributes.normal;
  for (let i = 0; i < pos.length / 3; i++) out += nrm.getX(i) * P[i * 3] + nrm.getY(i) * (P[i * 3 + 1] - 0.7) + nrm.getZ(i) * P[i * 3 + 2] * 0.2;
  if (out < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  // las tapas: se orientan por separado (normal hacia ±z)
  {
    const ix = g.index.array, start = nPaintBody, end = nPaintBody + capTris.length;
    for (let i = start; i < end; i += 3) {
      const a = ix[i], b = ix[i + 1], c = ix[i + 2];
      const ax = P[b * 3] - P[a * 3], ay = P[b * 3 + 1] - P[a * 3 + 1], bx = P[c * 3] - P[a * 3], by = P[c * 3 + 1] - P[a * 3 + 1];
      const nz = ax * by - ay * bx, want = P[a * 3 + 2] > 0 ? 1 : -1;
      if (nz * want < 0) { ix[i + 1] = c; ix[i + 2] = b; }
    }
  }
  g.addGroup(0, nPaintBody + capTris.length, 0);
  g.addGroup(nPaintBody + capTris.length, idx.glass.length, 1);
  g.addGroup(nPaintBody + capTris.length + idx.glass.length, idx.trim.length + liner.length, 2);
  // normales: suaves en el lateral (pintura, cristal y gomas), planas en las tapas y el forro
  const ng = g.toNonIndexed(); g.dispose();
  ng.computeVertexNormals();
  const nB = nPaintBody + capTris.length, nG = idx.glass.length, nT = idx.trim.length;
  smooth(ng, [[0, nPaintBody], [nB, nB + nG + nT]], (i) => i < nPaintBody ? band[(i / 3) | 0] : 2);
  // los triángulos que miran hacia delante o hacia atrás (también en las esquinas redondeadas) toman la
  // textura frontal/trasera por proyección plana: así los faros y pilotos envuelven la esquina como en un coche real
  {
    const p = ng.attributes.position, u = ng.attributes.uv, n = ng.attributes.normal;
    for (let f = 0; f < nPaintBody / 3; f++) {
      const i = f * 3;
      const ax = p.getX(i + 1) - p.getX(i), ay = p.getY(i + 1) - p.getY(i), az = p.getZ(i + 1) - p.getZ(i);
      const bx = p.getX(i + 2) - p.getX(i), by = p.getY(i + 2) - p.getY(i), bz = p.getZ(i + 2) - p.getZ(i);
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (Math.abs(nz) < 0.42 || ny > 0.8) continue;
      const front = p.getZ(i) > 0;
      for (let j = 0; j < 3; j++) {
        const x = p.getX(i + j), y = p.getY(i + j);
        u.setXY(i + j, (front ? 0 : 0.5) + (front ? (x / W + 0.5) : (0.5 - x / W)) * 0.5, Math.min(0.499, y / 1.4 * 0.5));
      }
    }
  }
  ng.clearGroups();
  ng.addGroup(0, nB, 0); ng.addGroup(nB, nG, 1); ng.addGroup(nB + nG, nT + liner.length, 2);
  return { geo: ng, R, frontH: beltC(1), rearH: beltC(0), cabinT: [c0, c1], axles };
}

// promedia las normales de los vértices que coinciden en posición dentro de los tramos indicados
function smooth(g, ranges, grp = () => 0) {
  const p = g.attributes.position, n = g.attributes.normal;
  const key = (i) => `${grp(i)},${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  const acc = new Map();
  for (const [a, b] of ranges) for (let i = a; i < b; i++) { const k = key(i); let s = acc.get(k); if (!s) acc.set(k, s = [0, 0, 0]); s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); }
  for (const [a, b] of ranges) for (let i = a; i < b; i++) { const s = acc.get(key(i)), l = Math.hypot(s[0], s[1], s[2]) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
}

// separa una geometría con grupos en tres geometrías no indexadas (pintura, cristal, gomas)
export function splitGroups(g) {
  const out = [];
  const ni = g.index ? g.toNonIndexed() : g;
  for (const gr of g.groups) {
    const part = new THREE.BufferGeometry();
    for (const k of Object.keys(ni.attributes)) {
      const a = ni.attributes[k];
      part.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize));
    }
    out[gr.materialIndex] = part;
  }
  return out;
}
