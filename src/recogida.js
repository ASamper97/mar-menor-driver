// Ruta de la basura: planifica un recorrido por calles reales, coloca islas de contenedores a la derecha
// de la marcha y gestiona la recogida con el brazo, la carga del camión y la descarga final.
import * as THREE from 'three';
import { mulberry } from './sky.js';
import { pointInPoly, segDist } from './world.js';
import { carril } from './data.js';
import { choquesDe, colocarAdornos } from './adornos.js';
import { ARM_Z, BIN, FRACTIONS, buildBin } from './truck.js';

const STREETS = new Set(['residential', 'living_street', 'unclassified', 'tertiary', 'secondary']);
const KINDS = Object.keys(FRACTIONS);
const DUMP_R = 25;                 // radio de la zona de descarga
const STEP = 2.15;                 // separación entre contenedores de una isla
const $ = (id) => document.getElementById(id);
const TOCA = !!globalThis.matchMedia?.('(pointer: coarse)').matches;
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const inBuilding = (d, x, z) => { for (const b of d.buildingsNear(x, z)) if (x >= b.bbox[0] && x <= b.bbox[2] && z >= b.bbox[1] && z <= b.bbox[3] && pointInPoly(x, z, b.p)) return true; return false; };
// metros a la derecha de la línea por donde circula quien va con rumbo h: su carril, apartado de los coches aparcados
export const carrilDe = (g, x, z, h) => { const q = g.graph.nearest(x, z, 1); if (!q) return 0; const p = g.graph.pointAt(q.e, q.s, {}), dir = p.tx * Math.sin(h) + p.tz * Math.cos(h) >= 0 ? 1 : -1; return carril(q.e.road, dir); };
const freePlan = (e) => (e.road.w0 || e.road.width) - 2.1 * ((e.road.park0 & 1) + (e.road.park0 >> 1 & 1)); // lo mismo para planear: así las rutas no cambian de calle al corregir un lado
const freeWidth = (e) => e.road.width - 2.1 * ((e.road.park & 1) + (e.road.park >> 1 & 1)); // calzada que dejan los coches aparcados
const passable = (e) => STREETS.has(e.road.kind) && !e.road.tunnel && !e.road.unpaved && (e.road.w0 || e.road.width) >= (e.road.park0 || e.road.libre ? 6.4 : 4);

// sitio libre para una isla de tres contenedores en la arista e (sentido dir), a s metros del comienzo del sentido
function islandAt(g, o, s, rnd, target) {
  const d = g.d, e = o.e, r = e.road;
  if (r.park0 || r.libre || r.bridge || r.ring && r.kind !== 'service') return null;
  const p = g.graph.pointAt(e, o.dir > 0 ? s : e.len - s, {}), tx = p.tx * o.dir, tz = p.tz * o.dir;
  const off = r.width / 2 + 0.4 + BIN.w / 2, h = Math.atan2(tx, tz), bins = [];
  const trees = [], [ci, cj] = d.chunkOf(p.x, p.z);
  if (ci >= 0 && cj >= 0 && ci < d.nx && cj < d.nz) trees.push(...d.treesBy[d.key(ci, cj)], ...d.lampsBy[d.key(ci, cj)], ...d.adornosBy[d.key(ci, cj)].filter(a => choquesDe(a).length));
  const kinds = KINDS.filter(k => k !== target).sort(() => rnd() - 0.5).slice(0, 2); kinds.splice(Math.floor(rnd() * 3), 0, target);
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * STEP, x = p.x + tx * a - tz * off, z = p.z + tz * a + tx * off;
    for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]]) {
      const qx = x + tx * u * 0.95 - tz * v * 0.75, qz = z + tz * u * 0.95 + tx * v * 0.75;
      if (inBuilding(d, qx, qz) || d.terrain.sdAt(qx, qz) < 4) return null;
    }
    for (const q of d.roadsNear(x, z)) {
      if (['footway', 'path', 'steps', 'pedestrian', 'cycleway', 'track'].includes(q.kind)) continue;
      const w = q === r ? r.width / 2 + 0.3 : q.width / 2 + 1.1;
      for (let k = 0; k < q.p.length - 2; k += 2) if (segDist(x, z, q.p[k], q.p[k + 1], q.p[k + 2], q.p[k + 3]).d < w) return null;
    }
    for (const t of trees) if (Math.hypot(t[0] - x, t[1] - z) < 1.35) return null;
    bins.push({ x, z, kind: kinds[i] });
  }
  return { h, bins, x: bins.find(b => b.kind === target).x, z: bins.find(b => b.kind === target).z };
}

