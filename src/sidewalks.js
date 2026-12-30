// Aceras en 3D: losa de baldosa a 15 cm sobre la calzada con su bordillo, y una rejilla de 0,5 m
// para que la física sepa dónde está el escalón. Los polígonos salen de tools/sidewalks.py.
import * as THREE from 'three';
import { G } from './sky.js';
import { NOISE } from './materials.js';
import { uDet, uDetC, DETAIL_GLSL, DETAIL_COLOR_GLSL } from './detail.js';

export const CURB = 0.15;          // altura del bordillo
const RAST = 0.5;                  // resolución de la rejilla de alturas (m)
const MAXSEG = 4;                  // los lados largos se parten para seguir el relieve

let _mats = null;
export function sidewalkMaterials() {
  if (_mats) return _mats;
  // una sola malla y material: loseta con relieve arriba y hormigón en el bordillo (y en su franja superior)
  const m = new THREE.MeshStandardMaterial({ color: 0xa09a8f, vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet; sh.uniforms.uDetC = uDetC; sh.uniforms.uWet = G.uWet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN2; varying vec2 vK;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(position,1.)).xyz; vWN2 = normal; vK = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN2; varying vec2 vK; uniform float uWet; ${NOISE} ${DETAIL_GLSL} ${DETAIL_COLOR_GLSL} vec3 gN; float gRo;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = diffuse;
      float tipo = vColor.b; vec2 q = vK;   // vK: a lo largo y a lo ancho de la acera; tipo: 1 bordillo, <0.3 loseta, <0.6 loseta rojiza, <0.9 adoquín
      if (tipo > 0.95) {
        vec3 t = det(vec2(q.x, vWP.y*1.0 + q.y)*0.5, 12.0); gRo = 0.85; gN = vec3(0.0);
        float fw = fwidth(q.x), j = abs(fract(q.x) - 0.5)*2.0;   // piezas de 1 m
        diffuseColor.rgb = vec3(0.135,0.125,0.114)*mix(1.0, t.z, 0.9)*(0.9 + 0.2*vnoise(vec2(floor(q.x + 0.5), 3.0)*7.3))*(1.0 - 0.55*smoothstep(1.0 - 0.02 - fw*2.0, 1.0 - 0.006, j)*(1.0 - smoothstep(0.05, 0.3, fw)));
      } else if (tipo > 0.6) {
        // adoquín de hormigón a rompejunta (20 x 16 cm), ocres, salmón y rojizo: colores medidos en fotos de la comarca
        vec2 b = q/vec2(0.2, 0.16); b.x += 0.5*mod(floor(b.y), 2.0); vec2 id = floor(b), f = (fract(b) - 0.5)*vec2(0.2, 0.16);
        float fw = length(fwidth(q)), lejos = smoothstep(0.03, 0.12, fw);
        float h = hsh(id + 0.5), h2 = hsh(id.yx + 31.7);
        vec3 pav = mix(vec3(0.262,0.152,0.085), mix(vec3(0.248,0.126,0.076), vec3(0.205,0.108,0.075), step(0.84, h)), smoothstep(0.42, 0.6, h));
        pav = mix(pav, vec3(0.243,0.14,0.083), lejos)*mix(0.91 + 0.18*h2, 1.0, lejos);
        vec2 bor = vec2(0.1, 0.08) - abs(f); float d = min(bor.x, bor.y), jun = (1.0 - smoothstep(0.0012, 0.0035 + fw*0.6, d))*(1.0 - lejos);
        vec3 t = det(q*0.8, 12.0); pav *= mix(1.0, t.z, 0.8);
        diffuseColor.rgb = mix(pav, vec3(0.085,0.068,0.052), jun*0.62)*mix(1.0, 0.93, lejos); gRo = 0.9;
        vec2 bis = -sign(f)*vec2(step(bor.x, bor.y), step(bor.y, bor.x))*(1.0 - smoothstep(0.003, 0.009, d))*(1.0 - lejos);
        gN = vec3(t.x*0.35 - bis.x*0.25, 0., t.y*0.35 - bis.y*0.25);
      } else {
        vec3 t = det(q*0.5, 5.0); vec4 tc = detC(q*0.5, 5.0); gRo = tc.a; gN = vec3(t.x, 0., t.y)*0.8;
        diffuseColor.rgb *= (tipo > 0.3 ? vec3(0.92,0.66,0.52) : vec3(0.84,0.82,0.77))*mix(1.0, t.z, 0.95)*tc.rgb;
      }
      if (tipo < 0.95) diffuseColor.rgb *= (0.9 + 0.17*fbm3(vWP.xz*0.45))*(1.0 - 0.05*smoothstep(0.45, 0.95, fbm3(vWP.xz*1.3)));   // suciedad: suave y sin borde, que no parezca la sombra de algo
      diffuseColor.rgb *= 1.0 - uWet*0.32;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(gRo, 0.35, uWet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix*vec4(gN*(1.0 - uWet*0.5),0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'acera6';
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

// Pavimento por barrios: en los pueblos de la comarca manda el adoquín ocre y rojizo; en Cartagena, la loseta
function pavimento(x, z) {
  const h = Math.sin(Math.floor(x / 320) * 127.1 + Math.floor(z / 320) * 311.7) * 43758.5453, r = h - Math.floor(h);
  return Math.hypot(x + 11671, z - 9896) < 4500 ? (r < 0.6 ? 0.1 : r < 0.8 ? 0.45 : 0.75) : (r < 0.62 ? 0.75 : r < 0.84 ? 0.45 : 0.1);
}

// geometría (losa + bordillo) y rejilla de un trozo
export function buildSidewalks(polys, T, x0, z0, size, calzada = () => true) {
  if (!polys || !polys.length) return null;
  const top = { p: [], n: [], uv: [], idx: [], t: [] }, side = { p: [], n: [], uv: [] };
  const NN = Math.round(size / RAST);
  const cv = document.createElement('canvas'); cv.width = cv.height = NN;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff';
  for (const poly of polys) {
    const rings = poly.map(r => densify(decodeRing(r)));
    if (rings[0].length < 3) continue;
    // el pavimento se coloca en la dirección del lado más largo, y es el mismo en todo el barrio
    let ca = 1, sa = 0, best = 0, mx = 0, mz = 0;
    { const r0 = decodeRing(poly[0]); r0.forEach((a, i) => { const b = r0[(i + 1) % r0.length], l = a.distanceTo(b); mx += a.x / r0.length; mz += a.y / r0.length; if (l > best) { best = l; ca = (b.x - a.x) / l; sa = (b.y - a.y) / l; } }); }
    const tipo = pavimento(mx, mz);
    // losa
    const contour = rings[0], holes = rings.slice(1);
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { continue; }
    const all = contour.concat(...holes), base = top.p.length / 3;
    for (const v of all) { top.p.push(v.x, T.heightAt(v.x, v.y) + CURB, v.y); top.n.push(0, 1, 0); top.uv.push((v.x - x0) * ca + (v.y - z0) * sa, (v.y - z0) * ca - (v.x - x0) * sa); top.t.push(tipo); }
    for (const [a, b, c] of tris) {
      // que la cara mire hacia arriba
      const A = all[a], B = all[b], C = all[c];
      const cross = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      if (cross < 0) top.idx.push(base + a, base + b, base + c); else top.idx.push(base + a, base + c, base + b);
    }
    // bordillo: cara vertical en cada lado (se ve por los dos lados)
    for (const r of rings) {
      let ar = 0, along = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; ar += a.x * b.y - b.x * a.y; }
      const dentro = (ar > 0 ? 1 : -1) * (r === rings[0] ? 1 : -1);   // hacia qué lado queda la acera
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const ha = T.heightAt(a.x, a.y), hb = T.heightAt(b.x, b.y);
        const dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
        side.p.push(a.x, ha - 0.25, a.y, b.x, hb - 0.25, b.y, b.x, hb + CURB, b.y, a.x, ha - 0.25, a.y, b.x, hb + CURB, b.y, a.x, ha + CURB, a.y);
        for (let k = 0; k < 6; k++) side.n.push(nx, 0, nz);
        // junto a las casas el pavimento llega hasta la pared: ahí no hay canto de bordillo
        const e = along + l, ml = -dentro; side.uv.push(along, 0, e, 0, e, 0, along, 0, e, 0, along, 0);
        // canto superior del bordillo, 14 cm
        const ix = -nx * dentro * 0.14, iz = -nz * dentro * 0.14, y = CURB + 0.006;
        const q = [[a.x, ha + y, a.y], [b.x, hb + y, b.y], [b.x + ix, hb + y, b.y + iz], [a.x + ix, ha + y, a.y + iz]], u = [[along, 0], [e, 0], [e, 0.14], [along, 0.14]];
        if (calzada((a.x + b.x) / 2 - nx * ml * 0.9, (a.y + b.y) / 2 - nz * ml * 0.9)) for (const k of dentro > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { side.p.push(...q[k]); side.n.push(0, 1, 0); side.uv.push(...u[k]); }
        along = e;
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
  P.set(gt2.attributes.position.array); N.set(gt2.attributes.normal.array); UV.set(gt2.attributes.uv.array); C.fill(1);
  gt.index && top.idx.forEach((v, i) => { C[i * 3 + 2] = top.t[v]; });
  P.set(side.p, nt * 3); N.set(side.n, nt * 3);
  for (let i = nt; i < nt + ns; i++) { UV[i * 2] = side.uv[(i - nt) * 2]; UV[i * 2 + 1] = side.uv[(i - nt) * 2 + 1]; }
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
