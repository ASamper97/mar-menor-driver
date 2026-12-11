// Banco de pruebas reproducible (fase 3, cierre). Solo se carga con «?bench» en la dirección (main.js) o con el
// marcador de docs/BENCHMARK.md en versiones anteriores; en una partida normal no existe.
//
// Cada medición: misma ruta, misma hora, mismo tiempo, misma velocidad; espera a que el mundo termine de cargar,
// calienta unos segundos y mide. Registra el commit, la resolución, el perfil gráfico y la gráfica, los FPS medios y los
// percentiles del tiempo de fotograma, el tiempo de GPU (si el navegador da EXT_disjoint_timer_query_webgl2), llamadas
// de dibujo, triángulos, memoria y errores. Una medición se marca NO VÁLIDA, con la causa, si la pestaña se oculta, si
// hay un hueco de más de 1 s entre fotogramas (suspensión, bloqueo, cambio de pestaña), si se pierde el contexto WebGL,
// si cambia el tamaño de la ventana o la escala de píxeles, o si falta algo de la API del juego. Unos FPS bajos NO
// invalidan una medición: son el resultado.
//
// No cambia ajustes guardados: la hora y el tiempo se fijan solo en memoria y se devuelven al terminar; el perfil
// gráfico es el que esté en uso (o «?q=perfil» en la dirección, solo para esa carga).

export const ROUTES = {
  // [nombre, descripción, recorrido dinámico [ax, az, bx, bz], cámara fija [px, pz, alto, tx, tz, alto_objetivo]]
  cabo: ['Cabo de Palos', 'Puerto de Cabo de Palos → entrada de La Manga por la RM-12', [13700, 8110, 11861, 5684], [13665, 8165, 5.5, 13480, 8000, 2]],
  cartagena: ['Cartagena', 'Ensanche → Alameda de San Antón (casco y bloques)', [-11565, 11002, -11000, 9300], [-11612, 11470, 2.0, -11560, 11600, 6]],
  lamanga: ['La Manga', 'Gran Vía de La Manga hacia el norte (torres de apartamentos)', [11885, 5668, 10256, -3460], [11050, 3600, 60, 10925, 3720, 0]],
  campo: ['Campo de Cartagena', 'Torre-Pacheco → Balsicas (cultivos, pedanías, vía del tren)', [-8706, -4011, -8880, -12381], [-8400, -6000, 40, -8700, -6400, 0]],
  costa: ['Costa secundaria: Los Alcázares', 'Los Alcázares → Los Narejos por el frente costero', [269, -3779, 775, -5774], [600, -3900, 25, 300, -3780, 0]],
};

