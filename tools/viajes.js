// Camino del camión desde la última parada de cada pueblo hasta la planta donde de verdad se descarga. Escribe data/viajes.json.
//   node tools/viajes.js      (necesita Playwright y el repositorio servido en http://localhost:8123)
// Destinos: la Planta de Tratamiento y Eliminación El Gorguel (Cartagena) y el Centro de Gestión de Residuos de San Javier (los otros cinco); La Manga sur es término de Cartagena.
// El camino es el más corto apto para camión por las carreteras de OpenStreetMap, sin autopistas: no es el itinerario oficial del servicio, que no es público.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const PLANTAS = { sanjavier: { nombre: 'Centro de Gestión de Residuos de San Javier', x: -2636, z: -15687, patio: [[-2645, -15692.5], [-2660, -15693.5], [-2690, -15692], [-2712, -15705], [-2726, -15721]] }, gorguel: { nombre: 'Planta de El Gorguel', x: -2622, z: 13151, patio: [[-2603, 13143], [-2586, 13135]] } };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60000 });
  const r = await p.evaluate(async PL => {
    const g = __game, R = await import(new URL('src/recogida.js', location.href).href), o = {}; g.renderer.setAnimationLoop(null);
    for (const m of g.routes) {
      const I = m.plan.islands.at(-1), D = PL[['cartagena', 'lamanga', 'lamangasur'].includes(m.pueblo) ? 'gorguel' : 'sanjavier'], w = R.truckRoute(g, I.x, I.z, I.h, D.x, D.z, 400000); if (!w?.aristas) { console.log('sin camino', m.pueblo); continue; }
      w.push(...D.patio.flat());   // dentro de la planta ya no hay calle en OpenStreetMap: el patio, medido en la ortofoto
      const q = [w[0], w[1]]; for (let i = 2; i < w.length; i += 2) if (i === w.length - 2 || Math.hypot(w[i] - q.at(-2), w[i + 1] - q.at(-1)) > 1.5) q.push(w[i], w[i + 1]);
      let l = 0, x = 0, z = 0; const d = []; for (let i = 0; i < q.length; i += 2) { if (i) l += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); const a = Math.round(q[i] * 10), c = Math.round(q[i + 1] * 10); d.push(a - x, c - z); x = a; z = c; }
      const n = {}; for (const a of w.aristas) n[a.e.road.name || a.e.road.kind] = (n[a.e.road.name || a.e.road.kind] || 0) + a.e.len; o[m.pueblo] = { nombre: D.nombre, km: +(l / 1000).toFixed(1), p: d, calles: Object.entries(n).sort((a, c) => c[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`) };
    }
    return o;
  }, PLANTAS);
  for (const k in r) { console.log(k, '→', r[k].nombre, r[k].km, 'km ·', r[k].calles.join(', ')); delete r[k].calles; }
  const f = path.join(__dirname, '..', 'data', 'viajes.json'); fs.writeFileSync(f, JSON.stringify(r)); console.log(Math.round(fs.statSync(f).size / 1024), 'KB'); await b.close();
})().catch(e => { console.log('FALLO', e.message); process.exit(1); });
