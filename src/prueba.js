// Prueba de rendimiento: el camión recorre solo, como sobre raíles, un tramo de cuatro pueblos y se apuntan los fotogramas de
// verdad del aparato. Sirve para saber cómo va el juego en un móvil que no tenemos delante: el resultado cabe en una captura.
const PUEBLOS = [['sanpedro', 'San Pedro'], ['cartagena', 'Cartagena'], ['lamanga', 'La Manga'], ['lamangasur', 'La Manga sur']], ASIENTA = 4, MIDE = 11, V = 30 / 3.6;
const $ = id => document.getElementById(id), pct = (L, q) => L[Math.min(L.length - 1, Math.floor(L.length * q))];
import { carrilDe } from './recogida.js';
export const resumen = D => { const L = [...D].sort((a, b) => a - b), t = D.reduce((a, b) => a + b, 0); return { fps: D.length / t, flojo: 1 / pct(L, 0.95), tirones: D.filter(d => d > 0.1).length, peor: L[L.length - 1] * 1000 }; };
export const nota = (r) => r.fps >= 50 && r.flojo >= 35 ? 'Va muy fluido' : r.fps >= 28 && r.flojo >= 20 ? 'Va bien' : r.fps >= 20 ? 'Justo: se nota algún tirón' : 'Va lento: hay que aligerar';

export class Prueba {
  constructor(g, listo) {
    this.g = g; this.listo = listo; this.k = -1; this.R = []; this.L = PUEBLOS.map(([id, n]) => [g.routes.findIndex(r => r.pueblo === id), n]).filter(q => q[0] >= 0);
    this.antes = { hora: g.sky.hour, tiempo: g.sky.weather, pos: [g.player.pos.x, g.player.pos.z], coche: g.settings.car }; g.play(); $('touch').hidden = $('tsys').hidden = true; $('pruebahud').hidden = false;
    this.oculta = () => { if (document.hidden) this.cortes = (this.cortes || 0) + 1; this.salto = true; }; document.addEventListener('visibilitychange', this.oculta); this.sigue();
  }
  get total() { return this.L.length * (ASIENTA + MIDE); }
  sigue() {
    const g = this.g; if (++this.k >= this.L.length) return this.fin();
    g.missions.stop(true); const m = g.routes[this.L[this.k][0]]; g.missions.start(m);
    const P = m.via, C = []; for (let i = 1; i < P.length; i++) { const r = g.graph.route(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]) || [P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]]; for (let j = 0; j < r.length; j += 2) if (!C.length || Math.hypot(r[j] - C.at(-2), r[j + 1] - C.at(-1)) > 0.5) C.push(r[j], r[j + 1]); }
    this.C = C; this.s = 0; this.i = 2; this.t = 0; this.D = []; this.h = undefined; this.parado = 0;
  }
  en(s) {   // punto del recorrido a s metros del principio
    const C = this.C; let a = 0; for (let i = 2; i < C.length; i += 2) { const l = Math.hypot(C[i] - C[i - 2], C[i + 1] - C[i - 1]); if (a + l >= s) { const t = (s - a) / (l || 1); return [C[i - 2] + (C[i] - C[i - 2]) * t, C[i - 1] + (C[i + 1] - C[i - 1]) * t]; } a += l; }
    this.s = 0; return [C[0], C[1]];
  }
  paso(real, dt) {
    const g = this.g, p = g.player, I = g.input; I.steer = I.throttle = I.brake = 0; I.handbrake = false;
    // los cuatro primeros segundos son para levantar el pueblo; si el mapa aún carga, se espera un poco más
    this.t += Math.min(real, 0.5); const carga = this.t < ASIENTA || (this.D.length === 0 && g.world.pending > 2 && this.t < ASIENTA + 10);
    if (!carga) { if (this.salto || real > 2) this.salto = false; else this.D.push(real); this.m = (this.m || 0) + real; if (this.D.length === 1) { this.m = 0; this.dib = g.renderer.info.render.triangles; } if (this.m >= MIDE) { this.R.push({ n: this.L[this.k][1], ...resumen(this.D), nitidez: g.ritmo?.dyn ?? 1, ahorro: g.ritmo?.ahorro ?? 0 }); this.todo = [...(this.todo || []), ...this.D]; this.m = 0; return this.sigue(); } }
    const f = p.forward, delante = g.traffic.cars.some(c => { const x = c.pos.x - p.pos.x, z = c.pos.z - p.pos.z, u = x * f.x + z * f.y; return u > 2 && u < 9 && Math.abs(-f.y * x + f.x * z) < 1.8; });
    this.parado = delante ? this.parado + dt : 0; const v = delante && this.parado < 1.5 ? 0 : V; this.s += v * dt;
    const a = this.en(this.s), b = this.en(this.s + 5), h = Math.atan2(b[0] - a[0], b[1] - a[1]), o = Math.min(1.9, carrilDe(g, a[0], a[1], h));
    if (this.h === undefined) { this.h = h; } else { const d = Math.atan2(Math.sin(h - this.h), Math.cos(h - this.h)); this.h += d * Math.min(1, dt * 4); }
    const nuevo = this.D.length === 0 && this.t < 0.6; p.place(a[0] - Math.cos(this.h) * o, a[1] + Math.sin(this.h) * o, this.h); p.vel.set(Math.sin(this.h) * v, Math.cos(this.h) * v); if (nuevo) g.resetCamera();
    const hecho = this.k * (ASIENTA + MIDE) + Math.min(ASIENTA, this.t) + (this.m || 0); $('pruebabar').style.width = `${Math.min(100, hecho / this.total * 100)}%`; $('pruebatxt').textContent = `${this.L[this.k][1]} · ${carga ? 'preparando' : 'midiendo'} · ${this.k + 1} de ${this.L.length}`;
  }
  fin(cortada = false) {
    const g = this.g; document.removeEventListener('visibilitychange', this.oculta); $('pruebahud').hidden = true; g.prueba = null; g.missions.stop(true); g.sky.hour = this.antes.hora; g.sky.setWeather(this.antes.tiempo);
    const r = cortada || !this.todo?.length ? null : { ...resumen(this.todo), pueblos: this.R, cortes: this.cortes || 0, ...aparato(g) }; g.toMenu(); g.spawnAt(...this.antes.pos); this.listo(r);
  }
}

