// Prueba del ajuste de calidad con aparatos simulados: cada uno tarda un tiempo por fotograma según la nitidez y el ahorro.
//   node tools/ciclo/ritmo.mjs
import { readFileSync } from 'fs'; const { Ritmo } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../../src/ritmo.js', import.meta.url), 'utf8')));
const C = [   // nombre, fotogramas de la pantalla, ms fijos, ms por píxeles a nitidez 1, ms que cuesta la oclusión, y lo que se espera
  ['móvil rápido limitado a 30', 30, 8, 10, 4, r => r.dyn === 1 && r.ahorro === 0], ['móvil rápido a 60', 60, 4, 7, 3, r => r.dyn === 1 && r.ahorro === 0],
  ['móvil justo limitado a 30', 30, 12, 20, 6, r => r.fps > 27 && r.dyn >= 0.8], ['móvil lento', 60, 14, 26, 9, r => r.fps > 29], ['móvil muy lento', 60, 30, 40, 10, r => r.dyn <= 0.71 && r.ahorro === 2], ['ordenador a 120', 120, 2, 4, 1, r => r.dyn === 1]];
let mal = 0; for (const [n, hz, fijo, px, ao, vale] of C) {
  const r = new Ritmo({ tactil: !n.startsWith('ord') }); let cambios = 0, tarde = 0, s = 7, T = 0; const al = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (; T < 300;) { let ms = fijo * (r.ahorro > 1 ? 0.85 : 1) + px * r.dyn * r.dyn + (r.ahorro ? 0 : ao); ms *= 0.94 + 0.12 * al(); if (al() < 0.01) ms += 25; const v = 1000 / hz, dt = Math.ceil(ms / v) * v / 1000; T += dt; if (r.paso(dt)) { cambios++; if (T > 120) tarde++; } }
  const ok = vale(r) && tarde <= 6; if (!ok) mal++; console.log(ok ? 'BIEN' : 'MAL ', n, `· ${r.fps.toFixed(0)} fps, tope ${r.tope}, nitidez ${r.dyn}, ahorro ${r.ahorro}, ${cambios} cambios (${tarde} pasados dos minutos)`);
}
process.exit(mal ? 1 : 0);
