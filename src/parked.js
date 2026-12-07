// Coches aparcados: aparcamientos en superficie llenos por filas y cordón en las calles de sentido único
// (y en las de doble sentido muy anchas). Son estáticos, se dibujan por trozo con mallas instanciadas
// y chocan como obstáculos.
import * as THREE from 'three';
import { buildModel } from './fleet.js';
import { DRIVABLE } from './data.js';
import { mulberry } from './sky.js';

const KINDS = ['hatch', 'hatch', 'hatch', 'sedan', 'sedan', 'suv', 'suv', 'van'];
const LEN = { hatch: 4.05, sedan: 4.7, suv: 4.55, van: 4.9 };
const PALETTE = ['#f2f2f0', '#f2f2f0', '#d9dadc', '#1c1c1e', '#1c1c1e', '#7d8084', '#a7a9ad', '#8a1c1c', '#1f3d6b', '#3c4d5e',
  '#2f4a36', '#c9b48a', '#5a3b2a', '#b53a1d', '#e0c341', '#4a6c8f'];
export class ParkedCars {
  constructor() {
    this.models = {};
    this.paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.1 });
    this.restMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
    for (const k of new Set(KINDS)) this.models[k] = buildModel(k, true);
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
        for (const side of sides === 3 ? [1, -1] : [1]) {
          const off = w / 2 - 1.05;
          for (let s = 7; s < L - 7; s += 5.6 + rnd() * 0.8) {
            if (rnd() > 0.72) continue;
            const x = ax + tx * s + rx * off * side, z = az + tz * s + rz * off * side;
            if (!inChunk(x, z) || near(x, z, r, 3.5)) continue;
            out.push([x, z, side > 0 ? head : head + Math.PI, KINDS[Math.floor(rnd() * KINDS.length)]]);
          }
        }
      }
    }
    // 2) aparcamientos en superficie: filas en la dirección del lado más largo
    for (const a of d.areasBy[k]) {
      if (a.cls !== 'parking' || a.p.length < 6) continue;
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
    return out;
  }

  build(d, k, x0, z0, size, hAt, add) {
    const list = this.slots(d, k, x0, z0, size, hAt);
    if (!list.length) return { obs: [], meshes: [] };
    const meshes = [];
    const by = {};
    for (const s of list) (by[s[3]] ||= []).push(s);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const rnd = mulberry(k * 31 + 5);
    for (const kind in by) {
      const arr = by[kind], M = this.models[kind];
      const a = new THREE.InstancedMesh(M.paint, this.paintMat, arr.length), b = new THREE.InstancedMesh(M.rest, this.restMat, arr.length);
      a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(arr.length * 3), 3);
      arr.forEach(([x, z, h], i) => {
        q.setFromAxisAngle(up, h); m.compose(v.set(x, hAt(x, z), z), q, one);
        a.setMatrixAt(i, m); b.setMatrixAt(i, m); a.setColorAt(i, c.set(PALETTE[Math.floor(rnd() * PALETTE.length)]));
      });
      for (const o of [a, b]) { o.userData.sharedGeo = true; o.castShadow = true; o.receiveShadow = true; o.computeBoundingSphere(); add(o); meshes.push(o); }
    }
    // obstáculos: tres círculos por coche
    const obs = [];
    for (const [x, z, h, kind] of list) {
      const fx = Math.sin(h), fz = Math.cos(h), o = LEN[kind] / 2 - 0.9;
      obs.push([x + fx * o, z + fz * o, 0.9], [x, z, 0.9], [x - fx * o, z - fz * o, 0.9]);
    }
    return { obs, meshes };
  }
}

function inPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
