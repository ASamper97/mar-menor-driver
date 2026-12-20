// Fase 4, bloque 4.1: bajarse del coche y andar.
// El jugador a pie usa el mismo cuerpo articulado que los peatones (people.js), con marcha y carrera. Choca con
// edificios, árboles, farolas, coches aparcados, su propio coche y el tráfico; no entra en el agua. El tráfico frena
// ante él. Se sube y se baja con E (o el botón de la pantalla) cerca de su coche y con el coche casi parado.
// Bloque 4.3: si un coche le golpea a más de 9 km/h, cae (sale despedido, rueda por el suelo y se levanta) y pierde salud;
// sin salud, reaparece junto a su coche.
import * as THREE from 'three';
import { geos } from './people.js';
import { circlePoly } from './collide.js';
import { G } from './sky.js';

const WALK = 1.75, RUN = 5.6, R = 0.32;

export class Walker {
  constructor(game) {
    this.g = game; this.on = false;
    this.pos = new THREE.Vector3(); this.forward = new THREE.Vector2(0, 1);
    this.heading = 0; this.speed = 0; this.kmh = 0; this.y = 0; this.vx = 0; this.vz = 0; this.ph = 0; this.moving = 0;
    this.health = 100; this.down = null; this.hitBy = null;
    // aspecto fijo del protagonista: polo azul marino, chinos claros, zapatillas, pelo oscuro
    const G0 = geos();
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, vertexColors: true });
    const C = { skin: mat('#c99a78'), shirt: mat('#1f2f4f'), pants: mat('#cdbf9f'), hair: mat('#2a1d15') };
    this.root = new THREE.Group(); this.root.visible = false; game.scene.add(this.root);
    const part = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; this.root.add(o); return o; };
    this.P = {
      pelvis: part(G0.pelvis, C.pants), torso: part(G0.torso, C.shirt), head: part(G0.head, C.skin), hair: part(G0.hairS, C.hair),
      thighL: part(G0.thigh, C.pants), thighR: part(G0.thigh, C.pants), shinL: part(G0.shin, C.pants), shinR: part(G0.shin, C.pants),
      upperL: part(G0.upper, C.shirt), upperR: part(G0.upper, C.shirt), foreL: part(G0.fore, C.skin), foreR: part(G0.fore, C.skin),
    };
    this._e = new THREE.Euler();
    this.loadModel();
  }
  // bloque 4.4: protagonista modelado en Blender (tools/blender/protagonist.py → assets/models/protagonist.glb) con
  // esqueleto y animaciones de reposo, andar, correr y caído. Si no carga, se queda el cuerpo articulado de antes.
  async loadModel() {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const gl = await new Promise((res, rej) => new GLTFLoader().load('assets/models/protagonist.glb', res, undefined, rej));
      const m = gl.scene;
      m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 0.8; } });
      for (const k in this.P) this.P[k].visible = false;
      this.root.add(m); this.model = m;
      this.mixer = new THREE.AnimationMixer(m); this.acts = {};
      for (const c of gl.animations) { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'idle' ? 1 : 0); this.acts[c.name] = a; }
      this._lastT = performance.now();
    } catch (e) { console.warn('protagonista glTF:', e); }
  }
  // mezcla de animaciones según la velocidad (y «caído» en el suelo)
  animate(dt) {
    const A = this.acts; if (!A?.walk) return;
    const v = this.speed, down = !!this.down;
    const wRun = down ? 0 : Math.max(0, Math.min(1, (v - 2.4) / 1.6)), wWalk = down ? 0 : Math.max(0, Math.min(1, v / 0.6)) * (1 - wRun);
    const wDown = down ? 1 : 0, wIdle = Math.max(0, 1 - wWalk - wRun - wDown);
    const k = 1 - Math.exp(-dt * 10), W = this._w || (this._w = { idle: 1, walk: 0, run: 0, down: 0 });
    for (const [n, t] of [['idle', wIdle], ['walk', wWalk], ['run', wRun], ['down', wDown]]) { W[n] += (t - W[n]) * k; A[n]?.setEffectiveWeight(W[n]); }
    // cadencia acorde con la velocidad: andar ≈ 1,4 m/s y correr ≈ 3,7 m/s a velocidad normal del clip
    A.walk.timeScale = Math.max(0.4, v / 1.4) * (this.moving < 0 ? -1 : 1) * (this.swim ? 0.7 : 1); A.run.timeScale = Math.max(0.6, v / 3.7);
    this.mixer.update(dt);
  }

  // ---------------------------------------------------------------- subir y bajar
  // posición libre junto al coche: puerta del conductor (izquierda), luego derecha y detrás
  exitSpot(car) {
    const f = car.forward, lx = f.y, lz = -f.x, w = car.spec.W / 2 + 0.55;
    const cands = [[-lx * w, -lz * w], [lx * w, lz * w], [-f.x * (car.spec.L / 2 + 0.7), -f.y * (car.spec.L / 2 + 0.7)]];
    for (const [dx, dz] of cands) { const x = car.pos.x + dx, z = car.pos.z + dz; if (this.free(x, z)) return [x, z]; }
    return null;
  }
  exit(car) {
    const s = this.exitSpot(car); if (!s) return false;
    this.on = true; this.root.visible = true; this.down = null; this.root.rotation.set(0, 0, 0);
    this.pos.set(s[0], 0, s[1]); this.heading = car.heading; this.speed = 0; this.vx = this.vz = 0;
    this.forward.set(Math.sin(this.heading), Math.cos(this.heading));
    this.y = this.g.world.groundAt(s[0], s[1]);
    return true;
  }
  enter() { this.on = false; this.root.visible = false; this.speed = 0; this.kmh = 0; this.down = null; }
  // distancia al rectángulo de un coche (x, z, rumbo, largo, ancho)
  boxDist(x, z, h, L, W) {
    const fx = Math.sin(h), fz = Math.cos(h), dx = this.pos.x - x, dz = this.pos.z - z;
    const a = Math.abs(dx * fx + dz * fz) - L / 2, b = Math.abs(dx * fz - dz * fx) - W / 2;
    return Math.hypot(Math.max(0, a), Math.max(0, b));
  }
  nearCar(car) { return this.boxDist(car.pos.x, car.pos.z, car.heading, car.spec.L, car.spec.W) < 1.6; }

  // ---------------------------------------------------------------- colisiones
  free(x, z) {
    const d = this.g.d;
    if (d.terrain.heightAt(x, z) < 0.12) return false;           // agua
    for (const b of d.buildingsNear(x, z)) {
      if (b.pass || b.h < 1.5) continue;
      if (x < b.bbox[0] - R || x > b.bbox[2] + R || z < b.bbox[1] - R || z > b.bbox[3] + R) continue;
      if (circlePoly(x, z, R, b.p)) return false;
    }
    return true;
  }
  // empuja el círculo del jugador fuera de un rectángulo orientado (coches)
  pushBox(cx, cz, fx, fz, L, W) {
    const dx = this.pos.x - cx, dz = this.pos.z - cz, a = dx * fx + dz * fz, b = dx * fz - dz * fx;
    const ha = L / 2 + R, hb = W / 2 + R;
    if (Math.abs(a) >= ha || Math.abs(b) >= hb) return;
    const pa = ha - Math.abs(a), pb = hb - Math.abs(b);
    if (pa < pb) { const s = Math.sign(a) || 1; this.pos.x += fx * pa * s; this.pos.z += fz * pa * s; }
    else { const s = Math.sign(b) || 1; this.pos.x += fz * pb * s; this.pos.z += -fx * pb * s; }
  }
  collide(obstacles) {
    const d = this.g.d, x = this.pos.x, z = this.pos.z;
    for (const b of d.buildingsNear(x, z)) {
      if (b.pass || b.h < 1.5) continue;
      if (this.pos.x < b.bbox[0] - R || this.pos.x > b.bbox[2] + R || this.pos.z < b.bbox[1] - R || this.pos.z > b.bbox[3] + R) continue;
      const c = circlePoly(this.pos.x, this.pos.z, R, b.p);
      if (c) { this.pos.x += c.nx * c.depth; this.pos.z += c.nz * c.depth; }
    }
    for (const o of obstacles) {
      const [px, pz, pr, ref] = o; if (ref && !ref.alive) continue;
      const dx = this.pos.x - px, dz = this.pos.z - pz, dd = Math.hypot(dx, dz), m = R + pr;
      if (dd < m && dd > 1e-4) { this.pos.x += dx / dd * (m - dd); this.pos.z += dz / dd * (m - dd); }
    }
    for (const car of [this.g.player, ...(this.g.leftCars || [])]) this.pushBox(car.pos.x, car.pos.z, car.forward.x, car.forward.y, car.spec.L, car.spec.W);
    for (const c of this.g.traffic.cars) {
      if (Math.abs(c.pos.x - this.pos.x) > 8 || Math.abs(c.pos.z - this.pos.z) > 8) continue;
      const f = c.forward, L = c.spec?.L || 4.2, W = c.spec?.W || 1.8;
      // atropello: el coche llega al cuerpo moviéndose a más de 2,5 m/s (9 km/h)
      if (!this.down && c.speed > 2.5 && this.boxDist(c.pos.x, c.pos.z, c.heading, L, W) < R * 0.6) this.knock(c.speed, f.x, f.y, c);
      this.pushBox(c.pos.x, c.pos.z, f.x, f.y, L, W);
    }
  }
  // caída: sale despedido en la dirección del coche, rueda y se levanta; el coche frena y se queda parado
  knock(v, fx, fz, c) {
    const k = Math.min(1, v / 14);
    this.down = { t: 0, dur: 2.2 + k * 2.2, vx: fx * v * 0.75, vz: fz * v * 0.75, vy: 1.5 + v * 0.18, h: 0, side: Math.random() < 0.5 ? -1 : 1 };
    this.health = Math.max(0, this.health - (8 + v * 4.5));
    if (c) { c.stopT = Math.max(c.stopT || 0, 7); c.speed *= 0.35; }
    this.hitBy = v;
  }
  // sin control mientras está en el suelo
  stepDown(dt, obstacles) {
    const D = this.down; D.t += dt;
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += D.vx * dt; this.pos.z += D.vz * dt;
    D.h += D.vy * dt; D.vy -= 9.8 * dt; if (D.h < 0) { D.h = 0; D.vy = 0; D.vx *= Math.exp(-dt * 5); D.vz *= Math.exp(-dt * 5); }
    if (this.g.d.terrain.heightAt(this.pos.x, this.pos.z) < 0.12) { this.pos.x = ox; this.pos.z = oz; D.vx = D.vz = 0; }
    this.collide(obstacles);
    this.speed = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4); this.kmh = this.speed * 3.6;
    this.y += (this.g.world.groundAt(this.pos.x, this.pos.z) - this.y) * Math.min(1, dt * 14);
    // tumbado de espaldas (con media vuelta si va rodando) y se incorpora en el último 0,7 s
    const up = Math.max(0, (D.t - (D.dur - 0.7)) / 0.7), lie = Math.min(1, D.t / 0.25) * (1 - up);
    this.pose(dt);
    this.root.position.y = this.y + D.h + 0.12 * lie;
    this.root.rotation.set(-Math.PI / 2 * lie, this.heading + (D.h > 0 ? D.t * 6 * D.side : 0), 0, 'YXZ');
    if (D.t >= D.dur) { this.down = null; this.root.rotation.set(0, this.heading, 0); return this.health <= 0 ? 'ko' : 'up'; }
    return null;
  }

  // ---------------------------------------------------------------- paso
  // mover: [adelante, giro, carrera]; adelante relativo a la cámara (W/S), giro con A/D
  step(dt, input, camHeading, obstacles) {
    if (this.down) return this.stepDown(dt, obstacles);
    this.health = Math.min(100, this.health + dt * 1.5);   // se recupera poco a poco
    const run = input.run && !this.swim, want = input.fwd * (this.swim ? WALK * 0.6 : run ? RUN : WALK);
    // A/D giran (como el volante); con movimiento, el cuerpo se orienta hacia donde anda
    this.heading += -input.turn * dt * (run ? 2.0 : 2.6);
    const h = input.fwd < 0 ? this.heading : this.heading;
    const tx = Math.sin(h) * want, tz = Math.cos(h) * want, k = 1 - Math.exp(-dt * 9);
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
    // agua: se cae (desde el muelle o la orilla) y nada; sale por donde el suelo está a menos de 0,9 m sobre el agua
    const nh = this.g.d.terrain.heightAt(this.pos.x, this.pos.z);
    if (!this.swim && nh < 0.12) { this.swim = true; this.fallH = Math.max(0, this.y); this.g.hud.toast(this.fallH > 1.2 ? '¡Al agua desde el muelle!' : 'Al agua', 1.4, true); this.g.audio.thump?.(0.25); }
    else if (this.swim && nh >= 0.12) { if (nh < 0.9) this.swim = false; else { this.pos.x = ox; this.pos.z = oz; this.vx = this.vz = 0; } }
    this.collide(obstacles);
    const d = this.g.d;
    this.pos.x = Math.max(d.X0 + 25, Math.min(d.X1 - 25, this.pos.x)); this.pos.z = Math.max(d.Z0 + 25, Math.min(d.Z1 - 25, this.pos.z));
    this.speed = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4); this.kmh = this.speed * 3.6;
    this.forward.set(Math.sin(this.heading), Math.cos(this.heading));
    const gy = this.swim ? -1.15 : this.g.world.groundAt(this.pos.x, this.pos.z);
    this.y += (gy - this.y) * Math.min(1, dt * (this.swim ? 5 : 14));   // bordillos suaves; caída al agua
    this.moving = Math.min(1.6, this.speed / WALK) * (input.fwd < 0 ? -1 : 1);
    this.ph += dt * Math.abs(this.moving) * (this.speed > 3 ? 5.2 : 4.4);
    this.pose(dt);
  }

  // misma marcha que los peatones, con carrera: zancada y braceo mayores e inclinación hacia delante
  pose(dt = 1 / 60) {
    if (this.model) { this.root.position.set(this.pos.x, this.y, this.pos.z); this.root.rotation.set(0, this.heading, 0); this.animate(dt); return; }
    const P = this.P, e = this._e, m = Math.abs(this.moving), run = this.speed > 3;
    let th = [0, 0], sh = [0, 0], up = [0, 0], fo = [0, 0], bob = 0, lean = 0;
    if (m > 0.05) {
      const amp = run ? 0.75 : 0.42, t = this.ph * Math.sign(this.moving || 1);
      for (let k = 0; k < 2; k++) {
        const tt = t + k * Math.PI;
        th[k] = -Math.sin(tt) * amp;
        sh[k] = th[k] + 0.1 + (run ? 1.25 : 0.75) * Math.pow(Math.max(0, Math.cos(tt)), 1.6);
        up[k] = Math.sin(tt) * (run ? 0.7 : 0.38);
        fo[k] = up[k] - (run ? 1.3 : 0.25) - 0.2 * Math.max(0, Math.sin(tt));
      }
      bob = Math.abs(Math.cos(t)) * (run ? 0.06 : 0.028); lean = run ? 0.2 : 0.05;
    } else {
      const sway = Math.sin(G.uTime.value * 0.9) * 0.03;
      th = [0.02 + sway, -0.02 + sway]; sh = th.slice(); up = [0.05, 0.04]; fo = [-0.15, -0.12];
    }
    this.root.position.set(this.pos.x, this.y, this.pos.z); this.root.rotation.set(0, this.heading, 0);
    const put = (o, x, y, z, rx, rz = 0) => { o.position.set(x, y, z); e.set(rx, 0, rz, 'YXZ'); o.rotation.copy(e); };
    const hy = 0.92 + bob;
    put(P.pelvis, 0, hy, 0, 0); put(P.torso, 0, hy + 0.08, 0, lean);
    const shY = hy + 0.08 + 0.46 * Math.cos(lean), shZ = 0.46 * Math.sin(lean);
    put(P.head, 0, shY + 0.07, shZ + 0.02, lean * 0.5); put(P.hair, 0, shY + 0.07, shZ + 0.02, lean * 0.5);
    for (let k = 0; k < 2; k++) {
      const sd = k ? -1 : 1, hx = 0.085 * sd;
      put(k ? P.thighR : P.thighL, hx, hy - 0.04, 0, th[k]);
      put(k ? P.shinR : P.shinL, hx, hy - 0.04 - 0.42 * Math.cos(th[k]), -0.42 * Math.sin(th[k]), sh[k]);
      const ax = 0.235 * sd, ay = shY - 0.03, az = shZ;
      put(k ? P.upperR : P.upperL, ax, ay, az, up[k], sd * 0.06);
      put(k ? P.foreR : P.foreL, ax + sd * 0.016, ay - 0.28 * Math.cos(up[k]), az - 0.28 * Math.sin(up[k]), fo[k], sd * 0.03);
    }
  }
}
