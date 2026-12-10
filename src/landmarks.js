// Lugares emblemáticos (fase 3, nivel C): detalle propio de los edificios singulares documentados en data/landmarks.json
// (tools/landmarks.py). El muro, los huecos, la planta baja de sillería, las impostas y las esquinas de piedra los pinta
// el sombreador de edificios con las plantas reales (familia 6 en materials.js); aquí se añade lo que sobresale:
// cornisa, friso cerámico, torreón con cúpula y aguja, miradores de madera, balaustradas, pináculos, almenas,
// torres de los extremos y linterna octogonal. Solo lo que citan las fuentes de cada ficha.
// Cada edificio son dos mallas (piedra y metal) que se ocultan a más de 2 km.
import * as THREE from 'three';
import { Builder } from './seafront.js';
import { dome } from './monuments.js';

const C = (h) => new THREE.Color(h);

// fase 3 (cierre): los muros dejan de ser un color plano (variación suave de revoco y sillar según la posición) y las
// cubiertas inclinadas llevan teja árabe: canales en el sentido de la pendiente, hiladas y tono distinto por pieza.
// Va en el sombreador (sin geometría ni texturas nuevas) y sirve para cualquier faldón, cono o cúpula.
function surfaceMats(mat, tile = false) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn;
float lmH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lmN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lmH(i), lmH(i + vec2(1, 0)), f.x), mix(lmH(i + vec2(0, 1)), lmH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', tile ? `#include <color_fragment>
{ vec3 n = normalize(vWn); float hl = length(n.xz);
  if (hl > 0.06 && n.y > 0.12) {
    vec2 u = vec2(-n.z, n.x) / hl; float s = dot(vWp.xz, u) / 0.42, r = vWp.y / 0.2;
    float ch = sin(fract(s) * 3.14159);                         // canal (claro arriba, sombra en el solape)
    float row = smoothstep(0.0, 0.22, fract(r));                // junta de cada hilada
    float pc = lmH(floor(vec2(s, r)));
    diffuseColor.rgb *= (0.68 + 0.4 * ch) * mix(0.72, 1.0, row) * (0.86 + 0.26 * pc) * (0.92 + 0.12 * lmN(vWp.xz * 0.15));
  } }` : `#include <color_fragment>
{ vec3 n = normalize(vWn); vec2 q = abs(n.x) > abs(n.z) ? vWp.zy : vWp.xy;
  float v = lmN(q * 1.3) * 0.5 + lmN(q * 5.1) * 0.3 + lmN(vWp.xz * 0.4) * 0.2;  // revoco: manchas grandes y grano
  diffuseColor.rgb *= 0.9 + 0.16 * v; }`);
  };
  mat.customProgramCacheKey = () => tile ? 'lm-tile1' : 'lm-stone2';
}
const GLASS = C('#26323a'), IRON = C('#2b2d2f');

// cuerpo del torreón de esquina: cuadrado de lado w, alineado con la fachada en esquina recta (asomando 0,25 m por
// las dos caras para no coincidir con ellas) o encarado según la bisectriz en un chaflán; altura total desde el suelo
export function towerFrame(lm) {
  const P = lm.p, n = P.length, t = lm.tower, q = t.v;
  const ed = (i) => { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], L = Math.hypot(bx - ax, bz - az) || 1e-6, ux = (bx - ax) / L, uz = (bz - az) / L; return { ux, uz, nx: uz, nz: -ux }; };
  const e0 = ed((q - 1 + n) % n), e1 = ed(q), [vx, vz] = P[q], w = t.w;
  let bx = e0.nx + e1.nx, bz = e0.nz + e1.nz; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
  let x, z, ang;
  if (Math.abs(e0.ux * e1.ux + e0.uz * e1.uz) < 0.35) {
    x = vx + e1.ux * (w / 2 - 0.25) - e0.ux * (w / 2 - 0.25); z = vz + e1.uz * (w / 2 - 0.25) - e0.uz * (w / 2 - 0.25);
    ang = Math.atan2(e1.nx, e1.nz);
  } else { ang = Math.atan2(bx, bz); x = vx - bx * (w / 2 - 0.3); z = vz - bz * (w / 2 - 0.3); }
  const ca = Math.cos(ang), sa = Math.sin(ang), at = (lx, lz) => [x + lx * ca + lz * sa, z - lx * sa + lz * ca], r = w / 2;
  const corners = [at(-r, -r), at(r, -r), at(r, r), at(-r, r)];
  return { x, z, ang, corners, h: lm.H + (lm.H > 12 ? 1.1 : 0.9) + t.up };
}

export function buildLandmarks(world, scene) {
  const T = world.T, out = [];
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6 });
  surfaceMats(stoneMat);
  const tileMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  surfaceMats(tileMat, true);
  for (const lm of world.d.landmarks || []) {
    const S = new Builder(), M = new Builder();
    const [ox, oz] = lm.c, P = lm.p.map(([x, z]) => [x - ox, z - oz]), n = P.length;
    let base = Infinity; for (const [x, z] of lm.p) base = Math.min(base, T.heightAt(x, z));
    if (base < -0.3) base = Math.max(base, 0.4);
    const H = lm.H, fh = H / lm.floors, top = base + H;
    const par = H > 12 ? 1.1 : 0.9, wallTop = top + par;            // mismo peto que world.js
    const wall = C(lm.wall), trim = C(lm.trim);
    const edge = (q) => {
      const [ax, az] = P[q], [bx, bz] = P[(q + 1) % n], L = Math.hypot(bx - ax, bz - az) || 1e-6;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      return { ax, az, bx, bz, L, ux, uz, nx: uz, nz: -ux, mx: (ax + bx) / 2, mz: (az + bz) / 2, ang: Math.atan2(-uz, ux) };
    };
    const facade = new Set(lm.facades);
    // cornisa volada sobre el último forjado, con friso; en Aguirre, banda de cerámica de colores bajo la cornisa
    if (lm.cornice) for (let q = 0; q < n; q++) {
      const e = edge(q); if (e.L < 0.4) continue;
      S.box(e.mx + e.nx * 0.3, top - 0.2, e.mz + e.nz * 0.3, e.L + 0.7, 0.55, 0.6, e.ang, trim);
      S.box(e.mx + e.nx * 0.12, top - 0.75, e.mz + e.nz * 0.12, e.L + 0.25, 0.22, 0.26, e.ang, trim);
      if (lm.ceramic && facade.has(q)) S.box(e.mx + e.nx * 0.03, top - 1.45, e.mz + e.nz * 0.03, e.L, 0.6, 0.1, e.ang, C(lm.ceramic));
    }
    // balaustrada de piedra sobre pilastrillas: en la terraza (Casa del Piñón) y en el balcón corrido del primer piso
    const balustrade = (e, y, out0, depth) => {
      const nP = Math.max(2, Math.floor(e.L / 0.36));
      for (let k = 0; k <= nP; k++) {
        const t = k / nP, x = e.ax + (e.bx - e.ax) * t + e.nx * out0, z = e.az + (e.bz - e.az) * t + e.nz * out0;
        S.box(x, y + 0.12, z, 0.16, 0.62, 0.16, e.ang, trim);
      }
      S.box(e.mx + e.nx * out0, y, e.mz + e.nz * out0, e.L, 0.14, depth, e.ang, trim);
      S.box(e.mx + e.nx * out0, y + 0.74, e.mz + e.nz * out0, e.L + 0.1, 0.14, 0.3, e.ang, trim);
    };
    if (lm.balustrade) for (let q = 0; q < n; q++) { const e = edge(q); if (e.L > 0.6) balustrade(e, wallTop, -0.05, 0.32); }
    if (lm.stoneBalc) for (const f of lm.stoneBalc.floors) for (const q of facade) {
      const e = edge(q); if (e.L < 3) continue;
      const y = base + f * fh;
      S.box(e.mx + e.nx * 0.45, y - 0.18, e.mz + e.nz * 0.45, e.L - 0.6, 0.18, 0.9, e.ang, trim);
      balustrade({ ...e, ax: e.ax + e.ux * 0.3, az: e.az + e.uz * 0.3, bx: e.bx - e.ux * 0.3, bz: e.bz - e.uz * 0.3, L: e.L - 0.6 }, y, 0.82, 0.18);
    }
    // pináculos a lo largo de las cornisas (Mercado Público de La Unión)
    if (lm.pinnacles) for (let q = 0; q < n; q++) {
      const e = edge(q); if (e.L < 2) continue;
      const k = Math.max(1, Math.round(e.L / 3.6));
      for (let i = 0; i <= k; i++) {
        const t = i / k, x = e.ax + (e.bx - e.ax) * t, z = e.az + (e.bz - e.az) * t;
        S.box(x, wallTop, z, 0.5, 0.8, 0.5, e.ang, trim);
        S.cone(x, wallTop + 0.8, z, 0.3, 0.75, 6, trim);
      }
    }
    // almenas (Palacio del Barón de Benifayó, neomudéjar)
    const merlons = (e, y, col) => {
      const k = Math.max(1, Math.floor(e.L / 1.1));
      for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; S.box(e.ax + (e.bx - e.ax) * t, y, e.az + (e.bz - e.az) * t, 0.55, 0.75, 0.45, e.ang, col); }
    };
    const squareMerlons = (cx, cz, w, ang, y) => {
      const c = Math.cos(ang), s = Math.sin(ang), k = Math.max(2, Math.round(w / 1.1));
      for (let side = 0; side < 4; side++) for (let i = 0; i < k; i++) {
        const t = (i + 0.5) / k - 0.5, lx = [t * w, w / 2 - 0.2, -t * w, -w / 2 + 0.2][side], lz = [w / 2 - 0.2, -t * w, -w / 2 + 0.2, t * w][side];
        S.box(cx + lx * c + lz * s, y, cz - lx * s + lz * c, 0.55, 0.75, 0.45, ang + (side % 2) * Math.PI / 2, wall);
      }
    };
    if (lm.crenel) for (let q = 0; q < n; q++) { const e = edge(q); if (e.L > 0.8) merlons(e, wallTop, wall); }
    // torres almenadas en los dos extremos de la fachada principal
    if (lm.endTowers) {
      const e = edge(lm.endTowers.edge), w = lm.endTowers.w, h = H + par + lm.endTowers.up;
      for (const t of [w / 2, e.L - w / 2]) {
        const x = e.ax + e.ux * t + e.nx * 0.6, z = e.az + e.uz * t + e.nz * 0.6;
        S.box(x - e.nx * w / 2, base - 0.5, z - e.nz * w / 2, w, h + 0.5, w, e.ang, wall);
        S.box(x - e.nx * w / 2, base + h - 0.6, z - e.nz * w / 2, w + 0.5, 0.35, w + 0.5, e.ang, trim);
        squareMerlons(x - e.nx * w / 2, z - e.nz * w / 2, w, e.ang, base + h);
      }
    }
    // torreón de esquina: el cuerpo es un edificio más (data.js lo añade con towerFrame), así lleva el mismo ladrillo,
    // piedra, huecos y cornisa que el resto de la fachada; aquí solo va el remate: tambor, cúpula con nervios,
    // linterna y aguja
    if (lm.tower) {
      const t = lm.tower, f = towerFrame(lm);
      let tb = Infinity; for (const [x, z] of f.corners) tb = Math.min(tb, T.heightAt(x, z));
      if (tb < -0.3) tb = Math.max(tb, 0.4);
      const yTop = tb + f.h + (f.h > 12 ? 1.1 : 0.9), x = f.x - ox, z = f.z - oz, r = t.w * 0.5, dc = C(t.dome);
      // tambor octogonal con óculos
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2 + Math.PI / 8, cx = x + Math.sin(a) * r * 0.86, cz = z + Math.cos(a) * r * 0.86, side = 2 * r * 0.86 * Math.tan(Math.PI / 8);
        S.box(cx, yTop - 0.05, cz, side + 0.06, 1.0, 0.3, a, trim);
        S.box(cx + Math.sin(a) * 0.16, yTop + 0.3, cz + Math.cos(a) * 0.16, 0.42, 0.42, 0.04, a, GLASS);
      }
      S.box(x, yTop + 0.9, z, r * 1.9, 0.22, r * 1.9, f.ang + Math.PI / 8, trim);
      const y0 = yTop + 1.05, rr = r * 1.02, k2 = t.domeH;
      dome(M, x, y0, z, rr, dc, k2);
      // nervios
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2;
        for (let j = 0; j < 5; j++) {
          const p = (j + 0.5) / 5 * Math.PI / 2, cx = x + Math.cos(a) * Math.cos(p) * (rr + 0.04), cz = z + Math.sin(a) * Math.cos(p) * (rr + 0.04), cy = y0 + Math.sin(p) * rr * k2;
          M.box(cx, cy - 0.25, cz, 0.12, 0.5 + rr * 0.15, 0.12, -a, trim);
        }
      }
      // linterna y aguja
      const yl = y0 + rr * k2 - 0.15;
      M.box(x, yl, z, rr * 0.5, 0.7, rr * 0.5, f.ang, dc);
      M.cone(x, yl + 0.7, z, rr * 0.36, 0.6, 8, dc);
      M.cone(x, yl + 1.25, z, 0.12, Math.max(1.2, t.needle || 1.2), 8, IRON);
    }
    // miradores blancos de madera en los extremos de la fachada principal (Casa Cervantes)
    if (lm.miradores) {
      const m = lm.miradores, e = edge(m.edge), w = m.w, dOut = 0.75, white = C(m.col);
      for (const tt of [1.4 + w / 2, e.L - 1.4 - w / 2]) {
        if (tt < w / 2 || tt > e.L - w / 2) continue;
        for (const f of m.floors) {
          const y = base + f * fh + 0.15, h = fh - 0.3;
          const x = e.ax + e.ux * tt + e.nx * dOut / 2, z = e.az + e.uz * tt + e.nz * dOut / 2;
          S.box(x, y - 0.12, z, w + 0.2, 0.14, dOut + 0.1, e.ang, white);       // vuelo
          S.box(x, y + h, z, w + 0.2, 0.18, dOut + 0.1, e.ang, white);           // tejadillo
          for (const s of [-1, 1]) S.box(x + e.ux * s * (w / 2 - 0.06), y, z + e.uz * s * (w / 2 - 0.06), 0.12, h, dOut, e.ang, white);
          S.box(x + e.nx * (dOut / 2 - 0.05), y, z + e.nz * (dOut / 2 - 0.05), w, 0.75, 0.1, e.ang, white);   // antepecho
          S.box(x + e.nx * (dOut / 2 - 0.08), y + 0.75, z + e.nz * (dOut / 2 - 0.08), w - 0.2, h - 0.8, 0.04, e.ang, GLASS);
          for (let k = 1; k < 4; k++) S.box(x + e.ux * (k / 4 - 0.5) * w + e.nx * (dOut / 2 - 0.04), y + 0.75, z + e.uz * (k / 4 - 0.5) * w + e.nz * (dOut / 2 - 0.04), 0.07, h - 0.8, 0.06, e.ang, white);
          S.box(x + e.nx * (dOut / 2 - 0.04), y + 0.75 + (h - 0.8) * 0.72, z + e.nz * (dOut / 2 - 0.04), w - 0.1, 0.06, 0.06, e.ang, white);
        }
      }
    }
    // linterna octogonal acristalada con cúpula sobre el crucero (Mercado Público de La Unión)
    if (lm.lantern) {
      const L = lm.lantern, r = L.r, y0 = wallTop - 0.2, side = 2 * r * Math.tan(Math.PI / 8);
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r;
        S.box(x, y0, z, side + 0.05, L.h, 0.12, a, GLASS);
        S.box(x * 1.01, y0, z * 1.01, 0.3, L.h, 0.3, a, trim);
        for (let j = 1; j < 3; j++) S.box(x * 1.01 + Math.cos(a) * (j / 3 - 0.5) * side, y0, z * 1.01 - Math.sin(a) * (j / 3 - 0.5) * side, 0.1, L.h, 0.16, a, IRON);
      }
      S.box(0, y0 + L.h, 0, r * 2.15, 0.4, r * 2.15, Math.PI / 8, trim);
      dome(M, 0, y0 + L.h + 0.35, 0, r * 0.98, C(L.dome), 0.6);
      M.cone(0, y0 + L.h + 0.35 + r * 0.98 * 0.6 - 0.1, 0, 0.35, 1.4, 8, IRON);
    }
    const g = new THREE.Group(); g.position.set(ox, 0, oz); g.userData.id = lm.id;
    for (const [b, mat] of [[S, stoneMat], [M, metalMat]]) { const m = b.mesh(mat); if (m) { m.layers.enable(2); g.add(m); } }
    scene.add(g); out.push(g);
  }
  const br = buildEstacio(world, stoneMat, metalMat); if (br) { scene.add(br); out.push(br); }
  for (const ch of world.d.churches || []) { const g = buildChurch(world, ch, stoneMat, metalMat, tileMat); if (g) { scene.add(g); out.push(g); } }
  return out;
}

// Puente del Estacio (La Manga; J. Manterola): puente basculante de dos hojas sobre la gola del Estacio, 60 m de tramo móvil
// y dos carriles (wikiloc, mymurcia), gálibo de 7 m sobre el mar (mangawik.com, allyouneedinmurcia.com), vanos de acceso a
// ambos lados (structurae: 30 + 53 + 30 m) con muros perforados por arcos (megaconstrucciones.net). El tablero y las rampas
// los pone world.estacioProfile(); aquí van las pilas con las cámaras de las hojas, las vigas de acero, la junta, los
// muros de los accesos con su arco y las barandillas de todo el conjunto (calzada, carril bici y acera: 13 m).
function buildEstacio(world, stoneMat, metalMat) {
  const E = world.estacio; if (!E) return null;
  const dk = E.bridges.find(b => DRIVE.test(b.road.kind)) || E.bridges[0];
  const p = dk.p, n = p.length / 2, S = new Builder(), M = new Builder(), T = world.T;
  const ax = p[0], az = p[1], bx = p[n * 2 - 2], bz = p[n * 2 - 1], L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux, ang = Math.atan2(ux, uz);
  const ox = (ax + bx) / 2, oz = (az + bz) / 2;
  const hAt = (t) => { const f = t * (n - 1), i = Math.min(n - 2, Math.floor(f)); return dk.hs[i] + (dk.hs[i + 1] - dk.hs[i]) * (f - i); };
  const W = 13, concrete = C('#cfcabd'), steel = C('#5b6b78'), rail = C('#dfe3e3'), dark = C('#24272a'), shade = C('#8f897c');
  const at = (t, s) => [ax + ux * L * t + nx * s - ox, az + uz * L * t + nz * s - oz];
  // pilas a los dos lados del canal, con la cámara de giro y contrapeso de cada hoja
  for (const t of [0, 1]) {
    const [x, z] = at(t, 0), y = hAt(t), dir = t ? 1 : -1;
    S.box(x + ux * dir * 2, -4, z + uz * dir * 2, W + 1.4, y - 1.15 + 4, 8, ang, concrete);
    S.box(x + ux * dir * 2, y - 1.3, z + uz * dir * 2, W + 2, 0.3, 8.6, ang, shade);
    for (const s of [-1, 1]) S.box(x + nx * s * (W / 2 + 0.3) + ux * dir * 2, -1, z + nz * s * (W / 2 + 0.3) + uz * dir * 2, 0.6, y, 8.2, ang, shade);
  }
  // hojas: vigas cajón de acero bajo la calzada, más altas junto a las pilas (donde giran) y la junta central
  for (const s of [-W * 0.3, 0, W * 0.3]) for (let k = 0; k < 12; k++) {
    const t0 = 0.04 + k * 0.077, t1 = t0 + 0.077, [x, z] = at((t0 + t1) / 2, s), y = Math.min(hAt(t0), hAt(t1)), deep = 1.0 + Math.abs(k - 5.5) * 0.12;
    M.box(x, y - 1.1 - deep, z, 1.2, deep, L * 0.078, ang, steel);
  }
  { const [x, z] = at(0.5, 0); M.box(x, hAt(0.5) - 0.01, z, W - 0.4, 0.04, 0.12, ang, dark); }
  // barandillas sobre el tramo móvil
  const railing = (pts, hs) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.2) continue;
      const a = Math.atan2(x1 - x0, z1 - z0), k = Math.max(1, Math.round(l / 2));
      for (let j = 0; j < k; j++) {
        const t = (j + 0.5) / k, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = hs[i] + (hs[i + 1] - hs[i]) * t;
        M.box(x, y, z, 0.07, 1.12, 0.07, a, rail);
        M.box(x, y + 1.06, z, 0.1, 0.07, l / k + 0.04, a, rail); M.box(x, y + 0.55, z, 0.04, 0.04, l / k, a, rail);
      }
    }
  };
  for (const s of [-W / 2, W / 2]) railing([at(0, s), at(1, s)], [hAt(0), hAt(1)]);
  // accesos: muros laterales de hormigón hasta el suelo, perforados por un arco en el vano de acceso, y barandillas
  for (const rk of E.ramps) {
    if (!DRIVE.test(rk.road.kind)) continue;
    const q = rk.p, m = q.length / 2; let dist = 0;
    for (const side of [-1, 1]) {
      const pts = [], hs = [];
      for (let i = 0; i < m; i++) {
        const j = Math.min(i, m - 2), dx = q[j * 2 + 2] - q[j * 2], dz = q[j * 2 + 3] - q[j * 2 + 1], l = Math.hypot(dx, dz) || 1;
        pts.push([q[i * 2] - dz / l * side * W / 2 - ox, q[i * 2 + 1] + dx / l * side * W / 2 - oz]); hs.push(rk.hs[i]);
      }
      railing(pts, hs);
      dist = 0;
      for (let i = 0; i + 1 < m; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.2) continue;
        const a = Math.atan2(x1 - x0, z1 - z0), k = Math.max(1, Math.ceil(l / 3));
        for (let j = 0; j < k; j++) {
          const t = (j + 0.5) / k, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = rk.hs[i] + (rk.hs[i + 1] - rk.hs[i]) * t;
          const g = T.heightAt(x + ox, z + oz) - 0.5, d = dist + l * t;
          S.box(x, g, z, 0.5, y - 1.1 - g, l / k + 0.05, a, concrete);
        }
        dist += l;
      }
      // arco de medio punto del vano de acceso (entre 6 y 26 m del estribo): receso en sombra, en rebanadas de 0,5 m
      let acc = 0;
      for (let i = 0; i + 1 < m; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.2) { acc += l; continue; }
        const a = Math.atan2(x1 - x0, z1 - z0), ca = Math.cos(a), sa = Math.sin(a);
        for (let dd = Math.max(6, acc); dd < Math.min(26, acc + l); dd += 0.5) {
          const t = (dd - acc) / l, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = rk.hs[i] + (rk.hs[i + 1] - rk.hs[i]) * t;
          const g = T.heightAt(x + ox, z + oz); if (y - g < 5) continue;
          const arcH = (y - 1.8 - g) * Math.sqrt(Math.max(0, 1 - ((dd - 16) / 10) ** 2));
          for (const o of [1, -1]) S.box(x + ca * o * 0.27, g - 0.2, z - sa * o * 0.27, 0.05, arcH + 0.2, 0.52, a, C('#6d6a62'));
        }
        acc += l;
      }
    }
  }
  const g = new THREE.Group(); g.position.set(ox, 0, oz); g.userData.id = 'puente_estacio';
  for (const [b, mat] of [[S, stoneMat], [M, metalMat]]) { const m = b.mesh(mat); if (m) { m.layers.enable(2); g.add(m); } }
  return g;
}
const DRIVE = /primary|secondary|tertiary|trunk|residential|unclassified|motorway/;

// triángulo con normal hacia «hacia» (vector aproximado hacia fuera)
function tri(B, a, b, c, col, hx, hy, hz) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * hx + ny * hy + nz * hz < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
  const l = Math.hypot(nx, ny, nz) || 1;
  for (const q of [a, b, c]) { B.P.push(...q); B.N.push(nx / l, ny / l, nz / l); B.Col.push(col.r, col.g, col.b); }
}

// Iglesias documentadas (nivel B de cada pueblo): nave con zócalo, cornisa, ventanales de medio punto, portada con su
// puerta y óculo en la fachada de los pies, cubierta a dos aguas (o de tienda), y lo que se ha observado en fotos
// públicas de cada una: campanario centrado o en esquina, torre exenta, espadaña, cúpula de teja. El edificio de
// world.json se oculta y en su lugar va este volumen (misma planta; la cubierta usa el rectángulo orientado de la planta).
// Alturas estimadas y documentadas en data/landmarks.json (confianza baja salvo que se diga otra cosa).
function buildChurch(world, ch, stoneMat, metalMat, tileMat) {
  const S = new Builder(), M = new Builder(), R = new Builder(), T = world.T, [ox, oz] = ch.c;
  const P = ch.p.map(([x, z]) => [x - ox, z - oz]), n = P.length;
  let base = Infinity; for (const [x, z] of ch.p) base = Math.min(base, T.heightAt(x, z)); if (base < -0.3) base = 0.4;
  const H = ch.H, wall = C(ch.wall), trim = C(ch.trim), tile = C(ch.roofCol || '#b0573e'), dark = C('#2a2622'), door = C(ch.door || '#6b3a24');
  // muros (anillo extruido) con zócalo y cornisa
  for (let q = 0; q < n; q++) {
    const [ax, az] = P[q], [bx, bz] = P[(q + 1) % n], L = Math.hypot(bx - ax, bz - az); if (L < 0.2) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, nx = uz, nz = -ux, ang = Math.atan2(-uz, ux), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    tri(S, [ax, base - 0.5, az], [bx, base - 0.5, bz], [bx, base + H, bz], wall, nx, 0, nz);
    tri(S, [ax, base - 0.5, az], [bx, base + H, bz], [ax, base + H, az], wall, nx, 0, nz);
    S.box(mx + nx * 0.06, base - 0.4, mz + nz * 0.06, L + 0.1, 1.2, 0.14, ang, C(ch.plinth || ch.trim).multiplyScalar(0.92));
    S.box(mx + nx * 0.18, base + H - 0.35, mz + nz * 0.18, L + 0.4, 0.4, 0.4, ang, trim);
    S.box(mx + nx * 0.09, base + H - 0.75, mz + nz * 0.09, L + 0.2, 0.18, 0.2, ang, trim);        // filete bajo la cornisa
    // acera perimetral de piedra: asienta el edificio en el terreno (antes el muro salía del suelo sin transición)
    S.box(mx + nx * 0.75, base - 0.45, mz + nz * 0.75, L + 1.6, 0.6, 1.5, ang, C('#9b968c'));
    // pilastra en cada esquina (relieve y sombra en las aristas)
    S.box(ax + nx * 0.12, base - 0.4, az + nz * 0.12, 0.75, H + 0.1, 0.3, ang, trim);
    // ventanales altos de medio punto cada ~5,5 m (no en la fachada de los pies), con jambas, alféizar y clave que
    // sobresalen del muro: el hueco se lee hundido; contrafuertes planos entre ventanales
    if (q !== ch.facade && L > 6) {
      const k = Math.floor(L / 5.5);
      for (let i = 0; i < k; i++) {
        const t = (i + 0.5) / k, x = ax + (bx - ax) * t + nx * 0.03, z = az + (bz - az) * t + nz * 0.03, y0 = base + H * 0.42, hh = H * 0.32;
        S.box(x, y0, z, 1.0, hh, 0.06, ang, dark);
        for (let j = 1; j <= 3; j++) { const r = 0.5 * Math.sqrt(1 - (j / 4) ** 2); S.box(x, y0 + hh + (j - 1) * 0.12, z, 2 * r, 0.12, 0.06, ang, dark); }
        for (const sg of [-1, 1]) S.box(x + ux * sg * 0.62 + nx * 0.1, y0 - 0.1, z + uz * sg * 0.62 + nz * 0.1, 0.24, hh + 0.2, 0.26, ang, trim);
        S.box(x + nx * 0.1, y0 + hh + 0.38, z + nz * 0.1, 1.5, 0.3, 0.26, ang, trim);
        S.box(x + nx * 0.06, y0 - 0.22, z + nz * 0.06, 1.6, 0.18, 0.32, ang, trim);
        if (i > 0) { const tb = i / k, bx2 = ax + (bx - ax) * tb, bz2 = az + (bz - az) * tb;
          S.box(bx2 + nx * 0.14, base - 0.2, bz2 + nz * 0.14, 0.7, H - 0.6, 0.34, ang, C(ch.wall).multiplyScalar(0.94)); }
      }
    }
  }
  // rectángulo orientado (cubierta, fachada, torre)
  const O = ch.obb; // {cx, cz, ux, uz, L, W}  eje u = largo de la nave; la fachada de los pies está en -u
  const cx = O.cx - ox, cz = O.cz - oz, ux = O.ux, uz = O.uz, vx = -uz, vz = ux, hl = O.L / 2, hw = O.W / 2;
  const pt = (a, b, y) => [cx + ux * a + vx * b, y, cz + uz * a + vz * b];
  const yE = base + H;
  if (ch.roof === 'tent') {
    const apex = pt(0, 0, yE + ch.roofH);
    const cs = [pt(-hl, -hw, yE), pt(hl, -hw, yE), pt(hl, hw, yE), pt(-hl, hw, yE)];
    for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4], m = [(a[0] + b[0]) / 2 - cx, 1, (a[2] + b[2]) / 2 - cz]; tri(ch.roofCol ? S : R, a, b, apex, tile, m[0], 0.5, m[2]); }
  } else if (ch.roof !== 'flat') {
    const rh = Math.min(hw * 0.6, 5);
    const r0 = pt(-hl, 0, yE + rh), r1 = pt(hl, 0, yE + rh);
    for (const sg of [-1, 1]) {
      const e0 = pt(-hl - 0.3, sg * (hw + 0.4), yE - 0.2), e1 = pt(hl + 0.3, sg * (hw + 0.4), yE - 0.2);
      tri(R, e0, e1, r1, tile, vx * sg, 1, vz * sg); tri(R, e0, r1, r0, tile, vx * sg, 1, vz * sg);
      // alero: canto oscuro bajo la primera hilada
      const ea = pt(-hl - 0.3, sg * (hw + 0.4), yE - 0.45), eb = pt(hl + 0.3, sg * (hw + 0.4), yE - 0.45);
      tri(S, e0, e1, eb, C('#6a5a4a'), vx * sg, -0.3, vz * sg); tri(S, e0, eb, ea, C('#6a5a4a'), vx * sg, -0.3, vz * sg);
    }
    // hastiales: el de los pies con el color del muro y remate de piedra
    for (const sg of [-1, 1]) tri(S, pt(sg * hl, -hw, yE), pt(sg * hl, hw, yE), pt(sg * hl, 0, yE + rh), wall, ux * sg, 0, uz * sg);
    const fy = yE + rh;
    // remate del hastial de los pies: banda continua de piedra siguiendo las dos pendientes
    for (const sg of [-1, 1]) {
      const a = pt(-hl - 0.12, sg * (hw + 0.3), yE - 0.1), b = pt(-hl - 0.12, 0, fy + 0.15);
      const a2 = [a[0], a[1] - 0.45, a[2]], b2 = [b[0], b[1] - 0.45, b[2]];
      tri(S, a, b, b2, trim, -ux, 0, -uz); tri(S, a, b2, a2, trim, -ux, 0, -uz);
      const a3 = [a[0] + ux * 0.35, a[1], a[2] + uz * 0.35], b3 = [b[0] + ux * 0.35, b[1], b[2] + uz * 0.35];
      tri(S, a, b, b3, trim, 0, 1, 0); tri(S, a, b3, a3, trim, 0, 1, 0);
    }
    if (ch.espadana) {            // espadaña sobre el hastial de los pies, con dos vanos para las campanas
      const [ex, , ez] = pt(-hl, 0, 0), ang = Math.atan2(vx, vz) + Math.PI / 2;
      S.box(ex - ux * 0.2, fy - 0.6, ez - uz * 0.2, 3.2, 3.4, 0.5, ang, wall);
      for (const sg of [-0.7, 0.7]) S.box(ex - ux * 0.2 + vx * sg, fy + 0.9, ez - uz * 0.2 + vz * sg, 0.8, 1.3, 0.54, ang, dark);
      S.box(ex - ux * 0.2, fy + 2.8, ez - uz * 0.2, 3.5, 0.25, 0.6, ang, trim);
      M.cone(ex - ux * 0.2, fy + 2.9, ez - uz * 0.2, 0.08, 1.1, 4, IRON);
    }
  }
  // portada: puerta con recercado de piedra y óculo
  if (ch.roof !== 'tent') {
    const [fx, , fz] = pt(-hl - 0.05, 0, 0), ang = Math.atan2(vx, vz) + Math.PI / 2;
    S.box(fx - ux * 0.05, base, fz - uz * 0.05, 3.4, 5.0, 0.2, ang, trim);
    S.box(fx - ux * 0.12, base, fz - uz * 0.12, 2.2, 4.0, 0.12, ang, door);
    // jambas y dintel que sobresalen (portada con profundidad), dos escalones
    for (const sg of [-1, 1]) S.box(fx - ux * 0.3 + vx * sg * 1.45, base, fz - uz * 0.3 + vz * sg * 1.45, 0.5, 5.2, 0.45, ang, trim);
    S.box(fx - ux * 0.32, base + 5.0, fz - uz * 0.32, 3.6, 0.5, 0.5, ang, trim);
    S.box(fx - ux * 0.7, base - 0.35, fz - uz * 0.7, 4.0, 0.5, 1.0, ang, C('#bdb5a6'));
    S.box(fx - ux * 1.3, base - 0.5, fz - uz * 1.3, 4.4, 0.45, 1.0, ang, C('#b3ab9c'));
    if (ch.rose) { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; S.box(fx - ux * 0.1 + vx * Math.cos(a) * 0.9, base + H * 0.72 + Math.sin(a) * 0.9, fz - uz * 0.1 + vz * Math.cos(a) * 0.9, 0.75, 0.75, 0.12, ang + a, trim); }
      S.box(fx - ux * 0.14, base + H * 0.72 - 0.55, fz - uz * 0.14, 1.1, 1.1, 0.08, ang, dark); }
  }
  // campanario: centrado en la fachada, en una esquina de la fachada o exento (posición de OSM)
  if (ch.tower) {
    const t = ch.tower, w = t.w; let tx, tz;
    if (t.pos === 'center') [tx, , tz] = pt(-hl + w / 2 - 0.4, 0, 0);
    else if (t.pos === 'corner') [tx, , tz] = pt(-hl + w / 2 - 0.4, (t.side || 1) * (hw - w / 2 + 0.4), 0);
    else { tx = t.at[0] - ox; tz = t.at[1] - oz; }
    const ang = Math.atan2(ux, uz), tb = t.pos === 'free' ? T.heightAt(t.at[0], t.at[1]) : base, col = C(t.col || ch.wall);
    S.box(tx, tb - 0.5, tz, w, t.h + 0.5, w, ang, col);
    // pilastras en las cuatro aristas de la torre
    for (const [a1, b1] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const lx = a1 * (w / 2 - 0.15), lz = b1 * (w / 2 - 0.15), ca = Math.cos(ang), sa = Math.sin(ang);
      S.box(tx + lx * ca + lz * sa, tb - 0.5, tz - lx * sa + lz * ca, 0.5, t.h + 0.3, 0.5, ang, trim);
    }
    const levels = t.levels || 3;
    for (let i = 1; i < levels; i++) S.box(tx, tb + t.h * i / levels - 0.15, tz, w + 0.18, 0.3, w + 0.18, ang, trim);
    S.box(tx, tb + t.h - 0.2, tz, w + 0.5, 0.45, w + 0.5, ang, trim);
    // cuerpo de campanas: un vano por cara
    for (let k = 0; k < 4; k++) {
      const a = ang + k * Math.PI / 2, fx = Math.sin(a) * (w / 2 + 0.02), fz = Math.cos(a) * (w / 2 + 0.02), bw = t.slender ? w * 0.3 : w * 0.45;
      S.box(tx + fx, tb + t.h - 3.4, tz + fz, bw, 2.4, 0.06, a, dark);
      // vano de campanas con jambas, arco (dovelas) y antepecho: se lee hueco y no pintado
      const px = Math.cos(a), pz = -Math.sin(a);
      for (const sg of [-1, 1]) S.box(tx + fx * 1.04 + px * sg * (bw / 2 + 0.1), tb + t.h - 3.5, tz + fz * 1.04 + pz * sg * (bw / 2 + 0.1), 0.2, 2.5, 0.22, a, trim);
      S.box(tx + fx * 1.05, tb + t.h - 1.0, tz + fz * 1.05, bw + 0.4, 0.22, 0.24, a, trim);
      S.box(tx + fx * 1.06, tb + t.h - 3.55, tz + fz * 1.06, bw + 0.5, 0.18, 0.3, a, trim);
      if (t.clock) { S.box(tx + fx * 1.01, tb + t.h - 5.6, tz + fz * 1.01, 1.3, 1.3, 0.05, a + Math.PI / 4, C('#f4f1e8')); }
    }
    const capY = tb + t.h + 0.25;
    if (t.cap === 'pyramid') { S.box(tx, capY - 0.25, tz, w * 0.9, 0.5, w * 0.9, ang, trim); R.cone(tx, capY + 0.2, tz, w * 0.62, w * 0.75, 4, tile); M.cone(tx, capY + 0.2 + w * 0.75, tz, 0.06, 1.4, 4, IRON); }
    else if (t.cap === 'dome') { dome(R, tx, capY, tz, w * 0.42, tile, 1.1); M.cone(tx, capY + w * 0.46, tz, 0.06, 1.6, 4, IRON); }
    else if (t.cap === 'spire') M.cone(tx, capY, tz, w * 0.35, w * 1.6, 6, col);
  }
  if (ch.dome) {               // cúpula de teja sobre el crucero, con tambor y linterna
    const d = ch.dome, [dx, , dz] = pt(hl * (d.at ?? 0.35), 0, 0), r = d.r, y0 = yE + Math.min(hw * 0.6, 5) * 0.6;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; S.box(dx + Math.sin(a) * r * 0.9, y0 - 0.2, dz + Math.cos(a) * r * 0.9, 2 * r * 0.9 * Math.tan(Math.PI / 8) + 0.05, 1.8, 0.4, a, wall); }
    dome(R, dx, y0 + 1.6, dz, r, C(d.col || '#b0573e'), 0.9);
    S.box(dx, y0 + 1.6 + r * 0.9 - 0.1, dz, r * 0.4, 1.0, r * 0.4, Math.PI / 4, wall); R.cone(dx, y0 + 2.5 + r * 0.9, dz, r * 0.28, 0.6, 8, C(d.col || '#b0573e'));
  }
  const g = new THREE.Group(); g.position.set(ox, 0, oz); g.userData.id = ch.id;
  for (const [b, mat] of [[S, stoneMat], [M, metalMat], [R, tileMat]]) { const m = b.mesh(mat); if (m) { m.layers.enable(2); m.castShadow = true; m.receiveShadow = true; g.add(m); } }
  return g;
}
