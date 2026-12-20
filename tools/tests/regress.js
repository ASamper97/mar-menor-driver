(async () => {
  const g = __game, d = g.d, sl = ms => new Promise(r => setTimeout(r, ms)), R = window.__regP = {}; let lost = 0;
  g.renderer.domElement.addEventListener('webglcontextlost', () => lost++);
  const errs = []; window.addEventListener('error', e => errs.push(String(e.message).slice(0, 120)));
  const { CARS } = await import('/src/car.js');
  const { collideCar } = await import('/src/collide.js');
  const favorite = () => JSON.parse(localStorage.getItem('mmd-settings')).car;
  const chosen = CARS.findIndex(c => c.id === 'brisa');
  document.querySelectorAll('#cars .car')[chosen].click();
  R.garage = { chosen: favorite(), changedBy: [] };
  const settle = async (ms = 6000) => { await sl(ms); for (let i = 0; i < 12 && g.world.pending > 0; i++) await sl(1000); };
  g.sky.hour = 12; g.sky.timeSpeed = 0; g.play();
  // 1) coches: aceleran en una recta de Cabo de Palos
  g.spawnAt(13700, 8110); await settle();
  const route = g.graph.route(13700, 8110, 11861, 5684); const hd = Math.atan2(route[2] - route[0], route[3] - route[1]);
  R.cars = [];
  for (const spec of (window.__skipCars ? [] : CARS)) {
    g.setCar(spec); await sl(spec.model ? 6000 : 800); g.player.place(route[0], route[1], hd); g.resetCamera(); await sl(500);
    g.keys.add('KeyW'); await sl(3000); g.keys.delete('KeyW');
    const p = g.player; let wheels = 0; p.mesh.traverse(o => { if (/wheel|rueda|caliper/i.test(o.name)) wheels++; });
    R.cars.push([spec.name, +(p.speed * 3.6).toFixed(0), wheels]);
    g.keys.add('Space'); await sl(800); g.keys.delete('Space');
  }
  g.setCar(CARS[0]); await sl(800);
  // 2) choques reales contra una fachada en las tres localidades
  const pip = (x, z, p) => { let c = false; for (let i = 0, j = p.length / 2 - 1; i < p.length / 2; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
  const near = (x, z) => { const s = new Set(); for (let dx = -60; dx <= 60; dx += 20) for (let dz = -60; dz <= 60; dz += 20) for (const b of d.buildingsNear(x + dx, z + dz)) s.add(b); return [...s]; };
  R.crash = []; R.wall = [];
  for (const name of ['Cabo de Palos', 'Cartagena', 'La Manga del Mar Menor']) {
    const pl = d.places.find(p => p.name === name); g.spawnAt(pl.x, pl.z); await settle(6000);
    const p = g.player, T = g.world.T, cands = [], BL = near(p.pos.x, p.pos.z), OB = g.obstacles || [];
    const free = (x, z) => { for (const b of BL) { if (x < b.bbox[0] - 1.6 || x > b.bbox[2] + 1.6 || z < b.bbox[1] - 1.6 || z > b.bbox[3] + 1.6) continue; if (pip(x, z, b.p)) return false; const q = b.p; for (let i = 0; i < q.length / 2; i++) { const j = (i + 1) % (q.length / 2); const ax = q[i * 2], az = q[i * 2 + 1], ex = q[j * 2] - ax, ez = q[j * 2 + 1] - az, L2 = ex * ex + ez * ez || 1; const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < 1.5) return false; } } for (const o of OB) if (Math.hypot(x - o[0], z - o[1]) < 1.6 + o[2]) return false; return true; };
    const sorted = BL.filter(b => b.h > 3).sort((a, b) => Math.hypot(a.bbox[0] - p.pos.x, a.bbox[1] - p.pos.z) - Math.hypot(b.bbox[0] - p.pos.x, b.bbox[1] - p.pos.z));
    for (const b of sorted) { if (cands.length >= 3) break; const q = b.p, n = q.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = q[i * 2], az = q[i * 2 + 1], bx = q[j * 2], bz = q[j * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (L < 9) continue; const mx = (ax + bx) / 2, mz = (az + bz) / 2; let nx = (bz - az) / L, nz = -(bx - ax) / L; if (pip(mx + nx * 0.5, mz + nz * 0.5, q)) { nx = -nx; nz = -nz; } let ok = true; for (let s = 2.3; s <= 8; s += 0.5) if (!free(mx + nx * s, mz + nz * s)) { ok = false; break; } if (!ok) continue; if (Math.abs(g.world.groundAt(mx + nx * 7, mz + nz * 7) - g.world.groundAt(mx + nx * 2.5, mz + nz * 2.5)) > 0.4) continue; cands.push({ mx, mz, nx, nz, dd: Math.hypot(mx - p.pos.x, mz - p.pos.z) }); } }
    cands.sort((a, b) => a.dd - b.dd); const c = cands[0]; if (!c) { R.crash.push([name, 'sin candidato']); continue; }
    p.place(c.mx + c.nx * 7, c.mz + c.nz * 7, Math.atan2(-c.nx, -c.nz)); g.resetCamera(); await sl(1500);
    const dist = () => (p.pos.x - c.mx) * c.nx + (p.pos.z - c.mz) * c.nz; const d0 = p.damage; let vmax = 0, minD = 1e9;
    g.keys.add('KeyW'); const t0 = performance.now(); while (performance.now() - t0 < 6000) { await sl(50); vmax = Math.max(vmax, p.speed); minD = Math.min(minD, dist()); } g.keys.delete('KeyW'); await sl(600);
    R.crash.push([name, +minD.toFixed(2), +(vmax * 3.6).toFixed(0), +(p.damage - d0).toFixed(3)]);
    // El reloj real puede agotarse antes de llegar al muro. Repetir con la física del juego
    // durante 6 s simulados, aislando las fachadas del tráfico y de los obstáculos móviles.
    p.place(c.mx + c.nx * 7, c.mz + c.nz * 7, Math.atan2(-c.nx, -c.nz));
    const input = { throttle: 1, brake: 0, steer: 0, handbrake: false };
    let impact = 0, closest = dist();
    for (let frame = 0; frame < 120; frame++) {
      for (let i = 0; i < 6; i++) p.step(1 / 120, input);
      impact = Math.max(impact, collideCar(p, g.world));
      p.settle(0.05);
      closest = Math.min(closest, dist());
    }
    R.wall.push([name, +closest.toFixed(2), +impact.toFixed(3)]);
  }
  // 3) GPS: rutas en las tres localidades
  R.gps = [[13700, 8110, 13300, 7800], [-11565, 11002, -11000, 9300], [11885, 5668, 10256, -3460]].map(a => { const r = g.graph.route(...a); return r ? r.length / 2 : 0; });
  // 4) misiones: todas arrancan con objetivo
  R.missions = [];
  for (const m of g.catalog) {
    try {
      g.missions.start(m); await sl(1500);
      R.missions.push([m.title.slice(0, 24), !!g.missions.st, g.route ? g.route.length / 2 : 0]);
      if (favorite() !== 'brisa' || g.settings.car !== 'brisa') R.garage.changedBy.push(m.id);
    } catch (e) { R.missions.push([m.title, 'ERR ' + e.message]); }
    g.missions.stop(true);
  }
  R.garage.after = favorite();
  // 5) tráfico
  g.spawnAt(13700, 8110); await settle(6000); const pos0 = g.traffic.cars.map(c => [c.pos.x, c.pos.z]); await sl(4000);
  R.traffic = [g.traffic.cars.length, g.traffic.cars.filter((c, i) => pos0[i] && Math.hypot(c.pos.x - pos0[i][0], c.pos.z - pos0[i][1]) > 0.5).length];
  // 6) modo foto
  g.photoMode(true); await sl(500); const s1 = g.state, hud1 = document.getElementById('hud').hidden || getComputedStyle(document.getElementById('hud')).display === 'none' || getComputedStyle(document.getElementById('hud')).visibility === 'hidden';
  g.photoMode(false); await sl(500); R.photo = [s1, hud1, g.state];
  // 7) teletransportes: dos ciclos, heap tras gc
  R.tele = [];
  for (let k = 0; k < 2; k++) for (const [x, z] of [[13700, 8110], [-11565, 11002], [11885, 5668]]) { g.spawnAt(x, z); await settle(6000); if (window.gc) { gc(); gc(); } R.tele.push([Math.round(performance.memory.usedJSHeapSize / 1048576), g.renderer.info.memory.geometries, g.renderer.info.memory.textures]); }
  R.lost = lost; R.errs = errs.slice(0, 5);
  window.__reg = R;
})(); 1
