// Peatones: cuerpos de proporciones adultas (cabeza ≈ 1/7,5 del alto) con piel continua sobre 13 huesos,
// ropa de calle con costuras y pliegues, varios cortes de pelo, gorra, bolso, mochila y bolsa de la compra.
// Pasean por las aceras, giran en las esquinas o cruzan la calle (y el tráfico les cede el paso), charlan
// parados en corrillos o se sientan en los bancos reales del mapa. Todo instanciado: los huesos y los colores
// de cada persona van en una textura de datos, y cada módulo (cuerpo, pelo, falda, complementos) es una
// llamada de dibujo. A partir de LEJOS metros, un cuerpo único de unos 300 triángulos con la misma marcha.
import * as THREE from 'three';
import { G, mulberry } from './sky.js';
import { pointInPoly } from './world.js';

const LEJOS = 26, MANCHA = 45;   // metros: cambio de modelo y alcance de la sombra de contacto
// colores de ropa apagados, lavados por el sol
const SHIRTS = ['#d6d3cb', '#cbc7bc', '#2f353f', '#55636f', '#929da6', '#b3a894', '#303031', '#6b4744', '#5f6a60', '#a8946a',
  '#9c7b6d', '#69646f', '#999d9f', '#667a7b', '#a98f8e', '#8b9285', '#bfb5a6', '#444a46', '#73655a'];
const PANTS = ['#414d5e', '#535f6e', '#2c3038', '#9f9480', '#2b2b2c', '#5c6064', '#8a8275', '#574a40', '#4e5248', '#6f7d8b'];
const SKIRTS = ['#333943', '#69504c', '#a39b8d', '#5b655d', '#68626b', '#a08a66', '#535f6b', '#3a3a3b'];
const HAIR = ['#17120f', '#231a14', '#33251b', '#4a3626', '#6b5036', '#8d7049', '#1a1818', '#5a3424'];
const SKIN = ['#d0aa94', '#c69f88', '#bb9179', '#d6b5a0', '#ac8069', '#c09a83', '#97705a', '#785543', '#63483a', '#523a2f'];
const SHOES = ['#2a2624', '#4b3a2e', '#c9c6bf', '#3a424e', '#7b5b41', '#8f8a82', '#1d1d1f', '#5e5148'];
const COMPL = ['#4a3628', '#25252a', '#7a5a3c', '#39443f', '#5a3a3a', '#364356', '#8c8371'];

function insideBuilding(d, x, z) {
  for (const b of d.buildingsNear(x, z)) if (!b.pass && x >= b.bbox[0] && x <= b.bbox[2] && z >= b.bbox[1] && z <= b.bbox[3] && pointInPoly(x, z, b.p)) return true;
  return false;
}

// ---------------------------------------------------------------- geometría
// Huesos: 0 cadera, 1 pecho, 2 cabeza, 3-4 muslos, 5-6 espinillas, 7-8 pies, 9-10 brazos, 11-12 antebrazos (par: izquierda, +x).
// Zonas: 0 tronco, 1 brazo, 2 mano, 3 pierna, 4 calzado, 5 cabeza, 6 pelo, 7 gorra, 8 falda, 9 complemento, 10 cabeza lejana, 11 melena lejana.
const REP = {   // articulaciones en reposo, en metros, para cada tipo de cuerpo
  h: { cad: [0.088, 0.9, 0], rod: [0.084, 0.48, 0.004], tob: [0.078, 0.085, -0.004], hom: [0.186, 1.405, -0.008], cod: [0.224, 1.135, -0.012], cue: [0, 1.478, -0.012], cin: [0, 1.04, 0] },
  m: { cad: [0.09, 0.9, 0], rod: [0.078, 0.48, 0.004], tob: [0.072, 0.085, -0.004], hom: [0.158, 1.392, -0.008], cod: [0.196, 1.13, -0.012], cue: [0, 1.475, -0.012], cin: [0, 1.04, 0] },
};
const BRAZO = 1.42, MUNECA = 0.875, INGLE = 0.87, TOBILLO = 0.058;   // extremos del parámetro t de brazo y pierna
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));

class Cuerpo {
  constructor() { this.P = []; this.H = []; this.W = []; this.U = []; this.I = []; }
  v(x, y, z, o) { this.P.push(x, y, z); this.H.push(o.b0 || 0, o.b1 || 0, o.b2 || 0, o.zona); this.W.push(o.w1 || 0, o.w2 || 0, o.t || 0, o.vuelo || 0); this.U.push(o.luz ?? 1, o.grasa || 0); return this.P.length / 3 - 1; }
  tri(a, b, c) { this.I.push(a, b, c); }
  // superficie por anillos horizontales {y, x, z, rx, zf (delante), zb (detrás), e}; el ángulo 0 mira al frente
  anillos(R, n, datos, { tapa0, tapa1, giro = 0 } = {}) {
    const filas = R.map((r, j) => { const f = []; for (let i = 0; i < n; i++) {
      const a = (i + giro) / n * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), k = 2 / (r.e || 2);
      const x = (r.x || 0) + r.rx * Math.sign(s) * Math.abs(s) ** k, z = (r.z || 0) + (c >= 0 ? r.zf : r.zb) * Math.abs(c) ** k;
      f.push(this.v(x, r.y, z, datos(x, r.y, z, a, r, j)));
    } return f; });
    const sube = R[R.length - 1].y > R[0].y;
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) {
      const a = filas[j][i], b = filas[j][(i + 1) % n], c = filas[j + 1][i], d = filas[j + 1][(i + 1) % n];
      if (sube) { this.tri(a, b, c); this.tri(b, d, c); } else { this.tri(a, c, b); this.tri(b, c, d); }
    }
    const tapa = (f, r, arriba, dy) => { const z = (r.z || 0) + (r.zf + r.zb) / 2, c = this.v(r.x || 0, r.y + dy, z, datos(r.x || 0, r.y + dy, z, 0, r, 0));
      for (let i = 0; i < n; i++) { const a = f[i], b = f[(i + 1) % n]; arriba ? this.tri(a, b, c) : this.tri(b, a, c); } };
    if (tapa0 !== undefined) tapa(filas[0], R[0], !sube, tapa0);
    if (tapa1 !== undefined) tapa(filas[filas.length - 1], R[R.length - 1], sube, tapa1);
    return filas;
  }
  // caja con las aristas altas metidas (canto biselado) para bolsos y mochilas
  caja(x, y, z, w, h, d, o, k = 0.8) {
    const R = [[-0.5, 0.88], [0.3, 1], [0.5, k]].map(([f, s]) => ({ x, z, y: y + h * f, rx: w / 2 * s, zf: d / 2 * s, zb: -d / 2 * s, e: 5 }));
    this.anillos(R, 8, () => o, { tapa0: 0, tapa1: 0, giro: 0.5 });
  }
  geometria() {
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(this.I);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('aHueso', new THREE.Float32BufferAttribute(this.H, 4)); g.setAttribute('aPeso', new THREE.Float32BufferAttribute(this.W, 4)); g.setAttribute('aLuz', new THREE.Float32BufferAttribute(this.U, 2));
    g.computeVertexNormals();
    // el hombro es continuo: tronco y brazo comparten allí la normal de un mismo elipsoide
    const N = g.attributes.normal, n = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i < N.count; i++) {
      const x = this.P[i * 3], y = this.P[i * 3 + 1], z = this.P[i * 3 + 2], q = this.H[i * 4 + 3], k = q === 1 ? suave(1.3, 1.4, y) : q === 0 ? suave(0.06, 0.15, Math.abs(x)) * suave(1.33, 1.42, y) : 0;
      if ((q === 0 && y < 0.88) || (q === 3 && y > 0.75)) { n.fromBufferAttribute(N, i); n.y *= 0.15; n.lerp(o.set(x / 0.028, 0, z / 0.01).normalize(), 0.9 * (q ? suave(0.72, 0.86, y) : 0.6)).normalize(); N.setXYZ(i, n.x, n.y, n.z); }   // pernera y cadera casan sin escalón
      if (k) { n.fromBufferAttribute(N, i); o.set((x - Math.sign(x) * 0.1) / 0.1, (y - 1.33) / 0.07, (z + 0.008) / 0.065).normalize(); n.lerp(o, 0.85 * k).normalize(); N.setXYZ(i, n.x, n.y, n.z); }
    }
    g.instanceCount = 0; return g;
  }
}

const aro = (y, rx, zf, zb, e) => ({ y, rx, zf, zb, e });
const TRONCO = {
  h: [aro(0.8, 0.1, 0.06, -0.075), aro(0.84, 0.162, 0.087, -0.11), aro(0.884, 0.166, 0.096, -0.118), aro(0.886, 0.166, 0.096, -0.118), aro(1.05, 0.15, 0.099, -0.088, 2.2),
    aro(1.16, 0.156, 0.106, -0.094, 2.3), aro(1.28, 0.174, 0.12, -0.112, 2.4), aro(1.37, 0.18, 0.108, -0.114, 2.4), aro(1.422, 0.17, 0.078, -0.1, 2.2), aro(1.456, 0.12, 0.056, -0.082), aro(1.485, 0.066, 0.048, -0.066), aro(1.53, 0.056, 0.044, -0.058)],
  m: [aro(0.8, 0.1, 0.06, -0.08), aro(0.84, 0.171, 0.085, -0.122), aro(0.884, 0.176, 0.092, -0.128), aro(0.886, 0.176, 0.092, -0.128), aro(1.05, 0.133, 0.087, -0.08),
    aro(1.15, 0.134, 0.093, -0.082), aro(1.25, 0.15, 0.127, -0.097, 2.1), aro(1.345, 0.155, 0.097, -0.103, 2.2), aro(1.408, 0.146, 0.07, -0.092), aro(1.442, 0.1, 0.049, -0.074), aro(1.476, 0.053, 0.04, -0.056), aro(1.53, 0.046, 0.038, -0.05)],
};
const PIERNA = [[0.89, 0.066, 0.082, 0.1], [0.77, 0.081, 0.088, 0.094], [0.65, 0.07, 0.075, 0.076], [0.548, 0.06, 0.064, 0.06], [0.54, 0.06, 0.064, 0.06], [0.47, 0.055, 0.06, 0.05], [0.35, 0.053, 0.045, 0.067], [0.2, 0.041, 0.038, 0.048], [0.062, 0.037, 0.042, 0.043]];
const BRAZOS = [[1.428, 0.026, 0.032, 0.036], [1.396, 0.048, 0.05, 0.055], [1.32, 0.05, 0.053, 0.056], [1.198, 0.042, 0.045, 0.047], [1.19, 0.042, 0.045, 0.047], [1.12, 0.037, 0.04, 0.042], [0.89, 0.026, 0.031, 0.031], [0.882, 0.026, 0.031, 0.031]];
const CABEZA = [aro(1.508, 0.026, 0.066, 0.01), aro(1.52, 0.044, 0.083, -0.026), aro(1.548, 0.059, 0.086, -0.056), aro(1.582, 0.067, 0.087, -0.077), aro(1.615, 0.072, 0.084, -0.09), aro(1.648, 0.075, 0.087, -0.096), aro(1.685, 0.073, 0.083, -0.093), aro(1.715, 0.06, 0.062, -0.077), aro(1.735, 0.034, 0.03, -0.046)];
// contorno de la cabeza a cualquier altura (para apoyar el pelo y la gorra)
function craneo(y) {
  const C = CABEZA; let j = 0; while (j < C.length - 2 && C[j + 1].y < y) j++;
  const a = C[j], b = C[j + 1], t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))), m = k => a[k] + (b[k] - a[k]) * t;
  return { rx: m('rx'), zf: m('zf'), zb: m('zb') };
}

