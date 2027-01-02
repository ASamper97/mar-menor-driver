// Coches: modelo procedural con pintura metalizada y física de conducción con deslizamiento de neumáticos.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './sky.js';
import { buildTruckMesh } from './truck.js';
import { carModel, carShape, carShader, deepWheel, screenPane, plates, drawPlate, randomPlate, carKit, kitShader, skinPatch } from './carbody.js';
export { randomPlate };

export const CARS = [
  { id: 'calima', name: 'Calima', desc: 'Compacto ágil, ideal para el casco de Cartagena', color: '#8c1613', style: 'hatch', L: 4.05, W: 1.78, belt: 0.98, roof: 1.48, wb: 2.55, power: 0.9, top: 52, drive: 'fwd', mass: 1150 },
  { id: 'salitre', name: 'Salitre', desc: 'Berlina tranquila para la autovía del Mar Menor', color: '#e9e8e3', style: 'sedan', L: 4.7, W: 1.84, belt: 1.0, roof: 1.45, wb: 2.8, power: 1.05, top: 60, drive: 'fwd', mass: 1420 },
  { id: 'levante', name: 'Levante', desc: 'Deportivo de propulsión trasera: derrapa con estilo', color: '#1f437c', style: 'coupe', L: 4.45, W: 1.9, belt: 0.86, roof: 1.27, wb: 2.6, power: 1.55, top: 74, drive: 'rwd', mass: 1380 },
  { id: 'calblanque', name: 'Calblanque', desc: 'Todocamino para pistas y calas de tierra', color: '#4c5b40', style: 'suv', L: 4.55, W: 1.9, belt: 1.15, roof: 1.72, wb: 2.7, power: 1.15, top: 56, drive: 'awd', mass: 1650 },
  { id: 'caldero', name: 'Caldero', desc: 'Furgoneta de reparto: lenta, pesada y muy útil', color: '#d6ae3c', style: 'van', L: 4.9, W: 1.95, belt: 1.15, roof: 2.0, wb: 3.0, power: 0.95, top: 46, drive: 'fwd', mass: 1850 },
  { id: 'flamenco', name: 'Flamenco', desc: 'Descapotable rosa salinas para el paseo de La Manga', color: '#c98294', style: 'cabrio', L: 4.2, W: 1.8, belt: 0.88, roof: 1.25, wb: 2.5, power: 1.25, top: 64, drive: 'rwd', mass: 1200 },
  { id: 'salicornia', name: 'Salicornia', desc: 'Camión de la basura con brazo lateral: nueve metros y mucha paciencia', color: '#1f8a5b', style: 'truck', L: 9, W: 2.5, belt: 1.9, roof: 3.5, wb: 4.9, power: 7, top: 23, brake: 0.72, drive: 'awd', mass: 13000, trasera: 0.42 },
];

// pintura con la lámina del modelo; los faros y pilotos se encienden aparte
export function paintMat(color, style, plate = null) {
  const uH = new THREE.Color(0, 0, 0), uT = new THREE.Color(0, 0, 0);
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.5 });
  const K = carKit(style), lamps = { head: { value: uH }, tail: { value: uT } }; if (K) { kitShader(m, K, lamps, plate); m.envMapIntensity = 0.8; } else carShader(m, style, lamps);
  // objetos con la misma interfaz que los materiales antiguos de faros y pilotos
  const head = { set emissiveIntensity(v) { uH.setRGB(1.0, 0.95, 0.85).multiplyScalar(v * 0.6); }, userData: {} };
  const tail = { set emissiveIntensity(v) { uT.setRGB(1.0, 0.06, 0.04).multiplyScalar(v * 0.8); }, userData: {} };
  return { m, head, tail };
}

