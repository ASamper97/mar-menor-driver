import { towerFrame } from './landmarks.js';
// Carga y decodifica los datos del mundo (data/world.json, data/elevation.png y data/coast.png).
// Datos © OpenStreetMap contributors (ODbL 1.0). Relieve: Mapzen Terrain Tiles (AWS Open Data).

const STREET = new Set(['residential', 'living_street', 'unclassified', 'tertiary', 'secondary']);
// lados con aparcamiento de una calle: 1 = a la derecha del sentido (sentido único), 3 = ambos lados
export function parkSides(r, urban) {
  if (!urban || r.bridge || r.tunnel || r.unpaved || r.ring || r.noaccess || !STREET.has(r.kind)) return 0;
  if (r.oneway) return r.width >= 4.4 && r.lanes <= 1 ? 1 : 0;
  return r.width >= 10.5 ? 3 : 0;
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
  // Todas las coordenadas de una categoría van en un único Float32Array y cada entidad es una vista
  // (subarray) sobre él: ~180.000 búferes menos solo en edificios, con los mismos valores.
  let tot = 0; for (let f = 0; f < counts.length; f++) tot += counts[f];
  const all = new Float32Array(tot * 2), out = new Array(counts.length);
  let i = 0, o = 0;
  for (let f = 0; f < counts.length; f++) {
    const n = counts[f], s = o;
    let x = 0, z = 0;
    for (let k = 0; k < n; k++) { x += arr[i++]; z += arr[i++]; all[o++] = x / 10; all[o++] = z / 10; }
    out[f] = all.subarray(s, o);
  }
  return out;
}

function bboxOf(p) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) { const x = p[i], z = p[i + 1]; if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; }
  return [a, b, c, d];
}

// lugares emblemáticos (tools/landmarks.py): se localiza cada edificio por el centroide de su planta y se le dan la
// altura por plantas reales, el color documentado y la familia histórica; landmarks.js añade después el detalle
function applyLandmarks(world, L) {
  const out = [];
  for (const lm of L?.landmarks || []) {
    const [cx, cz] = lm.c; let best = null, bd = 4;
    const [i, j] = world.chunkOf(cx, cz);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const b of world.buildingsBy[world.key(i + a, j + c)] || []) {
      const p = b.p, n = p.length / 2; let x = 0, z = 0; for (let q = 0; q < n; q++) { x += p[q * 2]; z += p[q * 2 + 1]; }
      const dd = Math.hypot(x / n - cx, z / n - cz); if (dd < bd) { bd = dd; best = b; }
    }
    if (!best) { console.warn('lugar emblemático sin edificio:', lm.id); continue; }
    best.h = lm.H; best.fam = 1; best.kind = 'apartments';
    best.lm = { id: lm.id, floors: lm.floors, fh: lm.H / lm.floors, wall: lm.wall, brick: !!lm.brick };
    lm.b = best; out.push(lm);
    // torreón: un edificio más, con la misma familia, color, ladrillo y rejilla de plantas que el edificio
    if (lm.tower) {
      const f = towerFrame(lm);
      let cw = f.corners; const ar = cw.reduce((s, [x, z], i) => { const [x2, z2] = cw[(i + 1) % 4]; return s + x * z2 - x2 * z; }, 0);
      if (ar < 0) cw = cw.slice().reverse();
      const p = new Float32Array(cw.flat()), fh = lm.H / lm.floors, floors = Math.max(1, Math.round(f.h / fh));
      const tb = { i: 900000 + out.length, p, kind: 'apartments', h: f.h, roof: 0, color: '', name: lm.name + ' (torreón)', proc: 0, pass: 0, rc: 0, bbox: bboxOf(p), fam: 1,
        lm: { id: lm.id + '_torre', floors, fh: f.h / floors, wall: lm.wall, brick: !!lm.brick, tower: true } };
      const [ti, tj] = world.chunkOf((tb.bbox[0] + tb.bbox[2]) / 2, (tb.bbox[1] + tb.bbox[3]) / 2);
      world.buildingsBy[world.key(ti, tj)].push(tb); world.buildings.push(tb);
    }
  }
  return out;
}

