// Cierre de la fase 3: lugares prioritarios (data/plazas.json, tools/plazas.py).
//  · Pavimentos propios sobre el suelo: Calle Mayor (losas claras pulidas con bandas transversales), Plaza del Ayuntamiento
//    y Plaza de San Francisco (losas grandes con retícula), muelle y paseo de Alfonso XII (losas a matajunta) y paseos
//    marítimos de los núcleos prioritarios. El dibujo se calcula en el sombreador con coordenadas del mundo o de la cinta,
//    sin texturas nuevas, y se suaviza con la distancia para que no haga muaré.
//  · Arboleda de ficus de la Plaza de San Francisco con sus bancos-jardinera de azulejo, estatuas y bustos de OSM.
//  · Zoco de La Manga: arcos en los lados exteriores del conjunto comercial y su torre blanca.
//  · Puerto Tomás Maestre: boyas laterales del canal del Estacio y de la bocana (con su destello por la noche).
// Todo se funde por celdas de 1 km (staticmerge.js) y se oculta a más de 1,5 km.
import * as THREE from 'three';
import { Builder } from './seafront.js';
import { mergeClusters } from './staticmerge.js';
import { G } from './sky.js';
import { decodeRing, CURB } from './sidewalks.js';

const C = (h) => new THREE.Color(h);

