// Grafo de calles, GPS (A*), tráfico con IA, semáforos y peatones.
import * as THREE from 'three';
import { DRIVABLE, carril } from './data.js';
import { CARS, buildCarMesh, buildLiteCar } from './car.js';
import { Fleet, KINDS } from './fleet.js';
import { skinPatch } from './carbody.js';
import { makeTrafficLightGeos, trafficLightMaterial } from './props.js';
import { G, mulberry } from './sky.js';
import { segDist, pointInPoly } from './world.js';

function insideBuilding(d, x, z) {
  for (const b of d.buildingsNear(x, z)) if (!b.pass && x >= b.bbox[0] && x <= b.bbox[2] && z >= b.bbox[1] && z <= b.bbox[3] && pointInPoly(x, z, b.p)) return true;
  return false;
}
import { collideBodies } from './collide.js';

const SPEED = { motorway: 33, trunk: 25, primary: 15, secondary: 14, tertiary: 12, unclassified: 11, residential: 9, living_street: 5,
  service: 6, road: 9, track: 6, motorway_link: 18, trunk_link: 15, primary_link: 12, secondary_link: 11, tertiary_link: 10 };

export class RoadGraph {
  constructor(data) {
    this.d = data;
    const use = new Map();
    const ok = (r) => DRIVABLE.has(r.kind) && !r.noaccess && !(r.kind === 'service' && r.p.length < 6 && !r.medida);
    for (const r of data.roads) if (ok(r)) r.nodes.forEach((n, i) => use.set(n, (use.get(n) || 0) + (i === 0 || i === r.nodes.length - 1 ? 2 : 1)));
    this.nodes = new Map(); // id -> {x, z, out: []}
    this.edges = [];
    const node = (id, x, z) => { let n = this.nodes.get(id); if (!n) this.nodes.set(id, n = { id, x, z, out: [], ctrl: null }); return n; };
    for (const r of data.roads) {
      if (!ok(r)) continue;
      let start = 0;
      for (let i = 1; i < r.nodes.length; i++) {
        if (use.get(r.nodes[i]) > 1 || i === r.nodes.length - 1) {
          const pts = r.p.slice(start * 2, i * 2 + 2);
          let len = 0; const cum = [0];
          for (let k = 1; k < pts.length / 2; k++) { len += Math.hypot(pts[k * 2] - pts[k * 2 - 2], pts[k * 2 + 1] - pts[k * 2 - 1]); cum.push(len); }
          if (len > 0.5) {
            const a = node(r.nodes[start], pts[0], pts[1]), b = node(r.nodes[i], pts[pts.length - 2], pts[pts.length - 1]);
            const e = { id: this.edges.length, a, b, pts, cum, len, road: r, oneway: r.oneway, speed: SPEED[r.kind] || 9, cost: len / (SPEED[r.kind] || 9) * (r.kind === 'track' ? 3 : 1) };
            this.edges.push(e);
            a.out.push({ e, dir: 1, to: b });
            if (!r.oneway) b.out.push({ e, dir: -1, to: a });
          }
          start = i;
        }
      }
    }
    // rejilla espacial de aristas
    this.cell = 120; this.grid = new Map();
    for (const e of this.edges) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let k = 0; k < e.pts.length; k += 2) { x0 = Math.min(x0, e.pts[k]); x1 = Math.max(x1, e.pts[k]); z0 = Math.min(z0, e.pts[k + 1]); z1 = Math.max(z1, e.pts[k + 1]); }
      for (let i = Math.floor(x0 / this.cell); i <= Math.floor(x1 / this.cell); i++)
        for (let j = Math.floor(z0 / this.cell); j <= Math.floor(z1 / this.cell); j++) {
          const k = i * 100000 + j; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(e);
        }
    }
  }
  edgesNear(x, z, r = 1) {
    const out = new Set(), ci = Math.floor(x / this.cell), cj = Math.floor(z / this.cell);
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const e of this.grid.get(i * 100000 + j) || []) out.add(e);
    return out;
  }
  nearest(x, z, maxR = 2, filter) {
    let best = null, bd = Infinity;
    for (const e of this.edgesNear(x, z, maxR)) {
      if (filter && !filter(e)) continue;
      const p = e.pts;
      for (let k = 0; k < p.length / 2 - 1; k++) {
        const r = segDist(x, z, p[k * 2], p[k * 2 + 1], p[k * 2 + 2], p[k * 2 + 3]);
        if (r.d < bd) { bd = r.d; best = { e, k, t: r.t, s: e.cum[k] + (e.cum[k + 1] - e.cum[k]) * r.t, d: r.d }; }
      }
    }
    return best;
  }
  pointAt(e, s, out = {}) {
    s = Math.max(0, Math.min(e.len, s));
    let k = 0; while (k < e.cum.length - 2 && e.cum[k + 1] < s) k++;
    const seg = e.cum[k + 1] - e.cum[k] || 1, t = (s - e.cum[k]) / seg, p = e.pts;
    const dx = p[k * 2 + 2] - p[k * 2], dz = p[k * 2 + 3] - p[k * 2 + 1], L = Math.hypot(dx, dz) || 1;
    out.x = p[k * 2] + dx * t; out.z = p[k * 2 + 1] + dz * t; out.tx = dx / L; out.tz = dz / L;
    return out;
  }
  // A* de un punto a otro; devuelve una polilínea
  route(ax, az, bx, bz) {
    const A = this.nearest(ax, az, 3, e => e.road.kind !== 'track'), B = this.nearest(bx, bz, 3, e => e.road.kind !== 'track');
    if (!A || !B) return null;
    const startCands = [{ n: A.e.b, c: (A.e.len - A.s) / A.e.speed }];
    if (!A.e.oneway) startCands.push({ n: A.e.a, c: A.s / A.e.speed });
    const goal = new Map([[B.e.a.id, B.s / B.e.speed], [B.e.b.id, (B.e.len - B.s) / B.e.speed]]);
    if (B.e.oneway) goal.delete(B.e.b.id);
    const h = (n) => Math.hypot(n.x - bx, n.z - bz) / 30;
    const open = new Heap(), gScore = new Map(), came = new Map();
    for (const s of startCands) { gScore.set(s.n.id, s.c); open.push(s.c + h(s.n), s.n); came.set(s.n.id, null); }
    let end = null, it = 0;
    while (open.size && it++ < 60000) {
      const n = open.pop();
      if (goal.has(n.id)) { end = n; break; }
      const gn = gScore.get(n.id);
      for (const o of n.out) {
        if (o.e.road.kind === 'track') continue;
        const ng = gn + o.e.cost;
        if (ng < (gScore.get(o.to.id) ?? Infinity)) { gScore.set(o.to.id, ng); came.set(o.to.id, { from: n, o }); open.push(ng + h(o.to), o.to); }
      }
    }
    if (!end) return null;
    const path = [bx, bz];
    // tramo final dentro de la arista de destino
    const pushEdge = (e, dir, s0, s1) => {
      const pts = []; const p = e.pts;
      if (dir > 0) { for (let k = p.length / 2 - 1; k >= 0; k--) if (e.cum[k] <= s1 && e.cum[k] >= s0) pts.push(p[k * 2], p[k * 2 + 1]); }
      else { for (let k = 0; k < p.length / 2; k++) if (e.cum[k] <= s1 && e.cum[k] >= s0) pts.push(p[k * 2], p[k * 2 + 1]); }
      return pts;
    };
    if (end.id === B.e.a.id) path.push(...pushEdge(B.e, 1, 0, B.s)); else path.push(...pushEdge(B.e, -1, B.s, B.e.len));
    let cur = end;
    while (came.get(cur.id)) {
      const { from, o } = came.get(cur.id);
      path.push(...pushEdge(o.e, o.dir, 0, o.e.len));
      cur = from;
    }
    if (cur.id === A.e.b.id) path.push(...pushEdge(A.e, 1, A.s, A.e.len)); else path.push(...pushEdge(A.e, -1, 0, A.s));
    path.push(ax, az);
    // invertir (se construyó desde el final)
    const out = [];
    for (let k = path.length - 2; k >= 0; k -= 2) out.push(path[k], path[k + 1]);
    return out;
  }
}

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) { const a = this.k, b = this.v; a.push(k); b.push(v); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p] <= a[i]) break; [a[p], a[i]] = [a[i], a[p]]; [b[p], b[i]] = [b[i], b[p]]; i = p; } }
  pop() {
    const a = this.k, b = this.v, top = b[0], lk = a.pop(), lv = b.pop();
    if (a.length) { a[0] = lk; b[0] = lv; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l] < a[m]) m = l; if (r < a.length && a[r] < a[m]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; [b[m], b[i]] = [b[i], b[m]]; i = m; } }
    return top;
  }
}

