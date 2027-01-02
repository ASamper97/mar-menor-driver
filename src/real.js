// Lo que la ortofoto enseña en los trozos con foto fina (data/real.json, tools/real.py): árboles, coches aparcados y suelo.
// En esos trozos no se inventa nada de esto: ni árboles de calle a intervalos ni filas de coches por sorteo.
const SU = 512;
export const real = new Map();   // "i,j" -> { arboles, coches, suelo }

export function cargaReal(J, X0, Z0, T) {
  real.clear();
  for (const k in J || {}) {
    const [i, j] = k.split('_').map(Number), e = J[k], x0 = X0 + i * T, z0 = Z0 + j * T, A = [], C = [];
    for (let q = 0; q < e.arboles.length; q += 3) A.push([x0 + e.arboles[q], z0 + e.arboles[q + 1], e.arboles[q + 2]]);
    for (let q = 0; q < e.coches.length; q += 3) { const r = e.coches[q + 2] * Math.PI / 180; C.push([x0 + e.coches[q], z0 + e.coches[q + 1], Math.atan2(Math.cos(r), Math.sin(r))]); }
    real.set(i + ',' + j, { arboles: A, coches: C, carreras: e.suelo });
  }
}

// lienzo de 1 m por píxel con el suelo de un tipo (1 asfalto, 2 césped); null si no hay
export function sueloReal(i, j, tipo, color) {
  const e = real.get(i + ',' + j); if (!e || !e.carreras.includes(tipo + '') ) return null;
  const im = new ImageData(SU, SU), [r, g, b] = color; let o = 0, hay = false;
  for (const c of e.carreras.split(' ')) { const n = parseInt(c.slice(1), 36); if (+c[0] === tipo) { hay = true; for (let q = o; q < o + n; q++) { im.data[q * 4] = r; im.data[q * 4 + 1] = g; im.data[q * 4 + 2] = b; im.data[q * 4 + 3] = 255; } } o += n; }
  if (!hay) return null;
  const c = document.createElement('canvas'); c.width = c.height = SU; c.getContext('2d').putImageData(im, 0, 0); return c;
}