// ---------------------------------------------------------------- pavimentos
const PAV = {
  // a: color de la losa, b: color de las bandas o juntas gruesas, s: tamaño de losa (a lo largo, a lo ancho), band: periodo y ancho
  mayor: { a: '#ddd7cb', b: '#6d6a66', s: [0.4, 0.6], band: [7.5, 1.1], rough: 0.32 },
  plaza: { a: '#d9d2c4', b: '#8f887d', s: [0.8, 0.8], band: [6.4, 0.18], rough: 0.45 },
  paseo: { a: '#d2c9b8', b: '#9b9386', s: [0.5, 1.0], band: [8.0, 0.5], rough: 0.6 },
  promenade: { a: '#e5e1d8', b: '#b9b2a6', s: [0.4, 0.4], band: [6.0, 0.25], rough: 0.7 },
  // vía del tren: balasto con traviesas cada 0,6 m (sin juntas de losa)
  rail: { a: '#8b857b', b: '#5b4c3f', s: [0.6, 3.2], band: [0.6, 0.24], rough: 0.95, nojoint: true },
};
const pavMats = {};
function pavMat(k) {
  if (pavMats[k]) return pavMats[k];
  const P = PAV[k], m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: P.rough, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const ca = C(P.a).convertSRGBToLinear(), cb = C(P.b).convertSRGBToLinear();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPa = { value: new THREE.Vector3(ca.r, ca.g, ca.b) }; sh.uniforms.uPb = { value: new THREE.Vector3(cb.r, cb.g, cb.b) };
    sh.uniforms.uPs = { value: new THREE.Vector2(...P.s) }; sh.uniforms.uPband = { value: new THREE.Vector2(...P.band) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 pav; varying vec2 vPav;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPav = pav;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPav; uniform vec3 uPa, uPb; uniform vec2 uPs, uPband;
      float ph(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q = vPav;
      // fila de losas a matajunta: cada fila desplaza media losa
      float row = floor(q.x / uPs.x);
      vec2 cell = vec2(row, floor((q.y + mod(row, 2.0) * 0.5 * uPs.y) / uPs.y));
      vec2 f = vec2(fract(q.x / uPs.x), fract((q.y + mod(row, 2.0) * 0.5 * uPs.y) / uPs.y));
      vec2 fw = fwidth(q) / uPs * 1.5 + 1e-4;
      float j = (1.0 - smoothstep(0.0, 0.035 + fw.x, f.x) * smoothstep(0.0, 0.035 + fw.x, 1.0 - f.x)) +
                (1.0 - smoothstep(0.0, 0.025 + fw.y, f.y) * smoothstep(0.0, 0.025 + fw.y, 1.0 - f.y));
      float fade = clamp(max(fwidth(q.x), fwidth(q.y)) * 6.0, 0.0, 1.0);
      j = clamp(j, 0.0, 1.0) * (1.0 - fade);
      vec3 col = uPa * (0.93 + 0.12 * ph(cell));
      // bandas transversales (o retícula, en las plazas)
      float bp = mod(q.x, uPband.x), bw = uPband.y;
      float band = smoothstep(0.0, 0.05, bp) * (1.0 - smoothstep(bw - 0.05, bw, bp));
      ${'BANDY'}
      col = mix(col, uPb * (0.95 + 0.1 * ph(cell + 7.0)), band * (1.0 - fade * 0.6));
      col *= 1.0 - j * 0.28;
      diffuseColor.rgb = col;`)
      .replace('BANDY', k === 'plaza' ? 'float bq = mod(q.y, uPband.x); band = max(band, smoothstep(0.0, 0.05, bq) * (1.0 - smoothstep(bw - 0.05, bw, bq)));'
        : k === 'rail' ? 'band *= 1.0 - step(1.3, abs(q.y)); j = 0.0; col *= 0.9 + 0.2 * ph(floor(q * 7.0));' : '')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, j);');
  };
  m.customProgramCacheKey = () => 'pav-' + k;
  return (pavMats[k] = m);
}

// malla del suelo: triángulos subdivididos hasta 3 m para seguir el terreno
// altura del suelo transitable: el terreno más el bordillo donde hay acera (data/sidewalks.json); las plazas peatonales
// suelen ser acera entera y el pavimento quedaba por debajo de la losa
let SW = null;
function swInit(world) {
  SW = { world, cache: new Map() };
}
function swPolys(x, z) {
  const d = SW.world.d, i = Math.floor((x - d.X0) / 500), j = Math.floor((z - d.Z0) / 500), k = i + ',' + j;
  let L = SW.cache.get(k);
  if (!L) {
    L = (d.sidewalks?.[k] || []).map(poly => poly.map(r => decodeRing(r)).map(r => r.map(v => [v.x, v.y])));
    L = L.map(rings => ({ rings, bb: rings[0].reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9]) }));
    SW.cache.set(k, L);
  }
  return L;
}
function inRing(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
// altura de la malla de suelo del trozo cercano (64 × 64 celdas por trozo de 500 m, diagonal de (i+1, j) a (i, j+1)):
// la malla es lineal entre nodos y en las plazas en cuesta queda hasta 0,3 m por encima de la altura bilineal
function meshY(T, x, z) {
  const d = SW.world.d, s = 500 / 64;
  const ci = Math.floor((x - d.X0) / 500), cj = Math.floor((z - d.Z0) / 500), x0 = d.X0 + ci * 500, z0 = d.Z0 + cj * 500;
  const gi = Math.floor((x - x0) / s), gj = Math.floor((z - z0) / s), fx = (x - x0) / s - gi, fz = (z - z0) / s - gj;
  const X = x0 + gi * s, Z = z0 + gj * s;
  const h00 = T.heightAt(X, Z, true), h10 = T.heightAt(X + s, Z, true), h01 = T.heightAt(X, Z + s, true), h11 = T.heightAt(X + s, Z + s, true);
  return fx + fz <= 1 ? h00 + fx * (h10 - h00) + fz * (h01 - h00) : h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
}
function groundY(T, x, z) {
  let h = SW ? Math.max(T.heightAt(x, z), meshY(T, x, z)) : T.heightAt(x, z);
  if (SW) for (const p of swPolys(x, z)) {
    if (x < p.bb[0] || x > p.bb[2] || z < p.bb[1] || z > p.bb[3]) continue;
    if (inRing(x, z, p.rings[0]) && !p.rings.slice(1).some(r => inRing(x, z, r))) { h += CURB; break; }
  }
  return h;
}
function pushTri(P, A, a, b, c, T, lift, toPav) {
  const L = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1]));
  if (L > 3) {
    const ab = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bc = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], ca = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2];
    pushTri(P, A, a, ab, ca, T, lift, toPav); pushTri(P, A, ab, b, bc, T, lift, toPav); pushTri(P, A, ca, bc, c, T, lift, toPav); pushTri(P, A, ab, bc, ca, T, lift, toPav);
    return;
  }
  for (const v of [a, c, b]) { P.push(v[0], groundY(T, v[0], v[1]) + lift, v[1]); const u = toPav(v); A.push(u[0], u[1]); }
}
function polyGeo(p, T, lift) {
  // eje largo del polígono para orientar las losas
  let best = 0, ang = 0;
  for (let i = 0; i < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az); if (L > best) { best = L; ang = Math.atan2(bz - az, bx - ax); } }
  const c = Math.cos(ang), s = Math.sin(ang), [ox, oz] = p[0];
  const toPav = (v) => [(v[0] - ox) * c + (v[1] - oz) * s, -(v[0] - ox) * s + (v[1] - oz) * c];
  const pts = p.map(([x, z]) => new THREE.Vector2(x, z));
  if (pts.length > 3 && pts[0].equals(pts[pts.length - 1])) pts.pop();
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  const P = [], A = [];
  // triangulateShape da el orden según el sentido del polígono: se corrige para que la cara mire hacia arriba
  for (const [i, j, k] of tris) {
    const a = [pts[i].x, pts[i].y], b = [pts[j].x, pts[j].y], cc = [pts[k].x, pts[k].y];
    const cross = (b[0] - a[0]) * (cc[1] - a[1]) - (b[1] - a[1]) * (cc[0] - a[0]);
    if (cross > 0) pushTri(P, A, a, b, cc, T, lift, toPav); else pushTri(P, A, a, cc, b, T, lift, toPav);
  }
  return [P, A];
}
function ribbonGeo(r0, T, lift) {
  // tramos de 3 m como máximo para seguir el terreno
  const r = [r0[0]];
  for (let i = 1; i < r0.length; i++) {
    const a = r0[i - 1], b = r0[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
    for (let k = 1; k <= n; k++) { const t = k / n; r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]); }
  }
  const P = [], A = []; let s = 0;
  const L = [], R = [];
  for (let i = 0; i < r.length; i++) {
    const [x, z, wl, wr] = r[i], [px, pz] = r[Math.max(0, i - 1)], [nx, nz] = r[Math.min(r.length - 1, i + 1)];
    let tx = nx - px, tz = nz - pz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    if (i > 0) s += Math.hypot(x - r[i - 1][0], z - r[i - 1][1]);
    L.push([x + tz * wl, z - tx * wl, s, -wl]); R.push([x - tz * wr, z + tx * wr, s, wr]);
  }
  for (let i = 0; i < r.length - 1; i++) {
    const quad = [L[i], R[i], R[i + 1], L[i], R[i + 1], L[i + 1]];
    const cr = (R[i][0] - L[i][0]) * (R[i + 1][1] - L[i][1]) - (R[i][1] - L[i][1]) * (R[i + 1][0] - L[i][0]);
    const order = cr > 0 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5];
    for (const o of order) { const v = quad[o]; P.push(v[0], groundY(T, v[0], v[1]) + lift, v[1]); A.push(v[2], v[3]); }
  }
  return [P, A];
}
function pavMesh(geo, k, x0, z0) {
  const [P, A] = geo; if (!P.length) return null;
  for (let i = 0; i < P.length; i += 3) { P[i] -= x0; P[i + 2] -= z0; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('pav', new THREE.Float32BufferAttribute(A, 2));
  const N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, pavMat(k)); m.receiveShadow = true; m.castShadow = false;
  return m;
}

// ---------------------------------------------------------------- piezas
function statue(B, Z, x, y, z, it) {
  // peana de piedra y figura simplificada (sin rasgos): la escultura real no se reproduce, solo su presencia y escala
  const stone = C('#cfc7b8'), dark = C('#a69e90'), mat = it.mat === 'marble' ? C('#ece9e2') : C('#3f4636');
  const h = it.ped;
  B.box(x, y, z, 2.6, 0.35, 2.6, 0, dark);
  B.box(x, y + 0.35, z, 1.7, h - 0.7, 1.7, 0, stone);
  B.box(x, y + h - 0.35, z, 2.0, 0.35, 2.0, 0, dark);
  const t = y + h;
  if (it.t === 'bust') {
    Z.box(x, t, z, 0.9, 0.55, 0.5, 0, mat); Z.box(x, t + 0.55, z, 0.24, 0.16, 0.24, 0, mat); Z.box(x, t + 0.7, z, 0.36, 0.42, 0.4, 0, mat);
  } else {
    for (const s of [-0.13, 0.13]) Z.box(x + s, t, z, 0.2, 0.85, 0.24, 0, mat);
    Z.box(x, t + 0.8, z, 0.62, 0.75, 0.34, 0, mat);           // levita / torso
    Z.box(x, t + 0.55, z, 0.7, 0.4, 0.4, 0, mat);             // faldón
    for (const s of [-0.38, 0.38]) Z.box(x + s, t + 0.85, z, 0.15, 0.68, 0.17, 0, mat);
    Z.box(x, t + 1.55, z, 0.14, 0.1, 0.14, 0, mat); Z.box(x, t + 1.63, z, 0.24, 0.3, 0.27, 0, mat);
  }
}
function planter(B, x, y, z, r) {
  // banco-jardinera curvo revestido de azulejo azul y blanco alrededor del tronco (alcorque elevado)
  const seg = 18, tile = C('#2f5d9a'), white = C('#e9edf0'), soil = C('#5a4a38');
  for (let i = 0; i < seg; i++) {
    const a = (i + 0.5) / seg * Math.PI * 2, L = 2 * r * Math.sin(Math.PI / seg) + 0.06;
    B.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, L, 0.42, 0.45, -a + Math.PI / 2, i % 3 === 0 ? white : tile);
    B.box(x + Math.cos(a) * r, y + 0.42, z + Math.sin(a) * r, L + 0.02, 0.06, 0.55, -a + Math.PI / 2, C('#dcd5c6'));
  }
  B.cone(x, y + 0.3, z, r - 0.2, 0.05, seg, soil);
}
function arcade(B, ax, az, bx, bz, nx, nz, y, h) {
  // soportal de arcos de medio punto adosado a la fachada (pilares, roscas y friso), encalado
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 3.2)), tx = (bx - ax) / L, tz = (bz - az) / L;
  const ang = Math.atan2(-tz, tx), white = C('#f4f1ea'), shade = C('#e4ded2'), tileC = C('#b8653b');
  const off = (k) => [ax + tx * k + nx * 0.22, az + tz * k + nz * 0.22];
  for (let i = 0; i <= n; i++) { const [x, z] = off(L * i / n); B.box(x, y, z, 0.5, 2.5, 0.44, ang, white); }
  const span = L / n, r = (span - 0.5) / 2;
  for (let i = 0; i < n; i++) {
    const c = L * (i + 0.5) / n;
    for (let k = 0; k < 6; k++) {
      const a0 = k / 6 * Math.PI, a1 = (k + 1) / 6 * Math.PI, am = (a0 + a1) / 2;
      const [x, z] = off(c - Math.cos(am) * r);
      const yy = y + 2.5 + Math.sin(am) * r * 0.85, hh = Math.max(0.16, (h - 2.5 - Math.sin(am) * r * 0.85) - 0.2);
      B.box(x, yy, z, span / 6 + 0.05, Math.min(hh, h - (yy - y)), 0.4, ang, k === 0 || k === 5 ? white : shade);
    }
  }
  const [mx, mz] = off(L / 2);
  B.box(mx, y + h - 0.2, mz, L + 0.3, 0.2, 0.5, ang, white);
  B.box(mx + nx * 0.12, y + h, mz + nz * 0.12, L + 0.5, 0.14, 0.7, ang, tileC);       // alero de teja
}
function zocoTower(B, D, x, y, z, w, h) {
  const white = C('#f6f3ec'), trim = C('#e3ddd0'), dark = C('#3b3a38');
  B.box(x, y - 0.5, z, w + 0.6, 1.5, w + 0.6, 0, trim);
  B.box(x, y + 1, z, w, h - 1, w, 0, white);
  for (const k of [0.45, 0.78]) B.box(x, y + h * k, z, w + 0.3, 0.3, w + 0.3, 0, trim);
  for (let f = 0; f < 4; f++) {                                              // huecos estrechos en cada cara
    const a = f * Math.PI / 2, ox = Math.sin(a) * (w / 2 + 0.02), oz = Math.cos(a) * (w / 2 + 0.02);
    for (const k of [0.3, 0.6, 0.88]) D.box(x + ox, y + h * k, z + oz, 0.5, 1.4, 0.05, a, dark);
  }
  B.box(x, y + h, z, w + 0.5, 0.35, w + 0.5, 0, trim);                       // almenas
  for (let i = 0; i < 4; i++) for (let s = -1; s <= 1; s++) {
    const a = i * Math.PI / 2, ox = Math.sin(a) * (w / 2 + 0.1), oz = Math.cos(a) * (w / 2 + 0.1), px = Math.cos(a) * s * (w / 3), pz = -Math.sin(a) * s * (w / 3);
    B.box(x + ox + px, y + h + 0.35, z + oz + pz, 0.6, 0.7, 0.3, a, white);
  }
  B.box(x, y + h + 0.35, z, w * 0.6, 3.0, w * 0.6, 0, white);               // cuerpo de remate
  B.cone(x, y + h + 3.35, z, w * 0.45, 1.6, 8, white);
  B.cone(x, y + h + 4.9, z, 0.08, 1.2, 4, C('#b7a46a'));
}
function farol(B, G2, x, y, z) {
  // farola de paseo: fuste negro con basa, brazo corto y farol de cuatro caras
  const black = C('#1f2124');
  B.box(x, y, z, 0.36, 0.5, 0.36, 0, black); B.box(x, y + 0.5, z, 0.12, 3.1, 0.12, 0, black);
  B.box(x, y + 3.6, z, 0.34, 0.1, 0.34, 0, black);
  G2.box(x, y + 3.7, z, 0.3, 0.5, 0.3, 0, C('#f4ead2'));
  B.cone(x, y + 4.2, z, 0.3, 0.3, 4, black);
}
function platform(B, p, T, h) {
  // andén: losa de hormigón a h sobre el carril, con banda de seguridad amarilla a 0,6 m del borde
  let y = Infinity; for (const [x, z] of p) y = Math.min(y, T.heightAt(x, z));
  const pts = p.map(([x, z]) => new THREE.Vector2(x, z)); if (pts[0].equals(pts[pts.length - 1])) pts.pop();
  const ccw = THREE.ShapeUtils.isClockWise(pts) ? -1 : 1, top = C('#bdb8ae'), side = C('#9c978d');
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
    const tri = ccw > 0 ? [pts[i], pts[j], pts[k]] : [pts[i], pts[k], pts[j]];   // cara hacia arriba
    for (const v of tri) { B.P.push(v.x, y + h, v.y); B.N.push(0, 1, 0); B.Col.push(top.r, top.g, top.b); }
  }
  for (let q = 0; q < pts.length; q++) {
    const a = pts[q], b = pts[(q + 1) % pts.length], L = a.distanceTo(b); if (L < 0.1) continue;
    const tx = (b.x - a.x) / L, tz = (b.y - a.y) / L, ang = Math.atan2(-tz, tx);
    B.box((a.x + b.x) / 2, y - 0.2, (a.y + b.y) / 2, L, h + 0.2, 0.06, ang, side);
    if (L > 20) {
      // hacia dentro del andén
      let nx = -tz, nz = tx; const mx = (a.x + b.x) / 2, mz = (a.y + b.y) / 2;
      if (!pip2(mx + nx * 0.8, mz + nz * 0.8, pts)) { nx = -nx; nz = -nz; }
      B.box(mx + nx * 0.6, y + h, mz + nz * 0.6, L - 1.5, 0.012, 0.12, ang, C('#e3c732'));
    }
  }
}
function pip2(x, z, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > z) !== (b.y > z) && x < (b.x - a.x) * (z - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
function buoy(B, x, y, z, col) {
  // boya lateral de castillete (pillar): flotador, castillete y marca de tope (cilindro rojo o cono verde)
  const c = col === 'red' ? C('#c4302b') : C('#2f8a45');
  B.cone(x, y - 0.4, z, 1.0, 0.01, 10, c); B.box(x, y - 0.4, z, 1.6, 0.8, 1.6, 0.4, c);
  B.box(x, y + 0.4, z, 0.7, 2.2, 0.7, 0.4, c);
  if (col === 'red') B.box(x, y + 2.7, z, 0.6, 0.7, 0.6, 0.4, c); else B.cone(x, y + 2.7, z, 0.45, 0.9, 8, c);
}

// vías del tren de OSM (data.rails): hasta ahora no se dibujaban. Balasto con traviesas (sombreador) y dos carriles de
// ancho ibérico (1.668 mm); una malla de balasto por tramo de 1 km y los carriles fundidos por celdas
function buildRails(world, scene, stone) {
  const T = world.T, cells = new Map(), groups = [];
  const cellOf = (x, z) => Math.floor(x / 1000) + ',' + Math.floor(z / 1000);
  for (const r of world.d.rails || []) {
    if (r.kind !== 'rail' && r.kind !== 'narrow_gauge' && r.kind !== 'light_rail') continue;
    const gauge = r.kind === 'narrow_gauge' ? 1.0 : 1.668, p = r.p;
    // tramos de ~250 m, cada uno a la celda de 1 km de su punto inicial: una malla de balasto por celda
    let piece = [[p[0], p[1], 1.6, 1.6]], acc = 0;
    const flush = () => {
      if (piece.length < 2) return;
      const [P, A] = ribbonGeo(piece, T, 0.07), k = cellOf(piece[0][0], piece[0][1]);
      const c = cells.get(k) || cells.set(k, { P: [], A: [], x0: piece[0][0], z0: piece[0][1] }).get(k);
      for (let i = 0; i < P.length; i += 3) c.P.push(P[i] - c.x0, P[i + 1], P[i + 2] - c.z0);
      for (const v of A) c.A.push(v);
      // carriles: cajas de 6 m a cada lado del eje
      const B = new Builder(), steel = C('#5e5b57'), [x0, z0] = piece[0];
      for (let i = 1; i < piece.length; i++) {
        const a = piece[i - 1], b = piece[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
        for (let q = 0; q < n; q++) {
          const ax = a[0] + (b[0] - a[0]) * q / n, az = a[1] + (b[1] - a[1]) * q / n, bx = a[0] + (b[0] - a[0]) * (q + 1) / n, bz = a[1] + (b[1] - a[1]) * (q + 1) / n;
          const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
          const tx = (bx - ax) / L, tz = (bz - az) / L, ang = Math.atan2(-tz, tx), mx = (ax + bx) / 2, mz = (az + bz) / 2, y = groundY(T, mx, mz) + 0.07;
          for (const sg of [-1, 1]) B.box(mx - tz * sg * gauge / 2 - x0, y, mz + tx * sg * gauge / 2 - z0, L + 0.02, 0.17, 0.07, ang, steel);
        }
      }
      const g = new THREE.Group(); g.position.set(x0, 0, z0); g.userData.id = 'carriles'; const mm = B.mesh(stone); if (mm) { mm.castShadow = false; g.add(mm); scene.add(g); groups.push(g); }
    };
    for (let i = 2; i < p.length; i += 2) {
      acc += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); piece.push([p[i], p[i + 1], 1.6, 1.6]);
      if (acc > 250) { flush(); piece = [[p[i], p[i + 1], 1.6, 1.6]]; acc = 0; }
    }
    flush();
  }
  const out = [];
  for (const c of cells.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.P, 3)); g.setAttribute('pav', new THREE.Float32BufferAttribute(c.A, 2));
    const N = new Float32Array(c.P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, pavMat('rail')); m.receiveShadow = true; m.position.set(c.x0, 0, c.z0); m.userData.id = 'via'; m.layers.enable(2);
    // visibilidad por el centro de la malla (puede abarcar más de 1 km)
    m.userData.center = [c.x0 + g.boundingSphere.center.x, c.z0 + g.boundingSphere.center.z];
    scene.add(m); out.push(m);
  }
  return [...out, ...mergeClusters(groups, scene, 1000)];
}

export function buildPlazas(world, scene) {
  const T = world.T, D = world.d.plazas, groups = [], out = [];
  if (!D) return out;
  swInit(world);
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const bronze = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.5 });
  const add = (x, z, id, parts) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.id = id;
    for (const m of parts) if (m) { g.add(m); }
    if (g.children.length) { scene.add(g); groups.push(g); }
  };
  // pavimentos: una malla por lugar, sin fundir (staticmerge.js solo conserva posición, normal, color y uv, y el
  // dibujo de las losas necesita su atributo propio)
  const pavs = [];
  for (const pv of D.pav) {
    const ref = pv.r ? pv.r[0] : pv.p[0], [x0, z0] = ref;
    const geo = pv.r ? ribbonGeo(pv.r, T, 0.06) : polyGeo(pv.p, T, 0.06);
    const m = pavMesh(geo, pv.k, x0, z0); if (!m) continue;
    m.position.set(x0, 0, z0); m.userData.id = 'pav:' + pv.id; m.layers.enable(2); scene.add(m); pavs.push(m);
  }
  // estatuas y bustos
  for (const it of D.statues) {
    const B = new Builder(), Z = new Builder(), y = T.heightAt(it.x, it.z);
    statue(B, Z, 0, y, 0, it);
    add(it.x, it.z, 'estatua:' + it.name, [B.mesh(stone), Z.mesh(it.mat === 'marble' ? stone : bronze)]);
  }
  // bancos-jardinera de los ficus
  for (const [x, z, r] of D.planters) { const B = new Builder(); planter(B, 0, T.heightAt(x, z), 0, r); add(x, z, 'jardinera', [B.mesh(stone)]); }
  // Zoco: arcos y torre
  for (const [ax, az, bx, bz, nx, nz, h] of D.arcades) {
    const B = new Builder(), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    arcade(B, ax - mx, az - mz, bx - mx, bz - mz, nx, nz, Math.min(T.heightAt(ax, az), T.heightAt(bx, bz)), h);
    add(mx, mz, 'arcos', [B.mesh(stone)]);
  }
  for (const t of D.towers) { const B = new Builder(), Dk = new Builder(); zocoTower(B, Dk, 0, T.heightAt(t.x, t.z) + 6.6, 0, t.w, t.h - 6.6); add(t.x, t.z, t.id, [B.mesh(stone), Dk.mesh(stone)]); }
  // farolas de los paseos marítimos de los núcleos prioritarios
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0 });
  glass.onBeforeCompile = (sh) => { sh.uniforms.uNight = G.uNight; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vec3(1.0, 0.85, 0.6) * uNight * 2.5;'); };
  glass.customProgramCacheKey = () => 'farol1';
  for (const [x, z] of D.lamps || []) { const B = new Builder(), G2 = new Builder(); farol(B, G2, 0, groundY(T, x, z), 0); add(x, z, 'farol', [B.mesh(stone), G2.mesh(glass)]); }
  const stone2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  for (const pl of D.platforms || []) {
    const B = new Builder(), [x0, z0] = pl.p[0];
    platform(B, pl.p.map(([x, z]) => [x - x0, z - z0]), { heightAt: (x, z) => T.heightAt(x + x0, z + z0) }, pl.h);
    add(x0, z0, 'anden:' + pl.id, [B.mesh(stone2)]);
  }
  // boyas (a flote: altura 0) y sus luces
  const lights = [];
  for (const b of D.buoys) {
    const B = new Builder(); buoy(B, 0, 0.2, 0, b.col); add(b.x, b.z, 'boya:' + b.osm, [B.mesh(stone)]);
    if (b.lit) lights.push(b);
  }
  out.push(...mergeClusters(groups, scene, 1000), ...pavs, ...buildRails(world, scene, stone));
  // ficus: varias copas del árbol de alineación escaladas (Ficus macrophylla: copa ancha y troncos múltiples)
  if (D.ficus.length && world.treeGeos) {
    const im = new THREE.InstancedMesh(world.treeGeos[0], world.treeMat, D.ficus.length * 5);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let n = 0, cx = 0, cz = 0;
    for (const [x, z, sc, rot] of D.ficus) {
      const y = T.heightAt(x, z) + 0.3; cx += x; cz += z;
      q.setFromAxisAngle(up, rot); M.compose(v.set(x, y, z), q, s.set(3.7 * sc, 2.8 * sc, 3.7 * sc)); im.setMatrixAt(n++, M);
      for (let k = 0; k < 4; k++) {
        const a = rot + k * Math.PI / 2 + 0.4, r = 5.4 * sc;
        q.setFromAxisAngle(up, rot + k); M.compose(v.set(x + Math.cos(a) * r, y - 0.2, z + Math.sin(a) * r), q, s.set(2.8 * sc, 2.3 * sc, 2.8 * sc)); im.setMatrixAt(n++, M);
      }
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    im.castShadow = true; im.receiveShadow = true; im.userData.sharedGeo = true; im.layers.enable(2);
    im.position.set(0, 0, 0); scene.add(im); out.push(Object.assign(im, { userData: { ...im.userData, center: [cx / D.ficus.length, cz / D.ficus.length] } }));
  }
  // destellos de las boyas iluminadas (puntos emisivos; solo de noche)
  if (lights.length) {
    const geo = new THREE.SphereGeometry(0.35, 8, 6);
    for (const b of lights) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: b.col === 'red' ? 0xff3322 : 0x33ff66, transparent: true }));
      m.position.set(b.x, 3.7, b.z); m.userData.flash = b.lit; m.userData.buoyLight = true; scene.add(m); out.push(m);
    }
  }
  return out;
}

// destello: grupos de 2-4 destellos en 7-11 s según la característica de OSM (Fl(2), Fl(3), Fl(4)); de día, apagado
export function updatePlazas(list, t) {
  const night = G.uNight.value;
  for (const m of list) {
    if (!m.userData.buoyLight) continue;
    const g = +(m.userData.flash.match(/\((\d)\)/)?.[1] || 1), per = 3 + g * 2, ph = (t + m.position.x * 0.01) % per;
    const on = ph < g * 1.0 && (ph % 1.0) < 0.35;
    m.visible = night > 0.3 && on;
  }
}