// tronco, brazos, manos, piernas y calzado; `det` elige el detalle: cerca o lejos
function cuerpo(sexo, lejos) {
  const B = new Cuerpo(), S = REP[sexo], f = sexo === 'm';
  const pesoTronco = (x, y) => {
    if (y < 0.9) { const w = 0.55 * suave(0.9, 0.8, y), l = suave(-0.06, 0.06, x); return { b0: 0, b1: 3, b2: 4, w1: w * l, w2: w * (1 - l) }; }
    if (y > 1.45) return { b0: 1, b1: 2, w1: 0.85 * suave(1.45, 1.53, y) };
    return { b0: 0, b1: 1, w1: suave(0.96, 1.14, y) };
  };
  const T = lejos ? [1, 4, 6, 8, 10, 11].map(i => TRONCO[sexo][i]) : TRONCO[sexo];
  B.anillos(T, lejos ? 6 : 12, (x, y, z, a) => ({ ...pesoTronco(x, y), zona: 0, vuelo: y > 1.44 ? 0 : 0.016 * suave(1.36, 0.92, y) + 0.003,
    luz: 1 - 0.26 * suave(0.88, 0.82, y) * suave(0.13, 0.05, Math.abs(x)) - 0.4 * suave(1.475, 1.525, y) * (z > -0.02 ? 1 : 0.5) - 0.28 * gauss(y, 1.33, 0.07) * suave(0.12, 0.17, Math.abs(x)),
    grasa: gauss(y, 1.03, 0.15) * (z > 0 ? 1 : 0.45) * (0.55 + 0.45 * Math.abs(Math.cos(a))) + 0.25 * gauss(y, 1.3, 0.1) }));
  for (const lado of [0, 1]) {
    const sd = lado ? -1 : 1;
    // pierna
    const eje = (y) => { const [A, C, D] = [S.cad, S.rod, S.tob], q = y > C[1] ? [A, C] : [C, D], t = (y - q[0][1]) / (q[1][1] - q[0][1]); return [sd * (q[0][0] + (q[1][0] - q[0][0]) * t), q[0][2] + (q[1][2] - q[0][2]) * t]; };
    const kp = (y) => f ? (y > 0.6 ? 1.05 : 0.92) : 1;
    const LP = lejos ? [0, 2, 5, 8] : PIERNA.map((_, i) => i);
    B.anillos(LP.map(i => { const [y, rx, zf, zb] = PIERNA[i], [x, z] = eje(y), k = kp(y); return { y, x, z, rx: rx * k, zf: zf * k, zb: -zb * k }; }), lejos ? 4 : 7, (x, y, z) => {
      const o = y > 0.6 ? { b0: 3 + lado, b1: 0, w1: 0.55 * suave(0.74, 0.88, y) } : { b0: 5 + lado, b1: y > 0.3 ? 3 + lado : 7 + lado, w1: y > 0.3 ? suave(0.42, 0.55, y) : 0.4 * suave(0.12, 0.07, y) };
      return { ...o, zona: 3, t: (INGLE - y) / (INGLE - TOBILLO), luz: 1 - 0.36 * suave(0.6, 0.76, y) * suave(0.88, 0.8, y) * suave(0.07, 0.01, Math.abs(x)) - 0.12 * suave(0.16, 0.07, y), grasa: 0.3 * suave(0.4, 0.8, y) };
    }, { giro: lejos ? 0.5 : 0 });
    // zapato: secciones a lo largo del pie, con la suela plana
    const [tx, , tz] = S.tob, kf = f ? 0.92 : 1, zona = { zona: 4, b0: 7 + lado };
    if (lejos) { B.anillos([{ y: 0, x: sd * tx, z: tz, rx: 0.045, zf: 0.17, zb: -0.075, e: 4 }, { y: 0.085, x: sd * tx, z: tz, rx: 0.036, zf: 0.07, zb: -0.06, e: 4 }], 4, () => zona, { giro: 0.5 }); }
    else {
      const sec = [[-0.076, 0.02, 0.05, 0.012], [-0.058, 0.033, 0.092, 0.002], [0.012, 0.037, 0.099, 0.002], [0.07, 0.042, 0.072, 0], [0.135, 0.046, 0.054, 0], [0.19, 0.026, 0.034, 0.006]];
      const filas = sec.map(([z, w, h, b]) => [[-0.9, 0], [-0.95, 0.42], [-0.45, 0.97], [0.45, 0.97], [0.95, 0.42], [0.9, 0]].map(([u, v]) => B.v(sd * tx + (u * w - sd * 0.12 * Math.max(0, z)) * kf, b + (h - b) * v, tz + z * kf, { ...zona, luz: v < 0.1 ? 0.6 : 1 })));
      for (let j = 0; j < filas.length - 1; j++) for (let i = 0; i < 5; i++) { const a = filas[j][i], b = filas[j][i + 1], c = filas[j + 1][i], d = filas[j + 1][i + 1]; B.tri(a, c, b); B.tri(b, c, d); }
      for (const [F, s] of [[filas[0], 1], [filas[5], 0]]) for (let i = 1; i < 5; i++) s ? B.tri(F[0], F[i], F[i + 1]) : B.tri(F[0], F[i + 1], F[i]);
    }
    // brazo
    const ejeB = (y) => { const k = (S.cod[0] - S.hom[0]) / (S.hom[1] - S.cod[1]); return sd * (S.hom[0] + (S.hom[1] - y) * k - 0.02 * suave(1.39, 1.43, y)); };
    const kb = f ? 0.84 : 1;
    const LB = lejos ? [0, 2, 5, 7] : BRAZOS.map((_, i) => i);
    B.anillos(LB.map(i => { const [y, rx, zf, zb] = BRAZOS[i]; return { y: y - (f ? 0.012 : 0) * suave(1.3, 1.45, y), x: ejeB(y), z: S.hom[2], rx: rx * kb, zf: zf * kb, zb: -zb * kb }; }), lejos ? 4 : 6, (x, y) => ({
      ...(y > 1.25 ? { b0: 9 + lado, b1: 1, w1: 0.75 * suave(1.36, 1.45, y) } : { b0: 11 + lado, b1: 9 + lado, w1: suave(1.07, 1.2, y) }),
      zona: 1, t: (BRAZO - y) / (BRAZO - MUNECA), luz: 1 - 0.3 * gauss(y, 1.33, 0.1) * suave(S.hom[0], S.hom[0] - 0.05, Math.abs(x)), grasa: 0.22 }), lejos ? { giro: 0.5 } : { tapa0: 0.004 });
    // mano: palma y dedos algo recogidos, más el pulgar
    const mx = ejeB(0.88), md = { zona: 2, b0: 11 + lado };
    if (lejos) B.anillos([{ y: 0.89, x: mx, z: S.hom[2], rx: 0.018, zf: 0.03, zb: -0.03 }, { y: 0.72, x: mx, z: S.hom[2] + 0.02, rx: 0.014, zf: 0.024, zb: -0.024 }], 3, () => md);
    else {
      B.anillos([[0.9, 0.023, 0.028, 0], [0.874, 0.025, 0.031, 0], [0.83, 0.016, 0.04, 0.002], [0.775, 0.014, 0.037, 0.008], [0.71, 0.009, 0.021, 0.018]].map(([y, rx, rz, z], j) => ({ y, x: mx + sd * (j < 4 ? 0.0015 * j : -0.005), z: S.hom[2] + z, rx: rx * kb, zf: rz * kb, zb: -rz * kb })), 5, (x, y) => ({ ...md, luz: y < 0.78 ? 0.86 : 1 }), { tapa1: -0.004 });
      const p = [[0.845, 0.03], [0.8, 0.058], [0.765, 0.05]].map(([y, z], j) => [B.v(mx - sd * 0.012, y, S.hom[2] + z * kb + 0.008, md), B.v(mx + sd * 0.008, y, S.hom[2] + z * kb, md), B.v(mx - sd * 0.006, y - (j < 2 ? 0.012 : 0), S.hom[2] + z * kb - 0.016, md)]);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const a = p[j][i], b = p[j][(i + 1) % 3], c = p[j + 1][i], d = p[j + 1][(i + 1) % 3]; if (sd > 0) { B.tri(a, b, c); B.tri(b, d, c); } else { B.tri(a, c, b); B.tri(b, c, d); } }
    }
  }
  // cabeza
  if (lejos) {
    B.anillos([0, 2, 4, 6, 8].map(i => CABEZA[i]), 6, (x, y, z) => ({ b0: 2, zona: 10 }), { tapa1: 0.008 });
    B.anillos([aro(1.68, 0.08, 0, -0.1), aro(1.55, 0.085, -0.01, -0.112), aro(1.42, 0.07, -0.05, -0.13)], 5, (x, y) => ({ b0: 2, b1: 1, w1: 0.6 * suave(1.56, 1.42, y), zona: 11 }), { giro: 0.5 });
    falda(B, 7, 3);
    return B.geometria();
  }
  B.anillos(CABEZA, 12, (x, y, z) => ({ b0: 2, zona: 5, luz: y < 1.515 ? 0.7 : 1, grasa: 0.12 * gauss(y, 1.55, 0.03) }), { tapa1: 0.008 });
  // nariz, y orejas como dos conchas pequeñas
  const hd = { b0: 2, zona: 5 }, n = [[0, 1.632, 0.082], [0.0095, 1.6, 0.093], [0, 1.594, 0.109], [-0.0095, 1.6, 0.093], [0.016, 1.583, 0.086], [0, 1.58, 0.093], [-0.016, 1.583, 0.086], [0.011, 1.634, 0.078], [-0.011, 1.634, 0.078]].map(p => B.v(...p, hd));
  for (const [a, b, c] of [[7, 0, 1], [0, 2, 1], [0, 3, 2], [8, 3, 0], [7, 1, 4], [8, 6, 3], [1, 2, 4], [2, 3, 6], [2, 5, 4], [2, 6, 5]]) B.tri(n[a], n[c], n[b]);
  for (const sd of [1, -1]) {
    const c = B.v(sd * 0.077, 1.612, -0.012, { ...hd, luz: 0.72 }), P = [[0.074, 1.63, 0.004], [0.083, 1.645, -0.012], [0.091, 1.636, -0.028], [0.088, 1.612, -0.027], [0.079, 1.587, -0.012], [0.073, 1.596, 0.002]].map(([x, y, z]) => B.v(sd * x, y, z, hd));
    for (let i = 0; i < 6; i++) { const a = P[i], b = P[(i + 1) % 6]; sd > 0 ? B.tri(c, b, a) : B.tri(c, a, b); }
    const d = B.v(sd * 0.074, 1.612, -0.034, { ...hd, luz: 0.8 }); for (const [i, j] of [[1, 2], [2, 3], [3, 4]]) sd > 0 ? B.tri(P[i], P[j], d) : B.tri(P[j], P[i], d);
  }
  return B.geometria();
}

function falda(B, n, filas) {
  const R = []; for (let j = 0; j <= filas; j++) { const t = j / filas, c = suave(0, 0.35, t); R.push({ y: 1.045 - t * 0.51, rx: 0.144 + c * 0.05 + t * 0.045, zf: 0.1 + c * 0.014 + t * 0.075, zb: -(0.09 + c * 0.048 + t * 0.062), t }); }
  B.anillos(R, n, (x, y, z, a, r) => { const l = suave(-0.1, 0.1, x), w = 0.88 * suave(0.05, 0.6, r.t); return { zona: 8, b0: 0, b1: 3, b2: 4, w1: w * l, w2: w * (1 - l), t: r.t, luz: 1 - 0.1 * (Math.cos(a * 7) > 0 ? 1 : 0) * r.t, grasa: 0.75 }; });
  return B;
}

// casco de pelo pegado al cráneo: linea(a) da la altura a la que acaba en cada ángulo, grueso(a, f) lo que abulta
function casco(B, n, filas, linea, grueso, zona = 6, cima = 0.011, cenido = true) {
  const c = B.v(0, 1.743 + cima, -0.006, { b0: 2, zona }), F = [];
  for (let j = 1; j <= filas; j++) { const f = j / filas, fila = []; for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, s = Math.sin(a), k = Math.cos(a), yl = linea(a), y = 1.735 + cima * 0.7 - (1.735 + cima * 0.7 - yl) * f ** 1.65, q = craneo(Math.max(y - cima * 0.5, cenido ? 1.5 : 1.61));
    const g = grueso(a, f), rx = q.rx + g, rz = (k > 0 ? q.zf : -q.zb) + g, bajo = cenido ? 0 : Math.max(0, 1.6 - y);
    fila.push(B.v(rx * s * (1 - bajo * 0.6), y, rz * k - bajo * 0.12, { b0: 2, b1: 1, w1: 0.65 * suave(1.56, 1.4, y), zona, luz: 1 - 0.25 * f * f }));
  } F.push(fila); }
  for (let i = 0; i < n; i++) { const i2 = (i + 1) % n; B.tri(c, F[0][i], F[0][i2]); for (let j = 0; j < filas - 1; j++) { const a = F[j][i], b = F[j][i2], d = F[j + 1][i], e = F[j + 1][i2]; B.tri(a, d, b); B.tri(b, d, e); } }
  return B;
}
const ang = (a) => Math.abs(a > Math.PI ? a - 2 * Math.PI : a);   // 0 al frente, π en la nuca
const corto = (a) => { const q = ang(a); return q < 0.75 ? 1.696 + 0.004 * Math.cos(a * 9) : q < 1.35 ? 1.69 - 0.075 * suave(0.75, 1.3, q) : q < 1.6 ? 1.632 : 1.632 - 0.07 * suave(1.6, 2.4, q); };
const recog = (a) => { const q = ang(a); return q < 0.7 ? 1.7 : 1.7 - 0.06 * suave(0.7, 1.3, q) - 0.085 * suave(1.6, 2.5, q); };

function pelos() {
  const cor = casco(new Cuerpo(), 12, 4, corto, (a, f) => f > 0.99 ? 0.001 : (ang(a) < 0.8 ? 0.014 + 0.005 * f : 0.013 * (1 - f * f * 0.75)));
  const mel = casco(new Cuerpo(), 13, 5, (a) => { const q = ang(a); return q < 0.62 ? 1.694 : 1.694 - 0.254 * suave(0.62, 1.15, q); }, (a, f) => ang(a) < 0.7 ? (f > 0.99 ? 0 : 0.013) : 0.013 + 0.012 * Math.sin(f * 3) - (f > 0.99 ? 0.012 : 0), 6, 0.011, false);
  const rec = casco(new Cuerpo(), 12, 4, recog, (a, f) => f > 0.99 ? 0.001 : 0.007);
  rec.anillos([[1.632, 0.018], [1.648, 0.036], [1.675, 0.042], [1.7, 0.032], [1.712, 0.012]].map(([y, r]) => ({ y, z: -0.118, rx: r, zf: r, zb: -r })), 7, () => ({ b0: 2, zona: 6 }), { tapa0: -0.003, tapa1: 0.003 });
  // gorra: pelo corto por debajo, copa y visera
  const gor = casco(new Cuerpo(), 12, 4, corto, (a, f) => f > 0.99 ? 0.003 : 0.009, 6, 0.002);
  casco(gor, 12, 3, (a) => 1.682 - 0.012 * suave(1, 3, ang(a)), (a, f) => 0.012 + 0.004 * f, 7, 0.013);
  const vis = [0, 1].map(k => Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * 2.1, r = k ? 0.155 : 0.09; return [0.084 * Math.sin(a) * (k ? 1.02 : 1.04), 1.688 - (k ? 0.016 : 0) - 0.02 * Math.sin(a) ** 2, Math.cos(a) * r + (k ? 0.012 * Math.cos(a) : 0)]; }));
  for (const [dy, s] of [[0.003, 1], [-0.004, 0]]) { const F = vis.map(l => l.map(([x, y, z]) => gor.v(x, y + dy, z, { b0: 2, zona: 7, luz: s ? 0.95 : 0.5 }))); for (let i = 0; i < 6; i++) { const a = F[0][i], b = F[0][i + 1], c = F[1][i], d = F[1][i + 1]; if (s) { gor.tri(a, c, b); gor.tri(b, c, d); } else { gor.tri(a, b, c); gor.tri(b, d, c); } } }
  return { corto: cor.geometria(), melena: mel.geometria(), recogido: rec.geometria(), gorra: gor.geometria() };
}

