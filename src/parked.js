// Coches aparcados: aparcamientos en superficie llenos por filas y cordón en las calles de sentido único
// (y en las de doble sentido muy anchas). Son estáticos, se dibujan por trozo con mallas instanciadas
// y chocan como obstáculos.
import { real } from './real.js';
import { enPlaza } from './pueblos.js';
import * as THREE from 'three';
import { carModel, carShader, carKit, kitMaterial, shareGeo } from './carbody.js';
import { DRIVABLE } from './data.js';
import { mulberry } from './sky.js';

const KINDS = ['hatch', 'hatch', 'hatch', 'hatch', 'hatch', 'hatch', 'sedan', 'sedan', 'sedan', 'suv', 'suv', 'suv', 'suv', 'familiar', 'familiar', 'van'], STREET = [...KINDS, ...KINDS, 'van', 'furgon'];
const LEN = { hatch: 4.05, sedan: 4.7, suv: 4.55, familiar: 4.68, van: 4.7, furgon: 5.4 }, PLAIN = { familiar: 'sedan', furgon: 'van' };
const NEAR = 20, NMAX = 12; // a menos de NEAR metros, los NMAX coches más próximos se dibujan con el modelo completo
// colores del parque español: mandan el blanco, los grises, la plata y el negro; el resto, apagados y pocos
const PALETTE = [['#dcddda', 30], ['#e3e1d8', 4], ['#a9acaf', 14], ['#7b7f83', 9], ['#4a4d51', 11], ['#17181a', 12], ['#1b2a44', 6], ['#34506e', 3], ['#5a1518', 4], ['#7d1f1b', 3], ['#8d8574', 2], ['#38443a', 1], ['#6e8794', 1]]
  .flatMap(([c, n]) => new Array(n).fill(c));
const LEJOS = 50; // a partir de aquí, el modelo ligero

// Añade a un modelo dos versiones ligeras hechas agrupando vértices en celdas: [todo, de lejos, sombra], como tramos de un
// mismo índice. Así la sombra de un coche quieto cuesta unas decenas de triángulos sin otra malla.
function aligera(g) {
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, q = new THREE.BufferGeometry(), src = Array.from(g.index.array), idx = [...src], tramos = [[0, src.length]], celdas = [0.17, 0.34];
  const pos = new Float32Array(n * 3 * 3); for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) { pos[(v * n + i) * 3] = P.getX(i); pos[(v * n + i) * 3 + 1] = P.getY(i); pos[(v * n + i) * 3 + 2] = P.getZ(i); }
  celdas.forEach((C, v) => {
    const sitio = new Map(), rep = new Map(), a = new Array(n), cel = new Array(n), ini = idx.length, off = (v + 1) * n, vistos = new Set();
    for (let i = 0; i < n; i++) {
      const c = cel[i] = [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x / C)).join(); let s = sitio.get(c); if (!s) sitio.set(c, s = [0, 0, 0, 0]);
      s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3]++;
      const k = v ? c : c + '|' + [N.getX(i), N.getY(i), N.getZ(i)].map(x => Math.round(x * 1.4)).join(); if (!rep.has(k)) rep.set(k, i); a[i] = rep.get(k);
    }
    for (let i = 0; i < n; i++) { const s = sitio.get(cel[i]); for (let e = 0; e < 3; e++) pos[(off + i) * 3 + e] = s[e] / s[3]; }
    for (let t = 0; t < src.length; t += 3) {
      const [x, y, z] = [src[t], src[t + 1], src[t + 2]]; if (cel[x] === cel[y] || cel[y] === cel[z] || cel[x] === cel[z]) continue;
      const k = [cel[x], cel[y], cel[z]].sort().join('/'); if (vistos.has(k)) continue; vistos.add(k); idx.push(off + a[x], off + a[y], off + a[z]);
    }
    tramos.push([ini, idx.length - ini]);
  });
  for (const k in g.attributes) { const A = g.attributes[k]; if (k === 'position') continue; const s = A.itemSize, o = new A.array.constructor(n * s * 3); for (let v = 0; v < 3; v++) for (let i = 0; i < n; i++) for (let e = 0; e < s; e++) o[(v * n + i) * s + e] = A.isInterleavedBufferAttribute ? A.data.array[i * A.data.stride + A.offset + e] : A.array[i * s + e]; q.setAttribute(k, new THREE.BufferAttribute(o, s, A.normalized)); }
  q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setIndex(idx); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; q.setDrawRange(...tramos[0]); q.userData.tramos = tramos; return q;
}
const conSombraLigera = (m, t) => { const g = m.geometry; m.onBeforeShadow = () => g.setDrawRange(...g.userData.tramos[2]); m.onAfterShadow = () => g.setDrawRange(...g.userData.tramos[t]); };

