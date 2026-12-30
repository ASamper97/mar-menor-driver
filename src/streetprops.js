// Señales de tráfico y mobiliario urbano reales, situados con los objetos que Mapillary detecta en sus fotos
// (CC BY-SA 4.0). Las caras de las señales se dibujan en un atlas de canvas; el orden coincide con tools/mapillary.py.
import * as THREE from 'three';
import { K, piece, box, rev, tube, bar, join, pieceMaterial, propModels } from './props.js';
import { uDet, DETAIL_GLSL } from './detail.js';

const SPEEDS = [20, 30, 40, 50, 60, 70, 80, 90, 100, 120];
const FACES = ['stop', 'yield', 'noentry', 'crossing', 'roundabout', 'noparking', 'noovertaking', 'warning', 'warnround',
  'info', 'direction', 'ahead', 'keepright', 'prohibition', ...SPEEDS.map(v => 'speed' + v), 'parking', 'oneway',
  'w_bump', 'w_merge_r', 'w_junc_r', 'w_junc_l', 'w_cross', 'w_curve_r', 'w_curve_l', 'w_bike', 'w_children', 'w_animals', 'w_twoway', 'w_works', 'w_ped', 'w_signals', 'w_dcurve_r', 'w_dcurve_l', 'w_narrow',
  'noleft', 'noright', 'bikes', 'priority', 'giveway_onc', 'turnright', 'turnleft', 'straight_right', 'straight_left', 'end_noovertake', 'weight', 'nohgv', 'nopeds', 'nomotor', 'noturn',
  'motorway', 'end_motorway', 'deadend', 'disabled'];
// silueta trasera (gris) de cada forma
const SHAPE = { stop: 'oct', yield: 'tridown', crossing: 'square', info: 'square', direction: 'square', parking: 'square', oneway: 'square', warning: 'tri', warnround: 'tri',
  priority: 'square', motorway: 'square', end_motorway: 'square', deadend: 'square', disabled: 'square' };
for (const f of FACES) if (f.startsWith('w_')) SHAPE[f] = 'tri';
const BACK = { circle: FACES.length, tri: FACES.length + 1, tridown: FACES.length + 2, oct: FACES.length + 3, square: FACES.length + 4 };
const COLS = 12, ROWS = 6, CELL = 192; // se dibuja en una rejilla de 128 y se amplía

const RED = '#b01c2c', BLUE = '#1f4a8a', WHITE = '#e9e8e2', BLACK = '#1a1a1a', GREY = '#8d9196';

