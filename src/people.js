// Peatones: cuerpos articulados (cadera, muslo, espinilla con zapato, brazo y antebrazo), marcha con
// rodillas y codos, ropa de verano, pelo corto o largo, faldas. Pasean por las aceras, giran en las
// esquinas o cruzan la calle (y el tráfico les cede el paso), charlan parados en corrillos o se sientan
// en los bancos reales del mapa. Todo instanciado: unas 14 llamadas de dibujo para cientos de personas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, mulberry } from './sky.js';
import { pointInPoly } from './world.js';
import { BUS_DOOR, BUS_DWELL } from './busstops.js';

const SHIRTS = ['#f4f4f2', '#ffffff', '#1d2a44', '#2f5d8a', '#8fb6d9', '#e1d3b8', '#222222', '#b23a3a', '#3e7a52', '#f2c94c',
  '#e88f6b', '#7d5ba6', '#c0c7cf', '#5aa1a8', '#f2a7b5', '#9bc59d', '#d9534f', '#efe6cf'];
const PANTS = ['#2b3f63', '#1f2b3d', '#c8b99a', '#222222', '#56606b', '#e9e4da', '#6b4f3a', '#3d5a80', '#8a7f6a'];
const SKIRTS = ['#1f2b3d', '#b23a3a', '#e9e4da', '#3e7a52', '#7d5ba6', '#f2c94c', '#2f5d8a'];
const HAIR = ['#1b1512', '#2b1d14', '#4a3222', '#6b4a2b', '#a77b48', '#d6b27a', '#111111', '#8c3b1e'];

function insideBuilding(d, x, z) {
  for (const b of d.buildingsNear(x, z)) if (!b.pass && x >= b.bbox[0] && x <= b.bbox[2] && z >= b.bbox[1] && z <= b.bbox[3] && pointInPoly(x, z, b.p)) return true;
  return false;
}
const vcol = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

// geometrías con el origen en la articulación de la que cuelgan (también las usa el jugador a pie, onfoot.js)
export function geos() {
  const pelvis = vcol(new THREE.CylinderGeometry(0.155, 0.15, 0.2, 10).scale(1, 1, 0.72).translate(0, 0, 0), '#fff');
  const torso = vcol(new THREE.CapsuleGeometry(0.16, 0.3, 2, 8).scale(1.22, 1, 0.74).translate(0, 0.25, 0), '#fff');
  const head = mergeGeometries([
    vcol(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8).translate(0, 0.04, 0), '#fff'),
    vcol(new THREE.SphereGeometry(0.108, 9, 7).scale(0.9, 1.08, 1).translate(0, 0.17, 0.01), '#fff'),
    vcol(new THREE.SphereGeometry(0.022, 6, 4).scale(1, 1.4, 0.8).translate(0, 0.16, 0.115), '#fff'), // nariz
  ]);
  const hairS = vcol(new THREE.SphereGeometry(0.116, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.92, 1.08, 1.02).translate(0, 0.185, -0.008), '#fff');
  const hairL = mergeGeometries([hairS.clone(), vcol(new THREE.CapsuleGeometry(0.095, 0.2, 2, 6).scale(1.05, 1, 0.55).translate(0, 0.07, -0.07), '#fff')]);
  const skirt = vcol(new THREE.CylinderGeometry(0.16, 0.27, 0.46, 9, 1, true).translate(0, -0.2, 0), '#fff');
  const thigh = vcol(new THREE.CapsuleGeometry(0.072, 0.32, 2, 6).translate(0, -0.21, 0), '#fff');
  const shin = mergeGeometries([
    vcol(new THREE.CapsuleGeometry(0.058, 0.34, 2, 6).translate(0, -0.2, 0), '#fff'),
    vcol(new THREE.BoxGeometry(0.1, 0.07, 0.25).translate(0, -0.42, 0.05), '#222'), // zapato
  ]);
  const upper = vcol(new THREE.CapsuleGeometry(0.052, 0.22, 2, 5).translate(0, -0.14, 0), '#fff');
  const fore = mergeGeometries([
    vcol(new THREE.CapsuleGeometry(0.045, 0.2, 2, 5).translate(0, -0.12, 0), '#fff'),
    vcol(new THREE.SphereGeometry(0.05, 6, 4).scale(0.8, 1.1, 0.6).translate(0, -0.29, 0), '#fff'), // mano
  ]);
  return { pelvis, torso, head, hairS, hairL, skirt, thigh, shin, upper, fore };
}

