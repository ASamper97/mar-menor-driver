// Aceras en 3D: losa de baldosa a 15 cm sobre la calzada con su bordillo, y una rejilla de 0,5 m
// para que la física sepa dónde está el escalón. Los polígonos salen de tools/sidewalks.py.
import * as THREE from 'three';
import { addLampPools } from './nightlight.js';
import { PBR, PBR_GLSL } from './pbr.js';

export const CURB = 0.15;          // altura del bordillo
const RAST = 0.5;                  // resolución de la rejilla de alturas (m)
const MAXSEG = 4;                  // los lados largos se parten para seguir el relieve

let _mats = null;
function paverTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#9d978c'; x.fillRect(0, 0, 256, 256);
  const n = 8, s = 256 / n; // baldosas de 25 cm (la textura cubre 2 m)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = 176 + Math.floor(rnd() * 22) - 11;
    x.fillStyle = `rgb(${v},${v - 6},${v - 16})`; x.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    // relieve de las baldosas de botones/rayas en algunas
    if (rnd() < 0.08) { x.fillStyle = `rgba(0,0,0,0.06)`; for (let a = 0; a < 3; a++) x.fillRect(i * s + 6, j * s + 6 + a * 9, s - 12, 3); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
export function sidewalkMaterials() {
  if (_mats) return _mats;
  // una sola malla y material para losa y bordillo: el bordillo usa el interior de una baldosa y su color de vértice
  _mats = { top: new THREE.MeshStandardMaterial({ map: paverTexture(), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) };
  // fase 3: baldosa de cemento fotográfica (Poly Haven «Concrete Tiles», CC0) en la losa y hormigón en el bordillo,
  // a escala real y con normales y rugosidad; a distancia se funde con la textura procedural
  const m = _mats.top;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPbrHiA: PBR.uPbrHiA, uPbrHiN: PBR.uPbrHiN, uPbrLoA: PBR.uPbrLoA, uPbrLoN: PBR.uPbrLoN, uPbrOn: PBR.uPbrOn });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSwP; varying vec3 vSwN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSwP = (modelMatrix*vec4(transformed,1.)).xyz; vSwN = normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSwP; varying vec3 vSwN;\n' + PBR_GLSL + '\nvec3 swPN; float swPW, swPR;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        swPW = 0.0; swPN = vec3(0.0); swPR = 0.85;
        float swF = uPbrOn * (1.0 - smoothstep(45.0, 100.0, length(vSwP - cameraPosition)));
        // normal geométrica de la cara (la interpolada se suaviza en la arista y hacía tratar la cara del bordillo como losa)
        vec3 gN = normalize(cross(dFdx(vSwP), dFdy(vSwP))); if (dot(gN, vSwN) < 0.0) gN = -gN;
        if (swF > 0.01) {
          if (gN.y > 0.6) { // losa: baldosas de 46 cm (la textura cubre 1,85 m)
            vec2 u = vSwP.xz / 1.85; vec4 a = pbrHiA(u, 2.0), n = pbrHiN(u, 2.0);
            vec3 det = vec3(pbrLum(a.rgb)) * (0.3 / 0.0955) * vec3(1.0, 0.98, 0.94); // baldosa de cemento gris claro
            diffuseColor.rgb = mix(diffuseColor.rgb, det, swF);
            vec2 d = n.rg*2.0 - 1.0; swPN = vec3(d.x, 0.0, d.y); swPW = swF; swPR = mix(0.85, n.b, swF);
          } else { // bordillo: hormigón
            // coordenada horizontal a lo largo del bordillo (con x+z la textura quedaba fija en los tramos a 45° y salían rayas)
            vec3 t = normalize(vec3(-gN.z, 0.0, gN.x) + vec3(1e-4, 0.0, 0.0));
            vec2 u = vec2(dot(vSwP.xz, t.xz), vSwP.y) / 2.7; vec4 a = pbrLoA(u, 4.0), n = pbrLoN(u, 4.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(mix(pbrLum(a.rgb) / 0.224, 1.0, 0.4)) * 0.45 * vec3(1.0, 0.99, 0.96), swF);
            vec2 d = n.rg*2.0 - 1.0; swPN = t*d.x + vec3(0.0, d.y, 0.0); swPW = swF * 0.55; swPR = mix(0.85, n.b, swF);
          }
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, swPR, swPW);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (swPW > 0.01) { vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz + swPN * 0.9 * swPW); normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'sidewalk-pbr3';
  addLampPools(m, 'sw');
  return _mats;
}

