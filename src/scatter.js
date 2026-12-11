// Vegetación y piedras de monte bajo mediterráneo esparcidas por el terreno sin asfaltar: lentisco y
// coscoja (matas), esparto y hierba seca, pitas y piedras sueltas. La densidad depende del tipo de zona
// (monte, pinar, solar, parque), del ruido y de la pendiente; nunca en calles, aceras, playas ni edificios.
// Cuatro lotes instanciados globales (uno por tipo) que solo suben a la GPU las celdas cercanas.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './sky.js';

const CELL = 50;
const KINDS = ['shrub', 'grass', 'agave', 'rock', 'palmito']; // fase 3: «agave» pasa a ser la chumbera y se añade el palmito (glTF)
const DENS = { scrub: 1.4, forest: 1.0, bare: 0.55, rock: 0.8, park: 0.45, golf: 0.08, farmland: 0.05, orchard: 0.15, residential: 0.2, cemetery: 0.15, wetland: 0.4 };
const AVOID = new Set(['water', 'saltpond', 'beach', 'sand', 'pitch', 'pool', 'parking', 'plaza', 'greenhouse', 'marina', 'pier', 'industrial']);

function edgeDist(x, z, p) {
  let m = 1e9;
  for (let i = 0, n = p.length / 2; i < n; i++) {
    const ax = p[i * 2], az = p[i * 2 + 1], bx = p[((i + 1) % n) * 2], bz = p[((i + 1) % n) * 2 + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return m;
}
function colored(geo, f) {
  geo = geo.index ? geo.toNonIndexed() : geo; if (geo.attributes.uv) geo.deleteAttribute('uv');
  const p = geo.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.computeVertexNormals(); return geo;
}
function makeGeos() {
  const rnd = mulberry(777);
  // mata (lentisco, coscoja): racimo de lóbulos irregulares de tamaño decreciente hacia fuera, con normales
  // suavizadas por lóbulo (aspecto de follaje, no de poliedro), tono distinto por lóbulo y moteado claro/oscuro
  const blobs = [];
  for (let i = 0; i < 8; i++) {
    const out = i / 8, r = (0.42 - out * 0.18) * (0.8 + rnd() * 0.4), g = mergeVertices(new THREE.IcosahedronGeometry(r, 0).deleteAttribute('normal').deleteAttribute('uv'));
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const j = 1 + (rnd() - 0.5) * 0.45; p.setXYZ(k, p.getX(k) * j, p.getY(k) * 0.8 * j, p.getZ(k) * j); }
    const a = rnd() * Math.PI * 2, d = out * 0.62; g.translate(Math.cos(a) * d, r * 0.55 + (1 - out) * 0.22, Math.sin(a) * d); g.computeVertexNormals();
    const tone = [0.75 + rnd() * 0.5, 0.85 + rnd() * 0.3, 0.7 + rnd() * 0.45], cg = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), m = (0.42 + Math.min(1, y * 0.9) * 0.6) * (0.85 + rnd() * 0.3);
      cg[k * 3] = 0.15 * tone[0] * m; cg[k * 3 + 1] = 0.165 * tone[1] * m; cg[k * 3 + 2] = 0.105 * tone[2] * m; }
    g.setAttribute('color', new THREE.BufferAttribute(cg, 3)); blobs.push(g);
  }
  const shrub = mergeGeometries(blobs);
  // esparto / hierba seca: haz de hojas finas inclinadas
  const blades = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + rnd(), h = 0.45 + rnd() * 0.35;
    blades.push(new THREE.ConeGeometry(0.025, h, 3, 1).translate(0, h / 2, 0).rotateX(0.35 + rnd() * 0.3).rotateY(a));
  }
  const grass = colored(mergeGeometries(blades.map(g => g.index ? g.toNonIndexed() : g)), (c, x, y) => c.setRGB(0.55, 0.49, 0.28).multiplyScalar(0.6 + y * 0.9));
  // pita (agave): hojas carnosas en roseta, verde azulado
  const leaves = [];
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2, h = 0.9 + rnd() * 0.4, tilt = 0.35 + (i % 3) * 0.22;
    leaves.push(new THREE.ConeGeometry(0.09, h, 4, 1).scale(1, 1, 0.35).translate(0, h / 2, 0).rotateX(tilt).rotateY(a));
  }
  const agave = colored(mergeGeometries(leaves.map(g => g.index ? g.toNonIndexed() : g)), (c, x, y) => c.setRGB(0.3, 0.42, 0.38).multiplyScalar(0.6 + y * 0.45));
  // piedra: dodecaedro deformado y medio enterrado
  const rk = new THREE.DodecahedronGeometry(0.5, 0); const rp = rk.attributes.position;
  for (let k = 0; k < rp.count; k++) rp.setXYZ(k, rp.getX(k) * (1 + (rnd() - 0.5) * 0.4), rp.getY(k) * 0.55, rp.getZ(k) * (1 + (rnd() - 0.5) * 0.4));
  rk.translate(0, 0.08, 0);
  const rock = colored(rk, (c, x, y) => c.setRGB(0.5, 0.46, 0.4).multiplyScalar(0.75 + y * 0.6));
  return { shrub, grass, agave, rock, palmito: shrub };
}

