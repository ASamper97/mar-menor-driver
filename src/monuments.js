// Monumentos de Cartagena modelados a mano sobre su posición real:
// Palacio Consistorial (cúpulas de zinc), Teatro Romano (cávea y escena), murallas (OpenStreetMap),
// crucero atracado en el muelle de Alfonso XII y buques de la Armada en el Arsenal.
import * as THREE from 'three';
import { Builder } from './seafront.js';
import { pointInPoly } from './world.js';

const LAT0 = 37.705, LON0 = -0.855, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110574;
const at = (lat, lon) => [(lon - LON0) * KX, (LAT0 - lat) * KZ];
const col = (h) => new THREE.Color(h);

export function buildMonuments(world, scene) {
  const d = world.d, T = world.T, B = new Builder();
  // ------------------------------------------------------------ Palacio Consistorial: cúpulas en las esquinas
  const pal = d.buildings.find(b => /palacio consistorial de cartagena/i.test(b.name || ''));
  if (pal) {
    const p = pal.p, n = p.length / 2;
    let base = Infinity; for (let i = 0; i < n; i++) base = Math.min(base, T.heightAt(p[i * 2], p[i * 2 + 1]));
    const top = base + Math.max(pal.h, 16);
    // esquinas: vértices con giro más cerrado
    const corners = [];
    for (let i = 0; i < n; i++) {
      const a = [p[((i - 1 + n) % n) * 2], p[((i - 1 + n) % n) * 2 + 1]], b = [p[i * 2], p[i * 2 + 1]], c = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]];
      const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
      const ang = Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1))));
      if (ang < 2.2) corners.push([b[0], b[1], ang]);
    }
    corners.sort((a, b) => a[2] - b[2]);
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2]; cz += p[i * 2 + 1]; } cx /= n; cz /= n;
    for (const [x, z] of corners.slice(0, 4)) {
      const ix = x + (cx - x) * 0.12, iz = z + (cz - z) * 0.12;
      B.box(ix, top, iz, 5.2, 2.4, 5.2, Math.atan2(cx - x, cz - z), col('#efe9dc'));
      dome(B, ix, top + 2.4, iz, 2.6, col('#7f8a90'));
      B.box(ix, top + 4.9, iz, 0.9, 1.6, 0.9, 0, col('#efe9dc'));
      dome(B, ix, top + 6.5, iz, 0.6, col('#7f8a90'));
    }
  }
  // ------------------------------------------------------------ Teatro Romano: cávea excavada en el cerro de la Concepción
  {
    const [ox, oz] = at(37.59755, -0.98305);
    const h0 = T.heightAt(ox, oz) + 0.2;
    // la cávea se abre hacia el noroeste; los graderíos suben hacia el sureste
    const dir = Math.atan2(-1, -1); // ángulo de la escena vista desde la orquesta (hacia el noroeste)
    const stone = col('#d7c3a1'), stone2 = col('#c9b28c');
    for (let r = 0; r < 26; r++) {
      const r0 = 8 + r * 1.35, h = h0 + 0.45 * (r + 1);
      const seg = 28;
      for (let s = 0; s < seg; s++) {
        const a0 = dir + Math.PI / 2 + s / seg * Math.PI, a1 = dir + Math.PI / 2 + (s + 1) / seg * Math.PI, am = (a0 + a1) / 2;
        const x = ox + Math.sin(am) * (r0 + 0.67), z = oz + Math.cos(am) * (r0 + 0.67);
        const w = 2 * (r0 + 0.67) * Math.sin(Math.PI / seg / 2) + 0.08;
        // escaleras radiales cada pocos tramos (más oscuras)
        B.box(x, h0 - 1.5, z, w, h - h0 + 1.5, 1.36, am + Math.PI / 2, s % 7 === 3 ? stone2 : stone);
      }
    }
    // orquesta (losas) y escena: dos órdenes de columnas de mármol rosado
    B.box(ox, h0 - 0.3, oz, 15, 0.32, 15, dir, col('#c7b9a5'));
    const sx = Math.cos(dir), sz = -Math.sin(dir), fx = Math.sin(dir), fz = Math.cos(dir);
    const ex = ox + fx * 9, ez = oz + fz * 9;
    B.box(ex, h0 - 0.3, ez, 60, 1.4, 6, dir + Math.PI / 2, col('#bfae92'));
    for (let i = -11; i <= 11; i++) {
      const x = ex + sx * i * 2.5, z = ez + sz * i * 2.5;
      for (const lv of [0, 1]) {
        const y = h0 + 1.1 + lv * 6.4;
        B.box(x, y, z, 0.7, 5.6, 0.7, dir, col('#d19a8d'));
        B.box(x, y + 5.6, z, 1.0, 0.45, 1.0, dir, col('#e6dccb'));
      }
    }
    B.box(ex, h0 + 7.1, ez, 58, 0.5, 2.2, dir + Math.PI / 2, col('#e6dccb'));
    B.box(ex - fx * 1.6, h0 + 1.1, ez - fz * 1.6, 58, 12.4, 1.2, dir + Math.PI / 2, col('#cdb99a'));
  }
  // ------------------------------------------------------------ murallas (barrier=city_wall en OSM)
  for (const w of d.walls || []) {
    const H = w.h || 8.5, p = w.p;
    // Muralla del Mar (muralla de Carlos III frente al puerto): sillería con talud, cordón y parapeto liso, sin
    // almenas (fotos «Muralla de Carlos III (Muralla del Mar).JPG» y de la calle Muralla del Mar en Commons)
    let mx0 = 0, mz0 = 0; for (let i = 0; i < p.length; i += 2) { mx0 += p[i]; mz0 += p[i + 1]; } mx0 /= p.length / 2; mz0 /= p.length / 2;
    const c3 = (d.localkit || []).some(it => it.t === 'c3' && Math.hypot(it.x - mx0, it.z - mz0) < 90);
    if (c3 || (p.length > 40 && mx0 > -11500 && mx0 < -10700 && mz0 > 11400 && mz0 < 11900)) { carlos3(B, T, p); continue; }
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.5) continue;
      const ang = Math.atan2(bx - ax, bz - az) - Math.PI / 2, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const y = Math.min(T.heightAt(ax, az), T.heightAt(bx, bz)) - 1;
      B.box(mx, y, mz, L + 0.3, H + 1, 2.6, ang, col('#c8b088'));
      B.box(mx, y + H + 1, mz, L + 0.3, 0.3, 2.9, ang, col('#d9c4a0'));
      // almenas
      const nm = Math.floor(L / 1.8);
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * 1.2, nz = ux * 1.2;
      for (let k = 0; k < nm; k++) {
        const t = (k + 0.5) / nm, x = ax + (bx - ax) * t + nx, z = az + (bz - az) * t + nz;
        B.box(x, y + H + 1.3, z, 0.9, 0.9, 0.45, ang, col('#c8b088'));
      }
    }
  }
  // ------------------------------------------------------------ barcos en el puerto
  const findWater = (lat, lon, minDepth) => {
    const [x0, z0] = at(lat, lon);
    for (let r = 0; r < 600; r += 6) for (let a = 0; a < 6.28; a += 0.3) {
      const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
      if (T.sdAt(x, z) < -minDepth && T.lagoonAt(x, z) < 0.5) {
        const gx = T.sdAt(x + 3, z) - T.sdAt(x - 3, z), gz = T.sdAt(x, z + 3) - T.sdAt(x, z - 3);
        return [x, z, Math.atan2(gx, gz) + Math.PI / 2]; // paralelo a la orilla
      }
    }
    return null;
  };
  const ships = new Builder();
  const cr = findWater(37.5968, -0.9822, 22);
  if (cr) cruise(ships, cr[0], cr[1], cr[2]);
  for (const [lat, lon] of [[37.5932, -0.9905], [37.5925, -0.9925]]) {
    const nv = findWater(lat, lon, 12);
    if (nv) frigate(ships, nv[0], nv[1], nv[2]);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const out = [];
  for (const b of [B, ships]) { const m = b.mesh(mat); if (m) { scene.add(m); out.push(m); } }
  return out;
}

