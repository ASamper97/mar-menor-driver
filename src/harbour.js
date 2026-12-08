// Muelles: pared vertical de hormigón a lo largo de la costa de los puertos (data/quays.json, generado por
// tools/shores.py a partir de OpenStreetMap), con albardilla, losa de borde y norays.
// La línea de costa de OSM deja la tierra a la izquierda: el agua queda a la derecha del sentido de la línea.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let MAT = null, BOLLARD = null, BMAT = null;
function materials() {
  if (MAT) return;
  MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  MAT.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQW; varying vec2 vQUv;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvQW = (modelMatrix*vec4(transformed,1.)).xyz; vQUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vQW; varying vec2 vQUv;
      float qh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float qn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(qh(i),qh(i+vec2(1,0)),f.x),mix(qh(i+vec2(0,1)),qh(i+1.),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      // bloques de 2 × 1 m, manchas, franja mojada y algas en la línea de flotación
      vec2 bq = vec2(vQUv.x/2.0 + floor(vQUv.y)*0.5, vQUv.y);
      float j = max(step(0.97, fract(bq.x)), step(0.95, fract(bq.y)));
      float n = qn(vQW.xz*0.6 + vQW.y*1.3) * 0.6 + qn(vQW.xz*3.1 + vQW.y*4.0) * 0.4;
      diffuseColor.rgb *= (0.86 + n*0.2) * (1.0 - j*0.22) * (0.94 + qh(floor(bq))*0.1);
      float wet = smoothstep(0.9, 0.2, vQW.y), alg = smoothstep(0.45, 0.0, vQW.y);
      diffuseColor.rgb *= 1.0 - wet*0.32;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12,0.16,0.09), alg*0.75);`);
  };
  MAT.customProgramCacheKey = () => 'quay1';
  BOLLARD = mergeGeometries([
    new THREE.CylinderGeometry(0.13, 0.16, 0.42, 10).translate(0, 0.21, 0),
    new THREE.CylinderGeometry(0.2, 0.15, 0.08, 10).translate(0, 0.44, 0),
  ]);
  BMAT = new THREE.MeshStandardMaterial({ color: 0x2b2d2f, roughness: 0.55, metalness: 0.6 });
}

export class Quays {
  constructor(lines, d, chunk, slips = []) {
    this.by = new Map(); this.slipBy = new Map();
    for (const sl of slips) {
      const k = d.key(Math.floor(((sl[0] + sl[2]) / 2 - d.X0) / chunk), Math.floor(((sl[1] + sl[3]) / 2 - d.Z0) / chunk));
      let a = this.slipBy.get(k); if (!a) this.slipBy.set(k, a = []); a.push(sl);
    }
    for (const l of lines || []) for (let i = 0; i + 3 < l.length; i += 2) {
      const mx = (l[i] + l[i + 2]) / 2, mz = (l[i + 1] + l[i + 3]) / 2;
      const k = d.key(Math.floor((mx - d.X0) / chunk), Math.floor((mz - d.Z0) / chunk));
      let a = this.by.get(k); if (!a) this.by.set(k, a = []);
      a.push([l[i], l[i + 1], l[i + 2], l[i + 3], i > 0 ? [l[i - 2], l[i - 1]] : null, i + 5 < l.length ? [l[i + 4], l[i + 5]] : null]);
    }
  }
  has(k) { return this.by.has(k) || this.slipBy.has(k); }

  // rampa de varada: losa de hormigón que entra en el agua con bordillos laterales
  slipways(k, T, add) {
    const list = this.slipBy.get(k); if (!list) return;
    materials();
    const pos = [], nor = [], col = [], uv = [], idx = [];
    const quad = (a, b, c, d, n, cc) => { const o = pos.length / 3; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]]) { pos.push(...p); nor.push(...n); col.push(cc, cc, cc); uv.push(u * 2, v * 8); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (const [ax, az, ex, ez, w] of list) {
      const L = Math.hypot(ex - ax, ez - az), dx = (ex - ax) / L, dz = (ez - az) / L, rx = -dz * w / 2, rz = dx * w / 2;
      // apoyada en el terreno mientras está en seco y en pendiente constante bajo el agua
      const N = Math.max(4, Math.ceil(L / 3)), H = [];
      for (let i = 0; i <= N; i++) { const t = i / N, x = ax + (ex - ax) * t, z = az + (ez - az) * t; H.push(Math.max(T.heightAt(x, z, true) + 0.06, -1.1 * t)); }
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N, x0 = ax + (ex - ax) * t0, z0 = az + (ez - az) * t0, x1 = ax + (ex - ax) * t1, z1 = az + (ez - az) * t1;
        quad([x0 - rx, H[i], z0 - rz], [x0 + rx, H[i], z0 + rz], [x1 + rx, H[i + 1], z1 + rz], [x1 - rx, H[i + 1], z1 - rz], [0, 1, 0], 0.6);
        for (const sd of [-1, 1]) { const ox = rx * sd * 1.06, oz = rz * sd * 1.06; quad([x0 + ox, H[i] - 0.1, z0 + oz], [x1 + ox, H[i + 1] - 0.1, z1 + oz], [x1 + ox, H[i + 1] + 0.16, z1 + oz], [x0 + ox, H[i] + 0.16, z0 + oz], [sd * -dz, 0, sd * dx], 0.7); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, MAT); m.receiveShadow = true; m.layers.enable(2); add(m);
  }

  build(k, T, add, lod) {
    this.slipways(k, T, add);
    const segs = this.by.get(k); if (!segs) return;
    materials();
    const pos = [], col = [], uv = [], nor = [], idx = [];
    const bol = [];
    const top = (x, z, rx, rz) => Math.min(4.5, Math.max(1.05, T.heightAt(x - rx * 3, z - rz * 3), T.heightAt(x - rx * 1.2, z - rz * 1.2)));
    const quad = (a, b, c, d, n, cc, u0, u1, v0, v1) => {
      const o = pos.length / 3;
      for (const [p, u, v] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [d, u0, v1]]) { pos.push(...p); nor.push(...n); col.push(cc, cc, cc); uv.push(u, v); }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    let acc = 0;
    for (const [ax, az, bx, bz, prev, next] of segs) {
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.3) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L;
      // normal hacia el agua en cada extremo (media con el tramo vecino para que las juntas cierren)
      const rn = (px, pz, qx, qz) => { const l = Math.hypot(qx - px, qz - pz) || 1; return [-(qz - pz) / l, (qx - px) / l]; };
      let [rax, raz] = [-dz, dx], [rbx, rbz] = [-dz, dx];
      if (prev) { const [px, pz] = rn(prev[0], prev[1], ax, az); rax = (rax + px) / 2; raz = (raz + pz) / 2; const l = Math.hypot(rax, raz); rax /= l; raz /= l; }
      if (next) { const [px, pz] = rn(bx, bz, next[0], next[1]); rbx = (rbx + px) / 2; rbz = (rbz + pz) / 2; const l = Math.hypot(rbx, rbz); rbx /= l; rbz /= l; }
      const ha = top(ax, az, rax, raz), hb = top(bx, bz, rbx, rbz);
      const n = [-dz, 0, dx];
      // pared: de 3,4 m bajo el agua hasta la albardilla
      quad([ax, -3.4, az], [bx, -3.4, bz], [bx, hb, bz], [ax, ha, az], n, 0.55, acc, acc + L, -3.4, Math.max(ha, hb));
      // albardilla: 40 cm hacia el agua, 15 cm de canto
      const c = 0.32;
      quad([ax + rax * c, ha + 0.02, az + raz * c], [bx + rbx * c, hb + 0.02, bz + rbz * c], [bx + rbx * c, hb + 0.17, bz + rbz * c], [ax + rax * c, ha + 0.17, az + raz * c], n, 0.66, acc, acc + L, 0, 0.15);
      quad([ax + rax * c, ha + 0.17, az + raz * c], [bx + rbx * c, hb + 0.17, bz + rbz * c], [bx - rbx * 0.5, hb + 0.17, bz - rbz * 0.5], [ax - rax * 0.5, ha + 0.17, az - raz * 0.5], [0, 1, 0], 0.68, acc, acc + L, 0, 0.9);
      // losa de borde: tapa la rampa que deja la malla del terreno junto a la pared
      const w = lod === 0 ? 6.5 : 8;
      quad([ax - rax * 0.5, ha + 0.04, az - raz * 0.5], [bx - rbx * 0.5, hb + 0.04, bz - rbz * 0.5], [bx - rbx * w, hb + 0.04, bz - rbz * w], [ax - rax * w, ha + 0.04, az - raz * w], [0, 1, 0], 0.56, acc, acc + L, 0, w);
      if (lod === 0) for (let s = (14 - acc % 14) % 14; s < L; s += 14) {
        const t = s / L; bol.push([ax + (bx - ax) * t + rax * 0.05, ha + (hb - ha) * t + 0.17, az + (bz - az) * t + raz * 0.05]);
      }
      acc += L;
    }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, MAT); m.layers.enable(2); m.receiveShadow = true; m.castShadow = lod === 0; m.userData.smallCaster = true; add(m);
    if (bol.length) {
      const im = new THREE.InstancedMesh(BOLLARD, BMAT, bol.length); const mm = new THREE.Matrix4();
      bol.forEach((p, i) => im.setMatrixAt(i, mm.makeTranslation(p[0], p[1], p[2])));
      im.computeBoundingSphere(); im.castShadow = true; im.userData.smallCaster = true; im.userData.sharedGeo = true; add(im);
    }
  }
}
