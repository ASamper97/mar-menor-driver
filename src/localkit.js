// Kit de identidad local (fase 3, cierre): piezas pequeñas y documentadas de cada núcleo, leídas de
// data/localkit.json (tools/localkit.py): fuentes de las plazas, banderas de los ayuntamientos, el C-101 de Los
// Narejos y la Torre Llagostera. Todas comparten dos materiales y se funden por celdas de 1 km (staticmerge.js), así
// que añaden pocas llamadas; se ocultan a más de 1,5 km.
import * as THREE from 'three';
import { Builder } from './seafront.js';
import { mergeClusters } from './staticmerge.js';

const C = (h) => new THREE.Color(h);

function fountain(B, W, x, y, z, r) {
  // pilón redondo de piedra con borde, agua y fuste central con taza (forma genérica: la posición es la de OSM)
  const seg = 16, stone = C('#d8cfbf'), dark = C('#9d968a');
  for (let i = 0; i < seg; i++) {
    const a = (i + 0.5) / seg * Math.PI * 2, L = 2 * r * Math.sin(Math.PI / seg) + 0.05;
    B.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, L, 0.6, 0.4, -a + Math.PI / 2, stone);
    B.box(x + Math.cos(a) * (r + 0.02), y + 0.6, z + Math.sin(a) * (r + 0.02), L + 0.04, 0.1, 0.5, -a + Math.PI / 2, C('#e6dfd2'));
  }
  W.cone(x, y + 0.42, z, r - 0.15, 0.01, seg, C('#4d7f8c'));                     // lámina de agua
  B.cone(x, y, z, 0.35, 1.6, 8, dark);
  B.cone(x, y + 1.45, z, Math.min(1.2, r * 0.45), 0.25, 12, stone);
  W.cone(x, y + 1.7, z, 0.08, 0.9, 6, C('#cfe4ea'));                             // surtidor
}

function flags(B, F, x, y, z, nx, nz) {
  // tres mástiles en el balcón principal, inclinados hacia la calle: España, Región de Murcia y Unión Europea
  const ux = -nz, uz = nx, cols = [['#c60b1e', '#ffc400', '#c60b1e'], ['#9b1b30', '#9b1b30', '#9b1b30'], ['#1f3f99', '#1f3f99', '#1f3f99']];
  for (let k = -1; k <= 1; k++) {
    const bx = x + ux * k * 1.2 + nx * 0.3, bz = z + uz * k * 1.2 + nz * 0.3, by = y + 4.6, L = 3.2, tilt = 0.6;
    const ex = bx + nx * L * Math.sin(tilt), ey = by + L * Math.cos(tilt), ez = bz + nz * L * Math.sin(tilt);
    for (let s = 0; s < 6; s++) { const t = s / 6; B.box(bx + (ex - bx) * t, by + (ey - by) * t, bz + (ez - bz) * t, 0.06, L / 6 + 0.02, 0.06, Math.atan2(nx, nz), C('#d9d9d6')); }
    const c = cols[k + 1];
    // paño colgando del extremo del mástil (1,5 × 1 m), en tres franjas
    for (let j = 0; j < 3; j++) {
      const h = j === 1 && k === -1 ? 0.5 : 0.25, y0 = ey - 0.05 - (j === 0 ? 0 : j === 1 ? 0.25 : (k === -1 ? 0.75 : 0.5)) - h;
      F.box(ex - nx * 0.75, y0, ez - nz * 0.75, 0.03, h, 1.5, Math.atan2(nx, nz), C(c[j]));
    }
  }
}

function c101(B, x, y, z, ang) {
  // CASA C-101 Aviojet: 12,25 m de largo, 10,6 m de envergadura, ala baja recta, cabina en tándem, deriva alta
  const ca = Math.cos(ang), sa = Math.sin(ang), at = (u, v) => [x + u * sa + v * ca, z + u * ca - v * sa];
  const body = C('#d8dcdf'), dark = C('#30363c'), H = y + 3.2;
  B.box(x, y, z, 1.2, 3.0, 1.2, ang, C('#bdb7ab'));                              // pedestal (supuesto)
  for (let i = 0; i < 12; i++) {
    const u = -6.1 + i * 1.02, w = i < 2 ? 0.5 + i * 0.35 : i > 9 ? 1.0 - (i - 9) * 0.25 : 1.25;
    const [px, pz] = at(u, 0); B.box(px, H - w / 2 + 0.2, pz, w, w, 1.05, ang, body);
  }
  const [cx, cz] = at(1.6, 0); B.box(cx, H + 0.55, cz, 0.8, 0.55, 3.2, ang, dark);   // cabina
  for (const sg of [-1, 1]) {                                                      // alas
    for (let k = 0; k < 5; k++) { const [wx, wz] = at(-0.4 - k * 0.04, sg * (0.7 + k * 0.95)); B.box(wx, H - 0.45, wz, 1.0, 0.14, 2.2 - k * 0.2, ang, body); }
    const [tx, tz] = at(-5.3, sg * 1.5); B.box(tx, H + 0.1, tz, 2.0, 0.1, 1.0, ang, body);  // estabilizador
  }
  const [fx, fz] = at(-5.4, 0); B.box(fx, H + 0.4, fz, 0.12, 2.0, 1.6, ang, body);       // deriva
}