class Batch {
  constructor(scene, geo, mat, cast) { this.scene = scene; this.geo = geo; this.mat = mat; this.cast = cast; this.cap = 0; this.mesh = null; this.n = 0; }
  fill(blocks) {
    let n = 0; for (const b of blocks) n += b.n;
    if (!n && !this.mesh) return;
    if (n > this.cap) {
      const cap = Math.max(n, Math.ceil(this.cap * 1.5), 1024);
      if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); }
      const m = new THREE.InstancedMesh(this.geo, this.mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.castShadow = this.cast; m.receiveShadow = true; // sin reflejo: lejos de la orilla
      this.scene.add(m); this.mesh = m; this.cap = cap;
    }
    const M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array; let o = 0;
    for (const b of blocks) { M.set(b.m.subarray(b.s * 16, (b.s + b.n) * 16), o * 16); C.set(b.c.subarray(b.s * 3, (b.s + b.n) * 3), o * 3); o += b.n; }
    this.mesh.count = n; this.n = n;
    this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, n * 16); this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.clearUpdateRanges(); this.mesh.instanceColor.addUpdateRange(0, n * 3); this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Scatter {
  constructor(scene, data, quality) {
    this.d = data; this.T = data.terrain; this.R = quality.scatterR || 0; this.enabled = this.R > 0;
    if (!this.enabled) return;
    const geos = makeGeos(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    this.batches = KINDS.map((k) => new Batch(scene, geos[k], mat, k !== 'grass' && k !== 'rock'));
    this.dirty = true; this.last = null;
  }
  // job por partes, como el kit de fachadas
  job(k, x0, z0, size, c) {
    const it = this.gen(k, x0, z0, size, c);
    return { step: (ms) => { const t0 = performance.now(); for (;;) { const r = it.next(); if (r.done) return r.value; if (performance.now() - t0 > ms) return undefined; } } };
  }
  *gen(k, x0, z0, size, c) {
    if (!this.enabled) return null;
    const d = this.d, T = this.T, rnd = mulberry(k * 131 + 17);
    const areas = d.areasBy[k] || [], blds = d.buildingsBy[k] || [];
    const inPoly = (x, z, p) => { let r = false; for (let i = 0, j = p.length / 2 - 1; i < p.length / 2; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) r = !r; } return r; };
    // rejilla de 25 m con los edificios y zonas que la tocan
    const grid = new Map(), put = (o, bb, tag) => { for (let gx = Math.floor((bb[0] - x0) / 25); gx <= Math.floor((bb[2] - x0) / 25); gx++) for (let gz = Math.floor((bb[1] - z0) / 25); gz <= Math.floor((bb[3] - z0) / 25); gz++) { const key = gx * 1000 + gz; let a = grid.get(key); if (!a) grid.set(key, a = []); a.push([tag, o]); } };
    for (const b of blds) put(b, b.bbox, 'b');
    for (const a of areas) put(a, a.bbox, 'a');
    yield;
    const mask = c.maskData, mr = c.maskRes;
    const cells = new Map(); // celda -> listas por tipo [x, y, z, s, rot, r, g, b]
    const add = (kind, x, y, z, s, rot, col) => {
      const key = Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
      let cl = cells.get(key); if (!cl) cells.set(key, cl = { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, L: [[], [], [], [], []] });
      cl.L[kind].push(x, y, z, s, rot, col[0], col[1], col[2]);
    };
    const STEP = 2.6;
    for (let gz = 0; gz < size / STEP; gz++) {
      for (let gx = 0; gx < size / STEP; gx++) {
        const x = x0 + (gx + rnd()) * STEP, z = z0 + (gz + rnd()) * STEP;
        // máscara: nada en asfalto, aceras ni arena
        if (mask) { const px = Math.floor((x - x0) / size * mr), pz = Math.floor((z - z0) / size * mr), o = (pz * mr + px) * 4; if (mask[o] > 40 || mask[o + 2] > 40) continue; }
        if (T.sdAt(x, z) < 15) continue; // ni en la orilla ni en paseos marítimos
        if (d.onPaved?.(x, z)) continue;  // ni en las plazas y paseos pavimentados de plazas.js
        let dens = blds.length > 60 ? 0 : 0.45, bad = false; // en ciudad solo dentro de zonas verdes cartografiadas (no en plazas sin mapear)
        for (const [tag, o] of grid.get(Math.floor((x - x0) / 25) * 1000 + Math.floor((z - z0) / 25)) || []) {
          if (x < o.bbox[0] || x > o.bbox[2] || z < o.bbox[1] || z > o.bbox[3]) continue;
          if (tag === 'b') { if (inPoly(x, z, o.p)) { bad = true; break; } continue; }
          if (!inPoly(x, z, o.p)) continue;
          if (AVOID.has(o.cls) && !(o.cls === 'parking' && o._dirt)) { bad = true; break; }
          // parcelas cultivadas: dentro, nada de monte (están labradas o limpias); solo vegetación de linde junto al borde
          if (o.cls === 'farmland' || o.cls === 'orchard') { if (edgeDist(x, z, o.p) > 2.2) { bad = true; break; } dens = Math.max(dens, 0.75); continue; }
          dens = o.cls === 'parking' ? 0.08 : Math.max(dens, DENS[o.cls] ?? 0.05);
        }
        if (bad) continue;
        // manchas: el monte no es uniforme
        const nz = 0.5 + 0.5 * Math.sin(x * 0.043 + Math.sin(z * 0.031) * 2) * Math.cos(z * 0.037 + Math.sin(x * 0.029) * 2);
        const p = dens * (0.25 + 1.1 * nz) * 0.55;
        const r = rnd(); if (r > p) continue;
        const y = T.heightAt(x, z); if (y < 0.3) continue;
        // en las laderas, más piedra y afloramientos
        const slope = Math.hypot(T.heightAt(x + 1.5, z) - y, T.heightAt(x, z + 1.5) - y) / 1.5;
        const v = rnd() - Math.min(0.5, slope * 0.8), rot = rnd() * 6.283, tint = 0.85 + rnd() * 0.3;
        // matas: del verde oscuro del lentisco al gris verdoso del romero y el tomillo
        const gr = rnd();
        if (v > 0.58 ? false : v > 0.16) { if (gr > 0.86) add(4, x, y - 0.05, z, 0.7 + rnd() * 0.6, rot, [tint, tint, tint]); else add(0, x, y - 0.05, z, (0.5 + rnd() * 1.1) * (gr < 0.3 ? 0.7 : 1), rot, gr < 0.3 ? [tint * 1.15, tint * 1.12, tint * 1.0] : [tint * 0.9, tint * (1.0 + rnd() * 0.1), tint * 0.8]); }
        else if (v <= 0.16) add(3, x, y - 0.1, z, 0.35 + Math.pow(rnd(), 2) * (1.0 + slope * 2.5), rot, [tint, tint * 0.97, tint * 0.93]);
        else if (v < 0.93) add(1, x, y - 0.02, z, 1.0 + rnd() * 0.9, rot, [tint, tint, tint * 0.95]);
        else add(2, x, y - 0.05, z, 0.6 + rnd() * 0.6, rot, [tint, tint, tint]);
      }
      if (gz % 6 === 5) yield;
    }
    if (!cells.size) return null;
    // empaquetar por tipo, celdas contiguas
    const out = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let kind = 0; kind < KINDS.length; kind++) {
      let n = 0; for (const cl of cells.values()) n += cl.L[kind].length / 8;
      const m = new Float32Array(n * 16), col = new Float32Array(n * 3), cs = []; let o = 0;
      for (const cl of cells.values()) {
        const L = cl.L[kind]; if (!L.length) continue;
        cs.push({ x: cl.x, z: cl.z, s: o, n: L.length / 8 });
        for (let i = 0; i < L.length; i += 8) {
          q.setFromAxisAngle(up, L[i + 4]); const s = L[i + 3];
          m4.compose(pv.set(L[i], L[i + 1], L[i + 2]), q, sv.set(s, s * (kind === 3 ? 0.8 + (i % 5) * 0.1 : 1), s));
          m4.toArray(m, o * 16); col[o * 3] = L[i + 5]; col[o * 3 + 1] = L[i + 6]; col[o * 3 + 2] = L[i + 7]; o++;
        }
      }
      out.push({ m, c: col, cells: cs, n });
      yield;
    }
    this.dirty = true;
    return out;
  }
  // fase 3: chumbera y palmito glTF (vegkit.js) en lugar de la pita procedural
  useVeg(VEG) {
    if (!this.enabled || !VEG.geo.opuntia_fol) return;
    this.veg = true;
    const set = (i, g) => { const b = this.batches[i]; b.geo = g; if (b.mesh) b.mesh.geometry = g; };
    set(2, VEG.geo.opuntia_fol); if (VEG.geo.chamaerops_fol) set(4, VEG.geo.chamaerops_fol);
    this.dirty = true;
  }
  update(camPos, chunks) {
    if (!this.enabled) return;
    if (!this.dirty && this.last && Math.hypot(camPos.x - this.last.x, camPos.z - this.last.z) < 12) return;
    this.dirty = false; this.last = { x: camPos.x, z: camPos.z };
    const r2 = (this.R + CELL * 0.75) ** 2, rNear = (Math.min(this.R, 80) + CELL * 0.75) ** 2, blocks = [[], [], [], [], []];
    for (const c of chunks) {
      const s = c.scatter; if (!s || c.disposed) continue;
      for (let kind = 0; kind < s.length; kind++) for (const cl of s[kind].cells) {
        const dx = cl.x - camPos.x, dz = cl.z - camPos.z;
        // chumbera y palmito son modelos detallados: solo cerca (y el palmito solo cuando ha llegado su modelo)
        if ((kind === 2 || kind === 4) && (dx * dx + dz * dz > rNear || (kind === 4 && !this.veg))) continue;
        if (dx * dx + dz * dz < r2) blocks[kind].push({ m: s[kind].m, c: s[kind].c, s: cl.s, n: cl.n });
      }
    }
    this.batches.forEach((b, i) => b.fill(blocks[i]));
  }
}
