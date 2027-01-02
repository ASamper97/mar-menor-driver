// Carga y decodifica los datos del mundo (data/world.json, data/elevation.png y data/coast.png).
// Datos © OpenStreetMap contributors (ODbL 1.0). Relieve: Mapzen Terrain Tiles (AWS Open Data).

import { cargaReal, real } from './real.js';
import { cargarPueblos } from './pueblos.js';
import { sitioDe, FORMAS } from './trees.js';
import { leeAdornos, alumbra } from './adornos.js';

const STREET = new Set(['residential', 'living_street', 'unclassified', 'tertiary', 'secondary']);
// lados con aparcamiento de una calle: 1 = a la derecha del sentido (sentido único), 3 = ambos lados
// centro del carril de una calle, en metros a la derecha de su eje: los coches aparcados en un solo lado lo empujan al otro. dir: 1 en el sentido de la calle, -1 al revés, 0 el centro de lo que queda libre
export function carril(r, dir = 0) {
  const p = r.park || 0, d = p & 1, i = p >> 1 & 1, c = (i - d) * 1.05; return dir && !r.oneway ? c * dir + (r.width - 2.1 * (d + i)) / 4 : c * (dir || 1);
}
export function parkSides(r, urban) {
  if (!urban || r.bridge || r.tunnel || r.unpaved || r.ring || r.noaccess || !STREET.has(r.kind)) return 0;
  if (r.oneway) return r.lanes > 1 ? 0 : r.medida && r.width >= 7.8 ? 3 : r.width >= 4.4 ? 1 : 0;
  return r.width >= 10.5 ? 3 : 0;
}
// Arbolado de alineación: OpenStreetMap apenas recoge los árboles de calle, y en las avenidas y calles anchas de la zona
// los hay casi siempre (se ve en las fotos de docs/REALIDAD.md). Es una estimación estable, no la posición real de cada árbol.
const CT = [-11671, 9896];

function arbolado(roads, buildingsBy, { chunkOf, key, nx, ny }, colGrid, { X0, Z0, COL, cnx }, treesBy, lampsBy, libres) {
  const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const casa = (x, z, m) => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      for (const b of colGrid.get((Math.floor((z - Z0) / COL) + j) * cnx + Math.floor((x - X0) / COL) + i) || []) {
        const q = b.bbox; if (x < q[0] - m || x > q[2] + m || z < q[1] - m || z > q[3] + m) continue;
        const p = b.p, n = p.length; let dentro = false;
        for (let a = 0, c = n - 2; a < n; c = a, a += 2) { if (seg(x, z, p[c], p[c + 1], p[a], p[a + 1]) < m) return true; if ((p[a + 1] > z) !== (p[c + 1] > z) && x < (p[c] - p[a]) * (z - p[a + 1]) / (p[c + 1] - p[a + 1]) + p[a]) dentro = !dentro; }
        if (dentro) return true;
      }
    }
    return false;
  };
  const vias = new Map();   // calzadas por celdas de 100 m, para no plantar en los cruces
  const V = roads.filter(r => STREET.has(r.kind) || r.kind === 'service' || r.kind === 'primary' || r.kind === 'trunk');
  for (const r of V) for (let j = Math.floor((r.bbox[1] - 15) / 100); j <= Math.floor((r.bbox[3] + 15) / 100); j++) for (let i = Math.floor((r.bbox[0] - 15) / 100); i <= Math.floor((r.bbox[2] + 15) / 100); i++) { const k = j * 4096 + i; let l = vias.get(k); if (!l) vias.set(k, l = []); l.push(r); }
  let total = 0;
  for (const r of roads) {
    if (r.bridge || r.tunnel || r.unpaved || r.ring || r.noaccess || !(STREET.has(r.kind) || r.kind === 'primary') || r.kind === 'unclassified') continue;
    const [ci, cj] = chunkOf(r.p[0], r.p[1]); if (ci < 0 || cj < 0 || ci >= nx || cj >= ny || real.has(ci + ',' + cj) || buildingsBy[key(ci, cj)].length < 25) continue;
    const h = Math.abs(Math.sin(r.i * 91.7 + 4.1) * 9301.7) % 1, ciudad = Math.hypot(r.p[0] - CT[0], r.p[1] - CT[1]) < 4000, mayor = r.kind === 'tertiary' || r.kind === 'secondary' || r.kind === 'primary';
    if (h > (mayor ? (ciudad ? 0.9 : 0.6) : r.width < 6 ? (ciudad ? 0.55 : 0.08) : ciudad ? 0.85 : 0.25)) continue;
    const lados = mayor || h < (ciudad ? 0.5 : 0.12) ? [1, -1] : [h * 100 % 1 < 0.5 ? 1 : -1], paso = 8 + (h * 37 % 1) * 3, off = r.width / 2 + 1.45, p = r.p, fin = p.reduce((s, _, i) => i % 2 || i + 3 >= p.length ? s : s + Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), 0) - 15;   // lejos de los cruces, para no cerrar el giro
    for (const l of lados) {
      let s = 15, hecho = 0;
      for (let i = 0; i < p.length - 2; i += 2) {
        const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz) || 1;
        for (; s < L; s += paso) {
          if (hecho + s > fin) break;
          const x = p[i] + dx / L * s - dz / L * off * l, z = p[i + 1] + dz / L * s + dx / L * off * l;
          if (Math.sin(x * 7.1 + z * 3.3) > 0.86 || libres.some(c => Math.hypot(x - c[0], z - c[1]) < c[2]) || casa(x, z, 2)) continue;   // alcorques vacíos
          if ((vias.get(Math.floor(z / 100) * 4096 + Math.floor(x / 100)) || []).some(o => { const m = o.width / 2 + (o === r ? 1.1 : 6.5); for (let a = 0; a < o.p.length - 2; a += 2) if (seg(x, z, o.p[a], o.p[a + 1], o.p[a + 2], o.p[a + 3]) < m) return true; return false; })) continue;
          const [a, b] = chunkOf(x, z); if (a < 0 || b < 0 || a >= nx || b >= ny || real.has(a + ',' + b)) continue;
          const k = key(a, b); if (treesBy[k].some(t => Math.hypot(t[0] - x, t[1] - z) < 5) || lampsBy[k].some(t => Math.hypot(t[0] - x, t[1] - z) < 2.2)) continue;
          treesBy[k].push([x, z, 0]); total++;
        }
        if (hecho + s > fin) break;
        s -= L; hecho += L;
      }
    }
  }
  return total;
}
export const CHUNK = 500; // tamaño de trozo del mundo, en metros