export class People {
  constructor(world, graph, scene, max = 70) {
    this.w = world; this.g = graph; this.max = max; this.list = []; this.rnd = mulberry(77);
    this.elapsed = 0; this.queueAt = 0; this.nextQueue = new WeakMap();
    const G0 = geos();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, vertexColors: true });
    const mk = (geo) => { const m = new THREE.InstancedMesh(geo, mat, max); m.castShadow = true; m.count = 0; m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); scene.add(m); return m; };
    this.parts = {};
    for (const k of ['pelvis', 'torso', 'head', 'hairS', 'hairL', 'skirt']) this.parts[k] = mk(G0[k]);
    for (const k of ['thigh', 'shin', 'upper', 'fore']) { this.parts[k + 'L'] = mk(G0[k]); this.parts[k + 'R'] = mk(G0[k]); }
    // aristas de cada cruce, para seguir andando por otra calle al llegar a la esquina
    this.adj = new Map();
    for (const e of graph.edges) for (const n of [e.a, e.b]) { let l = this.adj.get(n); if (!l) this.adj.set(n, l = []); l.push(e); }
    // pasos de cebra reales para cruzar a mitad de calle
    this.xgrid = new Map();
    (world.d.crossings || []).forEach(([x, z], i) => { const k = Math.floor(x / 20) * 100000 + Math.floor(z / 20); (this.xgrid.get(k) || this.xgrid.set(k, []).get(k)).push([x, z, i]); });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
    // nivel de detalle lejano: tres piezas fijas (piernas, tronco con brazos, cabeza) de ~60 triángulos en total
    const lo = (geo) => { const m = new THREE.InstancedMesh(geo, mat, max); m.castShadow = true; m.count = 0; m.frustumCulled = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); scene.add(m); return m; };
    const wcol = (g) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };
    this.low = {
      legs: lo(wcol(mergeGeometries([new THREE.BoxGeometry(0.13, 0.86, 0.15).translate(-0.085, 0.45, 0), new THREE.BoxGeometry(0.13, 0.86, 0.15).translate(0.085, 0.45, 0)]))),
      body: lo(wcol(mergeGeometries([new THREE.CylinderGeometry(0.17, 0.15, 0.56, 6).translate(0, 1.16, 0), new THREE.BoxGeometry(0.1, 0.55, 0.11).translate(-0.235, 1.12, 0), new THREE.BoxGeometry(0.1, 0.55, 0.11).translate(0.235, 1.12, 0)]))),
      head: lo(wcol(new THREE.SphereGeometry(0.11, 6, 4).translate(0, 1.55, 0))),
    };
    this._fr = new THREE.Frustum(); this._pm = new THREE.Matrix4(); this._sp = new THREE.Sphere();
  }

  newPerson(kid, old) {
    const r = this.rnd;
    const female = r() < 0.5;
    const skin = new THREE.Color().setHSL(0.05 + r() * 0.04, 0.32 + r() * 0.22, 0.28 + r() * 0.44);
    const shirt = new THREE.Color(SHIRTS[Math.floor(r() * SHIRTS.length)]);
    const skirt = female && !kid && r() < 0.35;
    const shorts = !skirt && r() < (kid ? 0.7 : 0.45);
    const pants = new THREE.Color(skirt ? SKIRTS[Math.floor(r() * SKIRTS.length)] : PANTS[Math.floor(r() * PANTS.length)]);
    const sleeves = r() < 0.25; // manga larga
    return {
      skin, shirt, pants, skirt, shorts, fore: sleeves ? shirt : skin, shin: shorts || skirt ? skin : pants,
      hair: new THREE.Color(old ? (r() < 0.6 ? '#c9c4bd' : '#8d8984') : HAIR[Math.floor(r() * HAIR.length)]), long: female && r() < 0.75,
      bald: !female && old && r() < 0.4,
      sc: kid ? 0.58 + r() * 0.16 : (old ? 0.93 : (female ? 0.92 : 0.98) + r() * 0.1), wide: 0.95 + r() * 0.15 + (old ? 0.05 : 0),
      ph: r() * 6.28, phone: !kid && r() < 0.12,
    };
  }

  // busca un banco libre cerca para sentar a alguien
  freeBench(P) {
    const d = this.w.d, [ci, cj] = d.chunkOf(P.x, P.z);
    const taken = new Set(this.list.filter(p => p.bench).map(p => p.bench));
    for (let t = 0; t < 6; t++) {
      const c = this.w.chunks.get(d.key(ci + Math.floor(this.rnd() * 3) - 1, cj + Math.floor(this.rnd() * 3) - 1));
      const bs = c?.knock?.filter(o => o[3] && o[3].type === 'prop' && o[3].k === 2 && o[3].alive);
      if (!bs || !bs.length) continue;
      const b = bs[Math.floor(this.rnd() * bs.length)][3];
      const dd = Math.hypot(b.x - P.x, b.z - P.z);
      if (dd > 40 && dd < 170 && !taken.has(b)) return b;
    }
    return null;
  }

  // fase 4: conductor que sale del coche que se lleva el jugador y huye corriendo; luego se queda parado mirando
  addDriver(x, z, awayX, awayZ) {
    const p = this.newPerson(false, this.rnd() < 0.2);
    Object.assign(p, { mode: 'flee', x, z, h: Math.atan2(awayX, awayZ), sp: 3.4 + this.rnd() * 0.8, ft: 0, dodge: 0 });
    this.list.unshift(p);   // al principio: siempre se dibuja
    return p;
  }

  // fase 6: personaje de misión con ropa fija; pasea despacio por la acera más cercana y no desaparece por distancia
  addNpc(x, z, look) {
    const nr = this.g.nearest(x, z, 1, e => /residential|living|tertiary|secondary|unclassified|pedestrian|service/.test(e.road.kind));
    const p = this.newPerson(false, !!look.old);
    p.shirt = new THREE.Color(look.shirt); p.pants = new THREE.Color(look.pants); p.hair = new THREE.Color(look.hair);
    p.long = !!look.long; p.bald = false; p.skirt = false; p.shorts = !!look.shorts; p.fore = look.sleeves ? p.shirt : p.skin; p.shin = p.shorts ? p.skin : p.pants;
    p.phone = false; p.keep = true; p.look = look;
    if (nr) {
      const side = this.rnd() < 0.5 ? 1 : -1, off = nr.e.road.width / 2 + 1.3, pt = this.g.pointAt(nr.e, nr.s, {});
      let px = pt.x - pt.tz * off * side, pz = pt.z + pt.tx * off * side;
      if (insideBuilding(this.w.d, px, pz)) { px = pt.x + pt.tz * off * side; pz = pt.z - pt.tx * off * side; }
      Object.assign(p, look.walk ? { mode: 'walk', e: nr.e, s: nr.s, dir: this.rnd() < 0.5 ? 1 : -1, side, off, sp: look.old ? 0.6 : 0.85, x: px, z: pz, h: 0, dodge: 0 }
        : { mode: 'idle', x: px, z: pz, h: this.rnd() * 6.28, e: nr.e, s: nr.s, side, off });
    } else Object.assign(p, { mode: 'idle', x, z, h: 0 });
    this.list.unshift(p);
    return p;
  }
  remove(p) { const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1); }

  spawn(P, want) {
    const r = this.rnd;
    // gente sentada en bancos
    if (r() < 0.12) {
      const b = this.freeBench(P);
      if (b) {
        const n = r() < 0.5 ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const old = r() < 0.4, p = this.newPerson(false, old);
          const off = n === 1 ? (r() - 0.5) * 0.8 : (i ? 0.38 : -0.38);
          Object.assign(p, { mode: 'sit', bench: b, x: b.x + Math.cos(b.a) * off, z: b.z - Math.sin(b.a) * off, h: b.a, y0: b.y + 0.05 });
          this.list.push(p);
        }
        return;
      }
    }
    const a = r() * 6.28, rad = 40 + r() * 140;
    const x = P.x + Math.cos(a) * rad, z = P.z + Math.sin(a) * rad;
    const nr = this.g.nearest(x, z, 1, e => /residential|living|tertiary|secondary|primary|unclassified/.test(e.road.kind));
    if (!nr || nr.d > 25) return;
    if (this.w.d.buildingsNear(x, z).length < 6) return;
    const side = r() < 0.5 ? 1 : -1;
    const off0 = nr.e.road.width / 2 + 1.0 + r() * 1.1;
    { const p0 = this.g.pointAt(nr.e, nr.s, {}); if (insideBuilding(this.w.d, p0.x - p0.tz * off0 * side, p0.z + p0.tx * off0 * side)) return; }
    // corrillo parado charlando
    if (r() < 0.14) {
      const n = 2 + Math.floor(r() * 3), p0 = this.g.pointAt(nr.e, nr.s, {});
      const cx = p0.x - p0.tz * off0 * side, cz = p0.z + p0.tx * off0 * side;
      for (let i = 0; i < n && this.list.length < want; i++) {
        const ang = i / n * 6.28 + r() * 0.4, p = this.newPerson(r() < 0.1, r() < 0.2);
        Object.assign(p, { mode: 'idle', x: cx + Math.cos(ang) * 0.55, z: cz + Math.sin(ang) * 0.55, h: Math.atan2(-Math.cos(ang), -Math.sin(ang)), e: nr.e, s: nr.s, side, off: off0 });
        this.list.push(p);
      }
      return;
    }
    // grupos que pasean: 1 a 3 personas, familias con niños, gente mayor despacio
    const group = r() < 0.55 ? 1 : r() < 0.7 ? 2 : 3;
    const dir = r() < 0.5 ? 1 : -1;
    const old = r() < 0.15, sp = old ? 0.75 + r() * 0.2 : 1.1 + r() * 0.45;
    for (let gi = 0; gi < group && this.list.length < want; gi++) {
      const kid = gi > 0 && group === 3 && r() < 0.7;
      const p = this.newPerson(kid, old);
      Object.assign(p, { mode: 'walk', e: nr.e, s: nr.s + gi * 0.9 * dir, dir, side, off: off0 + (gi % 2) * 0.7, sp: kid ? sp * 1.05 : sp, x, z, h: 0, dodge: 0 });
      this.list.push(p);
    }
  }

  zebraNear(x, z, r) {
    const ci = Math.floor(x / 20), cj = Math.floor(z / 20);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of this.xgrid.get((ci + i) * 100000 + cj + j) || []) if (Math.hypot(c[0] - x, c[1] - z) < r) return c;
    return null;
  }
  // al llegar al final de la calle: girar en la esquina o cruzar
  nextEdge(p) {
    const node = p.dir > 0 ? p.e.b : p.e.a;
    const opts = (this.adj.get(node) || []).filter(e => e !== p.e && /residential|living|tertiary|secondary|primary|unclassified|service/.test(e.road.kind));
    if (!opts.length) { p.dir = -p.dir; return; }
    const e2 = opts[Math.floor(this.rnd() * opts.length)];
    const dir2 = e2.a === node ? 1 : -1, s2 = dir2 > 0 ? 0 : e2.len;
    const pt = this.g.pointAt(e2, s2, {}), off = e2.road.width / 2 + 1.0 + this.rnd() * 1.0;
    const near = [1, -1].map(sd => ({ sd, x: pt.x - pt.tz * off * sd, z: pt.z + pt.tx * off * sd }))
      .map(c => ({ ...c, d: Math.hypot(c.x - p.x, c.z - p.z) })).sort((a, b) => a.d - b.d);
    // a veces se cruza al otro lado (por la esquina, como en un paso de cebra)
    // solo cruces cortos y casi perpendiculares (como en un paso de cebra): los cruces en diagonal por el centro del
    // cruce dejaban peatones andando por la calzada
    const cross = this.rnd() < 0.25 && near[1].d < e2.road.width + 5 && near[1].d < near[0].d + e2.road.width + 3;
    const tgt = cross ? near[1] : near[0];
    if (insideBuilding(this.w.d, tgt.x, tgt.z)) { p.dir = -p.dir; return; }
    p.e = e2; p.dir = dir2; p.s = s2 + dir2 * 0.5; p.side = tgt.sd; p.off = off;
    if (tgt.d > 2.5) { p.mode = 'cross'; p.cx0 = p.x; p.cz0 = p.z; p.cx1 = tgt.x; p.cz1 = tgt.z; p.ct = 0; p.cl = tgt.d; }
  }

  // Hasta cuatro paradas cercanas, siempre dentro del cupo de peatones.
  waitAtStops(P, traffic, want, hour) {
    if (!traffic || hour < 6 || hour >= 23.5 || this.list.length >= want) return;
    const occupied = new Set(this.list.filter(p => p.station).map(p => p.station));
    for (const edge of this.g.edgesNear(P.x, P.z, 2)) {
      if (occupied.size >= 4 || this.list.length >= want) break;
      const stops = traffic.busStops.get(edge);
      if (!stops) continue;
      for (const b of stops) {
        const [x, z, a, cover] = b.stop, distance = Math.hypot(x - P.x, z - P.z);
        if (occupied.size >= 4 || occupied.has(b) || distance > 155 || distance < 15 ||
            this.nextQueue.get(b) > this.elapsed) continue;
        const nx = Math.sin(a), nz = Math.cos(a), count = cover === 1 && hour >= 8 && hour < 20 ? 2 : 1;
        for (let i = 0; i < count && this.list.length < want; i++) {
          const side = i ? 0.84 : -0.46;
          const px = x + nx * 0.85 + nz * side, pz = z + nz * 0.85 - nx * side;
          if (insideBuilding(this.w.d, px, pz) || this.w.d.terrain.heightAt(px, pz) < 0.12) continue;
          if (this.list.some(p => Math.hypot(p.x - px, p.z - pz) < 0.65)) continue;
          const p = this.newPerson(false, this.rnd() < 0.22);
          Object.assign(p, { mode: 'waitBus', station: b, x: px, z: pz, startX: px, startZ: pz,
            h: a + 0.35, queue: i, phone: false });
          this.list.push(p);
          occupied.add(b);
        }
      }
    }
  }

  passengerStep(p, dt, traffic, player) {
    const bus = traffic?.cars.find(c => c.served === p.station && c.dwell > 0.85 &&
      c.dwell < BUS_DWELL - 0.9 - p.queue * 1.15 && c.speed === 0 && c.wreck <= 0);
    // Si se cancela la parada, vuelve a la acera. No seguir al autobús cuando arranca.
    let x = p.startX, z = p.startZ;
    p.stepUp = 0;
    if (bus) {
      const fx = Math.sin(bus.heading), fz = Math.cos(bus.heading), right = bus.spec.W / 2 + 0.09;
      const dx = bus.pos.x + fx * BUS_DOOR - fz * right, dz = bus.pos.z + fz * BUS_DOOR + fx * right;
      const distance = Math.hypot(dx - p.x, dz - p.z);
      if (distance < (bus.dwell - 0.86) * 1.4 && distance < 6) {
        x = dx; z = dz;
        p.stepUp = Math.max(0, 1 - distance / 0.6) * 0.36;
        if (distance < 0.12) {
          p.boarded = true;
          this.nextQueue.set(p.station, this.elapsed + 60);
          return 0;
        }
      }
    }
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.03) {
      p.h = lerpAngle(p.h, p.station.stop[2] + 0.35, Math.min(1, dt * 4));
      return 0;
    }
    const f = Math.min(1, dt * 1.45 / d), nx = p.x + dx * f, nz = p.z + dz * f;
    if (insideBuilding(this.w.d, nx, nz) || this.w.d.terrain.heightAt(nx, nz) < 0.12 ||
        Math.hypot(nx - player.pos.x, nz - player.pos.z) < 1.25) return 0;
    p.h = lerpAngle(p.h, Math.atan2(dx, dz), Math.min(1, dt * 10));
    p.x = nx; p.z = nz;
    return 1.45;
  }

  update(dt, player, traffic) {
    const P = player.pos;
    this.list = this.list.filter(p => p.keep || (!p.boarded && Math.hypot(p.x - P.x, p.z - P.z) < 200));
    const hr = (window.__game?.sky.hour ?? 12), late = hr < 7 || hr > 23.5 ? 0.25 : hr < 9 ? 0.6 : 1;
    const want = Math.round(this.max * late * (1 - G.uRain.value * 0.7));
    while (this.list.length > want + 6) this.list.pop();
    this.elapsed += dt;
    if (!this.list.length || this.elapsed >= this.queueAt) {
      this.waitAtStops(P, traffic, want, hr);
      this.queueAt = this.elapsed + 1.5;
    }
    for (let t = 0; t < 10 && this.list.length < want; t++) this.spawn(P, want);
    const pf = player.forward, pspd = player.speed;
    // solo se dibujan los que caen en pantalla; los lejanos, con el modelo simple
    const cam = window.__game?.camera;
    if (cam) { cam.updateMatrixWorld(); this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this._fr.setFromProjectionMatrix(this._pm); }
    const cx = cam ? cam.position.x : P.x, cz = cam ? cam.position.z : P.z;
    let i = 0, li = 0;
    for (const p of this.list) {
      if (i >= this.max) break;
      let moving = 0;
      if (p.mode === 'waitBus') {
        moving = this.passengerStep(p, dt, traffic, player);
        if (p.boarded) continue;
      } else if (p.mode === 'walk') {
        p.s += p.sp * p.dir * dt;
        if (p.s > p.e.len || p.s < 0) { p.s = Math.max(0, Math.min(p.e.len, p.s)); this.nextEdge(p); }
        if (p.mode === 'walk') {
          const pt = this.g.pointAt(p.e, p.s, {});
          let off = p.off * p.side;
          const dx = p.x - P.x, dz = p.z - P.z, along = dx * pf.x + dz * pf.y, lat = dx * -pf.y + dz * pf.x;
          if (pspd > 3 && along > -2 && along < 4 + pspd * 0.8 && Math.abs(lat) < 2.6) p.dodge = Math.min(3, p.dodge + dt * 9);
          else p.dodge = Math.max(0, p.dodge - dt * 0.8);
          off += p.side * p.dodge;
          let nx = pt.x - pt.tz * off, nz = pt.z + pt.tx * off;
          if (insideBuilding(this.w.d, nx, nz)) { const o2 = (p.e.road.width / 2 + 0.6) * p.side; nx = pt.x - pt.tz * o2; nz = pt.z + pt.tx * o2; }
          const th = Math.atan2(nx - p.x, nz - p.z);
          if (Math.hypot(nx - p.x, nz - p.z) > 1e-3) p.h = lerpAngle(p.h, th, Math.min(1, dt * 8));
          p.x = nx; p.z = nz; moving = p.sp;
          // al llegar a un paso de cebra, a veces se cruza al otro lado
          const zc = this.zebraNear(p.x, p.z, p.e.road.width / 2 + 3.5);
          if (zc && zc[2] !== p.lastZ) {
            p.lastZ = zc[2];
            if (this.rnd() < 0.55 && p.dodge < 0.1) {
              const o = p.off * p.side;
              p.mode = 'cross'; p.cx0 = p.x; p.cz0 = p.z; p.cx1 = pt.x + pt.tz * o; p.cz1 = pt.z - pt.tx * o; p.ct = 0; p.cl = Math.max(1, Math.hypot(p.cx1 - p.x, p.cz1 - p.z)); p.side = -p.side;
            }
          }
        }
      } else if (p.mode === 'flee') {
        // corre en línea recta alejándose; si va a meterse en un edificio, gira; a los 6 s se para y mira atrás
        p.ft += dt;
        if (p.ft < 6) {
          let nx = p.x + Math.sin(p.h) * p.sp * dt, nz = p.z + Math.cos(p.h) * p.sp * dt;
          for (let k = 0; k < 6 && insideBuilding(this.w.d, nx + Math.sin(p.h) * 0.8, nz + Math.cos(p.h) * 0.8); k++) { p.h += 0.7; nx = p.x + Math.sin(p.h) * p.sp * dt; nz = p.z + Math.cos(p.h) * p.sp * dt; }
          p.x = nx; p.z = nz; moving = p.sp;
        } else if (p.ft < 6.6) p.h += dt * 4;
      } else if (p.mode === 'follow') {
        // acompaña al jugador: anda (o corre si se queda atrás) hasta quedarse a 1,5 m
        const dx = p.fx - p.x, dz = p.fz - p.z, d = Math.hypot(dx, dz);
        if (d > 1.5) {
          const sp = d > 7 ? 3.2 : 1.5; let h = Math.atan2(dx, dz);
          for (let k = 0; k < 6 && insideBuilding(this.w.d, p.x + Math.sin(h) * 0.7, p.z + Math.cos(h) * 0.7); k++) h += 0.6;
          p.h = lerpAngle(p.h, h, Math.min(1, dt * 8)); p.x += Math.sin(p.h) * sp * dt; p.z += Math.cos(p.h) * sp * dt; moving = sp;
        }
      } else if (p.mode === 'cross') {
        // cruza en línea recta; espera si viene un coche cerca y rápido
        const wait = pspd > 4 && Math.hypot(p.x - P.x, p.z - P.z) < 14 + pspd && p.ct < 0.15;
        if (!wait) p.ct += p.sp * 1.15 * dt / p.cl;
        const t = Math.min(1, p.ct);
        const nx = p.cx0 + (p.cx1 - p.cx0) * t, nz = p.cz0 + (p.cz1 - p.cz0) * t;
        if (!wait) { p.h = lerpAngle(p.h, Math.atan2(p.cx1 - p.cx0, p.cz1 - p.cz0), Math.min(1, dt * 8)); moving = p.sp * 1.15; }
        p.x = nx; p.z = nz;
        if (t >= 1) p.mode = 'walk';
      }
      // nadie se deja atropellar: un salto atrás si el coche llega encima
      if (p.mode !== 'sit' && Math.hypot(p.x - P.x, p.z - P.z) < 2.0 && pspd > 1) {
        const ax = p.x - P.x, az = p.z - P.z, l = Math.hypot(ax, az) || 1; p.x += ax / l * 0.5; p.z += az / l * 0.5;
        if (p.mode === 'walk') { p.side = -p.side; p.dodge = 3; }
      }
      if (cam && !this._fr.intersectsSphere(this._sp.set(this._v.set(p.x, this.w.groundAt(p.x, p.z) + 0.9, p.z), 1.2))) continue;
      if (Math.hypot(p.x - cx, p.z - cz) > 55 && p.mode !== 'sit') this.poseLow(p, li++);
      else this.pose(p, i++, moving);
    }
    for (const k in this.parts) { const m = this.parts[k]; m.count = i; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    for (const k in this.low) { const m = this.low[k]; m.count = li; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }

  poseLow(p, i) {
    const m = this._m, q = this._q, v = this._v, s = this._s;
    q.setFromAxisAngle(this._up || (this._up = new THREE.Vector3(0, 1, 0)), p.h);
    m.compose(v.set(p.x, this.w.groundAt(p.x, p.z), p.z), q, s.set(p.sc * p.wide, p.sc, p.sc * p.wide));
    this.low.legs.setMatrixAt(i, m); this.low.legs.setColorAt(i, p.skirt ? p.skin : p.pants);
    this.low.body.setMatrixAt(i, m); this.low.body.setColorAt(i, p.shirt);
    this.low.head.setMatrixAt(i, m); this.low.head.setColorAt(i, p.skin);
  }

  // coloca cada pieza: la marcha con cadera, rodilla, hombro y codo
  pose(p, i, moving) {
    const m = this._m, q = this._q, e = this._e, v = this._v, s = this._s, PP = this.parts;
    const sc = p.sc, h = p.h, c = Math.cos(h), sn = Math.sin(h);
    const y0 = p.mode === 'sit' ? p.y0 : this.w.groundAt(p.x, p.z) + (p.stepUp || 0);
    const T = G.uTime.value;
    const put = (mesh, lx, ly, lz, rx, color, sx = 1, rz = 0) => {
      e.set(rx, h, rz, 'YXZ'); q.setFromEuler(e);
      v.set(p.x + (lx * c + lz * sn) * sc, y0 + ly * sc, p.z + (-lx * sn + lz * c) * sc);
      s.set(sc * sx, sc, sc * sx); m.compose(v, q, s); mesh.setMatrixAt(i, m); mesh.setColorAt(i, color);
    };
    const hide = (mesh) => { m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); };
    let hipY = 0.92, bob = 0, lean = 0, th = [0, 0], sh = [0, 0], up = [0, 0], fo = [0, 0], hipZ = 0, twist = 0;
    if (p.mode === 'sit') {
      hipY = 0.5; hipZ = -0.12; th = [-1.5, -1.45]; sh = [-0.05, 0.05]; up = [-0.25, -0.2]; fo = [-1.1, -1.0]; lean = -0.05;
    } else if (moving > 0.05) {
      const t = T * moving * 4.4 + p.ph;
      for (let k = 0; k < 2; k++) {
        const tt = t + k * Math.PI;
        th[k] = -Math.sin(tt) * 0.42;
        sh[k] = th[k] + 0.08 + 0.75 * Math.pow(Math.max(0, Math.cos(tt)), 1.6);
        up[k] = Math.sin(tt) * 0.38;
        fo[k] = up[k] - 0.25 - 0.2 * Math.max(0, Math.sin(tt));
      }
      bob = Math.abs(Math.cos(t)) * 0.028; lean = 0.05; twist = Math.sin(t) * 0.06;
    } else {
      const sway = Math.sin(T * 0.9 + p.ph) * 0.03;
      th = [0.02 + sway, -0.02 + sway]; sh = th.slice(); up = [0.05, 0.04]; fo = [-0.15, -0.12]; twist = sway;
      if (p.phone) { up[1] = -0.35; fo[1] = -2.55; }
    }
    const hy = hipY + bob;
    put(PP.pelvis, 0, hy, hipZ, 0, p.skirt ? p.pants : p.pants, p.wide);
    put(PP.torso, 0, hy + 0.08, hipZ, lean, p.shirt, p.wide, 0);
    const shY = hy + 0.08 + 0.46 * Math.cos(lean), shZ = hipZ + 0.46 * Math.sin(lean);
    put(PP.head, 0, shY + 0.07, shZ + 0.02, lean * 0.5, p.skin);
    if (p.bald) { hide(PP.hairS); hide(PP.hairL); }
    else if (p.long) { put(PP.hairL, 0, shY + 0.07, shZ + 0.02, lean * 0.5, p.hair); hide(PP.hairS); }
    else { put(PP.hairS, 0, shY + 0.07, shZ + 0.02, lean * 0.5, p.hair); hide(PP.hairL); }
    if (p.skirt) put(PP.skirt, 0, hy + 0.04, hipZ, 0, p.pants, p.wide); else hide(PP.skirt);
    for (let k = 0; k < 2; k++) {
      const sd = k ? -1 : 1, hx = 0.085 * sd * p.wide;
      put(k ? PP.thighR : PP.thighL, hx, hy - 0.04, hipZ, th[k], p.skirt ? p.skin : p.pants);
      const kneeY = hy - 0.04 - 0.42 * Math.cos(th[k]), kneeZ = hipZ - 0.42 * Math.sin(th[k]);
      put(k ? PP.shinR : PP.shinL, hx, kneeY, kneeZ, sh[k], p.shin);
      const ax = 0.235 * sd * p.wide, ay = shY - 0.03, az = shZ;
      put(k ? PP.upperR : PP.upperL, ax, ay, az, up[k], p.shirt, 1, sd * 0.06);
      const ex = ax + sd * 0.016, ey = ay - 0.28 * Math.cos(up[k]), ez = az - 0.28 * Math.sin(up[k]);
      put(k ? PP.foreR : PP.foreL, ex, ey, ez, fo[k], p.fore, 1, sd * 0.03);
    }
  }

  // para que la IA del tráfico frene ante peatones que cruzan o esquivan
  check(c, fn) { for (const p of this.list) if (p.mode === 'cross' || p.dodge > 0.5) fn(p.x, p.z); }
}

function lerpAngle(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