// Paseo por el grafo que prefiere calles sin repetir. Prueba varias semillas y se queda con la mejor.
export function planRoute(g, x, z, n, target, seed) {
  // en los cascos hay muchas calles sin salida o demasiado estrechas: cada intento sale de una calle distinta
  const starts = [...new Set(g.graph.edgesNear(x, z, 4))].filter(e => passable(e) && e.len > 25).map(e => { const p = g.graph.pointAt(e, e.len / 2); return { e, d: Math.hypot(p.x - x, p.z - z) }; }).filter(q => q.d < 420).sort((a, b) => a.d - b.d);
  if (!starts.length) return null;
  let best = null;
  for (let t = 0; t < 140; t++) {
    const start = starts[Math.floor(t * starts.length / 140)];
    const rnd = mulberry(seed * 977 + t * 131), seen = new Map(), islands = [], pts = [];
    let cur = { e: start.e, dir: start.e.oneway || rnd() < 0.5 ? 1 : -1 }, len = 0, since = 0, rep = 0, justo = 0;
    for (let k = 0; k < 160 && islands.length < n; k++) {
      const e = cur.e, was = seen.get(e.id) || 0; seen.set(e.id, was + 1); if (was) rep += e.len; if (freePlan(e) < 5.8) justo += e.len;
      const m = e.pts.length / 2; const base = len;
      for (let i = 0; i < m; i++) { const q = cur.dir > 0 ? i : m - 1 - i; if (pts.length && i === 0) continue; pts.push(e.pts[q * 2], e.pts[q * 2 + 1]); }
      if (!was) for (let s = 22; s < e.len - 9 && islands.length < n; s += 5) {
        if (base + s - since < 85) continue;
        if (!islands.length && base + s < 45) continue;
        const I = islandAt(g, cur, s, rnd, target);
        if (I && islands.every(o => Math.hypot(o.x - I.x, o.z - I.z) > 45)) { I.along = base + s; islands.push(I); since = base + s; }
      }
      len += e.len;
      const node = cur.dir > 0 ? e.b : e.a, end = g.graph.pointAt(e, cur.dir > 0 ? e.len - 0.1 : 0.1, {}), hx = end.tx * cur.dir, hz = end.tz * cur.dir;
      let bo = null, bs = -Infinity;
      for (const o of node.out) {
        if (o.e === e || !passable(o.e) || o.to.out.length < 2) continue;
        const q = g.graph.pointAt(o.e, o.dir > 0 ? 0.1 : o.e.len - 0.1, {}), c = q.tx * o.dir * hx + q.tz * o.dir * hz;
        if (c < -0.55) continue;
        const far = Math.hypot(o.to.x - x, o.to.z - z), sc = -(seen.get(o.e.id) || 0) * 6 + c * 0.6 + rnd() * 2.2 + Math.min(0, o.e.road.width - 5.5) * 0.7 - Math.max(0, far - 520) / 90;
        if (sc > bs) { bs = sc; bo = o; }
      }
      if (!bo) break;
      cur = { e: bo.e, dir: bo.dir };
    }
    const lejos = islands.reduce((s, o) => s + Math.max(0, Math.hypot(o.x - x, o.z - z) - 180), 0) / Math.max(1, islands.length);   // mejor por el casco que por las afueras
    const score = islands.length * 1000 - rep * 1.5 - len * 0.35 - start.d * 0.5 - lejos * 1.5 - justo * 0.8;   // y mejor por calles donde el camión quepa bien
    if (!best || score > best.score) best = { score, islands, pts, len, rep };
  }
  if (!best || best.islands.length < 3) return null;
  // distancia acumulada del trazado
  best.cum = [0]; for (let i = 2; i < best.pts.length; i += 2) best.cum.push(best.cum[best.cum.length - 1] + Math.hypot(best.pts[i] - best.pts[i - 2], best.pts[i + 1] - best.pts[i - 1]));
  return best;
}

