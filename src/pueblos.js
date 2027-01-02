// Fichas de los pueblos (data/pueblos/<id>.json): todo lo propio de cada uno (pavimentos, aceras, arbolado, ruta, ortofoto
// fina y edificios mirados en foto) vive en su ficha; el motor es el mismo para todos. Formato y método: docs/PUEBLOS.md
import * as THREE from 'three';

export const PUEBLOS = ['sanpedro', 'sanjavier', 'alcazares', 'torrepacheco', 'launion', 'cartagena', 'lamanga', 'lamangasur', 'planta_sanjavier', 'planta_gorguel'];   // las dos últimas son las plantas de residuos donde se descarga

// Pavimentos comunes de la comarca. a, b y c: color visto al sol en foto; pieza en metros [largo, ancho].
// patron: damero (a/b) · rompejunta · recto (mezcla de a, b y c) · bandas (fondo a, cinta b cada «cada» metros) · tacos (baldosa hidráulica) · terrizo (sin juntas) · cesped · hex (pieza[0]: ancho entre caras) · plazas (asfalto a con rayas b de «ancho» cada «cada» metros)
const TIPOS = {
  adoquin_ocre: { a: '#c79a78', b: '#bd8c70', c: '#a98068', pieza: [0.2, 0.16], patron: 'rompejunta' },
  adoquin_rojizo: { a: '#c48d75', b: '#b77f69', c: '#b98672', pieza: [0.2, 0.1], patron: 'rompejunta' },
  adoquin_gris: { a: '#b3afa7', b: '#a5a29b', c: '#bdb7ab', pieza: [0.2, 0.1], patron: 'rompejunta' },
  loseta_gris: { a: '#bcb8ae', b: '#b3afa6', c: '#c2bdb1', pieza: [0.4, 0.4], patron: 'recto' },
  loseta_rojiza: { a: '#c49a84', b: '#bb8f79', c: '#c9a28d', pieza: [0.4, 0.4], patron: 'recto' },
  baldosa_tacos: { a: '#b9b5ab', b: '#afaba2', c: '#c0bbaf', pieza: [0.2, 0.2], patron: 'tacos' },
  losa_clara: { a: '#d3c9b6', b: '#cbc0ac', c: '#d9d1c1', pieza: [0.6, 0.4], patron: 'rompejunta' },
  granito: { a: '#aaa8a5', b: '#9f9d9b', c: '#b5b2ad', pieza: [0.6, 0.3], patron: 'rompejunta' },
  cesped: { a: '#8c9a4a', b: '#7a8f40', c: '#a2a35a', pieza: [1, 1], patron: 'cesped' },
  terrizo: { a: '#c9a77c', b: '#c09c71', c: '#d0b189', pieza: [1, 1], patron: 'terrizo' },
};
const PATRON = { damero: 0, rompejunta: 1, recto: 2, bandas: 3, tacos: 4, terrizo: 5, cesped: 6, hex: 7, plazas: 8 }, ANCHO = 4;

export const uPav = { value: null };
const vacia = (() => { const t = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t; })();
let fichas = [], filas = [], porChunk = new Map();

const lin = (h) => { const c = new THREE.Color(h); return [c.r * 0.55, c.g * 0.55, c.b * 0.55]; };   // de color al sol en foto a albedo del juego
function fila(p, tipo, ang = 0, org = [0, 0]) {
  const t = { ...(TIPOS[tipo] || TIPOS.loseta_gris), ...(p?.tipos?.[tipo] || {}) }, a = ang * Math.PI / 180;
  filas.push([...lin(t.a), /^(cesped|jardin)/.test(tipo) ? 6 : PATRON[t.patron] ?? 1, ...lin(t.b || t.a), t.pieza[0], ...lin(t.c || t.a), t.pieza[1], Math.cos(a), Math.sin(a), t.pulido ? 0.42 : 0.82, t.cada || 3, org[0], org[1], t.ancho || 0.4, 0]);
  return filas.length - 1;
}