export class ParkedCars {
  constructor() {
    // una sola malla y un material por modelo: el color de la instancia solo tiñe la chapa
    this.models = {}; this.mats = {}; this.near = {}; this.live = new Set();
    for (const k of new Set(STREET)) {
      const K = carKit(k); if (K) {
        this.models[k] = aligera(K.far); const l = (this.lejos ||= {})[k] = shareGeo(this.models[k]); l.userData.tramos = this.models[k].userData.tramos; l.setDrawRange(...l.userData.tramos[1]); this.mats[k] = kitMaterial(K, 'quieto', false);
        const a = this.near[k] = new THREE.InstancedMesh(shareGeo(K.near), kitMaterial(K, 'quieto', true), NMAX); a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NMAX * 3), 3);
        a.count = 0; a.frustumCulled = false; a.castShadow = a.receiveShadow = true; a.renderOrder = -1; continue;
      }
      if (PLAIN[k]) continue;
      this.models[k] = carModel(k, 0);
      this.mats[k] = carShader(new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.45, transparent: true }), k, 'quieto');
    }
  }

  // huecos de un trozo: [x, z, rumbo, tipo]
  slots(d, k, x0, z0, size, hAt) {
    const rnd = mulberry(k * 7919 + 13), out = [];
    const roads = d.roadsBy[k];
    const inChunk = (x, z) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size;
    const near = (x, z, self, margin) => {
      for (const o of roads) {
        if (o === self || !DRIVABLE.has(o.kind) || o.kind === 'track') continue;
        const b = o.bbox, m = o.width / 2 + margin;
        if (x < b[0] - m || x > b[2] + m || z < b[1] - m || z > b[3] + m) continue;
        const p = o.p;
        for (let i = 0; i < p.length - 2; i += 2) {
          const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) < m) return true;
        }
      }
      return false;
    };
    // 1) cordón en la calle
    for (const r of roads) {
      const sides = r.park;
      if (!sides) continue;
      const p = r.p, w = r.width;
      for (let i = 0; i < p.length - 2; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 14) continue;
        const tx = dx / L, tz = dz / L, rx = -tz, rz = tx; // derecha del sentido (−tz, tx)
        const head = Math.atan2(tx, tz);
        for (const side of sides === 3 ? [1, -1] : sides === 2 ? [-1] : [1]) {
          const off = w / 2 - 1.05;
          const hueco = r.cordon && !r.oneway ? 11 : 7;   // en las avenidas de doble sentido el camión necesita la esquina libre para girar
          for (let s = hueco; s < L - hueco; s += 5.6 + rnd() * 0.8) {
            if (rnd() > 0.72) continue;
            const x = ax + tx * s + rx * off * side, z = az + tz * s + rz * off * side;
            if (!inChunk(x, z) || near(x, z, r, 3.5)) continue;
            out.push([x, z, side > 0 ? head : head + Math.PI, STREET[Math.floor(rnd() * STREET.length)]]);
          }
        }
      }
    }
    // 2) aparcamientos en superficie. Los medidos en la foto aérea vienen en la ficha: [x0, z0, x1, z1, rumbo, plazas]
    const filas = (d.pueblos || []).flatMap(f => f.filas || []).concat(d.filas || []);
    for (const [ax, az, bx, bz, r, n] of filas) {
      const g = r * Math.PI / 180, lleno = 0.6 + rnd() * 0.3;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (rnd() > lleno || !inChunk(x, z) || near(x, z, null, 1.2)) continue;
        out.push([x, z, Math.atan2(Math.sin(g), -Math.cos(g)) + (rnd() < 0.3 ? Math.PI : 0) + (rnd() - 0.5) * 0.05, KINDS[Math.floor(rnd() * KINDS.length)]]);
      }
    }
    // los que se ven en la foto aérea (data/real.json), uno a uno; las filas medidas a mano mandan
    const [ci, cj] = d.chunkOf(x0 + size / 2, z0 + size / 2), visto = real.get(ci + ',' + cj);
    if (visto) for (const [x, z, h] of d.cochesBy[k]) {
      if (enPlaza(x, z)) continue;   // el día del vuelo había uno descargando, pero ahí no se aparca
      if (near(x, z, null, 1.3) || filas.some(f => { const dx = f[2] - f[0], dz = f[3] - f[1], t = Math.max(0, Math.min(1, ((x - f[0]) * dx + (z - f[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - f[0] - dx * t, z - f[1] - dz * t) < 4; })) continue;
      out.push([x, z, h + (rnd() < 0.5 ? Math.PI : 0), KINDS[Math.floor(rnd() * KINDS.length)]]);
    }
    // los demás: filas en la dirección del lado más largo
    if (!visto) for (const a of d.areasBy[k]) {
      if (a.cls !== 'parking' || a.p.length < 6 || filas.some(f => inPoly((f[0] + f[2]) / 2, (f[1] + f[3]) / 2, a.p))) continue;
      const p = a.p; let best = 0, ang = 0;
      for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (l > best) { best = l; ang = Math.atan2(p[i + 3] - p[i + 1], p[i + 2] - p[i]); } }
      const ux = Math.cos(ang), uz = Math.sin(ang), vx = -uz, vz = ux;
      // caja del polígono en ejes propios
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) { const u = p[i] * ux + p[i + 1] * uz, v = p[i] * vx + p[i + 1] * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      if ((u1 - u0) * (v1 - v0) > 60000) continue; // demasiado grande: probablemente mal etiquetado
      const fill = 0.55 + rnd() * 0.35;
      // módulo: plaza (5 m) + plaza (5 m) + pasillo (6 m)
      for (let v = v0 + 2.5; v < v1 - 2.5; v += 16) {
        for (const [dv, flip] of [[0, 0], [5, 1]]) {
          for (let u = u0 + 1.6; u < u1 - 1.6; u += 2.6) {
            if (rnd() > fill) continue;
            const vv = v + dv, x = u * ux + vv * vx, z = u * uz + vv * vz;
            if (!inChunk(x, z)) continue;
            let ok = true;
            for (const [cu, cv] of [[-1.1, -2.3], [1.1, -2.3], [-1.1, 2.3], [1.1, 2.3]]) {
              if (!inPoly(x + ux * cu + vx * cv, z + uz * cu + vz * cv, p)) { ok = false; break; }
            }
            if (!ok || near(x, z, null, 2.6)) continue;
            const head = Math.atan2(vx, vz) + (flip ? Math.PI : 0) + (rnd() - 0.5) * 0.08;
            out.push([x, z, head, KINDS[Math.floor(rnd() * KINDS.length)]]);
          }
        }
      }
    }
    // nadie aparca encima de un paso de peatones
    const X = (d.crossings || []).filter(c => c[0] > x0 - 8 && c[0] < x0 + size + 8 && c[1] > z0 - 8 && c[1] < z0 + size + 8);
    // ni encima de otro coche: en las esquinas se juntan los cordones de dos calles
    const ok = [], pisa = (a, b) => { const fx = Math.sin(a[2]), fz = Math.cos(a[2]); for (const u of [-1, -0.5, 0, 0.5, 1]) for (const w of [-0.9, 0.9]) { const l = LEN[a[3]] / 2 * u, x = a[0] + fx * l + fz * w - b[0], z = a[1] + fz * l - fx * w - b[1], gx = Math.sin(b[2]), gz = Math.cos(b[2]); if (Math.abs(x * gx + z * gz) < LEN[b[3]] / 2 && Math.abs(x * gz - z * gx) < 0.95) return true; } return false; };
    // ni delante de los contenedores de una parada
    const P = (d.paradas || []).filter(q => q[0] > x0 - 12 && q[0] < x0 + size + 12 && q[1] > z0 - 12 && q[1] < z0 + size + 12);
    for (const c of out) if (!P.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < 9.5) && !X.some(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < LEN[c[3]] / 2 + 3.2) && !ok.some(b => Math.abs(b[0] - c[0]) < 7 && Math.abs(b[1] - c[1]) < 7 && (pisa(c, b) || pisa(b, c)))) ok.push(c);
    return ok;
  }

  build(d, k, x0, z0, size, hAt, add) {
    const list = this.slots(d, k, x0, z0, size, hAt);
    if (!list.length) return { obs: [], meshes: [] };
    const meshes = [];
    const by = {};
    for (const s of list) { if (!this.models[s[3]]) s[3] = PLAIN[s[3]]; (by[s[3]] ||= []).push(s); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const rnd = mulberry(k * 31 + 5);
    for (const kind in by) {
      const arr = by[kind];
      const a = new THREE.InstancedMesh(this.models[kind], this.mats[kind], arr.length);
      a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(arr.length * 3), 3);
      arr.forEach(([x, z, h], i) => {
        q.setFromAxisAngle(up, h); m.compose(v.set(x, hAt(x, z), z), q, one);
        a.setMatrixAt(i, m); a.setColorAt(i, c.set(kind === 'furgon' || (kind === 'van' && rnd() < 0.6) ? PALETTE[0] : PALETTE[Math.floor(rnd() * PALETTE.length)]));
      });
      // copia de todas las instancias: cada poco se dejan delante solo las cercanas a la cámara (ver cull)
      a.userData.all = { m: a.instanceMatrix.array.slice(), c: a.instanceColor.array.slice(), xz: arr.map(([x, z]) => [x, z]) };
      a.userData.sharedGeo = true; a.renderOrder = -1; a.castShadow = true; a.receiveShadow = true; a.computeBoundingSphere(); add(a); meshes.push(a);
      const gl = this.lejos?.[kind]; if (gl) {
        const b = a.userData.lejos = new THREE.InstancedMesh(gl, this.mats[kind], arr.length); b.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(arr.length * 3), 3); b.count = 0;
        b.userData.sharedGeo = true; b.renderOrder = -1; b.castShadow = b.receiveShadow = true; b.boundingSphere = a.boundingSphere; conSombraLigera(a, 0); conSombraLigera(b, 1); add(b);
      }
      if (this.near[kind]) { a.userData.kind = kind; this.live.add(a); a.onBeforeRender = (r, scene, cam) => this.swap(scene, cam); }
    }
    // obstáculos: tres círculos por coche
    const obs = [];
    for (const [x, z, h, kind] of list) {
      const fx = Math.sin(h), fz = Math.cos(h), o = LEN[kind] / 2 - 0.9;
      obs.push([x + fx * o, z + fz * o, 0.9], [x, z, 0.9], [x - fx * o, z - fz * o, 0.9]);
    }
    return { obs, meshes };
  }

  // Cambia por el modelo completo los coches pegados a la cámara. Se llama al dibujar (es cuando se conoce la cámara) y
  // solo trabaja si esta se ha movido más de un metro o han aparecido trozos nuevos; el cambio se ve en el fotograma siguiente.
  swap(scene, cam) {
    if (!cam.isPerspectiveCamera || !(cam.layers.mask & 1)) return;
    const e = cam.matrixWorld.elements, x = e[12], z = e[14], p = this.at;
    if (p && p.n === this.live.size && Math.hypot(p.x - x, p.z - z) < 1) return;
    const got = {}, hit = new Map(); for (const k in this.near) { got[k] = []; if (!this.near[k].parent) scene.add(this.near[k]); }
    for (const m of this.live) {
      if (!m.parent) { this.live.delete(m); continue; }
      const s = m.boundingSphere, A = m.userData.all; if (!m.visible || Math.hypot(s.center.x - x, s.center.z - z) > s.radius + NEAR) continue;
      A.xz.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < NEAR * NEAR) got[m.userData.kind].push({ m, i, d }); });
    }
    this.at = { x, z, n: this.live.size };
    const far = Object.values(got).flat().map(o => o.d).sort((a, b) => a - b)[NMAX - 1] ?? Infinity;
    for (const k in got) {
      const a = this.near[k], L = got[k].filter(o => o.d <= far).slice(0, NMAX); a.count = L.length;
      L.forEach(({ m, i }, j) => { const A = m.userData.all; a.instanceMatrix.array.set(A.m.subarray(i * 16, i * 16 + 16), j * 16); a.instanceColor.array.set(A.c.subarray(i * 3, i * 3 + 3), j * 3); (hit.get(m) || hit.set(m, new Set()).get(m)).add(i); });
      a.instanceMatrix.needsUpdate = a.instanceColor.needsUpdate = true;
    }
    for (const m of this.live) { const h = hit.get(m) || null, o = m.userData.near; if (!h && !o) continue; if (h && o && h.size === o.size && [...h].every(i => o.has(i))) continue; m.userData.near = h; cullParked(m, ...(m.userData.cut || [x, z, 320])); }
  }
}