const qs = (a, f) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return +b[Math.min(b.length - 1, Math.floor(f * b.length))].toFixed(2); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function commitOf() {
  const u = new URL(location.href);
  if (u.searchParams.get('commit')) return u.searchParams.get('commit');
  const m = location.pathname.match(/\/([0-9a-f]{7,40})\//);
  return m ? m[1] : (window.__MMD_COMMIT || 'desconocido');
}
function gpuName(gl) {
  try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch { return '?'; }
}

export class Bench {
  constructor(game) {
    this.g = game; this.results = []; this.running = false;
    try { this.results = JSON.parse(sessionStorage.getItem('mmd-bench-results') || '[]'); } catch { }
    this.ui();
  }

  ui() {
    const d = this.el = document.createElement('div');
    d.id = 'benchpanel';
    d.style.cssText = 'position:fixed;left:10px;top:10px;z-index:200;background:#0d1b26f2;color:#e8eef2;font:12px/1.35 system-ui;padding:10px 12px;border-radius:8px;width:330px;max-height:90vh;overflow:auto;box-shadow:0 4px 18px #0006';
    const opt = (o) => Object.entries(o).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    d.innerHTML = `<b style="font-size:13px">Banco de pruebas · Mar Menor Driver</b>
      <div style="opacity:.8;margin:2px 0 6px">commit <b id="bcommit"></b> · perfil <b id="bq"></b></div>
      <label>Ruta <select id="broute">${opt(Object.fromEntries(Object.entries(ROUTES).map(([k, r]) => [k, r[0]])))}<option value="all">Todas (dinámica y fija)</option></select></label><br>
      <label>Modo <select id="bmode"><option value="dyn">Recorrido</option><option value="static">Cámara fija</option><option value="both">Ambos</option></select></label>
      <label> Hora <input id="bhour" type="number" min="0" max="23.9" step="0.5" value="12" style="width:52px"></label>
      <label> Tiempo <select id="bweather"><option value="clear">despejado</option><option value="cloudy">nublado</option><option value="rain">lluvia</option></select></label><br>
      <label>Calentamiento (s) <input id="bwarm" type="number" min="3" max="60" value="8" style="width:46px"></label>
      <label> Medición (s) <input id="bsecs" type="number" min="10" max="300" value="60" style="width:52px"></label><br>
      <div style="margin:6px 0"><button id="bgo">Iniciar</button> <button id="bjson">JSON</button> <button id="bcsv">CSV</button> <button id="bcopy">Copiar</button> <button id="bclear">Vaciar</button> <button id="bclose">Cerrar</button></div>
      <div id="bstat" style="min-height:2.6em;color:#ffd27a"></div>
      <div id="bres" style="font-variant-numeric:tabular-nums"></div>
      <div style="opacity:.65;margin-top:6px">No toques el teclado ni cambies de ventana mientras mide. Unos FPS bajos no invalidan la prueba; ocultar la pestaña, suspender el equipo o cambiar el tamaño de la ventana sí.</div>`;
    document.body.appendChild(d);
    for (const b of d.querySelectorAll('button')) b.style.cssText = 'background:#24506e;color:#fff;border:0;border-radius:4px;padding:3px 8px;cursor:pointer;margin:1px';
    // las teclas del panel no llegan al juego
    d.addEventListener('keydown', (e) => e.stopPropagation(), true);
    const $ = (id) => d.querySelector('#' + id);
    $('bcommit').textContent = commitOf(); $('bq').textContent = this.g.qName || '?';
    $('bgo').onclick = () => this.startFromUI();
    $('bjson').onclick = () => this.download('json'); $('bcsv').onclick = () => this.download('csv');
    $('bcopy').onclick = () => navigator.clipboard?.writeText(JSON.stringify(this.results, null, 1)).then(() => this.status('Copiado al portapapeles.'));
    $('bclear').onclick = () => { this.results = []; this.save(); this.render(); };
    $('bclose').onclick = () => { if (!this.running) d.remove(); };
    this.$ = $; this.render();
  }
  status(t) { this.$('bstat').textContent = t; }
  save() { try { sessionStorage.setItem('mmd-bench-results', JSON.stringify(this.results)); } catch { } }
  render() {
    this.$('bres').innerHTML = this.results.map((r) => `<div style="border-top:1px solid #ffffff22;padding:3px 0">${r.valid ? '✔' : '<b style="color:#ff8a7a">NO VÁLIDA</b>'} ${r.route}/${r.mode} · ${r.fps ?? '—'} fps · p95 ${r.ft_p95 ?? '—'} ms${r.gpu_ms_avg != null ? ' · GPU ' + r.gpu_ms_avg + ' ms' : ''}${r.valid ? '' : '<br><span style="color:#ff8a7a">' + r.invalid.join('; ') + '</span>'}</div>`).join('');
  }

  async startFromUI() {
    if (this.running) return;
    const $ = this.$, route = $('broute').value, mode = $('bmode').value;
    const opts = { hour: +$('bhour').value, weather: $('bweather').value, warm: +$('bwarm').value, secs: +$('bsecs').value };
    const list = [];
    for (const r of route === 'all' ? Object.keys(ROUTES) : [route]) {
      if (mode === 'dyn' || mode === 'both' || route === 'all') list.push([r, 'dyn']);
      if (mode === 'static' || mode === 'both' || route === 'all') list.push([r, 'static']);
    }
    this.running = true; $('bgo').disabled = true;
    try { for (const [r, m] of list) { const res = await this.run(r, m, opts); this.results.push(res); this.save(); this.render(); } }
    finally { this.running = false; $('bgo').disabled = false; }
    this.status(`Terminado: ${list.length} medición(es). Exporta en JSON o CSV y envía el archivo.`);
  }

  // una medición
  async run(routeKey, mode, { hour = 12, weather = 'clear', warm = 8, secs = 60, kmh = 50 } = {}) {
    const g = this.g, R = ROUTES[routeKey], r = g.renderer, gl = r.getContext();
    const res = {
      v: 1, tool: 'src/bench.js', commit: commitOf(), url: location.origin + location.pathname, date: new Date().toISOString(),
      route: routeKey, route_name: R[0], mode, hour, weather, warmup_s: warm, measure_s: secs, speed_kmh: mode === 'dyn' ? kmh : 0,
      quality: g.qName || null, quality_cfg: g.q ? JSON.parse(JSON.stringify(g.q)) : null,
      viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, pixel_ratio: r.getPixelRatio(), buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      gpu: gpuName(gl), ua: navigator.userAgent, cores: navigator.hardwareConcurrency || null, device_mem_gb: navigator.deviceMemory || null,
      valid: true, invalid: [],
    };
    const inval = (why) => { if (!res.invalid.includes(why)) res.invalid.push(why); res.valid = false; };
    try { const b = await navigator.getBattery?.(); if (b) res.battery = { charging: b.charging, level: Math.round(b.level * 100) }; } catch { }
    // API del juego necesaria (versiones antiguas pueden no tenerla)
    const need = ['play', 'spawnAt', 'loop'].filter((k) => typeof g[k] !== 'function');
    if (!g.player?.place || !g.graph?.route) need.push('player.place/graph.route');
    if (need.length) { inval('falta API del juego: ' + need.join(', ')); return res; }

    // estado que se restaura al terminar
    const sky = g.sky, keep = { hour: sky.hour, ts: sky.timeSpeed, w: sky.weather, step: g.player.step, cam: g.updateCamera, loop: g.loop };
    const restore = () => {
      g.player.step = keep.step; g.updateCamera = keep.cam; g.loop = keep.loop; g.player.vel?.set?.(0, 0);
      sky.hour = keep.hour; sky.timeSpeed = keep.ts; if (sky.weather !== keep.w) sky.setWeather?.(keep.w);
    };
    // vigilancia de invalidaciones
    const W0 = [innerWidth, innerHeight, devicePixelRatio];
    const onVis = () => { if (document.visibilityState === 'hidden') inval('pestaña oculta o en segundo plano'); };
    const onLost = () => inval('pérdida del contexto WebGL');
    const onFreeze = () => inval('el navegador congeló la página (freeze/resume)');
    const onRes = () => { if (innerWidth !== W0[0] || innerHeight !== W0[1] || devicePixelRatio !== W0[2]) inval('cambio de tamaño de ventana o de escala de píxeles'); };
    const errs = []; const onErr = (e) => errs.push(String(e.message || e.reason || e).slice(0, 200));
    const cerr = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ').slice(0, 200)); cerr.apply(console, a); };
    document.addEventListener('visibilitychange', onVis); r.domElement.addEventListener('webglcontextlost', onLost);
    document.addEventListener('freeze', onFreeze); document.addEventListener('resume', onFreeze); addEventListener('pagehide', onFreeze);
    addEventListener('resize', onRes); addEventListener('error', onErr); addEventListener('unhandledrejection', onErr);
    if (document.visibilityState === 'hidden') inval('pestaña oculta al empezar');
    try {
      sky.hour = hour; sky.timeSpeed = 0; if (sky.weather !== weather) sky.setWeather?.(weather);
      if (g.state !== 'play') g.play();
      const [ax, az, bx, bz] = R[2];
      if (mode === 'dyn') g.spawnAt(ax, az); else g.spawnAt(R[3][0], R[3][1]);   // el mundo se carga alrededor del coche
      // ruta por la red de calles del juego
      let P = null, cum = [0], len = 0;
      if (mode === 'dyn') {
        P = g.graph.route(ax, az, bx, bz);
        if (!P || P.length < 4) { inval('sin ruta entre los puntos'); return res; }
        for (let i = 2; i < P.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]));
        len = cum[cum.length - 1];
      }
      this.status(`${R[0]} (${mode === 'dyn' ? 'recorrido' : 'cámara fija'}): cargando el entorno…`);
      const tl = performance.now();
      await sleep(1500);
      while (g.world?.pending > 0 && performance.now() - tl < 30000) await sleep(500);
      res.load_wait_s = +((performance.now() - tl) / 1000).toFixed(1); res.pending_after_load = g.world?.pending ?? null;
      // conducción automática a velocidad constante sobre la ruta (o coche quieto y cámara fija)
      let s = 0, k = 0; const v = kmh / 3.6;
      const at = (s) => { while (k < cum.length - 2 && cum[k + 1] < s) k++; const t = (s - cum[k]) / ((cum[k + 1] - cum[k]) || 1); const x = P[k * 2] + (P[k * 2 + 2] - P[k * 2]) * t, z = P[k * 2 + 1] + (P[k * 2 + 3] - P[k * 2 + 1]) * t; const dx = P[k * 2 + 2] - P[k * 2], dz = P[k * 2 + 3] - P[k * 2 + 1], l = Math.hypot(dx, dz) || 1; return [x, z, dx / l, dz / l]; };
      if (mode === 'dyn') {
        const [x0, z0, tx0, tz0] = at(0); g.player.place(x0, z0, Math.atan2(tx0, tz0)); g.camMode = 0; g.resetCamera?.();
        // avance por tiempo real (no por el paso de la simulación): el mismo tramo en el mismo tiempo en cualquier equipo
        let tPrev = performance.now();
        g.player.step = function () { const tn = performance.now(); s = Math.min(len, s + v * Math.min(0.25, (tn - tPrev) / 1000)); tPrev = tn; const [x, z, tx, tz] = at(s); this.pos.x = x; this.pos.z = z; this.heading = Math.atan2(tx, tz); this.vel?.set?.(tx * v, tz * v); this.yawRate = 0; this.rpm = 2500; this.vLong = v; };
      } else {
        const [px, pz, ph, tx, tz, th] = R[3], T = g.world.T;
        g.player.vel?.set?.(0, 0);
        const cam = g.camera, y0 = T.heightAt(px, pz) + ph, y1 = T.heightAt(tx, tz) + th;
        g.updateCamera = function () { cam.position.set(px, y0, pz); cam.lookAt(tx, y1, tz); cam.updateMatrixWorld(); };
      }
      // GPU: consultas de tiempo por fotograma (si el navegador las da)
      const ext = gl.getExtension?.('EXT_disjoint_timer_query_webgl2');
      const gq = [], gpu = []; let disjoint = 0;
      const info = r.info, frames = [];
      let measuring = false;
      g.loop = function () {
        let q = null;
        if (measuring && ext && !gq.some((x) => x.active)) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); }
        info.reset?.();
        const out = keep.loop.call(g);
        if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); gq.push({ q, active: false }); }
        if (measuring) frames.push([info.render.calls, info.render.triangles]);
        for (let i = gq.length - 1; i >= 0; i--) {
          const e = gq[i];
          if (gl.getQueryParameter(e.q, gl.QUERY_RESULT_AVAILABLE)) {
            if (gl.getParameter(ext.GPU_DISJOINT_EXT)) disjoint++; else gpu.push(gl.getQueryParameter(e.q, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(e.q); gq.splice(i, 1);
          }
        }
        return out;
      };
      this.status(`${R[0]}: calentamiento ${warm} s…`);
      await sleep(warm * 1000);
      // medición: intervalos entre fotogramas medidos con requestAnimationFrame
      const iv = []; let last = 0, run = true, gap = 0;
      const raf = (t) => { if (last) iv.push(t - last); last = t; if (run) requestAnimationFrame(raf); };
      const mem0 = performance.memory?.usedJSHeapSize; let memMax = mem0 || 0;
      const t0 = performance.now(); const s0 = s; measuring = true; requestAnimationFrame(raf);
      while (performance.now() - t0 < secs * 1000 && (mode !== 'dyn' || s < len - 1)) {
        await sleep(1000);
        if (performance.memory) memMax = Math.max(memMax, performance.memory.usedJSHeapSize);
        this.status(`${R[0]} (${mode === 'dyn' ? 'recorrido' : 'cámara fija'}): midiendo ${Math.round((performance.now() - t0) / 1000)}/${secs} s · ${iv.length ? (1000 * iv.length / iv.reduce((a, b) => a + b, 0)).toFixed(1) : '—'} fps`);
      }
      measuring = false; run = false;
      const el = (performance.now() - t0) / 1000;
      // hueco = intervalo de más de 1 s Y más de 5 veces la mediana de la propia medición: un equipo lento (todos los
      // fotogramas largos) no se marca; una suspensión o un bloqueo en mitad de la prueba, sí
      const med = qs(iv, 0.5) || 0; gap = iv.filter((d) => d > Math.max(1000, 5 * med)).length;
      if (gap) inval(`${gap} hueco(s) entre fotogramas de más de 1 s y de 5 veces la mediana (suspensión, bloqueo o pestaña en segundo plano)`);
      if (mode === 'dyn' && el < secs * 0.5) inval(`ruta demasiado corta: ${el.toFixed(0)} s de ${secs}`);
      const totalMs = iv.reduce((a, b) => a + b, 0);
      Object.assign(res, {
        measured_s: +el.toFixed(1), distance_m: mode === 'dyn' ? Math.round(s - s0) : 0, frames: iv.length,
        fps: iv.length ? +(1000 * iv.length / totalMs).toFixed(1) : null,
        ft_avg: iv.length ? +(totalMs / iv.length).toFixed(2) : null, ft_p50: qs(iv, 0.5), ft_p95: qs(iv, 0.95), ft_p99: qs(iv, 0.99), ft_max: qs(iv, 1),
        over_33ms: iv.filter((x) => x > 33.4).length, over_50ms: iv.filter((x) => x > 50).length, over_100ms: iv.filter((x) => x > 100).length,
        gpu_timer: ext ? 'EXT_disjoint_timer_query_webgl2' : 'no disponible en este navegador',
        gpu_ms_avg: gpu.length ? +(gpu.reduce((a, b) => a + b, 0) / gpu.length).toFixed(2) : null, gpu_ms_p95: qs(gpu, 0.95), gpu_samples: gpu.length, gpu_disjoint: disjoint,
        calls_avg: frames.length ? Math.round(frames.reduce((a, f) => a + f[0], 0) / frames.length) : null,
        tris_avg: frames.length ? Math.round(frames.reduce((a, f) => a + f[1], 0) / frames.length) : null,
        heap_mb: performance.memory ? [Math.round(mem0 / 1048576), Math.round(memMax / 1048576), Math.round(performance.memory.usedJSHeapSize / 1048576)] : null,
        gl_mem: { geometries: info.memory.geometries, textures: info.memory.textures },
        errors: errs.slice(0, 10), error_count: errs.length,
        // en versiones cuyo bucle no pasa por game.loop no hay llamadas, triángulos ni GPU (los FPS siguen siendo válidos)
        loop_hooked: frames.length > 0,
      });
      for (const q of gq) gl.deleteQuery(q.q);
    } catch (e) {
      inval('error del banco de pruebas: ' + (e.message || e)); errs.push(String(e.stack || e).slice(0, 300)); res.errors = errs.slice(0, 10);
    } finally {
      restore(); console.error = cerr;
      document.removeEventListener('visibilitychange', onVis); r.domElement.removeEventListener('webglcontextlost', onLost);
      document.removeEventListener('freeze', onFreeze); document.removeEventListener('resume', onFreeze); removeEventListener('pagehide', onFreeze);
      removeEventListener('resize', onRes); removeEventListener('error', onErr); removeEventListener('unhandledrejection', onErr);
      onRes();
    }
    return res;
  }

  download(kind) {
    if (!this.results.length) { this.status('No hay mediciones.'); return; }
    let text, type;
    if (kind === 'json') { text = JSON.stringify(this.results, null, 1); type = 'application/json'; }
    else {
      const cols = ['commit', 'date', 'route', 'mode', 'valid', 'invalid', 'quality', 'gpu', 'viewport', 'dpr', 'pixel_ratio', 'hour', 'weather', 'warmup_s', 'measured_s', 'distance_m', 'frames', 'fps', 'ft_avg', 'ft_p50', 'ft_p95', 'ft_p99', 'ft_max', 'over_33ms', 'over_50ms', 'over_100ms', 'gpu_ms_avg', 'gpu_ms_p95', 'gpu_samples', 'calls_avg', 'tris_avg', 'heap_mb', 'error_count', 'battery', 'ua'];
      const esc = (v) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      text = cols.join(',') + '\n' + this.results.map((r) => cols.map((c) => esc(c === 'invalid' ? r.invalid.join(' | ') : r[c])).join(',')).join('\n');
      type = 'text/csv';
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = `mmd-bench-${commitOf()}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.${kind}`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}

// punto de entrada para el marcador (versiones anteriores sin «?bench»)
export function openBench() {
  const g = window.__game; if (!g) { alert('El juego aún no ha cargado.'); return null; }
  if (window.__bench) return window.__bench;
  return (window.__bench = new Bench(g));
}
