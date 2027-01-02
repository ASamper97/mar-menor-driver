// Escribe el recorrido del camión de cada pueblo (lo usa tools/marcas.py para saber qué calles mirar).
//   node tools/rutas.js rutas.json      (necesita Playwright y el repositorio servido en http://localhost:8123)
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 80000 });
  const r = await p.evaluate(() => { const g = __game, o = {}; g.renderer.setAnimationLoop(null); for (const m of g.routes) if (m.pueblo && m.plan) o[m.pueblo] = { pts: m.plan.pts.map(v => +v.toFixed(1)), len: m.plan.len }; return o; });
  fs.writeFileSync(process.argv[2], JSON.stringify(r)); await b.close();
})();
