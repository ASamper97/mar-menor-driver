// Capturas del juego para comparar con fotos (necesita Playwright y el repositorio servido en http://localhost:8123).
//   node tools/captura.js ruta  <pueblo> <metros,...>                [hora] [clear|cloudy|rain] [calidad]   como se ve en el móvil a lo largo de su ruta
//   node tools/captura.js libre <pueblo> "x,z,alto,tx,talto,tz[,fov];..." [hora] [tiempo] [calidad]          cámara a pie de calle (alturas sobre el suelo), sin botones
// Salida: $SAL/<pueblo>_<n>.png (por defecto, /tmp)
const { chromium } = require('playwright'); const [,, modo, id, L, HORA = '', TPO = '', q = 'alta'] = process.argv, SAL = (process.env.SAL || '/tmp') + '/', movil = modo !== 'libre';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext(movil ? { viewport: { width: 790, height: 341 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } : { viewport: { width: 1200, height: 750 } }), p = await c.newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text()) && console.log('CON', m.text().slice(0, 300)));
  await p.addInitScript(q => localStorage.setItem('mmd-settings', JSON.stringify({ v: 3, quality: q, car: 'salicornia', volume: 0, cycle: false })), q);
  await p.goto(process.env.URL_JUEGO || 'http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 90000 }); await p.evaluate(() => { __game.ritmo = null; });
  await p.evaluate(([id, H, W, m]) => {
    const g = __game, i = g.d.pueblos.filter(p => p.ruta).findIndex(p => p.id === id); g.play(); g.missions.start(g.routes[i]); g.renderer.setAnimationLoop(null); document.getElementById('banner').style.display = 'none';
    if (H) g.sky.hour = +H; if (W) { g.sky.setWeather(W); for (let i = 0; i < 60; i++) g.sky.update(1, g.camera.position, { x: 0, y: 0, z: 0 }); }
    if (!m) { g.missions.marker.traverse(o => o.layers.disableAll()); const s = document.createElement('style'); s.textContent = 'body>*:not(#app),#app>*:not(canvas){visibility:hidden!important}'; document.head.append(s); }
    window.asienta = async (pos, paso = () => {}) => { for (let t = 0; t < 45; t++) { for (let i = 0; i < 4; i++) { g.world.update(pos, .1, 40); paso(); } await new Promise(f => setTimeout(f, 90)); if (t > 6 && !g.world.pending && !g.world.faltanLugares && ![...g.world.chunks.values()].some(c => c.lod === 0 && c.waitOrtho)) break; } };
  }, [id, HORA, TPO, movil]);
  let n = 0;
  if (modo === 'ruta') for (const a of L.split(',')) {
    const r = await p.evaluate(async a => { const g = __game, r = g.missions.rec.plan; a = Math.min(a, r.cum[r.cum.length - 1] - 5); let i = 0; while (i < r.cum.length - 2 && r.cum[i + 1] < a) i++; const t = (a - r.cum[i]) / (r.cum[i + 1] - r.cum[i]), P = g.player, A = r.pts, h = Math.atan2(A[i * 2 + 2] - A[i * 2], A[i * 2 + 3] - A[i * 2 + 1]);
      P.place(A[i * 2] + (A[i * 2 + 2] - A[i * 2]) * t, A[i * 2 + 1] + (A[i * 2 + 3] - A[i * 2 + 1]) * t, h); g.resetCamera(); g.obsAt = null; await asienta(P.pos, () => { P.settle(.03); P.sync(.02); g.updateCamera(.05); g.sky.update(.02, g.camera.position, { x: 0, y: 0, z: 0 }); }); g.loop(); g.loop();
      return { metro: a, de: Math.round(r.cum[r.cum.length - 1]), x: P.pos.x | 0, z: P.pos.z | 0, llamadas: g.renderer.info.render.calls, triangulos: g.renderer.info.render.triangles }; }, +a);
    await p.screenshot({ path: `${SAL}${id}_${a}.png` }); console.log(JSON.stringify(r));
  } else if (modo === 'libre') for (const a of L.split(';')) {
    await p.evaluate(async v => { const g = __game, [x, z, h, tx, ty, tz, f = 55] = v, T = g.world.T, c = g.camera; c.fov = f; c.position.set(x, T.heightAt(x, z) + h, z); c.lookAt(tx, T.heightAt(tx, tz) + ty, tz); c.updateProjectionMatrix(); c.updateMatrixWorld(); await asienta(c.position); const V = await import(new URL('src/trees.js', location.href).href); for (let i = 0; i < 3; i++) V.updateVegetation(g.world, c.position, c, null);
      g.sky.update(.05, c.position, { x: 0, y: 0, z: 0 }); const s = g.sky.sun, d = s.position.clone().sub(s.target.position); s.target.position.set((x + tx) / 2, T.heightAt(tx, tz), (z + tz) / 2); s.position.copy(s.target.position).add(d); s.target.updateMatrixWorld(); g.sombraL?.update(9, s.target.position.clone(), Math.random(), v => g.world.sombraArboles(v)); g.composer.render(); g.sombraL?.update(0, g.sombraL.c.clone(), g.sombraL.ver, v => g.world.sombraArboles(v)); g.composer.render(); }, a.split(',').map(Number));
    await p.screenshot({ path: `${SAL}${id}_l${n}.png` }); console.log(n++);
  }
  await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