// rueda: neumático con flanco y hombros, llanta de cinco radios dobles con aro y buje, y disco de freno al fondo
export function wheelGeo(R, w, seg = 24) {
  const r0 = R * 0.655, v = (r, y) => new THREE.Vector2(r, y * w / 2);
  const tire = new THREE.LatheGeometry([v(r0, -0.86), v(R * 0.8, -1), v(R * 0.955, -0.94), v(R, -0.74), v(R, 0.74), v(R * 0.955, 0.94), v(R * 0.8, 1), v(R * 0.72, 0.97), v(r0, 0.86)], seg).rotateZ(-Math.PI / 2);
  const disc = new THREE.LatheGeometry([v(0.001, 0.36), v(r0 * 0.58, 0.36), v(r0 * 0.6, 0.12), v(r0 * 0.99, 0.12)].reverse(), Math.max(10, seg - 4)).rotateZ(-Math.PI / 2);
  const rim = [new THREE.LatheGeometry([v(r0 * 1.005, 0.86), v(r0 * 0.975, 0.9), v(r0 * 0.93, 0.8), v(r0 * 0.9, 0.12)].reverse(), seg).rotateZ(-Math.PI / 2)];
  const spoke = (a, off) => { // radio en cuña: arranca hundido en el buje y sale hasta el aro
    const g = new THREE.BoxGeometry(0.05, r0 * 0.82, 0.05).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) / (r0 * 0.82) + 0.5, f = p.getX(i) > 0; p.setXYZ(i, w / 2 * (0.62 + 0.2 * k) - (f ? 0 : 0.035), r0 * (0.13 + 0.82 * k), (p.getZ(i) > 0 ? 1 : -1) * r0 * (0.055 - 0.012 * k) * (f ? 0.75 : 1) + off * r0 * (0.075 + 0.085 * k)); }
    g.computeVertexNormals(); return g.rotateX(a);
  };
  for (let i = 0; i < 5; i++) for (const o of [-1, 1]) rim.push(spoke(i / 5 * Math.PI * 2, o));
  rim.push(new THREE.CylinderGeometry(r0 * 0.15, r0 * 0.26, 0.05, 12).rotateZ(-Math.PI / 2).translate(w / 2 * 0.62 - 0.012, 0, 0));
  const flat = rim.map(g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }); disc.deleteAttribute('uv');
  return { tire, rim: mergeGeometries(flat), disc };
}
// Coche suelto y ligero para el tráfico de las misiones: una sola malla con las ruedas dibujadas
const LITE = new Map(), noLamp = { emissiveIntensity: 0, userData: {} };
export function buildLiteCar(spec, color) {
  const g = new THREE.Group(), S = carShape(spec.style), K = carKit(spec.style);
  if (!LITE.has(spec.style)) LITE.set(spec.style, K ? K.near : carModel(spec.style, 1));
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.45, transparent: true }); K ? kitShader(m, K, 'suelto') : carShader(m, spec.style, 'suelto'); m.userData.own = true;
  const body = new THREE.Mesh(LITE.get(spec.style), m); body.castShadow = body.receiveShadow = true; body.renderOrder = -1; g.add(body);
  g.userData = { wheels: [], head: noLamp, tail: noLamp, R: S.R, spec, lite: true };
  return g;
}

// coche conducido con el modelo de Blender: carrocería propia (se abolla) y cuatro ruedas que giran
function buildKitCar(spec, opts, K) {
  const g = new THREE.Group(), pm = paintMat(opts.color || spec.color, spec.style, plateTexture(opts.plate || randomPlate())), wheels = [];
  const body = new THREE.Mesh(K.body.clone(), pm.m); body.castShadow = body.receiveShadow = true; g.add(body);
  if (spec.style === 'van') {
    const t = new THREE.Mesh(skinPatch('van', -0.66, 1.2, 1.4, 0.31), new THREE.MeshStandardMaterial({ map: textTexture('CALDEROS DEL MAR MENOR', '#1a3b6b'), transparent: true, roughness: 0.5, depthWrite: false })); t.renderOrder = 1; g.add(t);
  }
  for (const [sx, i] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(), t = new THREE.Mesh(K.wheel[sx > 0 ? 0 : 1], pm.m); t.castShadow = t.receiveShadow = true;
    t.renderOrder = -1; pivot.position.set(sx * K.via, K.R, K.ejes[i]); spin.add(t); pivot.add(spin); g.add(pivot); wheels.push({ pivot, spin, front: i === 0 });
  }
  const sh = shadowMesh(K); sh.renderOrder = -2; g.add(sh);
  g.userData = { body, wheels, head: pm.head, tail: pm.tail, R: K.R, spec, shadow: sh };
  return g;
}

