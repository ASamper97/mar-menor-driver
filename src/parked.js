// Coches aparcados: aparcamientos en superficie llenos por filas y cordón en las calles de sentido único
// (y en las de doble sentido muy anchas). Son estáticos, se dibujan por trozo con mallas instanciadas
// y chocan como obstáculos.
import * as THREE from 'three';
import { buildModel, KINDS as FK, blobGeo, blobMaterial, GLASS_GLSL, GLTF_FLEET, FLEETG } from './fleet.js';
import { carTexture, WHITE_UV, paintMask } from './carbody.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KIT } from './kit.js';
import { DRIVABLE } from './data.js';
import { mulberry } from './sky.js';

const NEAR_R = 45; // radio del modelo glTF de los aparcados
const KINDS = ['hatch', 'hatch', 'hatch', 'mini', 'mini', 'sedan', 'sedan', 'wagon', 'suv', 'suv', 'combi'];
const LEN = { hatch: 4.05, sedan: 4.7, suv: 4.55, van: 4.9, mini: 3.62, wagon: 4.65, combi: 4.38 };
const PALETTE = ['#f2f2f0', '#f2f2f0', '#d9dadc', '#1c1c1e', '#1c1c1e', '#7d8084', '#a7a9ad', '#8a1c1c', '#1f3d6b', '#3c4d5e',
  '#2f4a36', '#c9b48a', '#5a3b2a', '#b53a1d', '#e0c341', '#4a6c8f'];
