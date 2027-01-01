// Ciclo de mejora: juega las rutas, mide, compara con la última vuelta guardada y dice qué es lo peor. Necesita Playwright.
//   node tools/ciclo.js [pueblo ...]                 todos, o solo los que se digan
//     --solo conduce,peatones,peso,vistas            qué pruebas hacer (por defecto, todas)
//     --semillas 1,2                                 rondas con tráfico distinto (por defecto, 1)
//     --guarda "qué ha cambiado"                     si nada empeora, apunta la vuelta en tools/ciclo/historial.json
//     --repasa                                       no juega: vuelve a leer lo último medido en $SAL (para guardarlo tras mirarlo)
//     --acepta "motivo"                              la apunta aunque algo empeore, con el motivo
// Las capturas van a $SAL (por defecto, /tmp/ciclo). Las fotos de referencia no se guardan en el proyecto por sus derechos:
// si están en $FOTOS con el nombre que dice tools/ciclo/miradas.json, salen al lado de la captura. Método en docs/CICLO.md.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const RAIZ = path.join(__dirname, '..'), AQUI = path.join(__dirname, 'ciclo'), A = process.argv.slice(2), op = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : A.splice(i, 2)[1]; };
const REPASA = A.includes('--repasa') && A.splice(A.indexOf('--repasa'), 1); const SOLO = op('solo', 'conduce,peatones,peso,vistas').split(','), SEM = op('semillas', '1').split(',').map(Number), ACEPTA = op('acepta'), GUARDA = op('guarda') || ACEPTA, SAL = process.env.SAL || '/tmp/ciclo', FOTOS = process.env.FOTOS || '';
const lee = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return d; throw e; } };
const HIST = path.join(AQUI, 'historial.json'), MIR = lee(path.join(AQUI, 'miradas.json'), {}), hist = lee(HIST, []);
const TIPO = { html: 'text/html', js: 'text/javascript', json: 'application/json', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(RAIZ)) return r.writeHead(403).end(); fs.readFile(f, (e, b) => e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': TIPO[f.split('.').pop()] || 'application/octet-stream' }).end(b)); });
const ARGS = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
const plazo = (p, ms, q) => Promise.race([p, new Promise((_, x) => setTimeout(() => x(new Error(`${q}: más de ${ms / 1000} s`)), ms))]);

async function abre(url, { calidad = 'baja', semilla = 1, movil = false, ancho = 320, alto = 180 }, errores) {
  const b = await chromium.launch(ARGS), c = await b.newContext(movil ? { viewport: { width: 790, height: 341 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } : { viewport: { width: ancho, height: alto } }), p = await c.newPage();
  p.on('pageerror', e => errores.push(e.message)); p.on('console', m => m.type() === 'error' && errores.push(m.text().slice(0, 200)));
  await p.addInitScript(([s, q]) => { let a = s; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; localStorage.setItem('mmd-settings', JSON.stringify({ v: 3, quality: q, car: 'salicornia', volume: 0, cycle: false })); }, [semilla, calidad]);
  await p.goto(url); await p.waitForFunction(() => window.__game?.state === 'menu', null, { timeout: 60000 }); await p.evaluate(() => { __game.ritmo = null; }); return { b, p };
}
const PRUEBAS = {
  async conduce(url, id, i, s, err) {
    const { b, p } = await abre(url, { semilla: s }, err);
    try { await p.evaluate(async i => { const { Piloto } = await import('/tools/ciclo/piloto.js'); window.PIL = new Piloto(__game, i); }, i); let r; do r = await p.evaluate(() => PIL.corre(60, 8000)); while (!r.fin && r.segundos < 1300 && r.atascos.length < 6); return r; } finally { await b.close(); }
  },
  async peatones(url, id, i, s, err) { const { b, p } = await abre(url, {}, err); try { return await p.evaluate(async i => (await import('/tools/ciclo/peatones.js')).peatones(__game, i), i); } finally { await b.close(); } },
  async peso(url, id, i, s, err) {
    const { b, p } = await abre(url, { calidad: 'equilibrada', movil: true }, err), R = [];
    try {
      const largo = await p.evaluate(async i => { const g = __game; g.play(); g.missions.start(g.routes[i]); g.renderer.setAnimationLoop(null); document.getElementById('banner').style.display = 'none'; g.sky.hour = 11; window.PESO = await import('/tools/ciclo/peso.js'); return g.missions.rec.plan.cum.at(-1); }, i);
      for (const k of [0.05, 0.35, 0.65, 0.95]) { const r = await p.evaluate(async m => { await PESO.aqui(__game, m); return PESO.fotograma(__game); }, largo * k); await p.evaluate(() => __game.loop()); await p.screenshot({ path: `${SAL}/${id}_ruta${Math.round(k * 100)}.png` }); R.push({ metro: Math.round(largo * k), ...r }); }
      return R;
    } finally { await b.close(); }
  },
  async vistas(url, id, i, s, err) {
    const M = MIR[id] || []; if (!M.length) return null; const { b, p } = await abre(url, { calidad: 'alta', ancho: 960, alto: 600 }, err);
    try {
      await p.evaluate(i => { const g = __game; g.play(); g.missions.start(g.routes[i]); g.renderer.setAnimationLoop(null); g.sky.hour = 11; g.missions.marker.traverse(o => o.layers.disableAll()); const s = document.createElement('style'); s.textContent = 'body>*:not(#app),#app>*:not(canvas){visibility:hidden!important}'; document.head.append(s); }, i);
      for (const [n, m] of M.entries()) {
        await p.evaluate(async ([x, z, h, tx, ty, tz, f = 55]) => {
          const g = __game, T = g.world.T, c = g.camera, pos = { x, y: 0, z }; g.player.pos.x = x; g.player.pos.z = z - 400; c.fov = f; c.position.set(x, T.heightAt(x, z) + h, z); c.lookAt(tx, T.heightAt(tx, tz) + ty, tz); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
          for (let t = 0; t < 45; t++) { for (let k = 0; k < 4; k++) g.world.update(pos, 0.1, 40); await new Promise(r => setTimeout(r, 90)); if (t > 6 && !g.world.pending && !g.world.faltanLugares && ![...g.world.chunks.values()].some(c => c.lod === 0 && c.waitOrtho)) break; }
          const V = await import('/src/trees.js'); for (let k = 0; k < 3; k++) V.updateVegetation(g.world, c.position, c, null); g.sky.update(0.05, c.position, { x: 0, y: 0, z: 0 }); const s = g.sky.sun, d = s.position.clone().sub(s.target.position); s.target.position.set((x + tx) / 2, T.heightAt(tx, tz), (z + tz) / 2); s.position.copy(s.target.position).add(d); g.composer.render(); g.composer.render();
        }, m.v); await p.screenshot({ path: `${SAL}/${id}_vista${n + 1}.png` });
      }
      // hoja: juego a la izquierda, foto a la derecha
      const img = f => fs.existsSync(f) ? `<img src="data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}">` : '<i>sin foto a mano</i>';
      const h = await b.newPage({ viewport: { width: 1300, height: 420 * M.length } }); await h.setContent(`<style>body{margin:0;font:15px sans-serif;background:#111;color:#eee}div{display:flex;height:395px;margin-bottom:25px;position:relative}img{width:640px;height:395px;object-fit:contain;margin-right:10px}b{position:absolute;bottom:-20px}</style>` + M.map((m, n) => `<div>${img(`${SAL}/${id}_vista${n + 1}.png`)}${img(path.join(FOTOS, m.foto || '-'))}<b>${n + 1}. ${m.nombre}</b></div>`).join(''));
      await h.screenshot({ path: `${SAL}/${id}_hoja.png` }); return M.map(m => ({ nombre: m.nombre, parecido: m.parecido, falta: m.falta }));
    } finally { await b.close(); }
  },
};
const med = (L, f) => L.reduce((a, b) => a + f(b), 0) / (L.length || 1), red = (v, n = 0) => +v.toFixed(n);
const LIM = { puntos: [1, 3], alineacion: [1, 4], golpes: [-1, 1], atascos: [-1, 0], atraviesan: [-1, 10], triangulos: [-1, 0.06, 1], llamadas: [-1, 15], parecido: [1, 0.3], errores: [-1, 0] };   // sentido bueno, margen (1 = en proporción)

(async () => {
  if (REPASA) return informe(lee(`${SAL}/detalle.json`), Date.now());
  fs.mkdirSync(SAL, { recursive: true }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/index.html`, t0 = Date.now();
  const P = fs.readdirSync(path.join(RAIZ, 'data/pueblos')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), todos = await (async () => { const e = [], { b, p } = await abre(url, {}, e), r = await p.evaluate(() => __game.d.pueblos.filter(q => q.ruta).map(q => q.id)); await b.close(); return r; })();
  for (const a of A) if (!P.includes(a)) { console.error('No conozco', a, '· hay', todos.join(', ')); process.exit(2); }
  const QUE = A.length ? A : todos, R = {}, cola = []; for (const id of QUE) { R[id] = { err: [] }; for (const q of SOLO) for (const s of q === 'conduce' ? SEM : [1]) cola.push([q, id, s]); }
  cola.sort((a, b) => (b[0] === 'vistas') - (a[0] === 'vistas'));
  await Promise.all([0, 1, 2].map(async () => { for (let c; (c = cola.shift());) { const [q, id, s] = c; try { const r = await plazo(PRUEBAS[q](url, id, todos.indexOf(id), s, R[id].err), 170000, `${id} ${q}`); (R[id][q] ||= []).push(r); } catch (e) { R[id].err.push(`${q}: ${e.message.split('\n')[0]}`); } } }));
  srv.close(); informe(R, t0);
})().catch(e => { console.error('FALLO', e.message); process.exit(2); });

function informe(R, t0) {
  const QUE = Object.keys(R), notas = {}, peor = []; let mal = 0;
  for (const id of QUE) {
    const r = R[id], n = notas[id] = { errores: r.err.length }; if (r.err.length) console.log('ERROR', id, [...new Set(r.err)].slice(0, 5).join(' | '));
    if (r.conduce) { n.puntos = red(med(r.conduce, c => c.puntos)); n.alineacion = red(med(r.conduce, c => c.alineacion)); n.golpes = red(med(r.conduce, c => c.golpes.length), 1); n.atascos = red(med(r.conduce, c => c.atascos.length), 1); for (const c of r.conduce) { for (const g of c.golpes) peor.push([id, 'golpe', g.fuerza * 10 + 1, `${g.x},${g.z} a ${g.v} m/s, calle de ${g.calle} m: ${g.con.join('; ') || '?'}`]); for (const g of c.atascos) peor.push([id, 'atasco', 5, `${g.x},${g.z}: ${g.por} (${g.aviso})`]); for (const g of c.paradas) if (Math.abs(g.desvio) > 0.3) peor.push([id, 'parada torcida', 2, `n.º ${g.n} en ${g.x},${g.z}: ${g.desvio} m`]); } }
    if (r.peatones) { n.atraviesan = r.peatones[0].atraviesan; n.delante = r.peatones[0].delante; }
    if (r.peso) { const w = r.peso[0]; n.triangulos = Math.max(...w.map(a => a.triangulos)); n.llamadas = Math.max(...w.map(a => a.llamadas)); n.ms = Math.max(...w.map(a => a.ms)); for (const a of w) if (a.triangulos > 1.3e6) peor.push([id, 'peso', a.triangulos / 1e6, `metro ${a.metro}: ${red(a.triangulos / 1e6, 2)} M triángulos, ${a.llamadas} dibujos, ${a.ms} ms`]); }
    if (r.vistas?.[0]) { const v = r.vistas[0].filter(m => m.parecido != null); if (v.length) n.parecido = red(med(v, m => m.parecido), 1); for (const m of v) if (m.parecido < 7) peor.push([id, 'parecido', (10 - m.parecido) / 2, `${m.nombre}: ${m.parecido}/10, ${m.falta || ''}`]); }
  }
  const ant = id => { const o = {}; for (const h of hist) Object.assign(o, h.notas[id]); return o; };   // lo último que se sabe de cada nota
  for (const id of QUE) { const a = ant(id), T = []; for (const [k, v] of Object.entries(notas[id])) { const [s, m, prop] = LIM[k] || [], d = v - a[k]; let c = ''; if (a[k] != null && d) { c = ` (antes ${a[k]})`; if (s && d * s < -(prop ? m * a[k] : m)) { c += ' PEOR'; mal++; } } T.push(`${k} ${v}${c}`); } console.log(`\n${id}: ${T.join(' · ')}`); }
  console.log('\nLo peor:'); for (const [id, q, , t] of [...new Map(peor.map(x => [x[0] + x[1] + x[3], x])).values()].sort((a, b) => b[2] - a[2]).slice(0, 25)) console.log(` ${id} · ${q} · ${t}`);
  fs.writeFileSync(`${SAL}/detalle.json`, JSON.stringify(R, null, 1)); console.log(`\n${Math.round((Date.now() - t0) / 1000)} s · ${mal ? `${mal} notas PEORES que la última vuelta` : 'nada empeora'} · capturas y detalle en ${SAL}`);
  if (GUARDA && (!mal || ACEPTA)) { hist.push({ vuelta: hist.length, fecha: new Date().toISOString().slice(0, 10), cambio: GUARDA, ...(mal ? { empeora: mal, motivo: ACEPTA } : {}), notas }); fs.writeFileSync(HIST, '[\n' + hist.map(h => ' ' + JSON.stringify(h)).join(',\n') + '\n]\n'); console.log('Apuntada la vuelta', hist.length - 1); }
  process.exit(mal && !ACEPTA ? 1 : 0);
}
