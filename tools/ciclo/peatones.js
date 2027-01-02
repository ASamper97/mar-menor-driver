// Pasea el camión por su ruta con paradas y cuenta fotogramas en los que un peatón atraviesa algo o da un salto.
export function peatones(g, ruta, ms = 20000) {
  g.play(); g.missions.start(g.routes[ruta]); g.renderer.setAnimationLoop(null); g.sky.hour = 12; const P = g.player, R = g.missions.rec.plan, W = { camion: 0, coche: 0, obstaculo: 0, entre: 0, rozan: 0, delante: 0, saltos: 0, n: 0 }, dt = 1 / 30, donde = {}, apunta = (q, p, o) => { const k = `${q} ${Math.round(p.x)},${Math.round(p.z)} ${p.mode}${o ? ' r' + o[2].toFixed(2) + ' ' + (o[3]?.tipo || o[4] || '') : ''}`; donde[k] = (donde[k] || 0) + 1; }, t0 = performance.now(), prev = new Map(); let s = 0, k = 0;
  const en = u => { let j = 0; while (j < R.cum.length - 2 && R.cum[j + 1] < u) j++; const q = (u - R.cum[j]) / (R.cum[j + 1] - R.cum[j] || 1), x = R.pts[j * 2], z = R.pts[j * 2 + 1], a = R.pts[j * 2 + 2] - x, b = R.pts[j * 2 + 3] - z, l = Math.hypot(a, b) || 1; return [x + a * q - b / l * 1.6, z + b * q + a / l * 1.6, Math.atan2(a, b)]; };
  const dentro = (c, p) => { const f = c.forward, x = p.x - c.pos.x, z = p.z - c.pos.z; return Math.abs(x * f.x + z * f.y) < c.spec.L / 2 && Math.abs(-x * f.y + z * f.x) < c.spec.W / 2; };
  for (; performance.now() - t0 < ms && k < 30 * 150; k++) {
    const parado = (k * dt) % 22 > 16; if (!parado) s += 5 * dt; if (s > R.cum.at(-1) - 5) s = 0; const [x, z, h] = en(s), dh = Math.atan2(Math.sin(h - P.heading), Math.cos(h - P.heading));
    P.heading += dh * Math.min(1, dt * 4); P.pos.x = x; P.pos.z = z; const f = P.forward; P.vel.set(f.x * (parado ? 0 : 5), f.y * (parado ? 0 : 5)); P.settle(dt);
    if (!g.obsAt || Math.hypot(x - g.obsAt[0], z - g.obsAt[1]) > 25) g.gatherObstacles(); g.traffic.update(dt, P, (c, q) => g.people.check(c, q)); g.people.update(dt, P); if (k % 6 === 0) g.world.update(P.pos, dt * 6, 4);
    const L = g.people.list.filter(p => Math.hypot(p.x - x, p.z - z) < 50 && p.mode !== 'sit');
    for (const p of L) {
      W.n++; if (dentro(P, p)) W.camion++; for (const c of g.traffic.cars) if (Math.abs(c.pos.x - p.x) < 8 && Math.abs(c.pos.z - p.z) < 8 && dentro(c, p)) W.coche++;
      for (const o of g.obstacles) if ((!o[3] || o[3].alive) && Math.hypot(o[0] - p.x, o[1] - p.z) < o[2]) { W.obstaculo++; apunta('obstaculo', p, o); } for (const q of L) if (q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 0.4) { W.rozan += 0.5; if (Math.hypot(q.x - p.x, q.z - p.z) >= 0.28) continue; W.entre += 0.5; apunta('entre', p); }
      if (p.mode === 'cross' && p.ct > 0.12 && !parado) { const a = (p.x - x) * f.x + (p.z - z) * f.y; if (a > 0 && a < 13 && Math.abs(-(p.x - x) * f.y + (p.z - z) * f.x) < 1.35) W.delante++; }
      const o = prev.get(p); if (o && Math.hypot(p.x - o[0], p.z - o[1]) > 0.4) W.saltos++; prev.set(p, [p.x, p.z]);
    }
  }
  return { ...W, segundos: Math.round(k * dt), donde: Object.entries(donde).sort((a, b) => b[1] - a[1]).slice(0, 8), atraviesan: W.camion + W.coche + W.obstaculo + W.entre };
}
