// Mobiliario y jardinería de plazas y paseos (farolas antiguas, bancos, maceteros, setos, flores…), modelados en Blender
// (tools/blender/adornos.py). Dónde va cada cosa lo dice la ficha del pueblo: «adornos»: { pieza: [[x, z, rumbo, alto], …] }.
// Se funden por manzanas en una sola malla: un dibujo por manzana, con las hojas sueltas al final del índice para dejarlas solo de cerca.
import * as THREE from 'three';
import { cargarObra } from './lugares.js';

// radio de choque de cada pieza, en metros (sin radio: no estorba). Las alargadas se reparten en varios círculos: [radio, mitad del largo]
const CHOCA = { farola_villa: [0.18], farola_brazos: [0.22], farola_flores: [0.22], farola_cuatro: [0.2], farola_disco: [0.2], farola_naranja: [0.16], farola_gv: [0.2], semaforo_arco: [0.22], aparcabicis: [0.35, 1.6], parasol_luz: [0.24], yuca: [0.3], farola_globo: [0.16], farola_parque: [0.1], banco_forja: [0.35, 0.6], banco_piedra: [0.3, 0.9], banco_bloque: [0.38, 0.7],
  terraza: [0.8], sombrilla_roja: [0.2], sombrilla_blanca: [0.3], quiosco: [1.45], buzon: [0.25], bolardo_f: [0.1], baranda: [0.1, 0.95], ancla: [0.4], minero: [2.2], maceta_boj: [0.5], maceta_flores: [0.5], tiesto_flores: [0.28],
  macetero_madera: [0.4, 0.5], macetero_cubo: [0.85], macetero_cajon: [0.5], jardinera_ladrillo: [0.9, 0.7], seto: [0.35, 0.75], seto_alto: [0.45, 0.65], lantana: [0.8], mata: [0.5],
  balas_mezcla: [1.1, 2.3], balas_verdes: [1.1, 2.3], balas_carton: [1.1, 2.3], monton_mezcla: [3.2], monton_compost: [3.6], monton_poda: [3], caja_verde: [1.25, 1.9], caja_roja: [1.25, 1.9], valla_planta: [0.25, 2.8], muro_bloque: [0.45, 1.1], foco_torre: [0.3], garita: [1.3, 1.4], pala: [1.2, 1.8], criba: [1.2, 2.6] };
const LUCES = new Set(['foco_torre', 'farola_villa', 'farola_brazos', 'farola_flores', 'farola_cuatro', 'farola_disco', 'farola_naranja', 'farola_gv', 'farola_globo', 'farola_parque']);
const MANZANA = 110, CERCA = 60;
let pieza = null, pide = null, celdas = new Map(), mundo = null, escena = null;

// lista de la ficha a [x, z, rumbo, pieza, alto]; las farolas entran además en las del mapa, para que alumbren y se esquiven
export function leeAdornos(ficha) {
  const r = []; for (const [t, L] of Object.entries(ficha.adornos || {})) for (const [x, z, a = 0, y = 0] of L) r.push([x, z, a, t, y]); return r;
}
export const alumbra = (a) => LUCES.has(a[3]) && !a[4];
export function choquesDe(a) {
  const c = CHOCA[a[3]]; if (!c || a[4] > 2) return []; const [r, l = 0] = c; if (!l) return [[a[0], a[1], r]];
  const t = a[2] * Math.PI / 180, u = Math.cos(t), v = Math.sin(t), n = Math.max(2, Math.ceil(l / r) + 1), R = []; for (let i = 0; i < n; i++) { const s = l * (i / (n - 1) * 2 - 1); R.push([a[0] + u * s, a[1] + v * s, r]); } return R;
}

async function carga() {
  const { geo, e, mat } = await cargarObra('adornos'), A = geo.attributes, ix = geo.index.array, P = {};
  for (const [n, [ini, base, total]] of Object.entries(e.piezas)) {
    const mapa = new Map(), I = new Uint16Array(total), V = []; for (let i = 0; i < total; i++) { const v = ix[ini + i]; let k = mapa.get(v); if (k === undefined) { mapa.set(v, k = V.length); V.push(v); } I[i] = k; }
    const p = new Float32Array(V.length * 3), nn = new Float32Array(V.length * 3), uv = new Int16Array(V.length * 2), m = new Uint8Array(V.length * 4), c = new Uint8Array(V.length * 4);
    V.forEach((v, k) => { p.set([A.position.getX(v), A.position.getY(v), A.position.getZ(v)], k * 3); nn.set([A.normal.getX(v), A.normal.getY(v), A.normal.getZ(v)], k * 3); uv.set([A.uv.getX(v), A.uv.getY(v)], k * 2); m.set([A.aM.getX(v), A.aM.getY(v), A.aM.getZ(v), A.aM.getW(v)], k * 4); c.set([A.aTinte.getX(v) * 255, A.aTinte.getY(v) * 255, A.aTinte.getZ(v) * 255, 255], k * 4); });
    const focos = []; if (LUCES.has(n)) for (let i = 0; i < V.length; i++) if (m[i * 4 + 2] > 60) {   // centro de cada farol encendido
      const a = p[i * 3], b = p[i * 3 + 1], d = p[i * 3 + 2]; let f = focos.find(f => Math.hypot(f[0] / f[3] - a, f[1] / f[3] - b, f[2] / f[3] - d) < 0.42); if (!f) focos.push(f = [0, 0, 0, 0]); f[0] += a; f[1] += b; f[2] += d; f[3]++; }
    P[n] = { p, n: nn, uv, m, c, I, base, focos: focos.map(f => [f[0] / f[3], f[1] / f[3], f[2] / f[3]]) };
  }
  geo.dispose(); mat.onBeforeCompile = mat.onBeforeCompile.bind(mat); return { P, mat };
}

