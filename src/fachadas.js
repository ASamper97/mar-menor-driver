// Fachadas por pueblo: estilo, color, bajo y cubierta de cada edificio (data/fachadas.json, tools/realidad.py) y la
// gramática que reparte los huecos en cada pared. El sombreador y la geometría cercana comparten kits y azar, así que
// balcones, rejas y toldos en relieve caen justo encima de los pintados. Guía de estilo y fuentes: docs/REALIDAD.md.
import * as THREE from 'three';
import { G } from './sky.js';
import { NOISE } from './materials.js';
import { uDet, uDetC, DETAIL_GLSL, DETAIL_COLOR_GLSL } from './detail.js';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const DEC = new Uint8Array(128); for (let i = 0; i < 64; i++) DEC[B64.charCodeAt(i)] = i;

// ---------------------------------------------------------------- kits de fachada (medidas en metros)
// bay: ancho de módulo · ww, wh, sill: ventana · gh: altura del bajo · dw: puerta de balcón · bw: vuelo a lo largo (≥9 corrido)
// bm: 0 sin balcón, 1 barandilla, 2 peto de obra, 3 terraza metida, 4 mirador · pb: parte de columnas con balcón
// zh, zm: zócalo (0 no, 1 pintado, 2 mampostería, 3 azulejo, 4 aplacado) · rec: recercado · rem: remate (0 peto, 1 cornisa, 2 alero, 3 losa)
// lad: ladrillo (0 no, 1 todo, 0,5 entre forjados) · fo: forjado visto · ac: aires · per: persiana (0 blanca 1 crema 2 madera 3 verde 4 gris 5 varias)
// car: carpintería (0 blanca 1 anodizada 2 madera 3 bronce 5 varias) · rej: rejas · gar: garajes · ac_: acabado (0 liso 1 tirolesa 2 despiece 3 chapa)
// pue: puerta (0 madera 1 metal y vidrio 2 mezcla) · cie: terrazas cerradas con aluminio · tol: toldos · des: desconchado · cab: cables vistos
const D0 = { bay: 3.2, ww: 1.2, wh: 1.25, sill: 0.95, gh: 3, dw: 1.4, bw: 2.4, bm: 0, pb: 0, zh: 0.9, zm: 1, rec: 0, rem: 0, lad: 0, fo: 0, ac: 0.12, per: 5, car: 5, rej: 0.7, gar: 0.3, ac_: 0, pue: 2, cie: 0, tol: 0.05, des: 0.3, cab: 0.6 };
export const KITS = [
  /* 0 casa baja  */ { ww: 1.1, wh: 1.35, sill: 0.85, bay: 2.7, zh: 1.0, zm: 3, rej: 0.95, gar: 0.3, rem: 1, pue: 2, ac: 0.08, des: 0.45 },
  /* 1 casa 2-3 p */ { ww: 1.2, wh: 1.2, bay: 3.0, bm: 1, pb: 0.6, bw: 2.6, zh: 0.95, zm: 4, rej: 0.8, gar: 0.6, rem: 0, ac: 0.18, tol: 0.1, des: 0.2 },
  /* 2 labrador   */ { ww: 0.95, wh: 1.5, sill: 0.75, bay: 2.9, zh: 0.8, zm: 1, rec: 0, rej: 1, gar: 0, rem: 2, per: 2, car: 2, pue: 0, ac: 0.03, des: 0.8, bm: 1, pb: 0.3, bw: 1.6, dw: 1.05 },
  /* 3 modernista */ { ww: 1.05, wh: 2.3, sill: 0.12, bay: 2.6, gh: 3.9, dw: 1.05, bm: 1, pb: 1, bw: 1.7, zh: 0.9, zm: 4, rec: 0.18, rem: 1, per: 2, car: 2, rej: 1, gar: 0, pue: 0, ac: 0.02, ac_: 2, des: 0.35 },
  /* 4 bloque 60  */ { ww: 1.25, wh: 1.2, bay: 3.1, gh: 3.1, bm: 1, pb: 0.4, bw: 2.4, zh: 0.8, zm: 4, rem: 3, fo: 0.6, lad: 0.5, ac: 0.25, tol: 0.15, cie: 0.3, gar: 0.15, des: 0.25 },
  /* 5 bloque 80  */ { ww: 1.4, wh: 1.2, bay: 3.5, gh: 3.6, dw: 2.2, bm: 3, pb: 0.5, bw: 3.1, zh: 0.6, zm: 4, rem: 0, lad: 1, fo: 0.5, ac: 0.22, tol: 0.3, cie: 0.35, gar: 0.2, car: 3, des: 0 },
  /* 6 bloque 2000*/ { ww: 1.3, wh: 1.2, bay: 3.5, gh: 3.5, dw: 2.0, bm: 2, pb: 0.45, bw: 3.0, zh: 0.9, zm: 4, rem: 0, ac: 0.08, tol: 0.2, gar: 0.3, car: 0, per: 0, ac_: 2, des: 0, cab: 0.1 },
  /* 7 dúplex     */ { ww: 1.3, wh: 1.2, bay: 3.1, dw: 1.8, bm: 2, pb: 0.4, bw: 2.6, zh: 0.8, zm: 4, rec: 0.12, rem: 2, ac: 0.1, tol: 0.15, gar: 0.75, car: 0, per: 0, pue: 1, des: 0, cab: 0.1 },
  /* 8 chalé      */ { ww: 1.4, wh: 1.2, bay: 3.8, bm: 1, pb: 0.35, bw: 3.0, dw: 1.8, zh: 0.8, zm: 2, rem: 2, per: 5, rej: 0.8, gar: 0.3, ac: 0.12, tol: 0.2, des: 0.1, cab: 0 },
  /* 9 nave       */ { bay: 5, ww: 2.2, wh: 0.9, sill: 3.2, zh: 0, zm: 0, ac_: 3, ac: 0, rej: 0, gar: 1, cab: 0, des: 0, bm: 0 },
  /*10 torre      */ { ww: 1.5, wh: 1.2, bay: 3.6, gh: 3.6, dw: 2.4, bm: 3, pb: 0.75, bw: 3.6, zh: 0, zm: 0, rem: 0, fo: 1, tol: 0.35, cie: 0.2, ac: 0.12, car: 0, per: 0, des: 0, cab: 0, gar: 0 },
  /*11 público    */ { ww: 1.8, wh: 1.4, sill: 1.0, bay: 3.2, gh: 3.4, zh: 0.9, zm: 4, rem: 3, fo: 0.5, ac: 0.1, rej: 0.6, gar: 0, pue: 1, car: 1, per: 1, des: 0.1, cab: 0.2 },
  /*12 iglesia    */ { ww: 0.9, wh: 2.6, sill: 3.6, bay: 5, zh: 0.8, zm: 2, rem: 2, ac: 0, rej: 0, gar: 0, pue: 0, car: 2, per: 2, des: 0.3, cab: 0 },
  /*13 invernadero*/ { ac_: 4, zm: 0, zh: 0 },
  /*14 caseta     */ { bay: 4, ww: 0.8, wh: 0.7, sill: 1.2, zh: 0, zm: 0, rej: 0.5, gar: 0.6, ac: 0, cab: 0.1, des: 0.6 },
  // --- medidos en foto, tramo de la ruta de Cartagena (Casas de Corea y de Filipinas, 1954-60)
  /*15 Corea      */ { ww: 1.0, wh: 1.15, sill: 1.0, bay: 2.65, gh: 3.15, dw: 1.5, bm: 4, pb: 0.34, bw: 2.0, zh: 0.8, zm: 2, rem: 2, per: 5, car: 0, rej: 0.9, gar: 0, ac: 0.3, tol: 0.12, cie: 0.55, des: 0.9, cab: 1, ac_: 1 },
  // --- bloque de ladrillo pardo y bandas de hormigón de la avenida (Cartagena, 1975-90)
  /*16 pardo      */ { ww: 1.3, wh: 1.2, bay: 3.4, gh: 3.7, dw: 2.4, bm: 3, pb: 0.55, bw: 3.2, zh: 0, zm: 0, rem: 3, lad: 1, fo: 1, ac: 0.2, tol: 0.2, cie: 0.5, car: 3, per: 1, des: 0, cab: 0.1, gar: 0.1 },
  // --- medidos en foto, casco de Dolores de Pacheco (tipo de pueblo del Campo de Cartagena)
  /*17 visera     */ { ww: 1.3, wh: 1.25, sill: 0.95, bay: 3.0, zh: 0.95, zm: 2, rej: 1, gar: 0.5, rem: 3, pue: 1, ac: 0.2, des: 0.25, cab: 0.8, per: 1 },
  /*18 de pueblo  */ { ww: 1.25, wh: 1.2, bay: 3.2, gh: 3.4, dw: 1.7, bm: 1, pb: 0.5, bw: 2.8, zh: 0.95, zm: 2, rem: 3, fo: 0.3, rej: 0.9, gar: 0.6, ac: 0.25, tol: 0.18, cie: 0.1, des: 0.25, cab: 0.7 },
  /*19 cantería   */ { ww: 1.5, wh: 1.9, sill: 2.6, bay: 4.6, gh: 4.6, zh: 1.9, zm: 2, rec: 0.22, rem: 1, lad: 1, per: 5, car: 5, rej: 1, gar: 0, pue: 0, ac: 0, tol: 0, des: 0, cab: 0.1 },
].map(k => ({ ...D0, ...k }));
const COLS = [['bay', 'ww', 'wh', 'sill'], ['gh', 'dw', 'bw', 'bm'], ['pb', 'zh', 'zm', 'rec'], ['rem', 'lad', 'fo', 'ac'], ['per', 'car', 'rej', 'gar'], ['ac_', 'pue', 'cie', 'tol'], ['des', 'cab', 'bay', 'bay']];

// ---------------------------------------------------------------- azar compartido por el sombreador y la geometría
const RN = new Uint8Array(65536); { let a = 77031; for (let i = 0; i < 65536; i++) { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; RN[i] = (t ^ (t >>> 14)) >>> 24; } }
const rn = (s, a, b) => RN[(((s >> 8) + b * 59 + a * 11) & 255) * 256 + ((s + a * 37) & 255)] / 255;
export const semilla = (i) => (Math.imul(i, 2654435761) >>> 0) & 65535;