export async function cargarPueblos(base) {
  const l = await Promise.all(PUEBLOS.map(id => fetch(new URL(`data/pueblos/${id}.json`, base)).then(r => r.ok ? r.json() : null).catch(() => null)));
  await Promise.all(l.map(async p => { if (p?.pavimentos?.length) p._losas = await fetch(new URL(`data/pueblos/losas/${p.id}.json`, base)).then(r => r.ok ? r.json() : null).catch(() => null); }));
  fichas = l.filter(Boolean); filas = []; porChunk = new Map(); fila(null, 'adoquin_ocre');                     // fila 0: sin ficha
  for (const p of fichas) {
    // acera: «tipo» o reparto por barrios { tipo: peso }; aceras: calles o zonas con un pavimento concreto
    const vistas = Object.entries(p.acerasVistas || {}).map(([t, l]) => [t, l.length]), r = vistas.length ? Object.fromEntries(vistas) : typeof p.acera === 'string' ? { [p.acera]: 1 } : p.acera || { adoquin_ocre: 1 }, s = Object.values(r).reduce((a, b) => a + b, 0); let ac = 0;
    p._acera = Object.entries(r).map(([t, w]) => [ac += w / s, fila(p, t)]);
    p._suelo = fila(p, p.suelo || Object.keys(r)[0], p.angulo || 0, p.centro);
    p._calles = new Map(); for (const [t, l] of Object.entries(p.acerasVistas || {})) { const f = fila(p, t, 0, p.centro); for (const c of l) p._calles.set(c, f); }
    for (const a of p.aceras || []) { const f = fila(p, a.tipo, a.angulo || 0, p.centro); for (const c of a.calles || []) p._calles.set(c, f); }
    p._zonas = (p.pavimentos || []).filter(z => z.poly?.length > 2).map((z, n) => { const xs = z.poly.map(q => q[0]), zs = z.poly.map(q => q[1]); return { n, poly: z.poly, marca: z.marca !== false, firme: !!z.firme, blando: /cesped|hierba|tierra|pinocha|arena|duna|ladera|solar/.test(z.tipo), aparca: /aparc|servicio/i.test(z.nombre || ''), f: fila(p, z.tipo, z.angulo || 0, z.origen || z.poly[0]), bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }; });
  }
  const n = filas.length, D = new Float32Array(n * 5 * 4); filas.forEach((v, i) => D.set(v, i * 20));
  uPav.value = new THREE.DataTexture(D, 5, n, THREE.RGBAFormat, THREE.FloatType); uPav.value.needsUpdate = true;
  return fichas;
}

const dentro = (P, x, z) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
export function puebloDe(x, z) { let m = null, d = 1e9; for (const p of fichas) { const q = Math.hypot(x - p.centro[0], z - p.centro[1]) / (p.radio || 1500); if (q < d) { d = q; m = p; } } return m; }

// aceras de un trozo, con las plazas de las fichas a su misma altura: { polys, fila(índice) }
export function losasDe(k, polys) {
  let r = polys || [], f = []; for (const p of fichas) { const e = p._losas?.[k]; if (!e) continue; r = [...e.a, ...e.p.map(q => q[1])]; f = [...e.a.map(() => 0), ...e.p.map(q => p._zonas.find(z => z.n === q[0])?.f || 0)]; }
  return { polys: r, fila: f };
}

// pavimento de una acera: el de la plaza que pisa, el de su calle o el del barrio
export function pavAcera(pts, x, z, calle) {
  const p = puebloDe(x, z); if (!p) return 0;
  for (const q of p._zonas) if (x > q.bb[0] && x < q.bb[2] && z > q.bb[1] && z < q.bb[3] && pts.reduce((a, v) => a + dentro(q.poly, v.x, v.y), 0) > pts.length * 0.6) return -q.f;   // negativo: orientado con la plaza, no con la acera
  const c = p._calles.get(calle); if (c) return c;
  const h = Math.sin(Math.floor(x / 320) * 127.1 + Math.floor(z / 320) * 311.7) * 43758.5453, r = h - Math.floor(h); return (p._acera.find(a => r <= a[0]) || p._acera[0])[1];
}
// ¿pisa una plaza, un parque o una calle peatonal de la ficha?
export const enPlaza = (x, z) => { for (const p of fichas) for (const q of p._zonas) if (!q.aparca && !q.firme && x > q.bb[0] && x < q.bb[2] && z > q.bb[1] && z < q.bb[3] && dentro(q.poly, x, z)) return true; return false; };
export const enBlando = (x, z) => { let b = false; for (const p of fichas) for (const q of p._zonas) if (x > q.bb[0] && x < q.bb[2] && z > q.bb[1] && z < q.bb[3] && dentro(q.poly, x, z)) b = q.blando; return b; };   // césped o tierra: manda la última zona, como al pintarlas
export const tieneCalles = (x, z) => !!puebloDe(x, z)?._calles.size;