export class ParkedCars {
  constructor() {
    this.models = {};
    // una sola malla por modelo: la pintura toma el color de la instancia, el resto (cristales, ruedas) su propio color
    this.mats = {};
    const mk = (style) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: carTexture(style).map, roughness: 0.42, metalness: 0.1 }); m.onBeforeCompile = onb; m.customProgramCacheKey = () => 'parked4'; return m; };
    const onb = (sh) => {
      paintMask(sh);
      // aEmit < -0.5: cristal (brillo y reflejo, igual que en el tráfico)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPaint; attribute float aEmit; varying float vEmit;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmit = aEmit;')
        .replace('#include <color_vertex>', `#if defined( USE_COLOR_ALPHA )
            vColor = vec4( 1.0 );
          #elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
            vColor = vec3( 1.0 );
          #endif
          #ifdef USE_COLOR
            vColor *= color;
          #endif
          #ifdef USE_INSTANCING_COLOR
            vColor.xyz = mix(vColor.xyz, vColor.xyz * instanceColor.xyz, aPaint);
          #endif`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEmit;');
      for (const [a, b] of GLASS_GLSL) sh.fragmentShader = sh.fragmentShader.replace(a, b);
    };
    for (const k of new Set(KINDS)) {
      const m = buildModel(k, true);
      const paint = m.paint.index ? m.paint.toNonIndexed() : m.paint.clone();
      const n0 = paint.attributes.position.count, n1 = m.rest.attributes.position.count;
      paint.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n0 * 3).fill(1), 3));
      paint.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(n0).fill(1), 1));
      paint.setAttribute('aEmit', new THREE.BufferAttribute(new Float32Array(n0), 1));
      const rest = m.rest.clone(); { const e = rest.attributes.aEmit.array; for (let i = 0; i < e.length; i++) if (e[i] > 0) e[i] = 0; } // luces apagadas
      rest.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(n1), 1));
      { const a = new Float32Array(n1 * 2); for (let i = 0; i < n1; i++) { a[i * 2] = WHITE_UV[0]; a[i * 2 + 1] = WHITE_UV[1]; } rest.setAttribute('uv', new THREE.BufferAttribute(a, 2)); }
      this.models[k] = mergeGeometries([paint, rest]);
      this.mats[k] = mk(FK[k].style);
    }
    this.vgeo = {}; this._mk = mk;
  }
  // fase 3: tipo cercano para el gestor de detalle: modelo glTF (tools/buildfleet.mjs) de la variante, con la
  // pintura del color del coche y las luces apagadas
  nearKind(kind, variant) {
    const names = FLEETG.ready && GLTF_FLEET[kind]?.filter(n => FLEETG.geo[n]);
    if (!names?.length || !KIT.near) return null;
    const n = names[variant % names.length], key = 'park:' + n;
    if (!KIT.near.defs[key]) {
      const g = FLEETG.geo[n].hi, rest = g.rest.clone();
      { const e = rest.attributes.aEmit.array; for (let i = 0; i < e.length; i++) if (e[i] > 0) e[i] = 0; }
      this.nearPaint ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.15 });
      if (!this.nearRest) {
        const m = this.nearRest = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 });
        m.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEmit; varying float vEmit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmit = aEmit;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEmit;');
          for (const [a, b] of GLASS_GLSL) sh.fragmentShader = sh.fragmentShader.replace(a, b);
        };
        m.customProgramCacheKey = () => 'parknear1';
      }
      KIT.near.defs[key] = [{ geo: g.paint, mat: this.nearPaint, color: true }, { geo: rest, mat: this.nearRest }];
    }
    return key;
  }

  // huecos de un trozo: [x, z, rumbo, tipo]
  slots(d, k, x0, z0, size, hAt) {
    const rnd = mulberry(k * 7919 + 13), out = [];
    const roads = d.roadsBy[k];
    // Reservar el tramo de bordillo de la parada, incluso si cae justo en el trozo vecino.
    const stops = (d.territory?.bus || []).filter(([x, z]) =>
      x > x0 - 18 && x < x0 + size + 18 && z > z0 - 18 && z < z0 + size + 18
    ).map(([x, z, a]) => ({ x, z, nx: Math.sin(a), nz: Math.cos(a) }));
    const atStop = (x, z) => stops.some(s => {
      const dx = x - s.x, dz = z - s.z;
      const across = s.nx * dx + s.nz * dz, behind = s.nz * dx - s.nx * dz;
      return across > 0 && across < 5 && behind > -5 && behind < 15;
    });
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
            const kind = KINDS[Math.floor(rnd() * KINDS.length)];
            if (!atStop(x, z)) out.push([x, z, side > 0 ? head : head + Math.PI, kind]);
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
    // fase 3 (optimización 2): una malla por modelo y material en cada trozo, no una por modelo y variante cercana
    // (las seis variantes solo eligen el modelo glTF de menos de 45 m, que KitNear registra por subconjuntos)
    for (const s of list) (by[s[3]] ||= []).push(s);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const rnd = mulberry(k * 31 + 5);
    for (const kind in by) {
      const arr = by[kind];
      const a = new THREE.InstancedMesh(this.models[kind], this.mats[kind], arr.length);
      a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(arr.length * 3), 3);
      const sub = {}, nr = new Uint8Array(arr.length);
      arr.forEach((sl, i) => {
        const [x, z, h] = sl; sl.a = a; sl.i = i;   // para poder llevarse el coche (fase 4: el jugador sube a él)
        q.setFromAxisAngle(up, h); m.compose(v.set(x, hAt(x, z), z), q, one);
        a.setMatrixAt(i, m); a.setColorAt(i, c.set(PALETTE[Math.floor(rnd() * PALETTE.length)]));
        // variante por hueco (estable: depende de la posición)
        const vr = Math.floor(Math.abs(Math.sin(x * 12.9898 + z * 78.233)) * 1000) % 6, nk = this.nearKind(kind, vr);
        if (nk) { (sub[nk] ||= []).push(i); nr[i] = 1; }
      });
      // copia de todas las instancias: cada poco se dejan delante solo las cercanas a la cámara (ver cull)
      a.userData.all = { m: a.instanceMatrix.array.slice(), c: a.instanceColor.array.slice(), xz: arr.map(([x, z]) => [x, z]), nr };
      a.userData.sharedGeo = true; a.castShadow = true; a.receiveShadow = true; a.computeBoundingSphere(); add(a); meshes.push(a);
      // fase 3: a menos de 45 m, el modelo glTF de la variante (ver kit.js, KitNear)
      if (KIT.near) for (const nk in sub) KIT.near.register(a, nk, NEAR_R, true, sub[nk]);
      if (Object.keys(sub).length) a.userData.nearR = NEAR_R;
    }
    // sombras de contacto: una malla instanciada por trozo
    {
      const b = new THREE.InstancedMesh(blobGeo, blobMaterial(), list.length), sc = new THREE.Vector3();
      list.forEach(([x, z, h, kind], i) => { q.setFromAxisAngle(up, h); m.compose(v.set(x, hAt(x, z), z), q, sc.set(FK[kind].W * 1.18, 1, FK[kind].L * 1.1)); b.setMatrixAt(i, m); });
      b.userData.all = { m: b.instanceMatrix.array.slice(), c: null, xz: list.map(([x, z]) => [x, z]) };
      b.userData.sharedGeo = true; b.userData.blob = true; b.castShadow = false; b.renderOrder = 1; b.computeBoundingSphere(); add(b); meshes.push(b);
      list.forEach((sl, li) => { sl.b = b; sl.bi = li; });
    }
    // obstáculos: tres círculos por coche
    const obs = [];
    for (const [x, z, h, kind] of list) {
      const fx = Math.sin(h), fz = Math.cos(h), o = LEN[kind] / 2 - 0.9;
      obs.push([x + fx * o, z + fz * o, 0.9], [x, z, 0.9], [x - fx * o, z - fz * o, 0.9]);
    }
    // coches a los que puede subir el jugador a pie: posición, rumbo, tipo, color y sus tres círculos de choque
    const cars = list.map((sl, li) => ({ x: sl[0], z: sl[1], h: sl[2], kind: sl[3], a: sl.a, i: sl.i, b: sl.b, bi: sl.bi, obs: obs.slice(li * 3, li * 3 + 3), taken: false,
      color: '#' + new THREE.Color().fromArray(sl.a.userData.all.c, sl.i * 3).getHexString() }));
    return { obs, meshes, cars };
  }
}