function carlos3(B, T, p) {
  const H = 9.5, sand = col('#cdb48c'), cord = col('#dcc7a2'), top = col('#c3a97f');
  for (let i = 0; i < p.length - 2; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    const ang = Math.atan2(bx - ax, bz - az) - Math.PI / 2, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const y = Math.min(T.heightAt(ax, az), T.heightAt(bx, bz)) - 1;
    // talud: tres escalones que se estrechan hacia arriba (la cara inclinada de la muralla)
    for (let k = 0; k < 3; k++) B.box(mx, y + k * (H * 0.72 / 3), mz, L + 0.3, H * 0.72 / 3 + 0.05, 3.6 - k * 0.45, ang, sand);
    B.box(mx, y + H * 0.72, mz, L + 0.3, H * 0.2, 2.5, ang, sand);
    B.box(mx, y + H * 0.72 - 0.1, mz, L + 0.4, 0.45, 2.9, ang, cord);                // cordón
    B.box(mx, y + H * 0.92, mz, L + 0.3, 1.1, 2.4, ang, top);                         // parapeto
    B.box(mx, y + H * 0.92 + 1.1, mz, L + 0.3, 0.2, 2.6, ang, cord);
  }
}

export function dome(B, x, y, z, r, c, k = 1.15) {
  const seg = 12, rings = 5;
  for (let j = 0; j < rings; j++) {
    const p0 = j / rings * Math.PI / 2, p1 = (j + 1) / rings * Math.PI / 2;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const v = (a, p) => [x + Math.cos(a) * Math.cos(p) * r, y + Math.sin(p) * r * k, z + Math.sin(a) * Math.cos(p) * r];
      const A = v(a0, p0), Bv = v(a1, p0), Cv = v(a1, p1), D = v(a0, p1);
      for (const q of [A, Cv, Bv, A, D, Cv]) {
        B.P.push(...q); const nx = q[0] - x, ny = (q[1] - y) / k, nz = q[2] - z, l = Math.hypot(nx, ny, nz) || 1;
        B.N.push(nx / l, ny / l, nz / l); B.Col.push(c.r, c.g, c.b);
      }
    }
  }
}