// zonas pavimentadas que tocan un trozo, y su textura (1 m por texel, sin filtrar): R zona, G zona vecina, B distancia a la linde.
// Con la distancia el sombreador traza la linde recta aunque el texel sea de un metro
export function zonasDe(x0, z0, size) {
  const k = x0 + ',' + z0; let e = porChunk.get(k); if (e) return e;
  const p = puebloDe(x0 + size / 2, z0 + size / 2), Z = fichas.flatMap(f => f._zonas).filter(q => q.bb[0] < x0 + size && q.bb[2] > x0 && q.bb[1] < z0 + size && q.bb[3] > z0);
  e = { zonas: Z, suelo: p ? p._suelo : 0, tex: vacia };
  if (Z.length) {
    const n = 512, D = new Uint8Array(n * n), m = size / n, R = 2.5, L = new Float32Array(n * n).fill(R), V = new Uint8Array(n * n), O = new Uint8Array(n * n * 4);
    const de = (x, z) => { for (let i = Z.length - 1; i >= 0; i--) { const b = Z[i].bb; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && dentro(Z[i].poly, x, z)) return Z[i].f; } return 0; };
    // relleno por filas (manda la última zona) y, fuera, 4 m de margen con la zona más cercana
    for (const q of Z) for (let j = Math.max(0, Math.floor((q.bb[1] - z0) / m)), jf = Math.min(n - 1, Math.ceil((q.bb[3] - z0) / m)); j <= jf; j++) {
      const z = z0 + (j + 0.5) * m, X = []; for (let i = 0, k = q.poly.length - 1; i < q.poly.length; k = i++) { const A = q.poly[i], B = q.poly[k]; if ((A[1] > z) !== (B[1] > z)) X.push((B[0] - A[0]) * (z - A[1]) / (B[1] - A[1]) + A[0]); } X.sort((u, v) => u - v);
      for (let i = 0; i + 1 < X.length; i += 2) { const i0 = Math.max(0, Math.ceil((X[i] - x0) / m - 0.5)), i1 = Math.min(n - 1, Math.ceil((X[i + 1] - x0) / m - 0.5) - 1); if (i1 >= i0) D.fill(q.f, j * n + i0, j * n + i1 + 1); } }
    { const C = D.slice(), g = 4; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; if (!C[o]) D[o] = (i >= g && C[o - g]) || (i < n - g && C[o + g]) || (j >= g && C[o - g * n]) || (j < n - g && C[o + g * n]) || 0; } }
    for (const q of Z) for (let s = 0, r = q.poly.length - 1; s < q.poly.length; r = s++) {
      const [ax, az] = q.poly[r], ex = q.poly[s][0] - ax, ez = q.poly[s][1] - az, l2 = ex * ex + ez * ez || 1;
      const j0 = Math.max(0, Math.floor((Math.min(az, az + ez) - R - z0) / m)), j1 = Math.min(n - 1, Math.ceil((Math.max(az, az + ez) + R - z0) / m));
      for (let j = j0; j <= j1; j++) {   // en cada fila, solo el tramo que queda a menos de R del lado
        const c = z0 + (j + 0.5) * m - az, u = Math.abs(ez) < 0.01 ? [0, 1] : [(c - R) / ez, (c + R) / ez].map(t => Math.max(0, Math.min(1, t))), xa = ax + ex * u[0], xb = ax + ex * u[1], i0 = Math.max(0, Math.floor((Math.min(xa, xb) - R - x0) / m)), i1 = Math.min(n - 1, Math.ceil((Math.max(xa, xb) + R - x0) / m));
        for (let i = i0; i <= i1; i++) {
        const o = j * n + i; if (!D[o]) continue; const x = x0 + (i + 0.5) * m, z = z0 + (j + 0.5) * m, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), px = ax + ex * t, pz = az + ez * t, d = Math.hypot(x - px, z - pz); if (d >= L[o]) continue;
        const h = d > 0.02 ? 0.05 / d : 0, nx = h ? (x - px) * h : -ez / Math.sqrt(l2) * 0.05, nz = h ? (z - pz) * h : ex / Math.sqrt(l2) * 0.05, a = de(px + nx, pz + nz), b = de(px - nx, pz - nz), v = a === D[o] ? b : a;
        if (a && b && a !== b && v !== D[o]) { L[o] = d; V[o] = v; } } } }
    for (let o = 0; o < n * n; o++) { O[o * 4] = D[o]; O[o * 4 + 1] = V[o]; O[o * 4 + 2] = L[o] / R * 255; O[o * 4 + 3] = 255; }
    e.tex = new THREE.DataTexture(O, n, n); e.tex.needsUpdate = true;
  }
  porChunk.set(k, e); return e;
}
export function soltarZonas(x0, z0) { const k = x0 + ',' + z0, e = porChunk.get(k); if (e) { if (e.tex !== vacia) e.tex.dispose(); porChunk.delete(k); } }

