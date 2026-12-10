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
  return out;
}

// Puente del Estacio (La Manga, 2003; J. Manterola): puente basculante de dos hojas sobre la gola del Estacio.
// Fuentes: structurae.net (vanos 30 + 53 + 30 m, tablero de 12,9 m), mymurcia.com (60 m de tramo móvil, dos carriles),
// megaconstrucciones.net (gálibo 7 m). El tramo con «bridge» de OpenStreetMap mide 60 m: aquí se marcan las dos hojas
// con la junta central, las pilas con las cámaras de los contrapesos, las vigas cajón de acero bajo el tablero y las
// barandillas. El gálibo del juego es menor que el real (el perfil del tablero lo fija world.js para que se pueda
// circular sin rampas largas fuera del puente): aproximación documentada en el plan territorial.
function buildEstacio(world, stoneMat, metalMat) {
  const dk = (world.decks || []).find(d => d.kind === 'bridge' && /Puente del Estacio/i.test(d.road?.name || ''));
  if (!dk) return null;
  const p = dk.p, n = p.length / 2, S = new Builder(), M = new Builder();
  const ax = p[0], az = p[1], bx = p[n * 2 - 2], bz = p[n * 2 - 1], L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux, ang = Math.atan2(ux, uz);
  const ox = (ax + bx) / 2, oz = (az + bz) / 2;
  const hAt = (t) => { const f = t * (n - 1), i = Math.min(n - 2, Math.floor(f)); return dk.hs[i] + (dk.hs[i + 1] - dk.hs[i]) * (f - i); };
  const W = 12.9, concrete = C('#c9c4b8'), steel = C('#5b6b78'), rail = C('#d9dcdc'), dark = C('#24272a');
  const at = (t, s) => [ax + ux * L * t + nx * s - ox, az + uz * L * t + nz * s - oz];
  // pilas extremas con la cámara del contrapeso: bloques de hormigón desde el fondo
  for (const t of [0, 1]) {
    const [x, z] = at(t, 0), y = hAt(t);
    S.box(x, -4, z, W + 1.6, y - 1.2 + 4, 6.5, ang, concrete);
    S.box(x, y - 1.25, z, W + 2.2, 0.3, 7, ang, concrete);
  }
  // vigas cajón de acero bajo cada hoja (dos por hoja, bajo los bordes de la calzada) y junta central
  for (const s of [-W * 0.3, W * 0.3]) for (let k = 0; k < 12; k++) {
    const t0 = 0.05 + k * 0.075, t1 = t0 + 0.075, [x, z] = at((t0 + t1) / 2, s), y = Math.min(hAt(t0), hAt(t1));
    M.box(x, y - 2.3 + Math.abs(k - 5.5) * 0.08, z, 1.4, 1.25 - Math.abs(k - 5.5) * 0.08, L * 0.076, ang, steel);
  }
  { const [x, z] = at(0.5, 0); M.box(x, hAt(0.5) - 0.01, z, W - 0.4, 0.04, 0.12, ang, dark); }
  // barandillas metálicas a los dos lados, con montantes cada 2 m
  for (const s of [-W / 2 + 0.1, W / 2 - 0.1]) {
    const k = Math.round(L / 2);
    for (let i = 0; i <= k; i++) { const t = i / k, [x, z] = at(t, s); M.box(x, hAt(t), z, 0.08, 1.15, 0.08, ang, rail); }
    for (let i = 0; i < k; i++) {
      const t = (i + 0.5) / k, [x, z] = at(t, s), y = hAt(t);
      M.box(x, y + 1.08, z, 0.1, 0.08, L / k + 0.05, ang, rail); M.box(x, y + 0.55, z, 0.04, 0.04, L / k, ang, rail);
    }
  }
  const g = new THREE.Group(); g.position.set(ox, 0, oz); g.userData.id = 'puente_estacio';
  for (const [b, mat] of [[S, stoneMat], [M, metalMat]]) { const m = b.mesh(mat); if (m) { m.layers.enable(2); g.add(m); } }
  return g;
}