let tex = null;
const near = (data, w, h, fmt, type) => { const t = new THREE.DataTexture(data, w, h, fmt, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
const uPal = { value: null }, uCerca = { value: 0 };
function texturas() {
  if (tex) return tex;
  const w = COLS.length, K = new Float32Array(w * KITS.length * 4);
  KITS.forEach((k, j) => COLS.forEach((c, i) => c.forEach((n, q) => { K[(j * w + i) * 4 + q] = k[n]; })));
  return tex = { kit: near(K, w, KITS.length, THREE.RGBAFormat, THREE.FloatType), rnd: near(RN, 256, 256, THREE.RedFormat, THREE.UnsignedByteType) };
}

// ---------------------------------------------------------------- datos por edificio
// reserva si falta el archivo: estilo por tipo y altura, colores neutros y todas las paredes a la calle
const PAL0 = ['#f1ebdd', '#e6d8bd', '#dcc7a5', '#efe9dc', '#cbb596', '#b98c6e', '#e9e4d8', '#a9adb1'];
const KIND_KIT = { industrial: 9, church: 12, greenhouse: 13, small: 14, civic: 11, tower: 10, hotel: 10 };
export class Fachadas {
  constructor(d) {
    this.d = d; this.lista = false; this.j = null; this.pal = PAL0; this.off = null;
    this.ponerPaleta(PAL0);
    this.carga = this.cargar().catch(e => console.warn('fachadas: sin datos, estilo de reserva', e.message)).finally(() => { this.lista = true; });
  }
  async cargar() {
    const r = await fetch(this.d.base + 'data/fachadas.json'); if (!r.ok) throw new Error(r.status);
    const j = await r.json(), n = this.d.buildings.length;
    const off = new Uint32Array(n + 1); for (let i = 0; i < n; i++) off[i + 1] = off[i] + this.d.buildings[i].p.length / 2;
    if (j.n !== n || j.aristas !== off[n]) throw new Error('no corresponde a este world.json');
    for (const k of ['kit', 'col', 'aco', 'bajo', 'cub']) if (j[k].length !== n) throw new Error('longitud de ' + k);
    this.j = j; this.off = off; this.pal = j.pal; this.ponerPaleta(j.pal);
  }
  ponerPaleta(p) {
    const D = new Uint8Array(64 * 4), c = new THREE.Color(); this.lin = p.map(h => new THREE.Color(h));
    this.lin.forEach((v, i) => { c.copy(v); D[i * 4] = Math.sqrt(c.r) * 255; D[i * 4 + 1] = Math.sqrt(c.g) * 255; D[i * 4 + 2] = Math.sqrt(c.b) * 255; });
    uPal.value = near(D, 64, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  }
  // { kit, col (THREE.Color lineal), aco (índice), bajo, cub }
  de(b) {
    const j = this.j, i = b.i;
    if (j) return { kit: Math.min(DEC[j.kit.charCodeAt(i)], KITS.length - 1), col: this.lin[DEC[j.col.charCodeAt(i)]] || this.lin[0], aco: DEC[j.aco.charCodeAt(i)], bajo: DEC[j.bajo.charCodeAt(i)], cub: DEC[j.cub.charCodeAt(i)] };
    const s = semilla(i), fl = plantas(b.h);
    const kit = KIND_KIT[b.kind] ?? (fl <= 1 ? 0 : b.kind === 'house' ? 1 : fl <= 3 ? 4 : 5);
    return { kit, col: this.lin[s % 7], aco: 7, bajo: b.kind === 'commercial' ? 2 : 0, cub: b.roof ? 1 : 0 };
  }
  // pared q del edificio: 0 patio o trasera, 1 calle, 2 medianera, 3 tapada por el vecino
  pared(b, q) { if (!this.j) return 1; const k = this.off[b.i] + q; return (DEC[this.j.par.charCodeAt((k / 3) | 0)] >> ((k % 3) * 2)) & 3; }
}
export const plantas = (h) => Math.max(1, Math.round((h - 0.7) / 3.05));

// ---------------------------------------------------------------- reparto de huecos (igual que en GLSL: huecos())
// devuelve [{t, u0, v0, u1, v1, i, f, bal, f0}]; t: 1 ventana, 2 escaparate, 3 puerta, 4 persiana metálica, 5 terraza, 6 garaje
export function medidas(K, L, H) {
  const nf = plantas(H), gh = nf > 1 ? Math.min(K.gh, H - 0.7 - (nf - 1) * 2.6) : H, fh = nf > 1 ? (H - 0.55 - gh) / (nf - 1) : 100;
  const n = L < 1.7 ? 0 : Math.max(1, Math.floor(L / K.bay + 0.4)); return { nf, gh, fh, n, bw: n ? L / n : L };
}
export function huecosBajo(K, M, s, tipo, prin, bajo) {
  const out = [], { n, bw, gh } = M; if (!n || tipo === 2) return out;
  const ds = n >= 3 && rn(s, 1, 1) < 0.45 ? n >> 1 : rn(s, 2, 1) < 0.5 ? 0 : n - 1, gs = n < 2 || bw < 2.65 || rn(s, 3, 1) >= K.gar ? -1 : ds === 0 ? n - 1 : 0;
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * bw, r = rn(s, i + 5, 0); let t = 1;
    if (tipo === 0) t = r < 0.55 ? 1 : 0;
    else if (bajo >= 2) t = prin && i === ds && n > 2 ? 3 : r < 0.22 ? 4 : 2;
    else if (bajo === 1) t = prin && i % 6 === ds % 6 ? 3 : r < 0.3 ? 6 : r < 0.62 ? 4 : r < 0.8 ? 1 : 0;
    else t = prin && (i === ds || (n > 8 && i % 7 === ds % 7)) ? 3 : prin && i === gs ? 6 : 1;
    if (!t) continue;
    const w = t === 1 ? Math.min(K.ww, bw - 0.5) : t === 3 ? Math.min(bajo ? 1.7 : 1.15, bw - 0.4) : t === 6 ? Math.min(2.7, bw - 0.3) : bw - 0.36;
    const h = t === 1 ? [Math.min(K.sill, 1.05), Math.min(K.sill, 1.05) + Math.min(K.wh, 1.5)] : t === 3 ? [0.04, 2.25] : t === 6 ? [0, 2.35] : [0, Math.min(2.75, gh - 0.45)];
    out.push({ t, u0: c - w / 2, u1: c + w / 2, v0: h[0], v1: h[1], i, f: 0, f0: 0, reja: t === 1 && rn(s, i + 40, 2) < K.rej });
  }
  return out;
}
export function huecosAltos(K, M, s, tipo) {
  const out = [], { n, bw, gh, fh, nf } = M; if (!n || tipo === 2) return out;
  const sim = rn(s, 9, 9) < 0.6;
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * bw, si = sim ? Math.min(i, n - 1 - i) : i, r = rn(s, si + 3, 1), bal = tipo === 1 && K.bm > 0 && r < K.pb;
    if (tipo === 0 && r > 0.7) continue;
    for (let f = 1; f < nf; f++) {
      const f0 = gh + (f - 1) * fh;
      if (bal && K.bm === 3) { const w = Math.min(K.bw, bw - 0.2); out.push({ t: 5, bal: 3, u0: c - w / 2, u1: c + w / 2, v0: f0 + 0.1, v1: f0 + Math.min(2.6, fh - 0.3), i, f, f0 }); }
      else if (bal) { const w = Math.min(K.dw, bw - 0.5); out.push({ t: 1, bal: K.bm, u0: c - w / 2, u1: c + w / 2, v0: f0 + 0.14, v1: f0 + 2.3, i, f, f0 }); }
      else { const w = Math.min(K.ww, bw - 0.5) * (tipo === 0 ? 0.85 : 1), v = K.sill < 0.3 && tipo === 0 ? 0.9 : K.sill; out.push({ t: 1, bal: 0, u0: c - w / 2, u1: c + w / 2, v0: f0 + v, v1: f0 + Math.min(v + K.wh, fh - 0.3), i, f, f0 }); }
    }
  }
  return out;
}

// ---------------------------------------------------------------- rótulos genéricos: 2 columnas x 12 filas (el orden lo usa tools/realidad.py)
const PALABRAS = ['PANADERÍA', 'FARMACIA', 'CAFETERÍA', 'FERRETERÍA', 'PELUQUERÍA', 'FRUTERÍA', 'ALIMENTACIÓN', 'ZAPATERÍA', 'BAR', 'LIBRERÍA', 'ESTANCO', 'CARNICERÍA', 'ÓPTICA', 'FLORISTERÍA', 'MODA', 'RESTAURANTE', 'SUPERMERCADO', 'BANCO', 'PIZZERÍA', 'CLÍNICA', 'PESCADERÍA', 'PAPELERÍA', 'HELADERÍA', 'TALLER'];
let signTex = null;
function rotulos() {
  if (signTex) return signTex;
  const F = ['700 62px Georgia, serif', '900 62px "Arial Narrow", Arial, sans-serif', '600 58px "Trebuchet MS", Verdana, sans-serif', '700 58px Arial, sans-serif'];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  PALABRAS.forEach((w, i) => { x.font = F[(i * 7) % 4]; x.fillText(w, (i % 2) * 512 + 256, (Math.floor(i / 2) + 0.53) * 1024 / 12, 470); });
  signTex = new THREE.CanvasTexture(c); signTex.anisotropy = 8; return signTex;
}

// ---------------------------------------------------------------- cubiertas reales: los cuatro trozos de ortofoto fina más cercanos
const LADO = 1024, uAzo = { value: null }, uAzoP = { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }; let capasAzo = [];
export function prepararAzoteas() {
  const D = new Uint8Array(LADO * LADO * 16).fill(128), t = new THREE.DataArrayTexture(D, LADO, LADO, 4); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  uAzo.value = t; capasAzo = [null, null, null, null];
}
// trozos: [{ clave, x0, z0, d }] ordenados por distancia; img(clave) devuelve la imagen o null mientras baja. Sube como mucho uno por llamada.
let lienzo = null;
export function actualizarAzoteas(trozos, img) {
  const t = uAzo.value; if (!t) return; const q = trozos.slice(0, 4);
  for (const c of q) {
    if (capasAzo.includes(c.clave)) continue; const im = img(c.clave); if (!im) continue;
    const i = capasAzo.findIndex(k => !k || !q.some(o => o.clave === k)); if (i < 0) return;
    if (!lienzo) { lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = LADO; } const x = lienzo.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, LADO, LADO); t.image.data.set(x.getImageData(0, 0, LADO, LADO).data, i * LADO * LADO * 4); t.addLayerUpdate(i); t.needsUpdate = true;
    capasAzo[i] = c.clave; uAzoP.value[i].set(c.x0, c.z0, 1); return;
  }
}