export async function loadWorld(base, progress) {
  let wb = 0, wt = 12.5e6;
  const [wbytes, meta, elevImg, coastImg, sidewalks, signage, shoreImg, quays, territory, landmarks, agri, localkit, shopedges, plazas] = await Promise.all([
    fetchBytes(base + 'data/world.json', (g, t) => { wb = g; if (t) wt = t; progress?.(Math.min(1, wb / wt)); }),
    fetch(base + 'data/terrain.json').then(r => r.json()),
    loadPixels(base + 'data/elevation.png'),
    loadPixels(base + 'data/coast.png'),
    fetch(base + 'data/sidewalks.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/signage.json').then(r => r.ok ? r.json() : null).catch(() => null),
    loadPixels(base + 'data/shore.png').catch(() => null),
    fetch(base + 'data/quays.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/territory.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/landmarks.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/agri.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/localkit.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/shopedges.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(base + 'data/plazas.json').then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  const W = JSON.parse(new TextDecoder().decode(wbytes));
  const T = decodeTerrain(meta, elevImg, coastImg, shoreImg);
  const world = buildWorld(W, T);
  world.base = base; world.sidewalks = sidewalks?.chunks || null; world.signage = signage; world.quays = quays?.quays || []; world.slipways = quays?.slipways || []; world.territory = territory;
  world.landmarks = applyLandmarks(world, landmarks);
  world.agri = agri;
  world.localkit = localkit?.items || [];
  world.plazas = plazas; if (plazas) applyPlazas(world, plazas);
  // escaparates: lados a la calle y comercio de OSM cerca (tools/shopfronts.py)
  if (shopedges) { world.shopEdges = new Map(); for (const [i, m, c] of shopedges.b) world.shopEdges.set(i, m | (c ? 0x80000000 : 0)); }
  // iglesias documentadas: el volumen lo dibuja landmarks.js; el edificio genérico se oculta (la colisión se mantiene)
  world.churches = [];
  for (const ch of landmarks?.churches || []) {
    const [cx, cz] = ch.c, [i, j] = world.chunkOf(cx, cz); let best = null, bd = 4;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const b of world.buildingsBy[world.key(i + a, j + c)] || []) {
      const p = b.p, n = p.length / 2; let x = 0, z = 0; for (let q = 0; q < n; q++) { x += p[q * 2]; z += p[q * 2 + 1]; }
      const dd = Math.hypot(x / n - cx, z / n - cz); if (dd < bd) { bd = dd; best = b; }
    }
    // la planta puede venir de OSM y no coincidir con ningún edificio del mapa: entonces basta con ocultar lo que cae dentro
    if (best) { best.hidden = true; best.h = ch.H; }
    world.churches.push(ch);
    // los demás edificios con el centroide dentro de la planta del templo (cuando la planta viene de OSM y el mapa la
    // tenía partida en varios)
    const cp = ch.p.flat();
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const b of world.buildingsBy[world.key(i + a, j + c)] || []) {
      if (b.hidden) continue;
      const p = b.p, n = p.length / 2; let x = 0, z = 0; for (let q = 0; q < n; q++) { x += p[q * 2]; z += p[q * 2 + 1]; }
      if (pip(x / n, z / n, cp)) b.hidden = true;
    }
  }
  return world;
}

// lugares prioritarios del cierre de la fase 3 (tools/plazas.py): color y teja del Zoco, árboles genéricos que ocupan el
// sitio de los ficus de San Francisco y especie de las filas de palmeras del paseo de Alfonso XII
function applyPlazas(world, D) {
  const near = (cx, cz, r, fn) => { const [i, j] = world.chunkOf(cx, cz); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) fn(world.key(i + a, j + c)); };
  for (const [cx, cz, col, roof] of D.recolor || []) near(cx, cz, 4, (k) => {
    for (const b of world.buildingsBy[k] || []) {
      const p = b.p, n = p.length / 2; let x = 0, z = 0; for (let q = 0; q < n; q++) { x += p[q * 2]; z += p[q * 2 + 1]; }
      if (Math.hypot(x / n - cx, z / n - cz) < 1.5) { b.color = col; b.roof = roof; b.rc = 0; }
    }
  });
  for (const [cx, cz, r] of D.cleartrees || []) near(cx, cz, r, (k) => {
    const L = world.treesBy[k]; if (!L) return;
    for (let q = L.length - 1; q >= 0; q--) if (Math.hypot(L[q][0] - cx, L[q][1] - cz) < r) L.splice(q, 1);
  });
  // suelo pavimentado por plazas.js: la vegetación dispersa (scatter.js) no se coloca encima
  const segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
  const paved = (D.pav || []).map((pv) => { const pts = pv.r || pv.p; let b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of pts) b = [Math.min(b[0], x - 10), Math.min(b[1], z - 10), Math.max(b[2], x + 10), Math.max(b[3], z + 10)]; return { pv, b }; });
  // y las vías del tren que dibuja plazas.js (balasto de 3,2 m), en tramos de 200 m para que la caja sea útil
  for (const r of world.rails || []) {
    if (r.kind !== 'rail' && r.kind !== 'narrow_gauge' && r.kind !== 'light_rail') continue;
    let seg = [];
    const push = () => { if (seg.length < 2) return; let b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of seg) b = [Math.min(b[0], x - 3), Math.min(b[1], z - 3), Math.max(b[2], x + 3), Math.max(b[3], z + 3)]; paved.push({ pv: { r: seg }, b }); };
    for (let i = 0; i < r.p.length; i += 2) { seg.push([r.p[i], r.p[i + 1], 1.8, 1.8]); if (seg.length >= 2 && Math.hypot(seg[0][0] - r.p[i], seg[0][1] - r.p[i + 1]) > 200) { push(); seg = [seg[seg.length - 1]]; } }
    push();
  }
  // rejilla de 100 m con las piezas que la tocan (la vegetación dispersa pregunta decenas de miles de veces por trozo)
  const PG = new Map(), gk = (i, j) => i * 100000 + j;
  for (const e of paved) for (let i = Math.floor(e.b[0] / 100); i <= Math.floor(e.b[2] / 100); i++) for (let j = Math.floor(e.b[1] / 100); j <= Math.floor(e.b[3] / 100); j++) { const k = gk(i, j); (PG.get(k) || PG.set(k, []).get(k)).push(e); }
  world.onPaved = (x, z) => {
    const L = PG.get(gk(Math.floor(x / 100), Math.floor(z / 100))); if (!L) return false;
    for (const { pv, b } of L) {
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
      if (pv.p) { if (pip(x, z, pv.p.flat())) return true; continue; }
      const r = pv.r; for (let i = 0; i < r.length - 1; i++) if (segD(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]) < Math.max(r[i][2], r[i][3]) + 0.5) return true;
    }
    return false;
  };
  for (const pm of D.palms || []) {
    const [x0, z0, x1, z1] = pm.box;
    near((x0 + x1) / 2, (z0 + z1) / 2, 0, (k) => { for (const t of world.treesBy[k] || []) if (t[0] > x0 && t[0] < x1 && t[1] > z0 && t[1] < z1) { t[2] = 1; t[3] = 'w'; } });
  }
}