export function colocarAdornos(world, scene) {
  for (const c of celdas.values()) suelta(c); celdas = new Map(); mundo = world; escena = scene;
  for (const L of world.d.adornosBy) for (const a of L) { const k = Math.floor(a[0] / MANZANA) + ',' + Math.floor(a[1] / MANZANA); let c = celdas.get(k); if (!c) celdas.set(k, c = { L: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, malla: null }); c.L.push(a); c.x0 = Math.min(c.x0, a[0]); c.x1 = Math.max(c.x1, a[0]); c.z0 = Math.min(c.z0, a[1]); c.z1 = Math.max(c.z1, a[1]); }
}
function suelta(c) { if (c.malla) { escena.remove(c.malla); c.malla.geometry.dispose(); c.malla = null; } }

function funde(c) {
  const L = c.L.filter(a => pieza.P[a[3]]), T = mundo.T, x0 = (c.x0 + c.x1) / 2, z0 = (c.z0 + c.z1) / 2, y0 = T.heightAt(x0, z0); let nv = 0, ni = 0, nb = 0; for (const a of L) { const q = pieza.P[a[3]]; nv += q.p.length / 3; ni += q.I.length; nb += q.base; }
  const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), uv = new Int16Array(nv * 2), m = new Uint8Array(nv * 4), co = new Uint8Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, ib = 0, fi = nb;
  for (const ad of L) {
    const [x, z, r, t, alto] = ad;
    const q = pieza.P[t], a = Math.PI - r * Math.PI / 180, s = Math.sin(a), k = Math.cos(a), y = T.heightAt(x, z) + alto - y0, h = q.p.length / 3;
    if (q.focos.length) { ad.focos = q.focos.map(([a, b, c]) => [x + a * k + c * s, y + y0 + b, z - a * s + c * k]); ad.foco = ad.focos.reduce((u, f) => u.map((e, i) => e + f[i] / q.focos.length), [0, 0, 0]); }
    for (let i = 0; i < h; i++) {
      const X = q.p[i * 3], Z = q.p[i * 3 + 2], N = q.n[i * 3], M = q.n[i * 3 + 2], o = v + i;
      p[o * 3] = x - x0 + X * k + Z * s; p[o * 3 + 1] = y + q.p[i * 3 + 1]; p[o * 3 + 2] = z - z0 - X * s + Z * k; n[o * 4] = (N * k + M * s) * 127; n[o * 4 + 1] = q.n[i * 3 + 1] * 127; n[o * 4 + 2] = (-N * s + M * k) * 127;
    }
    uv.set(q.uv, v * 2); m.set(q.m, v * 4); co.set(q.c, v * 4);
    for (let i = 0; i < q.base; i++) I[ib++] = q.I[i] + v; for (let i = q.base; i < q.I.length; i++) I[fi++] = q.I[i] + v; v += h;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aM', new THREE.BufferAttribute(m, 4)); g.setAttribute('aTinte', new THREE.BufferAttribute(co, 4, true));
  g.setAttribute('aUso', new THREE.BufferAttribute(new Uint8Array(nv * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
  const o = new THREE.Mesh(g, pieza.mat); o.name = 'adornos'; o.position.set(x0, y0, z0); o.castShadow = o.receiveShadow = true; o.layers.enable(1); o.updateMatrixWorld(true); o.matrixAutoUpdate = false; o.userData.base = nb; return o;
}

// Levanta lo que se acerca y suelta lo que queda lejos; funde como mucho una manzana por llamada. Devuelve cuántas faltan.
export function actualizarAdornos(x, z, vista = 260) {
  if (!mundo || !celdas.size) return 0; let falta = 0, hecho = false;
  for (const c of celdas.values()) {
    const d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1));
    if (d > vista + 250) { suelta(c); continue; } if (d > vista + 60 && !c.malla) continue;
    if (!c.malla) {
      if (!pieza) { falta++; pide ||= carga().then(r => { pieza = r; }).catch(e => { console.warn('sin adornos', e); mundo = null; }); continue; }
      if (hecho) { falta++; continue; } c.malla = funde(c); escena.add(c.malla); hecho = true;
    }
    const g = c.malla.geometry, cerca = d < CERCA * vista / 260; c.malla.visible = d < vista; c.malla.castShadow = d < vista * 0.45; g.setDrawRange(0, cerca ? Infinity : c.malla.userData.base);
  }
  return falta;
}