// ---------------------------------------------------------------- sombreador de edificios
// Atributos: aUv = (metros a lo largo de la pared, metros de altura) · aB = (semilla, tipo, altura, cubierta)
// aS = (kit, pared + 4 si es la principal, bajo, color de acento) · aL = (semilla de 16 bits, largo de la pared en cm)
const uniformes = (sh) => {
  const t = texturas();
  Object.assign(sh.uniforms, { uAzo, uAzoP, uKit: { value: t.kit }, uRnd: { value: t.rnd }, uPal, uCerca, uSigns: { value: rotulos() }, uZenith: G.uZenith, uHorizon: G.uHorizon, uDet, uDetC, uSunDir: G.uSunDir, uNight: G.uNight, uWet: G.uWet, uTime: G.uTime });
};
const COMUN = /* glsl */`
  uniform highp sampler2D uKit, uRnd, uPal; uniform float uNight, uWet, uTime, uCerca; uniform vec3 uSunDir, uZenith, uHorizon;
  vec3 pal(float i){ vec3 c = texelFetch(uPal, ivec2(int(i + 0.5), 0), 0).rgb; return c*c; }
  // lo que refleja un cristal a pie de calle: las casas de enfrente recortadas contra el cielo
  vec3 streetRef(vec3 R){ float az = atan(R.x, R.z)*7.0; float top = 0.16 + 0.3*hsh(vec2(floor(az), 3.)); float hz = smoothstep(top-0.02, top+0.02, R.y);
    vec3 cs = mix(vec3(0.34,0.31,0.27), vec3(0.2,0.2,0.21), hsh(vec2(floor(az), 8.)))*(0.7 + 0.3*step(0.45, fract(R.y*14.))*step(0.4, fract(az*3.)));
    return mix(cs*(R.y < 0. ? 0.6 : 1.0), mix(uHorizon, uZenith, clamp(R.y*1.3, 0., 1.)), hz); }
  vec3 persiana(float k, float r){ int i = k > 4.5 ? int(r*5.) : int(k + 0.5); return i == 0 ? vec3(0.82,0.82,0.79) : i == 1 ? vec3(0.70,0.62,0.47) : i == 2 ? vec3(0.27,0.15,0.08) : i == 3 ? vec3(0.10,0.22,0.15) : vec3(0.45,0.46,0.46); }
  vec3 carpinteria(float k, float r){ int i = k > 4.5 ? int(r*4.) : int(k + 0.5); return i == 0 ? vec3(0.83,0.83,0.81) : i == 1 ? vec3(0.50,0.51,0.51) : i == 2 ? vec3(0.22,0.12,0.06) : vec3(0.13,0.09,0.06); }`;
