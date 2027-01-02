// Conductor automático del ciclo de mejora: se carga dentro del juego y hace una ronda entera sin dibujar.
// Sigue el eje de las calles por su carril, para junto a cada contenedor, recoge y descarga. Lo que apunta sirve para buscar
// fallos del mapa o del juego, no para presumir de nota: si falla él, hay que arreglarlo a él.
import { collideCar } from '/src/collide.js';
import { G } from '/src/sky.js';
import { carril } from '/src/data.js';

const DT = 1 / 30, CARRIL = /foot|path|cycle|steps|pedes|track/, r1 = v => Math.round(v * 10) / 10;
const tramo = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1e-6))); return { t, d: Math.hypot(x - ax - ex * t, z - az - ez * t) }; };

export class Piloto {
  constructor(g, ruta) {
    this.g = g; g.play(); g.missions.start(g.routes[ruta]); g.renderer.setAnimationLoop(null);
    Object.assign(this, { T: 0, n: 0, quieto: 0, atras: 0, tras: 0, lado: 0, intentos: 0, golpes: [], paradas: [], atascos: [], ult: -9, espera: 0, km: 0 });
  }
  calzada(p) { const q = this.g.graph.nearest(p.x, p.z, 1); return q && q.d < q.e.road.width / 2 - 0.4; }
  // punto de la calle real más cercano en el sentido de la marcha, corrido a su carril
  carril(x, z, ux, uz) {
    const d = this.g.d; let m = null, md = 7;
    for (const r of d.roadsBy[d.key(...d.chunkOf(x, z))] || []) {
      if (CARRIL.test(r.kind) || x < r.bbox[0] - 9 || x > r.bbox[2] + 9 || z < r.bbox[1] - 9 || z > r.bbox[3] + 9) continue;
      for (let q = r.p, i = 0; i < q.length - 2; i += 2) {
        const ex = q[i + 2] - q[i], ez = q[i + 3] - q[i + 1], L = Math.hypot(ex, ez) || 1, c = (ex * ux + ez * uz) / L; if (Math.abs(c) < 0.85) continue;
        const k = tramo(x, z, q[i], q[i + 1], q[i + 2], q[i + 3]); if (k.d < md) { md = k.d; const s = Math.sign(c); m = { x: q[i] + ex * k.t, z: q[i + 1] + ez * k.t, r, s, ux: ex / L * s, uz: ez / L * s }; }
      }
    }
    if (!m) return [x, z]; const junta = m.r.oneway && this.juntas(m.r, x, z, ux, uz), o = m.r.oneway && !junta ? carril(m.r, m.s) : m.r.park && !m.r.oneway ? Math.min(1.9, carril(m.r, m.s) - (m.r.park & (m.s > 0 ? 1 : 2) ? 0.3 : 0)) : Math.max(0, Math.min(1.9, m.r.width / 4, m.r.width / 2 - 1.6)); return [m.x - m.uz * o, m.z + m.ux * o];
  }
  // ¿se está juntando esta calzada con la de sentido contrario? entonces hay que ir por la derecha
  juntas(yo, x, z, ux, uz) {
    const d = this.g.d; for (const r of d.roadsBy[d.key(...d.chunkOf(x, z))] || []) { if (r === yo || CARRIL.test(r.kind)) continue;
      for (let q = r.p, i = 0; i < q.length - 2; i += 2) { const ex = q[i + 2] - q[i], ez = q[i + 3] - q[i + 1], c = (ex * ux + ez * uz) / (Math.hypot(ex, ez) || 1); if ((r.oneway ? c < -0.8 : Math.abs(c) > 0.8) && tramo(x, z, q[i], q[i + 1], q[i + 2], q[i + 3]).d < 7.5) return true; } }
    return false;
  }
  manda(I) {
    const g = this.g, r = g.missions.rec, P = g.player, f = P.forward, v = P.vLong, isla = r.plan.islands[r.done]; let via, fin, along = 99, lat = 99;
    I.throttle = I.brake = 0; I.handbrake = false; if (r.op || r.dump) { I.handbrake = true; this.quieto = 0; return; }
    if (isla) {
      const c = fin = r.stopPoint(isla), fx = Math.sin(isla.h), fz = Math.cos(isla.h); via = r.route() || [P.pos.x, P.pos.z, c.x, c.z];
      along = (c.x - P.pos.x) * fx + (c.z - P.pos.z) * fz; lat = Math.abs((c.x - P.pos.x) * fz - (c.z - P.pos.z) * fx);
      if (along < 26 && along > -3 && lat < 6 && Math.cos(P.heading - isla.h) > 0.5) { const k = along < 9 ? along * 0.5 : 9; via = [P.pos.x, P.pos.z, c.x - fx * k, c.z - fz * k, c.x + fx * 20, c.z + fz * 20]; }
    } else { if (!this.entero && r.restan() > 1500) r.atajo();   // con `entero = true` conduce también los kilómetros hasta la planta
      fin = r.site; via = g.route || [P.pos.x, P.pos.z, fin.x, fin.z]; }
    const cerca = isla && along < 26 && along > -3 && lat < 6;
    // punto al que mirar: se proyecta el camión sobre el camino y se adelanta según la velocidad
    const mira = 5 + Math.max(0, v) * 0.6; let tx = via.at(-2), tz = via.at(-1), bi = 2, bt = 0, bd = 1e9, ac = 0;
    for (let i = 2; i < via.length && ac < 60; i += 2) { const k = tramo(P.pos.x, P.pos.z, via[i - 2], via[i - 1], via[i], via[i + 1]); if (k.d < bd - 0.01) { bd = k.d; bi = i; bt = k.t; } ac += Math.hypot(via[i] - via[i - 2], via[i + 1] - via[i - 1]); }
    let q = mira, cx = via[bi - 2] + (via[bi] - via[bi - 2]) * bt, cz = via[bi - 1] + (via[bi + 1] - via[bi - 1]) * bt, ux = f.x, uz = f.y;
    for (let i = bi; i < via.length; i += 2) { const l = Math.hypot(via[i] - cx, via[i + 1] - cz); if (l > 1e-3) { ux = (via[i] - cx) / l; uz = (via[i + 1] - cz) / l; } if (l >= q) { tx = cx + ux * q; tz = cz + uz * q; break; } q -= l; cx = via[i]; cz = via[i + 1]; }
    if (!cerca) [tx, tz] = this.carril(tx, tz, ux, uz);
    const dx = tx - P.pos.x, dz = tz - P.pos.z; let st = Math.max(-1, Math.min(1, Math.atan2(-f.y * dx + f.x * dz, f.x * dx + f.y * dz) * 2.4));
    const dist = Math.hypot(fin.x - P.pos.x, fin.z - P.pos.z), h = r.hint(), resto = isla ? (dist < 30 ? along : 99) : dist - 20; let vt = Math.max(2.2, 9 - Math.abs(st) * 7);
    if (isla ? dist < 30 && lat < 6 : dist < 40) vt = Math.min(vt, resto > 0.06 ? Math.max(0.35, Math.sqrt(resto * 1.6)) : 0);
    let freno = ''; const baja = (v, q) => { if (v < vt) { vt = v; if (v < 0.3) freno = q; } };
    for (const c of g.traffic.cars) { const ex = c.pos.x - P.pos.x, ez = c.pos.z - P.pos.z, u = ex * f.x + ez * f.y, w = Math.abs(-f.y * ex + f.x * ez); if (u > 3 && u < 14 && w < (Math.cos(c.heading - P.heading) < -0.4 ? 1.7 : 2)) baja(Math.max(0, (u - 8) * 0.8), `coche a ${r1(u)},${r1(w)} m, rumbo ${r1(Math.cos(c.heading - P.heading))}, ${r1(c.v ?? c.speed ?? 0)} m/s${c.wreck > 0 ? ', averiado' : c.stopT > 0 ? ', en parada' : ''}${c.rev > 0 ? ', retrocede' : ''}, espera ${r1(c.cara || 0)} s, intento ${c.veces || 0}`); }
    for (const p of g.people.list) { const ex = p.x - P.pos.x, ez = p.z - P.pos.z, u = ex * f.x + ez * f.y; if (u > 3.5 && u < 13 && Math.abs(-f.y * ex + f.x * ez) < 1.6 && (p.mode === 'cross' || this.calzada(p))) baja(Math.max(0, (u - 7) * 0.7), `peatón ${p.mode} en la calzada, ${r1(p.x)},${r1(p.z)}`); }
    this.freno = freno;
    if (this.atras > 0) { this.atras -= DT; I.steer = this.lado || -st * 0.9; I.brake = v < -2.5 ? 0 : 0.6; if (this.atras <= 0) this.tras = 1.2; } else {
      if (this.tras > 0) { this.tras -= DT; st = -this.lado * 0.9; } I.steer += (st - I.steer) * Math.min(1, DT * 6); const e = vt - v;
      if (vt < 0.05) { I.handbrake = true; I.brake = v > 0.3 ? 0.8 : 0; } else if (e > 0) I.throttle = Math.min(1, e * 0.6 + 0.15); else I.brake = v > 0.4 ? Math.min(1, -e * 0.5) : 0;
    }
    if (P.speed < 0.25) this.quieto += DT; else if (P.speed > 1) this.quieto = 0;
    if (isla) { if (h?.ok && P.speed < 0.25 && (Math.abs(h.r.along) < 0.14 || this.quieto > 1.5)) { const a = h.r; r.action(); if (r.op) { this.quieto = this.intentos = 0; this.paradas.push({ n: r.done + 1, t: Math.round(this.T), desvio: +a.along.toFixed(2), hueco: +a.gap.toFixed(2), x: r1(P.pos.x), z: r1(P.pos.z) }); } } }
    else if (dist < 24 && P.speed < 0.5) r.action();
    // detrás de un coche o ante un peatón se espera, como cualquiera; marcha atrás solo si no hay nadie delante o la cosa no se mueve
    if (this.quieto > (freno ? 14 : 2.5)) { this.quieto = 0; this.intentos++; if (this.intentos % 4) this.atras = 3; else { this.atascos.push({ t: Math.round(this.T), x: r1(P.pos.x), z: r1(P.pos.z), aviso: h?.t || 'descarga', por: freno || 'nada delante' }); g.respawn(); } }
  }
  golpe(fuerza) {
    const g = this.g, P = g.player, f = P.forward; let md = 9; this.lado = 0; const loc = o => [(o[0] - P.pos.x) * f.x + (o[1] - P.pos.z) * f.y, -(o[0] - P.pos.x) * f.y + (o[1] - P.pos.z) * f.x];
    for (const o of g.obstacles) { const [u, w] = loc(o); if (u > 2 && u < 5.6 && Math.abs(w) < 1.6 && u < md) { md = u; this.lado = w >= 0 ? 1 : -1; } }
    if (this.T - this.ult < 3) return; this.ult = this.T;
    const con = []; for (const o of g.obstacles) { const [u, w] = loc(o); if (Math.abs(u) < 5.6 && Math.abs(w) < 1.7 + o[2]) con.push(`${o[3] ? o[3].kind || o[3].type || 'suelto' : o[2] < 0.15 ? 'farola' : o[2] > 0.6 ? 'contenedor o coche' : 'árbol'} ${r1(o[0])},${r1(o[1])}`); }
    for (const b of g.d.buildingsNear(P.pos.x, P.pos.z)) for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) { let m = 9; for (const u of [-3.6, -1.8, 0, 1.8, 3.6]) m = Math.min(m, tramo(P.pos.x + f.x * u, P.pos.z + f.y * u, b.p[j], b.p[j + 1], b.p[i], b.p[i + 1]).d); if (m < 1.45) { con.push(b.choque ? 'obra' : `casa ${b.i}`); break; } }
    this.golpes.push({ t: Math.round(this.T), x: r1(P.pos.x), z: r1(P.pos.z), v: r1(P.speed), fuerza: +fuerza.toFixed(2), calle: g.graph.nearest(P.pos.x, P.pos.z, 1)?.e.road.width, con });
  }
  // avanza `seg` segundos de juego, o lo que dé tiempo en `ms` milisegundos reales
  async corre(seg, ms = 9000) {
    const g = this.g, P = g.player, I = g.input, t0 = performance.now();
    for (let n = 0; n < seg / DT && g.missions.rec && performance.now() - t0 < ms; n++) {
      if (n % 15 === 14) await new Promise(f => setTimeout(f, 0));   // el juego carga trozos de mapa entre fotogramas: sin esta pausa no llegan nunca
      this.T += DT; G.uTime.value += DT; this.manda(I); for (let i = 0; i < 4; i++) P.step(DT / 4, I); this.km += P.speed * DT / 1000;
      if (!g.obsAt || Math.hypot(P.pos.x - g.obsAt[0], P.pos.z - g.obsAt[1]) > 25) g.gatherObstacles();
      const h = collideCar(P, g.world, g.obstacles, g.debris); if (h > 0.05) this.golpe(h); P.settle(DT);
      g.traffic.update(DT, P, (c, k) => g.people.check(c, k)); g.people.update(DT, P); g.debris.update(DT); g.missions.update(DT); P.sync(DT); if (this.n++ % 6 === 0) g.world.update(P.pos, DT * 6, 4);
    }
    const t = document.body.innerText.match(/(\d+) puntos de 100[^\n]*?Alineación (\d+) %, puntualidad (\d+) %, camión intacto (\d+) %/), fin = !g.missions.rec;
    return { fin, puntos: t ? +t[1] : 0, alineacion: t ? +t[2] : 0, puntualidad: t ? +t[3] : 0, intacto: t ? +t[4] : 0, segundos: Math.round(this.T), km: +this.km.toFixed(2), golpes: this.golpes, atascos: this.atascos, paradas: this.paradas };
  }
}