function pip(x, z, p) { let c = false; for (let i = 0, j = p.length / 2 - 1; i < p.length / 2; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }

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
  // Costa en un solo búfer RGBA, el mismo que sube a la GPU como textura (antes: tres arrays más una copia de 40 MB):
  // R distancia con signo + 128, G Mar Menor (255), B muelle (255), A roca o canto rodado (255).
  // Tipo de orilla (data/shore.png): 0 arena, 1 muelle, 2 roca, 3 canto rodado.
  const nc = cm.nx * cm.nz, coast = new Uint8Array(nc * 4), hasS = S && S.w === cm.nx && S.h === cm.nz;
  for (let i = 0; i < nc; i++) {
    const sh = hasS ? S.data[i * 4] : 0;
    coast[i * 4] = C.data[i * 4]; coast[i * 4 + 1] = C.data[i * 4 + 1] > 127 ? 255 : 0;
    coast[i * 4 + 2] = sh === 1 ? 255 : 0; coast[i * 4 + 3] = sh >= 2 ? 255 : 0;
  }
  return { enx: em.nx, enz: em.nz, ex0: em.x0, ez0: em.z0, es: em.step, snx: cm.nx, snz: cm.nz, ss: cm.step, sq: cm.scale, elev, coast };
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
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, s = this.coast, n = this.snx, o = (j * n + i) * 4, o2 = o + n * 4;
    const a = s[o] - 128, b2 = s[o + 4] - 128, c = s[o2] - 128, d = s[o2 + 4] - 128;
    return ((a * (1 - u) + b2 * u) * (1 - v) + (c * (1 - u) + d * u) * v) * this.sq;
  }
  lagoonAt(x, z) {
    const i = Math.floor((x - this.ex0) / this.ss), j = Math.floor((z - this.ez0) / this.ss);
    if (i < 0 || j < 0 || i >= this.snx || j >= this.snz) return 0;
    return this.coast[(j * this.snx + i) * 4 + 1] ? 1 : 0;
  }
  // peso de muelle (q) y de roca (r) junto a la costa, interpolado entre celdas de 10 m
  shoreAt(x, z, out = this._sw || (this._sw = { q: 0, r: 0 })) {
    const fx = (x - this.ex0) / this.ss - 0.5, fz = (z - this.ez0) / this.ss - 0.5;
    out.q = out.r = 0;
    if (fx < 0 || fz < 0 || fx >= this.snx - 1 || fz >= this.snz - 1) return out;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, s = this.coast, n = this.snx, o = (j * n + i) * 4, o2 = o + n * 4;
    // 1 muelle, 2 roca o canto rodado (canales B y A del búfer de costa)
    const cl = (k) => s[k + 2] ? 1 : s[k + 3] ? 2 : 0;
    const c0 = cl(o), c1 = cl(o + 4), c2 = cl(o2), c3 = cl(o2 + 4);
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

function buildWorld(W, T) {
  const terrain = new Terrain(T);
  const [[X0, Z0], [X1, Z1]] = W.bounds;
  const nx = Math.ceil((X1 - X0) / CHUNK), nz = Math.ceil((Z1 - Z0) / CHUNK);
  const key = (i, j) => j * nx + i;
  const chunkOf = (x, z) => [Math.floor((x - X0) / CHUNK), Math.floor((z - Z0) / CHUNK)];
  const buckets = () => Array.from({ length: nx * nz }, () => []);

  // calles
  let R = W.roads;
  const rpts = decodeFeatures(R.p, R.n);
  const roads = rpts.map((p, i) => ({
    i, p, kind: W.roadKinds[R.kind[i]], name: W.names[R.name[i]], lanes: R.lanes[i],
    oneway: !!(R.flags[i] & 1), bridge: !!(R.flags[i] & 2), tunnel: !!(R.flags[i] & 4), ring: !!(R.flags[i] & 8),
    noaccess: !!(R.flags[i] & 16), unpaved: !!(R.flags[i] & 32), speed: R.speed[i], bbox: bboxOf(p), nodes: null,
  }));
  let ni = 0;
  for (const r of roads) { r.nodes = R.nodes.slice(ni, ni + r.p.length / 2); ni += r.p.length / 2; r.width = R.w ? R.w[r.i] / 10 : roadWidth(r); }
  const roadsBy = buckets();
  for (const r of roads) addByBox(roadsBy, r, r.bbox, 12);

  // edificios
  let B = W.buildings;
  const bpts = decodeFeatures(B.p, B.n);
  const buildings = bpts.map((p, i) => ({
    i, p, kind: W.buildingKinds[B.kind[i]], h: B.h[i] / 10, roof: B.roof[i], color: W.names[B.col[i]],
    name: W.names[B.name[i]], proc: B.proc[i], pass: B.pass ? B.pass[i] : 0, rc: B.rc ? B.rc[i] : 0, bbox: bboxOf(p),
  }));
  const buildingsBy = buckets();
  for (const b of buildings) {
    const cx = (b.bbox[0] + b.bbox[2]) / 2, cz = (b.bbox[1] + b.bbox[3]) / 2;
    const [i, j] = chunkOf(cx, cz);
    if (i >= 0 && j >= 0 && i < nx && j < nz) buildingsBy[key(i, j)].push(b);
  }
  // calles con coches aparcados en cordón (el tráfico circula apartado de ellos)
  for (const r of roads) {
    const [ci, cj] = chunkOf((r.bbox[0] + r.bbox[2]) / 2, (r.bbox[1] + r.bbox[3]) / 2);
    const urban = ci >= 0 && cj >= 0 && ci < nx && cj < nz && buildingsBy[key(ci, cj)].length > 25;
    r.park = parkSides(r, urban || r.kind === 'residential' || r.kind === 'living_street');
  }
  // rejilla fina para colisiones (50 m)
  const COL = 50, cnx = Math.ceil((X1 - X0) / COL), cnz = Math.ceil((Z1 - Z0) / COL);
  const colGrid = new Map();
  for (const b of buildings) {
    if ((b.kind === 'greenhouse' && b.h < 3) || b.pass) continue;
    const [a, c, d, e] = b.bbox;
    for (let j = Math.floor((c - Z0) / COL); j <= Math.floor((e - Z0) / COL); j++)
      for (let i = Math.floor((a - X0) / COL); i <= Math.floor((d - X0) / COL); i++) {
        const k = j * cnx + i; let l = colGrid.get(k); if (!l) colGrid.set(k, l = []); l.push(b);
      }
  }

  // zonas
  let A = W.areas;
  const apts = decodeFeatures(A.p, A.n);
  const areas = [];
  for (let i = 0; i < apts.length; i++) {
    const a = { i, cls: W.areaClasses[A.cls[i]], p: apts[i], hole: A.hole[i], name: W.names[A.name[i]], bbox: bboxOf(apts[i]), holes: [] };
    if (a.hole && areas.length) areas[areas.length - 1].holes.push(a.p); else areas.push(a);
  }
  const areasBy = buckets();
  for (const a of areas) addByBox(areasBy, a, a.bbox, 2);

  // árboles y farolas
  const trees = []; { let x = 0, z = 0; const p = W.trees.p; for (let i = 0; i < W.trees.k.length; i++) { x += p[i * 2]; z += p[i * 2 + 1]; trees.push([x / 10, z / 10, W.trees.k[i]]); } }
  const treesBy = buckets();
  for (const t of trees) { const [i, j] = chunkOf(t[0], t[1]); if (i >= 0 && j >= 0 && i < nx && j < nz) treesBy[key(i, j)].push(t); }
  const lampsBy = buckets(); { let x = 0, z = 0; const p = W.lamps; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; const X = x / 10, Z = z / 10; const [ci, cj] = chunkOf(X, Z); if (ci >= 0 && cj >= 0 && ci < nx && cj < nz) lampsBy[key(ci, cj)].push([X, Z]); } }

  // señales y mobiliario urbano de Mapillary: [x, z, tipo, ángulo en grados]
  const quad = (arr) => { const by = buckets(); if (!arr) return by; for (let i = 0; i < arr.length; i += 4) { const X = arr[i] / 10, Z = arr[i + 1] / 10; const [ci, cj] = chunkOf(X, Z); if (ci >= 0 && cj >= 0 && ci < nx && cj < nz) by[key(ci, cj)].push([X, Z, arr[i + 2], arr[i + 3] * Math.PI / 180]); } return by; };
  const signsBy = quad(W.mly?.signs), propsBy = quad(W.mly?.props);

  const rails = W.rails.map(r => ({ kind: r.k, p: decodeFeatures(r.p, [r.n])[0] }));

  function addByBox(target, item, bb, margin) {
    const i0 = Math.max(0, Math.floor((bb[0] - margin - X0) / CHUNK)), i1 = Math.min(nx - 1, Math.floor((bb[2] + margin - X0) / CHUNK));
    const j0 = Math.max(0, Math.floor((bb[1] - margin - Z0) / CHUNK)), j1 = Math.min(nz - 1, Math.floor((bb[3] + margin - Z0) / CHUNK));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) target[key(i, j)].push(item);
  }

  const places = W.places.map(([x, z, name, kind]) => ({ x, z, name, kind }));
  const pois = W.pois.map(([x, z, name, kind]) => ({ x, z, name, kind }));

  // los arrays en bruto ya están decodificados: solo se conservan los diccionarios y datos pequeños
  const walls = (W.walls || []).map(w => ({ p: decodeFeatures(w.p, [w.n])[0], h: w.h }));
  for (const k of ['roads', 'buildings', 'areas', 'trees', 'lamps', 'rails', 'walls', 'mly']) W[k] = null;
  R = B = A = null; // las funciones devueltas comparten este ámbito: sin esto seguirían reteniendo los arrays en bruto
  return {
    raw: W, terrain, X0, Z0, X1, Z1, nx, nz, key, chunkOf,
    roads, roadsBy, buildings, buildingsBy, colGrid, COL, cnx, areas, areasBy, treesBy, lampsBy, signsBy, propsBy, rails,
    signals: W.signals, walls, lights: W.lights || [], crossings: W.crossings || [], windmills: W.windmills, lighthouses: W.lighthouses, places, pois, peaks: W.peaks,
    origin: W.origin, ortho: W.ortho || null,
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
