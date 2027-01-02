// Lo que acompaña a una carretera entre pueblos: quitamiedos donde la cuneta cae, hitos de arista cada 50 m y los tendidos eléctricos.
// Las torres y los cables están donde los sitúa OpenStreetMap (data/lineas.json, tools/lineas.py); quitamiedos e hitos se deducen del relieve
// y del tipo de vía, porque el mapa casi no los trae.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './sky.js';
import { onSidewalk } from './sidewalks.js';
import { DRIVABLE } from './data.js';
import { segDist } from './world.js';

const VIAS = /^(motorway|trunk|primary|secondary|tertiary)$/;
let mat = null;

// una sola malla por trozo: posición, normal y color; el amarillo de los captafaros devuelve la luz del camión de noche
function materialVia() {
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNight = G.uNight;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb*step(0.55, vColor.r - vColor.b)*uNight*2.2*smoothstep(90.0, 8.0, length(vViewPosition));');
  };
  mat.customProgramCacheKey = () => 'via1'; return mat;
}

// quitamiedos e hitos de un trozo. Devuelve { malla, choca }
export function arcenes({ roads, near, T, grid, x0, z0, size }) {
  const P = [], N = [], C = [], I = [], choca = [];
  const cara = (a, b, c, d, n, col) => { const v = P.length / 3; for (const q of [a, b, c, d]) { P.push(...q); N.push(...n); C.push(...col); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  const zinc = [0.5, 0.52, 0.53], poste = [0.36, 0.38, 0.39], blanco = [0.78, 0.78, 0.75], negro = [0.03, 0.03, 0.03], ambar = [0.95, 0.42, 0.02], dentro = (x, z) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size;
  const vias = near.filter(r => DRIVABLE.has(r.kind) && !r.tunnel);
  const libre = (x, z, yo, m) => { for (const r of vias) { if (r === yo || x < r.bbox[0] - 12 || x > r.bbox[2] + 12 || z < r.bbox[1] - 12 || z > r.bbox[3] + 12) continue; for (let q = r.p, i = 0; i < q.length - 2; i += 2) if (segDist(x, z, q[i], q[i + 1], q[i + 2], q[i + 3]).d < r.width / 2 + m) return false; } return true; };
  for (const r of roads) {
    if (!VIAS.test(r.kind) || r.unpaved || r.bridge || r.tunnel || r.ring) continue;
    const autovia = r.oneway && /motorway|trunk/.test(r.kind);
    for (const s of [1, -1]) {   // 1 derecha, -1 izquierda
      if (r.oneway && !autovia && s < 0) continue;
      let falta = 2, hito = 25, tira = []; const L = r.p, off = r.width / 2 + 1.15;
      const cierra = () => {
        if (tira.length > 3) for (let i = 0; i < tira.length; i++) {
          const [x, z, nx, nz] = tira[i], y = T.heightAt(x, z), fin = i === 0 || i === tira.length - 1, n = [-nx, 0, -nz];
          if (dentro(x, z)) { const a = 0.07, t = [-nz * a, nx * a], px = x + nx * 0.14, pz = z + nz * 0.14; cara([px - t[0], y - 0.3, pz - t[1]], [px + t[0], y - 0.3, pz + t[1]], [px + t[0], y + 0.72, pz + t[1]], [px - t[0], y + 0.72, pz - t[1]], n, poste); cara([px, y - 0.3, pz], [px + nx * 0.12, y - 0.3, pz + nz * 0.12], [px + nx * 0.12, y + 0.72, pz + nz * 0.12], [px, y + 0.72, pz], [t[0] / a, 0, t[1] / a], poste); }
          if (!i) continue; const [u, w, mx, mz] = tira[i - 1]; if (!dentro((x + u) / 2, (z + w) / 2)) continue;
          const y1 = T.heightAt(u, w), h0 = i === 1 ? -0.35 : 0, h1 = fin ? -0.35 : 0, pf = [[0.44, 0.02], [0.5, -0.06], [0.58, 0.02], [0.66, -0.06], [0.75, 0.02]];   // perfil en doble onda; las puntas se entierran
          for (let j = 0; j < 4; j++) { const [ha, da] = pf[j], [hb, db] = pf[j + 1], k = (db - da) * 9; cara([u + mx * da, y1 + ha + h0, w + mz * da], [x + nx * da, y + ha + h1, z + nz * da], [x + nx * db, y + hb + h1, z + nz * db], [u + mx * db, y1 + hb + h0, w + mz * db], [-nx, k, -nz], zinc); }
          for (const f of [0.25, 0.75]) choca.push([u + (x - u) * f, w + (z - w) * f, 0.9 * 0.3]);
        }
        tira = [];
      };
      for (let i = 0; i < L.length - 2; i += 2) {
        const ax = L[i], az = L[i + 1], ex = L[i + 2] - ax, ez = L[i + 3] - az, l = Math.hypot(ex, ez); if (l < 0.5) continue;
        const nx = -ez / l * s, nz = ex / l * s;
        for (; falta <= l; falta += 4, hito += 4) {
          const k = falta / l, cx = ax + ex * k, cz = az + ez * k, x = cx + nx * off, z = cz + nz * off;
          if (x < x0 - 30 || z < z0 - 30 || x > x0 + size + 30 || z > z0 + size + 30) { cierra(); continue; }
          if ((grid && (onSidewalk(grid, x, z) || onSidewalk(grid, x - nx, z - nz))) || !libre(x, z, r, 1.4) || T.sdAt(x, z) < 3) { cierra(); continue; }
          const y = T.heightAt(cx, cz), cae = y - Math.min(T.heightAt(x + nx * 5, z + nz * 5), T.heightAt(x + nx * 9, z + nz * 9) + 0.6);
          if (cae > 1.25 || (autovia && s < 0)) tira.push([x, z, nx, nz]); else cierra();
          if (hito >= 50) { hito = 0; if (!tira.length && dentro(x, z)) {   // hito de arista: cuña blanca con banda negra y captafaro
            const yy = T.heightAt(x, z), t = [-nz * 0.06, nx * 0.06], g = (a, b, col, e) => { for (const lado of [1, -1]) cara([x - t[0] + nx * e * lado, yy + a, z - t[1] + nz * e * lado], [x + t[0] + nx * e * lado, yy + a, z + t[1] + nz * e * lado], [x + t[0] + nx * e * lado, yy + b, z + t[1] + nz * e * lado], [x - t[0] + nx * e * lado, yy + b, z - t[1] + nz * e * lado], [nx * lado, 0, nz * lado], col); };
            g(-0.2, 1.05, blanco, 0.05); g(0.72, 0.94, negro, 0.056); for (const q of [1, -1]) { const d = [ex / l * 0.075 * q, ez / l * 0.075 * q], w = 0.045; cara([x + d[0] - nx * 0.05, yy - 0.2, z + d[1] - nz * 0.05], [x + d[0] + nx * 0.05, yy - 0.2, z + d[1] + nz * 0.05], [x + d[0] + nx * 0.05, yy + 1.05, z + d[1] + nz * 0.05], [x + d[0] - nx * 0.05, yy + 1.05, z + d[1] - nz * 0.05], [ex / l * q, 0, ez / l * q], blanco);
              const e = [d[0] * 1.08, d[1] * 1.08]; cara([x + e[0] - nx * w, yy + 0.74, z + e[1] - nz * w], [x + e[0] + nx * w, yy + 0.74, z + e[1] + nz * w], [x + e[0] + nx * w, yy + 0.92, z + e[1] + nz * w], [x + e[0] - nx * w, yy + 0.92, z + e[1] - nz * w], [ex / l * q, 0, ez / l * q], ambar); } } }
        }
        falta -= l;
      }
      cierra();
    }
  }
  if (!I.length) return { malla: null, choca };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, materialVia()); m.receiveShadow = true; return { malla: m, choca };
}

// ---------------------------------------------------------------- tendidos
const ALTO = [11, 24, 30, 40, 48], VUELO = [1.5, 3.4, 4.6, 7, 9];   // altura y medio brazo, por tipo
const VISTA = 2600, HILOS = 1300;
function barras(L, g) {   // cada barra, un prisma triangular: [ax, ay, az, bx, by, bz]
  const P = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  for (const [x, y, z, X, Y, Z, k = 1] of L) { a.set(x, y, z); b.set(X, Y, Z); d.subVectors(b, a).normalize(); u.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize().multiplyScalar(g * k); v.crossVectors(d, u);
    const q = [0, 1, 2].map(i => { const t = i * 2.0944; return [u.x * Math.cos(t) + v.x * Math.sin(t), u.y * Math.cos(t) + v.y * Math.sin(t), u.z * Math.cos(t) + v.z * Math.sin(t)]; });
    for (let i = 0; i < 3; i++) { const e = q[i], f = q[(i + 1) % 3], A = [x + e[0], y + e[1], z + e[2]], B = [x + f[0], y + f[1], z + f[2]], D = [X + e[0], Y + e[1], Z + e[2]], E = [X + f[0], Y + f[1], Z + f[2]]; P.push(...A, ...B, ...E, ...A, ...E, ...D); } }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.computeVertexNormals(); return r;
}
// enganche de cada conductor respecto al apoyo: [a lo ancho, alto]; el último es el cable de tierra
function enganches(t, n) {
  const H = ALTO[t], V = VUELO[t]; if (!t) return [[-1.3, H - 0.1], [0, H + 0.5], [1.3, H - 0.1]];
  const y = [0.66, 0.79, 0.92].map(k => H * k - H * 0.035); return [...(n > 3 ? [[-V * 0.8, y[0]], [-V, y[1]], [-V * 0.7, y[2]], [V * 0.8, y[0]], [V, y[1]], [V * 0.7, y[2]]] : [[-V * 0.8, y[0]], [V, y[1]], [-V * 0.7, y[2]]]), [0, H]];
}
function apoyo(t) {
  const H = ALTO[t], V = VUELO[t], L = []; if (!t) { const f = new THREE.CylinderGeometry(0.11, 0.17, H, 7).translate(0, H / 2, 0).toNonIndexed(); f.deleteAttribute('uv'); return mergeGeometries([f, barras([[-1.5, H - 0.35, 0, 1.5, H - 0.35, 0], [0, H - 0.4, 0, 0, H + 0.4, 0]], 0.07)]); }
  const w = y => H * 0.075 * Math.max(0.16, 1 - y / (H * 0.66) * 0.84), n = 9, Y = Array.from({ length: n + 1 }, (_, i) => H * 0.97 * (1 - (1 - i / n) ** 1.25)), E = [[1, 1], [1, -1], [-1, -1], [-1, 1]];   // cuatro montantes y celosía en equis
  for (let i = 0; i < n; i++) { const a = w(Y[i]), b = w(Y[i + 1]); E.forEach(([x, z], j) => { const [X, Z] = E[(j + 1) % 4]; L.push([x * a, Y[i], z * a, x * b, Y[i + 1], z * b, 1.5], [x * a, Y[i], z * a, X * b, Y[i + 1], Z * b, 0.8], [X * a, Y[i], Z * a, x * b, Y[i + 1], z * b, 0.8], [x * b, Y[i + 1], z * b, X * b, Y[i + 1], Z * b, 0.7]); }); }
  L.push([0, H * 0.97, 0, 0, H, 0]); [[0.66, 0.8], [0.79, 1], [0.92, 0.7]].forEach(([k, v]) => { const y = H * k, c = w(y); for (const s of [1, -1]) { for (const z of [c, -c]) L.push([s * c, y, z, s * V * v, y, 0, 1.1], [s * c, y + H * 0.035, z, s * V * v, y, 0, 0.9]); L.push([s * V * v, y, 0, s * V * v, y - H * 0.035, 0, 1.3]); } });   // crucetas con su aislador
  return barras(L, 0.055 + H * 0.0016);
}

export class Tendidos {
  constructor(d, T, scene) {
    const D = d.lineas; this.ok = !!D?.apoyos?.length; if (!this.ok) return; this.T = T; this.scene = scene; this.en = [1e9, 1e9]; const a = D.apoyos, v = D.vanos; this.A = []; this.V = [];
    for (let i = 0; i < a.length; i += 4) { const x = a[i] / 10, z = a[i + 1] / 10; this.A.push({ x, z, t: a[i + 2], g: a[i + 3] * Math.PI / 180, y: T.heightAt(x, z) }); }
    for (let i = 0; i < v.length; i += 3) this.V.push([this.A[v[i]], this.A[v[i + 1]], v[i + 2]]);
    const acero = new THREE.MeshStandardMaterial({ color: 0x8d9496, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }), horm = new THREE.MeshStandardMaterial({ color: 0xa39e94, roughness: 0.9 });
    this.m = ALTO.map((_, t) => { const n = Math.min(260, this.A.filter(q => q.t === t).length); if (!n) return null; const m = new THREE.InstancedMesh(apoyo(t), t ? acero : horm, n); m.frustumCulled = false; m.count = 0; m.name = 'apoyos'; scene.add(m); return m; });
    this.h = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x2b2e30, transparent: true, opacity: 0.55, fog: true })); this.h.frustumCulled = false; this.h.name = 'cables'; scene.add(this.h);
  }
  actualiza(x, z) {
    if (!this.ok || Math.hypot(x - this.en[0], z - this.en[1]) < 180) return; this.en = [x, z]; const M = new THREE.Matrix4(), c = this.m.map(() => 0);
    for (const q of this.A.map(q => [Math.hypot(q.x - x, q.z - z), q]).filter(q => q[0] < VISTA).sort((a, b) => a[0] - b[0])) { const p = q[1], m = this.m[p.t]; if (!m || c[p.t] >= m.instanceMatrix.count) continue; M.makeRotationY(-p.g).setPosition(p.x, p.y - 0.2, p.z); m.setMatrixAt(c[p.t]++, M); }
    this.m.forEach((m, t) => { if (m) { m.count = c[t]; m.visible = c[t] > 0; m.instanceMatrix.needsUpdate = true; } });
    const P = [], K = 12; for (const [a, b, n] of this.V) {
      if (Math.hypot((a.x + b.x) / 2 - x, (a.z + b.z) / 2 - z) > HILOS) continue; const l = Math.hypot(b.x - a.x, b.z - a.z), ea = enganches(a.t, n), eb = enganches(b.t, n), f = l * l / 9000 + 0.2, dx = b.x - a.x, dz = b.z - a.z;   // flecha del cable
      const lado = p => Math.cos(p.g) * -dz + Math.sin(p.g) * dx >= 0 ? 1 : -1, sa = lado(a), sb = lado(b), m = Math.min(ea.length, eb.length);
      for (let i = 0; i < m; i++) { const u = ea[i === m - 1 ? ea.length - 1 : i], w = eb[i === m - 1 ? eb.length - 1 : i], A = [a.x + Math.cos(a.g) * u[0] * sa, a.y + u[1], a.z + Math.sin(a.g) * u[0] * sa], B = [b.x + Math.cos(b.g) * w[0] * sb, b.y + w[1], b.z + Math.sin(b.g) * w[0] * sb]; let q = A;
        for (let k = 1; k <= K; k++) { const s = k / K, r = [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s - 4 * f * s * (1 - s), A[2] + (B[2] - A[2]) * s]; P.push(...q, ...r); q = r; } }
    }
    this.h.geometry.dispose(); this.h.geometry = new THREE.BufferGeometry(); this.h.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); this.h.visible = P.length > 0;
  }
}