function aparato(g) {
  const gl = g.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), s = g.renderer.domElement;
  return { chip: String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/^ANGLE \(|\)$|, (Vulkan|OpenGL|D3D).*/g, '').slice(0, 60), dibuja: `${s.width} × ${s.height}`, pantalla: `${Math.round(innerWidth * devicePixelRatio)} × ${Math.round(innerHeight * devicePixelRatio)}`, calidad: g.qName };
}

const n1 = v => String(Math.round(v)), coma = v => String(Math.round(v * 100)) + ' %';
export const texto = r => [`Mar Menor Driver · prueba de rendimiento`, `${n1(r.fps)} fps de media · ${n1(r.flojo)} en los momentos flojos · ${r.tirones} tirones`, ...r.pueblos.map(p => `${p.n}: ${n1(p.fps)} fps (flojo ${n1(p.flojo)}), nitidez ${coma(p.nitidez)}${p.ahorro ? `, ahorro ${p.ahorro}` : ''}`), `Dibuja a ${r.dibuja} (pantalla ${r.pantalla}) · calidad ${r.calidad}`, `Gráfica: ${r.chip}`].join('\n');

export function ensena(r) {
  const c = $('pruebares'); if (!r) { c.hidden = true; return; }
  const el = (t, cl, tx) => { const e = document.createElement(t); if (cl) e.className = cl; if (tx !== undefined) e.textContent = tx; return e; }, caja = $('pruebadatos'); caja.replaceChildren();
  const g = el('div', 'gordo'); g.append(el('b', '', n1(r.fps)), el('span', '', 'fotogramas por segundo')); caja.append(g, el('p', 'nota', nota(r)));
  const t = el('table'), cab = el('tr'); for (const x of ['Pueblo', 'Media', 'Flojo', 'Nitidez']) cab.append(el('th', '', x)); t.append(cab);
  for (const p of r.pueblos) { const f = el('tr'); for (const x of [p.n, n1(p.fps), n1(p.flojo), coma(p.nitidez)]) f.append(el('td', '', x)); t.append(f); } caja.append(t);
  caja.append(el('p', 'pie', `${r.tirones} ${r.tirones === 1 ? 'tirón' : 'tirones'} de más de una décima de segundo. Dibuja a ${r.dibuja} en una pantalla de ${r.pantalla}, calidad ${r.calidad}. ${r.chip}.${r.cortes ? ' Saliste de la página durante la prueba: repítela para un dato limpio.' : ''}`)); c.hidden = false;
  $('pruebacopia').onclick = async () => { try { await navigator.clipboard.writeText(texto(r)); $('pruebacopia').textContent = 'Copiado'; } catch { $('pruebacopia').textContent = 'Haz una captura de pantalla'; } }; $('pruebacopia').textContent = 'Copiar resultado'; $('pruebacierra').onclick = () => { c.hidden = true; };
}