// complementos: 0 bolso cruzado, 1 mochila, 2 bolsa de la compra, 3 móvil (t lleva el número de pieza)
function complementos() {
  const B = new Cuerpo();
  const cinta = (pts, w, o) => { const F = pts.map(([x, y, z, nx, nz]) => [B.v(x - nz * w, y, z + nx * w, o), B.v(x + nz * w, y, z - nx * w, o)]); for (let i = 0; i < F.length - 1; i++) { const [a, b] = F[i], [c, d] = F[i + 1]; B.tri(a, c, b); B.tri(b, c, d); } };
  const pecho = { zona: 9, b0: 1, luz: 0.8 };
  B.caja(-0.215, 0.93, 0.03, 0.075, 0.17, 0.23, { zona: 9, b0: 0, t: 0 });
  B.caja(-0.257, 0.96, 0.03, 0.014, 0.09, 0.21, { zona: 9, b0: 0, t: 0, luz: 0.8 });
  // correa: del hombro izquierdo a la cadera derecha, por delante y por detrás
  cinta([[0.085, 1.462, -0.03, 0, 1], [0.062, 1.42, 0.075, 0, 1], [0.035, 1.36, 0.125, 0, 1], [0.01, 1.31, 0.142, 0, 1], [-0.025, 1.24, 0.142, 0, 1], [-0.09, 1.12, 0.13, 0, 1], [-0.19, 1.0, 0.06, -0.8, 0.6]], 0.013, { ...pecho, t: 0 });
  cinta([[-0.19, 1.0, 0.0, -0.8, -0.6], [-0.09, 1.13, -0.118, 0, -1], [-0.02, 1.26, -0.13, 0, -1], [0.03, 1.36, -0.134, 0, -1], [0.07, 1.42, -0.112, 0, -1], [0.085, 1.462, -0.03, 0, -1]], 0.013, { ...pecho, t: 0 });
  B.caja(0, 1.22, -0.185, 0.29, 0.42, 0.15, { zona: 9, b0: 1, t: 1 }, 0.7); B.caja(0, 1.13, -0.27, 0.22, 0.2, 0.05, { zona: 9, b0: 1, t: 1, luz: 0.86 }, 0.8);
  for (const s of [1, -1]) cinta([[s * 0.1, 1.4, -0.12, 0, -1], [s * 0.112, 1.468, -0.03, 0, 1], [s * 0.11, 1.42, 0.09, 0, 1], [s * 0.112, 1.34, 0.126, 0, 1], [s * 0.118, 1.25, 0.134, 0, 1], [s * 0.15, 1.17, 0.104, s * 0.6, 0.8], [s * 0.185, 1.11, 0.0, s, 0]], 0.02, { ...pecho, t: 1 });
  const bx = -0.262, bolsa = { zona: 9, b0: 12, t: 2 };
  B.anillos([{ y: 0.38, rx: 0.045, zf: 0.12, zb: -0.12 }, { y: 0.4, rx: 0.07, zf: 0.15, zb: -0.15 }, { y: 0.5, rx: 0.075, zf: 0.155, zb: -0.15 }, { y: 0.62, rx: 0.04, zf: 0.13, zb: -0.13 }, { y: 0.75, rx: 0.01, zf: 0.03, zb: -0.03 }].map(r => ({ ...r, x: bx, z: 0.005, e: 2.6 })), 7, (x, y, z, a) => ({ ...bolsa, luz: 0.92 + 0.1 * Math.cos(a * 4) }), { tapa0: 0 });
  B.caja(-0.24, 0.795, 0.045, 0.012, 0.145, 0.07, { zona: 9, b0: 12, t: 3, luz: 0.25 }, 0.95);
  return B.geometria();
}