export function drawAtlas() {
  const c = document.createElement('canvas'); c.width = COLS * CELL; c.height = ROWS * CELL;
  const x = c.getContext('2d');
  const cell = (i, fn) => { x.save(); x.translate((i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2); x.scale(CELL / 128, CELL / 128); fn(); x.restore(); };
  const circle = (r, fill, stroke, lw) => { x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); } };
  const poly = (pts, fill, stroke, lw) => { x.beginPath(); pts.forEach(([a, b], k) => k ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fillStyle = fill; x.fill(); if (stroke) { x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); } };
  const tri = (down) => { const r = 58, s = down ? -1 : 1; return [[0, -s * r * 0.95], [r, s * r * 0.75], [-r, s * r * 0.75]]; };
  const oct = (r) => Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + k * Math.PI / 4; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const text = (t, size, col, y = 0) => { x.fillStyle = col; x.font = `bold ${size}px Arial, Helvetica, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, y); };
  const arrow = (rot, col) => { x.save(); x.rotate(rot); x.fillStyle = col; x.beginPath(); x.moveTo(0, -38); x.lineTo(22, -10); x.lineTo(8, -10); x.lineTo(8, 34); x.lineTo(-8, 34); x.lineTo(-8, -10); x.lineTo(-22, -10); x.closePath(); x.fill(); x.restore(); };
  function walkerP(px, py, sc) { const col = BLACK; const dt = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = col; x.fill(); }; const L = (pts, w) => { x.beginPath(); pts.forEach(([a, b], k) => k ? x.lineTo(a, b) : x.moveTo(a, b)); x.lineWidth = w; x.strokeStyle = col; x.lineCap = 'round'; x.stroke(); };
    dt(px + 2 * sc, py - 20 * sc, 4.5 * sc); L([[px + sc, py - 14 * sc], [px - sc, py + 2 * sc]], 6 * sc); L([[px - sc, py + 2 * sc], [px - 7 * sc, py + 15 * sc]], 5 * sc); L([[px - sc, py + 2 * sc], [px + 7 * sc, py + 15 * sc]], 5 * sc); L([[px + sc, py - 11 * sc], [px - 8 * sc, py - 3 * sc]], 4 * sc); L([[px + sc, py - 11 * sc], [px + 8 * sc, py - 4 * sc]], 4 * sc); x.lineCap = 'butt'; }
  function carP(px, py, sc, col) { x.fillStyle = col; x.beginPath(); x.roundRect(px - 14 * sc, py - 4 * sc, 28 * sc, 12 * sc, 3 * sc); x.fill(); x.beginPath(); x.moveTo(px - 9 * sc, py - 4 * sc); x.lineTo(px - 6 * sc, py - 13 * sc); x.lineTo(px + 6 * sc, py - 13 * sc); x.lineTo(px + 9 * sc, py - 4 * sc); x.fill(); for (const bx of [-8, 8]) { x.beginPath(); x.arc(px + bx * sc, py + 9 * sc, 4 * sc, 0, 7); x.fill(); } }
  const draw = {
    stop: () => { poly(oct(60), RED, WHITE, 5); text('STOP', 34, WHITE, 2); },
    yield: () => poly(tri(true), WHITE, RED, 14),
    noentry: () => { circle(60, RED); x.fillStyle = WHITE; x.fillRect(-44, -10, 88, 20); },
    crossing: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); poly([[0, -50], [50, 40], [-50, 40]], WHITE); x.fillStyle = BLACK; for (let k = 0; k < 5; k++) x.fillRect(-30 + k * 13, 26, 8, 8); walkerP(2, 6, 1.0); },
    roundabout: () => { circle(60, BLUE); x.strokeStyle = WHITE; x.lineWidth = 10; x.beginPath(); x.arc(0, 0, 30, 0.3, 5.9); x.stroke(); poly([[30, -14], [44, 8], [18, 8]], WHITE); },
    noparking: () => { circle(56, BLUE, RED, 10); x.strokeStyle = RED; x.lineWidth = 10; x.beginPath(); x.moveTo(-40, -40); x.lineTo(40, 40); x.stroke(); },
    noovertaking: () => { circle(56, WHITE, RED, 10); carP(-15, 4, 0.78, RED); carP(15, 4, 0.78, BLACK); },
    warning: () => { poly(tri(false), WHITE, RED, 14); x.fillStyle = BLACK; x.fillRect(-5, -22, 10, 34); x.fillRect(-5, 18, 10, 10); },
    warnround: () => { poly(tri(false), WHITE, RED, 14); x.strokeStyle = BLACK; x.lineWidth = 6; x.beginPath(); x.arc(0, 8, 18, 0.3, 5.9); x.stroke(); },
    info: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); text('i', 74, WHITE, 4); },
    direction: () => { x.fillStyle = BLUE; x.fillRect(-64, -64, 128, 128); x.fillStyle = WHITE; x.fillRect(-60, -60, 120, 3); x.fillRect(-60, 57, 120, 3); x.fillRect(-46, -26, 70, 10); x.fillRect(-46, 4, 54, 10); x.fillRect(-46, 30, 62, 10); arrow(Math.PI / 2, WHITE); },
    ahead: () => { circle(60, BLUE); arrow(0, WHITE); },
    keepright: () => { circle(60, BLUE); arrow(Math.PI * 0.75, WHITE); },
    prohibition: () => { circle(56, WHITE, RED, 12); },
    parking: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); text('P', 86, WHITE, 6); },
    oneway: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); arrow(0, WHITE); },
  };
  // pictogramas (catálogo oficial de señales de la DGT, simplificados)
  const ln = (pts, w = 7, col = BLACK, cap = 'butt') => { x.beginPath(); pts.forEach(([a, b], k) => k ? x.lineTo(a, b) : x.moveTo(a, b)); x.lineWidth = w; x.strokeStyle = col; x.lineCap = cap; x.lineJoin = 'round'; x.stroke(); };
  const head = (px, py, ang, s = 11, col = BLACK) => { x.save(); x.translate(px, py); x.rotate(ang); x.fillStyle = col; x.beginPath(); x.moveTo(0, -s); x.lineTo(s * 0.9, s * 0.4); x.lineTo(-s * 0.9, s * 0.4); x.closePath(); x.fill(); x.restore(); };
  const dot = (px, py, r, col = BLACK) => { x.beginPath(); x.arc(px, py, r, 0, 7); x.fillStyle = col; x.fill(); };
  const walker = (px, py, s = 1, col = BLACK) => { dot(px + 2 * s, py - 20 * s, 4.5 * s, col); ln([[px + 1 * s, py - 14 * s], [px - 1 * s, py + 2 * s]], 6 * s, col, 'round'); ln([[px - 1 * s, py + 2 * s], [px - 7 * s, py + 15 * s]], 5 * s, col, 'round'); ln([[px - 1 * s, py + 2 * s], [px + 7 * s, py + 15 * s]], 5 * s, col, 'round'); ln([[px + 1 * s, py - 11 * s], [px - 8 * s, py - 3 * s]], 4 * s, col, 'round'); ln([[px + 1 * s, py - 11 * s], [px + 8 * s, py - 4 * s]], 4 * s, col, 'round'); };
  const bike = (px, py, s = 1, col = BLACK) => { x.lineWidth = 3.5 * s; x.strokeStyle = col; for (const bx of [-13, 13]) { x.beginPath(); x.arc(px + bx * s, py + 6 * s, 8 * s, 0, 7); x.stroke(); } ln([[px - 13 * s, py + 6 * s], [px - 3 * s, py - 6 * s], [px + 8 * s, py - 6 * s], [px + 13 * s, py + 6 * s]], 3.5 * s, col); ln([[px - 3 * s, py - 6 * s], [px + 1 * s, py + 6 * s], [px + 8 * s, py - 6 * s]], 3.5 * s, col); ln([[px + 8 * s, py - 6 * s], [px + 6 * s, py - 12 * s], [px + 11 * s, py - 12 * s]], 3 * s, col); };
  const car = (px, py, s = 1, col = BLACK) => { x.fillStyle = col; x.beginPath(); x.roundRect(px - 14 * s, py - 4 * s, 28 * s, 10 * s, 3 * s); x.fill(); x.beginPath(); x.moveTo(px - 8 * s, py - 4 * s); x.lineTo(px - 5 * s, py - 11 * s); x.lineTo(px + 6 * s, py - 11 * s); x.lineTo(px + 9 * s, py - 4 * s); x.fill(); dot(px - 8 * s, py + 7 * s, 3.5 * s, col); dot(px + 8 * s, py + 7 * s, 3.5 * s, col); };
  const W_ = (fn) => () => { poly(tri(false), WHITE, RED, 14); x.save(); x.translate(0, 10); fn(); x.restore(); };
  const R_ = (fn, bar) => () => { circle(56, WHITE, RED, 11); fn(); if (bar) { x.strokeStyle = RED; x.lineWidth = 9; x.beginPath(); x.moveTo(-38, -38); x.lineTo(38, 38); x.stroke(); } };
  const B_ = (fn) => () => { circle(60, BLUE); fn(); };
  const SQ = (fn) => () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); x.strokeStyle = WHITE; x.lineWidth = 3; x.strokeRect(-53, -53, 106, 106); fn(); };
  const turnArrow = (dir, col = WHITE, w = 11) => { ln([[0, 30], [0, -2], [dir * 6, -12], [dir * 22, -12]], w, col); head(dir * 22, -12, dir * Math.PI / 2, 15, col); };
  const motorwayPic = (col = WHITE) => { x.fillStyle = col; x.beginPath(); x.moveTo(-30, 40); x.lineTo(-8, -26); x.lineTo(-3, -26); x.lineTo(-12, 40); x.fill(); x.beginPath(); x.moveTo(30, 40); x.lineTo(8, -26); x.lineTo(3, -26); x.lineTo(12, 40); x.fill(); x.fillRect(-36, -4, 72, 7); x.fillRect(-36, 6, 6, 10); x.fillRect(30, 6, 6, 10); };
  Object.assign(draw, {
    w_bump: W_(() => { x.fillStyle = BLACK; x.fillRect(-32, 18, 64, 6); x.beginPath(); x.moveTo(-20, 19); x.bezierCurveTo(-12, -14, 12, -14, 20, 19); x.closePath(); x.fill(); }),
    w_merge_r: W_(() => { ln([[-6, 26], [-6, -22]], 8); head(-6, -24, 0, 10); ln([[18, 26], [18, 10], [-4, -4]], 6); }),
    w_junc_r: W_(() => { ln([[0, 28], [0, -24]], 9); ln([[0, 2], [24, 2]], 7); }),
    w_junc_l: W_(() => { ln([[0, 28], [0, -24]], 9); ln([[0, 2], [-24, 2]], 7); }),
    w_cross: W_(() => { ln([[0, 28], [0, -24]], 9); ln([[-24, 2], [24, 2]], 9); }),
    w_curve_r: W_(() => { x.beginPath(); x.moveTo(-8, 28); x.lineTo(-8, 4); x.quadraticCurveTo(-8, -14, 12, -16); x.lineWidth = 8; x.strokeStyle = BLACK; x.stroke(); head(14, -16, Math.PI / 2, 11); }),
    w_curve_l: W_(() => { x.beginPath(); x.moveTo(8, 28); x.lineTo(8, 4); x.quadraticCurveTo(8, -14, -12, -16); x.lineWidth = 8; x.strokeStyle = BLACK; x.stroke(); head(-14, -16, -Math.PI / 2, 11); }),
    w_bike: W_(() => bike(0, 4, 1.05)),
    w_children: W_(() => { walker(-9, 8, 0.9); walker(10, 12, 0.75); }),
    w_animals: W_(() => { x.fillStyle = BLACK; x.beginPath(); x.ellipse(-2, 6, 15, 7, -0.2, 0, 7); x.fill(); ln([[-12, 8], [-20, 22]], 4); ln([[-8, 9], [-6, 24]], 4); ln([[8, 4], [14, 22]], 4); ln([[10, 3], [22, 16]], 4); ln([[-14, 2], [-20, -10]], 5); dot(-21, -12, 4.5); ln([[-21, -14], [-26, -24], [-30, -22]], 2.5); ln([[-21, -14], [-16, -26], [-12, -24]], 2.5); }),
    w_twoway: W_(() => { ln([[-9, 26], [-9, -12]], 6); head(-9, -16, 0, 9); ln([[9, -22], [9, 16]], 6); head(9, 20, Math.PI, 9); }),
    w_works: W_(() => { walker(-4, 6, 0.95); ln([[6, -4], [18, 18]], 4); x.fillStyle = BLACK; x.beginPath(); x.moveTo(8, 26); x.quadraticCurveTo(22, 6, 32, 26); x.fill(); }),
    w_ped: W_(() => walker(0, 6, 1.15)),
    w_signals: W_(() => { x.fillStyle = BLACK; x.beginPath(); x.roundRect(-11, -24, 22, 52, 5); x.fill(); dot(0, -14, 6.5, '#e0281e'); dot(0, 2, 6.5, '#f2b51c'); dot(0, 18, 6.5, '#20a050'); }),
    w_dcurve_r: W_(() => { x.beginPath(); x.moveTo(-4, 28); x.bezierCurveTo(-4, 12, 14, 12, 8, 0); x.bezierCurveTo(2, -10, -12, -10, -4, -20); x.lineWidth = 7; x.strokeStyle = BLACK; x.stroke(); head(-3, -22, 0.4, 9); }),
    w_dcurve_l: W_(() => { x.beginPath(); x.moveTo(4, 28); x.bezierCurveTo(4, 12, -14, 12, -8, 0); x.bezierCurveTo(-2, -10, 12, -10, 4, -20); x.lineWidth = 7; x.strokeStyle = BLACK; x.stroke(); head(3, -22, -0.4, 9); }),
    w_narrow: W_(() => { ln([[-20, 28], [-20, 10], [-8, -6], [-8, -24]], 6); ln([[20, 28], [20, 10], [8, -6], [8, -24]], 6); }),
    noleft: R_(() => turnArrow(-1, BLACK, 9), true),
    noright: R_(() => turnArrow(1, BLACK, 9), true),
    noturn: R_(() => { x.beginPath(); x.moveTo(10, 30); x.lineTo(10, -6); x.arc(-4, -6, 14, 0, Math.PI, true); x.lineTo(-18, 10); x.lineWidth = 8; x.strokeStyle = BLACK; x.stroke(); head(-18, 14, Math.PI, 11); }, true),
    bikes: B_(() => bike(0, 2, 1.45, WHITE)),
    priority: SQ(() => { ln([[-14, 34], [-14, -18]], 10, WHITE); head(-14, -24, 0, 15, WHITE); ln([[16, -30], [16, 18]], 8, RED); head(16, 24, Math.PI, 12, RED); }),
    giveway_onc: R_(() => { ln([[-14, 32], [-14, -14]], 9); head(-14, -20, 0, 13); ln([[14, -30], [14, 16]], 9, RED); head(14, 22, Math.PI, 13, RED); }),
    turnright: B_(() => turnArrow(1)),
    turnleft: B_(() => turnArrow(-1)),
    straight_right: B_(() => { ln([[-4, 34], [-4, -18]], 10, WHITE); head(-4, -24, 0, 14, WHITE); ln([[-4, 12], [6, 0], [20, 0]], 9, WHITE); head(22, 0, Math.PI / 2, 13, WHITE); }),
    straight_left: B_(() => { ln([[4, 34], [4, -18]], 10, WHITE); head(4, -24, 0, 14, WHITE); ln([[4, 12], [-6, 0], [-20, 0]], 9, WHITE); head(-22, 0, -Math.PI / 2, 13, WHITE); }),
    end_noovertake: () => { circle(58, WHITE, BLACK, 2); car(-14, 2, 0.75, '#7a7a7a'); car(14, 2, 0.75, '#7a7a7a'); x.strokeStyle = '#333'; x.lineWidth = 3; for (const o of [-10, -3, 4]) { x.beginPath(); x.moveTo(-36 + o, -40 + o); x.lineTo(40 + o, 36 + o); x.stroke(); } },
    weight: R_(() => text('5,5t', 38, BLACK, 3)),
    nohgv: R_(() => { x.fillStyle = BLACK; x.fillRect(-28, -14, 34, 26); x.fillRect(8, -6, 18, 18); dot(-18, 16, 6); dot(16, 16, 6); }),
    nopeds: R_(() => walker(0, 6, 1.4), true),
    nomotor: R_(() => { car(-1, -10, 1.0); x.lineWidth = 3; x.strokeStyle = BLACK; for (const bx of [-12, 12]) { x.beginPath(); x.arc(bx, 22, 6, 0, 7); x.stroke(); } ln([[-12, 22], [-2, 12], [8, 12], [12, 22]], 4); }),
    motorway: SQ(() => motorwayPic()),
    end_motorway: SQ(() => { motorwayPic('#cfd6de'); x.strokeStyle = RED; x.lineWidth = 9; x.beginPath(); x.moveTo(-44, 44); x.lineTo(44, -44); x.stroke(); }),
    deadend: SQ(() => { x.fillStyle = WHITE; x.fillRect(-11, -14, 22, 52); x.fillStyle = RED; x.fillRect(-28, -32, 56, 18); }),
    disabled: SQ(() => { x.strokeStyle = WHITE; x.fillStyle = WHITE; dot(-2, -30, 6, WHITE); ln([[-4, -20], [-6, 6], [16, 6], [22, 26]], 7, WHITE); ln([[-6, -8], [12, -8]], 6, WHITE); x.lineWidth = 6; x.beginPath(); x.arc(-6, 18, 18, -0.6, Math.PI + 1.2); x.stroke(); }),
  });
  FACES.forEach((f, i) => cell(i, () => {
    if (draw[f]) draw[f]();
    else { const v = +f.slice(5); circle(56, WHITE, RED, 11); text(String(v), v >= 100 ? 42 : 52, BLACK, 3); }
  }));
  cell(BACK.circle, () => circle(60, GREY)); cell(BACK.tri, () => poly(tri(false), GREY, GREY, 14)); cell(BACK.tridown, () => poly(tri(true), GREY, GREY, 14));
  cell(BACK.oct, () => poly(oct(62), GREY)); cell(BACK.square, () => { x.fillStyle = GREY; x.fillRect(-60, -60, 120, 120); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  return t;
}

function shapeOf(f) { const n = FACES[f]; return SHAPE[n] || 'circle'; }

// contorno de cada forma trasera (en el orden de BACK) con 12 puntos, para el canto doblado de la placa
const RIM = 12;
function rims() {
  const px = 0.7 / (128 * 0.96), out = [];
  const corners = (pts, r) => pts.flatMap(([x, y, a0, a1]) => Array.from({ length: RIM / pts.length }, (_, k) => { const t = a0 + (a1 - a0) * k / (RIM / pts.length - 1); return [x + Math.cos(t) * r, y + Math.sin(t) * r]; }));
  const P = Math.PI, tri = [[58, -43.5, -P / 2, P / 6], [0, 55.1, P / 6, P * 5 / 6], [-58, -43.5, P * 5 / 6, P * 1.5]];
  out.push(Array.from({ length: RIM }, (_, k) => [Math.cos(k / RIM * 2 * P) * 60, Math.sin(k / RIM * 2 * P) * 60]));
  out.push(corners(tri, 6.5));
  out.push(corners(tri, 6.5).map(([x, y]) => [-x, -y]));
  out.push(Array.from({ length: 8 }, (_, k) => { const a = P / 8 + k * P / 4; return [Math.cos(a) * 61, Math.sin(a) * 61]; }).flatMap((p, k, l) => k % 2 ? [p, p.map((v, c) => (v + l[(k + 1) % 8][c]) / 2)] : [p]));
  out.push(corners([[57, -57, -P / 2, 0], [57, 57, 0, P / 2], [-57, 57, P / 2, P], [-57, -57, P, P * 1.5]], 2.5));
  const lim = v => Math.max(-61.3, Math.min(61.3, v)) * px; // la placa recorta el dibujo por ahí
  return out.flat().map(([x, y]) => new THREE.Vector2(lim(x), lim(y)));
}

const cellVert = (sh) => {
  sh.uniforms.uDet = uDet;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell; varying vec2 vPl; flat varying float vSd;')
    .replace('#include <uv_vertex>', `#include <uv_vertex>
      vMapUv = (vec2(mod(aCell, ${COLS}.0), ${ROWS - 1}.0 - floor(aCell / ${COLS}.0)) + uv * 0.96 + 0.02) / vec2(${COLS}.0, ${ROWS}.0);
      vPl = uv; vSd = fract(instanceMatrix[3].x*0.137 + instanceMatrix[3].z*0.211);`);
};

export class StreetProps {
  constructor() {
    this.atlas = null;
    // placa: cuadrado de 0.7 m; los paneles de dirección se estiran por instancia
    this.plateGeo = new THREE.PlaneGeometry(0.7, 0.7);
    this.plateMat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05, alphaTest: 0.5, side: THREE.FrontSide });
    this.plateMat.onBeforeCompile = (sh) => {
      cellVert(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPl; flat varying float vSd; float gW; ${DETAIL_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { // lámina reflectante: algo comida por el sol, con regueros y polvo
          vec2 q = vPl*0.7 + vSd*7.0; vec3 a = det(q*1.3, 2.0); float st = det(vec2(q.x*3.1, q.y*0.25), 2.0).z, old = 0.06 + vSd*0.16;
          vec3 c = diffuseColor.rgb; c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15)))*0.7 + 0.12, old*(0.8 + (1.0 - a.z)));
          c *= mix(1.0, st, 0.7)*mix(1.0, a.z, 0.5);
          float esc = smoothstep(0.72, 0.62, det(q*4.0, 2.0).z); c = mix(c, vec3(0.3, 0.3, 0.29), esc*0.6*vSd);
          gW = clamp((1.0 - a.z)*2.0 + (1.0 - st)*1.5, 0.0, 0.6); diffuseColor.rgb = mix(c, vec3(0.33, 0.3, 0.25), gW*0.2);
        }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + gW*0.5;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.12;');
    };
    this.plateMat.customProgramCacheKey = () => 'signplate2';
    // reverso de aluminio con el canto doblado hacia atrás: aK = punto del contorno (−1: la chapa), con dos anillos en z
    const back = { p: [], n: [], uv: [], k: [] }, pl = this.plateGeo.toNonIndexed().attributes;
    for (let i = 0; i < 6; i++) { back.p.push(pl.position.getX(i), pl.position.getY(i), 0); back.n.push(0, 0, 1); back.uv.push(pl.uv.getX(i), pl.uv.getY(i)); back.k.push(-1); }
    for (let i = 0; i < RIM; i++) for (const [k, z] of [[i, -0.0175], [i + 1, -0.0175], [i + 1, 0.014], [i, -0.0175], [i + 1, 0.014], [i, 0.014]]) { back.p.push(0, 0, z); back.n.push(0, 0, 1); back.uv.push(0.5, 0.5); back.k.push(k % RIM); }
    this.backGeo = new THREE.BufferGeometry();
    for (const [n, a, s] of [['position', back.p, 3], ['normal', back.n, 3], ['uv', back.uv, 2], ['aK', back.k, 1]]) this.backGeo.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    this.backGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.55);
    this.backMat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.45, alphaTest: 0.5, side: THREE.DoubleSide });
    const uRim = { value: rims() };
    this.backMat.onBeforeCompile = (sh) => {
      sh.uniforms.uRim = uRim;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float aK; uniform vec2 uRim[${RIM * 5}]; varying float vK;
          vec2 rim(){ return uRim[int(aCell - ${FACES.length}.0 + 0.5)*${RIM} + int(aK + 0.5)]; }`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvK = aK; if (aK > -0.5) objectNormal = vec3(normalize(rim()), 0.0);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (aK > -0.5) transformed.xy = rim();');
      cellVert(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPl; varying float vK; flat varying float vSd; float gW; ${DETAIL_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = vPl*0.7 + vSd*7.0; vec3 a = det(q*1.6, 2.0); float fw = length(fwidth(vPl)); vec3 c = vec3(0.36, 0.37, 0.375);
          c *= mix(1.0, a.z, 0.8)*mix(1.0, det(vec2(q.x*0.3, q.y*3.0), 2.0).z, 0.6);
          gW = clamp((1.0 - a.z)*2.0, 0.0, 0.4);
          if (vK < -0.5) {
            // sombra del canto, remaches de las guías y etiqueta del fabricante
            c *= 0.86; vec2 r = abs(vec2(vPl.x - 0.5, abs(vPl.y - 0.5) - 0.17)); c *= 1.0 - 0.45*(1.0 - smoothstep(0.045, 0.05 + fw, abs(r.y - 0.02) + 0.02))*step(r.x, 0.22);
            c = mix(c, vec3(0.62), (1.0 - smoothstep(0.011, 0.011 + fw, length(vec2(r.x - 0.16, r.y)))));
            vec2 e = (vPl - vec2(0.62, 0.52))/vec2(0.075, 0.035); if (max(abs(e.x), abs(e.y)) < 1.0) { c = mix(vec3(0.6, 0.59, 0.54), vec3(0.12), step(0.5, fract(e.y*2.5 + 0.2))*step(abs(e.x), 0.8)*0.6*(1.0 - smoothstep(0.004, 0.02, fw))); gW = 0.4; }
          }
          diffuseColor.rgb = c; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + gW;');
    };
    this.backMat.customProgramCacheKey = () => 'signback1';
    // poste de señal: tubo galvanizado con tapón, casquillo y dos abrazaderas a la altura de la placa
    this.poleGeo = join([piece(rev([[0.036, 0], [0.036, 2.59], [0, 2.605]], 5), 0xa3a7a8, K.galva), ...[2.13, 2.37].map(y => piece(box(0.12, 0.035, 0.06, 0, y, 0.004, 'tbk'), 0x8f9495, K.galva))]);
    this.poleMat = pieceMaterial({ key: 'poste', dirt: 0.7, dirtTop: 0.7, extra: `
      c *= 1.0 - 0.6*smoothstep(0.07, 0.05, vOP.y); { float ox = smoothstep(0.28, 0.04, vOP.y)*smoothstep(1.0, 0.85, g1.z); c = mix(c, vec3(0.2, 0.1, 0.055), ox*0.75); gMetal *= 1.0 - ox; }` });
    // mobiliario: poste de tendido, papelera, banco, hidrante
    this.propGeos = [poleWood(), binGeo(), benchGeo(), hydrantGeo()];
    this.propMats = [
      pieceMaterial({ key: 'tendido', dirt: 0.5, dirtTop: 1.2, extra: `
      if (mk == ${K.maderaY}) { c *= 0.8 + 0.35*smoothstep(0.4, 2.5, vOP.y); // creosota más oscura al pie, y chapa de identificación
        if (vOP.z > 0.0 && abs(vOP.y - 2.6) < 0.07 && abs(vOP.x) < 0.045) { c = vec3(0.4, 0.4, 0.37)*g1.z; gRough = 0.5; c *= 1.0 - 0.7*near*step(0.45, fract(vOP.x*40.0))*step(abs(vOP.y - 2.6), 0.025); } }` }),
      pieceMaterial({ key: 'papelera', dirt: 0.45, dirtTop: 0.6, dust: 0.3 }),
      pieceMaterial({ key: 'banco', dirt: 0.5, dirtTop: 0.35, dust: 0.12, extra: `
      if (mk == ${K.maderaX}) { // tornillos pasantes sobre las patas y barniz perdido en el asiento
        float r = gAx == 1 ? abs(mod(vOP.z + 0.191, 0.132) - 0.066) : (vOP.y > 0.5 ? abs(mod(vOP.y - 0.5525, 0.185) - 0.0925) : 0.05);
        c *= 1.0 - 0.9*(1.0 - smoothstep(0.0045, 0.0055 + fw, r)); float t = length(vec2(abs(vOP.x) - 0.7, r - 0.032));
        c = mix(c, vec3(0.2), (1.0 - smoothstep(0.008, 0.008 + fw, t))*step(0.5, near + 0.4)); c *= 1.0 - ln(t - 0.012, 0.003, fw)*0.4*near; }` }),
      pieceMaterial({ key: 'hidrante', dirt: 0.6, dirtTop: 0.35, wear: 0.9 }),
    ];
    // con los modelos de Blender cargados, papelera, banco e hidrante salen de allí (un solo material para todos)
    const M = propModels(); if (M) ['papelera', 'banco', 'hidrante'].forEach((n, i) => { this.propGeos[i + 1] = M.geo[n]; this.propMats[i + 1] = M.mat; });
  }

  // devuelve los obstáculos del trozo: [x, z, radio, ref]; ref permite derribar el objeto (ver knock)
  build(signs, props, T, add) {
    const obs = [];
    if (this.skipDir && signs) signs = signs.filter(sg => FACES[sg[2]] !== 'direction');
    if (signs?.length) {
      if (!this.atlas) { this.atlas = drawAtlas(); this.plateMat.map = this.backMat.map = this.atlas; this.plateMat.needsUpdate = this.backMat.needsUpdate = true; }
      const n = signs.length;
      const front = new THREE.InstancedMesh(this.plateGeo, this.plateMat, n);
      const backM = new THREE.InstancedMesh(this.backGeo, this.backMat, n);
      const poles = new THREE.InstancedMesh(this.poleGeo, this.poleMat, n);
      const cf = new Float32Array(n), cb = new Float32Array(n);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qb = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      signs.forEach(([x, z, f, a], i) => {
        const y = T.heightAt(x, z), dir = FACES[f] === 'direction';
        q.setFromAxisAngle(up, a); qb.setFromAxisAngle(up, a + Math.PI);
        const h = dir ? 2.75 : 2.25, fx = Math.sin(a) * 0.045, fz = Math.cos(a) * 0.045;
        s.set(dir ? 2.4 : 1, dir ? 1.1 : 1, 1);
        m.compose(v.set(x + fx, y + h, z + fz), q, s); front.setMatrixAt(i, m);
        m.compose(v.set(x + fx * 0.6, y + h, z + fz * 0.6), qb, s); backM.setMatrixAt(i, m);
        m.compose(v.set(x, y - 0.05, z), q, s.set(1, dir ? 1.2 : 1, 1)); poles.setMatrixAt(i, m);
        cf[i] = f; cb[i] = BACK[shapeOf(f)];
        obs.push([x, z, 0.09, { type: 'sign', meshes: [front, backM, poles], i, x, z, y, a, f, dir, alive: true, mass: 25 }]);
      });
      front.geometry = this.plateGeo.clone(); backM.geometry = this.backGeo.clone();
      front.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cf, 1));
      backM.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cb, 1));
      poles.userData.sharedGeo = true; poles.userData.smallCaster = front.userData.smallCaster = true; poles.castShadow = true; front.castShadow = true;
      for (const o of [front, backM, poles]) { o.computeBoundingSphere(); add(o); }
    }
    if (props?.length) {
      const counts = [0, 0, 0, 0]; for (const p of props) counts[p[2]]++;
      const meshes = counts.map((c, k) => c ? new THREE.InstancedMesh(this.propGeos[k], this.propMats[k], c) : null);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
      for (const o of meshes) if (o) { o.count = 0; o.userData.sharedGeo = true; o.userData.smallCaster = true; o.castShadow = true; }
      for (const [x, z, k, a] of props) {
        const o = meshes[k]; if (!o) continue;
        const y = T.heightAt(x, z) - (k && propModels() ? 0.01 : 0.05);
        q.setFromAxisAngle(up, a); m.compose(v.set(x, y, z), q, s);
        const i = o.count++; o.setMatrixAt(i, m);
        const R = [0.16, 0.24, 0.5, 0.14][k];
        obs.push([x, z, R, k === 0 ? null : { type: 'prop', k, meshes: [o], i, x, z, y, a, alive: true, mass: [0, 15, 45, 60][k] }]);
      }
      for (const o of meshes) if (o) { o.computeBoundingSphere(); add(o); }
    }
    return obs;
  }

  // pieza suelta para la física de derribo: grupo con las mismas mallas, el origen en el centro de masas
  loose(ref) {
    const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner);
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion().setFromAxisAngle(up, ref.a), m = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let com;
    if (ref.type === 'sign') {
      const dir = ref.dir, h = dir ? 2.75 : 2.25, fx = Math.sin(ref.a) * 0.045, fz = Math.cos(ref.a) * 0.045;
      sc.set(dir ? 2.4 : 1, dir ? 1.1 : 1, 1);
      const mk = (cell, ry, k, geo, mat) => {
        const g = geo.clone(); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array([cell]), 1));
        const im = new THREE.InstancedMesh(g, mat, 1);
        m.compose(v.set(fx * k, h, fz * k), new THREE.Quaternion().setFromAxisAngle(up, ref.a + ry), sc); im.setMatrixAt(0, m); im.castShadow = true; return im;
      };
      inner.add(mk(ref.f, 0, 1, this.plateGeo, this.plateMat), mk(BACK[shapeOf(ref.f)], Math.PI, 0.6, this.backGeo, this.backMat));
      const pole = new THREE.Mesh(this.poleGeo, this.poleMat); pole.scale.y = dir ? 1.2 : 1; pole.position.y = -0.05; pole.castShadow = true; inner.add(pole);
      com = 1.6;
    } else {
      const mesh = new THREE.Mesh(this.propGeos[ref.k], this.propMats[ref.k]); mesh.quaternion.copy(q); mesh.castShadow = true; inner.add(mesh);
      com = [4, 0.5, 0.45, 0.35][ref.k];
    }
    inner.position.y = -com;
    root.position.set(ref.x, ref.y + com, ref.z);
    root.userData.com = com; root.userData.sharedGeo = true;
    return root;
  }
  hide(ref) {
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const o of ref.meshes) { o.setMatrixAt(ref.i, z); o.instanceMatrix.needsUpdate = true; }
    ref.alive = false;
  }
}