export function buildCarMesh(spec, opts = {}) {
  if (spec.style === 'truck') return buildTruckMesh(spec, opts);
  const K = carKit(spec.style); if (K) return buildKitCar(spec, opts, K);
  const g = new THREE.Group(), S = carShape(spec.style), pm = paintMat(opts.color || spec.color, spec.style);
  // carrocería, retrovisores, tiradores y accesorios en una sola malla con la lámina del modelo
  const body = new THREE.Mesh(mergeVertices(carModel(spec.style, 2), 1e-4), pm.m);
  body.castShadow = body.receiveShadow = true; g.add(body);
  const pl = new THREE.Mesh(plates(S, 2, true), new THREE.MeshStandardMaterial({ map: plateTexture(opts.plate || randomPlate()), roughness: 0.4 })); g.add(pl);
  if (spec.style === 'van') {
    const f = [-1, 1].map(s => new THREE.PlaneGeometry(1.5, 0.33).rotateY(s * Math.PI / 2).translate(s * (spec.W / 2 + 0.006), 0.8, -0.42));
    g.add(new THREE.Mesh(mergeGeometries(f), new THREE.MeshStandardMaterial({ map: textTexture('CALDEROS DEL MAR MENOR', '#1a3b6b'), transparent: true, roughness: 0.5 })));
  }
  if (S.open) g.add(new THREE.Mesh(screenPane(S), new THREE.MeshStandardMaterial({ color: 0x18221f, roughness: 0.05, transparent: true, opacity: 0.3, side: THREE.DoubleSide })));
  const wheels = [], geo = [deepWheel(S, 1), deepWheel(S, -1)];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * (spec.W / 2 - 0.13), S.R, sz > 0 ? S.axles[0] : S.axles[1]);
    const spin = new THREE.Group(), t = new THREE.Mesh(geo[sx < 0 ? 1 : 0], pm.m); t.castShadow = t.receiveShadow = true; spin.add(t);
    pivot.add(spin); g.add(pivot); wheels.push({ pivot, spin, front: sz > 0 });
  }
  const sh = shadowMesh(S); g.add(sh);
  g.userData = { body, wheels, head: pm.head, tail: pm.tail, R: S.R, spec, shadow: sh };
  return g;
}