// Recorrido fijado de antemano: pasa por los puntos `via` (delante de los edificios del pueblo), en ese orden y por calles
// donde cabe el camión, y reparte las islas a lo largo. Si no sale, se usa el paseo libre de planRoute().
export function planTour(g, via, n, target, seed) {
  const rnd = mulberry(seed * 977), pts = [], aristas = []; let [x, z, h] = via[0];
  for (let i = 1; i < via.length; i++) {
    const w = truckRoute(g, x, z, h, via[i][0], via[i][1]); if (!w?.aristas) return null;
    for (let k = pts.length ? 2 : 0; k < w.length; k += 2) { const l = pts.length; if (!l || Math.hypot(w[k] - pts[l - 2], w[k + 1] - pts[l - 1]) > 0.4) pts.push(w[k], w[k + 1]); }
    aristas.push(...w.aristas); const l = pts.length; x = pts[l - 2]; z = pts[l - 1]; h = Math.atan2(x - pts[l - 4], z - pts[l - 3]);
  }
  const cum = [0]; for (let i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
  const len = cum[cum.length - 1], paso = len / (n + 0.4), islands = [], vistas = new Set(); let seg = 0, ult = -paso * 0.35, p = {};
  let previa = null; for (const o of aristas) {
    // recién doblada la esquina el camión aún va torcido: ahí no se pone la isla
    let s0 = 14; if (previa) { const a = g.graph.pointAt(previa.e, previa.dir > 0 ? previa.e.len - 0.1 : 0.1, {}), b = g.graph.pointAt(o.e, o.dir > 0 ? 0.1 : o.e.len - 0.1, {}); if ((a.tx * b.tx + a.tz * b.tz) * previa.dir * o.dir < 0.8) s0 = 21; } previa = o;
    if (vistas.has(o.e.id)) continue; vistas.add(o.e.id); if (!passable(o.e) && !(via.principal && o.e.road.kind === 'primary') && !(via.servicio && o.e.road.kind === 'service' && o.e.road.width >= 3.5)) continue;
    for (let s = s0; s < o.e.len - 9 && islands.length < n; s += 4) {
      p = g.graph.pointAt(o.e, o.dir > 0 ? s : o.e.len - s, p);
      let k = seg; for (; k < cum.length - 1; k++) { const a = segDist(p.x, p.z, pts[k * 2], pts[k * 2 + 1], pts[k * 2 + 2], pts[k * 2 + 3]); if (a.d < 0.5) { p.a = cum[k] + a.t * (cum[k + 1] - cum[k]); break; } }
      if (k >= cum.length - 1 || p.a - ult < paso * 0.72 || p.a < 40) continue;
      const I = islandAt(g, o, s, rnd, target); if (!I || islands.some(q => Math.hypot(q.x - I.x, q.z - I.z) < 45)) continue;
      I.along = ult = p.a; seg = k; islands.push(I);
    }
  }
  return islands.length < 3 ? null : { islands, pts, len, rep: 0, cum };
}

// GPS de camión: sale en el sentido de la marcha, sin medias vueltas ni giros cerrados, y evita calles muy estrechas.
// Dijkstra sobre aristas con sentido. Si así no hay camino, usa la ruta normal del juego.
// metros libres hasta la casa más próxima, y cuánto apuro se pasa en una arista: con fachadas a menos de 2,3 m del eje se roza
function aire(g, x, z, max) {
  let m = max; for (const b of g.d.buildingsNear(x, z)) {
    if (b.pass || b.h < 1.5 || x < b.bbox[0] - m || x > b.bbox[2] + m || z < b.bbox[1] - m || z > b.bbox[3] + m) continue;
    for (let q = b.p, i = 0, j = q.length - 2; i < q.length; j = i, i += 2) m = Math.min(m, segDist(x, z, q[j], q[j + 1], q[i], q[i + 1]).d);
  }
  return m;
}
const Q = {};
function apuro(g, e) {
  if (e.apuro === undefined) { let t = 0; for (let s = 2; s < e.len - 1; s += 5) { g.graph.pointAt(e, s, Q); t += Math.max(0, 2.3 - aire(g, Q.x, Q.z, 2.3)); } e.apuro = Math.min(60, t * 8); }
  return e.apuro;
}
const esquina = (g, n) => n.aire ??= aire(g, n.x, n.z, 7);

export function truckRoute(g, x, z, h, bx, bz, tope = 40000) {
  const G = g.graph, road = e => e.road.kind !== 'track' && !/motorway/.test(e.road.kind), A = G.nearest(x, z, 3, road), B = G.nearest(bx, bz, 3, road);
  if (!A || !B) return null;
  const alVertedero = !!g.missions?.rec?.site;   // de camino a descargar se prefieren las calles que `despejaRutas` ya dejó sin postes en las esquinas
  const a = G.pointAt(A.e, A.s, {}), dir0 = A.e.oneway || a.tx * Math.sin(h) + a.tz * Math.cos(h) >= 0 ? 1 : -1;
  const line = (e, dir, s0, s1) => { // puntos de la arista entre dos distancias, en el sentido de la marcha
    const out = [], n = e.pts.length / 2; for (let i = 0; i < n; i++) { const k = dir > 0 ? i : n - 1 - i; if (e.cum[k] >= Math.min(s0, s1) && e.cum[k] <= Math.max(s0, s1)) out.push(e.pts[k * 2], e.pts[k * 2 + 1]); } return out;
  };
  if (A.e === B.e && (B.s - A.s) * dir0 > 0) return Object.assign([x, z, ...line(A.e, dir0, A.s, B.s), bx, bz], { aristas: [{ e: A.e, dir: dir0 }] });
  const key = (e, d) => e.id * 2 + (d > 0 ? 1 : 0), cost = new Map(), came = new Map(), open = [], done = new Set();
  const push = (k, v) => { let i = open.length; open.push([k, v]); while (i) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
  const pop = () => { const t = open[0], l = open.pop(); if (open.length) { open[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[i][0] <= open[c][0]) break; [open[c], open[i]] = [open[i], open[c]]; i = c; } } return t; };
  cost.set(key(A.e, dir0), 0); push(0, { e: A.e, dir: dir0 }); let end = null, it = 0;
  while (open.length && it++ < tope) {
    const [c, o] = pop(), k = key(o.e, o.dir); if (done.has(k)) continue; done.add(k);
    if (o.e === B.e && it > 1) { end = o; break; }
    const n = o.dir > 0 ? o.e.b : o.e.a, q = G.pointAt(o.e, o.dir > 0 ? o.e.len - 0.1 : 0.1, {}), hx = q.tx * o.dir, hz = q.tz * o.dir;
    for (const t of n.out) {
      if (t.e === o.e || !road(t.e)) continue;
      const u = G.pointAt(t.e, t.dir > 0 ? 0.1 : t.e.len - 0.1, {}), cs = (u.tx * hx + u.tz * hz) * t.dir; if (cs < -0.6) continue;
      const kk = key(t.e, t.dir), nc = c + t.e.cost * (alVertedero && t.e.barrida ? 0.6 : 1) * (freePlan(t.e) < 3 ? 40 : freePlan(t.e) < 3.6 ? 5 : freePlan(t.e) < 4.5 ? 3 : freePlan(t.e) < 5 ? 2 : 1) + apuro(g, t.e) + (cs < 0.6 ? 3 + Math.max(0, 6.4 - esquina(g, n)) * 7 : 0);   // en calles estrechas el camión gira mal
      if (nc < (cost.get(kk) ?? Infinity)) { cost.set(kk, nc); came.set(kk, o); push(nc, { e: t.e, dir: t.dir }); }
    }
  }
  if (!end) return G.route(x, z, bx, bz);
  const path = []; for (let o = end; o; o = came.get(key(o.e, o.dir))) path.unshift(o);
  const out = [x, z]; path.forEach((o, i) => out.push(...(i === 0 ? line(o.e, o.dir, A.s, o.dir > 0 ? o.e.len : 0) : i === path.length - 1 ? line(o.e, o.dir, o.dir > 0 ? 0 : o.e.len, B.s) : line(o.e, o.dir, 0, o.e.len))));
  out.push(bx, bz); out.aristas = path; out.coste = cost.get(key(end.e, end.dir)); return out;
}

// punto de descarga: la calle más próxima al centro de un área industrial real, la que quede más cerca por carretera
export function dumpSite(g, x, z, h) {
  const list = [];
  for (const a of g.d.areas) {
    if (a.cls !== 'industrial') continue;
    const cx = (a.bbox[0] + a.bbox[2]) / 2, cz = (a.bbox[1] + a.bbox[3]) / 2, size = (a.bbox[2] - a.bbox[0]) * (a.bbox[3] - a.bbox[1]), dist = Math.hypot(cx - x, cz - z);
    if (size > 12000 && dist > 350 && dist < 6000) list.push({ a, cx, cz, dist });
  }
  let best = null, bl = Infinity;
  for (const { a, cx, cz, dist } of list.sort((p, q) => p.dist - q.dist).slice(0, 14)) {
    if (dist > bl) break;
    const nr = g.graph.nearest(cx, cz, 2, e => e.road.kind !== 'track' && !/motorway|trunk/.test(e.road.kind) && freePlan(e) >= 5); if (!nr || nr.d > 220) continue;
    const p = g.graph.pointAt(nr.e, nr.s, {}), w = truckRoute(g, x, z, h, p.x, p.z); if (!w) continue;
    let l = 0; for (let i = 2; i < w.length; i += 2) l += Math.hypot(w[i] - w[i - 2], w[i + 1] - w[i - 1]);
    l = Math.max(l, dist) + (w.coste || 0) * 6;   // no gana el más cercano si para llegar hay que meterse por callejones
    if (l < bl) { bl = l; best = { x: p.x, z: p.z, name: a.name }; }
  }
  return best;
}

// residuos sueltos: cajitas con gravedad
class Bits {
  constructor(scene) {
    this.n = 140; this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.17, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.8 }), this.n);
    this.m.frustumCulled = false; this.m.castShadow = true; this.p = []; this.i = 0; this.o = new THREE.Object3D(); this.c = new THREE.Color(); scene.add(this.m);
    this.o.scale.setScalar(0); this.o.updateMatrix(); for (let i = 0; i < this.n; i++) { this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, this.c); }
  }
  add(x, y, z, vx, vy, vz, floor, life, col) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.p[i] = { x, y, z, vx, vy, vz, floor, life, r: Math.random() * 6, s: 0.6 + Math.random() * 1.1 };
    this.m.setColorAt(i, this.c.set(col)); this.m.instanceColor.needsUpdate = true;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const b = this.p[i]; if (!b) continue; any = true;
      b.life -= dt; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < b.floor) { b.y = b.floor; b.vy = 0; b.vx *= 0.6; b.vz *= 0.6; } else b.r += dt * 4;
      this.o.position.set(b.x, b.y, b.z); this.o.rotation.set(b.r, b.r * 0.7, 0); this.o.scale.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 3) : 0); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix);
      if (b.life <= 0) this.p[i] = null;
    }
    if (any) this.m.instanceMatrix.needsUpdate = true;
  }
  dispose(scene) { scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
const BITC = { resto: ['#2c2f33', '#5b5f55', '#1d1f22', '#7b7468'], envases: ['#e8e8e8', '#e34b3f', '#3fa7e3', '#f2c230'], papel: ['#b98d5b', '#d9c8a4', '#f1efe8'], vidrio: ['#2e8b4f', '#6d4a22', '#b9d8cf'] };

const PH = [['out', 0.9], ['grab', 0.4], ['lift', 1.6], ['tip', 0.9], ['shake', 1.0], ['back', 0.8], ['down', 1.4], ['in', 0.8]];

export class Recogida {
  constructor(g, plan, target) {
    this.g = g; this.plan = plan; this.target = target; this.done = 0; this.load = 0; this.prec = []; this.wrong = 0; this.op = null; this.dump = null;
    this.group = new THREE.Group(); g.scene.add(this.group); this.bits = new Bits(g.scene);
    this.obstacles = []; this.bins = [];
    plan.islands.forEach((I, k) => I.bins.forEach(b => {
      const m = buildBin(b.kind), y = g.world.groundAt(b.x, b.z); m.position.set(b.x, y, b.z); m.rotation.y = I.h; this.group.add(m);
      const o = { ...b, k, y, h: I.h, mesh: m, full: true }; this.bins.push(o); this.obstacles.push([b.x, b.z, 0.72]);
    }));
    this.box = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.85, side: THREE.DoubleSide, fog: false, depthWrite: false })); g.scene.add(this.box);
    $('gar').hidden = false; $('garm').textContent = FRACTIONS[target].name; $('gari').style.background = FRACTIONS[target].body;
    if ($('te')) $('te').hidden = false; document.body.classList.add('basura');
    this.truck().beacon = true; this.setLoad(0); g.obsAt = null;
  }
  truck() { return this.g.player.mesh.userData.arm; }
  get current() { return this.bins.find(b => b.k === this.done && b.kind === this.target); }
  setLoad(kg) { const p = this.g.player, s = p.spec; this.load = kg; p.m = s.mass + kg; p.Iz = p.m * (s.L * s.L + s.W * s.W) / 12 * 1.15; $('garb').style.width = `${Math.min(100, kg / this.capacity * 100)}%`; $('gart').textContent = `${(kg / 1000).toFixed(1).replace('.', ',')} t`; }
  get capacity() { return this.plan.islands.length * FRACTIONS[this.target].kg; }
  // GPS: el trazado de la ruta si se va por él; si no, camino hasta la calle del siguiente contenedor
  route() {
    const g = this.g, P = g.player.pos, r = this.plan, I = r.islands[this.done]; if (!I) return null;
    let bi = -1, bd = 14, bs = 0;
    for (let i = 0; i < r.cum.length - 1; i++) {
      if (r.cum[i] > I.along) break;
      const q = segDist(P.x, P.z, r.pts[i * 2], r.pts[i * 2 + 1], r.pts[i * 2 + 2], r.pts[i * 2 + 3]);
      if (q.d < bd - 0.01 || (bi >= 0 && q.d < bd + 1.5)) { bd = Math.min(bd, q.d); bi = i; bs = q.t; }
    }
    const c = this.stopPoint(I);
    if (bi >= 0) { const out = [P.x, P.z]; for (let i = bi + 1; i < r.cum.length && r.cum[i] < I.along; i++) out.push(r.pts[i * 2], r.pts[i * 2 + 1]); out.push(c.x, c.z); return out; }
    const b = this.pointAlong(Math.max(0, I.along - 40)), way = truckRoute(g, P.x, P.z, g.player.heading, b.x, b.z); return way ? [...way, c.x, c.z] : null;
  }
  pointAlong(s) { const r = this.plan; let i = 0; while (i < r.cum.length - 2 && r.cum[i + 1] < s) i++; const k = (s - r.cum[i]) / (r.cum[i + 1] - r.cum[i] || 1); return { x: r.pts[i * 2] + (r.pts[i * 2 + 2] - r.pts[i * 2]) * k, z: r.pts[i * 2 + 1] + (r.pts[i * 2 + 3] - r.pts[i * 2 + 1]) * k }; }
  // centro del camión cuando el brazo queda frente al contenedor, a 0,9 m
  stopPoint(I) { const fx = Math.sin(I.h), fz = Math.cos(I.h), W = this.g.player.spec.W, off = W / 2 + BIN.w / 2 + 0.9; return { x: I.x + fz * off - fx * ARM_Z, z: I.z - fx * off - fz * ARM_Z }; }
  drawBox() {
    const I = this.plan.islands[this.done]; this.box.visible = !!I && !this.op; if (!I) return;
    const c = this.stopPoint(I), fx = Math.sin(I.h), fz = Math.cos(I.h), sp = this.g.player.spec, hw = sp.W / 2 + 0.25, hl = sp.L / 2 + 0.3, w = 0.16, pos = [];
    const at = (u, v) => { const x = c.x + fx * u - fz * v, z = c.z + fz * u + fx * v; return [x, this.g.world.groundAt(x, z) + 0.07, z]; };
    const strip = (u0, v0, u1, v1) => { // tira de 16 cm pegada al suelo
      const n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 0.5), du = (u1 - u0) / n, dv = (v1 - v0) / n, l = Math.hypot(du, dv), pu = -dv / l * w, pv = du / l * w;
      for (let i = 0; i < n; i++) { const a = [u0 + du * i, v0 + dv * i], b = [a[0] + du, a[1] + dv]; pos.push(...at(a[0], a[1]), ...at(b[0], b[1]), ...at(a[0] + pu, a[1] + pv), ...at(b[0], b[1]), ...at(b[0] + pu, b[1] + pv), ...at(a[0] + pu, a[1] + pv)); }
    };
    strip(-hl, -hw, hl, -hw); strip(hl, -hw, hl, hw); strip(hl, hw, -hl, hw); strip(-hl, hw, -hl, -hw);
    strip(ARM_Z, hw, ARM_Z, hw + 0.7); // flecha del brazo
    this.box.geometry.dispose(); this.box.geometry = new THREE.BufferGeometry(); this.box.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.box.geometry.computeBoundingSphere();
  }
  // posición de un contenedor respecto al brazo: along (+ hay que avanzar), gap (hueco lateral), ang
  rel(b) {
    const p = this.g.player, f = p.forward, dx = b.x - p.pos.x, dz = b.z - p.pos.z;
    return { along: dx * f.x + dz * f.y - ARM_Z, gap: -dx * f.y + dz * f.x - p.spec.W / 2 - BIN.w / 2, ang: Math.abs(angDiff(p.heading, b.h)) };
  }
  hint() {
    const b = this.current, p = this.g.player; if (!b) return null;
    const r = this.rel(b), far = Math.hypot(b.x - p.pos.x, b.z - p.pos.z);
    if (far > 28) return { t: `Sigue el GPS · ${Math.round(far)} m`, ok: false };
    const m = (v) => `${Math.abs(v).toFixed(1).replace('.', ',')} m`;
    if (r.ang > 0.45) return { t: 'Ponte paralelo a la acera, con los contenedores a tu derecha', ok: false, r };
    if (r.gap < 0.15) return { t: 'Demasiado cerca: sepárate un poco de la acera', ok: false, r };
    if (Math.abs(r.along) > 0.6) return { t: r.along > 0 ? `Avanza ${m(r.along)}` : `Te has pasado: retrocede ${m(r.along)}`, ok: false, r };
    if (r.gap > 3.1) return { t: `Arrímate ${m(r.gap - 2.6)} a la acera`, ok: false, r };
    if (p.speed > 0.6) return { t: 'Alineado: frena del todo', ok: false, r };
    return { t: TOCA ? '¡Alineado! Toca el botón amarillo' : 'Alineado: pulsa E para usar el brazo', ok: true, r };
  }
  action() {
    const g = this.g; if (this.op || this.dump) return;
    if (this.done >= this.plan.islands.length) return this.tryDump();
    const h = this.hint(); if (!h) return;
    if (!h.ok) {
      // ¿ha apuntado a otro contenedor de la isla?
      const w = this.bins.find(b => b.k === this.done && b.kind !== this.target && Math.abs(this.rel(b).along) < 0.6 && g.player.speed < 0.6 && this.rel(b).gap < 3.1);
      if (w) { this.wrong++; g.hud.toast(`Ese es el de ${FRACTIONS[w.kind].name}. Hoy toca ${FRACTIONS[this.target].name}.`); } else g.hud.toast(h.t, 1.8);
      return;
    }
    const b = this.current, q = Math.max(0, 1 - Math.max(0, Math.abs(h.r.along) - 0.12) / 0.6) * (1 - Math.min(0.3, h.r.ang));
    this.prec.push(q);
    g.player.mesh.updateMatrixWorld(true); g.player.mesh.attach(b.mesh);
    const o = b.mesh; this.op = { b, i: 0, t: 0, from: { p: o.position.clone(), ry: Math.atan2(Math.sin(b.h - g.player.heading), Math.cos(b.h - g.player.heading)) } };
    o.rotation.set(0, this.op.from.ry, 0, 'ZYX');
    this.truck().working = true; g.camHint = 0.42; g.hud.toast(q > 0.9 ? '¡Alineación perfecta!' : q > 0.6 ? 'Buena alineación' : 'Justito, pero vale', 1.6, true);
  }
  animate(dt) {
    const O = this.op, arm = this.truck(), o = O.b.mesh, W = this.g.player.spec.W, H = BIN.h - 0.15;
    O.t += dt; let [name, dur] = PH[O.i];
    while (O.t > dur) { O.t -= dur; O.i++; if (O.i >= PH.length) return this.finishOp(); [name, dur] = PH[O.i]; if (name === 'shake') this.g.audio.thump(0.5); if (name === 'grab') this.g.audio.thump(0.25); }
    const t = smooth(O.t / dur), F = O.from.p, T = { x: -W / 2 - BIN.w / 2 - 0.1, y: 1.95, z: ARM_Z }, stowX = -W / 2 - 0.14 - BIN.w / 2;
    const mix = (a, b, k) => a + (b - a) * k;
    // pose del contenedor: k = recorrido de subida; a = vuelco alrededor de su borde superior interior
    const bin = (k, a) => {
      const x = mix(F.x, T.x, smooth(k * 1.4)), y = mix(F.y, T.y, k), z = mix(F.z, T.z, k), px = BIN.w / 2, py = H, c = Math.cos(a), s = Math.sin(a);
      o.position.set(x + px - (px * c - py * s), y + py - (px * s + py * c), z); o.rotation.set(0, mix(O.from.ry, 0, k), a, 'ZYX');
      const gy = 0.95; arm.pose(o.position.x - gy * s, o.position.y + gy * c, o.position.z, a, o.rotation.y, 1);
      o.userData.hinge.rotation.z = Math.min(1.9, Math.max(0, -a - 0.5) * 1.3);
    };
    const A = -2.35;
    if (name === 'out') { arm.reach(t); arm.pose(mix(stowX, F.x, t), mix(1.15, F.y + 0.95, t), mix(ARM_Z, F.z, t), 0, O.from.ry * t, 1 - Math.min(1, t * 2)); }
    else if (name === 'grab') { arm.reach(1); arm.pose(F.x, F.y + 0.95, F.z, 0, O.from.ry, t); }
    else if (name === 'lift') bin(t, 0);
    else if (name === 'tip') bin(1, A * t);
    else if (name === 'shake') { bin(1, A + Math.sin(O.t * 22) * 0.07); this.spill(); }
    else if (name === 'back') bin(1, A * (1 - t));
    else if (name === 'down') bin(1 - t, 0);
    else { arm.reach(1 - t); arm.pose(mix(F.x, stowX, t), mix(F.y + 0.95, 1.15, t), mix(F.z, ARM_Z, t), 0, O.from.ry * (1 - t), Math.max(0, 1 - Math.abs(t * 2 - 1))); }
    this.hydro = name === 'grab' || name === 'shake' ? 0.25 : 1;
  }
  spill() {
    const p = this.g.player, m = p.mesh; for (let i = 0; i < 2; i++) {
      const v = new THREE.Vector3(-0.35 + Math.random() * 0.9, 3.5, ARM_Z + (Math.random() - 0.5) * 1.1); m.localToWorld(v);
      const c = BITC[this.target]; this.bits.add(v.x, v.y, v.z, 0, -0.5, 0, p.y + 1.7, 0.75, c[Math.floor(Math.random() * c.length)]);
    }
  }
  finishOp() {
    const g = this.g, b = this.op.b; this.group.attach(b.mesh); b.mesh.position.set(b.x, b.y, b.z); b.mesh.rotation.set(0, b.h, 0); b.mesh.userData.hinge.rotation.z = 0; b.full = false;
    this.op = null; this.hydro = 0; this.truck().stow(); this.truck().working = false; g.camHint = 0; this.setLoad(this.load + FRACTIONS[this.target].kg);
    this.done++; g.audio.chime(); g.missions.recNext();
  }
  startDump(site) { this.site = site; this.hasta = 0; }
  // camino a la planta: se sigue el que va guardado; si uno se ha salido, el trozo hasta volver a él
  viaje() {
    const g = this.g, P = g.player.pos, V = this.site.viaje; if (!V) return truckRoute(g, P.x, P.z, g.player.heading, this.site.x, this.site.z);
    let b = this.hasta, bd = Infinity; for (let i = Math.max(0, this.hasta - 40); i < V.length - 2; i += 2) { const q = segDist(P.x, P.z, V[i], V[i + 1], V[i + 2], V[i + 3]).d; if (q < bd - 0.5) { bd = q; b = i; } }
    if (bd < 15) { this.hasta = b; return [P.x, P.z, ...V.slice(b + 2)]; }
    let k = b + 2, l = 0; while (k < V.length - 2 && l < 120) { l += Math.hypot(V[k + 2] - V[k], V[k + 3] - V[k + 1]); k += 2; }
    const w = truckRoute(g, P.x, P.z, g.player.heading, V[k], V[k + 1]); return w ? [...w, ...V.slice(k + 2)] : [P.x, P.z, ...V.slice(k)];
  }
  // metros que faltan hasta la planta, por el camino guardado
  restan() { const V = this.site?.viaje; if (!V || this.dump) return 0; let l = 0; for (let i = this.hasta; i < V.length - 2; i += 2) l += Math.hypot(V[i + 2] - V[i], V[i + 3] - V[i + 1]); return l; }
  // el viaje real es largo: se puede saltar hasta los últimos setecientos metros
  atajo() {
    const V = this.site?.viaje, g = this.g; if (!V || this.restan() < 1500) return;
    let i = V.length - 2, l = 0; while (i > 2 && l < 700) { l += Math.hypot(V[i] - V[i - 2], V[i + 1] - V[i - 1]); i -= 2; }
    const h = Math.atan2(V[i + 2] - V[i], V[i + 3] - V[i + 1]), o = carrilDe(g, V[i], V[i + 1], h);
    g.player.place(V[i] - Math.cos(h) * o, V[i + 1] + Math.sin(h) * o, h); g.resetCamera(); g.traffic.clear(); g.people.list.length = 0; g.obsAt = null;
    this.hasta = i; this.dumpLen = l; g.missions.recRoute(); g.hud.banner(this.site.name, 'Estás llegando a la entrada.', 4);
  }
  tryDump() {
    const p = this.g.player, S = this.site; if (!S) return;
    if (Math.hypot(S.x - p.pos.x, S.z - p.pos.z) > DUMP_R) return this.g.hud.toast('Acércate más a la zona de descarga', 1.8);
    if (p.speed > 0.6) return this.g.hud.toast('Frena del todo antes de abrir el portón', 1.8);
    this.dump = { t: 0, load: this.load }; this.truck().working = true; this.g.camHint = 0.35;
  }
  // devuelve true cuando la ruta ha terminado
  update(dt) {
    // la acera se carga por zonas: los contenedores se asientan sobre ella cuando ya existe
    if ((this.seatT = (this.seatT || 0) - dt) <= 0) {
      this.seatT = 0.5; const P = this.g.player.pos;
      for (const b of this.bins) if (this.op?.b !== b && Math.hypot(b.x - P.x, b.z - P.z) < 400) { const y = this.g.world.groundAt(b.x, b.z); if (Math.abs(y - b.y) > 0.01) { b.y = y; b.mesh.position.y = y; } }
    }
    const g = this.g, p = g.player; this.bits.update(dt);
    if (this.op) this.animate(dt);
    if (this.dump) {
      const D = this.dump, t = D.t += dt; this.hydro = t < 7 ? 1 : 0.3; this.truck().gate(t < 1.6 ? smooth(t / 1.6) : t > 6.2 ? 1 - smooth((t - 6.2) / 1.6) : 1);
      if (t > 1.4 && t < 5.4) {
        this.setLoad(D.load * (1 - (t - 1.4) / 4));
        for (let i = 0; i < 2; i++) { const v = new THREE.Vector3((Math.random() - 0.5) * 1.8, 1.4 + Math.random() * 1.6, -p.spec.L / 2 + 0.5); p.mesh.localToWorld(v); const f = p.forward, k = 1.5 + Math.random() * 2, c = BITC[this.target]; this.bits.add(v.x, v.y, v.z, -f.x * k, 0.4, -f.y * k, g.world.groundAt(v.x - f.x * 1.5, v.z - f.y * 1.5) + 0.1 + Math.random() * 0.5, 9, c[Math.floor(Math.random() * c.length)]); }
      } else if (t >= 5.4 && this.load) this.setLoad(0);
      if (t > 7.9) { this.hydro = 0; this.truck().working = false; g.camHint = 0; return true; }
    }
    if (this.op || this.dump) { p.vel.set(0, 0); p.yawRate = 0; }
    const n = this.plan.islands.length, h = this.done < n ? this.hint() : null, el = $('garh');
    if (!this.op && !this.dump) g.camHint = h?.r && h.r.ang < 0.45 ? 0.3 : 0; // al arrimarse, la cámara se abre para ver los contenedores
    const S = this.site, near = S && Math.hypot(S.x - p.pos.x, S.z - p.pos.z) < DUMP_R;
    const txt = this.op ? 'Recogiendo…' : this.dump ? 'Descargando…' : h ? h.t : near ? TOCA ? 'Frena y toca el botón amarillo' : 'Frena y pulsa E para descargar' : 'Camión lleno: ve a descargar';
    if (S && (this.metrosT = (this.metrosT || 0) - dt) <= 0) { this.metrosT = 1; const m = this.restan(), b = $('gars'); b.hidden = m < 1500; if (m >= 1500) b.textContent = `Saltar hasta la entrada (faltan ${(m / 1000).toFixed(1).replace('.', ',')} km)`; }
    if (el.textContent !== txt) el.textContent = txt; el.classList.toggle('ok', !!(h?.ok || (near && p.speed < 0.6) || this.op || this.dump));
    // regla de alineación: la aguja se centra cuando el brazo queda frente al contenedor
    const gr = $('garr'), show = !!h?.r && !this.op; gr.hidden = !show; if (show) $('garn').style.left = `${50 + Math.max(-48, Math.min(48, h.r.along * 8))}%`;
    $('garc').textContent = `${this.done} de ${n}`;
    return false;
  }
  score(time) {
    // ritmo de referencia: 5 m/s de media más 20 s por parada; el trayecto de descarga cuenta a 9 m/s
    const n = this.plan.islands.length, par = this.plan.len / 5 + n * 20 + (this.dumpLen || 0) / 9 + 25;
    const pr = this.prec.reduce((a, b) => a + b, 0) / Math.max(1, this.prec.length), tm = Math.max(0, Math.min(1, 1 - (time - par) / par)), dm = Math.max(0, 1 - (this.g.player.damage) * 2.5);
    return { total: Math.max(0, Math.round(pr * 40 + tm * 35 + dm * 25 - this.wrong * 3)), pr, tm, dm };
  }
  dispose() {
    const g = this.g; if (this.op) { this.group.attach(this.op.b.mesh); this.op = null; }
    g.scene.remove(this.group, this.box); this.box.geometry.dispose(); this.bits.dispose(g.scene);
    const a = this.truck(); if (a) { a.stow(); a.gate(0); a.working = a.beacon = false; }
    g.player.m = g.player.spec.mass; g.camHint = 0; $('gar').hidden = $('gars').hidden = true; if ($('te')) $('te').hidden = true; document.body.classList.remove('basura'); g.obsAt = null; this.hydro = 0;
  }
}

