// Barcos amarrados: veleros, lanchas y barcas de pesca de casco tradicional en los pantalanes
// (zonas `pier` de OpenStreetMap) y abarloados a los muelles de las dársenas (data/quays.json).
// Cascos construidos por secciones, con obra viva de patente, cubierta clara, cabina o caseta,
// y en los veleros mástil, botavara con la funda de la vela y estays. Cabecean en el agua por sombreador.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, mulberry } from './sky.js';

const col = (geo, c) => {
  geo = geo.index ? geo.toNonIndexed() : geo; if (geo.attributes.uv) geo.deleteAttribute('uv');
  const cc = new THREE.Color(c), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
};
const tube = (a, b, r, s = 5) => {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  return new THREE.CylinderGeometry(r, r, L, s, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// casco de eslora 1 (se escala por instancia): popa en z = -0.5, proa en z = +0.5
function hull(B, D, opts) {
  const { top, band, bottom, deck, transom = 0.82, rake = 0.12, sheer = 0.22 } = opts;
  const S = 16, pos = [], colr = [];
  const sec = (t) => {
    const b = B * (t < 0.55 ? transom + (1 - transom) * Math.sin(t / 0.55 * Math.PI / 2) : Math.cos((t - 0.55) / 0.45 * Math.PI / 2) ** 0.8);
    const z = -0.5 + t + (t > 0.85 ? (t - 0.85) * rake : 0);
    const dk = D * (1 + sheer * Math.pow(Math.max(0, t - 0.3) / 0.7, 2) + 0.06 * (1 - t));
    const keel = -0.07 + 0.09 * Math.pow(t, 3);
    // medio contorno: cubierta, regala, pantoque, quilla
    return [[b, dk, z], [b * 0.98, dk * 0.55, z], [b * 0.82, 0.02, z], [b * 0.35, keel * 0.6 + 0.0, z], [0, keel, z]];
  };
  const secs = []; for (let i = 0; i <= S; i++) secs.push(sec(i / S));
  const cOf = (k, y) => k <= 1 ? (y > secs[0][0][1] * 0.75 ? band : top) : k === 2 ? (y > 0.012 ? top : bottom) : bottom;
  const push = (p, c) => { pos.push(...p); colr.push(c.r, c.g, c.b); };
  for (let i = 0; i < S; i++) for (let k = 0; k < 4; k++) for (const sd of [1, -1]) {
    const a = secs[i][k], b = secs[i + 1][k], c = secs[i + 1][k + 1], d = secs[i][k + 1];
    const P = (q) => [q[0] * sd, q[1], q[2]];
    const cc = new THREE.Color(cOf(k, (a[1] + d[1]) / 2));
    const tri = sd > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    for (const q of tri) push(P(q), cc);
  }
  // espejo de popa
  const s0 = secs[0], tc = new THREE.Color(top);
  for (let k = 0; k < 4; k++) for (const sd of [1, -1]) {
    const a = s0[k], b = s0[k + 1];
    const tri = sd > 0 ? [[0, a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [0, a[1], a[2]], [b[0], b[1], b[2]], [0, b[1], b[2]]] : [[0, a[1], a[2]], [-b[0], b[1], b[2]], [-a[0], a[1], a[2]], [0, a[1], a[2]], [0, b[1], b[2]], [-b[0], b[1], b[2]]];
    for (const q of tri) push(q, k < 2 ? tc : new THREE.Color(bottom));
  }
  // cubierta
  const dc = new THREE.Color(deck);
  for (let i = 0; i < S; i++) {
    const a = secs[i][0], b = secs[i + 1][0];
    for (const q of [[-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]]]) push([q[0], q[1] - 0.004, q[2]], dc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.computeVertexNormals();
  return { g, deckAt: (t) => sec(t)[0][1], beamAt: (t) => sec(t)[0][0] };
}

// modelos de eslora 1; la instancia escala por la eslora real
function models() {
  const out = {};
  // velero de crucero: casco blanco, franja azul, patente roja; mástil a 1,35 esloras
  {
    const h = hull(0.17, 0.1, { top: '#f4f4f1', band: '#1f3d6e', bottom: '#7c1b1b', deck: '#d8d2c4' });
    const dk = h.deckAt(0.5);
    const parts = [h.g,
      col(new THREE.BoxGeometry(0.17, 0.045, 0.3).translate(0, dk + 0.02, -0.02), '#efefec'),
      col(new THREE.BoxGeometry(0.13, 0.03, 0.12).translate(0, dk + 0.05, -0.06), '#2a3440'), // portillos
      col(tube(V(0, dk, 0.08), V(0, dk + 1.3, 0.08), 0.006), '#c9ced3'),
      col(tube(V(0, dk + 0.12, 0.08), V(0, dk + 0.12, -0.36), 0.005), '#c9ced3'),
      col(new THREE.CylinderGeometry(0.018, 0.022, 0.42, 6).rotateX(Math.PI / 2).translate(0, dk + 0.15, -0.14), '#1d4f8a'), // funda de la mayor
      col(tube(V(0, dk + 1.28, 0.08), V(0, h.deckAt(0.98) + 0.01, 0.48), 0.0025, 3), '#9aa0a6'),
      col(tube(V(0, dk + 1.28, 0.08), V(0, h.deckAt(0.02) + 0.02, -0.49), 0.0025, 3), '#9aa0a6'),
      col(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6).translate(0, dk + 0.08, -0.38), '#c9ced3'), // timón de rueda (poste)
    ];
    out.sail = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p));
  }
  // lancha de motor: proa lanzada, parabrisas y bañera
  {
    const h = hull(0.19, 0.11, { top: '#f6f6f3', band: '#f6f6f3', bottom: '#20324d', deck: '#e8e2d4', rake: 0.3, sheer: 0.35 });
    const dk = h.deckAt(0.5);
    out.motor = mergeGeometries([h.g,
      col(new THREE.BoxGeometry(0.28, 0.07, 0.3).translate(0, dk + 0.035, 0.08), '#f2f2ef'),
      col(new THREE.BoxGeometry(0.27, 0.06, 0.02).rotateX(-0.6).translate(0, dk + 0.1, -0.06), '#1c2630'),
      col(new THREE.BoxGeometry(0.3, 0.012, 0.3).translate(0, dk + 0.15, -0.09), '#e9e9e6'), // bimini
      ...[-1, 1].map(s => col(tube(V(s * 0.14, dk + 0.07, -0.2), V(s * 0.14, dk + 0.15, -0.2), 0.004, 3), '#c9ced3')),
      col(new THREE.BoxGeometry(0.06, 0.06, 0.04).translate(0, dk - 0.01, -0.52), '#2a2a2a'), // fueraborda
    ].map(p => p.index ? p.toNonIndexed() : p));
  }
  // barca de pesca tradicional (llaüt): casco de madera pintado, regala de color y caseta a popa
  for (const [k, band] of [['llaut', '#1f6f8b'], ['llaut2', '#2f7a3a']]) {
    const h = hull(0.2, 0.12, { top: '#f2efe6', band, bottom: '#6b1a14', deck: '#a07a52', transom: 0.55, rake: 0.05, sheer: 0.45 });
    const dk = h.deckAt(0.3);
    out[k] = mergeGeometries([h.g,
      col(new THREE.BoxGeometry(0.2, 0.14, 0.16).translate(0, dk + 0.07, -0.22), '#f2efe6'),
      col(new THREE.BoxGeometry(0.21, 0.02, 0.18).translate(0, dk + 0.15, -0.22), band),
      col(new THREE.BoxGeometry(0.205, 0.04, 0.02).translate(0, dk + 0.1, -0.14), '#1c2630'),
      col(tube(V(0, dk + 0.15, -0.22), V(0, dk + 0.42, -0.22), 0.006), '#5a4632'), // palo de luces
      col(new THREE.BoxGeometry(0.11, 0.03, 0.07).translate(0.03, dk + 0.02, 0.12), '#c8bd9c'), // cajas de pescado
    ].map(p => p.index ? p.toNonIndexed() : p));
  }
  return out;
}

export class Marina {
  constructor(d, T, quays, chunk) {
    this.d = d; this.T = T; this.by = new Map();
    const rnd = mulberry(4242), slots = [], grid = new Map();
    this.details = new Map(); // por trozo: cornamusas, tomas de agua y luz, boyas, aparejos de pesca
    const det = (x, z, item) => { const k = d.key(Math.floor((x - d.X0) / chunk), Math.floor((z - d.Z0) / chunk)); let a = this.details.get(k); if (!a) this.details.set(k, a = []); a.push(item); };
    const free = (x, z, r) => { const k = Math.floor(x / 10) + ',' + Math.floor(z / 10); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [ox, oz, orr] of grid.get((Math.floor(x / 10) + i) + ',' + (Math.floor(z / 10) + j)) || []) if (Math.hypot(ox - x, oz - z) < r + orr) return false; return true; };
    const take = (x, z, r) => { const k = Math.floor(x / 10) + ',' + Math.floor(z / 10); (grid.get(k) || grid.set(k, []).get(k)).push([x, z, r]); };
    const piers = d.areas.filter(a => a.cls === 'pier');
    const inPier = (x, z) => piers.some(a => x >= a.bbox[0] - 1 && x <= a.bbox[2] + 1 && z >= a.bbox[1] - 1 && z <= a.bbox[3] + 1 && pip(x, z, a.p));
    const wet = (x, z) => T.sdAt(x, z) < -2.5 && !inPier(x, z);
    const tryBoat = (cx, cz, hx, hz, L, kind, endToPier = -1) => {
      // proa y popa en el agua, sin tocar otro barco
      if (!wet(cx, cz) || !wet(cx + hx * L * 0.5, cz + hz * L * 0.5) || !wet(cx - hx * L * 0.45, cz - hz * L * 0.45)) return;
      const r = L * 0.42; if (!free(cx, cz, r)) return; take(cx, cz, r);
      slots.push([cx, cz, Math.atan2(hx, hz), L, kind]);
      // amarras: dos cabos del extremo que da al pantalán o al muelle y uno al muerto por el otro lado;
      // defensas colgando en los costados
      const e = endToPier, ex2 = cx + hx * L * 0.48 * e, ez2 = cz + hz * L * 0.48 * e, lx = -hz, lz = hx, B = L * 0.17;
      const fy = kind === 'sail' ? 0.1 * L * 0.95 : 0.11 * L;
      for (const sd of [-1, 1]) det(cx, cz, ['line', ex2 + lx * B * 0.6 * sd, fy, ez2 + lz * B * 0.6 * sd, ex2 + hx * 1.1 * e + lx * B * 1.1 * sd, 0.9, ez2 + hz * 1.1 * e + lz * B * 1.1 * sd]);
      const bx = cx - hx * L * 0.5 * e, bz = cz - hz * L * 0.5 * e;
      det(cx, cz, ['line', bx, fy, bz, bx - hx * 3.2 * e, -0.3, bz - hz * 3.2 * e]);
      for (const t of [-0.15, 0.2]) for (const sd of [-1, 1]) det(cx, cz, ['fender', cx + hx * L * t + lx * (B + 0.06) * sd, fy - 0.35, cz + hz * L * t + lz * (B + 0.06) * sd]);
    };
    // pantalanes: barcos de proa o de popa a ambos lados, a 3,5–4,5 m entre sí
    for (const a of piers) {
      const p = a.p, n = p.length / 2; if (n < 4) continue;
      let best = 0, bi = 0; for (let i = 0; i < n - 1; i++) { const l = Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); if (l > best) { best = l; bi = i; } }
      if (best < 12) continue;
      const ex = (p[bi * 2 + 2] - p[bi * 2]) / best, ez = (p[bi * 2 + 3] - p[bi * 2 + 1]) / best, nx = -ez, nz = ex;
      // centro y ancho del pantalán sobre su eje
      let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2]; cz += p[i * 2 + 1]; } cx /= n; cz /= n;
      let w0 = Infinity, w1 = -Infinity, s0 = Infinity, s1 = -Infinity;
      for (let i = 0; i < n; i++) { const dx = p[i * 2] - cx, dz = p[i * 2 + 1] - cz; const w = dx * nx + dz * nz, s = dx * ex + dz * ez; w0 = Math.min(w0, w); w1 = Math.max(w1, w); s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
      if (w1 - w0 > 9) continue;
      // pantalán: cornamusas cada 4 m en ambos bordes y torretas de agua y luz cada 12 m en el eje
      for (let s = s0 + 2; s < s1 - 1; s += 4) for (const side of [-1, 1]) {
        const off = side > 0 ? w1 - 0.18 : w0 + 0.18, x = cx + ex * s + nx * off, z = cz + ez * s + nz * off;
        det(x, z, ['cleat', x, z, Math.atan2(ex, ez)]);
      }
      for (let s = s0 + 6; s < s1 - 3; s += 12) { const x = cx + ex * s, z = cz + ez * s; det(x, z, ['pedestal', x, z, Math.atan2(ex, ez)]); }
      for (const side of [-1, 1]) {
        for (let s = s0 + 3; s < s1 - 2; s += 3.6 + rnd() * 1.0) {
          if (rnd() < 0.12) continue; // algún amarre libre
          const kind = rnd() < 0.45 ? 'sail' : rnd() < 0.7 ? 'motor' : (rnd() < 0.5 ? 'llaut' : 'llaut2');
          const L = kind === 'sail' ? 8 + rnd() * 4 : kind === 'motor' ? 6 + rnd() * 3.5 : 6.5 + rnd() * 3;
          const off = (side > 0 ? w1 : -w0) + 0.7 + L / 2;
          const bx = cx + ex * s + nx * side * off, bz = cz + ez * s + nz * side * off;
          const bow = rnd() < 0.6 ? 1 : -1; // amarre de popa (lo habitual) o de proa
          tryBoat(bx, bz, -nx * side * bow, -nz * side * bow, L, kind, 1);
        }
      }
    }
    // barcas de pesca de popa contra el muelle de las dársenas (amarre mediterráneo)
    for (const l of quays || []) for (let i = 0; i + 3 < l.length; i += 2) {
      const ax = l[i], az = l[i + 1], bx = l[i + 2], bz = l[i + 3], L0 = Math.hypot(bx - ax, bz - az); if (L0 < 6) continue;
      const ex = (bx - ax) / L0, ez = (bz - az) / L0, rx = -ez, rz = ex; // agua a la derecha
      for (let s = 3; s < L0 - 2; s += 3.4 + rnd() * 1.2) {
        if (rnd() < 0.55) continue;
        const kind = rnd() < 0.6 ? (rnd() < 0.5 ? 'llaut' : 'llaut2') : 'motor', L = 6 + rnd() * 3.5;
        const px = ax + ex * s + rx * (L / 2 + 0.6), pz = az + ez * s + rz * (L / 2 + 0.6);
        if (T.shoreAt(px, pz).q < 0.5) continue;
        tryBoat(px, pz, rx, rz, L, kind, -1); // proa hacia el agua, popa al muelle
      }
    }
    // aparejos en el muelle (redes, cajas de pescado, nasas) y boyas de amarre en las dársenas
    for (const l of quays || []) for (let i = 0; i + 3 < l.length; i += 2) {
      const ax = l[i], az = l[i + 1], bx = l[i + 2], bz = l[i + 3], L0 = Math.hypot(bx - ax, bz - az); if (L0 < 8) continue;
      const ex = (bx - ax) / L0, ez = (bz - az) / L0, rx = -ez, rz = ex;
      for (let s = 4; s < L0 - 4; s += 9 + rnd() * 14) {
        const x = ax + ex * s - rx * (2.2 + rnd() * 1.6), z = az + ez * s - rz * (2.2 + rnd() * 1.6);
        if (T.shoreAt(x, z).q < 0.5 || rnd() < 0.45) continue;
        det(x, z, [rnd() < 0.4 ? 'nets' : rnd() < 0.6 ? 'crates' : 'pots', x, z, Math.atan2(ex, ez) + (rnd() - 0.5) * 0.6, rnd()]);
      }
      if (rnd() < 0.35) { const s = rnd() * L0, x = ax + ex * s + rx * (16 + rnd() * 20), z = az + ez * s + rz * (16 + rnd() * 20); if (wet(x, z) && free(x, z, 3)) det(x, z, ['buoy', x, z, rnd()]); }
    }
    for (const sl of slots) {
      const k = d.key(Math.floor((sl[0] - d.X0) / chunk), Math.floor((sl[1] - d.Z0) / chunk));
      let a = this.by.get(k); if (!a) this.by.set(k, a = []); a.push(sl);
    }
    this.count = slots.length;
  }
  has(k) { return this.by.has(k) || this.details.has(k); }

  build(k, add) {
    const list = this.by.get(k);
    if (!this.geos) {
      this.geos = models();
      this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide });
      this.mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = G.uTime;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            // cabeceo y balanceo suaves, con fase propia de cada barco
            float ph = instanceMatrix[3].x*0.37 + instanceMatrix[3].z*0.23;
            transformed.y += sin(uTime*1.1 + ph)*0.004 + transformed.x*sin(uTime*0.8 + ph*1.7)*0.06 + transformed.z*sin(uTime*0.6 + ph)*0.012;`);
      };
      this.mat.customProgramCacheKey = () => 'boat1';
    }
    const obs = this.buildDetails(k, add);
    if (!list) return obs;
    const groups = {};
    for (const [x, z, a, L, kind] of list) (groups[kind] || (groups[kind] = [])).push([x, z, a, L]);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const kind in groups) {
      const arr = groups[kind];
      const im = new THREE.InstancedMesh(this.geos[kind], this.mat, arr.length);
      arr.forEach(([x, z, a, L], i) => { q.setFromAxisAngle(up, a); m.compose(v.set(x, -0.02, z), q, s.set(L, L, L)); im.setMatrixAt(i, m); });
      im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; im.userData.sharedGeo = true; im.userData.smallCaster = true; im.layers.enable(2);
      add(im);
    }
    return obs;
  }

  // detalles del puerto con mallas compartidas e instancias; devuelve obstáculos para la física
  buildDetails(k, add) {
    const list = this.details.get(k), obs = []; if (!list) return obs;
    if (!this.dgeo) {
      const m = (g) => (g.index ? g.toNonIndexed() : g);
      this.dgeo = {
        cleat: mergeGeometries([new THREE.BoxGeometry(0.08, 0.06, 0.32).translate(0, 0.08, 0), new THREE.BoxGeometry(0.07, 0.05, 0.07).translate(0, 0.03, 0)].map(m)),
        pedestal: mergeGeometries([new THREE.BoxGeometry(0.28, 0.9, 0.22).translate(0, 0.45, 0), new THREE.BoxGeometry(0.32, 0.06, 0.26).translate(0, 0.93, 0)].map(m)),
        line: new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
        fender: new THREE.CapsuleGeometry(0.1, 0.38, 2, 8),
        buoy: mergeGeometries([new THREE.SphereGeometry(0.45, 12, 8).scale(1, 0.85, 1), new THREE.CylinderGeometry(0.06, 0.06, 0.4, 5).translate(0, 0.5, 0)].map(m)),
        nets: mergeGeometries([new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.5, 0.9), new THREE.SphereGeometry(0.6, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0.7, 0.2, 0.2)].map(m)),
        crates: mergeGeometries([0, 1, 2, 3, 4].map(i => m(new THREE.BoxGeometry(0.6, 0.22, 0.4).translate((i % 2) * 0.62 - 0.3, Math.floor(i / 2) * 0.23 + 0.11, (i === 4 ? 0.1 : 0))))),
        pots: mergeGeometries([0, 1, 2].map(i => m(new THREE.CylinderGeometry(0.28, 0.33, 0.45, 8, 1, true).translate(i * 0.55 - 0.55, 0.23, (i % 2) * 0.15)))),
      };
      this.dmat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
      this.bmat = this.dmat.clone();
      this.bmat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = G.uTime;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x*0.37 + instanceMatrix[3].z*0.23; transformed.y += sin(uTime*1.3 + ph)*0.07; transformed.x += transformed.y*sin(uTime*0.9+ph)*0.08;');
      };
      this.bmat.customProgramCacheKey = () => 'buoy1';
    }
    const by = {}; for (const it of list) (by[it[0]] || (by[it[0]] = [])).push(it);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const T = this.T, top = (x, z) => Math.max(T.heightAt(x, z), 1.05) + 0.17;
    const COL = { cleat: '#2b2d2f', pedestal: '#e9ecee', fender: ['#f3f3f0', '#1f3f73'], buoy: ['#f2f2ee', '#e8692a', '#e8c63a'], nets: ['#c85a2a', '#2f6e4f', '#2b4f8a'], crates: ['#2f6db5', '#e9ecee', '#c7432f'], pots: ['#1f1f1f', '#5b4630'] };
    const pick = (cc, r) => Array.isArray(cc) ? cc[Math.floor(r * cc.length) % cc.length] : cc;
    for (const kind in by) {
      const arr = by[kind], im = new THREE.InstancedMesh(this.dgeo[kind], kind === 'buoy' ? this.bmat : this.dmat, arr.length);
      arr.forEach((it, i) => {
        if (kind === 'line') {
          const [, x0, y0, z0, x1, y1, z1] = it, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz);
          q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx / L, dy / L, dz / L)); M.compose(v.set(x0, y0, z0), q, s.set(1, 1, L)); c.set('#d8d2bd');
        } else if (kind === 'fender') { M.makeTranslation(it[1], it[2], it[3]); c.set(pick(COL.fender, (it[1] * 7.1) % 1)); }
        else if (kind === 'buoy') { M.makeTranslation(it[1], 0.05, it[2]); c.set(pick(COL.buoy, it[3])); }
        else {
          const [, x, z, a, r = 0.5] = it; q.setFromAxisAngle(up, a);
          M.compose(v.set(x, kind === 'cleat' || kind === 'pedestal' ? Math.max(T.heightAt(x, z), 1.0) + 0.02 : top(x, z) - 0.15, z), q, s.set(1, 1, 1)); c.set(pick(COL[kind], r));
          if (kind === 'nets' || kind === 'crates' || kind === 'pots') obs.push([x, z, kind === 'nets' ? 1.1 : 0.7]);
        }
        im.setMatrixAt(i, M); im.setColorAt(i, c);
      });
      im.computeBoundingSphere(); im.castShadow = kind !== 'line'; im.receiveShadow = true; im.userData.sharedGeo = true; im.userData.smallCaster = true; im.layers.enable(2);
      add(im);
    }
    return obs;
  }
}

function pip(x, z, p) {
  let c = false; const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