function tower(B, x, y, z, w, h) {
  // Torre Llagostera: cinco cuerpos con impostas, huecos en cada cara y remate almenado
  const wall = C('#ead9b4'), trim = C('#c99a5c'), dark = C('#3a3530');
  B.box(x, y - 0.5, z, w, h + 0.5, w, 0, wall);
  for (let k = 1; k <= 5; k++) B.box(x, y + h * k / 5 - 0.2, z, w + 0.25, 0.3, w + 0.25, 0, trim);
  for (let k = 1; k < 5; k++) for (let f = 0; f < 4; f++) {
    const a = f * Math.PI / 2, ox = Math.sin(a) * (w / 2 + 0.02), oz = Math.cos(a) * (w / 2 + 0.02);
    B.box(x + ox, y + h * k / 5 + 0.6, z + oz, 0.9, 1.7, 0.06, a, dark);
  }
  for (let i = 0; i < 4; i++) for (let s = -1; s <= 1; s++) {
    const a = i * Math.PI / 2, ox = Math.sin(a) * (w / 2), oz = Math.cos(a) * (w / 2), px = Math.cos(a) * s * (w / 3), pz = -Math.sin(a) * s * (w / 3);
    B.box(x + ox + px, y + h, z + oz + pz, 0.7, 0.9, 0.35, a, wall);
  }
}

export function buildLocalKit(world, scene) {
  const T = world.T, items = world.d.localkit || [], groups = [];
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const water = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1 });
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  for (const it of items) {
    if (it.t === 'c3') continue;                      // lo usa monuments.js
    const B = new Builder(), Wb = new Builder(), Fb = new Builder(), y = T.heightAt(it.x, it.z);
    if (it.t === 'fuente') fountain(B, Wb, 0, y, 0, it.r);
    else if (it.t === 'banderas') flags(B, Fb, 0, y, 0, it.nx, it.nz);
    else if (it.t === 'avion') c101(B, 0, y, 0, it.ang);
    else if (it.t === 'torre') tower(B, 0, y, 0, it.w, it.h);
    else if (it.t === 'vagoneta') {        // caja de chapa troncocónica sobre bastidor, ruedas y 4 m de vía sobre peana
      const rust = C('#6e4a34'), iron = C('#2e2c2a');
      B.box(0, y, 0, 1.6, 0.4, 4.4, it.ang, C('#a39c90'));
      for (const s of [-0.38, 0.38]) B.box(s, y + 0.4, 0, 0.07, 0.12, 4.2, it.ang, iron);
      for (let i = -9; i <= 9; i += 2) B.box(0, y + 0.38, i * 0.22, 1.2, 0.05, 0.16, it.ang, C('#5a4636'));
      for (const [a, b] of [[-0.4, -0.45], [0.4, -0.45], [-0.4, 0.45], [0.4, 0.45]]) B.cone(a, y + 0.52, b, 0.17, 0.08, 10, iron);
      B.box(0, y + 0.62, 0, 0.9, 0.12, 1.4, it.ang, iron);
      for (let k2 = 0; k2 < 4; k2++) B.box(0, y + 0.74 + k2 * 0.16, 0, 0.9 + k2 * 0.1, 0.16, 1.3 + k2 * 0.1, it.ang, rust);
    }
    else if (it.t === 'banco') {           // banco de listones sobre dos apoyos de hormigón
      const ca = Math.cos(it.ang), sa = Math.sin(it.ang);
      for (const s of [-0.8, 0.8]) B.box(sa * s, y, ca * s, 0.45, 0.42, 0.18, it.ang + Math.PI / 2, C('#b9b4ab'));
      B.box(0, y + 0.42, 0, 0.5, 0.08, 2.0, it.ang, C('#8a6a48'));
    }
    const g = new THREE.Group(); g.position.set(it.x, 0, it.z); g.userData.id = it.t + ':' + it.n;
    for (const [b, m] of [[B, stone], [Wb, water], [Fb, cloth]]) { const mesh = b.mesh(m); if (mesh) { mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); } }
    scene.add(g); groups.push(g);
  }
  return mergeClusters(groups, scene, 1000);
}
