// Aceras en 3D: losa de baldosa a 15 cm sobre la calzada con su bordillo, y una rejilla de 0,5 m
// para que la física sepa dónde está el escalón. Los polígonos salen de tools/sidewalks.py.
import * as THREE from 'three';
import { G } from './sky.js';
import { NOISE } from './materials.js';
import { uDet, DETAIL_GLSL } from './detail.js';

export const CURB = 0.15;          // altura del bordillo
const RAST = 0.5;                  // resolución de la rejilla de alturas (m)
const MAXSEG = 4;                  // los lados largos se parten para seguir el relieve

let _mats = null;
export function sidewalkMaterials() {
  if (_mats) return _mats;
  // una sola malla y material: loseta con relieve arriba y hormigón en el bordillo (y en su franja superior)
  const m = new THREE.MeshStandardMaterial({ color: 0xa09a8f, vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet; sh.uniforms.uWet = G.uWet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(position,1.)).xyz; vWN2 = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN2; uniform float uWet; ${NOISE} ${DETAIL_GLSL} vec3 gN;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (abs(vWN2.y) > 0.5) {
        vec3 t = det(vWP.xz*0.5, 5.0); gN = vec3(t.x, 0., t.y)*0.8;
        float zone = vnoise(floor(vWP.xz/60.0) + 3.0);   // cada barrio, su tono de loseta
        diffuseColor.rgb *= mix(vec3(1.0), zone > 0.62 ? vec3(1.08,0.86,0.76) : vec3(1.02,1.0,0.95), 0.8)*mix(1.0, t.z, 0.9);
        diffuseColor.rgb *= 0.84 + 0.26*fbm3(vWP.xz*0.45);
      } else {
        vec2 q = vec2(vWP.x + vWP.z, -vWP.y); vec3 t = det(q*0.4, 2.0); gN = vec3(t.x, -t.y, t.x)*0.5;
        diffuseColor.rgb *= t.z*(1.0 - 0.35*step(fract(q.x*0.72), 0.018));
      }
      diffuseColor.rgb *= 1.0 - uWet*0.32;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.35, uWet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix*vec4(gN*(1.0 - uWet*0.5),0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'acera2';
  _mats = { top: m };
  return _mats;
}

function decodeRing(a) {
  const pts = []; let x = 0, z = 0;
  for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; pts.push(new THREE.Vector2(x / 10, z / 10)); }
  return pts;
}
function densify(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]; out.push(a);
    const L = a.distanceTo(b), n = Math.floor(L / MAXSEG);
    for (let k = 1; k <= n; k++) out.push(new THREE.Vector2().lerpVectors(a, b, k / (n + 1)));
  }
  return out;
}

// geometría (losa + bordillo) y rejilla de un trozo
export function buildSidewalks(polys, T, x0, z0, size) {
  if (!polys || !polys.length) return null;
  const top = { p: [], n: [], uv: [], idx: [] }, side = { p: [], n: [] };
  const NN = Math.round(size / RAST);
  const cv = document.createElement('canvas'); cv.width = cv.height = NN;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff';
  for (const poly of polys) {
    const rings = poly.map(r => densify(decodeRing(r)));
    if (rings[0].length < 3) continue;
    // losa
    const contour = rings[0], holes = rings.slice(1);
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { continue; }
    const all = contour.concat(...holes), base = top.p.length / 3;
    for (const v of all) { top.p.push(v.x, T.heightAt(v.x, v.y) + CURB, v.y); top.n.push(0, 1, 0); top.uv.push(v.x / 2, v.y / 2); }
    for (const [a, b, c] of tris) {
      // que la cara mire hacia arriba
      const A = all[a], B = all[b], C = all[c];
      const cross = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      if (cross < 0) top.idx.push(base + a, base + b, base + c); else top.idx.push(base + a, base + c, base + b);
    }
    // bordillo: cara vertical en cada lado (se ve por los dos lados)
    for (const r of rings) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const ha = T.heightAt(a.x, a.y), hb = T.heightAt(b.x, b.y);
        const dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
        side.p.push(a.x, ha - 0.25, a.y, b.x, hb - 0.25, b.y, b.x, hb + CURB, b.y, a.x, ha - 0.25, a.y, b.x, hb + CURB, b.y, a.x, ha + CURB, a.y);
        for (let k = 0; k < 6; k++) side.n.push(nx, 0, nz);
      }
    }
    // rejilla
    cx.beginPath();
    for (const r of rings) { r.forEach((v, q) => { const px = (v.x - x0) / RAST, pz = (v.y - z0) / RAST; q ? cx.lineTo(px, pz) : cx.moveTo(px, pz); }); cx.closePath(); }
    cx.fill('evenodd');
  }
  if (!top.idx.length) return null;
  const gt = new THREE.BufferGeometry();
  gt.setAttribute('position', new THREE.Float32BufferAttribute(top.p, 3));
  gt.setAttribute('normal', new THREE.Float32BufferAttribute(top.n, 3));
  gt.setAttribute('uv', new THREE.Float32BufferAttribute(top.uv, 2));
  gt.setIndex(top.idx);
  // losa y bordillo en una geometría (sin índice)
  const gt2 = gt.toNonIndexed(); gt.dispose();
  const nt = gt2.attributes.position.count, ns = side.p.length / 3;
  const P = new Float32Array((nt + ns) * 3), N = new Float32Array((nt + ns) * 3), UV = new Float32Array((nt + ns) * 2), C = new Float32Array((nt + ns) * 3);
  P.set(gt2.attributes.position.array); N.set(gt2.attributes.normal.array); UV.set(gt2.attributes.uv.array); C.fill(1, 0, nt * 3);
  P.set(side.p, nt * 3); N.set(side.n, nt * 3);
  for (let i = nt; i < nt + ns; i++) { UV[i * 2] = 0.06; UV[i * 2 + 1] = 0.06; C[i * 3] = 1.22; C[i * 3 + 1] = 1.2; C[i * 3 + 2] = 1.18; }
  gt2.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  const px = cx.getImageData(0, 0, NN, NN).data, grid = new Uint8Array(NN * NN);
  for (let i = 0; i < NN * NN; i++) grid[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  return { mesh: g, grid: { data: grid, n: NN, x0, z0 } };
}

export function onSidewalk(grid, x, z) {
  const i = Math.floor((x - grid.x0) / RAST), j = Math.floor((z - grid.z0) / RAST);
  return i >= 0 && j >= 0 && i < grid.n && j < grid.n && grid.data[j * grid.n + i] === 1;
}