// color del pavimento «f» en el punto q (metros, ya orientado). Deja en gPavN el bisel de la junta y en gPavR la rugosidad.
export const PAV_GLSL = /* glsl */`
uniform highp sampler2D uPav; vec2 gPavN; float gPavR;
vec4 pavT(int f, int i){ return texelFetch(uPav, ivec2(i, f), 0); }
vec2 pavEjes(int f, vec2 p){ vec4 t = pavT(f, 3), o = pavT(f, 4); p -= o.xy; return vec2(dot(p, t.xy), dot(p, vec2(-t.y, t.x))); }
int zonaT(sampler2D z, vec2 uv, out float linde){   // zona en un punto y distancia con signo a su linde (99: lejos)
  ivec2 n = textureSize(z, 0); vec2 p = uv*vec2(n) - 0.5; ivec2 c = ivec2(floor(p)); vec2 k = p - vec2(c); vec3 N = texelFetch(z, clamp(ivec2(floor(p + 0.5)), ivec2(0), n - 1), 0).rgb; linde = 99.0;
  int a = int(N.r*255.0 + 0.5), b = int(N.g*255.0 + 0.5); if (b == 0) return a; float s = 0.0;
  for (int i = 0; i < 4; i++) { ivec2 e = ivec2(i & 1, i >> 1); vec3 v = texelFetch(z, clamp(c + e, ivec2(0), n - 1), 0).rgb; int r = int(v.r*255.0 + 0.5); s += (e.x == 1 ? k.x : 1.0 - k.x)*(e.y == 1 ? k.y : 1.0 - k.y)*(r == a ? v.b : r == b ? -v.b : 0.0); }
  linde = abs(s)*2.5; return s >= 0.0 ? a : b; }
vec3 pavColor(int f, vec2 q, float suc){
  vec4 A = pavT(f, 0), B = pavT(f, 1), C = pavT(f, 2), E = pavT(f, 3); int pt = int(A.w + 0.5); vec2 tm = vec2(B.w, C.w), b = q/tm; if (pt == 1) b.x += 0.5*mod(floor(b.y), 2.0);
  vec2 id = floor(b), fr = (fract(b) - 0.5)*tm; float fw = length(fwidth(q)), h = hsh(id + 0.5), h2 = hsh(id.yx + 31.7), lejos = smoothstep(0.2*tm.y, 0.9*tm.y, fw);
  vec2 bor = tm*0.5 - abs(fr); float d = min(bor.x, bor.y), jun = (1.0 - smoothstep(0.0012, 0.0035 + fw*0.65, d))*(1.0 - lejos);
  vec3 mz = A.rgb*0.55 + B.rgb*0.3 + C.rgb*0.15, col = h < 0.55 ? A.rgb : h < 0.85 ? B.rgb : C.rgb; gPavR = E.z;
  if (pt == 0) { col = mix(A.rgb, B.rgb, mod(id.x + id.y, 2.0)); mz = (A.rgb + B.rgb)*0.5; }
  if (pt == 3) { float an = pavT(f, 4).z; vec2 g = abs(mod(q + an*0.5, E.w)); float ci = step(min(g.x, g.y), an); col = mix(h < 0.6 ? A.rgb : C.rgb, B.rgb, ci); mz = mix(A.rgb, B.rgb, mix(ci, 2.0*an/E.w, smoothstep(0.3, 1.5, fw))); }
  if (pt == 7) { // hexágonos: cada pieza, el centro más cercano de dos rejillas; el canto, la distancia a la cara
    vec2 s = vec2(1.0, 1.7320508)*tm.x, u = mod(q, s) - s*0.5, v = mod(q + s*0.5, s) - s*0.5; bool i1 = dot(u, u) < dot(v, v); vec2 g = i1 ? u : v, c = (q - g)/tm.x, a = abs(g); float e = tm.x*0.5 - max(a.x, a.x*0.5 + a.y*0.8660254), lj = smoothstep(0.2*tm.x, 0.9*tm.x, fw), k = hsh(floor(c*2.0 + 0.5) + 0.5);
    gPavN = vec2(0.0); vec3 z = mix((k < 0.55 ? A.rgb : k < 0.85 ? B.rgb : C.rgb)*(0.91 + 0.18*fract(k*17.0)), mz, lj); z *= 0.88 + 0.22*fbm3(q*0.22); return mix(z, vec3(0.075, 0.066, 0.055), (1.0 - smoothstep(0.0012, 0.0035 + fw*0.65, e))*(1.0 - lj)*0.66); }
  if (pt == 6) { // césped: briznas de cerca, corros más secos y siega desigual de lejos
    gPavN = vec2(0.0); gPavR = 0.95; float n = fbm3(q*0.35), ce = 1.0 - smoothstep(0.006, 0.03, fw), md = 1.0 - smoothstep(0.05, 0.3, fw); vec3 g = mix(A.rgb, n > 0.5 ? B.rgb : C.rgb, abs(n - 0.5)*2.0);
    g = mix(g, vec3(dot(g, vec3(0.45)))*vec3(1.28, 1.1, 0.62), smoothstep(0.5, 0.75, fbm3(q*0.13 + 17.0))*0.6);
    float br = vnoise(vec2(q.x*61.0 + 3.0*vnoise(q*5.0), q.y*17.0))*0.5 + vnoise(vec2(q.x*19.0, q.y*57.0 + 3.0*vnoise(q*6.0 + 9.0)))*0.5; g *= mix(1.0, 0.62 + 1.0*br, ce); return g*(1.0 + (vnoise(q*6.5) - 0.5)*0.5*md)*(0.82 + 0.36*fbm3(q*0.9 + 3.0))*1.12; }
  if (pt == 5) { gPavN = vec2(0.0); gPavR = 0.95; float n = fbm3(q*0.35); return mix(A.rgb, n > 0.5 ? B.rgb : C.rgb, abs(n - 0.5)*2.0)*(0.9 + 0.2*vnoise(q*9.0)*(1.0 - lejos) + 0.1*fbm3(q*0.07)); }
  if (pt == 8) { // asfalto de aparcamiento, con las rayas de las plazas gastadas
    gPavN = vec2(0.0); gPavR = 0.9; float an = pavT(f, 4).z, g = abs(mod(q.x + E.w*0.5, E.w) - E.w*0.5), li = (1.0 - smoothstep(an*0.5, an*0.5 + 0.01 + fw, g))*min(1.0, an/(an + fw))*(0.55 + 0.45*smoothstep(0.3, 0.6, fbm3(q*2.3)));
    float n = fbm3(q*0.3), gr = 1.0 - smoothstep(0.004, 0.03, fw); vec3 c = mix(A.rgb, C.rgb, n)*(0.9 + 0.2*n)*(1.0 + (vnoise(q*71.0) - 0.5)*0.45*gr); c *= 1.0 - 0.35*smoothstep(0.66, 0.8, fbm3(q*0.8 + 11.0))*suc; return mix(c, B.rgb, li); }
  col = mix(col*(0.91 + 0.18*h2), mz, lejos); gPavN = -sign(fr)*vec2(step(bor.x, bor.y), step(bor.y, bor.x))*(1.0 - smoothstep(0.002, 0.008, d))*(1.0 - lejos)*0.25;
  if (pt == 4) { vec2 t = fract(b)*3.0, u = abs(fract(t) - 0.5); float s = max(u.x, u.y), v = 1.0 - smoothstep(0.02, 0.09, fw); col *= 1.0 - 0.34*smoothstep(0.4, 0.45, s)*v; gPavN += -sign(fract(t) - 0.5)*step(vec2(s), u)*smoothstep(0.34, 0.42, s)*0.22*v; }
  // desgaste: suciedad en las zonas bajas, alguna pieza repuesta más clara y chicles
  float su = smoothstep(0.52, 0.8, fbm3(q*0.9 + 40.0)); col *= (0.88 + 0.22*fbm3(q*0.22))*(1.0 - 0.16*su*suc); col *= 1.0 + 0.13*step(0.985, h2)*(1.0 - lejos);
  { vec2 c = floor(q*3.1), o = fract(q*3.1) - 0.5 - (vec2(hsh(c + 3.0), hsh(c + 9.0)) - 0.5)*0.7; col *= 1.0 - 0.42*step(0.94, hsh(c + 1.7))*(1.0 - smoothstep(0.05, 0.075, length(o)))*(1.0 - smoothstep(0.01, 0.05, fw))*suc; }
  return mix(col, vec3(0.075, 0.066, 0.055), jun*0.66);
}`;