// ---------------------------------------------------------------- atlas de ropa y caras
// 8×4 celdas. Fila 0, delanteros; fila 1, espaldas; fila 2, pantalones (delante y detrás), falda y pelo; fila 3, caras.
// RGB multiplica el tinte de la persona y A mezcla hacia el segundo color (en la cara, hacia el color pintado).
// La segunda textura lleva el relieve de pliegues y costuras (RG) y su sombra (B). Se dibuja en metros.
const CAM = [-0.34, 0.84, 0.68, 0.66], PAN = [-0.22, 0, 0.44, 1.06], CAR = [-0.1, 1.5, 0.2, 0.25];
const LISA = 0, RAYAS = 1, CAMISA = 2, POLO = 3, CUADROS = 4, FLORES = 5, CHAQUETA = 6, JERSEY = 7;
function atlas(px) {
  const W = px * 8, H = px * 4, hp = px / 2, r = mulberry(5), lienzo = (w, h, fondo) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = fondo; x.fillRect(0, 0, w, h); x.lineCap = x.lineJoin = 'round'; return x; };
  const C = lienzo(W, H, '#fff'), M = lienzo(W, H, '#000'), A = lienzo(W / 2, H / 2, '#808080');
  const celda = (col, fila, [x0, y0, w, h], fn) => {
    for (const [c, s] of [[C, px], [M, px], [A, hp]]) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(col * s, fila * s, s, s); c.clip(); c.setTransform(s / w, 0, 0, -s / h, col * s - x0 * s / w, (fila + 1) * s + y0 * s / h); }
    fn(); for (const c of [C, M, A]) c.restore();
  };
  const trazo = (c, pts, w, st) => { c.strokeStyle = st; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); if (pts.length === 3) c.quadraticCurveTo(...pts[1], ...pts[2]); else for (const p of pts.slice(1)) c.lineTo(...p); c.stroke(); };
  const mancha = (c, x, y, rx, ry, col, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
  // pliegue: valle difuso con una cresta al lado
  const pliegue = (pts, w = 0.02, a = 0.5) => { for (const [k, q] of [[1.3, 0.2], [0.9, 0.22], [0.5, 0.2]]) { trazo(A, pts.map(([x, y]) => [x + w * 0.55, y + w * 0.3]), w * k, `rgba(255,255,255,${a * q * 0.8})`); trazo(A, pts, w * k, `rgba(0,0,0,${a * q})`); } };
  const costura = (pts, w = 0.003, a = 0.45) => { trazo(C, pts, w, `rgba(0,0,0,${a})`); trazo(A, pts, 0.008, 'rgba(0,0,0,.45)'); };
  const J = (n) => (r() - 0.5) * n;

  const pliegues = (atras, hondo) => {
    for (const s of [1, -1]) {
      for (let i = 0; i < 4; i++) pliegue([[s * (0.165 - i * 0.006), 1.31 - i * 0.055], [s * 0.1, 1.27 - i * 0.07 + J(0.03)], [s * (0.03 + J(0.05)), 1.2 - i * 0.08]], 0.017 + r() * 0.012, 0.45 * hondo);
      for (let i = 0; i < 3; i++) { const x = s * (0.035 + i * 0.05 + J(0.03)); pliegue([[x, 0.86], [x + J(0.05), 0.95], [x + s * 0.03 + J(0.06), 1.02 + r() * 0.1]], 0.026 + r() * 0.016, 0.34 * hondo); }
      for (let i = 0; i < 3; i++) pliegue([[s * 0.17, 1.0 + i * 0.035 + J(0.02)], [s * 0.12, 0.99 + i * 0.035], [s * 0.05, 1.02 + i * 0.04 + J(0.03)]], 0.02, 0.24 * hondo);
      // arrugas del codo y de la manga
      for (let i = 0; i < 5; i++) pliegue([[s * 0.18, 1.19 - i * 0.026], [s * 0.225, 1.175 - i * 0.026 + J(0.02)], [s * 0.29, 1.195 - i * 0.026 + J(0.02)]], 0.012, 0.5 * hondo);
      for (let i = 0; i < 3; i++) pliegue([[s * 0.17, 1.38 - i * 0.04], [s * 0.21, 1.33 - i * 0.04], [s * 0.25, 1.31 - i * 0.05]], 0.014, 0.35 * hondo);
      costura([[s * 0.178, 1.44], [s * 0.172, 1.37], [s * 0.176, 1.3]], 0.003, 0.35);
      costura([[s * 0.17, 1.208], [s * 0.27, 1.208]], 0.0025, 0.28);
    }
    if (atras) pliegue([[-0.12, 1.36], [0, 1.33], [0.12, 1.36]], 0.03, 0.3);
    costura([[-0.21, 0.905], [0.21, 0.905]], 0.0025, 0.3);
  };
  const cuello = (v, w = 0.07) => { trazo(C, [[-w, 1.475], [0, 1.45 - v], [w, 1.475]], 0.016, 'rgba(0,0,0,.13)'); trazo(A, [[-w, 1.468], [0, 1.435 - v], [w, 1.468]], 0.006, 'rgba(0,0,0,.6)'); };
  const solapas = () => { for (const s of [1, -1]) for (const [c, st] of [[C, '#f7f7f7'], [A, '#b8b8b8']]) { c.beginPath(); c.moveTo(s * 0.074, 1.485); c.lineTo(s * 0.004, 1.425); c.lineTo(s * 0.04, 1.392); c.lineTo(s * 0.088, 1.447); c.closePath(); c.fillStyle = st; c.fill(); trazo(c, [[s * 0.004, 1.425], [s * 0.04, 1.392], [s * 0.04, 1.392], [s * 0.088, 1.447]], 0.004, 'rgba(0,0,0,.5)'); } };
  const botones = (y0, y1, n) => { for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * i / (n - 1); C.fillStyle = 'rgba(0,0,0,.5)'; C.beginPath(); C.arc(0.0015, y - 0.0015, 0.0062, 0, 7); C.fill(); C.fillStyle = '#e9e6df'; C.beginPath(); C.arc(0, y, 0.005, 0, 7); C.fill(); } };
  const bolsillo = (x, y, w, h) => costura([[x - w / 2, y + h], [x - w / 2, y + 0.01], [x, y], [x + w / 2, y + 0.01], [x + w / 2, y + h], [x - w / 2, y + h]], 0.003, 0.35);

  for (const b of [0, 1]) {
    const dib = (k, fn, hondo = 1) => celda(k, b, CAM, () => { fn(); pliegues(b, hondo); });
    dib(LISA, () => { if (!b) cuello(0.02); });
    dib(RAYAS, () => { for (let y = 0.85; y < 1.42; y += 0.042) { M.fillStyle = '#fff'; M.fillRect(-0.4, y, 0.8, 0.015); } if (!b) cuello(0.02); });
    dib(CAMISA, () => { if (!b) { trazo(C, [[0.017, 0.86], [0.017, 1.43]], 0.003, 'rgba(0,0,0,.3)'); costura([[-0.017, 0.86], [-0.017, 1.43]]); botones(0.93, 1.39, 6); bolsillo(0.09, 1.23, 0.095, 0.1); solapas(); } else costura([[-0.18, 1.35], [0.18, 1.35]]); });
    dib(POLO, () => { if (!b) { costura([[-0.016, 1.29], [-0.016, 1.43]]); costura([[0.016, 1.29], [0.016, 1.43]]); costura([[-0.016, 1.29], [0.016, 1.29]]); botones(1.32, 1.4, 3); solapas(); } for (const s of [1, -1]) { C.fillStyle = 'rgba(0,0,0,.14)'; C.fillRect(s > 0 ? 0.16 : -0.3, 1.2, 0.14, 0.024); } });
    dib(CUADROS, () => { const p = 0.044; for (let i = -9; i <= 9; i++) { M.fillStyle = 'rgba(255,255,255,.42)'; M.fillRect(i * p - 0.008, 0.8, 0.016, 0.8); C.fillStyle = 'rgba(0,0,0,.2)'; C.fillRect(i * p + 0.012, 0.8, 0.005, 0.8); } for (let y = 0.84; y < 1.5; y += p) { M.fillStyle = 'rgba(255,255,255,.42)'; M.fillRect(-0.4, y, 0.8, 0.016); C.fillStyle = 'rgba(0,0,0,.2)'; C.fillRect(-0.4, y + 0.02, 0.8, 0.005); } if (!b) { costura([[-0.017, 0.86], [-0.017, 1.43]]); botones(0.93, 1.39, 6); solapas(); } });
    dib(FLORES, () => { estampado(-0.34, 0.84, 0.68, 0.66, 260); if (!b) cuello(0.04, 0.08); });
    dib(CHAQUETA, () => {
      if (!b) { for (const c of [M, C]) { c.beginPath(); c.moveTo(-0.075, 1.49); c.lineTo(-0.045, 1.3); c.lineTo(-0.05, 0.84); c.lineTo(0.05, 0.84); c.lineTo(0.045, 1.3); c.lineTo(0.075, 1.49); c.closePath(); c.fillStyle = c === M ? '#fff' : '#dedede'; c.fill(); }
        for (const s of [1, -1]) { trazo(C, [[s * 0.075, 1.48], [s * 0.046, 1.3], [s * 0.05, 0.86]], 0.006, 'rgba(0,0,0,.5)'); trazo(A, [[s * 0.082, 1.48], [s * 0.056, 1.3], [s * 0.06, 0.86]], 0.014, '#eee'); trazo(A, [[s * 0.07, 1.48], [s * 0.04, 1.3], [s * 0.044, 0.86]], 0.012, '#222'); costura([[s * 0.09, 1.0], [s * 0.14, 1.06]], 0.005, 0.5); } }
      C.fillStyle = 'rgba(0,0,0,.12)'; C.fillRect(-0.34, 0.885, 0.68, 0.035); for (const s of [1, -1]) C.fillRect(s > 0 ? 0.2 : -0.34, 0.88, 0.14, 0.03);
    }, 1.25);
    dib(JERSEY, () => { for (let x = -0.34; x < 0.34; x += 0.011) trazo(C, [[x, 0.84], [x, 1.5]], 0.003, 'rgba(0,0,0,.09)'); C.fillStyle = 'rgba(0,0,0,.13)'; C.fillRect(-0.34, 0.885, 0.68, 0.04); if (!b) cuello(0.015); }, 0.8);
  }
  function estampado(x0, y0, w, h, n) { for (let i = 0; i < n; i++) { const x = x0 + r() * w, y = y0 + r() * h, s = 0.008 + r() * 0.006; for (let q = 0; q < 5; q++) { M.fillStyle = 'rgba(255,255,255,.85)'; M.beginPath(); M.arc(x + Math.cos(q * 1.257 + i) * s * 0.7, y + Math.sin(q * 1.257 + i) * s * 0.7, s * 0.48, 0, 7); M.fill(); } C.fillStyle = 'rgba(90,70,20,.45)'; C.beginPath(); C.arc(x, y, s * 0.35, 0, 7); C.fill(); } }

  // pantalones: 0 vaquero, 1 de pinzas, 2 de punto o deportivo
  for (let k = 0; k < 3; k++) for (const b of [0, 1]) celda(k * 2 + b, 2, PAN, () => {
    if (k === 0) { for (let i = 0; i < 900; i++) { C.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},.05)`; C.fillRect(J(0.44), r() * 1.06, 0.002, 0.03 + r() * 0.05); } C.fillStyle = 'rgba(0,0,0,.14)'; C.fillRect(-0.3, 0, 0.6, 1.1); for (const s of [1, -1]) { mancha(C, s * 0.088, 0.72, 0.05, 0.2, '255,255,255', 0.34); mancha(C, s * 0.084, 0.45, 0.045, 0.1, '255,255,255', 0.26); } }
    for (const s of [1, -1]) {
      for (let i = 0; i < 5; i++) pliegue([[s * 0.13, 0.545 - i * 0.03], [s * 0.085, 0.53 - i * 0.03 + J(0.02)], [s * 0.035, 0.55 - i * 0.03 + J(0.02)]], 0.014, b ? 0.6 : 0.35);
      for (let i = 0; i < 4; i++) pliegue([[s * 0.12, 0.2 - i * 0.034], [s * 0.08, 0.185 - i * 0.034 + J(0.02)], [s * 0.03, 0.2 - i * 0.034]], 0.017, 0.55);
      for (let i = 0; i < 4; i++) pliegue([[s * 0.015, 0.83 - i * 0.012], [s * 0.07, 0.84 - i * 0.03], [s * 0.15, 0.87 - i * 0.045 + J(0.02)]], 0.016, 0.42);
      pliegue([[s * 0.1, 0.78], [s * 0.095, 0.68], [s * 0.1, 0.6]], 0.022, 0.25);
      if (k === 1) { trazo(C, [[s * 0.086, 0.1], [s * 0.088, 0.85]], 0.004, 'rgba(255,255,255,.3)'); trazo(A, [[s * 0.086, 0.1], [s * 0.088, 0.85]], 0.01, 'rgba(255,255,255,.5)'); }
      if (k === 2) { C.fillStyle = 'rgba(0,0,0,.2)'; C.fillRect(s > 0 ? 0.13 : -0.15, 0, 0.02, 1); }
      if (!b) costura([[s * 0.1, 0.985], [s * 0.125, 0.94], [s * 0.165, 0.925]], 0.004); else if (k < 2) bolsillo(s * 0.075, 0.84, 0.095, 0.1);
    }
    costura([[0, 0.8], [0, 0.98]], 0.004); if (k < 2) costura([[-0.2, 0.985], [0.2, 0.985]], 0.003);
  });
  celda(6, 2, [0, 0, 1, 1], () => { for (let i = 0; i < 90; i++) { const x = r(), y = r(), s = 0.022; for (let q = 0; q < 5; q++) { M.fillStyle = 'rgba(255,255,255,.85)'; M.beginPath(); M.arc(x + Math.cos(q * 1.257 + i) * s * 0.7, y + Math.sin(q * 1.257 + i) * s * 0.7, s * 0.5, 0, 7); M.fill(); } }
    for (let i = 0; i < 6; i++) { const x = (i + 0.5) / 6 + J(0.08); pliegue([[x, 0], [x + J(0.03), 0.4], [x + J(0.04), 0.6 + r() * 0.3]], 0.09 + r() * 0.05, 0.5); } costura([[0, 0.03], [1, 0.03]], 0.006, 0.3); });
  // mechones de pelo: la celda se repite alrededor de la cabeza
  celda(7, 2, [0, 0, 1, 1], () => { for (let i = 0; i < 900; i++) { const x = r(), y = r(), l = 0.25 + r() * 0.5, o = r() < 0.55; trazo(C, [[x, y], [x + J(0.04), y - l / 2], [x + J(0.07), y - l]], 0.004 + r() * 0.008, o ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.1)'); trazo(A, [[x, y], [x + J(0.04), y - l / 2], [x + J(0.07), y - l]], 0.016, o ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.18)'); } });

  // caras: 0-3 hombre (afeitado, sombra de barba, barba, mayor), 4-7 mujer (joven, adulta, labios pintados, mayor)
  for (let k = 0; k < 8; k++) celda(k, 3, CAR, () => {
    const muj = k > 3, may = k === 3 || k === 7, yO = 1.628, xO = 0.0305, ceja = may ? '150,142,134' : '38,27,20';
    mancha(C, 0, 1.52, 0.09, 0.03, '60,25,15', 0.22);
    for (const s of [1, -1]) {
      mancha(C, s * xO, yO + 0.004, 0.024, 0.017, '90,40,28', 0.42); mancha(A, s * xO, yO, 0.024, 0.016, '0,0,0', 0.5);
      mancha(C, s * 0.045, 1.588, 0.026, 0.02, '205,95,75', muj ? 0.24 : 0.16); mancha(A, s * 0.045, 1.592, 0.024, 0.018, '255,255,255', 0.3);
      mancha(C, s * 0.082, 1.6, 0.022, 0.08, '80,35,22', 0.25); mancha(C, s * 0.012, 1.6, 0.007, 0.03, '90,40,28', 0.22);
      // ojo: esclerótica, iris, línea del párpado y ceja
      for (const [c, col] of [[C, '#a59b93'], [M, '#d0d0d0']]) { c.fillStyle = col; c.beginPath(); c.moveTo(s * (xO - 0.0125), yO - 0.001); c.quadraticCurveTo(s * xO, yO + 0.0095, s * (xO + 0.0135), yO + 0.001); c.quadraticCurveTo(s * xO, yO - 0.0075, s * (xO - 0.0125), yO - 0.001); c.fill(); }
      for (const [c, col] of [[C, k % 3 === 1 ? '#3d3a2c' : '#2a1b12'], [M, '#fff']]) { c.fillStyle = col; c.beginPath(); c.arc(s * xO, yO + 0.0005, 0.0048, 0, 7); c.fill(); }
      trazo(C, [[s * (xO - 0.0135), yO - 0.001], [s * xO, yO + 0.0105], [s * (xO + 0.015), yO + 0.0015]], muj ? 0.0034 : 0.0024, 'rgba(35,18,12,.85)'); trazo(C, [[s * (xO - 0.01), yO - 0.004], [s * xO, yO - 0.0085], [s * (xO + 0.012), yO - 0.002]], 0.0015, 'rgba(80,35,25,.4)');
      for (const [c, st] of [[C, `rgb(${ceja})`], [M, 'rgba(255,255,255,.66)']]) trazo(c, [[s * 0.0155, yO + 0.0165], [s * 0.034, yO + 0.0235], [s * 0.05, yO + 0.0155]], muj ? 0.0034 : 0.0055, st);
      mancha(C, s * 0.0075, 1.582, 0.005, 0.0035, '50,18,12', 0.75);
      if (may) { trazo(C, [[s * 0.018, 1.585], [s * 0.031, 1.57], [s * 0.034, 1.55]], 0.003, 'rgba(90,45,32,.38)'); trazo(C, [[s * 0.02, 1.612], [s * 0.032, 1.606], [s * 0.044, 1.614]], 0.0025, 'rgba(90,45,32,.35)'); }
      else trazo(C, [[s * 0.017, 1.583], [s * 0.027, 1.573], [s * 0.03, 1.56]], 0.003, 'rgba(110,55,40,.16)');
    }
    if (k === 1 || k === 2) { const a = k === 1 ? 0.32 : 0.78, t = k === 1 ? '70,52,45' : '45,32,25'; for (const [x, y, rx, ry] of [[0, 1.525, 0.075, 0.032], [0.05, 1.55, 0.03, 0.045], [-0.05, 1.55, 0.03, 0.045], [0, 1.575, 0.034, 0.008]]) mancha(C, x, y, rx, ry, t, a); }
    if (may) for (let i = 0; i < 3; i++) trazo(C, [[-0.032, 1.672 + i * 0.011], [0, 1.675 + i * 0.011], [0.032, 1.672 + i * 0.011]], 0.002, 'rgba(90,45,32,.26)');
    // boca y sombra bajo el labio
    const lab = k === 6 ? '150,48,48' : muj ? '176,88,80' : '165,95,82', w = muj ? 0.0215 : 0.0235; C.fillStyle = `rgba(${lab},${k === 6 ? 0.75 : 0.5})`;
    C.beginPath(); C.moveTo(-w, 1.5595); C.quadraticCurveTo(-0.008, 1.567, 0, 1.5635); C.quadraticCurveTo(0.008, 1.567, w, 1.5595); C.quadraticCurveTo(0, muj ? 1.546 : 1.549, -w, 1.5595); C.fill();
    trazo(C, [[-w, 1.56], [0, 1.557], [w, 1.56]], 0.0024, 'rgba(70,22,18,.75)'); mancha(C, 0, 1.544, 0.02, 0.006, '80,35,25', 0.32); trazo(A, [[-w, 1.56], [0, 1.557], [w, 1.56]], 0.006, 'rgba(0,0,0,.7)'); trazo(A, [[-0.014, 1.552], [0, 1.55], [0.014, 1.552]], 0.007, 'rgba(255,255,255,.6)');
  });

  const c = C.getImageData(0, 0, W, H).data, m = M.getImageData(0, 0, W, H).data, a = A.getImageData(0, 0, W / 2, H / 2).data, w2 = W / 2, h2 = H / 2;
  for (let i = 3; i < c.length; i += 4) c[i] = m[i - 3];
  const h = new Float32Array(w2 * h2), rel = new Uint8Array(w2 * h2 * 4);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += a[(Math.min(h2 - 1, Math.max(0, y + j)) * w2 + Math.min(w2 - 1, Math.max(0, x + i))) * 4] * (2 - Math.abs(i)) * (2 - Math.abs(j)); h[y * w2 + x] = s / 16; }
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    const i = y * w2 + x, dx = h[x < w2 - 1 ? i + 1 : i] - h[x ? i - 1 : i], dy = h[y ? i - w2 : i] - h[y < h2 - 1 ? i + w2 : i];
    rel[i * 4] = Math.max(0, Math.min(255, 128 - dx * 1.6)); rel[i * 4 + 1] = Math.max(0, Math.min(255, 128 - dy * 1.6)); rel[i * 4 + 2] = Math.min(255, 36 + h[i] * 0.72); rel[i * 4 + 3] = 255;
  }
  const tex = (d, w, h, srgb) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { color: tex(new Uint8Array(c.buffer), W, H, true), relieve: tex(rel, w2, h2, false) };
}

// ---------------------------------------------------------------- material
// Fila de la textura de datos (una por persona dibujada): 13 huesos × 3 filas de matriz y, desde ASP, el aspecto:
// piel|manga, camisa|celda, pantalón|celda, pelo|cara, calzado|pernera, segundo color|bajo de la camisa,
// (barriga, holgura, complementos, largo del pelo), (escote, largo de la falda, tipo de pelo, calcetín),
// complemento|luz de farola que recibe (positiva en mujeres, negativa en hombres)
const ANCHO = 48, ASP = 39;
const VERT = /* glsl */`
uniform highp sampler2D uGente; attribute vec4 aHueso, aPeso; attribute vec2 aLuz; attribute float aId;
vec4 dato(int i){ return texelFetch(uGente, ivec2(i, int(aId + 0.5)), 0); }
vec4 mA, mB, mC;
void suma(float b, float w){ int k = int(b + 0.5)*3; mA += dato(k)*w; mB += dato(k + 1)*w; mC += dato(k + 2)*w; }
vec3 vestir(vec3 p, vec3 n){
  mA = mB = mC = vec4(0.0); suma(aHueso.x, 1.0 - aPeso.x - aPeso.y); if (aPeso.x > 0.0) suma(aHueso.y, aPeso.x); if (aPeso.y > 0.0) suma(aHueso.z, aPeso.y);
  vec4 A = dato(${ASP + 6}), E = dato(${ASP + 7}); int z = int(aHueso.w + 0.5); float t = aPeso.z, s, off = 0.0; bool fuera = false;
  if (z == 0) off = p.y > dato(${ASP + 5}).w ? aPeso.w*A.y : 0.002;
  else if (z == 1) { s = dato(${ASP}).w; if (t < s) off = 0.004 + (s < 0.6 ? 0.013 : 0.005)*A.y*t*t/(s*s); }
  else if (z == 3) { s = dato(${ASP + 4}).w; if (t < s) off = 0.004 + (s < 0.8 ? 0.015 : 0.011)*A.y*t*t/(s*s); }
  else if (z == 6) p.y -= max(0.0, 1.6 - p.y)*(A.w - 1.0);
  else if (z == 8) { fuera = E.y < 0.01; p.y = 1.045 - (1.045 - p.y)*E.y; }
  else if (z == 9) { if (aHueso.x > 0.5 && aHueso.x < 1.5) p.xz *= mix(vec2(1.0), vec2(0.9, 0.93), step(0.0, dato(${ASP + 8}).w)); fuera = mod(floor(A.z/exp2(t) + 0.01), 2.0) < 0.5; }
  else if (z == 11) fuera = E.z < 1.5;
  if (fuera) mA = mB = mC = vec4(0.0);
  vec4 q = vec4(p + n*(off + aLuz.y*A.x), 1.0); return vec3(dot(mA, q), dot(mB, q), dot(mC, q));
}`;
const VARY = /* glsl */`varying vec4 vR, vZ; varying float vF; flat varying vec4 vA, vB, vC, vD, vE;`;
const FRAG = /* glsl */`
uniform sampler2D uAtl, uRel; uniform float uNight; ${VARY}
vec4 gTx; vec3 gRel; vec2 gUv; float gRug;
void celda(vec2 uv, float col, float fila){ gUv = uv; vec2 e = vec2(8.0, 4.0), v = vec2(uv.x, 1.0 - uv.y), dx = dFdx(v)/e, dy = dFdy(v)/e, q = (vec2(col, fila) + clamp(v, 0.012, 0.988))/e; gTx = textureGrad(uAtl, q, dx, dy); gRel = textureGrad(uRel, q, dx, dy).rgb; }
vec3 aspecto(){
  int z = int(vZ.x + 0.5); vec3 p = vR.xyz, c = vA.rgb; float t = vZ.y, luz = vZ.z, at = vR.w < 0.0 ? 1.0 : 0.0;
  gTx = vec4(1.0, 1.0, 1.0, 0.0); gRel = vec3(0.502, 0.502, 0.5); gRug = 0.9; gUv = p.xy;
  if (z == 0 || z == 1 || z == 3) {
    bool pan = z == 3 || (z == 0 && p.y < vC.w);
    float borde = z == 0 ? 1.0 : z == 1 ? t - vA.w : t - vD.y;   // distancia al final de la manga o de la pernera
    bool piel = z == 0 ? p.y > (vZ.w - (p.z > 0.0 ? vD.x*max(0.0, 1.0 - abs(p.x)/0.075) : 0.0)) : borde > 0.0;
    if (pan) celda(vec2(p.x/0.44 + 0.5, p.y/1.06), vB.w*2.0 + at, 2.0); else celda(vec2((p.x + sign(p.x)*(z == 1 ? -(p.z + 0.008)*(at > 0.5 ? -1.0 : 1.0) : 0.7*smoothstep(0.05, 0.13, abs(p.x))*max(0.0, 0.1 - abs(p.z))))/0.68 + 0.5, (p.y - 0.84)/0.66), vD.z, at);
    if (piel) { c = vE.rgb; gRel = vec3(0.502, 0.502, 0.5); gRug = 0.6; luz *= 0.55 + 0.45*smoothstep(0.0, 0.07, borde); if (z == 3 && t > vE.w) { c = vec3(0.55, 0.54, 0.51); gRug = 0.95; } }
    else {
      c = pan ? vB.rgb : mix(vA.rgb, vC.rgb, gTx.a); c *= gTx.rgb*mix(1.0, gRel.b*2.0, 0.6);
      if (pan && z != 1) c *= 1.0 - 0.4*smoothstep(vC.w - 0.07, vC.w, p.y); if (z == 0 && pan) { if (vC.w > 0.95 && vD.y > 0.2 && p.y > vC.w - 0.034) c = vec3(0.03, 0.022, 0.017); }
      if (z != 0) c *= 1.0 - 0.3*smoothstep(-0.02, -0.008, borde)*step(-0.03, borde);
    }
  } else if (z == 2) { c = vE.rgb; gRug = 0.6; }
  else if (z == 4) { if (p.y < 0.02) c = vA.r > 0.25 ? vec3(0.42) : vA.rgb*0.45; else c *= 0.85 + 0.3*smoothstep(0.02, 0.09, p.y); gRug = 0.6; }
  else if (z == 5 || z == 10) {
    c = vE.rgb; gRug = 0.58; bool pelo = z == 10 && vD.w < 0.5 && (p.y > 1.7 || (p.z < 0.0 && p.y > 1.57)) || z == 10 && vD.w > 0.5 && vD.w < 1.5 && p.z < 0.0 && p.y > 1.57 && p.y < 1.66 || z == 10 && vD.w > 1.5 && (p.y > 1.7 || p.z < 0.02);
    if (pelo) { c = vA.rgb; gRug = 0.6; }
    else if (vR.w > 0.0 && p.z > 0.01) { celda(vec2(p.x/0.2 + 0.5, (p.y - 1.5)/0.25), vB.w, 3.0); c = mix(c, mix(c*gTx.rgb, gTx.rgb, gTx.a), smoothstep(0.01, 0.045, p.z)); }
  } else if (z == 6 || z == 11) { vec2 u = vec2(abs(fract(atan(abs(p.x), p.z)*0.4775) - 0.5)*1.9 + 0.02, (p.y - 1.24)*1.9); celda(u, 7.0, 2.0); c *= gTx.rgb; gRug = 0.52; }
  else if (z == 8) { celda(vec2(abs(fract(atan(abs(p.x), p.z)*0.3183) - 0.5)*1.9 + 0.02, 1.0 - t), 6.0, 2.0); c = mix(c, vC.rgb, gTx.a*vD.x)*gTx.rgb*mix(1.0, gRel.b*2.0, 0.9); }
  else gRug = 0.75;
  return c*luz;
}`;

function materiales(uGente, px) {
  const T = atlas(px), un = { uGente, uAtl: { value: T.color }, uRel: { value: T.relieve }, uNight: G.uNight };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, un);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}\n${VARY}`)
      .replace('#include <beginnormal_vertex>', `vec3 gP = vestir(position, normal), objectNormal = vec3(dot(mA.xyz, normal), dot(mB.xyz, normal), dot(mC.xyz, normal));
        vR = vec4(position, normal.z); vZ = vec4(aHueso.w, aPeso.z, aLuz.x, 1.484 - 0.014*step(0.0, dato(${ASP + 8}).w)); int zv = int(aHueso.w + 0.5);
        vF = abs(dato(${ASP + 8}).w)*(0.5 + 0.45*normalize(objectNormal).y);
        vE = dato(${ASP}); vA = vec4(dato(${ASP + 1}).rgb, vE.w); vB = dato(${ASP + 2}); vC = dato(${ASP + 5}); vec4 E = dato(${ASP + 7}); vD = vec4(E.x, dato(${ASP + 4}).w, dato(${ASP + 1}).w, E.z); vE.w = E.w;
        if (zv == 4) vA = dato(${ASP + 4}); else if (zv == 5) vB = dato(${ASP + 3}); else if (zv == 6 || zv == 11) vA = dato(${ASP + 3}); else if (zv == 10) { vA = dato(${ASP + 3}); vB = vA; }
        else if (zv == 7 || zv == 9) vA = dato(${ASP + 8}); else if (zv == 8) { vD.x = vD.z == ${FLORES}.0 ? 1.0 : 0.0; if (vB.w >= 0.0) { vA = vB; vD.x = 0.0; } }`)
      .replace('#include <begin_vertex>', 'vec3 transformed = gP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG}`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = aspecto();')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0, 0.72, 0.44)*vF*uNight;')
      .replace('#include <normal_fragment_maps>', `{ vec3 e0 = dFdx(-vViewPosition), e1 = dFdy(-vViewPosition); vec2 s0 = dFdx(gUv), s1 = dFdy(gUv), r = (gRel.xy - 0.502)*1.25;
        vec3 p1 = cross(e1, normal), p0 = cross(normal, e0), Tg = p1*s0.x + p0*s1.x, Bt = p1*s0.y + p0*s1.y; float d = max(dot(Tg, Tg), dot(Bt, Bt));
        if (d > 0.0) normal = normalize(normal + (Tg*r.x + Bt*r.y)*inversesqrt(d)); }`);
  };
  const sombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  sombra.onBeforeCompile = (sh) => { sh.uniforms.uGente = uGente; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <begin_vertex>', 'vec3 transformed = vestir(position, normal);'); };
  // sombra de contacto: dos manchas suaves, una bajo cada pie
  const pie = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  pie.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPie; varying vec2 vM;').replace('#include <begin_vertex>', 'vM = position.xz*2.0; vec3 transformed = aPie.xyz + position*aPie.w;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM;').replace('#include <map_fragment>', 'float mr = 1.0 - min(1.0, length(vM)); diffuseColor.a = 0.8*mr*mr*(1.5 - 0.5*mr);');
  };
  return { mat, sombra, pie };
}

