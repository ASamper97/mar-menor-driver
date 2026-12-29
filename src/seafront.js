// Frente marítimo: barandillas en los paseos y en los pantalanes del Mar Menor, casetas de los
// balnearios al final de los pantalanes (Santiago de la Ribera, Los Alcázares), chiringuitos con
// mesas y sombrillas en las playas, y pasarelas de madera sobre la arena. Una malla por trozo.
import * as THREE from 'three';
import { mulberry } from './sky.js';
import { DRIVABLE } from './data.js';
import { K, pieceMaterial } from './props.js';

// color con acabado (ver K en props.js): [acabado, rugosidad, metal]
export const tint = (hex, kind = K.pintura, rough = 0.6, metal = 0) => { const c = new THREE.Color(hex); c.fin = [kind, rough, metal]; return c; };
const C = {
  rail: tint('#c3c7c4', K.pintura, 0.45, 0.2), post: tint('#b4b9b6', K.pintura, 0.5, 0.2), wood: tint('#7a6046', K.maderaX, 0.85), woodL: tint('#94795a', K.maderaX, 0.85),
  white: tint('#d9d6cc', K.enlucido, 0.9), blue: tint('#3d6891', K.pintura, 0.6), straw: tint('#9a8255', K.maderaX, 1), table: tint('#cfccc3', K.plastico, 0.5),
  red: tint('#a5402f', K.tela, 0.9), metal: tint('#9aa0a5', K.galva, 0.45, 0.6), sail: tint('#d5d2c6', K.tela, 0.9), door: tint('#3f5a72', K.maderaY, 0.8), dark: tint('#1a1c1d', K.plastico, 0.9),
};
const PLAIN = [K.pintura, 0.75, 0];

