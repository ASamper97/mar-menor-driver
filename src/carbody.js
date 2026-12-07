// Carrocería procedural de una sola pieza: perfil lateral por estilo, secciones con caída de techo,
// lunas integradas (opacas, sin interior visible) y pasos de rueda.
import * as THREE from 'three';

const PROFILES = {
  // [t desde atrás (0) a delante (1), altura relativa: 'b' = línea de cintura, 'r' = techo]
  hatch: [[0, 'b', 0.9], [0.035, 'b', 1.0], [0.07, 'b', 1.06], [0.17, 'r', 1], [0.56, 'r', 1], [0.73, 'b', 1.02], [0.93, 'b', 0.93], [1, 'b', 0.76]],
  sedan: [[0, 'b', 0.93], [0.05, 'b', 1.0], [0.16, 'b', 1.02], [0.22, 'b', 1.04], [0.35, 'r', 1], [0.6, 'r', 1], [0.74, 'b', 1.02], [0.94, 'b', 0.92], [1, 'b', 0.74]],
  coupe: [[0, 'b', 0.95], [0.06, 'b', 1.0], [0.14, 'b', 1.02], [0.36, 'r', 1], [0.55, 'r', 1], [0.71, 'b', 1.02], [0.94, 'b', 0.9], [1, 'b', 0.72]],
  suv: [[0, 'b', 0.96], [0.02, 'b', 1.04], [0.09, 'r', 0.97], [0.6, 'r', 1], [0.75, 'b', 1.04], [0.94, 'b', 0.94], [1, 'b', 0.78]],
  van: [[0, 'r', 0.97], [0.03, 'r', 1], [0.74, 'r', 1], [0.86, 'b', 1.12], [0.95, 'b', 0.96], [1, 'b', 0.8]],
  cabrio: [[0, 'b', 0.95], [0.06, 'b', 1.0], [0.5, 'b', 1.02], [0.68, 'b', 1.02], [0.94, 'b', 0.9], [1, 'b', 0.72]],
};

function smoothInterp(pts, t) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [t0, y0] = pts[i], [t1, y1] = pts[i + 1];
    if (t <= t1) { const u = (t - t0) / (t1 - t0 || 1), s = u * u * (3 - 2 * u); return y0 + (y1 - y0) * s; }
  }
  return pts[pts.length - 1][1];
}