// ---------------------------------------------------------------- matrices de 3×3 (por filas) para la marcha
const giraX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 9; i += 3) { const y = m[i + 1], z = m[i + 2]; m[i + 1] = y * c + z * s; m[i + 2] = z * c - y * s; } return m; };
const giraY = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 9; i += 3) { const x = m[i], z = m[i + 2]; m[i] = x * c - z * s; m[i + 2] = x * s + z * c; } return m; };
const giraZ = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 9; i += 3) { const x = m[i], y = m[i + 1]; m[i] = x * c + y * s; m[i + 1] = y * c - x * s; } return m; };
const copia = (m, o) => { for (let i = 0; i < 9; i++) m[i] = o[i]; return m; };
const uno = (m) => { m.fill(0); m[0] = m[4] = m[8] = 1; return m; };
const M = Array.from({ length: 13 }, () => new Float64Array(9)), J = Array.from({ length: 13 }, () => [0, 0, 0]);   // giro y articulación de cada hueso
// articulación hija: padre + giro·(desplazamiento en reposo)
const cuelga = (h, p, a, b, sx = 1) => { const m = M[p], x = (b[0] - a[0]) * sx, y = b[1] - a[1], z = b[2] - a[2]; for (let i = 0; i < 3; i++) J[h][i] = J[p][i] + m[i * 3] * x + m[i * 3 + 1] * y + m[i * 3 + 2] * z; };
const campana = (f, m, s) => { let d = f - m; d -= Math.round(d); return Math.exp(-(d / s) * (d / s)); };   // sobre el ciclo del paso (0…1)