let _blob;
function shadowMesh(S) {
  if (!_blob) { // mancha rectangular de bordes difusos
    const n = 64, d = new Uint8Array(n * n * 4), f = (v, a) => { v = Math.min(1, Math.max(0, (1 - Math.abs(v)) / (1 - a))); return v * v * (3 - 2 * v); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[(j * n + i) * 4 + 3] = 255 * f((i + 0.5) / n * 2 - 1, 0.5) * f((j + 0.5) / n * 2 - 1, 0.72);
    const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    _blob = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.62 });
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(S.W + 0.7, S.L + 0.7), _blob);
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; sh.renderOrder = 2; return sh;
}
function plateTexture(txt) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 108; drawPlate(c.getContext('2d'), 512, 108, txt);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t;
}
function textTexture(txt, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = color; let fs = 46; do { x.font = `bold ${fs}px Arial, sans-serif`; fs -= 2; } while (x.measureText(txt).width > 490 && fs > 12); x.textAlign = 'center'; x.fillText(txt, 256, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- física
const GEARS = [3.6, 2.2, 1.55, 1.18, 0.96, 0.8];
export class Vehicle {
  constructor(spec, world) {
    this.spec = spec; this.world = world;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector2(); // vel en (x,z) mundo
    this.heading = 0; this.yawRate = 0; this.steer = 0;
    this.y = 0; this.vy = 0; this.pitch = 0; this.roll = 0; this.pitchV = 0; this.rollV = 0;
    this.gear = 1; this.rpm = 900; this.throttle = 0; this.brake = 0; this.handbrake = false;
    this.slip = 0; this.wheelSpin = 0; this.damage = 0; this.impact = 0; this.inWater = 0; this.surface = 'asphalt';
    this.m = spec.mass; this.L = spec.wb; this.a = spec.wb * 0.47; this.b = spec.wb * 0.53;
    this.Iz = this.m * (spec.L * spec.L + spec.W * spec.W) / 12 * 1.15;
    this.mesh = buildCarMesh(spec, {}); this.mesh.userData.vehicle = this;
    this.light = new THREE.SpotLight(0xfff2dc, 0, 120, 0.42, 1, 1);   // luz de cruce. Un faro real manda casi todo el flujo lejos; aquí se imita con el foco más alto y una caída suave
    this.light.position.set(0, 2.1, spec.L / 2); this.light.target.position.set(0, -0.6, spec.L / 2 + 24);
    this.mesh.add(this.light, this.light.target);
    this.lastSafe = null;
  }
  // abolladura: hunde la chapa alrededor del punto de choque (n apunta del obstáculo hacia el coche)
  dent(px, pz, nx, nz, s) {
    const body = this.mesh.userData.body; if (!body) return;
    const g = body.geometry, pos = g.attributes.position;
    if (!this._orig) { this._orig = pos.array.slice(); const n0 = g.attributes.normal.array.slice(); g.computeVertexNormals(); this._nrm = [n0, g.attributes.normal.array.slice()]; }
    const f = this.forward, r = new THREE.Vector2(-f.y, f.x);
    const dx = px - this.pos.x, dz = pz - this.pos.z;
    // a coordenadas del modelo: +z hacia delante, -x hacia la derecha
    const lx = -(dx * r.x + dz * r.y), lz = dx * f.x + dz * f.y;
    const inx = -(nx * r.x + nz * r.y), inz = nx * f.x + nz * f.y;
    const R = 0.55 + s * 0.5, depth = Math.min(0.2, 0.05 + s * 0.22), O = this._orig, A = pos.array;
    const mat = g.attributes.aMat, plate = [Infinity, Infinity]; // la matrícula va rígida: se hunde lo que su esquina menos hundida
    const push = (i) => { const d = Math.hypot(A[i * 3] - lx, (A[i * 3 + 1] - 0.65) * 0.8, A[i * 3 + 2] - lz); return d > R ? 0 : (1 - d / R) ** 2 * depth; };
    if (mat) for (let i = 0; i < pos.count; i++) if (mat.getX(i) === 18) { const e = O[i * 3 + 2] > 0 ? 0 : 1; plate[e] = Math.min(plate[e], push(i)); }
    for (let i = 0; i < pos.count; i++) {
      const vx = A[i * 3], vy = A[i * 3 + 1], vz = A[i * 3 + 2];
      const d = Math.hypot(vx - lx, (vy - 0.65) * 0.8, vz - lz);
      if (d > R) continue;
      const w = mat && mat.getX(i) === 18 ? plate[O[i * 3 + 2] > 0 ? 0 : 1] : (1 - d / R) ** 2 * depth;
      let nxv = vx + inx * w, nzv = vz + inz * w, nyv = vy - w * 0.25 * (vy > 0.9 ? 1 : 0);
      // tope: la chapa no se hunde más de 30 cm respecto a la forma original
      const ox = O[i * 3], oy = O[i * 3 + 1], oz = O[i * 3 + 2], dd = Math.hypot(nxv - ox, nyv - oy, nzv - oz);
      if (dd > 0.3) { const k = 0.3 / dd; nxv = ox + (nxv - ox) * k; nyv = oy + (nyv - oy) * k; nzv = oz + (nzv - oz) * k; }
      A[i * 3] = nxv; A[i * 3 + 1] = nyv; A[i * 3 + 2] = nzv;
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    // a las normales del modelo se les suma solo lo que cambia el golpe: el resto de la chapa conserva sus reflejos
    { const N = g.attributes.normal.array, [n0, n1] = this._nrm; for (let i = 0; i < N.length; i += 3) { const x = n0[i] + N[i] - n1[i], y = n0[i + 1] + N[i + 1] - n1[i + 1], z = n0[i + 2] + N[i + 2] - n1[i + 2], l = Math.hypot(x, y, z) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; } }
    // un golpe fuerte de frente o de culo rompe el faro o el piloto de ese lado
    if (s > 0.45 && Math.abs(lz) > this.spec.L * 0.35) { const m = lz > 0 ? this.mesh.userData.head : this.mesh.userData.tail; if (m) m.userData.broken = (m.userData.broken || 0) + 1; }
  }
  get speed() { return this.vel.length(); }
  get forward() { return new THREE.Vector2(Math.sin(this.heading), Math.cos(this.heading)); }
  get kmh() { return this.speed * 3.6; }
  place(x, z, heading) {
    this.pos.set(x, 0, z); this.heading = heading; this.vel.set(0, 0); this.yawRate = 0;
    this.y = this.world.groundAt(x, z) + 0.02; this.vy = 0; this.inWater = 0; this.lastSafe = { x, z, heading }; this._resetSusp = true;
  }

  step(dt, input) {
    const sp = this.spec, f = this.forward, r = new THREE.Vector2(-f.y, f.x); // derecha del coche
    let vLong = this.vel.dot(f), vLat = this.vel.dot(r);
    const spd = Math.abs(vLong);
    // superficie
    this.surface = this.world.surfaceAt(this.pos.x, this.pos.z);
    const wet = G.uWet.value;
    let mu = { asphalt: 1.08 - wet * 0.25, dirt: 0.78, sand: 0.58 }[this.surface];
    let roll = { asphalt: 0.012, dirt: 0.03, sand: 0.09 }[this.surface];
    if (sp.style === 'suv' && this.surface !== 'asphalt') { mu += 0.12; roll *= 0.6; }
    // dirección
    const maxSt = 0.62 / (1 + spd / 16);
    const target = input.steer * maxSt;
    this.steer += (target - this.steer) * Math.min(1, dt * (input.steer === 0 ? 9 : 6));
    // eje trasero direccional (camiones de recogida): a poca velocidad gira al revés que el delantero; al correr se queda recto
    this.steerR = sp.trasera ? -this.steer * sp.trasera * THREE.MathUtils.clamp(1.6 - spd / 7, 0, 1) : 0;
    // marcha automática y motor
    const wheelR = this.mesh.userData.R;
    let thr = input.throttle, brk = input.brake;
    const spdAll = this.vel.length();
    if (this.gear !== -1 && vLong < 0.6 && spdAll < 2.5 && brk > 0.1 && thr < 0.05) { this.gear = -1; }
    if (this.gear === -1 && vLong > -0.6 && thr > 0.1 && brk < 0.05) { this.gear = 1; }
    const reverse = this.gear === -1;
    if (reverse) { const t = thr; thr = brk; brk = t; }
    const ratio = reverse ? 3.4 : GEARS[this.gear - 1];
    const final = 3.9;
    const wheelRpm = spd / wheelR * 60 / (2 * Math.PI);
    let rpm = Math.max(850, wheelRpm * ratio * final);
    if (!reverse) {
      if (rpm > 6300 && this.gear < GEARS.length) this.gear++;
      else if (rpm < 2400 && this.gear > 1) this.gear--;
    }
    const torque = (120 + 95 * Math.sin(Math.min(1, rpm / 6800) * Math.PI * 0.9)) * sp.power;
    let Fdrive = thr * torque * ratio * final / wheelR * 0.86;
    if (rpm > 7000) Fdrive *= 0.2;
    if (spd * 3.6 > sp.top * 3.6 && !reverse) Fdrive = 0;
    if (reverse && spd > 8) Fdrive = 0;
    const dir = reverse ? -1 : 1;
    // cargas por eje con transferencia longitudinal
    const g = 9.81, hcg = 0.4;
    const ax = this._ax || 0;
    const Ff = Math.max(0.2, this.m * g * this.b / this.L - this.m * ax * hcg / this.L);
    const Fr = Math.max(0.2, this.m * g * this.a / this.L + this.m * ax * hcg / this.L);
    // fuerzas longitudinales
    const brakeF = brk * this.m * 8.5 * (sp.brake || 1) * mu * Math.sign(vLong) * Math.min(1, spd * 2);
    const hb = input.handbrake;
    const drag = 0.42 * vLong * Math.abs(vLong) + roll * this.m * g * Math.sign(vLong) * Math.min(1, spd);
    // tracción
    const drivenLoad = sp.drive === 'rwd' ? Fr : sp.drive === 'fwd' ? Ff : Ff + Fr;
    const tractionMax = mu * drivenLoad;
    let wheelspin = 0;
    // control de tracción en tracción delantera e integral; la propulsión trasera puede patinar (derrapes)
    if (sp.drive !== 'rwd') Fdrive = Math.sign(Fdrive) * Math.min(Math.abs(Fdrive), tractionMax * 0.98);
    if (Math.abs(Fdrive) > tractionMax) { wheelspin = Math.min(1, (Math.abs(Fdrive) - tractionMax) / tractionMax); Fdrive = Math.sign(Fdrive) * tractionMax * (1 - wheelspin * 0.25); }
    this.wheelSpin = wheelspin;
    let Flong = Fdrive * dir - brakeF - drag;
    if (hb) Flong -= Math.sign(vLong) * Math.min(spd * this.m * 3, mu * Fr * 0.8);
    // fuerzas laterales (ángulos de deriva)
    // ángulos de deriva (válidos también marcha atrás: la fuerza lateral siempre se opone al deslizamiento)
    const vxa = Math.max(Math.abs(vLong), 1.5), sgnx = vLong >= 0 ? 1 : -1;
    const alphaF = Math.atan((vLat + this.yawRate * this.a) / vxa) - this.steer * sgnx;
    const alphaR = Math.atan((vLat - this.yawRate * this.b) / vxa) - this.steerR * sgnx;
    const Cf = 9.5 * Ff, Cr = 10.5 * Fr;
    let FyF = -Cf * alphaF, FyR = -Cr * alphaR;
    const maxF = mu * Ff, maxR = mu * Fr * (hb ? 0.42 : 1) * (sp.drive !== 'fwd' ? 1 - wheelspin * 0.6 : 1);
    const satF = Math.abs(FyF) > maxF, satR = Math.abs(FyR) > maxR;
    FyF = THREE.MathUtils.clamp(FyF, -maxF, maxF); FyR = THREE.MathUtils.clamp(FyR, -maxR, maxR);
    this.slip = Math.max(satR ? Math.min(1, Math.abs(alphaR) * 3) : 0, satF ? Math.min(1, Math.abs(alphaF) * 2) : 0, wheelspin * 0.8, hb && spd > 4 ? 0.8 : 0) * Math.min(1, spd / 6);
    // dinámica
    const cosS = Math.cos(this.steer);
    const fx = Flong - FyF * Math.sin(this.steer);
    const fy = FyF * cosS + FyR;
    const torq = this.a * FyF * cosS - this.b * FyR;
    const accLong = fx / this.m, accLat = fy / this.m;
    this._ax = accLong; this._ay = accLat;
    vLong += (accLong + vLat * this.yawRate) * dt;
    vLat += (accLat - vLong * this.yawRate) * dt;
    this.yawRate += torq / this.Iz * dt;
    // control de estabilidad: acerca el giro al que pide el volante (más suave en los deportivos)
    if (!hb && spd > 3) {
      const want = vLong * (Math.tan(this.steer) - Math.tan(this.steerR)) / this.L;
      const esp = sp.drive === 'rwd' ? 1.2 : 3.2;
      const excess = this.yawRate - want;
      if (Math.abs(this.yawRate) > Math.abs(want) * 1.1) this.yawRate -= excess * Math.min(1, dt * esp);
    }
    // estabilización a baja velocidad
    if (spd < 2 && !thr) { this.yawRate *= 1 - Math.min(1, dt * 6); vLat *= 1 - Math.min(1, dt * 6); }
    if (spd < 0.3 && thr < 0.05 && brk > 0) { vLong = 0; }
    this.yawRate *= 1 - dt * 0.4;
    this.heading -= this.yawRate * dt;
    const f2 = this.forward, r2 = new THREE.Vector2(-f2.y, f2.x);
    this.vel.copy(f2).multiplyScalar(vLong).addScaledVector(r2, vLat);
    // agua: frena y se hunde
    if (this.inWater) { this.vel.multiplyScalar(1 - Math.min(1, dt * 1.6)); this.yawRate *= 0.95; }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt;
    this.rpm += (Math.min(7200, reverse ? rpm : rpm * (1 + wheelspin * 0.5) + (spd < 1 ? thr * 3500 : 0)) - this.rpm) * Math.min(1, dt * 8);
    this.throttle = thr; this.brake = brk; this.handbrake = hb;
    this.vLong = vLong;
  }

  // suspensión: carrocería con altura, cabeceo y balanceo sobre cuatro muelles (uno por rueda).
  // Los bordillos y baches se notan rueda a rueda; frenadas y curvas cargan el peso.
  settle(dt) {
    const sp = this.spec, f = this.forward, r = new THREE.Vector2(-f.y, f.x), W = this.world;
    const hx = sp.wb / 2, hw = sp.W / 2 - 0.2;
    const K = 19.4, C = 2.1, S0 = 9.81 / (4 * K), BUMP = 0.11, Ip = sp.wb * sp.wb / 5, Ir = sp.W * sp.W / 7.5, hcg = 0.45;
    const lo = [hx, hx, -hx, -hx], la = [-hw, hw, -hw, hw]; // del-izq, del-der, tras-izq, tras-der (la > 0: derecha)
    const g = this._g || (this._g = [0, 0, 0, 0]), gp = this._gp || (this._gp = [null, null, null, null]);
    for (let i = 0; i < 4; i++) g[i] = W.groundAt(this.pos.x + f.x * lo[i] + r.x * la[i], this.pos.z + f.y * lo[i] + r.y * la[i]);
    if (this._resetSusp) { this._resetSusp = false; const m = (g[0] + g[1] + g[2] + g[3]) / 4; this.y = m; this.vy = 0; this.pitch = this.roll = this.pitchV = this.rollV = 0; for (let i = 0; i < 4; i++) gp[i] = g[i]; }
    const gv = [0, 0, 0, 0];
    const spd = this.speed;
    for (let i = 0; i < 4; i++) {
      if (gp[i] === null) gp[i] = g[i];
      const step = g[i] - gp[i];
      gv[i] = THREE.MathUtils.clamp(step / Math.max(dt, 1e-3), -2.5, 2.5);
      // golpe contra un escalón (bordillo): la rueda pierde velocidad y la carrocería da un bote
      if (step > 0.07 && step < 0.6 && spd > 1.2) {
        const k = Math.min(1, step / 0.15) * (i < 2 ? 1 : 0.5);
        this.vel.multiplyScalar(1 - Math.min(0.15, k * (0.03 + spd * 0.0028)));
        this.impact = Math.max(this.impact, Math.min(0.9, k * (0.15 + spd / 40)));
        if (spd > 14) this.damage = Math.min(1, this.damage + k * 0.01);
      }
      gp[i] = g[i];
    }
    const ax = this._ax || 0, ay = this._ay || 0;
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    let contact = 0, wasAir = this._air || false;
    for (let s = 0; s < n; s++) {
      let F = 0, Mp = 0, Mr = 0; contact = 0;
      for (let i = 0; i < 4; i++) {
        const yi = this.y + this.pitch * lo[i] + this.roll * la[i];
        const vi = this.vy + this.pitchV * lo[i] + this.rollV * la[i];
        const c = g[i] - yi + S0;
        if (c <= 0) continue;
        contact++;
        let Fi = K * c + C * (gv[i] - vi);
        if (c > S0 + BUMP) Fi += K * 10 * (c - S0 - BUMP) + C * 4 * Math.max(0, gv[i] - vi); // tope de suspensión
        Fi = Math.max(0, Fi);
        F += Fi; Mp += Fi * lo[i]; Mr += Fi * la[i];
      }
      const accY = F - 9.81;
      const accP = (Mp + (contact ? ax * hcg : 0)) / Ip - this.pitchV * (contact ? 0.6 : 0.2);
      const accR = (Mr + (contact ? ay * hcg : 0)) / Ir - this.rollV * (contact ? 0.8 : 0.2);
      if (wasAir && contact && this.vy < -3) this.impact = Math.max(this.impact, Math.min(1, -this.vy / 9));
      wasAir = contact === 0;
      this.vy += accY * h; this.y += this.vy * h;
      this.pitchV += accP * h; this.pitch += this.pitchV * h;
      this.rollV += accR * h; this.roll += this.rollV * h;
    }
    this._air = contact === 0;
    // límites de seguridad (vuelcos no previstos)
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.6, 0.6); this.roll = THREE.MathUtils.clamp(this.roll, -0.5, 0.5);
    const gmax = Math.max(g[0], g[1], g[2], g[3]);
    if (this.y < gmax - 0.5) { this.y = gmax - 0.5; this.vy = Math.max(this.vy, 0); }
    // altura visible de cada rueda respecto a la carrocería
    const wo = this.wOff || (this.wOff = [0, 0, 0, 0]);
    for (let i = 0; i < 4; i++) wo[i] = THREE.MathUtils.clamp(g[i] - (this.y + this.pitch * lo[i] + this.roll * la[i]), -0.14, BUMP);
    // agua
    if (this.y < -0.45) { this.inWater += dt; } else { this.inWater = 0; if (this.speed < 30 && this.surface === 'asphalt') this.lastSafe = { x: this.pos.x, z: this.pos.z, heading: this.heading }; }
    this.pos.y = this.y;
  }

  sync(dt) {
    const m = this.mesh;
    m.position.set(this.pos.x, this.y + (this.inWater ? -Math.min(1.2, this.inWater * 0.8) : 0), this.pos.z);
    m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ';
    m.rotation.y = this.heading; m.rotation.x = -this.pitch; m.rotation.z = -this.roll;
    const R = m.userData.R;
    for (const w of m.userData.wheels) {
      if (w.front) w.pivot.rotation.y = -this.steer; else if (w.trasera) w.pivot.rotation.y = -(this.steerR || 0) * 1.25;
      if (this.wOff) { const i = (w.front ? 0 : 2) + (w.pivot.position.x < 0 ? 1 : 0); w.pivot.position.y = R + this.wOff[i]; }
      const spin = (this.vLong || 0) / R * dt * (this.handbrake && !w.front ? 0 : 1) * (1 + (!w.front && this.wheelSpin ? this.wheelSpin * 2 : 0));
      w.spin.rotation.x += spin;
    }
    const night = G.uNight.value;
    m.userData.head.emissiveIntensity = 0.3 + night * 6;
    m.userData.tail.emissiveIntensity = (this.brake > 0.1 ? 4 : 0.4) + night * 1.5;
    this.light.intensity = this.inWater ? 0 : night * 420;
    m.userData.shadow.material.opacity = 0.35 + night * 0.4;
    m.userData.tick?.();
  }
}
