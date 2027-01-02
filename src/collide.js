// Colisiones del coche con edificios, árboles, farolas y otros vehículos (círculos contra polígonos).
import * as THREE from 'three';
import { pointInPoly } from './world.js';

const tmp = new THREE.Vector2();

function circlePoly(cx, cz, r, p) {
  // devuelve {nx, nz, depth} o null
  let best = Infinity, bx = 0, bz = 0;
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = p[i * 2], az = p[i * 2 + 1], ex = p[j * 2] - ax, ez = p[j * 2 + 1] - az;
    const L2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((cx - ax) * ex + (cz - az) * ez) / L2));
    const qx = ax + ex * t, qz = az + ez * t, d2 = (cx - qx) ** 2 + (cz - qz) ** 2;
    if (d2 < best) { best = d2; bx = qx; bz = qz; }
  }
  const inside = pointInPoly(cx, cz, p);
  const d = Math.sqrt(best);
  if (!inside && d >= r) return null;
  let nx = (cx - bx) / (d || 1), nz = (cz - bz) / (d || 1);
  if (inside) { nx = -nx; nz = -nz; }
  return { nx, nz, depth: inside ? d + r : r - d };
}

export function collideCar(car, world, extraCircles = [], debris = null) {
  const sp = car.spec, f = car.forward;
  const rad = sp.W / 2 + 0.05;
  const e0 = sp.L / 2 - rad, offs = sp.L > 6 ? [e0, e0 / 2, 0, -e0 / 2, -e0] : [e0, 0, -e0];
  let hit = 0;
  for (const o of offs) {
    const cx = car.pos.x + f.x * o, cz = car.pos.z + f.y * o;
    // edificios
    const list = world.d.buildingsNear(cx, cz);
    for (const b of list) {
      if (cx < b.bbox[0] - rad || cx > b.bbox[2] + rad || cz < b.bbox[1] - rad || cz > b.bbox[3] + rad) continue;
      if (b.h < 1.5) continue;
      const c = circlePoly(cx, cz, rad, b.p);
      if (c) hit = Math.max(hit, resolve(car, c.nx, c.nz, c.depth, 0.25, o, cx - c.nx * rad, cz - c.nz * rad));
    }
    // árboles, farolas y otros obstáculos puntuales
    for (const ob of extraCircles) {
      const [px, pz, pr, ref] = ob;
      if (ref && !ref.alive) continue;
      const dx = cx - px, dz = cz - pz, d = Math.hypot(dx, dz);
      if (d < rad + pr && d > 1e-3) {
        // objetos ligeros (señales, papeleras, bancos): salen volando si vas lanzado
        if (ref && debris && car.speed > (car.spec.L > 6 ? 0.4 : 2.2)) { hit = Math.max(hit, debris.knock(ref, car)); continue; }   // a un camión no lo para un cubo ni una señal, ni maniobrando
        hit = Math.max(hit, resolve(car, dx / d, dz / d, rad + pr - d, 0.3, o, cx - dx / d * rad, cz - dz / d * rad));
      }
    }
  }
  // límites del mapa
  const d = world.d;
  if (car.pos.x < d.X0 + 20) hit = Math.max(hit, resolve(car, 1, 0, d.X0 + 20 - car.pos.x, 0.2, 0));
  if (car.pos.x > d.X1 - 20) hit = Math.max(hit, resolve(car, -1, 0, car.pos.x - d.X1 + 20, 0.2, 0));
  if (car.pos.z < d.Z0 + 20) hit = Math.max(hit, resolve(car, 0, 1, d.Z0 + 20 - car.pos.z, 0.2, 0));
  if (car.pos.z > d.Z1 - 20) hit = Math.max(hit, resolve(car, 0, -1, car.pos.z - d.Z1 + 20, 0.2, 0));
  return hit;
}

function resolve(car, nx, nz, depth, e, lever, px, pz) {
  car.pos.x += nx * depth; car.pos.z += nz * depth;
  const vn = car.vel.x * nx + car.vel.y * nz;
  if (vn >= 0) return 0;
  car.vel.x -= (1 + e) * vn * nx; car.vel.y -= (1 + e) * vn * nz;
  // rozamiento tangencial y giro por el golpe
  car.vel.multiplyScalar(car.spec.L > 6 ? 0.985 : 0.92); // el camión toca con más puntos a la vez
  const f = car.forward;
  const cross = f.x * nz - f.y * nx;
  car.yawRate += cross * vn * 0.08 * Math.sign(lever || 1) * (lever ? 1 : 0.3);
  const impact = Math.min(1, -vn / 14);
  car.damage = Math.min(1, car.damage + impact * (car.spec.L > 6 ? 0.035 : 0.08)); // un camión encaja mejor los golpes
  if (impact > 0.07 && px !== undefined && car.dent) car.dent(px, pz, nx, nz, impact);
  return impact;
}

// choque entre dos coches como círculos con impulso
export function collideBodies(a, b) {
  const ra = a.spec.W * 0.55 + 0.4, rb = b.spec.W * 0.55 + 0.4;
  const fa = a.forward, fb = b.forward;
  let hit = 0;
  for (const oa of [a.spec.L * 0.28, -a.spec.L * 0.28]) for (const ob of [b.spec.L * 0.28, -b.spec.L * 0.28]) {
    const ax = a.pos.x + fa.x * oa, az = a.pos.z + fa.y * oa, bx = b.pos.x + fb.x * ob, bz = b.pos.z + fb.y * ob;
    const dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz), m = ra * 0.75 + rb * 0.75;
    if (d >= m || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d, pen = m - d;
    const wa = b.m / (a.m + b.m), wb = a.m / (a.m + b.m);
    a.pos.x += nx * pen * wa; a.pos.z += nz * pen * wa; b.pos.x -= nx * pen * wb; b.pos.z -= nz * pen * wb;
    const rv = (a.vel.x - b.vel.x) * nx + (a.vel.y - b.vel.y) * nz;
    if (rv < 0) {
      const j = -(1.3) * rv / (1 / a.m + 1 / b.m);
      a.vel.x += j / a.m * nx; a.vel.y += j / a.m * nz; b.vel.x -= j / b.m * nx; b.vel.y -= j / b.m * nz;
      a.yawRate += (Math.random() - 0.5) * rv * 0.05; b.yawRate += (Math.random() - 0.5) * rv * 0.05;
      const im = Math.min(1, -rv / 14);
      hit = Math.max(hit, im);
      // abolladuras en los dos coches, en el punto de contacto
      if (im > 0.07) { const cx = (ax + bx) / 2, cz = (az + bz) / 2; a.dent?.(cx, cz, nx, nz, im); b.dent?.(cx, cz, -nx, -nz, im); }
    }
  }
  return hit;
}