export class People {
  constructor(world, graph, scene, max = 70) {
    this.w = world; this.g = graph; this.max = max; this.list = []; this.rnd = mulberry(77);
    const filas = max + 1;
    this.datos = new Float32Array(ANCHO * 4 * filas);
    this.tex = new THREE.DataTexture(this.datos, ANCHO, filas, THREE.RGBAFormat, THREE.FloatType);
    const { mat, sombra, pie } = materiales({ value: this.tex }, max <= 80 ? 128 : 256);
    const modulo = (g) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aId', a);
      const m = new THREE.Mesh(g, mat); m.customDepthMaterial = sombra; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; scene.add(m); return { m, g, a, n: 0 };
    };
    const P = pelos();
    this.parts = { h: modulo(cuerpo('h')), m: modulo(cuerpo('m')), falda: modulo(falda(new Cuerpo(), 12, 4).geometria()), compl: modulo(complementos()), lejos: modulo(cuerpo('h', true)) };
    for (const k in P) this.parts[k] = modulo(P[k]);
    const gp = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    this.pies = new THREE.InstancedBufferAttribute(new Float32Array(max * 8), 4); this.pies.setUsage(THREE.DynamicDrawUsage); gp.setAttribute('aPie', this.pies); gp.instanceCount = 0;
    this.manchas = new THREE.Mesh(gp, pie); this.manchas.frustumCulled = false; this.manchas.renderOrder = 1; scene.add(this.manchas);
    // aristas de cada cruce, para seguir andando por otra calle al llegar a la esquina
    this.adj = new Map();
    for (const e of graph.edges) for (const n of [e.a, e.b]) { let l = this.adj.get(n); if (!l) this.adj.set(n, l = []); l.push(e); }
    // pasos de cebra reales para cruzar a mitad de calle
    this.xgrid = new Map();
    (world.d.crossings || []).forEach(([x, z], i) => { const k = Math.floor(x / 20) * 100000 + Math.floor(z / 20); (this.xgrid.get(k) || this.xgrid.set(k, []).get(k)).push([x, z, i]); });
    this._v = new THREE.Vector3(); this._fr = new THREE.Frustum(); this._pm = new THREE.Matrix4(); this._sp = new THREE.Sphere();
  }

  newPerson(kid, old) {
    old = old && !kid;
    const r = this.rnd, elige = (l) => l[Math.floor(r() * l.length)], col = (h) => new THREE.Color(h);
    const female = r() < 0.5, skirt = female && !kid && r() < 0.35, dress = skirt && r() < 0.6;
    const shorts = !skirt && !old && r() < (kid ? 0.7 : 0.4), sleeves = r() < (old ? 0.5 : 0.28);
    const sinMangas = female && !sleeves && r() < 0.25;
    const skin = col(SKIN[Math.floor(r() ** 1.35 * SKIN.length)]); skin.multiplyScalar(0.94 + r() * 0.1);
    const x = r();
    let corte = dress ? (x < 0.5 ? LISA : FLORES) : kid ? (x < 0.5 ? LISA : RAYAS)
      : female ? (sleeves ? (x < 0.35 ? CAMISA : x < 0.65 ? JERSEY : CHAQUETA) : x < 0.5 ? LISA : x < 0.68 ? RAYAS : x < 0.85 ? FLORES : POLO)
        : sleeves ? (x < 0.4 ? CAMISA : x < 0.65 ? CUADROS : x < 0.85 ? CHAQUETA : JERSEY) : x < 0.42 ? LISA : x < 0.55 ? RAYAS : x < 0.78 ? POLO : x < 0.9 ? CAMISA : CUADROS;
    const shirt = col(elige(SHIRTS)), pants = col(skirt ? elige(SKIRTS) : elige(PANTS));
    // segundo color: rayas, cuadros o estampado que contrasten, o la camiseta de debajo de la chaqueta
    const claro = shirt.r + shirt.g + shirt.b > 0.9, second = col(corte === CHAQUETA ? (claro ? '#4a545e' : '#cfccc4') : claro ? elige(['#3d4c62', '#7a4a45', '#5c6b5a', '#6a6a70']) : elige(['#cdc8bc', '#a9b1b8', '#bfa88c']));
    const bald = !female && !kid && r() < (old ? 0.35 : 0.1), cap = !female && !old && !bald && r() < 0.16, bun = female && r() < (old ? 0.45 : 0.3), long = female && !bun && r() < (old ? 0.35 : 0.85);
    const wide = 0.95 + r() * 0.15 + (old ? 0.05 : 0), fat = kid ? r() * 0.012 : Math.max(-0.008, (wide - 1) * 0.22 + (r() - 0.5) * 0.03 + (old ? 0.012 : 0) - (female ? 0.008 : 0));
    const c = r(), bag = kid ? (c < 0.25 ? 1 : -1) : female ? (c < 0.38 ? 0 : c < 0.48 ? 1 : c < 0.62 ? 2 : -1) : c < 0.16 ? 1 : c < 0.28 ? 2 : c < 0.33 ? 0 : -1;
    const phone = !kid && bag !== 2 && r() < 0.12, tucked = !skirt && (corte === CAMISA || corte === CUADROS) && r() < 0.4 || old && r() < 0.4;
    const hair = col(old ? elige(['#b9b4ad', '#94908a', '#6f6a65', '#cbc7c1']) : elige(HAIR));
    const cara = (female ? 4 : 0) + (old ? 3 : kid ? 0 : Math.floor(r() * 3));
    const compl = col(bag === 2 ? elige(['#a9a392', '#8e9a88', '#7f8b96', '#b7a58a']) : cap || bag === 1 ? elige(['#2f3a4a', '#3d463f', '#5b3b36', '#2a2a2c', '#7f7763']) : elige(COMPL));
    const manga = sleeves ? 0.985 : sinMangas ? -0.1 : 0.415, pierna = skirt ? 0.12 : shorts ? 0.4 : 1.1;
    const p = {
      female, kid, old, sc: kid ? 0.58 + r() * 0.16 : (old ? 0.93 : (female ? 0.91 : 0.98) + r() * 0.09), wide,
      ph: r() * 6.28, phone, bag, gesto: r(), corto: !bald && !cap && !bun && !long, melena: long, recogido: bun, gorra: cap, falda: skirt,
      cab: kid ? 1.3 : female ? 0.97 : 1, asp: new Float32Array(36),
    };
    const o3 = (i, k, w) => p.asp.set([k.r, k.g, k.b, w], i * 4);
    o3(0, skin, manga); o3(1, shirt, corte); o3(2, dress ? shirt : pants, dress ? -1 : shorts ? 1 : Math.floor(r() * 2.6)); o3(3, hair, cara); o3(4, col(elige(SHOES)), pierna); o3(5, second, tucked ? 1.02 : 0.885);
    p.asp.set([fat, skirt ? 0.4 : 0.55 + r() * 0.75, (bag >= 0 ? 1 << bag : 0) + (phone ? 8 : 0), long ? (r() < 0.5 ? 0.35 + r() * 0.3 : 0.9 + r() * 0.5) : 1], 24);
    p.asp.set([corte === FLORES ? 0.045 : corte === CAMISA || corte === CUADROS ? 0.05 : corte === CHAQUETA ? 0.02 : 0.012, skirt ? (old ? 1.15 : 0.95 + r() * 0.35) : 0, bald ? 1 : long ? 2 : 0, !skirt && r() < 0.7 ? 0.86 : 2], 28);
    o3(8, compl, female ? 0.01 : -0.01);
    return p;
  }

  // busca un banco libre cerca para sentar a alguien
  freeBench(P) {
    const d = this.w.d, [ci, cj] = d.chunkOf(P.x, P.z);
    const taken = new Set(this.list.filter(p => p.bench).map(p => p.bench));
    for (let t = 0; t < 6; t++) {
      const c = this.w.chunks.get(d.key(ci + Math.floor(this.rnd() * 3) - 1, cj + Math.floor(this.rnd() * 3) - 1));
      const bs = c?.knock?.filter(o => o[3] && o[3].type === 'prop' && o[3].k === 2 && o[3].alive);
      if (!bs || !bs.length) continue;
      const b = bs[Math.floor(this.rnd() * bs.length)][3];
      const dd = Math.hypot(b.x - P.x, b.z - P.z);
      if (dd > 40 && dd < 170 && !taken.has(b)) return b;
    }
    return null;
  }

  // ¿la acera de ese lado cae sobre otra calzada? Pasa en la mediana de las avenidas de dos calzadas: por ahí no se anda
  calzada(e, lado) {
    const M = this._calz ||= new Map(), k = e.id * 2 + (lado > 0 ? 1 : 0); let v = M.get(k); if (v !== undefined) return v;
    const off = (e.road.width / 2 + 1.6) * lado; let n = 0;
    for (const t of [0.25, 0.5, 0.75]) {
      const q = this.g.pointAt(e, e.len * t, {}), o = this.g.nearest(q.x - q.tz * off, q.z + q.tx * off, 1, u => u !== e && u.road !== e.road && /residential|living|tertiary|secondary|primary|unclassified|trunk/.test(u.road.kind));
      if (o && o.d < o.e.road.width / 2 + 0.3) n++;
    }
    M.set(k, v = n > 1); return v;
  }
  spawn(P, want) {
    const r = this.rnd;
    // gente sentada en bancos
    if (r() < 0.12) {
      const b = this.freeBench(P);
      if (b) {
        const n = r() < 0.5 ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const old = r() < 0.4; let p = this.newPerson(false, old); while (p.falda) p = this.newPerson(false, old);   // sentados, siempre con pantalón
          const off = n === 1 ? (r() - 0.5) * 0.8 : (i ? 0.38 : -0.38);
          Object.assign(p, { mode: 'sit', bench: b, x: b.x + Math.cos(b.a) * off, z: b.z - Math.sin(b.a) * off, h: b.a, y0: b.y + 0.05 });
          this.list.push(p);
        }
        return;
      }
    }
    const a = r() * 6.28, rad = 40 + r() * 140;
    const x = P.x + Math.cos(a) * rad, z = P.z + Math.sin(a) * rad;
    const nr = this.g.nearest(x, z, 1, e => /residential|living|tertiary|secondary|primary|unclassified/.test(e.road.kind));
    if (!nr || nr.d > 25) return;
    if (this.w.d.buildingsNear(x, z).length < 6) return;
    let side = r() < 0.5 ? 1 : -1; if (this.calzada(nr.e, side)) side = -side; if (this.calzada(nr.e, side)) return;
    const off0 = nr.e.road.width / 2 + 1.0 + r() * 1.1;
    { const p0 = this.g.pointAt(nr.e, nr.s, {}); if (insideBuilding(this.w.d, p0.x - p0.tz * off0 * side, p0.z + p0.tx * off0 * side)) return; }
    // corrillo parado charlando
    if (r() < 0.14) {
      const n = 2 + Math.floor(r() * 3), p0 = this.g.pointAt(nr.e, nr.s, {});
      const cx = p0.x - p0.tz * off0 * side, cz = p0.z + p0.tx * off0 * side;
      { const q = this.g.nearest(cx, cz, 1, e => !/track/.test(e.road.kind)); if (q && q.d < q.e.road.width / 2 + 0.9) return; }   // junto a una esquina caerían en la otra calle
      for (let i = 0; i < n && this.list.length < want; i++) {
        const ang = i / n * 6.28 + r() * 0.4, p = this.newPerson(r() < 0.1, r() < 0.2);
        Object.assign(p, { mode: 'idle', x: cx + Math.cos(ang) * 0.55, z: cz + Math.sin(ang) * 0.55, h: Math.atan2(-Math.cos(ang), -Math.sin(ang)), e: nr.e, s: nr.s, side, off: off0 });
        this.list.push(p);
      }
      return;
    }
    // grupos que pasean: 1 a 3 personas, familias con niños, gente mayor despacio
    const group = r() < 0.55 ? 1 : r() < 0.7 ? 2 : 3;
    const dir = r() < 0.5 ? 1 : -1;
    const old = r() < 0.15, sp = old ? 0.75 + r() * 0.2 : 1.1 + r() * 0.45;
    for (let gi = 0; gi < group && this.list.length < want; gi++) {
      const kid = gi > 0 && group === 3 && r() < 0.7;
      const p = this.newPerson(kid, old);
      Object.assign(p, { mode: 'walk', e: nr.e, s: nr.s + gi * 0.9 * dir, dir, side, off: off0 + (gi % 2) * 0.7, sp: kid ? sp * 1.05 : sp, x, z, h: 0, dodge: 0 });
      this.list.push(p);
    }
  }

  zebraNear(x, z, r) {
    const ci = Math.floor(x / 20), cj = Math.floor(z / 20);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of this.xgrid.get((ci + i) * 100000 + cj + j) || []) if (Math.hypot(c[0] - x, c[1] - z) < r) return c;
    return null;
  }
  cruza(p, x, z) { p.mode = 'cross'; p.cx0 = p.x - (p.ox || 0); p.cz0 = p.z - (p.oz || 0); p.cx1 = x; p.cz1 = z; p.ct = 0; p.esp = 0; p.cl = Math.max(1, Math.hypot(x - p.cx0, z - p.cz0)); }
  // ¿puede poner el pie en la calzada? Mira el camino que le queda contra cada vehículo: su tamaño, por dónde viene y cuánto tarda
  libre(p, player) {
    const T = (1 - p.ct) * p.cl / (p.sp * 1.15) + 0.8, dx = p.cx1 - p.x, dz = p.cz1 - p.z;
    const choca = (c, margen) => {
      const f = c.forward, L = c.spec.L / 2, W = c.spec.W / 2 + 0.7, va = c.vel ? c.vel.x * f.x + c.vel.y * f.y : 0, v = Math.abs(va) > 0.1 ? va : c.speed || 0;
      if (Math.hypot(c.pos.x - p.x, c.pos.z - p.z) > p.cl + L + Math.abs(v) * T + margen) return false;
      for (let k = 0; k <= 4; k++) { // puntos del recorrido contra la franja que va a barrer el vehículo
        const x = p.x + dx * k / 4 - c.pos.x, z = p.z + dz * k / 4 - c.pos.z, a = x * f.x + z * f.y, l = Math.abs(-x * f.y + z * f.x);
        if (l < W && a > -L - 0.6 - (v < -0.1 ? margen - v * T : 0) && a < L + (v < -0.1 ? 0.6 : margen + v * T)) return true;
      }
      return false;
    };
    if (choca(player, 5)) return false;
    for (const c of window.__game?.traffic?.cars || []) if (Math.abs(c.pos.x - p.x) < 60 && Math.abs(c.pos.z - p.z) < 60 && choca(c, (c.speed || 0) > 0.5 ? 3 : 1)) return false;
    return true;
  }
  // nadie atraviesa nada: empuja a la persona fuera de la caja del vehículo (con holgura h) por el lado más cercano
  // con `paso` (vehículo en marcha) además se aparta de lado ese poco: si no, el morro la iría empujando calle adelante
  fueraDe(c, x, z, h, out, paso = 0) {
    const f = c.forward, L = c.spec.L / 2 + h, W = c.spec.W / 2 + h, dx = x - c.pos.x, dz = z - c.pos.z;
    const a = dx * f.x + dz * f.y, l = -dx * f.y + dz * f.x; if (Math.abs(a) >= L || Math.abs(l) >= W) return false;
    const ea = L - Math.abs(a), el = W - Math.abs(l);
    if (paso && el >= ea) { const s = (l < 0 ? -1 : 1) * Math.min(el, paso), t = (a < 0 ? -1 : 1) * ea; out.x = f.x * t - f.y * s; out.z = f.y * t + f.x * s; return true; }
    if (el < ea) { const s = (l < 0 ? -1 : 1) * el; out.x = -f.y * s; out.z = f.x * s; } else { const s = (a < 0 ? -1 : 1) * ea; out.x = f.x * s; out.z = f.y * s; }
    return true;
  }
  morro(c, d) { const f = c.forward, m = this._mo ||= { pos: {}, spec: {}, forward: null }; m.forward = f; m.pos.x = c.pos.x + f.x * d / 2; m.pos.z = c.pos.z + f.y * d / 2; m.spec.L = c.spec.L + d; m.spec.W = c.spec.W; return m; }
  // ¿el paso siguiente cae encima de un vehículo?
  tapado(p, player, autos, out) {
    const x = p.x + Math.sin(p.h) * 0.75, z = p.z + Math.cos(p.h) * 0.75;
    if (this.fueraDe(player, x, z, 0.35, out)) return true;
    for (const c of autos) if (this.fueraDe(c, x, z, 0.3, out)) return true;
    return false;
  }
  // rodea contenedores, farolas, árboles, bancos y a la gente que viene de frente: devuelve cuánto apartarse de lado y si hay que pararse
  rodea(p, x, z, hx, hz, cerca) {
    let la = 0, para = false; const R = 0.3;
    const mira = (ox, oz, r, mano) => {
      const dx = ox - x, dz = oz - z; if (Math.abs(dx) > 3.2 || Math.abs(dz) > 3.2) return;
      const a = dx * hx + dz * hz, l = -dx * hz + dz * hx, rr = r + R; if (a < -rr || a > rr + 1.7 || Math.abs(l) >= rr) return;
      let s = mano || p.lado || (l > 0 ? -1 : 1), d = l + s * rr;
      if (!mano && insideBuilding(this.w.d, x - hz * d, z + hx * d)) { s = -s; d = l + s * rr; }
      if (Math.abs(d) > Math.abs(la)) { la = d; p.lado = s; }
      if (a > 0 && a < rr + 0.35 && Math.abs((p.la || 0) - l) < rr * 0.8) para = true;
    };
    for (const o of cerca.obs) if (!o[3] || o[3].alive) mira(o[0], o[1], o[2], 0);
    for (const q of cerca.gente) if (q !== p) {
      const cs = q.mode === 'walk' ? Math.sin(q.h) * hx + Math.cos(q.h) * hz : 0; if (cs > 0.3 && !(q.quieto > 0.4)) continue; // los que van en el mismo sentido no estorban, salvo que estén parados
      mira(q.x, q.z, 0.24, q.mode === 'walk' ? 1 : 0); // al cruzarse, cada uno por su derecha
    }
    if (!la) p.lado = 0;
    return { la, para };
  }
  // mira con quién va a coincidir en el próximo segundo y medio y da el paso de lado a tiempo: m/s hacia su derecha (+) o su izquierda
  // de frente, cada uno por su derecha; si se cortan el paso en ángulo, hacia el lado por el que ya iban a pasar
  esquiva(p, gente) {
    const vx = p.vx || 0, vz = p.vz || 0, dx = -Math.cos(p.h), dz = Math.sin(p.h); let e = 0; if (Math.hypot(vx, vz) < 0.2) return 0;
    for (const q of gente) if (q !== p && q.mode !== 'sit') {
      const x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z); if (d > 4.5) continue;
      const wx = (q.vx || 0) - vx, wz = (q.vz || 0) - vz, w = wx * wx + wz * wz; if (w < 0.09) continue;   // al mismo paso: van juntos
      const t = -(x * wx + z * wz) / w; if (t <= 0 || t > 1.6) continue;
      const mx = x + wx * t, mz = z + wz * t, m = Math.hypot(mx, mz); if (m > 0.62) continue;
      const l = mx * dx + mz * dz, frente = vx * (q.vx || 0) + vz * (q.vz || 0) < -0.5, s = frente && Math.abs(l) < 0.3 ? 1 : l > 0 ? -1 : l < 0 ? 1 : 1;
      const f = s * (0.62 - m) * 1.5 / Math.max(0.35, t); if (Math.abs(f) > Math.abs(e)) e = f;
    }
    return Math.max(-1.1, Math.min(1.1, e));
  }
  // dos cuerpos no ocupan el mismo sitio: se reparte la separación entre los dos, y nadie acaba metido en un vehículo
  separa(junto, autos, player, obs, dt) {
    const R = 0.46, out = this._out;
    for (let v = 0; v < 2; v++) for (let i = 0; i < junto.length; i++) { const p = junto[i]; if (p.mode === 'sit') continue;
      for (let j = i + 1; j < junto.length; j++) { const q = junto[j], dx = p.x - q.x, dz = p.z - q.z; if (dx > R || dx < -R || dz > R || dz < -R || q.mode === 'sit') continue;
        const d = Math.hypot(dx, dz); if (d >= R) continue;
        const a = d > 0.02 ? Math.atan2(dz, dx) : p.ph, m = Math.min((R - d) / 2, Math.max(0.02, 2.2 * dt)) / (v + 1), pq = p.mode === 'idle' ? 0.3 : 1, qq = q.mode === 'idle' ? 0.3 : 1;
        for (const [o, k] of [[p, pq], [q, -qq]]) { const x = o.x + Math.cos(a) * m * k, z = o.z + Math.sin(a) * m * k; if (this.fueraDe(player, x, z, 0.3, out) || autos.some(c => Math.abs(c.pos.x - x) < 7 && Math.abs(c.pos.z - z) < 7 && this.fueraDe(c, x, z, 0.3, out)) || obs.some(b => (!b[3] || b[3].alive) && Math.abs(b[0] - x) < b[2] + 0.1 && Math.abs(b[1] - z) < b[2] + 0.1 && Math.hypot(b[0] - x, b[1] - z) < b[2] + 0.1)) continue; o.ox += x - o.x; o.oz += z - o.z; o.x = o.fx = x; o.z = o.fz = z; }
      } }
    // lo último, los vehículos: quien haya quedado dentro de uno sale del todo
    for (const p of junto) if (p.mode !== 'sit') for (const c of [player, ...autos]) if (Math.abs(c.pos.x - p.x) < 8 && Math.abs(c.pos.z - p.z) < 8 && this.fueraDe(c, p.x, p.z, 0.03, out)) { p.x += out.x; p.z += out.z; p.ox += out.x; p.oz += out.z; p.fx = p.x; p.fz = p.z; }
  }
  // al llegar al final de la calle: girar en la esquina o cruzar
  nextEdge(p) {
    const node = p.dir > 0 ? p.e.b : p.e.a;
    const opts = (this.adj.get(node) || []).filter(e => e !== p.e && /residential|living|tertiary|secondary|primary|unclassified|service/.test(e.road.kind));
    if (!opts.length) { p.dir = -p.dir; return; }
    const e2 = opts[Math.floor(this.rnd() * opts.length)];
    const dir2 = e2.a === node ? 1 : -1, s2 = dir2 > 0 ? 0 : e2.len;
    const pt = this.g.pointAt(e2, s2, {}), off = e2.road.width / 2 + 1.0 + this.rnd() * 1.0;
    const near = [1, -1].filter(sd => !this.calzada(e2, sd)).map(sd => ({ sd, x: pt.x - pt.tz * off * sd, z: pt.z + pt.tx * off * sd }))
      .map(c => ({ ...c, d: Math.hypot(c.x - p.x, c.z - p.z) })).sort((a, b) => a.d - b.d);
    // a veces se cruza al otro lado (por la esquina, como en un paso de cebra)
    if (!near.length) { p.dir = -p.dir; return; }
    const cross = this.rnd() < 0.25 && near[1]?.d < 30;
    const tgt = cross ? near[1] : near[0];
    if (insideBuilding(this.w.d, tgt.x, tgt.z)) { p.dir = -p.dir; return; }
    p.e = e2; p.dir = dir2; p.s = s2 + dir2 * 0.5; p.side = tgt.sd; p.off = off;
    if (tgt.d > 2.5) this.cruza(p, tgt.x, tgt.z);
  }

  update(dt, player) {
    const P = player.pos;
    this.list = this.list.filter(p => Math.hypot(p.x - P.x, p.z - P.z) < 200);
    const hr = (window.__game?.sky.hour ?? 12), late = hr < 7 || hr > 23.5 ? 0.25 : hr < 9 ? 0.6 : 1;
    const want = Math.round(this.max * late * (1 - G.uRain.value * 0.7));
    while (this.list.length > want + 6) this.list.pop();
    for (let t = 0; t < 10 && this.list.length < want; t++) this.spawn(P, want);
    const pf = player.forward, pspd = player.speed;
    // solo se dibujan los que caen en pantalla; los lejanos, con el modelo simple
    const cam = window.__game?.camera;
    if (cam) { cam.updateMatrixWorld(); this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this._fr.setFromProjectionMatrix(this._pm); }
    const cx = cam ? cam.position.x : P.x, cz = cam ? cam.position.z : P.z;
    let i = 0; for (const k in this.parts) this.parts[k].n = 0;
    this.nm = 0;
    // lo que estorba al andar, solo cerca del jugador (es lo que se ve)
    const obs = window.__game?.obstacles || [], autos = (window.__game?.traffic?.cars || []).filter(c => Math.abs(c.pos.x - P.x) < 65 && Math.abs(c.pos.z - P.z) < 65);
    const junto = this.list.filter(p => Math.abs(p.x - P.x) < 60 && Math.abs(p.z - P.z) < 60), out = this._out ||= { x: 0, z: 0 }, cerca = { obs, gente: junto };
    for (const p of this.list) {
      let moving = 0; const visto = Math.abs(p.x - P.x) < 60 && Math.abs(p.z - P.z) < 60;
      p.ox ||= 0; p.oz ||= 0;
      if (p.mode === 'walk') {
        // si algo le corta el paso, se aparta; si aún no cabe, espera
        const via = visto ? this.rodea(p, p.x + Math.cos(p.h) * (p.la || 0), p.z - Math.sin(p.h) * (p.la || 0), Math.sin(p.h), Math.cos(p.h), cerca) : null;
        const la = via ? via.la : 0; p.la = (p.la || 0) + Math.max(-1.1 * dt, Math.min(1.1 * dt, la - (p.la || 0)));
        let paso = via?.para ? 0.15 : 1; if (visto && this.tapado(p, player, autos, out)) paso = 0;
        // no cabe: a los pocos segundos se da la vuelta, cada cual a su tiempo
        if (visto && Math.hypot(p.ox, p.oz) > 1.8 && !(p.vuelve > 0)) paso = 0;   // encajado entre obstáculos: su recorrido no sigue sin él
        p.vuelve = Math.max(0, (p.vuelve || 0) - dt); p.quieto = paso < 1 ? (p.quieto || 0) + dt : 0; if (p.quieto > 3 + (p.ph % 1) * 2) { p.quieto = 0; p.vuelve = 4; p.dir = -p.dir; p.lado = 0; }
        p.s += p.sp * p.dir * dt * paso;
        if (p.s > p.e.len || p.s < 0) { p.s = Math.max(0, Math.min(p.e.len, p.s)); this.nextEdge(p); }
        if (p.mode === 'walk') {
          const pt = this.g.pointAt(p.e, p.s, {});
          let off = p.off * p.side;
          off += (p.la || 0) * p.dir; // de «a su derecha» a «a la derecha de la calle»
          const dx = p.x - P.x, dz = p.z - P.z, along = dx * pf.x + dz * pf.y, lat = dx * -pf.y + dz * pf.x;
          // si va por la calzada y le llega un vehículo despacio, también se hace a un lado
          if (along > -2 && along < (pspd > 3 ? 4 + pspd * 0.8 : 11) && Math.abs(lat) < (pspd > 3 ? 2.6 : 1.9)) p.dodge = Math.min(2.2, p.dodge + dt * 4);
          else p.dodge = Math.max(0, p.dodge - dt * 0.8);
          off += p.side * p.dodge;
          let nx = pt.x - pt.tz * off, nz = pt.z + pt.tx * off;
          if (insideBuilding(this.w.d, nx, nz)) { const o2 = (p.e.road.width / 2 + 0.6) * p.side; nx = pt.x - pt.tz * o2; nz = pt.z + pt.tx * o2; }
          const th = Math.atan2(nx - p.x, nz - p.z);
          const and = Math.hypot(nx - p.x, nz - p.z) / Math.max(dt, 1e-3);
          if (and > 0.25) p.h = lerpAngle(p.h, Math.atan2(pt.tx * p.dir, pt.tz * p.dir), Math.min(1, dt * 6));
          p.x = nx; p.z = nz; moving = p.sp * paso;
          // al llegar a un paso de cebra, a veces se cruza al otro lado
          const zc = this.zebraNear(p.x, p.z, p.e.road.width / 2 + 3.5);
          if (zc && zc[2] !== p.lastZ) {
            p.lastZ = zc[2];
            if (this.rnd() < 0.45 && p.dodge < 0.1 && !this.calzada(p.e, -p.side)) {
              const o = p.off * p.side;
              this.cruza(p, pt.x + pt.tz * o, pt.z - pt.tx * o); p.side = -p.side; p.la = 0;
            }
          }
        }
      } else if (p.mode === 'cross') {
        // cruza en línea recta: espera en el bordillo hasta tener hueco; ya en la calzada, aprieta el paso o se detiene
        const bx = p.cx0 + (p.cx1 - p.cx0) * p.ct, bz = p.cz0 + (p.cz1 - p.cz0) * p.ct;
        const hx = (p.cx1 - p.cx0) / p.cl, hz = (p.cz1 - p.cz0) / p.cl;
        let ritmo = 1.15;
        if (visto) {
          const ok = this.libre(p, player);
          if (p.ct < 0.12) { if (!ok) ritmo = 0; }
          else if (!ok) { // ¿ya está delante del camión? sale de ahí deprisa; si no ha llegado, se para antes
            const dx = p.x - P.x, dz = p.z - P.z, l = dx * -pf.y + dz * pf.x, W = player.spec.W / 2 + 0.7, entra = l * (hx * -pf.y + hz * pf.x) < 0;
            ritmo = !entra ? 2.2 : Math.abs(l) < W + 1.6 ? 0 : 1.15;
          }
          p.h0 = p.h; p.h = Math.atan2(hx, hz); if (ritmo && this.tapado(p, player, autos, out)) ritmo = 0; p.h = p.h0;
          p.vuelve = Math.max(0, (p.vuelve || 0) - dt); if (p.ct >= 0.12 && Math.hypot(p.ox, p.oz) > 1.8 && !p.vuelve) ritmo = 0;
        }
        p.esp = ritmo ? 0 : (p.esp || 0) + dt;
        // harto de esperar a un vehículo parado: vuelve a su acera y sigue andando
        if (p.esp > (p.ct < 0.12 ? 7 : 2.5)) { p.esp = 0; if (p.ct < 0.12) { p.mode = 'walk'; const q = this.g.nearest(p.x, p.z, 1, e => e === p.e); if (q) p.s = q.s; p.side = -p.side; p.ox = p.oz = 0; } else { p.vuelve = 4; [p.cx0, p.cx1] = [p.cx1, p.cx0]; [p.cz0, p.cz1] = [p.cz1, p.cz0]; p.ct = 1 - p.ct; p.side = -p.side; } }
        if (p.mode === 'cross') {
          p.ct += p.sp * ritmo * dt / p.cl; const t = Math.min(1, p.ct);
          if (ritmo) p.h = lerpAngle(p.h, Math.atan2(p.cx1 - p.cx0, p.cz1 - p.cz0), Math.min(1, dt * 8)); moving = p.sp * ritmo;
          p.x = p.cx0 + (p.cx1 - p.cx0) * t; p.z = p.cz0 + (p.cz1 - p.cz0) * t;
          if (t >= 1) { p.mode = 'walk'; p.la = 0; }
        } else { p.x = bx; p.z = bz; }
      } else if (p.mode === 'idle') { p.x = p.bx ??= p.x; p.z = p.bz ??= p.z; }
      // esquinas y cambios de acera sin tirones: la diferencia se recorre andando
      if (visto && p.fx !== undefined && (p.mode === 'walk' || p.mode === 'cross')) { const jx = p.fx - p.x - p.ox, jz = p.fz - p.z - p.oz, j = Math.hypot(jx, jz); if (j > 0.12 + 4 * dt && j < 5) { p.ox += jx; p.oz += jz; } }
      // si un vehículo llega a rozarle, se aparta de un salto y luego vuelve a su sitio poco a poco: nunca se atraviesan
      if (visto && p.mode !== 'sit') {
        const vuelta = Math.exp(-dt * 0.9), ax = p.ox * vuelta, az = p.oz * vuelta; let toca = false;
        let x = p.x + ax, z = p.z + az;
        for (const c of [player, ...autos]) if (this.fueraDe(c, x, z, 0.38, out, Math.max(0, Math.abs(c.speed || 0) - 0.5) * 1.2 * dt)) { x += out.x; z += out.z; toca = true; }
        // ni dentro de otra persona ni de una farola o un contenedor (también quien espera o charla)
        if (!toca) {
          if (p.mode !== 'idle') { const e = this.esquiva(p, junto), k = e * dt; if (k) { x -= Math.cos(p.h) * k; z += Math.sin(p.h) * k; } }
          for (const o of obs) if ((!o[3] || o[3].alive)) { const dx = x - o[0], dz = z - o[1], r = o[2] + 0.2; if (Math.abs(dx) < r && Math.abs(dz) < r) { const d = Math.hypot(dx, dz) || 0.01; if (d < r) { x += dx / d * (r - d); z += dz / d * (r - d); } } }
        }
        // camión en marcha: el hueco que va a ocupar enseguida también se despeja, hacia el lado más cercano
        const sale = !toca && pspd > 1.5 && player.vel.dot(pf) > 0 && p.mode === 'cross' && this.fueraDe(this.morro(player, pspd * 2), x, z, 0.3, out); if (sale) { x += out.x; z += out.z; }
        const qx = x - p.x - p.ox, qz = z - p.z - p.oz, q = Math.hypot(qx, qz), mx = (toca ? Math.max(6, pspd * 1.6) : sale ? 2.8 : 1.8) * dt, k = q > mx ? mx / q : 1;
        p.ox += qx * k; p.oz += qz * k; if ((toca || sale) && q > 0.02) moving = Math.max(moving, 2.4);
        if (Math.hypot(p.ox, p.oz) < 0.01) p.ox = p.oz = 0;
      } else p.ox = p.oz = 0;
      p.x += p.ox; p.z += p.oz; p.fx = p.x; p.fz = p.z; p.mov = moving;
    }
    this.separa(junto, autos, player, obs, dt);
    for (const p of this.list) {
      if (i >= this.max) break;
      const moving = p.mov || 0;
      if (p.ux !== undefined && dt > 0) { const k = Math.min(1, dt * 8), a = (p.x - p.ux) / dt, b = (p.z - p.uz) / dt; if (a * a + b * b < 25) { p.vx = (p.vx || 0) + (a - (p.vx || 0)) * k; p.vz = (p.vz || 0) + (b - (p.vz || 0)) * k; } } p.ux = p.x; p.uz = p.z;
      if (moving) p.ph = (p.ph + dt * 5.2 * Math.sqrt(moving / 1.35) / p.sc) % (2 * Math.PI);
      if (cam && !this._fr.intersectsSphere(this._sp.set(this._v.set(p.x, this.w.groundAt(p.x, p.z) + 0.9, p.z), 1.2))) continue;
      this.pose(p, i++, moving, Math.hypot(p.x - cx, p.z - cz));
    }
    this.tex.needsUpdate = i > 0;
    for (const k in this.parts) { const q = this.parts[k]; q.g.instanceCount = q.n; q.m.visible = q.n > 0; if (q.n) { q.a.clearUpdateRanges(); q.a.addUpdateRange(0, q.n); q.a.needsUpdate = true; } }
    this.manchas.geometry.instanceCount = this.nm; this.manchas.visible = this.nm > 0; this.pies.needsUpdate = true;
  }

  // postura de una persona: ángulos de la marcha, matrices de los 13 huesos y módulos que se dibujan
  pose(p, i, moving, dist) {
    const S = p.female ? REP.m : REP.h, T = G.uTime.value, sit = p.mode === 'sit', anda = !sit && moving > 0.05;
    const y0 = sit ? p.y0 : this.w.groundAt(p.x, p.z), F = p.ph / (2 * Math.PI);
    const fl = [0, 0], ro = [0, 0], pi = [0, 0], br = [0, 0], co = [0, 0], ab = [0, 0], tw = [0, 0];   // cadera, rodilla, pie, hombro, codo, separación y giro del antebrazo
    let lean = p.old ? 0.1 : 0.03, gc = 0, gp = 0, cae = 0, vaiven = 0, mira = 0, baja = p.old ? 0.06 : 0;
    if (sit) {
      fl[0] = 1.5; fl[1] = 1.44; ro[0] = 1.5 + 0.12 * Math.sin(p.gesto * 9); ro[1] = 1.4; br[0] = 0.32; br[1] = 0.28; co[0] = 0.85; co[1] = 0.95; ab[0] = ab[1] = -0.02; tw[0] = tw[1] = 0.8; lean = -0.06 + (p.old ? 0.16 : 0);
      mira = Math.sin(T * 0.23 + p.ph) * 0.45;
    } else if (anda) {
      // amplitud para que el pie de apoyo no patine: la zancada depende de la velocidad y de la talla
      const A = Math.min(0.5, 0.36 * Math.sqrt(moving / 1.35)) * (p.old ? 0.85 : 1);
      for (let k = 0; k < 2; k++) {
        const f = F + k * 0.5, s = Math.cos(f * 2 * Math.PI);
        fl[k] = 0.1 + A * s + 0.06 * campana(f, 0.8, 0.12);
        ro[k] = 0.07 + 0.2 * campana(f, 0.13, 0.09) + 0.95 * campana(f, 0.72, 0.125) + (p.old ? 0.06 : 0);
        pi[k] = -0.3 * campana(f, 0.98, 0.07) + 0.75 * campana(f, 0.6, 0.1) - 0.08 * campana(f, 0.85, 0.08);
        br[k] = 0.04 - (A * 0.95 - 0.04) * s; co[k] = 0.16 + 0.22 * (0.5 - 0.5 * s); tw[k] = 0.25;
      }
      gc = 0.09 * Math.cos(p.ph); gp = -0.1 * Math.cos(p.ph); cae = 0.035 * Math.sin(p.ph); vaiven = -0.016 * Math.sin(p.ph); lean += 0.025; mira = Math.sin(T * 0.31 + p.gesto * 40) * 0.18;
    } else {
      // de pie: el peso en una pierna, el tronco respira y las manos acompañan la charla
      const peso = Math.sin(T * 0.22 + p.gesto * 30), q = peso * 0.5 + 0.5, h = Math.sin(T * 1.7 + p.ph) * Math.max(0, Math.sin(T * 0.37 + p.ph * 3));
      fl[0] = 0.02 + 0.16 * q; ro[0] = 0.05 + 0.3 * q; fl[1] = 0.02 + 0.16 * (1 - q); ro[1] = 0.05 + 0.3 * (1 - q);
      vaiven = -0.03 * peso; cae = -0.05 * peso; gp = 0.05 * peso; mira = Math.sin(T * 0.4 + p.ph) * 0.3; br[0] = 0.02; br[1] = 0.05; co[0] = 0.18; co[1] = 0.2; tw[0] = tw[1] = 0.35;
      if (p.gesto < 0.4) { br[0] = 0.3 + 0.12 * h; co[0] = 1.25 + 0.35 * h; tw[0] = 0.9; ab[0] = 0.06; } else if (p.gesto < 0.55) { ab[1] = 0.62; br[1] = -0.25; co[1] = 1.55; tw[1] = -0.2; }
      baja += Math.sin(T * 0.9 + p.ph) * 0.03;
    }
    if (p.bag === 2) { br[1] *= 0.25; co[1] = 0.06; ab[1] = 0.1; tw[1] = 0; }
    if (p.phone) { br[1] = 0.42; co[1] = 1.75; ab[1] = 0.02; tw[1] = 1.35; if (!anda) { baja += 0.32; mira *= 0.3; } else baja += 0.16; }
    const gordo = 0.05 + Math.max(0, p.asp[24]) * 2.2;

    // cadena de huesos en el espacio de la persona, con la cadera en el origen
    J[0][0] = vaiven; J[0][1] = 0; J[0][2] = 0;
    giraZ(giraY(uno(M[0]), gc), cae); const cad0 = [0, S.cad[1], 0];
    cuelga(1, 0, cad0, S.cin); giraX(giraZ(giraY(uno(M[1]), gp), -cae * 0.7), lean);
    cuelga(2, 1, S.cin, S.cue); giraX(giraY(uno(M[2]), mira), baja);
    let suelo = 0;
    for (let k = 0; k < 2; k++) {
      const sd = k ? -1 : 1, mu = 3 + k, es = 5 + k, pe = 7 + k, bz = 9 + k, an = 11 + k;
      cuelga(mu, 0, cad0, [S.cad[0] * sd, S.cad[1], S.cad[2]]); giraX(giraZ(giraY(uno(M[mu]), sd * 0.06), sd * (sit ? 0.05 : -0.012)), -fl[k]);
      cuelga(es, mu, S.cad, S.rod, sd); giraX(copia(M[es], M[mu]), ro[k]);
      cuelga(pe, es, S.rod, S.tob, sd); giraX(giraY(uno(M[pe]), sd * 0.13), pi[k]);
      for (const [y, z] of [[-0.083, -0.065], [-0.083, 0.13]]) suelo = Math.min(suelo, J[pe][1] + M[pe][4] * y + M[pe][5] * z);
      cuelga(bz, 1, S.cin, [S.hom[0] * sd, S.hom[1], S.hom[2]]); giraX(giraZ(giraY(uno(M[bz]), gp), sd * (gordo - 0.09 + ab[k])), -br[k]);
      cuelga(an, bz, S.hom, S.cod, sd); giraY(giraX(giraY(copia(M[an], M[bz]), -sd * (k && p.phone ? 0.62 : 0.18) * Math.min(1, co[k])), -co[k]), sd * tw[k]);
    }
    const alto = sit ? 0.5 : -suelo, hz = sit ? -0.12 : 0;

    // a la textura: giro de rumbo, talla y traslación; cada hueso resta su articulación en reposo
    const D = this.datos, c = Math.cos(p.h) * p.sc, s = Math.sin(p.h) * p.sc, base = i * ANCHO * 4;
    const rep = [cad0, S.cin, S.cue, S.cad, S.cad, S.rod, S.rod, S.tob, S.tob, S.hom, S.hom, S.cod, S.cod];
    for (let b = 0; b < 13; b++) {
      const m = M[b], j = J[b], q = rep[b], e = b === 2 ? p.cab : 1, qx = b > 2 && !(b & 1) ? -q[0] : q[0];
      const tx = j[0] - e * (m[0] * qx + m[1] * q[1] + m[2] * q[2]), ty = j[1] + alto - e * (m[3] * qx + m[4] * q[1] + m[5] * q[2]), tz = j[2] + hz - e * (m[6] * qx + m[7] * q[1] + m[8] * q[2]);
      const o = base + b * 12, cc = c * e, ss = s * e, sy = p.sc * e;
      for (let k = 0; k < 3; k++) { D[o + k] = m[k] * cc + m[6 + k] * ss; D[o + 4 + k] = m[3 + k] * sy; D[o + 8 + k] = m[6 + k] * cc - m[k] * ss; }
      D[o + 3] = p.x + tx * c + tz * s; D[o + 7] = y0 + ty * p.sc; D[o + 11] = p.z + tz * c - tx * s;
    }
    if (G.uNight.value > 0.02 && !(T < p.tf)) { p.tf = T + 0.4; p.asp[35] = Math.sign(p.asp[35]) * (0.01 + this.farola(p.x, p.z)); }
    D.set(p.asp, base + ASP * 4);
    const pon = (k) => { const q = this.parts[k]; q.a.array[q.n++] = i; };
    if (dist > LEJOS) { if (p.gorra) D.set(p.asp.subarray(32, 35), base + (ASP + 3) * 4); pon('lejos'); }
    else {
      pon(p.female ? 'm' : 'h'); if (p.falda) pon('falda'); if (p.bag >= 0 || p.phone) pon('compl');
      for (const k of ['corto', 'melena', 'recogido', 'gorra']) if (p[k]) pon(k);
    }
    if (dist < MANCHA) for (let k = 0; k < 2; k++) {
      const o = base + (7 + k) * 12, t = S.tob, x = (k ? -1 : 1) * t[0], alza = Math.max(0, (J[7 + k][1] + alto - t[1]));
      this.pies.array.set([D[o] * x + D[o + 2] * 0.05 + D[o + 3], y0 + 0.02, D[o + 8] * x + D[o + 10] * 0.05 + D[o + 11], (0.58 - Math.min(0.3, alza)) * p.sc], this.nm++ * 4);
    }
  }

  // luz de las farolas cercanas, con el mismo alcance que sus charcos en el suelo
  farola(x, z) {
    const d = this.w.d, [ci, cj] = d.chunkOf(x, z); if (ci < 0 || cj < 0 || ci >= d.nx || cj >= d.nz) return 0;
    let g = 0; for (const l of d.lampsBy[d.key(ci, cj)]) { const r = Math.hypot(x - l[0], z - l[1]); if (r < 11) g += (1 - r / 11) * 0.78; }
    g = Math.min(1, g); return g * g * 1.5;
  }

  // para que la IA del tráfico frene ante peatones que cruzan o esquivan
  check(c, fn) { for (const p of this.list) if (p.mode === 'cross' || p.dodge > 0.5) fn(p.x, p.z); }
}

function lerpAngle(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