export function carBody(spec, S = 64) {
  const { L, W, belt, wb } = spec;
  const roof = spec.style === 'cabrio' ? belt + 0.32 : spec.roof;
  const prof = (PROFILES[spec.style] || PROFILES.hatch).map(([t, k, f]) => [t, (k === 'b' ? belt : roof) * f]);
  const R = spec.style === 'suv' || spec.style === 'van' ? 0.37 : 0.33;
  const axles = [wb / 2, -wb / 2];
  const K = 10; // puntos por media sección (S: secciones a lo largo)
  const top = t => smoothInterp(prof, t);
  const beltAt = t => Math.min(top(t), belt * (0.97 + 0.03 * Math.sin(t * Math.PI)));
  const pos = [], tsec = [];
  for (let s = 0; s <= S; s++) {
    const t = s / S, z = -L / 2 + t * L;
    const edge = Math.min(t, 1 - t);
    const w = W / 2 * (0.84 + 0.16 * Math.sin(Math.min(1, edge / 0.15) * Math.PI / 2));
    let yb = 0.25 + (edge < 0.06 ? (0.06 - edge) * 2.2 : 0);
    for (const za of axles) { const d = Math.abs(z - za), r = R + 0.09; if (d < r) yb = Math.max(yb, R + Math.sqrt(r * r - d * d) * 0.96); }
    const yT = top(t), yB = beltAt(t);
    yb = Math.min(yb, yB - 0.2); // el paso de rueda nunca atraviesa el capó
    const ySk = Math.max(yb + 0.08, Math.min(yb + 0.24, yB - 0.12));
    const c = Math.min(1, Math.max(0, (yT - yB) / 0.3));
    const wTop = w * (0.74 + 0.1 * (1 - c));
    const half = [
      [0, yb], [w * 0.8, yb], [w * 0.96, yb + 0.05], [w, ySk], [w, Math.max(ySk + 0.02, yB - 0.1)], [w * 0.985, yB],
      [w * (0.9 + 0.03 * c), yB + 0.015 + 0.02 * c], [wTop + 0.02, yT - 0.06 * c - 0.012], [wTop * 0.72, yT], [0, yT + 0.005],
    ];
    // la sección completa: lado derecho (x negativo es la izquierda del conductor) de abajo arriba y luego el izquierdo de arriba abajo
    const ring = half.map(([x, y]) => [x, y]).concat(half.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
    for (const [x, y] of ring) pos.push(x, y, z);
    tsec.push({ t, yT, yB, c });
  }
  const RING = 2 * K - 2;
  const idx = { paint: [], glass: [], trim: [] };
  // tramo de la cabina y pilar B
  const cab = tsec.filter(q => q.c > 0.5).map(q => q.t);
  const t0 = cab.length ? Math.min(...cab) : 0.36, t1 = cab.length ? Math.max(...cab) : 0.62, tB = (t0 + t1) / 2 + 0.02;
  const slope = (t) => Math.abs(top(Math.min(1, t + 0.01)) - top(Math.max(0, t - 0.01))) / (0.02 * L);
  for (let s = 0; s < S; s++) {
    const tm = (s + 0.5) / S, q = tsec[s], q2 = tsec[s + 1];
    for (let k = 0; k < RING; k++) {
      const a = s * RING + k, b = s * RING + (k + 1) % RING, cc = a + RING, d = b + RING;
      const kk = k < K - 1 ? k : RING - 1 - k; // índice equivalente en la media sección
      let mat = 'paint';
      const cabin = q.c > 0.55 && q2.c > 0.55;
      if (kk === 0 || kk === RING - 1) mat = 'trim';
      if (cabin && tm > t0 + 0.015 && tm < t1 - 0.015 && kk === 6) mat = Math.abs(tm - tB) < 0.012 ? 'trim' : 'glass';
      // parabrisas y luna trasera: la parte alta de las secciones con techo muy inclinado
      if (kk >= 6 && slope(tm) > 0.45 && Math.min(q.yT, q2.yT) > belt + 0.06) mat = 'glass';
      if (spec.style === 'cabrio' && tm > 0.36 && tm < 0.6 && kk >= 7) mat = 'trim'; // habitáculo abierto con cubierta oscura
      idx[mat].push(a, b, cc, b, d, cc);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const all = [...idx.paint, ...idx.glass, ...idx.trim];
  g.setIndex(all);
  g.addGroup(0, idx.paint.length, 0); g.addGroup(idx.paint.length, idx.glass.length, 1); g.addGroup(idx.paint.length + idx.glass.length, idx.trim.length, 2);
  g.computeVertexNormals();
  // comprobar el sentido de las caras con la normal media: si apuntan hacia dentro, se invierten
  const nrm = g.attributes.normal; let out = 0;
  for (let i = 0; i < nrm.count; i++) out += nrm.getX(i) * pos[i * 3] + nrm.getY(i) * (pos[i * 3 + 1] - 0.7) + nrm.getZ(i) * pos[i * 3 + 2] * 0.3;
  if (out < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  // tapas delantera y trasera: vértices propios con normal plana y sentido hacia fuera
  const P = Array.from(g.attributes.position.array), N = Array.from(g.attributes.normal.array), IX = Array.from(g.index.array);
  const nPaint = idx.paint.length;
  const capTris = [];
  for (const [sec, dir] of [[S, 1], [0, -1]]) {
    const base = P.length / 3, cy = (tsec[sec].yT + 0.3) / 2, z = pos[sec * RING * 3 + 2] + dir * 0.004;
    P.push(0, cy, z); N.push(0, 0, dir);
    for (let k = 0; k < RING; k++) { const o = (sec * RING + k) * 3; P.push(pos[o], pos[o + 1], z); N.push(0, 0, dir); }
    for (let k = 0; k < RING; k++) {
      const i1 = base + 1 + k, i2 = base + 1 + (k + 1) % RING;
      // producto vectorial en z para decidir el orden
      const ax = P[i1 * 3], ay = P[i1 * 3 + 1], bx = P[i2 * 3], by = P[i2 * 3 + 1];
      const cz = (ax - 0) * (by - cy) - (ay - cy) * (bx - 0);
      if (cz * dir > 0) capTris.push(base, i1, i2); else capTris.push(base, i2, i1);
    }
  }
  // parabrisas del descapotable: lámina inclinada con dos caras
  const glassTris = [];
  if (spec.style === 'cabrio') {
    const z0 = -L / 2 + 0.62 * L, y0 = belt * 1.02 - 0.01, h = 0.34, back = 0.24;
    const q = [[-W * 0.41, y0, z0], [W * 0.41, y0, z0], [W * 0.37, y0 + h, z0 - back], [-W * 0.37, y0 + h, z0 - back]];
    const n = new THREE.Vector3(0, back, h).normalize();
    for (const sgn of [1, -1]) {
      const base = P.length / 3;
      for (const v of q) { P.push(v[0], v[1], v[2] + sgn * 0.004); N.push(0, n.y * sgn, n.z * sgn); }
      if (sgn > 0) glassTris.push(base, base + 1, base + 2, base, base + 2, base + 3); else glassTris.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  const nGl = idx.glass.length + glassTris.length;
  const out2 = new THREE.BufferGeometry();
  out2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out2.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out2.setIndex([...IX.slice(0, nPaint), ...capTris, ...IX.slice(nPaint, nPaint + idx.glass.length), ...glassTris, ...IX.slice(nPaint + idx.glass.length)]);
  out2.addGroup(0, nPaint + capTris.length, 0); out2.addGroup(nPaint + capTris.length, nGl, 1); out2.addGroup(nPaint + capTris.length + nGl, idx.trim.length, 2);
  g.dispose();
  const frontH = tsec[S].yT, rearH = tsec[0].yT;
  return { geo: out2, R, frontH, rearH, cabinT: [t0, t1] };
}

// separa una geometría con grupos en tres geometrías no indexadas (pintura, cristal, gomas)
export function splitGroups(g) {
  const out = [];
  const ni = g.toNonIndexed();
  for (const gr of g.groups) {
    const part = new THREE.BufferGeometry();
    for (const k of Object.keys(ni.attributes)) {
      const a = ni.attributes[k];
      part.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize));
    }
    out[gr.materialIndex] = part;
  }
  return out;
}