// ---------------------------------------------------------------- mobiliario
// poste de madera creosotada con cruceta, tirantes y aisladores
function poleWood() {
  const iso = (x) => piece(rev([[0.046, 8.05], [0.036, 8.15], [0, 8.2]], 4, x, 0.07), 0x6d7a72, K.vidrio, 0.2, 0);
  return join([
    piece(rev([[0.142, 0], [0.09, 8.46], [0, 8.5]], 7), 0x6b5845, K.maderaY), piece(bar([-0.75, 8.0, 0.07], [0.75, 8.0, 0.07], 0.09, 0.1, true), 0x6f6152, K.maderaX),
    ...[-0.64, -0.24, 0.24].map(iso),
  ]);
}
// papelera de chapa perforada, abatible, colgada de un poste
function binGeo() {
  const G = 0x35503f;
  return join([
    piece(rev([[0.19, 0.16], [0.225, 0.93], [0.236, 0.965]], 10), G, K.perforada),
    piece(rev([[0.236, 0.965], [0.208, 0.965], [0.19, 0.62]], 10), 0x222a26, K.pintura, 0.8, 0),
    piece(new THREE.CircleGeometry(0.192, 8).rotateX(-Math.PI / 2).translate(0, 0.62, 0), 0x17191a, K.plastico, 0.9),
    piece(rev([[0.03, 0], [0.03, 1.06], [0, 1.08]], 4, 0, -0.255), 0x3b4240, K.pintura), piece(box(0.09, 0.05, 0.05, 0, 0.84, -0.235, 'fkb'), 0x3b4240, K.pintura),
  ]);
}
// banco de listones sobre dos pies de fundición (cada tabla lleva en el sombreador la ranura que la parte en dos)
function benchGeo() {
  const W = 0x7c5f44, parts = [];
  for (let i = 0; i < 3; i++) parts.push(piece(box(1.7, 0.036, 0.118, 0, 0.448 - (i === 2 ? 0.005 : 0), -0.125 + i * 0.132, 'b'), W, K.maderaX));
  for (let i = 0; i < 2; i++) parts.push(piece(box(1.7, 0.16, 0.032, 0, 0, 0, 'b').rotateX(-0.16).translate(0, 0.645 + i * 0.185, -0.196 - i * 0.03), W, K.maderaX));
  for (const x of [-0.7, 0.7]) parts.push(piece(join([bar([x, 0, -0.14], [x, 0.92, -0.258], 0.05, 0.045), bar([x, 0, 0.2], [x, 0.43, 0.15], 0.05, 0.045), box(0.05, 0.05, 0.36, x, 0.405, -0.01, 'tbfk')]), 0x2c3130, K.fundicion));
  return join(parts);
}
// hidrante de columna: brida, cuerpo, tapa y boca lateral con racor
function hydrantGeo() {
  const R = 0x8f221c;
  return join([
    piece(rev([[0.16, 0.02], [0.1, 0.11], [0.098, 0.56]], 6), R, K.pintura, 0.5, 0.1), piece(rev([[0.13, 0.55], [0.12, 0.63], [0, 0.7]], 6), R, K.pintura, 0.5, 0.1),
    piece(rev([[0.052, 0.07], [0.052, 0.17], [0, 0.18]], 5).rotateX(Math.PI / 2).translate(0, 0.42, 0), 0x9a9c98, K.galva),
  ]);
}