// fase 4: el jugador se lleva un coche aparcado; desaparece de la fila (lejos, cerca con modelo glTF, sombra y choque)
export function takeParked(car) {
  if (car.taken) return; car.taken = true;
  const far = [1e9, 1e9];
  car.a.userData.all.xz[car.i] = far; car.a.userData.culled = undefined;
  if (car.b?.userData.all) { car.b.userData.all.xz[car.bi] = far; car.b.userData.culled = undefined; }
  for (const s of KIT.near?.sets || []) if (s.mesh === car.a && s.idx) { const j = s.idx.indexOf(car.i); if (j >= 0) s.alive[j] = 0; }
  const dead = { alive: false }; for (const o of car.obs) o[3] = dead;
}

// deja al principio del búfer solo los coches a menos de D metros y dibuja solo esos
export function cullParked(mesh, cx, cz, D) {
  const A = mesh.userData.all; if (!A) return;
  const M = mesh.instanceMatrix.array, D2 = D * D, N2 = (mesh.userData.nearR || 0) ** 2; mesh.userData.nearC = [cx, cz];
  let k = 0;
  for (let i = 0; i < A.xz.length; i++) {
    const dx = A.xz[i][0] - cx, dz = A.xz[i][1] - cz;
    const d2 = dx * dx + dz * dz; if (d2 > D2 || (d2 < N2 && (!A.nr || A.nr[i]))) continue; // cerca dibuja el modelo glTF (KitNear)
    if (k !== i) { M.set(A.m.subarray(i * 16, i * 16 + 16), k * 16); if (A.c) mesh.instanceColor.array.set(A.c.subarray(i * 3, i * 3 + 3), k * 3); }
    k++;
  }
  if (k !== mesh.count || k) { mesh.count = k; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
}

function inPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