// En las calles estrechas por las que pasa un recorrido no se aparca: con un coche en el cordón no quedan ni los 2,5 m del camión.
// En las esquinas donde gira tampoco hay farola ni árbol pegados al bordillo: los barre el costado. Cuenta también el viaje al vertedero.
export function despejaRutas(g) {
  const d = g.d, pasillo = w => {   // calles estrechas: en lo que barre la caja no hay postes (en la realidad van en la pared)
    for (let i = 0; i < w.length - 2; i += 2) {
      const x = w[i], z = w[i + 1], a = w[i + 2] - x, b = w[i + 3] - z, L2 = a * a + b * b; if (L2 < 1) continue;
      const sep = q => { const t = Math.max(0, Math.min(1, ((q[0] - x) * a + (q[1] - z) * b) / L2)); return Math.hypot(x + a * t - q[0], z + b * t - q[1]); }, lejos = q => sep(q) > 3.4, fuera = q => sep(q) > 2.9, sitio = q => sep(q) > 4.6;   // señales y semáforos de las fotos de calle: algunos caen en plena calzada por el error del GPS
      const A = d.chunkOf(Math.min(x, x + a) - 4, Math.min(z, z + b) - 4), B = d.chunkOf(Math.max(x, x + a) + 4, Math.max(z, z + b) + 4);
      for (let j = Math.max(0, A[1]); j <= Math.min(d.nz - 1, B[1]); j++) for (let h = Math.max(0, A[0]); h <= Math.min(d.nx - 1, B[0]); h++) for (const by of [d.lampsBy, d.treesBy, d.adornosBy, d.signsBy, d.propsBy, d.cochesBy]) { const k = d.key(h, j), vale = by === d.cochesBy ? sitio : by === d.signsBy || by === d.propsBy ? fuera : lejos; if (by[k] && !by[k].every(vale)) by[k] = by[k].filter(vale); }
    }
  }, esquinas = w => {
    const n = w.length / 2; for (let i = 1; i < n - 1; i++) {
      const x = w[i * 2], z = w[i * 2 + 1], va = (s) => { let k = i, l = 0; while (k + s >= 0 && k + s < n && l < 7) { l += Math.hypot(w[k * 2] - w[(k + s) * 2], w[k * 2 + 1] - w[(k + s) * 2 + 1]); k += s; } const a = w[k * 2] - x, b = w[k * 2 + 1] - z, L = Math.hypot(a, b) || 1; return [a / L, b / L]; };
      const [a, b] = va(-1), [c, e] = va(1); if (-(a * c + b * e) > 0.9) continue;
      const lejos = (q) => { const u = q[0] - x, v = q[1] - z;
        { const t = u * c + v * e, lx = u - c * t, lz = v - e * t; if (t > 0 && t < 26 && Math.hypot(lx, lz) < 5.6 && lx * a + lz * b < 0) return false; }   // al salir de la curva el camión se abre hacia fuera
        if (Math.hypot(u, v) > 12) return true; const m = (p, r) => { const t = Math.max(0, u * p + v * r); return Math.hypot(u - p * t, v - r * t); }; 
        const fr = -(u * a + v * b); if (fr > 0 && fr < 8.5 && Math.abs(u * b - v * a) < 2.4) return false;   // enfrente de una T: el morro asoma antes de girar
        return Math.min(m(a, b), m(c, e)) > 5.4; };
      const [i0, j0] = d.chunkOf(x, z); for (let j = j0 - 1; j <= j0 + 1; j++) for (let h = i0 - 1; h <= i0 + 1; h++) if (h >= 0 && j >= 0 && h < d.nx && j < d.nz) for (const by of [d.lampsBy, d.treesBy, d.adornosBy, d.signsBy, d.propsBy]) { const k = d.key(h, j); if (!by[k].every(lejos)) by[k] = by[k].filter(lejos); }
    }
  };
  const quita = e => { const p = e.road.park; e.road.park = e.road.park0 = 0; e.road.libre = true; if (e.road.cordon && e.road.width - 2.1 * ((p & 1) + (p >> 1)) >= 3.3) e.road.park = p; }, limpia = w => {
    for (const { e } of w.aristas) e.barrida = true;
    for (const { e } of w.aristas) if (e.road.park0 && freePlan(e) < 4.2) quita(e); else if (e.road.park && freeWidth(e) < 3.3) e.road.park = 0;   // los coches que se ven en la foto se quedan si el camión cabe
    // y si uno se equivoca de calle, que tampoco se quede encajado en la de al lado
    for (let i = 0; i < w.length; i += 2) for (const e of g.graph.edgesNear(w[i], w[i + 1], 1)) if ((e.road.park0 && freePlan(e) < 3 || e.road.park && freeWidth(e) < 3) && Math.min(Math.hypot(e.a.x - w[i], e.a.z - w[i + 1]), Math.hypot(e.b.x - w[i], e.b.z - w[i + 1])) < 45) quita(e);
    esquinas(w); pasillo(w);
  };
  for (const m of g.routes) if (m.via?.length > 1) {
    const { via } = m; let [x, z, h = 0] = via[0], i = 1;
    for (; i < via.length; i++) { const w = truckRoute(g, x, z, h, via[i][0], via[i][1]), l = w?.length; if (!w?.aristas) break; limpia(w); x = w[l - 2]; z = w[l - 1]; h = Math.atan2(x - w[l - 4], z - w[l - 3]); }
    m.plan = i === via.length ? planTour(g, via, m.n, m.target, m.seed) : null;   // las paradas ya no cambian: el viaje al vertedero sale de la última
    for (const I of m.plan?.islands || []) (d.paradas ||= []).push([I.x, I.z]);
    const J = d.viajes?.[m.pueblo], I = m.plan?.islands.at(-1);
    if (J && I) {   // a la planta de verdad: el camino viene calculado de casa, aquí solo se despeja
      const V = []; let x = 0, z = 0; for (let i = 0; i < J.p.length; i += 2) { x += J.p[i]; z += J.p[i + 1]; V.push(x / 10, z / 10); }
      V.aristas = []; const ya = new Set(); for (let i = 0; i < V.length - 2; i += 2) { const q = g.graph.nearest((V[i] + V[i + 2]) / 2, (V[i + 1] + V[i + 3]) / 2, 1); if (q && q.d < 2 && !ya.has(q.e)) { ya.add(q.e); V.aristas.push({ e: q.e }); } }
      limpia(V); { const X = V.at(-2), Z = V.at(-1); for (const k in d.cochesBy) if (d.cochesBy[k].length) d.cochesBy[k] = d.cochesBy[k].filter(c => Math.hypot(c[0] - X, c[1] - Z) > 18); }   // y sitio para maniobrar en la descarga
      m.plan.site = { x: V.at(-2), z: V.at(-1), name: J.nombre, viaje: V }; continue;
    }
    const S = I && dumpSite(g, I.x, I.z, I.h), w = S && truckRoute(g, I.x, I.z, I.h, S.x, S.z); if (w?.aristas) { limpia(w); m.plan.site = S; }
  }
  colocarAdornos(g.world, g.scene);   // el mobiliario, ya sin lo que estorbaba
}

// Rutas del menú: una por pueblo, escrita en su ficha (data/pueblos/<id>.json)
export function garbageRoutes(data) {
  return data.pueblos.filter(p => p.ruta).map(({ id, nombre, ruta: r }, i) => {
    const p = r.inicio ? { x: r.inicio[0], z: r.inicio[1] } : data.places.find(q => q.name === nombre);
    return p && { id: `basura-${i}`, pueblo: id, title: nombre, zone: `Hoy toca ${FRACTIONS[r.objetivo].name}`, target: r.objetivo, hour: r.hora, weather: r.tiempo, car: 'salicornia', brief: r.texto, n: r.cubos, garbage: true, seed: i + 3, start: { x: p.x, z: p.z }, via: r.via && Object.assign(r.via, { principal: !!r.principal, servicio: !!r.servicio }), stages: [] };
  }).filter(Boolean);
}