export class Builder {
  constructor() { this.P = []; this.N = []; this.Col = []; this.L = []; this.R = []; this.M = []; }
  // vértice con su color y acabado; (lx, ly, lz) son sus coordenadas dentro de la pieza y (rx, rz) el eje x de esta en planta
  vert(p, nx, ny, nz, col, lx, ly, lz, rx = 1, rz = 0) { this.P.push(...p); this.N.push(nx, ny, nz); this.Col.push(col.r, col.g, col.b); this.L.push(lx, ly, lz); this.R.push(rx, rz); this.M.push(...(col.fin || PLAIN)); }
  // caja orientada: centro, medidas, ángulo en Y
  box(x, y, z, w, h, d, ang, col) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const hw = w / 2, hd = d / 2, o = Math.abs(x * 0.71 + z * 0.37) % 13; // desfase para que dos piezas no repitan la misma mancha
    const corner = (dx, dy, dz) => [x + dx * c + dz * s, y + dy, z - dx * s + dz * c];
    const faces = [
      [[-hw, 0, hd], [hw, 0, hd], [hw, h, hd], [-hw, h, hd], [0, 0, 1]],
      [[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd], [0, 0, -1]],
      [[hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [hw, h, hd], [1, 0, 0]],
      [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd], [-1, 0, 0]],
      [[-hw, h, hd], [hw, h, hd], [hw, h, -hd], [-hw, h, -hd], [0, 1, 0]],
    ];
    for (const [a, b, cc, d2, n] of faces) {
            const nx = n[0] * c + n[2] * s, nz = -n[0] * s + n[2] * c;
      for (const v of [a, b, cc, a, cc, d2]) this.vert(corner(...v), nx, n[1], nz, col, v[0] + o, v[1], v[2], c, -s);
    }
  }
  // tejadillo a dos aguas o cono
  cone(x, y, z, r, h, seg, col) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const A = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], B = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], T = [x, y + h, z];
      const nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2);
      for (const v of [A, T, B]) this.vert(v, nx * 0.7, 0.7, nz * 0.7, col, v[0] - x, v[1] - y, v[2] - z);
    }
  }
  // barandilla entre dos puntos a una altura base
  railing(ax, az, bx, bz, y0, y1) {
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.3) return;
    const ang = Math.atan2(bx - ax, bz - az) - Math.PI / 2, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const n = Math.max(1, Math.round(L / 1.6));
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; this.box(x, y0 + (y1 - y0) * t, z, 0.05, 1.0, 0.07, ang, C.post); }
    const ym = (y0 + y1) / 2;
    this.box(mx, ym + 0.96, mz, L, 0.06, 0.07, ang, C.rail);
    for (const h of [0.26, 0.5, 0.74]) this.box(mx, ym + h, mz, L, 0.025, 0.025, ang, C.rail);
  }
  mesh(mat) {
    if (!this.P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.Col, 3));
    g.setAttribute('aL', new THREE.Float32BufferAttribute(this.L, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(this.R, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.M, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

let MAT = null;
export function buildSeafront(world, k, x0, z0, size, add) {
  const d = world.d, T = world.T, rnd = mulberry(k * 131 + 17), B = new Builder();
  const inChunk = (x, z) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size;
  // 1) pantalanes del Mar Menor: barandilla a los dos lados y caseta de balneario al final
  for (const dk of world.decks) {
    if (dk.kind !== 'pier') continue;
    const p = dk.poly; if (!inChunk(p[0], p[1])) continue;
    const n = p.length / 2 - (p[0] === p[p.length - 2] && p[1] === p[p.length - 1] ? 1 : 0);
    let mx = 0, mz = 0; for (let q = 0; q < n; q++) { mx += p[q * 2]; mz += p[q * 2 + 1]; } mx /= n; mz /= n;
    if (T.lagoonAt(mx, mz) < 0.5 && T.sdAt(mx, mz) > -2) continue; // en el Mediterráneo son escolleras de roca
    const lag = T.lagoonAt(mx, mz) > 0.5;
    if (!lag) continue;
    for (let q = 0; q < n; q++) {
      const ax = p[q * 2], az = p[q * 2 + 1], bx = p[((q + 1) % n) * 2], bz = p[((q + 1) % n) * 2 + 1];
      const L = Math.hypot(bx - ax, bz - az); if (L < 2.5) continue; // los extremos cortos del pantalán quedan abiertos
      if (T.sdAt((ax + bx) / 2, (az + bz) / 2) > 2) continue;     // tramo sobre tierra
      const ix = (mx - (ax + bx) / 2), iz = (mz - (az + bz) / 2), il = Math.hypot(ix, iz) || 1, o = 0.15;
      B.railing(ax + ix / il * o, az + iz / il * o, bx + ix / il * o, bz + iz / il * o, dk.top, dk.top);
    }
    // extremo más mar adentro: caseta blanca con tejado azul y escalerilla
    let best = -1, bs = 1e9; for (let q = 0; q < n; q++) { const s = T.sdAt(p[q * 2], p[q * 2 + 1]); if (s < bs) { bs = s; best = q; } }
    let len = 0; for (let q = 0; q < n; q++) len = Math.max(len, Math.hypot(p[q * 2] - mx, p[q * 2 + 1] - mz));
    if (len > 25 && best >= 0) {
      const ex = p[best * 2] * 0.75 + mx * 0.25, ez = p[best * 2 + 1] * 0.75 + mz * 0.25, ang = Math.atan2(ex - mx, ez - mz);
      B.box(ex, dk.top, ez, 3.2, 2.5, 3.2, ang, C.white);
      for (let i = 0; i < 5; i++) B.box(ex, dk.top + 2.5, ez, 3.6 - i * 0.7, 0.18, 3.6 - i * 0.7, ang, i % 2 ? C.white : C.blue);
      B.box(ex + Math.sin(ang) * 1.61, dk.top + 0.1, ez + Math.cos(ang) * 1.61, 0.9, 2.0, 0.03, ang, C.door);
    }
  }
  // 2) paseos marítimos: barandilla del lado del mar
  for (const r of d.roadsBy[k]) {
    if (DRIVABLE.has(r.kind) && r.kind !== 'living_street') continue;
    if (!/footway|pedestrian|path|cycleway|living_street/.test(r.kind)) continue;
    const p = r.p, w = r.width;
    for (let q = 0; q < p.length / 2 - 1; q++) {
      const ax = p[q * 2], az = p[q * 2 + 1], bx = p[q * 2 + 2], bz = p[q * 2 + 3];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (!inChunk(mx, mz)) continue;
      const s0 = T.sdAt(ax, az), s1 = T.sdAt(bx, bz);
      if (s0 < 2 || s1 < 2 || s0 > 28 || s1 > 28 || Math.abs(s0 - s1) > 8) continue;
      const L = Math.hypot(bx - ax, bz - az); if (L < 2) continue;
      // lado del mar: hacia donde baja la distancia a la costa
      const nx = -(bz - az) / L, nz = (bx - ax) / L, side = T.sdAt(mx + nx * 4, mz + nz * 4) < T.sdAt(mx - nx * 4, mz - nz * 4) ? 1 : -1;
      const o = (w / 2 + 0.2) * side;
      B.railing(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, world.groundAt(ax + nx * o, az + nz * o), world.groundAt(bx + nx * o, bz + nz * o));
    }
  }
  // 3) playas: chiringuitos con mesas y sombrillas, y pasarelas de madera hasta la orilla
  const beaches = d.areasBy[k].filter(a => a.cls === 'beach');
  for (const b of beaches) {
    const [a0, b0, a1, b1] = b.bbox;
    const area = (a1 - a0) * (b1 - b0);
    const tries = Math.min(40, Math.ceil(area / 2500));
    let bars = 0, walks = 0;
    for (let t = 0; t < tries; t++) {
      const x = a0 + rnd() * (a1 - a0), z = b0 + rnd() * (b1 - b0);
      if (!inChunk(x, z)) continue;
      const sd = T.sdAt(x, z);
      // gradiente de la distancia a la costa: hacia el agua
      const gx = T.sdAt(x + 2, z) - T.sdAt(x - 2, z), gz = T.sdAt(x, z + 2) - T.sdAt(x, z - 2), gl = Math.hypot(gx, gz) || 1;
      const ux = -gx / gl, uz = -gz / gl, ang = Math.atan2(ux, uz);
      if (sd > 22 && sd < 55 && bars < 1 + area / 60000 && rnd() < 0.5) {
        const y = T.heightAt(x, z);
        if (y < 0.2) continue;
        // chiringuito: caseta de madera, barra, tejado de brezo y terraza
        B.box(x, y, z, 5, 2.7, 3.6, ang, C.wood);
        B.box(x + ux * 1.9, y, z + uz * 1.9, 4.6, 1.05, 0.5, ang, C.woodL); B.box(x + ux * 1.95, y + 1.05, z + uz * 1.95, 4.75, 0.06, 0.68, ang, C.wood);
        B.box(x + ux * 1.8, y + 1.15, z + uz * 1.8, 4.2, 1.15, 0.03, ang, C.dark); // hueco de la barra
        B.box(x, y + 2.7, z, 6.2, 0.25, 4.8, ang, C.straw);
        B.cone(x, y + 2.95, z, 3.6, 0.9, 6, C.straw);
        for (let i = 0; i < 6; i++) {
          const tx = x + ux * (4.5 + (i % 2) * 2.6) + uz * ((i >> 1) - 1) * 2.8, tz = z + uz * (4.5 + (i % 2) * 2.6) - ux * ((i >> 1) - 1) * 2.8, ty = T.heightAt(tx, tz);
          B.box(tx, ty + 0.7, tz, 0.8, 0.04, 0.8, 0, C.table);
          B.box(tx, ty, tz, 0.05, 2.3, 0.05, 0, C.metal);
          B.cone(tx, ty + 2.0, tz, 1.4, 0.45, 8, i % 3 ? C.sail : C.red);
          for (const s of [-1, 1]) { B.box(tx + s * 0.62, ty + 0.42, tz, 0.36, 0.05, 0.36, 0, C.woodL); B.box(tx + s * 0.62, ty, tz, 0.07, 0.42, 0.07, 0, C.metal); }
        }
        bars++;
      } else if (sd > 18 && sd < 45 && walks < 3 && rnd() < 0.6) {
        // pasarela de tablones desde el fondo de la playa hasta cerca del agua
        let px = x, pz = z;
        for (let s = 0; s < 40; s++) {
          const sh = T.sdAt(px, pz); if (sh < 9) break;
          const y = T.heightAt(px, pz); if (y < 0.15) break;
          B.box(px, y - 0.02, pz, 1.6, 0.07, 1.2, ang, s % 2 ? C.wood : C.woodL);
          px += ux * 1.25; pz += uz * 1.25;
        }
        walks++;
      }
    }
  }
  if (!MAT) MAT = pieceMaterial({ local: true, key: 'paseo', dirt: 0.35, dirtTop: 0.4, dust: 0.15, wear: 0.9, side: THREE.DoubleSide });
  const m = B.mesh(MAT);
  if (m) add(m);
}