export function decodeRing(a) {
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
export function buildSidewalks(polys, T, x0, z0, size) { const it = sidewalksGen(polys, T, x0, z0, size); let r; while (!(r = it.next()).done); return r.value; }
// por partes (en Cartagena un trozo de aceras costaba ~60 ms de una vez)
// Búfer de floats que crece por duplicación: evita arrays JS enormes y la conversión final de golpe.
class FBuf {
  constructor(n = 4096) { this.a = new Float32Array(n); this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a.subarray(0, this.n)); this.a = b; } }
  push3(x, y, z) { this.need(3); const a = this.a, n = this.n; a[n] = x; a[n + 1] = y; a[n + 2] = z; this.n = n + 3; }
  push2(x, y) { this.need(2); this.a[this.n] = x; this.a[this.n + 1] = y; this.n += 2; }
  out() { return this.a.slice(0, this.n); }
}
// por partes (en Cartagena un trozo de aceras costaba ~60 ms de una vez, y luego ~40 ms solo el cierre):
// la losa y el bordillo se escriben ya sin índice en búferes tipados, y la rejilla se lee por bandas
export function* sidewalksGen(polys, T, x0, z0, size, stops) {
  if (!polys || !polys.length) return null;
  let pc = 0;
  const P = new FBuf(), N = new FBuf(), UV = new FBuf(), C = new FBuf();
  const NN = Math.round(size / RAST);
  const cv = document.createElement('canvas'); cv.width = cv.height = NN;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff';
  const PR = globalThis.__mmdProf, now = () => performance.now(); // perfilado opcional (desactivado por defecto)
  let tA = now();
  for (const poly of polys) {
    if (++pc % 6 === 0) { if (PR) PR('aceras: 6 polígonos', now() - tA); yield; tA = now(); }
    const rings = poly.map(r => densify(decodeRing(r)));
    if (rings[0].length < 3) continue;
    // losa
    const contour = rings[0], holes = rings.slice(1);
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { continue; }
    const all = contour.concat(...holes), hs = stops?.length ? new Array(all.length) : new Float32Array(all.length);
    for (let q = 0; q < all.length; q++) hs[q] = T.heightAt(all[q].x, all[q].y) + CURB;
    const vert = (q) => { const v = all[q]; P.push3(v.x, hs[q], v.y); N.push3(0, 1, 0); UV.push2(v.x / 2, v.y / 2); C.push3(1, 1, 1); };
    // La triangulación puede unir vértices lejanos incluso con un borde densificado.
    // Partir también las diagonales cerca del embarque para que la losa siga el relieve.
    // La decisión depende de los dos extremos, igual para las dos caras de una arista.
    const span = (a, b) => {
      const p = all[a], q = all[b], n = p.distanceToSquared(q);
      if (n <= MAXSEG * MAXSEG) return 0;
      const dx = q.x - p.x, dz = q.y - p.y;
      for (const [x, z] of stops) {
        const u = x - p.x, v = z - p.y;
        const t = Math.max(0, Math.min(1, (u * dx + v * dz) / n));
        if ((u - t * dx) ** 2 + (v - t * dz) ** 2 <= 25) return n;
      }
      return 0;
    };
    const face = (a, b, c) => {
      if (stops?.length) {
        const ab = span(a, b), bc = span(b, c), ca = span(c, a);
        if (ab || bc || ca) {
          if (bc > ab && bc >= ca) [a, b, c] = [b, c, a];
          else if (ca > ab && ca > bc) [a, b, c] = [c, a, b];
          const m = all.length, p = new THREE.Vector2().lerpVectors(all[a], all[b], 0.5);
          all.push(p); hs[m] = T.heightAt(p.x, p.y) + CURB;
          face(a, m, c); face(m, b, c);
          return;
        }
      }
      vert(a); vert(b); vert(c);
    };
    for (const [a, b, c] of tris) {
      // que la cara mire hacia arriba
      const A = all[a], B = all[b], D = all[c];
      const cross = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
      if (cross < 0) face(a, b, c); else face(a, c, b);
    }
    // bordillo: cara vertical en cada lado (se ve por los dos lados)
    for (const r of rings) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        const ha = T.heightAt(a.x, a.y), hb = T.heightAt(b.x, b.y);
        const dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
        P.push3(a.x, ha - 0.25, a.y); P.push3(b.x, hb - 0.25, b.y); P.push3(b.x, hb + CURB, b.y);
        P.push3(a.x, ha - 0.25, a.y); P.push3(b.x, hb + CURB, b.y); P.push3(a.x, ha + CURB, a.y);
        for (let k = 0; k < 6; k++) { N.push3(nx, 0, nz); UV.push2(0.06, 0.06); C.push3(1.22, 1.2, 1.18); }
      }
    }
    // rejilla
    cx.beginPath();
    for (const r of rings) { r.forEach((v, q) => { const px = (v.x - x0) / RAST, pz = (v.y - z0) / RAST; q ? cx.lineTo(px, pz) : cx.moveTo(px, pz); }); cx.closePath(); }
    cx.fill('evenodd');
  }
  if (PR) PR('aceras: último grupo', now() - tA);
  if (!P.n) return null;
  yield;
  tA = now();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P.out(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N.out(), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV.out(), 2)); g.setAttribute('color', new THREE.BufferAttribute(C.out(), 3));
  if (PR) PR('aceras: geometría', now() - tA);
  const grid = new Uint8Array(NN * NN), BAND = 125;
  for (let y0 = 0; y0 < NN; y0 += BAND) {
    yield;
    tA = now();
    const h = Math.min(BAND, NN - y0), px = cx.getImageData(0, y0, NN, h).data, o = y0 * NN;
    for (let i = 0; i < NN * h; i++) grid[o + i] = px[i * 4 + 3] > 127 ? 1 : 0;
    if (PR) PR('aceras: banda de rejilla', now() - tA);
  }
  return { mesh: g, grid: { data: grid, n: NN, x0, z0 } };
}

export function onSidewalk(grid, x, z) {
  const i = Math.floor((x - grid.x0) / RAST), j = Math.floor((z - grid.z0) / RAST);
  return i >= 0 && j >= 0 && i < grid.n && j < grid.n && grid.data[j * grid.n + i] === 1;
}