async function fetchBytes(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo cargar ${url} (${res.status})`);
  const total = +res.headers.get('content-length') || 0;
  const reader = res.body.getReader();
  const parts = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    onProgress?.(got, total);
  }
  const buf = new Uint8Array(got); let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  // Algunos servidores ya lo descomprimen (Content-Encoding: gzip): solo se descomprime si empieza por la firma gzip.
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    const ds = new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')));
    return new Uint8Array(await ds.arrayBuffer());
  }
  return buf;
}

function decodeFeatures(arr, counts) {
  // Cada entidad: primer punto absoluto (decímetros), el resto en diferencias.
  const out = new Array(counts.length);
  let i = 0;
  for (let f = 0; f < counts.length; f++) {
    const n = counts[f]; const pts = new Float32Array(n * 2);
    let x = 0, z = 0;
    for (let k = 0; k < n; k++) { x += arr[i++]; z += arr[i++]; pts[k * 2] = x / 10; pts[k * 2 + 1] = z / 10; }
    out[f] = pts;
  }
  return out;
}

function bboxOf(p) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) { const x = p[i], z = p[i + 1]; if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; }
  return [a, b, c, d];
}

export async function loadWorld(base, progress) {
  let wb = 0, wt = 12.5e6;
  const [wbytes, meta, elevImg, coastImg, sidewalks, signage, shoreImg, quays, pueblos, alturas, osm, viajes, lineas, visto, anchos, marcas] = await Promise.all([
    fetchBytes(base + 'data/world.json', (g, t) => { wb = g; if (t) wt = t; progress?.(Math.min(1, wb / wt)); }),
    fetch(base + 'data/terrain.json').then(r => r.json()),
    loadPixels(base + 'data/elevation.png'),
    loadPixels(base + 'data/coast.png'),
    fetch(base + 'data/sidewalks.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/signage.json').then(r => r.ok ? r.json() : null).catch(() => null),
    loadPixels(base + 'data/shore.png').catch(() => null),
    fetch(base + 'data/quays.json').then(r => r.ok ? r.json() : null).catch(() => null),
    cargarPueblos(base),
    fetch(base + 'data/alturas.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    fetch(base + 'data/osm.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/viajes.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    fetch(base + 'data/lineas.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/real.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/anchos.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    fetch(base + 'data/marcas.json').then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  const W = JSON.parse(new TextDecoder().decode(wbytes));
  const T = decodeTerrain(meta, elevImg, coastImg, shoreImg);
  cargaReal(visto, W.bounds[0][0], W.bounds[0][1], CHUNK);
  const world = buildWorld(W, T, pueblos, alturas, osm, anchos, marcas); world.viajes = viajes; world.lineas = lineas;   // camino de cada pueblo a su planta de residuos (tools/viajes.js)
  world.base = base; world.sidewalks = sidewalks?.chunks || null; world.signage = signage; world.quays = quays?.quays || [];
  return world;
}

// Lee los píxeles exactos de un PNG (sin gestión de color ni premultiplicación)
async function loadPixels(url) {
  const blob = await (await fetch(url)).blob();
  const bm = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
  const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  x.drawImage(bm, 0, 0);
  return { w: bm.width, h: bm.height, data: x.getImageData(0, 0, bm.width, bm.height).data };
}

function decodeTerrain(meta, E, C, S) {
  const em = meta.elevation, cm = meta.coast;
  const elev = new Int16Array(em.nx * em.nz);
  for (let i = 0; i < elev.length; i++) elev[i] = ((E.data[i * 4] << 8) | E.data[i * 4 + 1]) - 32768;
  const sd = new Int8Array(cm.nx * cm.nz), lagoon = new Uint8Array(cm.nx * cm.nz);
  for (let i = 0; i < sd.length; i++) { sd[i] = C.data[i * 4] - 128; lagoon[i] = C.data[i * 4 + 1] > 127 ? 1 : 0; }
  // tipo de orilla (data/shore.png): 0 arena, 1 muelle, 2 roca, 3 canto rodado
  const shore = new Uint8Array(cm.nx * cm.nz);
  if (S && S.w === cm.nx && S.h === cm.nz) for (let i = 0; i < shore.length; i++) shore[i] = S.data[i * 4];
  return { enx: em.nx, enz: em.nz, ex0: em.x0, ez0: em.z0, es: em.step, snx: cm.nx, snz: cm.nz, ss: cm.step, sq: cm.scale, elev, sd, lagoon, shore };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Terrain {
  constructor(T) { Object.assign(this, T); }
  elevAt(x, z) {
    const fx = (x - this.ex0) / this.es, fz = (z - this.ez0) / this.es;
    const i = Math.max(0, Math.min(this.enx - 2, Math.floor(fx))), j = Math.max(0, Math.min(this.enz - 2, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const e = this.elev, n = this.enx;
    const a = e[j * n + i], b2 = e[j * n + i + 1], c = e[(j + 1) * n + i], d = e[(j + 1) * n + i + 1];
    return ((a * (1 - u) + b2 * u) * (1 - v) + (c * (1 - u) + d * u) * v) / 10;
  }
  // distancia con signo a la costa en metros (+ tierra, − agua), saturada a ±63,5 m
  sdAt(x, z) {
    const fx = (x - this.ex0) / this.ss - 0.5, fz = (z - this.ez0) / this.ss - 0.5;
    if (fx < 0 || fz < 0 || fx >= this.snx - 1 || fz >= this.snz - 1) return -63.5;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, s = this.sd, n = this.snx;
    const a = s[j * n + i], b2 = s[j * n + i + 1], c = s[(j + 1) * n + i], d = s[(j + 1) * n + i + 1];
    return ((a * (1 - u) + b2 * u) * (1 - v) + (c * (1 - u) + d * u) * v) * this.sq;
  }
  lagoonAt(x, z) {
    const i = Math.floor((x - this.ex0) / this.ss), j = Math.floor((z - this.ez0) / this.ss);
    if (i < 0 || j < 0 || i >= this.snx || j >= this.snz) return 0;
    return this.lagoon[j * this.snx + i];
  }
  // peso de muelle (q) y de roca (r) junto a la costa, interpolado entre celdas de 10 m
  shoreAt(x, z, out = this._sw || (this._sw = { q: 0, r: 0 })) {
    const fx = (x - this.ex0) / this.ss - 0.5, fz = (z - this.ez0) / this.ss - 0.5;
    out.q = out.r = 0;
    if (fx < 0 || fz < 0 || fx >= this.snx - 1 || fz >= this.snz - 1) return out;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, s = this.shore, n = this.snx;
    const c0 = s[j * n + i], c1 = s[j * n + i + 1], c2 = s[(j + 1) * n + i], c3 = s[(j + 1) * n + i + 1];
    if (!(c0 | c1 | c2 | c3)) return out;
    const add = (c, w) => { if (c === 1) out.q += w; else if (c >= 2) out.r += w; };
    add(c0, (1 - u) * (1 - v)); add(c1, u * (1 - v)); add(c2, (1 - u) * v); add(c3, u * v);
    return out;
  }
  // render = true: malla visible del terreno. Junto a los muelles se hunde bajo la losa de borde para que la
  // rampa entre vértices quede detrás de la pared (la física sigue usando la cota del muelle)
  heightAt(x, z, render = false) {
    const sd = this.sdAt(x, z), sw = this.shoreAt(x, z);
    if (sd <= 0) {
      // arena: fondo suave; roca: cae más rápido; muelle: calado de 3 a 6 m junto a la pared
      const sand = -Math.min(0.25 + -sd * 0.09, 5.5), rock = -Math.min(0.9 + -sd * 0.22, 7), quay = -Math.min(3.0 + -sd * 0.12, 7);
      return sand * (1 - sw.q - sw.r) + rock * sw.r + quay * sw.q;
    }
    const e = Math.max(this.elevAt(x, z), 0.5);
    const beach = 0.12 + sd * 0.06;
    // con el relieve LiDAR (paso de 10 m) la orilla es precisa: la transición es corta
    const a = this.es <= 10 ? 3 : 8, b = this.es <= 10 ? 18 : 50;
    const sand = beach + (e - beach) * smooth(a, b, sd);
    const rock = 0.35 + (e - 0.35) * smooth(0, 7, sd);
    const quay = render && sd < 5 ? -3.0 : Math.max(e, 1.2);
    return sand * (1 - sw.q - sw.r) + rock * sw.r + quay * sw.q;
  }
  normalAt(x, z, out) {
    const e = 1.5;
    const hx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    const l = Math.hypot(hx, 2 * e, hz);
    out.set(-hx / l, 2 * e / l, -hz / l);
    return out;
  }
}

function distLinea(x, z, p) { let m = 1e9; for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t)); } return m; }
function buildWorld(W, T, pueblos, alturas = {}, osm = null, anchos = {}, marcas = null) {
  const terrain = new Terrain(T);
  const [[X0, Z0], [X1, Z1]] = W.bounds;
  const nx = Math.ceil((X1 - X0) / CHUNK), nz = Math.ceil((Z1 - Z0) / CHUNK);
  const key = (i, j) => j * nx + i;
  const chunkOf = (x, z) => [Math.floor((x - X0) / CHUNK), Math.floor((z - Z0) / CHUNK)];
  const buckets = () => Array.from({ length: nx * nz }, () => []);

  // calles
  const R = W.roads;
  const rpts = decodeFeatures(R.p, R.n);
  const roads = rpts.map((p, i) => ({
    i, p, kind: W.roadKinds[R.kind[i]], name: W.names[R.name[i]], lanes: R.lanes[i],
    oneway: !!(R.flags[i] & 1), bridge: !!(R.flags[i] & 2), tunnel: !!(R.flags[i] & 4), ring: !!(R.flags[i] & 8),
    noaccess: !!(R.flags[i] & 16), unpaved: !!(R.flags[i] & 32), speed: R.speed[i], bbox: bboxOf(p), nodes: null,
  }));
  let ni = 0;
  for (const r of roads) { r.nodes = R.nodes.slice(ni, ni + r.p.length / 2); ni += r.p.length / 2; r.width = R.w ? R.w[r.i] / 10 : roadWidth(r); }
  for (const i in anchos) if (roads[i]) { const r = roads[i]; r.width = anchos[i] / 10; r.medida = true; if (!r.lanes) r.lanes = r.oneway ? 1 : 2; }   // bordillo a bordillo en la ortofoto (tools/anchos.py)
  for (const f of pueblos) for (const [x, z, w] of f.anchos || []) {   // ancho medido en la foto aérea donde OpenStreetMap solo da el tipo de vía
    let m = 6, k = null; for (const r of roads) if (x > r.bbox[0] - 6 && x < r.bbox[2] + 6 && z > r.bbox[1] - 6 && z < r.bbox[3] + 6 && !/footway|cycleway|steps|path/.test(r.kind)) for (let i = 0; i < r.p.length - 2; i += 2) { const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < m) { m = d; k = r; } }
    if (k) { k.width = w; k.medida = true; }
  }
  // pintura de la calzada leída en el vuelo de 5 cm (tools/marcas.py): en las calles vistas solo se pinta lo que hay
  const cebras = [], trazosBy = buckets(); let crossings = W.crossings || [];
  if (marcas) {
    const V = marcas.vistas.map(i => roads[i]).filter(Boolean); for (const r of V) { r.vista = true; r.centro = marcas.centro[r.i] || null; }
    for (const [l, elevado] of [[marcas.cebras, false], [marcas.elevados, true]]) for (const [i, s, largo = 4] of l) {
      const r = roads[i]; if (!r) continue; let a = 0;
      for (let q = 0; q < r.p.length - 2; q += 2) { const dx = r.p[q + 2] - r.p[q], dz = r.p[q + 3] - r.p[q + 1], L = Math.hypot(dx, dz); if (L < 0.01) continue; if (s <= a + L || q === r.p.length - 4) { const t = Math.max(0, Math.min(1, (s - a) / L)); cebras.push({ x: r.p[q] + dx * t, z: r.p[q + 1] + dz * t, tx: dx / L, tz: dz / L, r, largo, elevado }); break; } a += L; }
    }
    const enVista = ([x, z]) => V.some(r => x > r.bbox[0] - 9 && x < r.bbox[2] + 9 && z > r.bbox[1] - 9 && z < r.bbox[3] + 9 && distLinea(x, z, r.p) < 9);
    crossings = crossings.filter(c => !enVista(c)).concat(cebras.map(c => [c.x, c.z]));
    for (const t of marcas.trazos) { const q = t.map((v, i) => i < 5 ? v / 100 : v), [i, j] = chunkOf((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); if (i >= 0 && j >= 0 && i < nx && j < nz) trazosBy[key(i, j)].push(q); }
  }
  const firmes = (marcas?.firmes || []).map(f => { const p = f.map(v => v / 10); return { p, bbox: bboxOf(p) }; });   // asfalto fuera de la calzada: aparcamientos en batería, apartaderos de autobús, explanadas
  const roadsBy = buckets();
  for (const r of roads) addByBox(roadsBy, r, r.bbox, 12);

  // edificios
  const B = W.buildings;
  const bpts = decodeFeatures(B.p, B.n);
  const buildings = bpts.map((p, i) => ({
    i, p, kind: W.buildingKinds[B.kind[i]], h: B.h[i] / 10, roof: B.roof[i], color: W.names[B.col[i]],
    name: W.names[B.name[i]], proc: B.proc[i], pass: B.pass ? B.pass[i] : 0, rc: B.rc ? B.rc[i] : 0, bbox: bboxOf(p),
  }));
  for (const f of pueblos) for (const i of f.derribos || []) if (buildings[i]) buildings[i].pass = 1;   // ya no existen: no se choca con ellos (los oculta el «quita» de una obra)
  for (const i in alturas) if (buildings[i]) buildings[i].h = alturas[i];   // medidas con LIDAR (tools/lidar.py)
  for (const f of pueblos) for (const i in f.alturas || {}) if (buildings[i]) buildings[i].h = f.alturas[i];   // alturas del catastro corregidas con foto
  const buildingsBy = buckets();
  for (const b of buildings) {
    if (b.proc === 1) continue;   // relleno del generador donde el Catastro no tiene nada: no existe
    const cx = (b.bbox[0] + b.bbox[2]) / 2, cz = (b.bbox[1] + b.bbox[3]) / 2;
    const [i, j] = chunkOf(cx, cz);
    if (i >= 0 && j >= 0 && i < nx && j < nz) buildingsBy[key(i, j)].push(b);
  }
  for (const f of pueblos) for (const i in f.margenes || {}) if (buildings[i]) buildings[i].margen = f.margenes[i];   // pavimento alrededor de una obra singular
  // calles con coches aparcados en cordón (el tráfico circula apartado de ellos)
  for (const r of roads) {
    const [ci, cj] = chunkOf((r.bbox[0] + r.bbox[2]) / 2, (r.bbox[1] + r.bbox[3]) / 2);
    const urban = ci >= 0 && cj >= 0 && ci < nx && cj < nz && buildingsBy[key(ci, cj)].length > 25;
    r.park = r.park0 = parkSides(r, urban || r.kind === 'residential' || r.kind === 'living_street');
    const a = marcas?.aparca[r.i]; if (a) { r.w0 = r.width; r.park = a[0]; r.cordon = true; if (a[1]) { r.width = a[1] / 10; r.medida = true; } }   // lado y ancho leídos en la foto; las rutas se siguen planeando con lo de antes (park0, w0)
  }
  // rejilla fina para colisiones (50 m)
  const COL = 50, cnx = Math.ceil((X1 - X0) / COL), cnz = Math.ceil((Z1 - Z0) / COL);
  const colGrid = new Map();
  // obras sin edificio de catastro (monumentos, escalinatas…): su base también para el camión
  const choques = pueblos.flatMap(f => Object.values(f.choques || {}).flat()).map(q => { const p = q.flat(); return { p, bbox: bboxOf(p), h: 3, kind: 'choque', choque: true }; });
  for (const b of [...buildings, ...choques]) {
    if (b.proc === 1) continue;
    if ((b.kind === 'greenhouse' && b.h < 3) || b.pass) continue;
    const [a, c, d, e] = b.bbox;
    for (let j = Math.floor((c - Z0) / COL); j <= Math.floor((e - Z0) / COL); j++)
      for (let i = Math.floor((a - X0) / COL); i <= Math.floor((d - X0) / COL); i++) {
        const k = j * cnx + i; let l = colGrid.get(k); if (!l) colGrid.set(k, l = []); l.push(b);
      }
  }

  // zonas
  const A = W.areas;
  const apts = decodeFeatures(A.p, A.n);
  const areas = [];
  for (let i = 0; i < apts.length; i++) {
    const a = { cls: W.areaClasses[A.cls[i]], p: apts[i], hole: A.hole[i], name: W.names[A.name[i]], bbox: bboxOf(apts[i]), holes: [] };
    if (a.hole && areas.length) areas[areas.length - 1].holes.push(a.p); else areas.push(a);
  }
  const areasBy = buckets();
  for (const a of areas) addByBox(areasBy, a, a.bbox, 2);

  // árboles y farolas
  const trees = []; { let x = 0, z = 0; const p = W.trees.p; for (let i = 0; i < W.trees.k.length; i++) { x += p[i * 2]; z += p[i * 2 + 1]; trees.push([x / 10, z / 10, W.trees.k[i]]); }
    if (osm?.arboles.length) { const e = new Map(); for (let i = 0, a = osm.arboles; i < a.length; i += 4) e.set(a[i] + ',' + a[i + 1], [a[i + 2], a[i + 3] / 100]); for (const t of trees) { const q = e.get(Math.round(t[0] * 10) + ',' + Math.round(t[1] * 10)); if (q) { t[2] = q[0]; if (q[1] !== 1) t[3] = q[1]; } } }   // palmeras, palmitos y pinos según su especie (tools/osm.py)
    // donde hay foto fina, los árboles son los que se ven en ella; los del mapa solo dicen cuáles son palmeras o de qué especie
    if (real.size) {
      const viejos = new Map(); for (let i = trees.length - 1; i >= 0; i--) { const t = trees[i], k = chunkOf(t[0], t[1]).join(','); if (!real.has(k)) continue; if (t[2] || t[4]) { let l = viejos.get(k); if (!l) viejos.set(k, l = []); l.push(t); } trees.splice(i, 1); }
      const pin = (pueblos || []).flatMap(f => f.pinares || []);
      for (const [k, e] of real) for (const [x, z, r] of e.arboles) {
        const v = (viejos.get(k) || []).find(t => Math.hypot(t[0] - x, t[1] - z) < 3.5), pino = pin.some(c => Math.hypot(x - c[0], z - c[1]) < c[2]), p = Math.max(0.55, Math.min(1.9, 2 * r / 6.5 * (pino ? 1.3 : 1)));
        if (pueblos.some(f => (f.quitaArboles || []).some(c => Math.hypot(x - c[0], z - c[1]) < c[2]) || (f.arboles || []).some(a => Math.hypot(x - a[0], z - a[1]) < 2.5 + r * 0.6))) continue;
        trees.push(v?.[4] ? [x, z, v[2], p, v[4]] : [x, z, v?.[2] ?? (pino ? 2 : 0), p]);
      }
    }
    for (const f of pueblos) { const q = f.quitaArboles || []; if (q.length) for (let i = trees.length - 1; i >= 0; i--) if (q.some(c => Math.hypot(trees[i][0] - c[0], trees[i][1] - c[1]) < c[2])) trees.splice(i, 1); for (const a of f.arboles || []) trees.push(FORMAS[a[4]] ? [a[0], a[1], 0, a[3] || 1, a[4]] : a[4] ? [...sitioDe(a[4], a[2], a[0], a[1]), a[2], a[3] || 1] : a); } }
  if (marcas?.palmeras) {   // avenidas con hileras de palmeras: las de la foto de 5 cm, una a una, en lugar de las que puso el mapa
    const P = []; for (let i = 0; i < marcas.palmeras.length; i += 2) P.push([marcas.palmeras[i] / 10, marcas.palmeras[i + 1] / 10]);
    const G = new Map(); for (const p of P) { const k = Math.floor(p[0] / 16) + ',' + Math.floor(p[1] / 16); (G.get(k) || G.set(k, []).get(k)).push(p); }
    const cerca = (x, z, r) => { const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of G.get((i + a) + ',' + (j + b)) || []) if (Math.hypot(p[0] - x, p[1] - z) < r) return true; return false; };
    for (let i = trees.length - 1; i >= 0; i--) if (!FORMAS[trees[i][4]] && cerca(trees[i][0], trees[i][1], trees[i][2] === 1 ? 14 : 2.6)) trees.splice(i, 1);
    for (const p of P) trees.push([p[0], p[1], 1, 0.9]);
  }
  const treesBy = buckets();
  for (const t of trees) { const [i, j] = chunkOf(t[0], t[1]); if (i >= 0 && j >= 0 && i < nx && j < nz) treesBy[key(i, j)].push(t); }
  const lampsBy = buckets(); { let x = 0, z = 0; const p = W.lamps; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; const X = x / 10, Z = z / 10; const [ci, cj] = chunkOf(X, Z); if (ci >= 0 && cj >= 0 && ci < nx && cj < nz) lampsBy[key(ci, cj)].push([X, Z]); } }
  for (const f of pueblos) { const q = f.quitaFarolas || []; if (q.length) for (const k in lampsBy) if (lampsBy[k].length) lampsBy[k] = lampsBy[k].filter(l => !q.some(c => Math.hypot(l[0] - c[0], l[1] - c[1]) < c[2])); }
  for (const f of pueblos) for (const [x, z, r, t, a = 0] of f.modeloFarolas || []) for (const k in lampsBy) if (lampsBy[k].length) lampsBy[k] = lampsBy[k].filter(l => { if (Math.hypot(l[0] - x, l[1] - z) > r) return true; (f.adornos ||= {}); (f.adornos[t] ||= []).push([l[0], l[1], a]); return false; });   // las del mapa, con el modelo de la foto
  const adornosBy = buckets();   // mobiliario de la ficha; sus farolas alumbran como las demás (ver adornos.js)
  for (const f of pueblos) for (const a of leeAdornos(f)) { const [i, j] = chunkOf(a[0], a[1]); if (i >= 0 && j >= 0 && i < nx && j < nz) { adornosBy[key(i, j)].push(a); if (alumbra(a)) lampsBy[key(i, j)].push(a); } }
  for (const f of pueblos) for (const l of f.farolas || []) { const [i, j] = chunkOf(l[0], l[1]); if (i >= 0 && j >= 0 && i < nx && j < nz) lampsBy[key(i, j)].push(l); }   // [x, z, rumbo del brazo en grados]
  arbolado(roads, buildingsBy, { chunkOf, key, nx, ny: nz }, colGrid, { X0, Z0, COL, cnx }, treesBy, lampsBy, pueblos.flatMap(f => f.quitaArboles || []));

  // señales y mobiliario urbano de Mapillary: [x, z, tipo, ángulo en grados]
  const quad = (arr) => { const by = buckets(); if (!arr) return by; for (let i = 0; i < arr.length; i += 4) { const X = arr[i] / 10, Z = arr[i + 1] / 10; const [ci, cj] = chunkOf(X, Z); if (ci >= 0 && cj >= 0 && ci < nx && cj < nz) by[key(ci, cj)].push([X, Z, arr[i + 2], arr[i + 3] * Math.PI / 180]); } return by; };
  const signsBy = quad(W.mly?.signs), propsBy = quad([...(W.mly?.props || []), ...(osm?.piezas || [])]);   // postes, papeleras y bancos: fotos de Mapillary y OpenStreetMap

  // lo que el mapa deja en medio de ese asfalto se aparta al borde más cercano que no dé a la calzada
  for (const { p, bbox: b } of firmes) for (const by of [lampsBy, treesBy, signsBy, propsBy]) for (const k of new Set([[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(q => chunkOf(...q)).filter(([i, j]) => i >= 0 && j >= 0 && i < nx && j < nz).map(q => key(...q)))) for (const o of by[k]) {
    const [x, z] = o; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    let den = false, m = 1e9, q = null; for (let a = 0, c = p.length - 2; a < p.length; c = a, a += 2) {
      if ((p[a + 1] > z) !== (p[c + 1] > z) && x < (p[c] - p[a]) * (z - p[a + 1]) / (p[c + 1] - p[a + 1]) + p[a]) den = !den;
      const dx = p[c] - p[a], dz = p[c + 1] - p[a + 1], t = Math.max(0, Math.min(1, ((x - p[a]) * dx + (z - p[a + 1]) * dz) / (dx * dx + dz * dz || 1))), X = p[a] + dx * t, Z = p[a + 1] + dz * t, e = Math.hypot(x - X, z - Z) + 0.01, sx = X + (X - x) / e * 0.6, sz = Z + (Z - z) / e * 0.6;
      if (e < m && !roads.some(r => sx > r.bbox[0] - 8 && sx < r.bbox[2] + 8 && sz > r.bbox[1] - 8 && sz < r.bbox[3] + 8 && !/footway|cycleway|steps|path|pedestrian/.test(r.kind) && distLinea(sx, sz, r.p) < r.width / 2 + 0.3)) { m = e; q = [sx, sz]; }
    }
    if (den && q) { o[0] = q[0]; o[1] = q[1]; }
  }

  // farolas, postes y árboles puestos para la calle estrecha: se apartan a la acera de la calle ensanchada
  for (const r of roads) if (r.medida) {
    const [a0, b0] = chunkOf(r.bbox[0] - 8, r.bbox[1] - 8), [a1, b1] = chunkOf(r.bbox[2] + 8, r.bbox[3] + 8), H = r.width / 2 + 0.35, p = r.p;
    for (let j = Math.max(0, b0); j <= Math.min(nz - 1, b1); j++) for (let i = Math.max(0, a0); i <= Math.min(nx - 1, a1); i++) for (const by of [lampsBy, treesBy, signsBy, propsBy]) for (const o of by[key(i, j)]) {
      if (o[0] < r.bbox[0] - H || o[0] > r.bbox[2] + H || o[1] < r.bbox[1] - H || o[1] > r.bbox[3] + H) continue;
      let m = H, fx = 0, fz = 0;
      for (let s = 0; s < p.length - 2; s += 2) { const dx = p[s + 2] - p[s], dz = p[s + 3] - p[s + 1], t = ((o[0] - p[s]) * dx + (o[1] - p[s + 1]) * dz) / (dx * dx + dz * dz || 1); if (t < 0 || t > 1) continue; const u = o[0] - p[s] - dx * t, v = o[1] - p[s + 1] - dz * t, d = Math.hypot(u, v); if (d < m && d > 0.05) { m = d; fx = u / d; fz = v / d; } }
      if (m < H) { o[0] += fx * (r.width / 2 + 0.55 - m); o[1] += fz * (r.width / 2 + 0.55 - m); }
    }
  }

  const cochesBy = buckets(); for (const e of real.values()) for (const c of e.coches) { const [i, j] = chunkOf(c[0], c[1]); if (i >= 0 && j >= 0 && i < nx && j < nz) cochesBy[key(i, j)].push(c); }   // aparcados en la foto aérea

  const rails = W.rails.map(r => ({ kind: r.k, p: decodeFeatures(r.p, [r.n])[0] }));

  function addByBox(target, item, bb, margin) {
    const i0 = Math.max(0, Math.floor((bb[0] - margin - X0) / CHUNK)), i1 = Math.min(nx - 1, Math.floor((bb[2] + margin - X0) / CHUNK));
    const j0 = Math.max(0, Math.floor((bb[1] - margin - Z0) / CHUNK)), j1 = Math.min(nz - 1, Math.floor((bb[3] + margin - Z0) / CHUNK));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) target[key(i, j)].push(item);
  }

  const places = W.places.map(([x, z, name, kind]) => ({ x, z, name, kind }));
  const pois = W.pois.map(([x, z, name, kind]) => ({ x, z, name, kind }));

  return {
    raw: W, terrain, X0, Z0, X1, Z1, nx, nz, key, chunkOf,
    roads, roadsBy, buildings, buildingsBy, colGrid, COL, cnx, areas, areasBy, treesBy, lampsBy, adornosBy, signsBy, propsBy, cochesBy, rails,
    signals: W.signals, walls: (W.walls || []).map(w => ({ p: decodeFeatures(w.p, [w.n])[0], h: w.h })), lights: W.lights || [], crossings, cebras, trazosBy, firmes, filas: marcas?.filas || [], windmills: W.windmills, lighthouses: W.lighthouses, places, pois, peaks: W.peaks,
    origin: W.origin, ortho: W.ortho || null, pueblos,
    buildingsNear(x, z) { return colGrid.get(Math.floor((z - Z0) / COL) * cnx + Math.floor((x - X0) / COL)) || []; },
    roadsNear(x, z) { const [i, j] = chunkOf(x, z); return (i >= 0 && j >= 0 && i < nx && j < nz) ? roadsBy[key(i, j)] : []; },
    toLatLon(x, z) { const lat0 = W.origin[0], lon0 = W.origin[1]; return [lat0 - z / 110574, lon0 + x / (111320 * Math.cos(lat0 * Math.PI / 180))]; },
  };
}

export const DRIVABLE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
  'living_street', 'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'road', 'track']);

// Ancho de reserva si los datos no lo traen (el generador ya lo calcula igual en tools/build_data.py)
export function roadWidth(r) {
  const k = r.kind.replace('_link', '');
  const two = { motorway: 11, trunk: 10, primary: 9, secondary: 8, tertiary: 7, residential: 6, living_street: 5,
    unclassified: 5.5, service: 4, road: 5, pedestrian: 6, footway: 2, path: 1.6, cycleway: 2.2, track: 3.2, steps: 2, bridleway: 2 }[k] ?? 4;
  const one = { motorway: 8.5, trunk: 7.5, primary: 7, secondary: 6.5, tertiary: 6, residential: 4.5, living_street: 4, unclassified: 4.5, service: 3.5, road: 4.5 }[k] ?? two;
  let w = r.oneway && DRIVABLE.has(r.kind) ? one : two;
  if (r.lanes && DRIVABLE.has(r.kind)) w = r.lanes * 3.3 + (r.oneway ? 0.8 : 1.0);
  if (r.kind.endsWith('_link')) w = Math.min(w, r.oneway ? 5 : 7);
  if (r.ring && !r.lanes) w = Math.min(w, 7.5);
  return w;
}