// deja al principio del búfer solo los coches a menos de D metros y dibuja solo esos
export function cullParked(mesh, cx, cz, D) {
  const A = mesh.userData.all, near = mesh.userData.near; if (!A) return; mesh.userData.cut = [cx, cz, D];
  const M = mesh.instanceMatrix.array, C = mesh.instanceColor.array, D2 = D * D, l = mesh.userData.lejos, L2 = l ? LEJOS * LEJOS : Infinity;
  let k = 0, kl = 0;
  for (let i = 0; i < A.xz.length; i++) {
    const dx = A.xz[i][0] - cx, dz = A.xz[i][1] - cz;
    if (dx * dx + dz * dz > D2 || near?.has(i)) continue;
    if (dx * dx + dz * dz > L2) { l.instanceMatrix.array.set(A.m.subarray(i * 16, i * 16 + 16), kl * 16); l.instanceColor.array.set(A.c.subarray(i * 3, i * 3 + 3), kl * 3); kl++; continue; }
    if (k !== i) { M.set(A.m.subarray(i * 16, i * 16 + 16), k * 16); C.set(A.c.subarray(i * 3, i * 3 + 3), k * 3); }
    k++;
  }
  if (l && (kl || l.count)) { l.count = kl; l.instanceMatrix.needsUpdate = l.instanceColor.needsUpdate = true; }
  if (k !== mesh.count || k) { mesh.count = k; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
}

function inPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
