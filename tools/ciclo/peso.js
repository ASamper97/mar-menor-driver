// Mide lo que cuesta un fotograma en varios puntos de la ruta: dibujos, triángulos y milisegundos de procesador.
// Los milisegundos se miden con la tarjeta gráfica anulada, así que valen para comparar versiones, no para saber los fps de un móvil.
export async function aqui(g, metro) {
  const R = g.missions.rec.plan, P = g.player; metro = Math.min(metro, R.cum.at(-1) - 5); let i = 0; while (i < R.cum.length - 2 && R.cum[i + 1] < metro) i++;
  const q = (metro - R.cum[i]) / (R.cum[i + 1] - R.cum[i] || 1), x = R.pts[i * 2], z = R.pts[i * 2 + 1], a = R.pts[i * 2 + 2] - x, b = R.pts[i * 2 + 3] - z;
  P.place(x + a * q, z + b * q, Math.atan2(a, b)); g.resetCamera(); g.obsAt = null;
  for (let t = 0; t < 45; t++) { for (let k = 0; k < 4; k++) { g.world.update(P.pos, 0.1, 40); P.settle(0.03); P.sync(0.02); g.updateCamera(0.05); } await new Promise(f => setTimeout(f, 90)); if (t > 6 && !g.world.pending && !g.world.faltanLugares && ![...g.world.chunks.values()].some(c => c.lod === 0 && c.waitOrtho)) break; }
}
export function fotograma(g) {
  const gl = g.renderer.getContext(), nada = () => { }, N = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'], I = g.renderer.info; 
  const pinta = () => g.loop(); pinta();
  const llamadas = I.render.calls, triangulos = I.render.triangles; for (const n of N) gl[n] = nada; const T = []; for (let k = 0; k < 50; k++) { const t = performance.now(); pinta(); T.push(performance.now() - t); } for (const n of N) delete gl[n];
  T.sort((a, b) => a - b); return { llamadas, triangulos, ms: +T[20].toFixed(1), peor: +T[47].toFixed(1) };
}