// ---------------------------------------------------------------- semáforos
const LUCES = { off: new THREE.Color(0x0c0c0c), R: new THREE.Color(4, 0.15, 0.1), A: new THREE.Color(4, 2, 0.1), Gc: new THREE.Color(0.2, 4, 1) };
export class Signals {
  constructor(graph, scene, world) {
    this.ctrls = [];
    const geos = makeTrafficLightGeos();
    const d = graph.d;
    // semáforos reales (Mapillary) y, donde no los hay, los de OpenStreetMap colocados a mano
    const real = d.lights || [];
    const rgrid = new Map(); for (const l of real) { const k = Math.floor(l[0] / 50) * 100000 + Math.floor(l[1] / 50); (rgrid.get(k) || rgrid.set(k, []).get(k)).push(l); }
    const nearReal = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of rgrid.get((Math.floor(x / 50) + i) * 100000 + Math.floor(z / 50) + j) || []) if (Math.hypot(l[0] - x, l[1] - z) < r) return true; return false; };
    const osm = d.signals.filter(([x, z]) => !nearReal(x, z, 40));
    const N = real.length + osm.length;
    const metal = trafficLightMaterial();
    this.pole = new THREE.InstancedMesh(geos.metal, metal, Math.max(1, N));
    this.lamps = ['red', 'amber', 'green'].map((k) => new THREE.InstancedMesh(geos[k], new THREE.MeshStandardMaterial({ color: 0x151515, emissive: 0xffffff, roughness: 0.3, emissiveIntensity: 2.2 }), Math.max(1, N)));
    this.pole.castShadow = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    this.items = [];
    // cruce del grafo más cercano: todos sus semáforos comparten fase
    const nodeNear = (x, z) => { let best = null, bd = 30; for (const e of graph.edgesNear(x, z, 0)) for (const n of [e.a, e.b]) { const dd = Math.hypot(n.x - x, n.z - z); if (dd < bd) { bd = dd; best = n; } } return best; };
    const put = (nx, nz, ang, axis, x, z) => {
      const i = this.items.length;
      const hide = insideBuilding(d, nx, nz);
      q.setFromAxisAngle(up, ang); m.compose(v.set(nx, world.groundAt(nx, nz) - (hide ? 50 : 0), nz), q, one);
      const node = nodeNear(x, z);
      const ph = node ? Math.floor((node.x * 0.013 + node.z * 0.007) * 7) : Math.floor((x * 0.013 + z * 0.007) * 7);
      const it = { x, z, axis, ph, m: hide ? null : m.clone(), px: nx, pz: nz };
      this.items.push(it);
      if (node && !node.ctrl) node.ctrl = it;
    };
    for (const [x, z, a] of real) {
      const ang = a * Math.PI / 180;
      put(x, z, ang, Math.abs(Math.sin(ang)) > Math.abs(Math.cos(ang)) ? 0 : 1, x, z);
    }
    for (const [x, z] of osm) {
      const nr = graph.nearest(x, z, 1);
      let nx = x, nz = z, ang = 0, axis = 0;
      if (nr) {
        const p = graph.pointAt(nr.e, nr.s);
        // a la derecha del sentido de la vía, sobre la acera y sin pisar otra calzada
        for (let w = nr.e.road.width / 2 + 1.0; w < nr.e.road.width / 2 + 9; w += 0.75) {
          nx = p.x - p.tz * w; nz = p.z + p.tx * w;
          let onRoad = false;
          for (const e of graph.edgesNear(nx, nz, 0)) {
            const qq = e.pts;
            for (let k = 0; k < qq.length / 2 - 1 && !onRoad; k++) if (segDist(nx, nz, qq[k * 2], qq[k * 2 + 1], qq[k * 2 + 2], qq[k * 2 + 3]).d < e.road.width / 2 + 0.4) onRoad = true;
            if (onRoad) break;
          }
          if (!onRoad) break;
        }
        ang = Math.atan2(p.tx, p.tz) + Math.PI;
        axis = Math.abs(p.tx) > Math.abs(p.tz) ? 0 : 1;
      }
      put(nx, nz, ang, axis, x, z);
    }
    for (const o of [this.pole, ...this.lamps]) { o.count = 0; o.frustumCulled = false; scene.add(o); }
    this.lamps.forEach(l => l.setColorAt(0, new THREE.Color()));
    this.cycle = 26;
  }
  // estado para un eje (0 este-oeste, 1 norte-sur): 'g', 'a' o 'r'
  state(it, axis, t = G.uTime.value) {
    const c = (t + it.ph * 3.7) % this.cycle, half = this.cycle / 2;
    const mine = axis === 0 ? c : (c + half) % this.cycle;
    return mine < half - 3.5 ? 'g' : mine < half - 1 ? 'a' : 'r';
  }
  // solo se dibujan los semáforos a menos de 320 m: en toda la comarca hay más de setecientos
  update(cam) {
    const { off, R, A, Gc } = LUCES; let i = 0;
    for (const it of this.items) {
      if (!it.m || Math.abs(it.px - cam.x) > 320 || Math.abs(it.pz - cam.z) > 320) continue;
      this.pole.setMatrixAt(i, it.m); for (const l of this.lamps) l.setMatrixAt(i, it.m);
      const s = this.state(it, it.axis);
      this.lamps[0].setColorAt(i, s === 'r' ? R : off); this.lamps[1].setColorAt(i, s === 'a' ? A : off); this.lamps[2].setColorAt(i, s === 'g' ? Gc : off); i++;
    }
    for (const o of [this.pole, ...this.lamps]) { o.count = i; o.visible = i > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
}

// ---------------------------------------------------------------- tráfico
const AI_COLORS = ['#f4f4f2', '#1c1c1e', '#8e9399', '#c9ccd0', '#7a1f1f', '#1e3a6b', '#2b4d3a', '#b7a58a', '#d9d4c8', '#3f3f44', '#a23a2a', '#e2e2dd'];

export class Traffic {
  constructor(graph, world, scene, signals, max = 34) {
    this.g = graph; this.world = world; this.scene = scene; this.signals = signals; this.max = max;
    this.cars = []; this.rnd = mulberry(4242);
    this.pool = [];
    this.tmp = {};
    this.fleet = new Fleet(scene, Math.max(20, max));
    this.mtx = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.one = new THREE.Vector3(1, 1, 1); this.up = new THREE.Vector3(0, 1, 0); this.v = new THREE.Vector3();
  }
  pickKind(road) {
    const k = road.kind, r = this.rnd();
    const urban = /residential|living|tertiary|unclassified/.test(k);
    const big = /primary|secondary|trunk/.test(k);
    if (big && r < 0.05) return 'bus';
    if (urban && r < 0.07) return 'bike';
    if (r < 0.17) return 'moto';
    if (r < 0.26) return 'van';
    if (r < 0.42) return 'suv';
    if (r < 0.68) return 'sedan';
    return 'hatch';
  }
  spawnAround(px, pz) {
    for (let tries = 0; tries < 6 && this.cars.length < this.max; tries++) {
      const a = this.rnd() * Math.PI * 2, r = 90 + this.rnd() * 260;
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      const nr = this.g.nearest(x, z, 1, e => e.road.kind !== 'track' && e.len > 20 && e.road.kind !== 'service');
      if (!nr || nr.d > 30) continue;
      const dir = nr.e.oneway ? 1 : (this.rnd() < 0.5 ? 1 : -1);
      if (this.cars.some(c => c.e === nr.e && Math.abs(c.s - nr.s) < 15)) continue;
      this.add(nr.e, dir, nr.s);
    }
  }
  add(e, dir, s, opts = {}) {
    let kind = null, spec, mesh = null, color;
    if (opts.mesh || opts.spec) {
      spec = opts.spec || CARS[0];
      color = opts.color || AI_COLORS[Math.floor(this.rnd() * AI_COLORS.length)];
      mesh = opts.mesh || buildLiteCar(spec, color);
      this.scene.add(mesh);
    } else {
      kind = opts.kind || this.pickKind(e.road);
      spec = KINDS[kind];
      color = new THREE.Color(kind === 'bus' ? (this.rnd() < 0.5 ? '#e8e2d2' : '#d43a2f') : kind === 'bike' ? new THREE.Color().setHSL(this.rnd(), 0.6, 0.45) : AI_COLORS[Math.floor(this.rnd() * AI_COLORS.length)]);
    }
    const lanes = Math.max(1, e.road.lanes ? (e.oneway ? e.road.lanes : Math.floor(e.road.lanes / 2)) : (e.road.width > 9 ? 2 : 1));
    const lane = kind === 'bike' || kind === 'bus' ? lanes - 1 : Math.floor(this.rnd() * lanes);
    const sp = kind ? KINDS[kind].speed : 1;
    const c = {
      e, dir, s, lane, lanes, mesh, kind, color, spec, m: spec.mass, speed: 0, target: Math.min(e.speed * sp, kind === 'bike' ? 5.5 : 99) * (0.8 + this.rnd() * 0.3), next: null, wreck: 0,
      pos: new THREE.Vector3(), vel: new THREE.Vector2(), heading: 0, yawRate: 0, police: !!opts.police, flee: !!opts.flee, chase: !!opts.chase, stopT: 0,
      get forward() { return new THREE.Vector2(Math.sin(this.heading), Math.cos(this.heading)); },
    };
    this.place(c);
    this.cars.push(c);
    return c;
  }
  remove(c) { if (c.mesh) { this.scene.remove(c.mesh); disposeMesh(c.mesh); } this.cars.splice(this.cars.indexOf(c), 1); }
  laneOffset(c) {
    const w = c.e.road.width;
    const park = c.e.road.park || 0;
    if (c.kind === 'bike') return (c.e.oneway ? w / 2 - 0.7 : w / 2 - 0.6) - (park & (c.dir > 0 ? 1 : 2) ? 2.1 : 0);
    if (c.e.oneway) { const iz = park & 2 ? 2.1 : 0, wd = w - iz - (park & 1 ? 2.1 : 0); return -w / 2 + iz + (c.lane + 0.5) * wd / c.lanes; }
    const q = carril(c.e.road, c.dir), m = (w - 2.1 * ((park & 1) + (park >> 1))) / 4; return q - m + (c.lane + 0.5) * 2 * m / c.lanes;
  }
  place(c) {
    const p = this.g.pointAt(c.e, c.dir > 0 ? c.s : c.e.len - c.s, this.tmp);
    let tx = p.tx * c.dir, tz = p.tz * c.dir;
    // donde dos calzadas se juntan en una, cada fila se ciñe a su derecha antes de llegar; si no, se encuentran de frente
    let lo = this.laneOffset(c); const arrima = (e, d) => { if (e && e !== c.e && !e.oneway && d < 34) { const k = 1 - d / 34; lo += (Math.max(lo, Math.min(c.e.road.width / 2 - 1, e.road.width / 4)) - lo) * Math.min(1, k * 1.8); } };
    if (c.e.oneway && c.kind !== 'bike') { arrima(c.next?.e, c.e.len - c.s); arrima(c.viene, c.s); }
    const off = lo + (c.yld || 0);
    // a la derecha del sentido de marcha: (-tz, tx)
    const x = p.x - tz * off, z = p.z + tx * off;
    const h = Math.atan2(tx, tz);
    // suavizar el rumbo
    let dh = h - c.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    c.heading += dh * (c.placed ? 0.25 : 1); c.placed = true;
    c.vel.set(x - c.pos.x, z - c.pos.z);
    c.pos.set(x, 0, z);
  }
  chooseNext(c) {
    const n = c.dir > 0 ? c.e.b : c.e.a;
    let opts = n.out.filter(o => o.e !== c.e && o.e.road.kind !== 'track' && !(o.e.road.kind === 'service' && this.rnd() < 0.85));
    if (!opts.length) opts = n.out.filter(o => o.e !== c.e);
    if (!opts.length) return { e: c.e, dir: -c.dir, n, turn: 1 };
    // preferir seguir recto
    const pe = this.g.pointAt(c.e, c.dir > 0 ? c.e.len - 0.1 : 0.1, {});
    const hx = pe.tx * c.dir, hz = pe.tz * c.dir;
    const scored = opts.map(o => { const q = this.g.pointAt(o.e, o.dir > 0 ? 0.5 : o.e.len - 0.5, {}); const d = q.tx * o.dir * hx + q.tz * o.dir * hz; return { o, d, w: Math.max(0.05, d + 1.2) + this.rnd() * 0.8 }; });
    scored.sort((a, b) => b.w - a.w);
    if (c.target_override) { }
    return { e: scored[0].o.e, dir: scored[0].o.dir, n, turn: 1 - scored[0].d };
  }
  update(dt, player, pedsFn) {
    const P = player.pos;
    this.fleet.begin();
    if (this.cars.length < this.max) this.spawnAround(P.x, P.z);
    for (const c of [...this.cars]) {
      const dist = Math.hypot(c.pos.x - P.x, c.pos.z - P.z);
      if (dist > 480 && !c.keep) { this.remove(c); continue; }
      if (c.wreck > 0) { c.wreck -= dt; c.speed = 0; this.sync(c, dt); continue; }
      // velocidad objetivo
      let tgt = c.chase ? Math.min(c.e.speed * 1.6, 34) : c.flee ? Math.min(c.e.speed * 1.7, 36) : c.target;
      if (!c.next) c.next = this.chooseNext(c);
      const remain = c.e.len - c.s;
      if (remain < 30) tgt = Math.min(tgt, 4 + (1 - Math.min(1, c.next.turn)) * 10 + remain * 0.4);
      // semáforo al final de la arista
      const node = c.dir > 0 ? c.e.b : c.e.a;
      if (node.ctrl && !c.flee && !c.chase && remain < 26 && remain > 3) {
        const p = this.g.pointAt(c.e, c.dir > 0 ? c.e.len - 1 : 1, this.tmp);
        const axis = Math.abs(p.tx) > Math.abs(p.tz) ? 0 : 1;
        const st = this.signals.state(node.ctrl, axis);
        if (st === 'r' || (st === 'a' && remain > 10)) tgt = Math.min(tgt, Math.max(0, (remain - 6) * 0.6));
      }
      // distancia al de delante (otros coches y el jugador)
      const f = c.forward;
      let gap = 60;
      // un vehículo grande de frente en una calle estrecha: subirse a la acera para dejarle pasar
      const big = player.spec.L > 6 && !c.chase;
      if (big || c.yld) {
        const pf = player.forward, dx = P.x - c.pos.x, dz = P.z - c.pos.z, al = dx * f.x + dz * f.y, sd = Math.abs(dx * f.y - dz * f.x);
        const want = big && !c.e.oneway && c.e.road.width < 8.5 && f.x * pf.x + f.y * pf.y < -0.4 && al > -7 && al < 26 && sd < 6 ? 1.35 : 0;
        c.yld = (c.yld || 0) + Math.sign(want - (c.yld || 0)) * Math.min(Math.abs(want - (c.yld || 0)), 1.1 * dt);
      }
      const check = (ox, oz, lim = 2.4) => {
        const dx = ox - c.pos.x, dz = oz - c.pos.z, along = dx * f.x + dz * f.y, side = Math.abs(dx * f.y - dz * f.x);
        if (along > 0 && along < gap && side < lim) gap = along;
      };
      // dos coches cruzados o de frente que se esperan mutuamente: tras 7 s parado deja de esperarlos (a los de su fila, sí)
      if (big) { c.jam = c.speed < 0.3 ? (c.jam || 0) + dt : 0; if (c.jam > 7) { c.free = 4; c.jam = 0; } }
      c.free = Math.max(0, (c.free || 0) - dt);
      for (const o of this.cars) if (o !== c) { const mismo = Math.cos(o.heading - c.heading); if (!(c.free > 0 && mismo < 0.7)) check(o.pos.x, o.pos.z, mismo < -0.7 ? 1.75 : 2.4); }   // al que viene por su carril no se le espera
      if (!c.chase) { const lim = c.yld > 1 ? 2.25 : 2.4; check(P.x, P.z, lim); if (player.spec.L > 6) { const pf = player.forward, k = player.spec.L / 2 - 2; check(P.x - pf.x * k, P.z - pf.y * k, lim); check(P.x + pf.x * k, P.z + pf.y * k, lim); } }
      pedsFn?.(c, check);
      if (gap < 40) tgt = Math.min(tgt, Math.max(0, (gap - (c.kind === 'bike' || c.kind === 'moto' ? 4 : 7)) * 0.7));
      if (c.kind === 'bus') { c.busT = (c.busT || 0) + dt * (c.speed > 1 ? 1 : 0); if (c.busT > 45) { c.stopT = 9; c.busT = 0; } }
      if (c.stopT > 0) { c.stopT -= dt; tgt = 0; }
      if (c.chase) { // persecución: acelerar hacia el jugador por la red
        tgt = Math.min(36, Math.max(tgt, 18));
      }
      const acc = tgt > c.speed ? 3.2 : -7.5;
      c.speed = Math.max(0, c.speed + Math.sign(tgt - c.speed) * Math.min(Math.abs(tgt - c.speed), Math.abs(acc) * dt));
      // cara a cara con el camión parado: a los 5 s da marcha atrás unos metros, si no lleva a nadie pegado detrás
      if (big && dist < 14 && player.speed < 0.6 && c.speed < 0.2 && gap < 9) c.cara = (c.cara || 0) + dt; else if (!(c.rev > 0)) c.cara = 0;
      if (c.cara > 5) {   // retrocede con él toda la fila que lleva pegada; si a la segunda sigue sin salida, se retira
        c.cara = 0; c.veces = (c.veces || 0) + 1; if (c.veces > 1 && !c.keep && !c.police) { this.remove(c); continue; }
        for (const fila = [c]; fila.length;) { const a = fila.pop(), h = a.forward; a.rev = 4; for (const o of this.cars) if (!(o.rev > 0) && !o.chase && Math.cos(o.heading - a.heading) > 0.7) { const dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z, b = -(dx * h.x + dz * h.y); if (b > 0 && b < 9 && Math.abs(dx * h.y - dz * h.x) < 2) fila.push(o); } }
      } else if (c.speed > 3) c.veces = 0;
      if (c.rev > 0) { c.rev -= dt; c.speed = 0; const q = this.cars.some(o => { if (o === c || o.rev > 0) return false; const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, a = -(dx * f.x + dz * f.y); return a > 0 && a < 7 && Math.abs(dx * f.y - dz * f.x) < 2; }); if (!q && c.s > 1) c.s -= 1.7 * dt; else c.rev = 0; }
      c.s += c.speed * dt;
      while (c.s > c.e.len) {
        c.s -= c.e.len;
        const nx = c.next || this.chooseNext(c);
        c.viene = c.e; c.e = nx.e; c.dir = nx.dir; c.next = null;
        if (c.chase || c.flee) c.next = this.steerTowards(c, player);
        const lanes = Math.max(1, c.e.road.lanes ? (c.e.oneway ? c.e.road.lanes : Math.floor(c.e.road.lanes / 2)) : (c.e.road.width > 9 ? 2 : 1));
        c.lanes = lanes; c.lane = c.kind === 'bike' || c.kind === 'bus' ? lanes - 1 : Math.min(c.lane, lanes - 1);
      }
      this.place(c);
      c.vel.set(f.x * c.speed, f.y * c.speed);
      this.sync(c, dt);
      // choque con el jugador
      const hit = collideBodies(player, c);
      if (hit > 0.05) { c.lastHit = hit; player.lastHitCar = c; if (hit > 0.25 && !c.flee && !c.police) c.wreck = big && player.speed < 5 ? 4 : 25;   // un toque del camión maniobrando: el otro para un momento y sigue
      c.speed *= 0.3; }
    }
    this.fleet.end();
  }
  steerTowards(c, player) {
    // en persecución o huida: elegir en cada cruce la salida que acerca (o aleja) del jugador
    const n = c.dir > 0 ? c.e.b : c.e.a;
    const opts = n.out.filter(o => o.e !== c.e && o.e.road.kind !== 'track');
    if (!opts.length) return null;
    let best = null, bs = -Infinity;
    for (const o of opts) {
      const to = o.to; const d = Math.hypot(to.x - player.pos.x, to.z - player.pos.z);
      const sc = (c.flee ? d : -d) + o.e.speed * 3 + Math.random() * 25;
      if (sc > bs) { bs = sc; best = o; }
    }
    return { e: best.e, dir: best.dir, n, turn: 0.3 };
  }
  sync(c, dt) {
    const y = this.world.groundAt(c.pos.x, c.pos.z);
    if (!c.mesh) {
      this.q.setFromAxisAngle(this.up, c.heading);
      this.mtx.compose(this.v.set(c.pos.x, y, c.pos.z), this.q, this.one);
      this.fleet.add(c.kind, this.mtx, c.color);
      return;
    }
    c.mesh.position.set(c.pos.x, y, c.pos.z);
    c.mesh.rotation.set(0, c.heading, 0);
    const u = c.mesh.userData;
    for (const w of u.wheels) w.spin.rotation.x += c.speed / u.R * dt;
    const night = G.uNight.value;
    if (!u.lite) {
      u.head.emissiveIntensity = 0.3 + night * 5;
      u.tail.emissiveIntensity = (c.speed < 2 ? 3 : 0.4) + night * 1.2 + (c.wreck > 0 ? (Math.sin(G.uTime.value * 8) > 0 ? 4 : 0) : 0);
    } else if (!this._litFrame || this._litFrame !== G.uTime.value) {
      this._litFrame = G.uTime.value; u.head.emissiveIntensity = 0.3 + night * 5; u.tail.emissiveIntensity = 0.5 + night * 1.6;
    }
    if (u.siren) {
      const t = G.uTime.value * 7;
      u.siren[0].material.emissiveIntensity = Math.sin(t) > 0 ? 8 : 0.2;
      u.siren[1].material.emissiveIntensity = Math.sin(t) > 0 ? 0.2 : 8;
    }
  }
  clear() { for (const c of [...this.cars]) this.remove(c); }
  // al recolocarse: quita los coches de alrededor para no volver al mismo atasco
  despeja(x, z, r = 24) { for (const c of [...this.cars]) if (!c.keep && !c.chase && !c.police && Math.hypot(c.pos.x - x, c.pos.z - z) < r) this.remove(c); }
}

export function makePoliceMesh() {
  const spec = { ...CARS[1], color: '#f5f5f5' };
  const m = buildCarMesh(spec, { color: '#f4f4f4', plate: '0091 PLC' });
  // franja azul y rotativos
  const band = new THREE.Mesh(new THREE.BoxGeometry(spec.W + 0.02, 0.145, spec.L * 0.53), new THREE.MeshStandardMaterial({ color: 0x0f3b8c, roughness: 0.4 }));
  band.position.y = spec.belt * 0.72; m.add(band);
  const bar = new THREE.Group(); bar.position.set(0, spec.roof + 0.1, -0.1);
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0x0a1a66, emissive: 0x2050ff, emissiveIntensity: 1 }));
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0x0a1a66, emissive: 0x2050ff, emissiveIntensity: 1 }));
  l1.position.x = -0.26; l2.position.x = 0.26; bar.add(l1, l2); m.add(bar);
  const sk = skinPatch('sedan', -0.1, 0.72, 2.5, 0.145);   // la franja se ciñe a la chapa del modelo
  if (sk) { band.geometry.dispose(); band.geometry = sk; band.position.y = 0; bar.position.y = 1.47; }
  m.userData.siren = [l1, l2];
  return { mesh: m, spec };
}

function disposeMesh(m) {
  m.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.userData?.own) o.material.dispose(); } });
}

// ---------------------------------------------------------------- peatones
