// Coches aparcados: aparcamientos en superficie llenos por filas y cordón en las calles de sentido único
// (y en las de doble sentido muy anchas). Son estáticos, se dibujan por trozo con mallas instanciadas
// y chocan como obstáculos.
import * as THREE from 'three';
import { carModel, carShader } from './carbody.js';
import { DRIVABLE } from './data.js';
import { mulberry } from './sky.js';

const KINDS = ['hatch', 'hatch', 'hatch', 'sedan', 'sedan', 'suv', 'suv'];
const LEN = { hatch: 4.05, sedan: 4.7, suv: 4.55, van: 4.9 };
// colores del parque español: mandan el blanco, los grises, la plata y el negro; el resto, apagados y pocos
const PALETTE = [['#dcddda', 30], ['#e3e1d8', 4], ['#a9acaf', 14], ['#7b7f83', 9], ['#4a4d51', 11], ['#17181a', 12], ['#1b2a44', 6], ['#34506e', 3], ['#5a1518', 4], ['#7d1f1b', 3], ['#8d8574', 2], ['#38443a', 1], ['#6e8794', 1]]
  .flatMap(([c, n]) => new Array(n).fill(c));
export class ParkedCars {
  constructor() {
    // una sola malla y un material por modelo: el color de la instancia solo tiñe la chapa
    this.models = {}; this.mats = {};
    for (const k of new Set(KINDS)) {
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
      const arr = by[kind];
      const a = new THREE.InstancedMesh(this.models[kind], this.mats[kind], arr.length);
      a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(arr.length * 3), 3);
      arr.forEach(([x, z, h], i) => {
        q.setFromAxisAngle(up, h); m.compose(v.set(x, hAt(x, z), z), q, one);
        a.setMatrixAt(i, m); a.setColorAt(i, c.set(PALETTE[Math.floor(rnd() * PALETTE.length)]));
      });
      // copia de todas las instancias: cada poco se dejan delante solo las cercanas a la cámara (ver cull)
      a.userData.all = { m: a.instanceMatrix.array.slice(), c: a.instanceColor.array.slice(), xz: arr.map(([x, z]) => [x, z]) };
      a.userData.sharedGeo = true; a.renderOrder = -1; a.castShadow = true; a.receiveShadow = true; a.computeBoundingSphere(); add(a); meshes.push(a);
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

// deja al principio del búfer solo los coches a menos de D metros y dibuja solo esos
export function cullParked(mesh, cx, cz, D) {
  const A = mesh.userData.all; if (!A) return;
  const M = mesh.instanceMatrix.array, C = mesh.instanceColor.array, D2 = D * D;
  let k = 0;
  for (let i = 0; i < A.xz.length; i++) {
    const dx = A.xz[i][0] - cx, dz = A.xz[i][1] - cz;
    if (dx * dx + dz * dz > D2) continue;
    if (k !== i) { M.set(A.m.subarray(i * 16, i * 16 + 16), k * 16); C.set(A.c.subarray(i * 3, i * 3 + 3), k * 3); }
    k++;
  }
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