function cruise(B, x, z, ang) {
  const L = 240, W = 30, c = Math.cos(ang), s = Math.sin(ang);
  const at = (u, v) => [x + u * s + v * c, z + u * c - v * s];
  // casco: azul oscuro abajo, blanco arriba, proa más estrecha
  for (let i = 0; i < 12; i++) {
    const u = -L / 2 + (i + 0.5) * L / 12, taper = i === 11 ? 0.55 : i === 10 ? 0.85 : 1;
    const [px, pz] = at(u, 0);
    B.box(px, -6, pz, W * taper, 7, L / 12 + 0.2, ang, col('#1e2f4a'));
    B.box(px, 1, pz, W * taper, 9, L / 12 + 0.2, ang, col('#f3f3f0'));
  }
  // cubiertas escalonadas con franjas de ventanas y balcones
  for (let k = 0; k < 7; k++) {
    const len = L * (0.78 - k * 0.045), w = W * (0.92 - k * 0.02), [px, pz] = at(-6 - k * 3, 0);
    B.box(px, 10 + k * 3, pz, w, 3, len, ang, k % 2 ? col('#f6f6f3') : col('#e9eef2'));
    B.box(px, 11.2 + k * 3, pz, w + 0.15, 0.9, len * 0.98, ang, col('#27405e'));
  }
  const [fx, fz] = at(-60, 0);
  B.box(fx, 31, fz, 9, 12, 14, ang, col('#f3f3f0')); B.box(fx, 41, fz, 9.2, 3, 14.2, ang, col('#c0392b'));
  const [bx, bz] = at(62, 0);
  B.box(bx, 28, bz, W * 0.96, 3.2, 9, ang, col('#f3f3f0')); B.box(bx, 29.1, bz, W * 0.97, 1.2, 9.1, ang, col('#1d2a3a'));
}

function frigate(B, x, z, ang) {
  const L = 130, W = 16, grey = col('#7d858c'), dark = col('#4c5258'), c = Math.cos(ang), s = Math.sin(ang);
  const at = (u, v) => [x + u * s + v * c, z + u * c - v * s];
  for (let i = 0; i < 10; i++) {
    const u = -L / 2 + (i + 0.5) * L / 10, taper = i === 9 ? 0.45 : i === 8 ? 0.8 : 1, [px, pz] = at(u, 0);
    B.box(px, -4, pz, W * taper, 9, L / 10 + 0.2, ang, grey);
  }
  const [sx, sz] = at(-5, 0); B.box(sx, 5, sz, W * 0.75, 7, 45, ang, grey);
  const [tx, tz] = at(8, 0); B.box(tx, 12, tz, 7, 6, 10, ang, grey);
  const [mx, mz] = at(4, 0); B.box(mx, 12, mz, 0.6, 16, 0.6, 0, dark); B.box(mx, 25, mz, 6, 0.4, 0.4, ang, dark);
  const [gx, gz] = at(45, 0); B.box(gx, 5, gz, 3, 2, 3, ang, grey); B.box(gx, 6, gz + 0, 0.3, 0.3, 6, ang, dark);
  const [hx, hz] = at(-50, 0); B.box(hx, 5, hz, W * 0.9, 0.2, 24, ang, col('#5e666d'));
}
