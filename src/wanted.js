// Fase 5 (primer bloque): la policía reacciona fuera de las misiones.
// Delitos: llevarse un coche del tráfico (su conductor llama a la policía) y embestir a la policía. Cada delito sube
// una estrella (máximo 3). Con estrellas salen patrullas detrás del jugador que le persiguen por la red de calles, en
// coche o a pie. Se escapa estando 15 s (más 5 por estrella) sin ninguna patrulla a menos de 250 m; le detienen si una
// patrulla está a menos de 8 m con el jugador parado (o a pie) 3 s. Detenido: multa simbólica y se acaba la persecución.
import { makePoliceMesh } from './traffic.js';

export class Wanted {
  constructor(game) {
    this.g = game; this.level = 0; this.cops = []; this.free = 0; this.caught = 0; this.spawnT = 0; this.hitCd = 0;
    const el = this.el = document.createElement('div'); el.id = 'wanted';
    el.style.cssText = 'position:absolute;top:58px;right:22px;font:800 26px system-ui;letter-spacing:4px;color:#ffd23f;text-shadow:0 2px 6px #000a;display:none;pointer-events:none';
    document.getElementById('hud').appendChild(el);
  }
  // un delito (con su posición, por si en el futuro cuenta quién lo ve)
  crime(kind, x, z) {
    if (this.g.missions.m) return;            // las misiones llevan su propia policía
    this.level = Math.min(3, this.level + 1); this.free = 0; this.spawnT = Math.min(this.spawnT, 1.5);
    this.g.hud.toast(kind === 'robo' ? 'El conductor ha llamado a la policía' : '¡Has embestido a la policía!', 2.2, true);
    this.show();
  }
  show() { this.el.style.display = this.level ? 'block' : 'none'; this.el.textContent = '★'.repeat(this.level) + '☆'.repeat(3 - this.level); }
  clear(msg) {
    for (const c of this.cops) if (this.g.traffic.cars.includes(c)) { c.chase = false; c.keep = false; c.target = 12; }
    this.cops = []; this.level = 0; this.free = 0; this.caught = 0; this.g.traffic.chaseTarget = null; this.g.sirenLevel = 0; this.show();
    if (msg) this.g.hud.toast(msg, 2.6, true);
  }
  spawnCop() {
    const g = this.g, F = g.focus, f = F.forward, back = 140 + Math.random() * 80;
    const nr = g.graph.nearest(F.pos.x - f.x * back, F.pos.z - f.y * back, 2, (e) => e.road.kind !== 'track' && e.road.kind !== 'path');
    if (!nr) return;
    const pm = makePoliceMesh();
    const c = g.traffic.add(nr.e, 1, nr.s, { spec: pm.spec, mesh: pm.mesh, chase: true, police: true });
    if (c) { c.keep = true; this.cops.push(c); }
  }
  update(dt) {
    const g = this.g;
    if (g.missions.m) { if (this.level) this.clear(); return; }
    // embestir a una patrulla (en coche)
    this.hitCd -= dt;
    const lh = g.player.lastHitCar;
    if (lh && lh.police && this.hitCd <= 0 && (lh.lastHit || 0) > 0.12 && !g.walker.on) { this.hitCd = 3; lh.lastHit = 0; this.crime('embestida'); }
    if (!this.level) return;
    const F = g.focus; g.traffic.chaseTarget = F;
    this.cops = this.cops.filter((c) => g.traffic.cars.includes(c));
    this.spawnT -= dt;
    if (this.cops.length < this.level + 1 && this.spawnT <= 0) { this.spawnCop(); this.spawnT = 6; }
    let dmin = Infinity; for (const c of this.cops) dmin = Math.min(dmin, Math.hypot(c.pos.x - F.pos.x, c.pos.z - F.pos.z));
    g.sirenLevel = this.cops.length ? Math.max(0, 1 - dmin / 400) : 0;
    if (dmin > 250) this.free += dt; else this.free = Math.max(0, this.free - dt * 2);
    const still = g.walker.on || g.player.speed < 2.5;
    if (dmin < 8 && still) this.caught += dt; else this.caught = Math.max(0, this.caught - dt);
    if (this.free >= 15 + this.level * 5) this.clear('Has despistado a la policía');
    else if (this.caught > 3) this.clear('Te ha detenido la policía: multa de 300 €');
  }
}