export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    uniformes(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aB, aS; attribute vec2 aUv, aL; flat varying vec4 vB, vS; flat varying vec2 vL; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vB = aB; vS = aS; vL = aL; vF = aUv; vWPos = (modelMatrix*vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      flat varying vec4 vB, vS; flat varying vec2 vL; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN; ${NOISE}
      uniform sampler2D uSigns; ${DETAIL_GLSL} ${DETAIL_COLOR_GLSL} ${COMUN}
      float fRo, fWin, fGlass, fMetal, fSh; vec3 fEmit, fT, fB; vec2 fRel; vec4 fNo;
      uniform highp sampler2DArray uAzo; uniform vec3 uAzoP[4];
      float azotea(vec2 p, out vec3 c){ c = vec3(0.0); vec2 gx = dFdx(p), gy = dFdy(p); if (max(length(gx), length(gy)) < 1.1) { gx = vec2(1.1, 0.0); gy = vec2(0.0, 1.1); } gx /= 500.0; gy /= 500.0;   // de cerca solo se usa el color: el grano lo pone el material escaneado
        for (int i = 0; i < 4; i++) { vec2 u = (p - uAzoP[i].xy)/500.0; if (uAzoP[i].z > 0.5 && u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0) { c = pow(textureGrad(uAzo, vec3(u, float(i)), gx, gy).rgb, vec3(2.2))*0.9; return 1.0; } } return 0.0; }
      vec4 kt(int c){ return texelFetch(uKit, ivec2(c, int(vS.x + 0.5)), 0); }
      float rn(int a, int b){ int s = int(vL.x + 0.5); return texelFetch(uRnd, ivec2((s + a*37) & 255, ((s >> 8) + b*59 + a*11) & 255), 0).r; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      fWin = 0.; fGlass = 0.; fMetal = 0.; fEmit = vec3(0.); fRel = vec2(0.); fNo = vec4(0.); fSh = 1.; fRo = 0.9;
      float seed = floor(vB.x*4096.+0.5)/4096.; float H = vB.z; float rw = floor(vB.w+0.5); float roofTop = mod(rw, 2.0); bool realRoof = rw >= 2.0 && rw < 3.5;
      vec3 wall = diffuseColor.rgb;
      if (vWN.y < -0.5) { fT = vec3(1.,0.,0.); fB = vec3(0.,0.,1.); diffuseColor.rgb = wall*mix(1.0, det(vWPos.xz*0.5, 1.0).z, 0.8); }   // envés de aleros
      else if (vWN.y > 0.5) {
        vec2 q = vWPos.xz, dn = length(vWN.xz) > 0.04 ? normalize(vWN.xz) : vec2(0.,1.), ac = vec2(-dn.y, dn.x);
        fT = vec3(ac.x, 0., ac.y); fB = vec3(dn.x, 0., dn.y);
        if (rw > 3.5 && rw < 4.5) { vec3 t = det(q*0.6, 2.0); fRel = t.xy*0.5; diffuseColor.rgb = wall*mix(1.0, t.z, 0.8); }
        else if (roofTop > 0.5) {
          // teja, alineada con la caída del faldón
          vec2 tq = vec2(dot(q, ac), dot(q, dn)/max(vWN.y, 0.3))*0.5; vec3 t = det(tq, 3.0); fRel = t.xy*1.1; vec4 tc = detC(tq, 3.0); fRo = tc.a;
          vec3 base = realRoof ? mix(wall*1.12, vec3(0.40,0.205,0.12)*(0.8 + 0.5*seed), 0.45) : mix(vec3(0.62,0.31,0.19), vec3(0.72,0.42,0.28), seed);
          diffuseColor.rgb = base*mix(1.0, t.z, 0.95)*mix(vec3(1.0), tc.rgb, 0.8)*(0.88 + 0.24*vnoise(q*0.5));
        } else {
          // azotea: baldosín catalán o mortero, con manchas de agua
          bool rojo = !realRoof && seed > 0.62;
          vec3 t = rojo ? det(q, 5.0) : det2(q*0.25, 2.0, smoothstep(0.35, 0.65, vnoise(q*0.2)));
          fRel = t.xy*0.7;
          vec3 fo; float hay = azotea(q, fo);   // la cubierta real, de la ortofoto fina: patios, solarium, placas y lucernarios
          vec3 base = realRoof ? wall : (rojo ? vec3(0.62,0.38,0.28) : mix(vec3(0.6,0.58,0.54), vec3(0.74,0.71,0.66), seed));
          vec3 az0 = mix(base*(0.84 + 0.3*fbm3(q*0.3+seed*9.)), fo, hay*0.92)*mix(1.0, t.z, 0.8);
          // rasilla catalana donde la cubierta es rojiza; lámina o mortero en el resto. Limatesas de los paños y verdín junto al peto
          { float ro = smoothstep(0.06, 0.16, (az0.r - az0.b)/max(az0.r, 0.02) - 0.12), fwq = length(fwidth(q)), ce = 1.0 - smoothstep(0.02, 0.09, fwq); float an = floor(seed*6.0)*0.5236; vec2 r = vec2(q.x*cos(an) + q.y*sin(an), q.y*cos(an) - q.x*sin(an)), b = r/vec2(0.28, 0.14); b.x += 0.5*mod(floor(b.y), 2.0);
            vec2 f = (0.5 - abs(fract(b) - 0.5))*vec2(0.28, 0.14); float j = 1.0 - smoothstep(0.004, 0.008 + fwq*0.7, min(f.x, f.y)), h = hsh(floor(b) + seed*31.0);
            az0 *= mix(1.0, (0.86 + 0.28*h)*(1.0 - 0.38*j), ro*ce); vec2 pa = abs(fract(r/4.2) - 0.5)*4.2; az0 *= 1.0 - 0.3*(1.0 - smoothstep(0.02, 0.05 + fwq, min(2.1 - pa.x, 2.1 - pa.y)))*(1.0 - smoothstep(0.1, 0.4, fwq)); }
          diffuseColor.rgb = az0;
        }
      } else {
        vec4 K0 = kt(0), K1 = kt(1), K2 = kt(2), K3 = kt(3), K4 = kt(4), K5 = kt(5), K6 = kt(6);
        float u = vF.x, v = vF.y, Lw = vL.y*0.01, wy = floor(vS.y + 0.5), bajo = floor(vS.z + 0.5); bool prin = wy > 3.5; float tipo = mod(wy, 4.);
        int kit = int(vS.x + 0.5); bool nave = K5.x > 2.5 && K5.x < 3.5, inv = K5.x > 3.5, igl = kit == 12;
        float fw = length(fwidth(vF)), hf = 1.0 - smoothstep(0.03, 0.1, fw);
        fB = vec3(0.,1.,0.); vec3 WN = normalize(vWN); fT = normalize(cross(fB, WN));
        fT *= dot(dFdx(vWPos),fT)*dFdx(u) + dot(dFdy(vWPos),fT)*dFdy(u) < 0. ? -1. : 1.;
        vec3 Vw = normalize(cameraPosition - vWPos); float dist = length(cameraPosition - vWPos);
        vec2 par = vec2(dot(Vw,fT), Vw.y)/max(dot(Vw,WN), 0.14);
        float sz_ = dot(uSunDir,WN); vec2 sp = vec2(dot(uSunDir,fT), uSunDir.y)/max(sz_, 0.05);
        vec3 aco = pal(vS.w);
        // --- módulos: iguales que medidas() en JS
        float nf = max(1., floor((H - 0.7)/3.05 + 0.5)), gh = nf > 1.5 ? min(K1.x, H - 0.7 - (nf - 1.)*2.6) : H, fh = nf > 1.5 ? (H - 0.55 - gh)/(nf - 1.) : 100.;
        float n = Lw < 1.7 ? 0. : max(1., floor(Lw/K0.x + 0.4)), bw = n > 0.5 ? Lw/n : Lw; float bi = clamp(floor(u/bw), 0., max(n - 1., 0.)), cx = (bi + 0.5)*bw; int ib = int(bi);
        float flo = v < gh ? 0. : 1. + min(floor((v - gh)/fh), nf - 2.), f0 = flo < 0.5 ? 0. : gh + (flo - 1.)*fh; int fl = int(flo);
        bool alto = v > H - 0.02;

        // --- paño
        bool med = tipo > 1.5; float lad = K3.y; vec2 uvm = vec2(u,-v);
        bool brick = !med && !nave && !inv && (lad > 0.9 || (lad > 0.4 && rn(7,3) < 0.55 && flo > 0.5));
        bool banda = brick && K3.z > 0.05 && rn(9,10) < 0.55 && !alto && flo > 0.5 && (v - f0 < 0.32*K3.z + 0.05);
        bool pano = brick && !banda && !alto && kit != 19 && flo > 0.5 && rn(9,11) < 0.4 && abs(u - cx) < K0.y*0.5 + 0.28;
        if (nave) {
          vec3 t = det(uvm.yx*vec2(-0.42,0.42), 6.0); fRel = vec2(t.y,t.x)*0.9; fMetal = 0.2;
          wall *= mix(1.0, t.z, 0.8);
          float bz = rn(6,6) < 0.5 ? 1.2 : 3.4; if (v < bz) { t = det(uvm*0.25, 2.0); wall = mix(vec3(0.6,0.59,0.56), aco, 0.4)*t.z*(1.0-0.3*(1.0-smoothstep(0.0,0.03,min(fract(u/0.4),fract(v/0.2)*0.5)))*hf); fRel = vec2(t.x,-t.y)*0.7; fMetal = 0.; }
        } else if (inv) { wall = vec3(0.9,0.92,0.9)*(0.8+0.2*step(0.05,fract(u/1.6))); fGlass = 0.4; }
        else if (brick && !banda && !pano) {
          vec3 t = det(uvm*0.5, 7.0); fRel = vec2(t.x,-t.y)*0.8; vec4 lc = detC(uvm*0.5, 7.0); fRo = lc.a;
          vec3 lt = wall*mix(vec3(dot(lc.rgb, vec3(0.33))), lc.rgb, 0.22); wall = mix(wall, lt*t.z, hf*0.85 + 0.15);
        } else {
          if (pano) wall = mix(aco, wall, 0.25); else if (banda) wall = mix(vec3(0.60,0.57,0.51), wall, 0.2);
          float rug = K5.x > 0.5 && K5.x < 1.5 ? 1.5 : 1.0;
          vec3 t = det2(uvm/3.0*rug, 1.0, smoothstep(0.35, 0.65, vnoise(vec2(u,v)*0.23+seed*20.))); fRel = vec2(t.x,-t.y)*0.75*rug;
          if (med) { // medianera: enfoscado sin pintar o pintura vieja, con las tongadas del andamio
            vec3 g = det(uvm*0.25, 2.0); float cr = rn(3,7); wall = cr < 0.45 ? mix(wall, vec3(0.50,0.47,0.42), 0.75) : cr < 0.6 ? mix(wall, vec3(0.62,0.40,0.24), 0.35) : wall*0.94;
            wall *= mix(t.z, g.z, 0.5)*(1.0 - 0.07*step(0.5, fract(v/3.05 + 0.1)) - 0.1*smoothstep(0.03, 0.0, abs(fract(v/3.05)-0.5)*3.05)*hf);
            float ch = rn(8,3), man = vnoise(vec2(u*0.42, v*0.5) + seed*31.);   // cada muro ciego es distinto: ladrillo hueco sin enfoscar, parches de mortero y la huella de la casa que hubo al lado
            if (ch < 0.34) { vec2 b = vec2(u, v)/vec2(0.27, 0.125); b.x += 0.5*mod(floor(b.y), 2.0); vec2 f = (0.5 - abs(fract(b) - 0.5))*vec2(0.27, 0.125); float fb = max(fwidth(u), fwidth(v)), j = (1.0 - smoothstep(0.005, 0.012 + fb, min(f.x, f.y)))*(1.0 - smoothstep(0.04, 0.16, fb));
              vec3 la = vec3(0.50,0.24,0.14)*(0.78 + 0.44*hsh(floor(b) + seed*13.))*t.z; la = mix(la, vec3(0.50,0.46,0.40), max(j*0.8, 0.22*(1.0 - hf))); float en = smoothstep(0.50, 0.56, man*0.8 + 0.2*g.z*vnoise(vec2(u,v)*2.3)); wall = mix(la, wall, en); }
            else if (ch < 0.60) { float hu = min(H*0.8, 3.1 + 3.05*floor(rn(8,4)*2.0)), fz = fwidth(v) + 0.02; float dn = smoothstep(fz, -fz, v - hu); wall = mix(wall, mix(vec3(0.60,0.56,0.48), vec3(0.42,0.52,0.52), step(0.7, rn(8,5)))*g.z, dn*0.55); wall *= 1.0 - 0.35*smoothstep(0.05 + fz, 0.0, abs(v - hu)); }
            wall *= 0.86 + 0.24*man;
          } else wall *= t.z;
          if (K5.x > 1.5 && !med) { // despiece del revoco en bandas
            float jv = min(fract((v - gh)/0.62), 1. - fract((v - gh)/0.62))*0.62; if (flo < 0.5 || kit != 3) wall *= 1.0 - 0.3*(1. - smoothstep(0.008, 0.02, jv))*hf*(kit == 3 ? 1. : 0.7);
          }
          // enlucido viejo que se desconcha, sobre todo cerca del suelo
          float vieja = K6.x*smoothstep(0.25, 0.8, rn(4,4));
          if (vieja > 0.02 && !med) {
            float zona = vieja*smoothstep(0.52, 0.70, vnoise(vec2(u*0.33, v*0.45) + seed*50.)*0.7 + vnoise(vec2(u,v)*1.7)*0.14 + 0.26*smoothstep(2.6, 0.3, v));
            if (zona > 0.01) { vec3 d9 = det(uvm*0.8, 9.0); float cae = smoothstep(0.86, 0.62, d9.z)*zona; wall = mix(wall*mix(1.0, d9.z, zona*0.7), vec3(0.50,0.45,0.38)*(0.6 + 0.5*d9.z), cae); fRel = mix(fRel, vec2(d9.x,-d9.y), zona); }
          }
        }
        // suciedad: salpicadura en la base, churretes desde la cornisa y manchas amplias
        float drip = smoothstep(0.55, 0.95, vnoise(vec2(u*2.3 + seed*40., v*0.12)))*smoothstep(H-4.0, H-0.3, v);
        wall *= (0.84 + 0.16*smoothstep(0.,1.6,v))*(0.93 + 0.12*vnoise(vec2(u*0.35, v*0.25)+seed*10.))*(1.0 - drip*(brick ? 0.1 : 0.22));
        diffuseColor.rgb = wall;
        // zócalo: pintado, mampostería, azulejo o aplacado
        float zh = K2.y*(0.85 + 0.3*rn(5,5)); int zm = int(K2.z + 0.5); if (tipo > 0.5 && nf > 2.5 && bajo > 0.5 && (brick || kit == 6 || kit == 18 || kit == 4) && kit != 19 && rn(9,12) < 0.7) { zh = gh - 0.22; zm = 4; } bool zoc = zm > 0 && !med && tipo > 0.5 && v < zh;
        if (zoc) {
          if (zm == 2) { // piedra careada: hiladas desiguales, piezas de largo variable, grises, azuladas y ocres, junta clara
            vec3 t = det(uvm*0.55, 12.0); float hy = v/0.27 + 0.07*sin(u*1.1 + seed*20.), ry = floor(hy), xx = u/0.52 + hsh(vec2(ry, 3.)) + 0.12*sin(v*5.), rx = floor(xx), corte = 0.3 + 0.4*hsh(vec2(rx, ry + 9.)), fx = fract(xx), fy = fract(hy); vec2 id = vec2(rx*2. + step(corte, fx), ry);
            float dx = min(min(fx, 1. - fx), abs(fx - corte))*0.52, dy = min(fy, 1. - fy)*0.27, jt = 1. - smoothstep(0.006, 0.016 + fw, min(dx, dy)), hp = hsh(id + 5.);
            vec3 pz = hp < 0.4 ? vec3(0.235,0.225,0.20) : hp < 0.65 ? vec3(0.19,0.205,0.205) : hp < 0.88 ? vec3(0.30,0.245,0.165) : vec3(0.13,0.125,0.12);
            pz = mix(vec3(0.225,0.21,0.18), pz, 1. - smoothstep(0.1, 0.35, fw)); diffuseColor.rgb = mix(mix(pz, aco, 0.35)*(0.6 + 0.5*hsh(id + 2.))*mix(1., t.z, 0.8), vec3(0.33,0.31,0.275), jt*hf); fRel = vec2(t.x,-t.y)*1.1; }
          else if (zm == 3) { vec2 g = vec2(u, v)/vec2(0.2, 0.2); vec2 e = min(fract(g), 1. - fract(g))*0.2; vec2 id = floor(g); diffuseColor.rgb = aco*(0.8 + 0.3*hsh(id + seed*9.))*(rn(8,8) < 0.4 ? 0.75 + 0.5*step(0.5, fract((id.x + id.y)*0.5)) : 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.6,0.56), (1. - smoothstep(0.003, 0.009, min(e.x,e.y)))*hf); fRel = vec2(0.); fRo = 0.35; }
          else if (zm == 4) { vec3 t = det(uvm*0.4, 2.0); vec2 g = vec2(u/0.6, v/0.4); vec2 e = min(fract(g), 1. - fract(g))*vec2(0.6,0.4); diffuseColor.rgb = aco*mix(1.0, t.z, 0.6)*(0.88 + 0.2*hsh(floor(g) + seed*5.))*(1. - 0.35*(1. - smoothstep(0.003, 0.008, min(e.x,e.y)))*hf); fRel = vec2(0.); fRo = 0.5; }
          else { vec3 t = det(uvm/3.0, 1.0); diffuseColor.rgb = aco*t.z*(0.85 + 0.15*smoothstep(0.,0.5,v)); }
          if (v > zh - 0.04) diffuseColor.rgb *= 1.22;
        }
        // impostas y pilastras del modernismo; canto de forjado visto
        if (!med && tipo > 0.5 && kit == 3) {
          if (flo > 0.5 && v - f0 < 0.16) { diffuseColor.rgb = mix(wall, aco, 0.8)*(0.7 + 0.4*smoothstep(0., 0.12, v - f0)); }
          float pu = min(u, Lw - u); if (pu < 0.42 && v > 0.9) { diffuseColor.rgb = mix(wall, aco, 0.65)*(1. - 0.35*smoothstep(0.38, 0.42, pu)); }
        } else if (!med && !brick && !nave && !inv && flo > 0.5 && K3.z > 0.05 && v - f0 < 0.28) { diffuseColor.rgb = mix(wall, vec3(0.78,0.75,0.69), 0.7*K3.z)*(0.82 + 0.18*smoothstep(0., 0.03, v - f0)); }

        // --- huecos: rc = (u0,v0,u1,v1); wt 1 ventana, 2 escaparate, 3 puerta, 4 persiana metálica, 5 terraza metida, 6 garaje
        vec4 rc = vec4(0.); float wt = 0., rd = 0.16; bool reja = false; float bal = 0., rs = rn(ib + 5, fl*3 + 4), shopR = rn(ib + 11, 6);
        if (inv || med || alto) {}
        else if (nave) { if (v > 1.3 && H > 5.) { rc = vec4(cx - bw*0.38, H-2.0, cx + bw*0.38, H-1.1); wt = 1.; rd = 0.08; }
          if (tipo > 0.5 && prin && n > 0.5 && (ib % 4) == int(rn(2,1)*3.99) && v < 4.2) { float gw = min(4.2, bw - 0.4); rc = vec4(cx - gw*0.5, 0.0, cx + gw*0.5, min(4.2, H - 1.4)); wt = 4.; rd = 0.2; }
          else if (tipo > 0.5 && prin && (ib % 4) == (int(rn(2,1)*3.99) + 1) % 4 && v < 2.3) { rc = vec4(cx - 0.55, 0.0, cx + 0.55, 2.2); wt = 3.; } }
        else if (igl) { if (H > 7.) { rc = vec4(cx - 0.45, H*0.45, cx + 0.45, H*0.45 + 2.4); wt = 1.; rd = 0.35; } }
        else if (n > 0.5 && flo < 0.5) {
          float r = rs; r = rn(ib + 5, 0); int ni = int(n), ds = n > 2.5 && rn(1,1) < 0.45 ? ni/2 : (rn(2,1) < 0.5 ? 0 : ni - 1), gs = (ni < 2 || bw < 2.65 || rn(3,1) >= K4.w) ? -1 : (ds == 0 ? ni - 1 : 0);
          if (tipo < 0.5) wt = r < 0.55 ? 1. : 0.;
          else if (bajo > 1.5) wt = prin && ib == ds && ni > 2 ? 3. : (r < 0.22 ? 4. : 2.);
          else if (bajo > 0.5) wt = prin && (ib % 6) == (ds % 6) ? 3. : (r < 0.3 ? 6. : (r < 0.62 ? 4. : (r < 0.8 ? 1. : 0.)));
          else wt = prin && (ib == ds || (ni > 8 && (ib % 7) == (ds % 7))) ? 3. : (prin && ib == gs ? 6. : 1.);
          if (wt > 0.5) {
            float w = wt == 1. ? min(K0.y, bw - 0.5) : wt == 3. ? min(bajo > 0.5 ? 1.7 : 1.15, bw - 0.4) : wt == 6. ? min(2.7, bw - 0.3) : bw - 0.36;
            float s0 = min(K0.w, 1.05); vec2 hh = wt == 1. ? vec2(s0, s0 + min(K0.z, 1.5)) : wt == 3. ? vec2(0.04, 2.25) : wt == 6. ? vec2(0., 2.35) : vec2(0., min(2.75, gh - 0.45));
            rc = vec4(cx - w*0.5, hh.x, cx + w*0.5, hh.y); rd = wt == 1. ? 0.14 : 0.2; reja = wt == 1. && rn(ib + 40, 2) < K4.z;
          }
        } else if (n > 0.5 && nf > 1.5) {
          int si = rn(9,9) < 0.6 ? min(ib, int(n) - 1 - ib) : ib; float r = rn(si + 3, 1); bool esB = tipo > 0.5 && K1.w > 0.5 && r < K2.x;
          if (tipo > 0.5 || r <= 0.7) {
            if (esB && K1.w > 2.5 && K1.w < 3.5) { float w = min(K1.z, bw - 0.2); rc = vec4(cx - w*0.5, f0 + 0.1, cx + w*0.5, f0 + min(2.6, fh - 0.3)); wt = 5.; bal = 3.; rd = 1.15; }
            else if (esB) { float w = min(K1.y, bw - 0.5); rc = vec4(cx - w*0.5, f0 + 0.14, cx + w*0.5, f0 + 2.3); wt = 1.; bal = K1.w; }
            else { float w = min(K0.y, bw - 0.5)*(tipo < 0.5 ? 0.85 : 1.), s0 = K0.w < 0.3 && tipo < 0.5 ? 0.9 : K0.w; rc = vec4(cx - w*0.5, f0 + s0, cx + w*0.5, f0 + min(s0 + K0.z, fh - 0.3)); wt = 1.; }
          }
        }
        // --- remate
        if (!nave && !inv && !med) {
          vec3 tr = det(uvm/3.0, 1.0);
          if (K3.x > 0.5 && K3.x < 1.5 && v > H - 0.42 && v < H + 0.05) { diffuseColor.rgb = mix(wall, aco*1.05, kit == 3 ? 0.8 : 0.35)*tr.z*(0.6 + 0.4*smoothstep(H-0.42, H-0.3, v)); }
          else if (K3.x > 2.5 && v > H - 0.3 && v < H + 0.02) diffuseColor.rgb = vec3(0.66,0.63,0.57)*tr.z*(0.6 + 0.4*smoothstep(H-0.3, H-0.24, v));
          else if (K3.x > 1.5 && K3.x < 2.5 && v > H - 0.5) diffuseColor.rgb *= 1.0 - 0.45*smoothstep(H - 0.5, H - 0.12, v); // sombra del alero
        }
        bool inR = wt > 0.5 && u > rc.x && u < rc.z && v > rc.y && v < rc.w; bool calle = tipo > 0.5 && !nave;
        // recercado y alféizar
        float rec = K2.w; vec2 dr = max(rc.xy - vec2(u,v), vec2(u,v) - rc.zw); float drm = max(dr.x, dr.y);
        if (wt == 1. && !inR && calle && rec > 0.01 && drm < rec && v > rc.y - 0.1) { diffuseColor.rgb = aco*(0.86+0.1*vnoise(vec2(u,v)*9.))*(1. - 0.25*smoothstep(rec - 0.03, rec, drm)); if (kit == 3 && v > rc.w) diffuseColor.rgb *= 1.06; }
        if (wt == 1. && kit == 3 && !inR && calle && v > rc.w + rec && v < rc.w + rec + 0.14 && abs(u - cx) < (rc.z - rc.x)*0.5 + rec + 0.08) diffuseColor.rgb = aco*(0.7 + 0.35*smoothstep(0., 0.1, v - rc.w - rec));
        if (wt == 1. && bal < 0.5 && v < rc.y && v > rc.y-0.05 && u > rc.x-0.06 && u < rc.z+0.06) { diffuseColor.rgb = mix(vec3(0.74,0.71,0.66), aco, 0.3); fRel.y += 0.35; }
        else if (wt == 1. && bal < 0.5 && !brick && v < rc.y-0.05 && v > rc.y-0.2 && u > rc.x-0.06 && u < rc.z+0.06) diffuseColor.rgb *= 0.78 + 0.22*smoothstep(rc.y-0.05, rc.y-0.2, v);
        if (wt == 1. && !inR && v < rc.y) { float cu = min(abs(u-rc.x), abs(u-rc.z)); diffuseColor.rgb *= 1.0 - 0.14*smoothstep(0.14, 0.02, cu)*smoothstep(rc.y-1.3, rc.y, v); }

        if (inR) {
          fRel = vec2(0.); fMetal = 0.; float rr = rn(ib*3 + 1, fl*5 + 2);
          vec3 cc = carpinteria(K4.y, rn(12,1)), pc = persiana(K4.x, rn(13,1));
          vec2 p = vec2(u,v) - par*rd, sz = rc.zw - rc.xy;
          float tx = par.x > 0. ? (u-rc.x)/par.x : (rc.z-u)/max(-par.x,1e-4), ty = par.y > 0. ? (v-rc.y)/par.y : (rc.w-v)/max(-par.y,1e-4);
          bool cerrada = wt == 5. && rr < K5.z; if (cerrada) { p = vec2(u,v) - par*0.12; }
          bool peto = wt == 5. && v < rc.y + 1.0;
          if (peto && (cerrada || lad > 0.4 && rn(18,1) < 0.75)) { // antepecho de obra de la terraza
            float cap = step(rc.y + 0.93, v); diffuseColor.rgb = mix(wall, vec3(0.74,0.71,0.65)*0.95, cap); }
          else if (min(tx, ty) < rd && !cerrada) {
            // jamba, dintel o suelo visto en el grueso del muro
            fNo = tx < ty ? vec4(fT*sign(par.x), 1.) : vec4(0., sign(par.y), 0., 1.);
            float k = min(tx, ty)/rd; vec3 jam = wt == 5. ? mix(wall, vec3(0.78,0.75,0.7), 0.5) : mix(wall, vec3(0.80,0.78,0.73), 0.35);
            if (wt == 5.) { vec2 h2 = vec2(u,v) - par*min(tx,ty); vec2 ps = h2 + sp*min(tx,ty); if (sz_ > 0.02 && (ps.x<rc.x||ps.x>rc.z||ps.y>rc.w||ps.y<rc.y+1.0)) fSh = 0.4; }
            diffuseColor.rgb = jam*mix(1.0, 0.62, k)*(ty < tx && par.y < 0. ? 0.6 : 1.0)*fSh;
          } else {
            vec2 q = p - rc.xy;
            vec2 ps = p + sp*(cerrada ? 0.12 : rd); if (sz_ > 0.02) fSh = (ps.x<rc.x||ps.x>rc.z||ps.y<rc.y||ps.y>rc.w) ? 0.42 : 1.0;
            fSh *= 0.75 + 0.25*smoothstep(0.0, 0.5, sz.y - q.y);
            float aa = max(fw, 0.004); bool hueco = true;
            if (wt == 5. && !cerrada) { // fondo de la terraza: paño y puerta corredera
              float a0 = sz.x*0.5 - min(K1.y, sz.x - 0.5)*0.5, a1 = sz.x - a0; hueco = q.x > a0 && q.x < a1 && q.y < 2.15;
              if (!hueco) { diffuseColor.rgb = mix(wall, vec3(0.8,0.77,0.7), brick ? 0.7 : 0.3)*0.9; } else { q.x -= a0; sz = vec2(a1 - a0, 2.15); fSh *= 0.85; } }
            if (!hueco) {}
            else if (wt == 4. || wt == 6.) {
              vec3 gc = wt == 6. ? (shopR < 0.35 ? vec3(0.80,0.79,0.76) : shopR < 0.6 ? vec3(0.28,0.16,0.09) : shopR < 0.8 ? vec3(0.13,0.22,0.17) : vec3(0.44,0.44,0.43)) : (shopR < 0.55 ? vec3(0.58,0.59,0.58) : shopR < 0.8 ? vec3(0.76,0.75,0.72) : vec3(0.25,0.30,0.36));
              if (wt == 6. && shopR > 0.5) { float s1 = fract(q.y/0.55); diffuseColor.rgb = gc*(0.94 + 0.1*vnoise(q*vec2(2.,9.)))*(1. - 0.5*(1. - smoothstep(0.01, 0.03, min(s1, 1.-s1)*0.55))); }
              else { vec3 t = det(vec2(p.x, -p.y)*0.5, 6.0); fRel = vec2(t.x,-t.y); diffuseColor.rgb = gc*t.z; }
              fMetal = 0.25; diffuseColor.rgb *= 0.8 + 0.2*smoothstep(0.,0.6,q.y); if (q.y < 0.06) diffuseColor.rgb *= 0.5;
            } else if (wt == 3.) {
              // puerta: madera con cuarterones, o metal con vidrio y reja
              bool met = K5.y > 1.5 ? rn(14,1) < 0.55 : K5.y > 0.5; float ho = sz.x > 1.3 ? 2.0 : 1.0;
              if (met) { float mx = mod(q.x, sz.x/ho); mx = min(mx, sz.x/ho - mx); float fr = max(step(mx, 0.055), max(step(q.y, 0.42), max(step(sz.y - 0.06, q.y), step(abs(q.y - 1.05), 0.03))));
                float bar = step(abs(fract(q.x/0.14) - 0.5)*0.14, 0.008)*hf; diffuseColor.rgb = max(fr, bar) > 0.5 ? cc*0.9 : vec3(0.04); fGlass = max(fr, bar) > 0.5 ? 0. : 1.; fMetal = 0.2; }
              else { vec3 dc = seed < 0.5 ? vec3(0.21,0.11,0.055) : (seed < 0.75 ? vec3(0.32,0.18,0.09) : (seed < 0.87 ? vec3(0.09,0.17,0.13) : vec3(0.62,0.61,0.58)));
                vec2 c = vec2(fract(q.x/sz.x*2.0), fract(q.y/0.68)); vec2 e = min(c, 1.0-c)*vec2(sz.x*0.5, 0.68); float m = min(e.x,e.y);
                fRel.x += (smoothstep(0.07,0.09,m)-smoothstep(0.10,0.12,m))*(c.x<0.5&&e.x<e.y?-0.6:(e.x<e.y?0.6:0.)); fRel.y += (smoothstep(0.07,0.09,m)-smoothstep(0.10,0.12,m))*(e.y<=e.x?(c.y<0.5?-0.6:0.6):0.);
                diffuseColor.rgb = dc*(0.85+0.3*vnoise(vec2(q.x*40., q.y*1.5)))*(1.0-0.45*smoothstep(0.012+aa,0.0,abs(q.x-sz.x*0.5)));
                if (length(q-vec2(sz.x*0.56,1.02)) < 0.035) { diffuseColor.rgb = vec3(0.7,0.6,0.35); fMetal = 0.8; } }
            } else if (wt == 2.) {
              // escaparate: carpintería, zócalo y un local con fondo, techo iluminado y estanterías
              float mw = sz.x/max(2., floor(sz.x/1.2)); float mx = mod(q.x, mw); mx = min(mx, mw-mx);
              float fr = max(1.0-smoothstep(0.03,0.03+aa,mx), max(1.0-smoothstep(0.05,0.05+aa,sz.y-q.y), 1.0-smoothstep(0.02,0.02+aa,abs(q.y-2.2))));
              if (q.y < 0.32 || fr > 0.5) { diffuseColor.rgb = cc; fMetal = 0.4; }
              else {
                vec2 bk = p - par*2.6; vec3 sl = mix(vec3(1.0,0.84,0.62), vec3(0.88,0.94,1.0), step(0.6, shopR)); vec3 in_; float il;
                if (bk.y > 2.9) { float tt = (2.9-p.y)/max(-par.y,1e-3); vec2 c2 = vec2(p.x-par.x*tt, tt); float lamp = step(abs(fract(c2.x/1.6)-0.5),0.2)*step(abs(fract(c2.y/1.2)-0.5),0.12); in_ = vec3(0.55); il = 0.5+lamp*2.2; }
                else if (bk.y < 0.05) { in_ = vec3(0.34,0.29,0.24); il = 0.42; }
                else {
                  float gw = 0.07 + 0.16*hsh(vec2(floor(bk.x/1.1), floor(bk.y/0.42)) + shopR); vec2 g = vec2(bk.x/gw, bk.y/0.42), id = floor(g), f = fract(g);
                  float gh_ = hsh(id + shopR*50.), hh = 0.35 + 0.5*hsh(vec2(floor(bk.x/1.1), id.y) + 7.) + 0.08*gh_;
                  vec3 gc = mix(vec3(0.66,0.6,0.5), 0.5 + 0.3*cos(6.28*(gh_*0.35 + shopR*3. + vec3(0.,0.12,0.3))), 0.5)*(0.55 + 0.6*fract(gh_*7.));
                  float ed = smoothstep(0.0,0.12,f.x)*smoothstep(1.0,0.88,f.x);
                  in_ = mix(vec3(0.42,0.38,0.32)*(0.5 + 0.5*f.y), gc*(0.6 + 0.4*ed)*(0.7 + 0.3*smoothstep(0.,hh,f.y)), step(f.y, hh)*step(0.06, f.y)*step(bk.y, 2.1));
                  in_ *= 1.0 - 0.45*step(0.94, fract(bk.x/1.1)); if (f.y < 0.06 && bk.y < 2.2) in_ = vec3(0.6,0.57,0.52);
                  il = 0.55 + 0.35*smoothstep(0.4,2.6,bk.y);
                }
                diffuseColor.rgb = vec3(0.03); fGlass = 1.; fSh = 1.; fEmit = in_*sl*il*(0.2 + 0.7*uNight);
              }
            } else {
              // ventana o puerta de balcón: cajón, persiana enrollable a distinta altura, hojas y cortina
              float pers = (nave || igl) ? 0. : (rr < 0.22 ? 0. : (rr > 0.8 ? 1. : (rr - 0.2)*1.35)); if (tipo < 0.5) pers *= 0.8;
              float topq = sz.y - q.y, nd = max(1.0, floor(sz.x/0.75+0.5)), dw = sz.x/nd; float mx = mod(q.x, dw); mx = min(mx, dw-mx);
              float e = min(min(mx, q.y), topq), fq = cerrada ? 0.035 : 0.05;
              if (topq < pers*sz.y) {
                vec3 t = det(vec2(p.x,-p.y), 6.0); fRel = vec2(t.x,-t.y)*0.8;
                diffuseColor.rgb = pc*mix(1.0, t.z, 0.9)*(0.92 + 0.12*vnoise(vec2(q.x*3., q.y*1.3) + seed*30.))*(topq > pers*sz.y-0.05 ? 0.7 : 1.0);
              } else if (e < fq) { diffuseColor.rgb = cc*(e < 0.012 || e > fq - 0.008 ? 0.55 : 1.0); }
              else {
                vec3 inside = mix(vec3(0.05,0.06,0.07), vec3(0.13,0.12,0.11), rr);
                float cur = fract(rr*13.) > 0.45 ? 1.0 : 0.0; float cw = min(q.x, sz.x-q.x);
                if (cur > 0.5 && cw < sz.x*(0.2+0.3*fract(rr*7.))) inside = vec3(0.62,0.59,0.53)*(0.72+0.28*sin(q.x*55.+sin(q.y*2.)*1.2));
                diffuseColor.rgb = inside; fGlass = 1.; fWin = 1.;
                fRel = (vec2(hsh(vec2(bi+floor(q.x/dw)*0.3, flo)), hsh(vec2(flo, bi+floor(q.x/dw)*0.7)))-0.5)*0.05;
                float lr = rn(ib + 21, fl + 9), lit = step(0.6, lr)*uNight, tone = rn(ib + 23, fl + 5);
                vec3 lc = tone > 0.85 ? vec3(0.62,0.75,1.0) : (tone > 0.6 ? vec3(1.0,0.88,0.7) : vec3(1.0,0.72,0.42));
                float lv = clamp(q.y/sz.y, 0.0, 1.0), interior = (0.45 + 0.55*smoothstep(0.0, 0.85, lv))*(0.7+0.6*cur*step(cw, sz.x*0.3));
                float tv = step(0.93, tone)*(0.75 + 0.25*sin(uTime*7.0 + rr*40.0));
                fEmit += mix(lc, vec3(0.45,0.6,1.0), tv)*lit*interior*(0.55 + 0.9*lr);
              }
            }
            diffuseColor.rgb *= fSh;
            if (fGlass > 0.5) { vec3 gn = normalize(WN + fT*fRel.x + fB*fRel.y), R = reflect(-Vw, gn); float fr = 0.05 + 0.95*pow(1.0 - clamp(dot(gn, Vw), 0., 1.), 4.0);
              fEmit += streetRef(R)*(1.0 - uNight*0.97)*min(fr + 0.05, 0.75)*(R.y > 0.3 ? 1.0 : 0.85); }
          }
          if (wt == 5. && !cerrada && !(lad > 0.4 && rn(18,1) < 0.75) && v < rc.y + 1.0) { // barandilla en el plano de fachada
            float bar = max(step(abs(fract(u/0.12)-0.5)*0.12, 0.009 + fw*0.3), step(rc.y + 0.95, v)); float cov = mix(bar, 0.3, smoothstep(0.03,0.09,fw)); diffuseColor.rgb = mix(diffuseColor.rgb, cc*0.8, cov); fGlass *= 1.-cov; fEmit *= 1.-cov; }
          // reja de hierro, si no la dibuja ya la geometría cercana
          if (reja && dist > uCerca && (fract(u/0.12) < 0.13 || abs(fract((v-rc.y)/0.6)-0.5) < 0.02)) { vec3 rj = rn(15,1) < 0.45 ? vec3(0.75) : vec3(0.05); diffuseColor.rgb = mix(diffuseColor.rgb, rj, hf); fGlass *= 1.0-hf; fEmit *= 1.0-hf; fNo.w = 0.; }
        }
        // balcón volado visto de lejos (de cerca es geometría)
        if (bal > 0.5 && bal != 3. && dist > uCerca && nf > 1.5) {
          float h_ = v - f0, half_ = K1.z > 8.9 ? 99. : min(K1.z, bw - 0.12)*0.5; bool ob = bal > 1.5;
          if (abs(u - cx) < half_ && h_ < 1.08) {
            if (h_ < 0.15) { diffuseColor.rgb = vec3(0.70,0.67,0.62); fGlass = 0.; fEmit = vec3(0.); fNo.w = 0.; fMetal = 0.; }
            else if (ob) { diffuseColor.rgb = wall*(h_ > 1.0 ? 1.15 : 1.); fGlass = 0.; fEmit = vec3(0.); fNo.w = 0.; fMetal = 0.; }
            else { float bar = max(step(abs(fract(u/0.12)-0.5)*0.12, 0.009 + fw*0.3), step(1.02, h_)); float cov = mix(bar, 0.3, smoothstep(0.03,0.09,fw)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08), cov); fGlass *= 1.-cov; fEmit *= 1.-cov; }
          }
          if (abs(u - cx) < half_ && flo < nf - 1.5) diffuseColor.rgb *= 1.0 - 0.4*smoothstep(fh-0.7, fh-0.02, h_);
        }
        if (calle && nf > 1.5 && flo < 0.5 && !med && K1.w > 0.5 && K1.w != 3. && dist > uCerca) { int si = rn(9,9) < 0.6 ? min(ib, int(n) - 1 - ib) : ib; if (n > 0.5 && rn(si + 3, 1) < K2.x && abs(u - cx) < min(K1.z, bw)*0.5) diffuseColor.rgb *= 1.0 - 0.35*smoothstep(gh - 0.7, gh, v); }
        // cables grapados a la fachada a la altura del primer forjado
        if (calle && K6.y > rn(16,1) && hf > 0.01 && flo < 1.5 && !inR) { float cy = min(gh, 3.1) - 0.16 + 0.05*sin(u*0.7 + seed*6.) + 0.03*sin(u*2.1); float dc = abs(v - cy); if (dc < 0.018) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045)*(0.8 + 0.6*step(0.012, dc)), hf*0.9); } else if (v < cy && v > cy - 0.06) diffuseColor.rgb *= 0.8; }
        // rótulo del comercio
        if (bajo > 1.5 && calle && flo < 0.5 && (wt == 2. || wt == 4.) && v > rc.w + 0.03 && v < min(rc.w + 0.55, gh - 0.02) && u > rc.x && u < rc.z) {
          float lh = min(0.52, gh - rc.w - 0.05); vec3 sc = 0.36 + 0.24*cos(6.2831*(shopR*3.7 + vec3(0.0,0.33,0.67))); sc = shopR < 0.35 ? vec3(0.72,0.70,0.66) : shopR < 0.6 ? vec3(0.06,0.07,0.08) : mix(vec3(dot(sc, vec3(0.33))), sc, 0.4)*0.6;
          float on = 0.; bool texto = bajo > 7.5 && ib == int(rn(17,1)*max(n - 0.01, 0.)); if (texto && prin) { float id = bajo - 8.; float su = (dFdx(u) < 0. ? rc.z - u : u - rc.x); vec2 gq = vec2((su - ((rc.z - rc.x) - 2.6)*0.5)/2.6, (v - rc.w - 0.08)/(lh - 0.12));
            if (gq.x > 0. && gq.x < 1. && gq.y > 0. && gq.y < 1.) { vec2 suv = vec2((mod(id, 2.) + gq.x)*0.5, 1. - (floor(id*0.5) + 1. - gq.y)/12.); on = textureGrad(uSigns, suv, vec2(abs(dFdx(u))/5.2, 0.), vec2(0., dFdy(v)/6.)).r; } }
          vec3 tx_ = dot(sc, vec3(0.33)) > 0.4 ? vec3(0.08,0.07,0.07) : vec3(0.92); if (wt == 2. || texto) { diffuseColor.rgb = mix(sc, tx_, on)*(v < rc.w + 0.06 ? 0.6 : 1.0); fRel = vec2(0.); fEmit = mix(sc*0.4, tx_, on)*0.8*uNight*step(0.4, shopR); }
        }
        // a distancia el patrón de ventanas se sustituye por su color medio (evita el muaré)
        float lod = smoothstep(0.16, 0.6, fw), hu = (med || alto || nave || inv) ? 0. : 0.2 + 0.12*step(2.5, K1.w)*step(K1.w, 3.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(wall, vec3(0.2,0.21,0.22), hu), lod); fRel *= 1.0 - lod; if (lod > 0.5) fNo.w = 0.;
        fGlass *= 1.0 - lod;
        fEmit = mix(fEmit, vec3(1.0,0.8,0.55)*0.13*uNight*step(0.05, hu), lod);
        // de noche las farolas bañan las plantas bajas con luz cálida, en manchas cada ~25 m
        float pool = 0.35 + 0.65*pow(0.5 + 0.5*cos(u*0.2513 + seed*6.28), 2.0);
        fEmit += diffuseColor.rgb * vec3(1.0,0.74,0.48) * 0.42 * uNight * (1.0 - smoothstep(1.5, 9.0, v)) * pool * (1.0 - fGlass*0.6) * (inv ? 0.0 : nave ? 0.5 : 1.0);   // en la huerta no hay farolas
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 wn = fNo.w > 0.5 ? fNo.xyz : normalize(normalize(vWN) + fT*fRel.x + fB*fRel.y); normal = normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(fRo, 0.12, fGlass); roughnessFactor = mix(roughnessFactor, 0.4, fMetal);
      roughnessFactor = mix(roughnessFactor, roughnessFactor*0.4, uWet*float(vWN.y>0.5));`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fEmit;');
  };
  m.customProgramCacheKey = () => 'fach4';
  return m;
}

// ---------------------------------------------------------------- geometría de las paredes y la cubierta de un edificio
export const baseDe = (T, p) => { let y = Infinity; for (let q = 0; q < p.length; q += 2) y = Math.min(y, T.heightAt(p[q], p[q + 1])); return y < -0.3 ? Math.max(y, 0.4) : y; };
export const giro = (p) => { const n = p.length / 2; let a = 0; for (let q = 0; q < n; q++) { const r = (q + 1) % n; a += p[q * 2] * p[r * 2 + 1] - p[r * 2] * p[q * 2 + 1]; } return a > 0; };
// recorre las paredes en sentido antihorario: f(ax, az, bx, bz, L, nx, nz, tipo, principal)
export function paredes(F, b, f) {
  const p = b.p, n = p.length / 2, ccw = giro(p), W = []; let best = -1, bl = 0;
  for (let q = 0; q < n; q++) {
    const a = ccw ? q : n - 1 - q, c = ccw ? (q + 1) % n : (n - 2 - q + n) % n, ax = p[a * 2], az = p[a * 2 + 1], bx = p[c * 2], bz = p[c * 2 + 1], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.05) continue;
    const t = F.pared(b, ccw ? q : c); W.push([ax, az, bx, bz, L, (bz - az) / L, -(bx - ax) / L, t]);
    if (t === 1 && L > bl) { bl = L; best = W.length - 1; }
  }
  if (best < 0) W.forEach((w, i) => { if (w[7] === 0 && w[4] > bl) { bl = w[4]; best = i; } });
  W.forEach((w, i) => f(...w, i === best));
}
// rectángulo que envuelve la planta según su lado más largo; null si la planta no lo llena
export function rectangulo(p, minimo = 0.8) {
  const n = p.length / 2; let ar = 0, bl = 0, ux = 1, uz = 0;
  for (let q = 0; q < n; q++) { const r = (q + 1) % n, dx = p[r * 2] - p[q * 2], dz = p[r * 2 + 1] - p[q * 2 + 1], L = Math.hypot(dx, dz); ar += p[q * 2] * p[r * 2 + 1] - p[r * 2] * p[q * 2 + 1]; if (L > bl) { bl = L; ux = dx / L; uz = dz / L; } }
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let q = 0; q < n; q++) { const u = p[q * 2] * ux + p[q * 2 + 1] * uz, v = -p[q * 2] * uz + p[q * 2 + 1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  return Math.abs(ar) / 2 < minimo * (u1 - u0) * (v1 - v0) ? null : { ux, uz, u0, u1, v0, v1 };
}

// ---------------------------------------------------------------- relieve cercano: balcones, rejas, toldos, aires, aleros, canalones
// Una sola malla que se rehace al avanzar; más allá de uCerca los mismos elementos van pintados en el sombreador.
const RADIO = 62, PASO = 14, MAXV = 60000;
export class Relieve {
  constructor(F, T, scene) {
    this.F = F; this.T = T; this.px = 1e9; this.pz = 1e9; this.R = 0;
    const g = this.g = new THREE.BufferGeometry(); this.at = {};
    for (const [n, k] of [['position', 3], ['normal', 3], ['color', 3], ['aM', 3]]) { const a = this.at[n] = new THREE.BufferAttribute(new Float32Array(MAXV * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    this.idx = new THREE.BufferAttribute(new Uint32Array(MAXV * 1.5), 1).setUsage(THREE.DynamicDrawUsage); g.setIndex(this.idx); g.setDrawRange(0, 0);
    const m = this.mesh = new THREE.Mesh(g, materialRelieve()); m.customDepthMaterial = profundidad(); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'relieve'; scene.add(m);
  }
  // plano a-b-c-d; m = [clase, u, v] con u, v en metros
  quad(P, n, c, k, w = 1, h = 1) {
    if (this.v + 4 > MAXV) return; const { position: p, normal: N, color: C, aM: M } = this.at, v = this.v, U = [0, w, w, 0], V = [0, 0, h, h];
    for (let i = 0; i < 4; i++) { p.setXYZ(v + i, ...P[i]); N.setXYZ(v + i, ...n); C.setXYZ(v + i, c[0], c[1], c[2]); M.setXYZ(v + i, k, U[i], V[i]); }
    const I = this.idx.array, e = this.e; I[e] = v; I[e + 1] = v + 1; I[e + 2] = v + 2; I[e + 3] = v; I[e + 4] = v + 2; I[e + 5] = v + 3; this.v += 4; this.e += 6;
  }
  // caja pegada a la pared: de u0 a u1, de y0 a y1 y de d0 a d1 hacia la calle; caras: f frente, a abajo, t arriba, l lados
  caja(W, u0, u1, y0, y1, d0, d1, c, k = 0, caras = 'fatl') {
    const q = (u, y, d) => [W.x + W.tx * u + W.nx * d, W.y + y, W.z + W.tz * u + W.nz * d], n = [W.nx, 0, W.nz], t = [W.tx, 0, W.tz], w = u1 - u0, h = y1 - y0, D = d1 - d0;
    if (caras.includes('f')) this.quad([q(u0, y0, d1), q(u1, y0, d1), q(u1, y1, d1), q(u0, y1, d1)], n, c, k, w, h);
    if (caras.includes('l')) { this.quad([q(u1, y0, d1), q(u1, y0, d0), q(u1, y1, d0), q(u1, y1, d1)], t, c, k, D, h); this.quad([q(u0, y0, d0), q(u0, y0, d1), q(u0, y1, d1), q(u0, y1, d0)], [-t[0], 0, -t[2]], c, k, D, h); }
    if (caras.includes('t')) this.quad([q(u0, y1, d1), q(u1, y1, d1), q(u1, y1, d0), q(u0, y1, d0)], [0, 1, 0], c, 0, w, D);
    if (caras.includes('a')) this.quad([q(u0, y0, d0), q(u1, y0, d0), q(u1, y0, d1), q(u0, y0, d1)], [0, -1, 0], c, 0, w, D);
  }
  actualizar(x, z, activo) {
    if (!activo || !this.F.lista) { this.mesh.visible = false; uCerca.value = 0; return; }
    this.mesh.visible = true; uCerca.value = RADIO - PASO - 2;
    if (Math.hypot(x - this.px, z - this.pz) < PASO) return;
    this.px = x; this.pz = z; this.v = this.e = 0; const vistos = new Set(), d = this.F.d;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const b of d.buildingsNear(x + i * 40, z + j * 40)) { if (b.choque) continue;
      if (b.lugar || vistos.has(b)) continue; vistos.add(b); const q = b.bbox; if (Math.hypot(Math.max(q[0] - x, 0, x - q[2]), Math.max(q[1] - z, 0, z - q[3])) < RADIO) this.edificio(b, x, z);
    }
    for (const a of Object.values(this.at)) { a.clearUpdateRanges(); a.addUpdateRange(0, this.v * a.itemSize); a.needsUpdate = true; } this.idx.clearUpdateRanges(); this.idx.addUpdateRange(0, this.e); this.idx.needsUpdate = true;
    this.g.setDrawRange(0, this.e);
  }
  edificio(b, x, z) {
    const f = this.F.de(b), K = KITS[f.kit]; if (f.kit === 9 || f.kit === 12 || f.kit === 13) return;
    const H = b.h, s = semilla(b.i), y = baseDe(this.T, b.p), c = [f.col.r, f.col.g, f.col.b], al = this.F.lin[f.aco] || f.col, ac = [al.r, al.g, al.b], nf = plantas(H);
    const hierro = rn(s, 15, 1) < 0.45 ? [0.72, 0.72, 0.7] : [0.035, 0.035, 0.04], losa = [0.6, 0.57, 0.52], blanco = [0.72, 0.72, 0.69];
    paredes(this.F, b, (ax, az, bx, bz, L, nx, nz, t, prin) => {
      if (t > 1 || L < 1.7) return;
      const kx = Math.max(0, Math.min(L, (x - ax) * (bx - ax) / L + (z - az) * (bz - az) / L)); if (Math.hypot(x - ax - (bx - ax) / L * kx, z - az - (bz - az) / L * kx) > RADIO) return;
      const W = { x: ax, z: az, y, tx: (bx - ax) / L, tz: (bz - az) / L, nx, nz }, M = medidas(K, L, H), calle = t === 1;
      if (!calle) { if (K.ac && rn(s, 20, 3) < K.ac * 2 && nf > 1) this.aire(W, L * 0.5, M.gh + 0.3, blanco); return; }
      for (const h of huecosBajo(K, M, s, t, prin, f.bajo)) {
        if (h.reja) { const a = h.u0 - 0.05, e = h.u1 + 0.05, sal = K.rej > 0.94 && rn(s, 19, 1) < 0.5 ? 0.2 : 0.06; this.caja(W, a, e, h.v0 - 0.04, h.v1 + 0.04, 0, sal, hierro, 1, sal > 0.1 ? 'fl' : 'f'); if (sal > 0.1) { this.caja(W, a, e, h.v0 - 0.12, h.v0 - 0.04, 0, sal + 0.03, losa); } }
        if (h.t === 2 && rn(s, h.i + 60, 1) < 0.35) this.toldo(W, h.u0, h.u1, h.v1 + 0.02, 1.3, s, h.i);
      }
      const ac1 = f.kit === 15 ? 1.6 : 1; let previo = -9;
      for (const h of huecosAltos(K, M, s, t)) {
        const r = rn(s, h.i * 3 + 1, h.f * 5 + 2), cx = (h.u0 + h.u1) / 2, half = (K.bw > 8.9 ? M.bw * M.n : Math.min(K.bw, M.bw - 0.12)) / 2, u0 = Math.max(0.05, cx - half), u1 = Math.min(L - 0.05, cx + half), y0 = h.f0 - 0.02;
        if (h.bal === 1) {
          const fondo = f.kit === 3 || f.kit === 2 ? 0.5 : 0.65; this.caja(W, u0, u1, y0 - 0.12, y0 + 0.1, 0, fondo, f.kit === 3 ? ac.map(v => v * 0.9) : losa);
          this.caja(W, u0 + 0.03, u1 - 0.03, y0 + 0.1, y0 + 1.08, 0, fondo - 0.04, hierro, 1, 'fl');
          if (f.kit === 3) for (const m of [u0 + 0.12, u1 - 0.3]) this.caja(W, m, m + 0.18, y0 - 0.45, y0 - 0.12, 0, 0.32, ac, 0, 'fal');
        } else if (h.bal === 2) {
          this.caja(W, u0, u1, y0 - 0.12, y0 + 1.0, 0, 0.72, c, 2, 'fal'); this.caja(W, u0 - 0.03, u1 + 0.03, y0 + 1.0, y0 + 1.06, 0, 0.76, blanco, 0, 'ftl');
        } else if (h.bal === 4) {
          // mirador de los bloques del Ensanche: antepecho de ladrillo o barandilla, cerrado a menudo con aluminio
          const lad = rn(s, h.i + 30, 1) < 0.7, cie = r < K.cie; this.caja(W, u0, u1, y0 - 0.14, y0 + 0.02, 0, 0.8, losa, 0, 'fal');
          if (lad) this.caja(W, u0, u1, y0 + 0.02, y0 + 0.95, 0, 0.78, [0.42, 0.24, 0.12], 3, cie ? 'fl' : 'ftl'); else this.caja(W, u0, u1, y0 + 0.02, y0 + 0.95, 0, 0.78, cie ? blanco : hierro, cie ? 2 : 1, 'fl');
          if (cie) { this.caja(W, u0, u1, y0 + 0.95, y0 + 2.5, 0, 0.77, blanco, 4, 'fl'); this.caja(W, u0 - 0.02, u1 + 0.02, y0 + 2.5, y0 + 2.58, 0, 0.82, losa, 0, 'ftl'); }
        }
        if ((h.bal > 0) && !(h.bal === 4 && r < K.cie) && rn(s, h.i + 50, h.f) < K.tol * (h.bal ? 1.6 : 1)) this.toldo(W, h.bal === 3 ? h.u0 : u0, h.bal === 3 ? h.u1 : u1, h.v1 + 0.05, h.bal === 3 ? 0.7 : 1.05, s, h.f * 0);
        else if (!h.bal && rn(s, h.i + 70, h.f) < K.ac * ac1 && h.u0 > 0.9 && h.i !== previo + 1) { this.aire(W, h.u0 - 0.45, h.f0 + 0.45, blanco); previo = h.i; }
      }
      // remate: cornisa con vuelo o losa de cubierta; el alero de teja lo pone la propia cubierta
      if (K.rem === 1) { const o = f.kit === 3 ? 0.34 : 0.14, cc = f.kit === 3 ? ac : c.map(v => Math.min(1, v * 1.06)); this.caja(W, 0, L, H - 0.16, H - 0.02, 0, o, cc, 0, 'fat'); this.caja(W, 0, L, H - 0.3, H - 0.16, 0, o * 0.5, cc, 0, 'fa'); }
      else if (K.rem === 3) this.caja(W, 0, L, H - 0.26, H, 0, 0.32, losa, 0, 'fatl');
      // bajante en una esquina y caja de contadores junto a la puerta
      if (L > 4 && rn(s, 21, 2) < 0.45) this.caja(W, L - 0.22, L - 0.12, 0.1, H - 0.1, 0.02, 0.12, rn(s, 22, 2) < 0.5 ? c.map(v => v * 0.9) : [0.3, 0.3, 0.3], 0, 'fl');
      if (prin && L > 3.5 && f.bajo < 2) this.caja(W, 0.14, 0.5, 1.0, 1.55, 0, 0.05, [0.5, 0.5, 0.47], 0, 'ftl');
    });
  }
  aire(W, u, y, c) { this.caja(W, u - 0.4, u + 0.4, y, y + 0.55, 0.06, 0.36, c, 5); }
  toldo(W, u0, u1, y, v, s, i) {
    const T = [[0.02, 0.09, 0.05], [0.35, 0.10, 0.02], [0.03, 0.08, 0.20], [0.45, 0.36, 0.22], [0.28, 0.03, 0.03]], c = T[Math.floor(rn(s, 24, 1) * 4.99)], q = (u, h, d) => [W.x + W.tx * u + W.nx * d, W.y + h, W.z + W.tz * u + W.nz * d], k = 0.75;
    const n = [W.nx * 0.6, 0.8, W.nz * 0.6]; this.quad([q(u0, y - v * k, v), q(u1, y - v * k, v), q(u1, y, 0.03), q(u0, y, 0.03)], n, c, 6, u1 - u0, v * 1.2); this.quad([q(u0, y - v * k - 0.2, v), q(u1, y - v * k - 0.2, v), q(u1, y - v * k, v), q(u0, y - v * k, v)], [W.nx, 0, W.nz], c, 6, u1 - u0, 0.2);
  }
}
// clases: 0 liso, 1 barrotes, 2 obra enlucida, 3 ladrillo, 4 acristalado, 5 aire acondicionado, 6 lona
const CORTE = /* glsl */`{ int k = int(vM.x + 0.5); if (k == 1) { float fw = fwidth(vM.y); bool barra = abs(fract(vM.y/0.12) - 0.5)*0.12 < max(0.008, fw*0.45) || vM.z < 0.05 || mod(vM.z, 0.97) > 0.925; if (!barra) discard; } }`;
function profundidad() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; varying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('void main() {', 'void main() {\n' + CORTE); };
  m.customProgramCacheKey = () => 'relp1'; return m;
}
function materialRelieve() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    uniformes(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; varying vec3 vM, vWP, vWN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM; vWP = position; vWN2 = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vM, vWP, vWN2; float gR, gG; vec3 gE; ${NOISE} ${DETAIL_GLSL} ${COMUN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${CORTE} int k = int(vM.x + 0.5); gR = 0.85; gG = 0.; gE = vec3(0.); vec2 q = vM.yz;
      vec2 w = abs(vWN2.y) > 0.5 ? vWP.xz : vec2(q.x, -vWP.y);
      if (k == 0 || k == 2) { diffuseColor.rgb *= det(w/3.0, 1.0).z*(0.86 + 0.16*vnoise(w*1.3)); if (k == 2) diffuseColor.rgb *= 1. - 0.18*smoothstep(0.5, 0.95, vnoise(vec2(q.x*3., vWP.y*0.2)))*smoothstep(0.2, 1., q.y); }
      else if (k == 1) { gR = 0.5; }
      else if (k == 3) { diffuseColor.rgb *= det(w*0.5, 7.0).z*(0.85 + 0.2*vnoise(w*2.)); }
      else if (k == 4) { float m = mod(q.x, 0.62); bool fr = min(m, 0.62 - m) < 0.028 || q.y < 0.05 || q.y > 1.48; bool per = q.y > 1.5 - 1.3*step(0.55, hsh(floor(vWP.xz*0.7) + floor(vWP.y/3.)));
        if (!fr) { if (per) diffuseColor.rgb = vec3(0.62,0.60,0.55)*(0.8 + 0.25*step(0.25, fract(q.y/0.05))); else { diffuseColor.rgb = vec3(0.05,0.06,0.065); gR = 0.12; vec3 V = normalize(cameraPosition - vWP), N = normalize(vWN2); vec3 R = reflect(-V, N); gE = streetRef(R)*(1. - uNight*0.97)*(0.1 + 0.9*pow(1. - clamp(dot(N, V), 0., 1.), 4.)) + vec3(1.,0.75,0.45)*uNight*0.35*step(0.7, hsh(floor(vWP.xz*0.7) + 3. + floor(vWP.y/3.))); } } }
      else if (k == 5) { float r = length(q - vec2(0.32, 0.275)); if (r < 0.225) diffuseColor.rgb *= 0.2 + 0.35*step(0.6, fract(r*34.)); if (min(q.x, 0.8 - q.x) < 0.02 || q.y < 0.03) diffuseColor.rgb *= 0.7; diffuseColor.rgb *= 0.88 + 0.12*vnoise(vWP.xy*4.); }
      else if (k == 6) { diffuseColor.rgb *= (0.85 + 0.25*vnoise(q*3.))*(0.94 + 0.08*step(0.5, fract(q.x/0.24))); }
      gE += diffuseColor.rgb*vec3(1.0,0.74,0.48)*0.3*uNight;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gR;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gE;');
  };
  m.customProgramCacheKey = () => 'rel1'; return m;
}
