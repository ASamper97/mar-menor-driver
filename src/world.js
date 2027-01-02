// Gestor del mundo por trozos: terreno pintado, edificios, marcas viales, árboles, farolas, agua y puentes.
import { sueloReal } from './real.js';
import * as THREE from 'three';
import { CHUNK, DRIVABLE } from './data.js';
import { actualizarLugares } from './lugares.js';
import { actualizarAdornos } from './adornos.js';
import { arcenes, Tendidos } from './carretera.js';
import { zonasDe, losasDe, soltarZonas, tieneCalles } from './pueblos.js';
import { groundMaterial, buildingMaterial, waterMaterial, NOISE } from './materials.js';
import { uDet, DETAIL_GLSL } from './detail.js';
import { makeTreeGeos, treeMaterial, FORMAS } from './trees.js';
import { makeLampGeos, lampMaterials, makeWindmill, makeLighthouse, makeSailboat, makeMotorboat, makeParasolGeo, parasolMaterials, pieceMaterial, piece, box, rev, bar, join, K, propModels } from './props.js';
import { G, mulberry } from './sky.js';
import { actualizaNoche } from './noche.js';
import { StreetProps } from './streetprops.js';
import { ParkedCars, cullParked } from './parked.js';
import { buildSeafront } from './seafront.js';
import { buildMonuments } from './monuments.js';
import { buildSidewalks, sidewalkMaterial, onSidewalk, CURB } from './sidewalks.js';
import { buildCalle, calleMaterial } from './calle.js';
import { Signage } from './signage.js';
import { Quays } from './harbour.js';
import { Fachadas, Relieve, paredes, rectangulo, baseDe, semilla, prepararAzoteas, actualizarAzoteas } from './fachadas.js';

const URBAN = new Set(['primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'primary_link', 'secondary_link', 'tertiary_link']);
const ASPH = { motorway: '#38393b', trunk: '#3a3b3d', primary: '#3c3d3f', secondary: '#3f4042', tertiary: '#424345', residential: '#47484a',
  living_street: '#4a4a4b', unclassified: '#454547', service: '#4b4b4c', road: '#454547' };
const AREA_FILL = {
  water: '#5c7e7e', saltpond: '#c9a3a0', beach: '#dcc591', sand: '#d9c592', park: '#5f8a3a', forest: '#5d6a3a', scrub: '#8a8556',
  farmland: '#9e8657', orchard: '#958556', greenhouse: '#d4d7d2', industrial: '#9b988f', pitch: '#4d8a3b', pool: '#4aa9b9',
  parking: '#76777a', plaza: '#bfb197', golf: '#76a24a', cemetery: '#aba08b', rock: '#8d867a', wetland: '#7b8758', marina: '#8f8c85',
  bare: '#a88f69', pier: '#aaa69d',
};
const AREA_ORDER = ['farmland', 'orchard', 'scrub', 'forest', 'wetland', 'bare', 'rock', 'industrial', 'cemetery', 'golf', 'park', 'greenhouse',
  'sand', 'beach', 'parking', 'plaza', 'marina', 'pitch', 'water', 'saltpond', 'pool', 'pier'];

export class World {
  constructor(data, scene, renderer, quality) {
    this.d = data; this.scene = scene; this.renderer = renderer; this.q = quality;
    this.T = data.terrain;
    this.chunks = new Map();
    this.queue = [];
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();
    prepararAzoteas(); this.bmat = buildingMaterial(); this.fach = new Fachadas(data); this.relieve = new Relieve(this.fach, data.terrain, scene);
    this.treeGeos = makeTreeGeos(); this.treeMat = treeMaterial();
    this.lampGeos = makeLampGeos();
    this.street = new StreetProps();
    this.signage = new Signage(data.signage, data, CHUNK);
    this.street.skipDir = !!data.signage?.dirs;
    this.quays = new Quays(data.quays, data, CHUNK);
    this.parked = new ParkedCars();
    ({ metal: this.lampMetal, head: this.lampHead } = lampMaterials());
    this.markMat = markingMaterial();
    this.slabMat = slabMaterial();
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 1, flatShading: true });
    this.pondMats = {
      water: new THREE.MeshStandardMaterial({ color: 0x3f6f73, roughness: 0.06, metalness: 0.2, side: THREE.DoubleSide }),
      saltpond: new THREE.MeshStandardMaterial({ color: 0xd69c9e, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide }),
      pool: new THREE.MeshStandardMaterial({ color: 0x3bc3d6, roughness: 0.04, metalness: 0.1, emissive: 0x0a3f48, emissiveIntensity: 0.4, side: THREE.DoubleSide }),
    };
    this.paraGeo = makeParasolGeo();
    this.beachMats = beachMaterials();
    this.paraMats = parasolMaterials();
    this.decks = []; // puentes y pantalanes por los que se puede circular
    this.deckGrid = new Map();
    this.buildDecks();
    this.buildWater();
    this.buildFar();
    this.buildLandmarks();
    this.center = new THREE.Vector3();
    this.orthoSet = new Set(data.ortho ? [...data.ortho.list, ...data.pueblos.flatMap(p => (p.orto || []).map(q => q + 'f'))] : []);
    this.orthoCache = new Map();
    this.finas = quality.tex >= 512 ? data.pueblos.flatMap(p => (p.orto || []).map(k => { const [i, j] = k.split('_').map(Number); return { clave: k + 'f', x0: data.X0 + i * CHUNK, z0: data.Z0 + j * CHUNK }; })) : [];
  }

  // ---------------------------------------------------------------- ortofoto PNOA: atlas de 4 km (2 m por píxel) y, en los cascos, trozos de 0,5 m
  pideOrtho(key, url) {
    let e = this.orthoCache.get(key);
    if (!e) {
      e = { key, img: null, used: 0 }; this.orthoCache.set(key, e);
      fetch(this.d.base + url).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b)).then(bm => { e.img = bm; this.orthoReady = true; }).catch(() => { this.orthoSet.delete(key); });
      const f = key.endsWith('f'), l = [...this.orthoCache.values()].filter(v => v.key.endsWith('f') === f);
      if (l.length > (f ? 10 : 9)) { let old = null; for (const v of l) if (v.img && v !== e && (!old || v.used < old.used)) old = v; if (old) { old.img.close?.(); this.orthoCache.delete(old.key); } }
    }
    e.used = performance.now(); return e;
  }

  orthoFor(i, j, fina = false) {
    const o = this.d.ortho; if (!o) return null;
    if (fina && this.orthoSet.has(`${i}_${j}f`)) { const e = this.pideOrtho(`${i}_${j}f`, `data/orto/${i}_${j}.jpg`); return { key: e.key, img: e.img, sx: 0, sy: 0, res: e.img ? e.img.width : 1 }; }
    const ai = Math.floor(i / o.per), aj = Math.floor(j / o.per), key = `${ai}_${aj}`;
    if (!this.orthoSet.has(key)) return null;
    const e = this.pideOrtho(key, `data/ortho/${key}.jpg`);
    return { key, img: e.img, sx: (i % o.per) * o.res, sy: (j % o.per) * o.res, res: o.res };
  }

  // ---------------------------------------------------------------- altura del suelo transitable
  groundAt(x, z) {
    let h = this.T.heightAt(x, z);
    const d = this.d, ci = Math.floor((x - d.X0) / CHUNK), cj = Math.floor((z - d.Z0) / CHUNK);
    const ch = this.chunks.get(d.key(ci, cj));
    if (ch && ch.swGrid && onSidewalk(ch.swGrid, x, z)) h += CURB;
    const list = this.deckGrid.get(this.dkey(x, z));
    if (list) for (const dk of list) {
      const v = deckHeightAt(dk, x, z);
      if (v !== null && v > h - 0.3) h = Math.max(h, v);
    }
    return h;
  }
  dkey(x, z) { return Math.floor(x / 40) * 100000 + Math.floor(z / 40); }

  buildDecks() {
    const T = this.T;
    for (const r of this.d.roads) {
      if (!r.bridge || !DRIVABLE.has(r.kind) && r.kind !== 'footway' && r.kind !== 'pedestrian') continue;
      const p = r.p, n = p.length / 2;
      const h0 = Math.max(T.heightAt(p[0], p[1]), 0.6), h1 = Math.max(T.heightAt(p[n * 2 - 2], p[n * 2 - 1]), 0.6);
      let len = 0; const cum = [0];
      for (let i = 1; i < n; i++) { len += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); cum.push(len); }
      if (len < 4) continue;
      const hs = [];
      for (let i = 0; i < n; i++) {
        const t = cum[i] / len, base = h0 + (h1 - h0) * t;
        const under = T.heightAt(p[i * 2], p[i * 2 + 1]);
        const arch = Math.sin(Math.PI * t) * Math.min(len * 0.04, 2.5);
        hs.push(Math.max(base + arch, under + 0.25, under < 0 ? 1.4 : -99));
      }
      this.addDeck({ p, hs, w: r.width + 1.2, kind: 'bridge', road: r });
    }
    for (const a of this.d.areas) {
      if (a.cls !== 'pier') continue;
      this.addDeck({ poly: a.p, top: 0, kind: 'pier', bbox: a.bbox });
    }
  }
  addDeck(dk) {
    if (dk.kind === 'pier') {
      let mx = -1e9; const p = dk.poly;
      for (let i = 0; i < p.length; i += 2) mx = Math.max(mx, this.T.heightAt(p[i], p[i + 1]));
      dk.top = Math.max(1.0, Math.min(mx, 3)) ;
      dk.bbox2 = dk.bbox;
    } else {
      dk.bbox2 = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < dk.p.length; i += 2) { dk.bbox2[0] = Math.min(dk.bbox2[0], dk.p[i]); dk.bbox2[1] = Math.min(dk.bbox2[1], dk.p[i + 1]); dk.bbox2[2] = Math.max(dk.bbox2[2], dk.p[i]); dk.bbox2[3] = Math.max(dk.bbox2[3], dk.p[i + 1]); }
    }
    const b = dk.bbox2, m = 8;
    for (let i = Math.floor((b[0] - m) / 40); i <= Math.floor((b[2] + m) / 40); i++)
      for (let j = Math.floor((b[1] - m) / 40); j <= Math.floor((b[3] + m) / 40); j++) {
        const k = i * 100000 + j; let l = this.deckGrid.get(k); if (!l) this.deckGrid.set(k, l = []); l.push(dk);
      }
    this.decks.push(dk);
  }

  // ---------------------------------------------------------------- agua global
  buildWater() {
    const T = this.T;
    // R distancia a la costa, G Mar Menor, B muelle, A roca/canto (lo usan también el suelo y los muros de muelle)
    const data = new Uint8Array(T.snx * T.snz * 4);
    for (let i = 0; i < T.snx * T.snz; i++) {
      const sh = T.shore[i];
      data[i * 4] = T.sd[i] + 128; data[i * 4 + 1] = T.lagoon[i] * 255; data[i * 4 + 2] = sh === 1 ? 255 : 0; data[i * 4 + 3] = sh >= 2 ? 255 : 0;
    }
    const tex = new THREE.DataTexture(data, T.snx, T.snz, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    G.uCoast.value = tex; G.uCoastO.value.set(T.ex0, T.ez0); G.uCoastS.value.set(T.snx * T.ss, T.snz * T.ss);
    this.waterMat = waterMaterial(tex, T);
    for (const k of ['uTime', 'uNight', 'uRain', 'uSunDir', 'uSunColor', 'uZenith', 'uHorizon', 'uCamPos']) this.waterMat.uniforms[k] = G[k];
    const g = new THREE.PlaneGeometry(60000, 60000, 1, 1).rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(g, this.waterMat);
    this.water.renderOrder = 1; this.water.frustumCulled = false; this.water.layers.enable(1);
    this.scene.add(this.water);
  }

  // terreno lejano de toda la región, a 100 m, con colores por cota
  buildFar() {
    const T = this.T, d = this.d, S = 100;
    const nx = Math.ceil((d.X1 - d.X0) / S) + 1, nz = Math.ceil((d.Z1 - d.Z0) / S) + 1;
    const g = new THREE.PlaneGeometry((nx - 1) * S, (nz - 1) * S, nx - 1, nz - 1).rotateX(-Math.PI / 2);
    g.translate(d.X0 + (nx - 1) * S / 2, 0, d.Z0 + (nz - 1) * S / 2);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      let h = Infinity; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) h = Math.min(h, T.heightAt(x + a * 50, z + b * 50));   // el mínimo del entorno, para que no asome sobre el terreno cercano
      pos.setY(i, h - 2.0);
      if (h > 60) c.set('#8b8169'); else if (h > 15) c.set('#9b8b66'); else c.set('#a39070');
      c.offsetHSL(0, 0, (Math.sin(x * 0.01) * Math.cos(z * 0.013)) * 0.03);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    // en losas de 7 km con los mismos vértices: así la cámara descarta las que no se ven
    this.far = new THREE.Group(); this.far.name = 'lejos'; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), ix = g.index.array, L = 70;
    for (let b = 0; b < nz - 1; b += L) for (let a = 0; a < nx - 1; a += L) {
      const I = []; let y0 = Infinity, y1 = -Infinity; const a1 = Math.min(nx - 1, a + L), b1 = Math.min(nz - 1, b + L);
      for (let j = b; j < b1; j++) for (let i = a; i < a1; i++) for (let k = (j * (nx - 1) + i) * 6, e = k + 6; k < e; k++) { I.push(ix[k]); const y = pos.getY(ix[k]); if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const t = new THREE.BufferGeometry(); for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(I);
      t.boundingBox = new THREE.Box3(new THREE.Vector3(d.X0 + a * S, y0, d.Z0 + b * S), new THREE.Vector3(d.X0 + a1 * S, y1, d.Z0 + b1 * S)); t.boundingSphere = t.boundingBox.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(t, mat); m.receiveShadow = false; this.far.add(m);
    }
    this.scene.add(this.far);
  }

  buildLandmarks() {
    this.windmills = []; this.lighthouses = []; this.boats = [];
    this.monuments = buildMonuments(this, this.scene);
    for (const [x, z, name] of this.d.windmills) {
      const m = makeWindmill(); m.position.set(x, this.T.heightAt(x, z) - 0.3, z); m.rotation.y = (x * 13 + z) % 6.28;
      m.userData.name = name; this.scene.add(m); this.windmills.push(m);
    }
    for (const [x, z, name, h] of this.d.lighthouses) {
      const H = /palos/i.test(name) ? 46 : Math.max(14, Math.min(h || 18, 40));
      const m = makeLighthouse(H); m.position.set(x, this.T.heightAt(x, z), z); m.userData.name = name;
      this.scene.add(m); this.lighthouses.push(m);
    }
    // veleros en el Mar Menor y barcos fondeados frente a los puertos
    const rnd = mulberry(99), T = this.T;
    let tries = 0;
    while (this.boats.length < 70 && tries++ < 20000) {
      const x = this.d.X0 + rnd() * (this.d.X1 - this.d.X0), z = this.d.Z0 + rnd() * (this.d.Z1 - this.d.Z0);
      const sd = T.sdAt(x, z);
      if (sd > -60 || (!T.lagoonAt(x, z) && rnd() < 0.7)) continue;
      const b = rnd() < 0.65 ? makeSailboat(rnd) : makeMotorboat(rnd);
      b.position.set(x, 0, z); b.rotation.y = rnd() * 6.28;
      b.userData = { ...b.userData, sp: 1 + rnd() * 3, ph: rnd() * 6, home: new THREE.Vector2(x, z) };
      this.scene.add(b); this.boats.push(b);
    }
  }

  // ---------------------------------------------------------------- trozos
  update(camPos, dt, budgetMs = 7) {
    this.center.copy(camPos);
    const d = this.d; if (this.camara) actualizaNoche(this.scene, d, this.T, this.camara, dt, this.renderer.domElement.height);
    // coches aparcados: solo los trozos cercanos (son muchos)
    const pd = this.q.parkDist || 320;
    this._pc = (this._pc || 0) + 1;
    const moved = !this._pcPos || Math.hypot(camPos.x - this._pcPos.x, camPos.z - this._pcPos.z) > 15;
    for (const c of this.chunks.values()) if (c.parkedMeshes) {
      const dx = Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), dz = Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK);
      const vis = Math.hypot(dx, dz) < pd, sh = Math.hypot(dx, dz) < 60;
      for (const m of c.parkedMeshes) {
        m.visible = vis; m.castShadow = sh; if (m.userData.lejos) { m.userData.lejos.visible = vis; m.userData.lejos.castShadow = sh; }
        // por coche: solo los que están a menos de la distancia de aparcados
        if (vis && (moved || m.userData.culled === undefined)) { cullParked(m, camPos.x, camPos.z, pd); m.userData.culled = true; }
      }
    }
    if (moved) this._pcPos = { x: camPos.x, z: camPos.z };
    // sombras de árboles y objetos pequeños solo en los trozos que tocan el área de sombras
    const sr = (this.q.shadowR || 110) + 40;
    for (const c of this.chunks.values()) {
      const dx = Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), dz = Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK);
      const near = Math.hypot(dx, dz) < sr;
      if (c._shadowNear === near) continue; c._shadowNear = near;
      for (const o of c.objs) if (o.userData.tree || o.userData.smallCaster) o.castShadow = near;
    }
    const rd = this.q.roofDist || 260;
    for (const c of this.chunks.values()) {
      const dx = Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), dz = Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK), v = Math.hypot(dx, dz) < rd * 1.7;
      if (c._roofVis === v && !(v && moved)) continue; c._roofVis = v;
      for (const o of c.objs) if (o.userData.roofProp) { o.visible = v; if (v) recorta(o, camPos.x, camPos.z, rd * o.userData.roofProp); }
    }
    // farolas: los postes se pierden de vista mucho antes que el trozo entero; las luces se quedan
    const ld = (this.q.lampDist || 420) * (this.ahorro > 1 ? 0.7 : 1);
    for (const c of this.chunks.values()) {
      const dx = Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), dz = Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK), v = Math.hypot(dx, dz) < ld;
      if (c._farolas === v && !(v && moved)) continue;
      for (const o of c.objs) if (o.userData.poste) { c._farolas = v; o.visible = v; if (v) recorta(o, camPos.x, camPos.z, ld, sr + 20); }
    }
    const ci = Math.floor((camPos.x - d.X0) / CHUNK), cj = Math.floor((camPos.z - d.Z0) / CHUNK);
    const R = this.q.radius;
    const want = new Map();
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (i < 0 || j < 0 || i >= d.nx || j >= d.nz) continue;
      const cx = d.X0 + (i + 0.5) * CHUNK, cz = d.Z0 + (j + 0.5) * CHUNK;
      const dist = Math.hypot(cx - camPos.x, cz - camPos.z);
      const lod = dist < this.q.near ? 0 : dist < this.q.mid ? 1 : dist < this.q.far ? 2 : -1;
      if (lod >= 0) want.set(d.key(i, j), { i, j, lod, dist });
    }
    for (const [k, c] of this.chunks) if (!want.has(k)) { this.disposeChunk(c); this.chunks.delete(k); }
    const jobs = [];
    for (const [k, w] of want) {
      const c = this.chunks.get(k);
      if (!c || c.lod !== w.lod) jobs.push(w);
      else if (c.waitOrtho) { const e = this.orthoCache.get(c.waitOrtho); if (e && e.img) { c.waitOrtho = null; jobs.push({ ...w, refresh: true }); } else if (!this.orthoSet.has(c.waitOrtho)) c.waitOrtho = null; }
    }
    jobs.sort((a, b) => a.dist - b.dist);
    if (!this.fach.lista) { this.pending = 1; return; }   // sin los estilos aún no se levantan casas
    this.relieve.actualizar(camPos.x, camPos.z, this.q.shadows > 0);
    const t0 = performance.now();
    let built = 0;
    for (const w of jobs) {
      if (built > 0 && performance.now() - t0 > budgetMs) break;
      const k = this.d.key(w.i, w.j);
      const old = this.chunks.get(k);
      if (w.refresh && old) { this.repaint(old); built++; continue; }
      const c = this.buildChunk(w.i, w.j, w.lod, old);
      if (old) this.disposeChunk(old, c);
      this.chunks.set(k, c); this.version = (this.version || 0) + 1;
      built++;
    }
    this.pending = jobs.length - built;
    // tareas diferidas de los trozos cercanos, de la más cercana a la más lejana
    const withTasks = [...this.chunks.values()].filter(c => c.tasks && c.tasks.length && !c.disposed);
    if (withTasks.length) {
      withTasks.sort((a, b) => Math.hypot(a.x0 + CHUNK / 2 - camPos.x, a.z0 + CHUNK / 2 - camPos.z) - Math.hypot(b.x0 + CHUNK / 2 - camPos.x, b.z0 + CHUNK / 2 - camPos.z));
      let ran = 0;
      for (const c of withTasks) {
        while (c.tasks.length && (ran === 0 || performance.now() - t0 < budgetMs)) { c.tasks.shift()(); ran++; }
        if (performance.now() - t0 >= budgetMs) break;
      }
      this.pending += withTasks.reduce((a, c) => a + c.tasks.length, 0);
    }
    if (this.finas.length && (this._az = (this._az || 0) + 1) % 7 === 3) {
      const l = this.finas.map(c => ({ ...c, d: Math.hypot(Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK)) })).filter(c => c.d < 450).sort((a, b) => a.d - b.d);
      actualizarAzoteas(l, k => this.orthoSet.has(k) ? this.pideOrtho(k, `data/orto/${k.slice(0, -1)}.jpg`).img : null);
    }
    if ((this._lu = (this._lu || 0) + 1) % 10 === 1) this.faltanLugares = actualizarLugares(camPos.x, camPos.z) + actualizarAdornos(camPos.x, camPos.z, Math.min(320, (this.q.lampDist || 420) * 0.75) * (this.ahorro > 1 ? 0.7 : 1));
    (this.tendidos ||= new Tendidos(this.d, this.T, this.scene)).actualiza(camPos.x, camPos.z);
    // el agua y el terreno lejano siguen a la cámara
    this.water.position.set(Math.round(camPos.x / 100) * 100, 0, Math.round(camPos.z / 100) * 100);
    // animaciones de elementos singulares
    const t = G.uTime.value;
    const cx = camPos.x, cz = camPos.z, near = (o, r) => Math.abs(o.position.x - cx) < r && Math.abs(o.position.z - cz) < r;
    for (const m of this.windmills) { m.visible = near(m, 2600); if (m.visible) m.userData.rotor.rotation.z = t * 0.6; }
    for (const m of this.lighthouses) m.visible = near(m, 7000) || G.uNight.value > 0.3;
    for (const m of this.lighthouses) {
      m.userData.pivot.rotation.y = t * 0.9; m.userData.pivot.visible = G.uNight.value > 0.3;
      m.userData.lantern.material.emissiveIntensity = G.uNight.value * 6;
    }
    for (const b of this.boats) {
      b.visible = near(b, 2600); if (!b.visible) continue;
      const u = b.userData; const a = t * 0.02 * u.sp + u.ph;
      b.position.x = u.home.x + Math.cos(a) * 120; b.position.z = u.home.y + Math.sin(a) * 120;
      b.rotation.y = -a; b.position.y = Math.sin(t * 1.3 + u.ph) * 0.12; b.rotation.z = Math.sin(t * 0.9 + u.ph) * 0.05;
    }
    this.lampHead.emissiveIntensity = G.uNight.value * 3.5;
    // de noche la playa se vacía
    const day = G.uNight.value < 0.5 && G.uRain.value < 0.3;
    this._bt = (this._bt || 0) + 1;
    if (day !== this._beachDay || this._bt % 60 === 0) { this._beachDay = day; for (const c of this.chunks.values()) for (const o of c.objs) if (o.userData.beach) o.visible = day; }
  }

  // calle con nombre más cercana a un punto (para el pavimento de las aceras); solo donde la ficha del pueblo distingue calles
  calleDe(k, x, z) {
    if (!tieneCalles(x, z)) return ''; let n = '', m = 14;
    for (const r of this.d.roadsBy[k]) if (r.name) for (let i = 0, p = r.p; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))), q = Math.hypot(x - p[i] - dx * t, z - p[i + 1] - dz * t); if (q < m) { m = q; n = r.name; } }
    return n;
  }

  // vuelve a pintar el suelo de un trozo (cuando llega su ortofoto) sin rehacer la geometría
  repaint(c) {
    const res = c.lod === 0 ? this.q.texNear : c.lod === 1 ? 256 : 96;
    const { albedo, mask, maskData } = this.paint(c.i, c.j, res, c.lod);
    c.waitOrtho = this._lastOrthoWait; c.maskData = maskData; c.maskRes = res >> 1;
    const m = c.objs[0].material;
    const ta = new THREE.CanvasTexture(albedo); ta.colorSpace = THREE.SRGBColorSpace; ta.anisotropy = this.maxAniso;
    const tm = new THREE.CanvasTexture(mask);
    m.map.dispose(); m.userData.mask.value.dispose();
    m.map = ta; m.userData.mask.value = tm; m.needsUpdate = true;
  }

  // los árboles que quedan fuera de las sombras de cerca solo proyectan mientras se rehace el mapa de sombras lejano
  sombraArboles(v) { for (const c of this.chunks.values()) for (const o of c.objs) if (o.userData.tree) o.castShadow = v || !!c._shadowNear; }

  disposeChunk(c, keep) {
    c.disposed = true; c.tasks = null; if (!keep) soltarZonas(c.x0, c.z0);
    for (const o of c.objs) {
      if (keep && keep.shared?.includes(o)) continue;
      this.scene.remove(o); o.userData.onDispose?.();
      if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
      if (o.userData.ownMat) { o.material.map?.dispose(); o.material.userData.mask?.value?.dispose(); o.material.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    }
  }

  buildChunk(i, j, lod, old) {
    const d = this.d, x0 = d.X0 + i * CHUNK, z0 = d.Z0 + j * CHUNK, k = d.key(i, j);
    const c = { i, j, lod, objs: [], shared: [], x0, z0 };
    const add = (o) => { this.scene.add(o); c.objs.push(o); return o; };
    // terreno
    const res = lod === 0 ? this.q.texNear : lod === 1 ? 256 : 96;
    const { albedo, mask, maskData } = this.paint(i, j, res, lod);
    c.waitOrtho = this._lastOrthoWait;
    c.maskData = maskData; c.maskRes = res >> 1;
    const ta = new THREE.CanvasTexture(albedo); ta.colorSpace = THREE.SRGBColorSpace; ta.anisotropy = this.maxAniso; ta.wrapS = ta.wrapT = THREE.ClampToEdgeWrapping;
    const tm = new THREE.CanvasTexture(mask); tm.wrapS = tm.wrapT = THREE.ClampToEdgeWrapping;
    const mat = groundMaterial(ta, tm, zonasDe(x0, z0, CHUNK));
    const seg = lod === 0 ? 64 : lod === 1 ? 24 : 10;
    const tmesh = add(new THREE.Mesh(this.terrainGeo(x0, z0, seg), mat));
    tmesh.userData.ownMat = true; tmesh.receiveShadow = true; tmesh.layers.enable(1);
    // edificios (se reutilizan entre niveles 0 y 1)
    if (lod <= 1 || this.q.farBuildings) {
      if (old && old.bmesh && (old.lod <= 1) === (lod <= 1)) { c.bmesh = old.bmesh; c.shared.push(old.bmesh); c.objs.push(old.bmesh); }
      else {
        const g = this.buildingsGeo(d.buildingsBy[k], lod >= 2);
        if (g) { c.bmesh = add(new THREE.Mesh(g, this.bmat)); c.bmesh.castShadow = lod <= 1; c.bmesh.userData.smallCaster = lod <= 1; c.bmesh.receiveShadow = true; c.bmesh.layers.enable(1); }
      }
    }
    if (lod <= 1) {
      if (old && old.slabs && old.lod <= 1) { for (const s of old.slabs) { c.shared.push(s); c.objs.push(s); } c.slabs = old.slabs; }
      else c.slabs = this.waterAndSlabs(k, add);
    }
    if (lod === 0) {
      // el detalle de cerca se construye por partes en fotogramas siguientes (evita tirones al conducir)
      const T = [];
      T.push(() => { const mg = this.markingsGeo(x0, z0, k); c.cebras = this.chunkCebras; if (mg) add(new THREE.Mesh(mg, this.markMat)).receiveShadow = true; });
      T.push(() => {
        const lo = losasDe(`${i},${j}`, d.sidewalks?.[`${i},${j}`]), sw = d.sidewalks ? buildSidewalks(lo.polys, this.T, x0, z0, CHUNK, (x, z) => { const r = c.maskRes, px = Math.floor((x - x0) / CHUNK * r), pz = Math.floor((z - z0) / CHUNK * r); return px < 0 || pz < 0 || px >= r || pz >= r || c.maskData[(pz * r + px) * 4] > 60; }, (x, z) => this.calleDe(k, x, z), lo.fila) : null;
        if (sw) { const am = add(new THREE.Mesh(sw.mesh, sidewalkMaterial(mat.userData.mask, x0, z0, CHUNK))); am.receiveShadow = true; am.userData.ownMat = !!this.aceraFija; this.aceraFija ||= am.material;   // el primero no se suelta: mantiene vivo el programa
          c.swGrid = sw.grid; c.bordes = sw.bordes; }
      });
      T.push(() => {
        const cg = buildCalle({ roads: d.roadsBy[k], trees: d.treesBy[k], lamps: d.lampsBy[k], grid: c.swGrid, bordes: c.bordes, cebras: c.cebras, cruces: this.cruces(k), T: this.T, x0, z0, size: CHUNK,
          plaza: (x, z) => { const n = c.maskRes, q = (Math.floor((z - z0) / CHUNK * n) * n + Math.floor((x - x0) / CHUNK * n)) * 4; return c.maskData[q + 2] > 90 && c.maskData[q + 2] < 170 && c.maskData[q] < 60; } });
        if (cg) { const o = add(new THREE.Mesh(cg, calleMaterial(this.maxAniso))); o.receiveShadow = true; o.renderOrder = -1; }
      });
      const hAt = (x, z) => this.T.heightAt(x, z) + (c.swGrid && onSidewalk(c.swGrid, x, z) ? CURB : 0);
      T.push(() => this.vegetation(k, add));
      T.push(() => this.lamps(k, add));
      T.push(() => { const a = arcenes({ roads: d.roadsBy[k], near: d.roadsBy[k], T: this.T, grid: c.swGrid, x0, z0, size: CHUNK }); c.rieles = a.choca; if (a.malla) add(a.malla); });
      T.push(() => { c.knock = this.street.build(this.d.signsBy[k], this.d.propsBy[k], { heightAt: hAt }, add); });
      T.push(() => { const pk = this.parked.build(d, k, x0, z0, CHUNK, hAt, add); c.parkedObs = pk.obs; c.parkedMeshes = pk.meshes; c._roofVis = undefined; });
      T.push(() => { this.roofProps(d.buildingsBy[k], k, add); c._roofVis = undefined; c._shadowNear = undefined; this.version = (this.version || 0) + 1; });
      T.push(() => this.beachProps(x0, z0, k, add));
      T.push(() => buildSeafront(this, k, x0, z0, CHUNK, add));
      T.push(() => this.signage.plates(k, { heightAt: hAt }, add));
      T.push(() => this.signage.dirs(k, { heightAt: hAt }, add));
      T.push(() => this.signage.shops(k, { heightAt: hAt }, add));
      T.push(() => this.signage.panels(k, this.T, add));
      if (this.quays.has(k)) T.unshift(() => this.quays.build(k, this.T, add, 0));
      c.tasks = T;
    } else if (lod === 1) c.tasks = [() => this.signage.panels(k, this.T, add), () => this.quays.build(k, this.T, add, 1)];
    return c;
  }

  terrainGeo(x0, z0, seg) {
    const T = this.T, s = CHUNK / seg, n = seg + 1;
    const pos = [], nor = [], uv = [], idx = [];
    const N = new THREE.Vector3();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * s, z = z0 + j * s;
      pos.push(x, T.heightAt(x, z, true), z); T.normalAt(x, z, N); nor.push(N.x, N.y, N.z); uv.push(i / seg, 1 - j / seg);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = j * n + i, b = a + 1, c2 = a + n, d2 = c2 + 1;
      idx.push(a, c2, b, b, c2, d2);
    }
    // faldones para tapar grietas entre niveles de detalle
    const edge = (list) => {
      for (let q = 0; q < list.length - 1; q++) {
        const a = list[q], b = list[q + 1];
        const base = pos.length / 3;
        pos.push(pos[a * 3], pos[a * 3 + 1] - 4, pos[a * 3 + 2], pos[b * 3], pos[b * 3 + 1] - 4, pos[b * 3 + 2]);
        nor.push(0, 1, 0, 0, 1, 0); uv.push(uv[a * 2], uv[a * 2 + 1], uv[b * 2], uv[b * 2 + 1]);
        idx.push(a, base, b, b, base, base + 1, a, b, base, b, base + 1, base);
      }
    };
    edge([...Array(n).keys()]); edge([...Array(n).keys()].map(i => seg * n + i));
    edge([...Array(n).keys()].map(j => j * n)); edge([...Array(n).keys()].map(j => j * n + seg));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  // ---------------------------------------------------------------- pintado del suelo
  paint(i, j, res, lod) {
    const d = this.d, k = d.key(i, j), x0 = d.X0 + i * CHUNK, z0 = d.Z0 + j * CHUNK, sc = res / CHUNK;
    const mk = (w) => { const c = document.createElement('canvas'); c.width = c.height = w; return c; };
    const A = mk(res), M = mk(res >> 1);
    const a = A.getContext('2d'), m = M.getContext('2d');
    a.setTransform(sc, 0, 0, sc, -x0 * sc, -z0 * sc);
    m.setTransform(sc / 2, 0, 0, sc / 2, -x0 * sc / 2, -z0 * sc / 2);
    // fondo: ortofoto PNOA si la hay; si no, tierra mediterránea pintada
    const ort = this.orthoFor(i, j, lod === 0);
    this._lastOrthoWait = ort && !ort.img ? ort.key : null;
    const hasOrtho = !!(ort && ort.img);
    a.fillStyle = '#a08c69'; a.fillRect(x0, z0, CHUNK, CHUNK);
    if (hasOrtho) { a.imageSmoothingQuality = 'high'; a.filter = 'brightness(0.74) saturate(1.15) contrast(1.08)'; a.drawImage(ort.img, ort.sx, ort.sy, ort.res, ort.res, x0, z0, CHUNK, CHUNK); a.filter = 'none'; }
    const rnd = mulberry(k * 7 + 3);
    if (lod <= 1 && !hasOrtho) {
      for (let q = 0; q < 60; q++) {
        const x = x0 + rnd() * CHUNK, z = z0 + rnd() * CHUNK, r = 10 + rnd() * 50;
        const g = a.createRadialGradient(x, z, 0, x, z, r);
        const col = rnd() < 0.5 ? 'rgba(120,110,70,0.25)' : 'rgba(190,170,130,0.22)';
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = g; a.fillRect(x - r, z - r, r * 2, r * 2);
      }
    }
    // suelo pavimentado: el centro de Cartagena entero, y las plazas (OpenStreetMap tiene muy pocas) alrededor de los edificios singulares
    const centro = d.buildingsBy[k].length > 25 && Math.hypot(x0 + CHUNK / 2 + 11671, z0 + CHUNK / 2 - 11000) < 1300;
    m.fillStyle = centro ? '#000080' : '#000'; m.fillRect(x0, z0, CHUNK, CHUNK);
    m.fillStyle = '#000080';
    for (const b of d.buildings.lugares ||= d.buildings.filter(b => b.lugar)) { const q = b.bbox, g = b.margen ?? 32;
      if (q[0] - g < x0 + CHUNK && q[2] + g > x0 && q[1] - g < z0 + CHUNK && q[3] + g > z0) { m.beginPath(); m.roundRect ? m.roundRect(q[0] - g, q[1] - g, q[2] - q[0] + 2 * g, q[3] - q[1] + 2 * g, 12) : m.rect(q[0] - g, q[1] - g, q[2] - q[0] + 2 * g, q[3] - q[1] + 2 * g); m.fill(); } }
    const marcadas = zonasDe(x0, z0, CHUNK).zonas.filter(q => q.marca), firmes = marcadas.filter(q => q.firme), pinta = (q) => { m.fillStyle = '#000080'; m.beginPath(); q.poly.forEach((v, n) => n ? m.lineTo(v[0], v[1]) : m.moveTo(v[0], v[1])); m.closePath(); m.fill(); };
    marcadas.forEach(pinta);
    // zonas
    const areas = [...d.areasBy[k]].sort((p, q) => AREA_ORDER.indexOf(p.cls) - AREA_ORDER.indexOf(q.cls));
    for (const ar of areas) {
      const fill = AREA_FILL[ar.cls]; if (!fill) continue;
      // con ortofoto solo se repintan las superficies pavimentadas de geometría conocida (nítidas de cerca)
      if (!hasOrtho || ar.cls === 'pier' || ar.cls === 'plaza' || ar.cls === 'parking' || ar.cls === 'pitch') {
        a.beginPath(); pathPoly(a, ar.p); for (const h of ar.holes) pathPoly(a, h);
        a.fillStyle = fill; a.fill('evenodd');
        if (lod <= 1) this.areaPattern(a, ar, rnd);
      }
      if (ar.cls === 'plaza' || (centro && /park|forest|scrub|pitch|cemetery|rock|golf|pool|water/.test(ar.cls))) { m.beginPath(); pathPoly(m, ar.p); m.fillStyle = m.strokeStyle = ar.cls === 'plaza' ? '#000080' : '#000'; m.fill(); if (ar.cls === 'plaza') { m.lineWidth = 5; m.stroke(); } }
      if (ar.cls === 'beach' || ar.cls === 'sand' || (ar.cls === 'bare' && !centro && !firmes.length)) { m.beginPath(); pathPoly(m, ar.p); m.fillStyle = '#0000ff'; m.fill(); }
    }
    // explanadas asfaltadas que el mapa no trae: se leen en la ortofoto
    const asf = sueloReal(i, j, 1, [255, 0, 0]);
    if (asf) { m.imageSmoothingEnabled = a.imageSmoothingEnabled = true; m.drawImage(asf, x0, z0, CHUNK, CHUNK); a.globalAlpha = 0.6; a.drawImage(sueloReal(i, j, 1, [88, 86, 84]), x0, z0, CHUNK, CHUNK); a.globalAlpha = 1; }
    firmes.forEach(pinta);   // soleras de las plantas de residuos: mandan sobre el suelo desnudo del mapa
    // calles
    const roads = d.roadsBy[k];
    const dens = d.buildingsBy[k].length;
    const urbanChunk = dens > 25;
    a.lineJoin = m.lineJoin = 'round'; a.lineCap = m.lineCap = 'round';
    // aceras: sus polígonos, con un poco de holgura; donde no hay acera (campo abierto) no se pinta baldosa
    const losas = d.sidewalks && (d.sidewalks[`${i},${j}`] || []);
    if (losas) {
      for (const c of [a, m]) {
        c.beginPath();
        for (const p of losas) for (const an of p) { let x = 0, z = 0; for (let q = 0; q < an.length; q += 2) { x += an[q] / 10; z += an[q + 1] / 10; q ? c.lineTo(x, z) : c.moveTo(x, z); } c.closePath(); }
        c.fillStyle = c.strokeStyle = c === a ? '#aca08a' : '#000080'; c.lineWidth = 1.2; c.fill('evenodd'); c.stroke();
      }
    } else for (const r of roads) {
      if (!URBAN.has(r.kind) || r.unpaved) continue;
      if (!urbanChunk && r.kind !== 'residential' && r.kind !== 'living_street') continue;
      a.beginPath(); pathLine(a, r.p); a.lineWidth = r.width + 5.6; a.strokeStyle = '#aca08a'; a.stroke();
      m.beginPath(); pathLine(m, r.p); m.lineWidth = r.width + 5.6; m.strokeStyle = '#000080'; m.stroke();
    }
    if (lod === 0) for (const r of roads) {
      if (!URBAN.has(r.kind) || r.unpaved) continue;
      if (!urbanChunk && r.kind !== 'residential' && r.kind !== 'living_street') continue;
      a.beginPath(); pathLine(a, r.p); a.lineWidth = r.width + 0.9; a.strokeStyle = ASPH[r.kind] || '#444'; a.stroke();   // el asfalto llega hasta el bordillo
      m.beginPath(); pathLine(m, r.p); m.lineWidth = r.width + 0.9; m.strokeStyle = '#ff0000'; m.stroke();
    }
    // caminos y sendas
    for (const r of roads) {
      if (DRIVABLE.has(r.kind) && r.kind !== 'track') continue;
      if (hasOrtho && r.kind !== 'track' && r.kind !== 'pedestrian') continue; // en la foto ya se ven
      a.beginPath(); pathLine(a, r.p); a.lineWidth = Math.max(r.width, lod ? 3 : 0);
      a.strokeStyle = r.kind === 'cycleway' ? '#8c6a5f' : r.kind === 'track' || r.kind === 'path' ? '#b59d74' : r.kind === 'pedestrian' ? '#cfc0a5' : '#c4b597';
      a.stroke();
    }
    // asfalto
    const kinds = ['service', 'unclassified', 'residential', 'living_street', 'road', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary', 'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];
    for (const kd of kinds) for (const r of roads) {
      if (r.kind !== kd) continue;
      a.beginPath(); pathLine(a, r.p); a.lineWidth = r.width;
      a.strokeStyle = r.unpaved ? (hasOrtho ? 'rgba(166,143,105,0.6)' : '#a68f69') : (ASPH[kd.replace('_link', '')] || '#444');
      a.stroke();
      if (!r.unpaved) { m.beginPath(); pathLine(m, r.p); m.lineWidth = r.width; m.strokeStyle = '#ff0000'; m.stroke(); }
    }
    for (const { p, bbox: b } of d.firmes) if (b[0] < x0 + CHUNK && b[2] > x0 && b[1] < z0 + CHUNK && b[3] > z0) for (const [c, col] of [[a, ASPH.residential], [m, '#ff0000']]) { c.beginPath(); pathPoly(c, p); c.fillStyle = c.strokeStyle = col; c.lineWidth = 0.9; c.fill(); c.stroke(); }
    // viales dentro de un aparcamiento asfaltado: el canal del pavimento sigue por debajo, o en el borde asoma una franja de tierra
    for (const q of firmes) { m.save(); m.beginPath(); q.poly.forEach((v, n) => n ? m.lineTo(v[0], v[1]) : m.moveTo(v[0], v[1])); m.clip(); m.strokeStyle = '#ff0080'; for (const r of roads) if (DRIVABLE.has(r.kind) && !r.unpaved) { m.beginPath(); pathLine(m, r.p); m.lineWidth = r.width; m.stroke(); } m.restore(); }
    // charcos de luz de las farolas (canal verde de la máscara)
    m.globalCompositeOperation = 'lighter';
    for (const [x, z, , tipo] of d.lampsBy[k]) {
      const R = tipo === 'foco_torre' ? 27 : 11, g = m.createRadialGradient(x, z, 0, x, z, R);
      g.addColorStop(0, 'rgba(0,200,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g; m.fillRect(x - R, z - R, 2 * R, 2 * R);
    }
    m.globalCompositeOperation = 'source-over';
    const maskData = m.getImageData(0, 0, M.width, M.height).data;
    return { albedo: A, mask: M, maskData };
  }

  areaPattern(a, ar, rnd) {
    const cls = ar.cls;
    if (!['farmland', 'orchard', 'greenhouse', 'parking', 'plaza', 'pitch', 'golf', 'park'].includes(cls)) return;
    a.save(); a.beginPath(); pathPoly(a, ar.p); a.clip();
    const [bx0, bz0, bx1, bz1] = ar.bbox;
    const ang = longAxis(ar.p);
    const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, R = Math.hypot(bx1 - bx0, bz1 - bz0) / 2 + 2;
    a.translate(cx, cz); a.rotate(ang);
    const h = hashPts(ar.p);
    if (cls === 'farmland') {
      const variant = h % 4;
      if (variant < 3) {
        a.strokeStyle = variant === 0 ? 'rgba(78,104,46,0.85)' : variant === 1 ? 'rgba(120,135,60,0.7)' : 'rgba(110,88,58,0.5)';
        a.lineWidth = variant === 2 ? 0.6 : 0.9;
        for (let y = -R; y < R; y += 1.6) { a.beginPath(); a.moveTo(-R, y); a.lineTo(R, y); a.stroke(); }
      }
    } else if (cls === 'orchard') {
      a.fillStyle = 'rgba(62,88,38,0.95)';
      for (let y = -R; y < R; y += 5.5) for (let x = -R; x < R; x += 5) { a.beginPath(); a.arc(x + (y / 5.5 % 2) * 2.5, y, 1.7, 0, 6.3); a.fill(); }
    } else if (cls === 'greenhouse') {
      a.strokeStyle = 'rgba(170,175,170,0.9)'; a.lineWidth = 0.35;
      for (let y = -R; y < R; y += 3.5) { a.beginPath(); a.moveTo(-R, y); a.lineTo(R, y); a.stroke(); }
    } else if (cls === 'parking') {
      a.strokeStyle = 'rgba(235,235,230,0.9)'; a.lineWidth = 0.14;
      for (let y = -R; y < R; y += 12) for (let x = -R; x < R; x += 2.5) { a.beginPath(); a.moveTo(x, y); a.lineTo(x, y + 4.8); a.moveTo(x, y + 7.2); a.lineTo(x, y + 12); a.stroke(); }
    } else if (cls === 'plaza') {
      a.strokeStyle = 'rgba(160,145,120,0.35)'; a.lineWidth = 0.08;
      for (let y = -R; y < R; y += 0.6) { a.beginPath(); a.moveTo(-R, y); a.lineTo(R, y); a.stroke(); }
    } else if (cls === 'pitch') {
      a.fillStyle = 'rgba(255,255,255,0.06)';
      for (let y = -R; y < R; y += 8) a.fillRect(-R, y, 2 * R, 4);
    } else if (cls === 'golf' || cls === 'park') {
      a.fillStyle = 'rgba(255,255,220,0.05)';
      for (let y = -R; y < R; y += 10) a.fillRect(-R, y, 2 * R, 5);
    }
    a.restore();
  }

  // ---------------------------------------------------------------- edificios
  buildingsGeo(list, simple) {
    if (!list.length) return null;
    const T = this.T, F = this.fach, P = [], N = [], C = [], UV = [], B = [], S = [], LL = [], I = [], KN = this.d.raw.buildingKinds;
    const col = new THREE.Color();
    // quad con normal n; uv = [u0, v0, u1, v1]
    const quad = (a, b, c, e, n, k, uv, bb, ss, ll) => {
      const v = P.length / 3; P.push(...a, ...b, ...c, ...e); for (let r = 0; r < 4; r++) { N.push(...n); C.push(...k); B.push(...bb); S.push(...ss); LL.push(...ll); }
      UV.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); I.push(v, v + 1, v + 2, v, v + 2, v + 3);
    };
    for (const b of list) {
      const p = b.p, n = p.length / 2;
      if (n < 3 || b.lugar) continue;
      const base = baseDe(T, p), H = b.h, top = base + H, f = F.de(b), sid = semilla(b.i);
      const seed = ((b.i * 2654435761) >>> 0) / 4294967296, kindIdx = KN.indexOf(b.kind);
      col.copy(f.col); if (b.color) { try { col.set(b.color.split(';')[0]); } catch { } }
      const wc = [col.r, col.g, col.b];
      // color real del tejado (ortofoto PNOA), en lineal
      let rc = [1, 1, 1], rflag = 0;
      if (b.rc) { const t = new THREE.Color(((b.rc >> 16) & 255) / 255, ((b.rc >> 8) & 255) / 255, (b.rc & 255) / 255).convertSRGBToLinear(); rc = [t.r, t.g, t.b]; rflag = 2; }
      const R = f.cub && !simple ? rectangulo(p, f.cub > 3 ? 0 : 0.85) : null;
      // azotea con peto (no en los tejados ni en casetas bajas ni en naves)
      const par = !simple && !R && H >= 4.5 && f.kit !== 9 ? (H > 12 ? 1.1 : 0.9) : 0;
      let calle = null; const vecinos = [];
      paredes(F, b, (ax, az, bx, bz, L, nx, nz, t, prin) => {
        if (prin) calle = [(bx - ax) / L, (bz - az) / L, nx, nz];
        if (t > 1 && L > 2) vecinos.push([nx, nz]);
        if (t === 3) return;   // tapada por el vecino
        const y0 = base - 0.6, y1 = top + par, ss = [f.kit, t + (prin ? 4 : 0), f.bajo, f.aco], ll = [sid, Math.min(65535, Math.round(L * 100))], bb = [seed, kindIdx, H, 0];
        quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], [nx, 0, nz], wc, [L, -0.6, 0, H + par], bb, ss, ll);
        if (par) {
          const ix = -nx * 0.22, iz = -nz * 0.22, s2 = [f.kit, 2, 0, f.aco];
          quad([ax + ix, top, az + iz], [bx + ix, top, bz + iz], [bx + ix, y1, bz + iz], [ax + ix, y1, az + iz], [-nx, 0, -nz], wc.map(v => v * 0.82), [0, H, L, H + par], bb, s2, ll);
          quad([ax + ix, y1, az + iz], [bx + ix, y1, bz + iz], [bx, y1, bz], [ax, y1, az], [0, 1, 0], [0.6, 0.57, 0.52], [0, H + par, L, H + par], [seed, kindIdx, H, 4], s2, ll);
        }
      });
      const rs = [f.kit, 0, 0, f.aco], rl = [sid, 0];
      if (R) this.tejado(R, top, f, calle, quad, [seed, kindIdx, H], rc, rflag, wc, rs, rl, vecinos, p);
      else {
        const contour = []; for (let q = 0; q < n; q++) contour.push(new THREE.Vector2(p[q * 2], p[q * 2 + 1]));
        let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { tris = []; }
        const v0 = P.length / 3, rw = rflag + (f.cub ? 1 : 0);
        for (let q = 0; q < n; q++) { P.push(p[q * 2], top, p[q * 2 + 1]); N.push(0, 1, 0); C.push(...rc); UV.push(0, H); B.push(seed, kindIdx, H, rw); S.push(...rs); LL.push(...rl); }
        for (const t of tris) {
          const [a, c, e] = t, ax = p[c * 2] - p[a * 2], az = p[c * 2 + 1] - p[a * 2 + 1], bx = p[e * 2] - p[a * 2], bz = p[e * 2 + 1] - p[a * 2 + 1];
          if (az * bx - ax * bz > 0) I.push(v0 + a, v0 + c, v0 + e); else I.push(v0 + a, v0 + e, v0 + c);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4));
    g.setAttribute('aS', new THREE.Uint8BufferAttribute(S, 4));
    g.setAttribute('aL', new THREE.Uint16BufferAttribute(LL, 2));
    g.setIndex(I);
    g.computeBoundingSphere();
    return g;
  }

  // dos aguas sobre una planta cualquiera: 4 cumbrera a lo largo del lado mayor, 5 de través. Cada faldón es la planta recortada por la cumbrera
  faldones(R, top, f, quad, bb, rc, rflag, wc, rs, rl, p) {
    let { ux, uz, v0, v1, u0, u1 } = R; if (f.cub === 5) { [ux, uz] = [-uz, ux]; [v0, v1] = [-u1, -u0]; }
    const vx = -uz, vz = ux, vm = (v0 + v1) / 2, W = v1 - v0, h = Math.min(W * 0.17, 2.6), m = 2 * h / W, tb = [...bb, 1 + rflag], pb = [...bb, 0], V = (q) => q[0] * vx + q[1] * vz, Y = (v) => top + 0.03 + h - Math.abs(v - vm) * m;
    const C = []; for (let q = 0; q < p.length; q += 2) C.push([p[q], p[q + 1]]);
    for (const s of [-1, 1]) {
      const r = []; C.forEach((a, q) => { const b = C[(q + 1) % C.length], da = (V(a) - vm) * s, db = (V(b) - vm) * s; if (da >= 0) r.push(a); if (da * db < 0) { const t = da / (da - db); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
      if (r.length < 3) continue;
      let T = []; try { T = THREE.ShapeUtils.triangulateShape(r.map(a => new THREE.Vector2(a[0], a[1])), []); } catch { }
      const n = new THREE.Vector3(vx * s * m, 1, vz * s * m).normalize(), N = [n.x, n.y, n.z];
      for (let [a, b, c] of T) { const A = r[a], B = r[b], D = r[c]; if ((B[1] - A[1]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[1] - A[1]) < 0) [b, c] = [c, b]; const P = (q) => [r[q][0], Y(V(r[q])), r[q][1]]; quad(P(a), P(b), P(c), P(c), N, rc, [0, bb[2], 0, bb[2]], tb, rs, rl); }
    }
    // la pared sube hasta la teja: hastiales y retranqueos
    const giroP = C.reduce((s, a, q) => { const b = C[(q + 1) % C.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0;
    C.forEach((a, q) => {
      const b = C[(q + 1) % C.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) return; const va = V(a), vb = V(b), c = (va - vm) * (vb - vm) < 0 ? (vm - va) / (vb - va) : 0, n = giroP ? [(b[1] - a[1]) / L, 0, -(b[0] - a[0]) / L] : [-(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L];
      for (const [t0, t1] of c ? [[0, c], [c, 1]] : [[0, 1]]) {
        const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], A = at(t0), B = at(t1), ya = Y(V(A)), yb = Y(V(B)); if (Math.max(ya, yb) < top + 0.05) continue;
        const g = giroP ? [[B[0], top, B[1]], [A[0], top, A[1]], [A[0], ya, A[1]], [B[0], yb, B[1]]] : [[A[0], top, A[1]], [B[0], top, B[1]], [B[0], yb, B[1]], [A[0], ya, A[1]]];
        quad(...g, n, wc, [0, bb[2], L * (t1 - t0), bb[2] + Math.max(ya, yb) - top], pb, [rs[0], 0, 0, rs[3]], rl);
      }
    });
  }

  // tejado sobre el rectángulo de la planta: 1 cuatro aguas, 2 dos aguas con la cumbrera paralela a la calle, 3 un agua hacia la calle
  tejado(R, top, f, calle, quad, bb, rc, rflag, wc, rs, rl, vecinos = [], planta = null) {
    if (f.cub > 3) return this.faldones(R, top, f, quad, bb, rc, rflag, wc, rs, rl, planta);
    const med = (x, z) => vecinos.some(q => q[0] * x + q[1] * z > 0.7) ? 2 : 0;   // solo el hastial que da a un vecino es medianera desconchada
    let { ux, uz, u0, u1, v0, v1 } = R, vx = -uz, vz = ux;
    const uCalle = !calle || Math.abs(calle[0] * ux + calle[1] * uz) > 0.7;   // la calle corre a lo largo de u
    if (f.cub > 1 && !uCalle) { [ux, uz, vx, vz, u0, u1, v0, v1] = [vx, vz, -ux, -uz, v0, v1, -u1, -u0]; }
    const vue = f.cub === 1 ? 0.35 : 0.3, W = v1 - v0, pend = 0.36, tb = [...bb, 1 + rflag], pb = [...bb, 0];
    const at = (u, v, y) => [ux * u + vx * v, y, uz * u + vz * v], put = (a, b, c, e, k, bbb) => { // orienta el plano hacia arriba o hacia fuera
      const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
      if (n.y < 0) { n.negate(); [a, b, c, e] = [e, c, b, a]; } quad(a, b, c, e, [n.x, n.y, n.z], k, [0, bb[2], 0, bb[2]], bbb, rs, rl); };
    const recto = (a, b, c, e, n, k, bbb, uv = [0, 0, 0, 0], ss = rs) => { const cr = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])); if (cr.x * n[0] + cr.y * n[1] + cr.z * n[2] < 0) [a, b, c, e] = [e, c, b, a]; quad(a, b, c, e, n, k, uv, bbb, ss, rl); };
    const barro = [rc[0] * 0.5 + 0.18, rc[1] * 0.42 + 0.09, rc[2] * 0.38 + 0.055], alero = (a, b, nx, nz) => { // canto de la teja y tabica inferior
      recto([a[0], top - 0.1, a[2]], [b[0], top - 0.1, b[2]], [b[0], top + 0.03, b[2]], [a[0], top + 0.03, a[2]], [nx, 0, nz], barro, pb);
      recto([a[0], top - 0.1, a[2]], [b[0], top - 0.1, b[2]], [b[0] - nx * vue, top - 0.1, b[2] - nz * vue], [a[0] - nx * vue, top - 0.1, a[2] - nz * vue], [0, -1, 0], [wc[0] * 0.8, wc[1] * 0.8, wc[2] * 0.8], pb); };
    if (f.cub === 1) {
      u0 -= vue; u1 += vue; v0 -= vue; v1 += vue; const w = Math.min(u1 - u0, v1 - v0) / 2, h = Math.min(w * pend, 3.4), y = top + 0.03, vm = (v0 + v1) / 2, um = (u0 + u1) / 2, largo = u1 - u0 > v1 - v0;
      const a = at(u0, v0, y), b = at(u1, v0, y), c = at(u1, v1, y), e = at(u0, v1, y), r1 = largo ? at(u0 + w, vm, y + h) : at(um, v0 + w, y + h), r2 = largo ? at(u1 - w, vm, y + h) : at(um, v1 - w, y + h);
      if (largo) { put(a, b, r2, r1, rc, tb); put(c, e, r1, r2, rc, tb); put(e, a, r1, r1, rc, tb); put(b, c, r2, r2, rc, tb); }
      else { put(b, c, r2, r1, rc, tb); put(e, a, r1, r2, rc, tb); put(a, b, r1, r1, rc, tb); put(c, e, r2, r2, rc, tb); }
      alero(a, b, -vx, -vz); alero(b, c, ux, uz); alero(c, e, vx, vz); alero(e, a, -ux, -uz);
      return;
    }
    const s = calle && calle[2] * vx + calle[3] * vz < 0 ? -1 : 1, vf = s > 0 ? v1 : v0, vb = s > 0 ? v0 : v1, y = top + 0.03;   // vf: borde de la calle
    const cum = f.cub === 2 ? 0.5 : 1, h = Math.min(W * cum * pend * (f.cub === 3 ? 0.6 : 1), 3.2), vr = vf - s * W * cum, e0 = vf + s * vue, dy = -vue * h / (W * cum);
    put(at(u0, e0, y + dy), at(u1, e0, y + dy), at(u1, vr, y + h), at(u0, vr, y + h), rc, tb);
    alero(at(u0, e0, y), at(u1, e0, y), vx * s, vz * s);
    if (f.cub === 2) put(at(u0, vb - s * vue, y + dy), at(u1, vb - s * vue, y + dy), at(u1, vr, y + h), at(u0, vr, y + h), rc, tb);
    else recto(at(u0, vb, top), at(u1, vb, top), at(u1, vb, y + h), at(u0, vb, y + h), [-vx * s, 0, -vz * s], wc, pb, [0, bb[2], u1 - u0, bb[2] + h], [rs[0], med(-vx * s, -vz * s), 0, rs[3]]);
    for (const [u, k] of [[u0, -1], [u1, 1]]) recto(at(u, vf, top), at(u, vb, top), at(u, vr, y + h), at(u, vr, y + h), [ux * k, 0, uz * k], wc, pb, [0, bb[2], W, bb[2] + h], [rs[0], med(ux * k, uz * k), 0, rs[3]]);   // hastiales
  }

  // azoteas con vida: casetón de escalera, depósitos, aires acondicionados, antenas y termos solares
  roofProps(list, k, add) {
    if (!this.roofGeos) this.roofGeos = makeRoofGeos();
    const T = this.T, rnd = mulberry(k * 977 + 3), items = [[], [], [], [], [], [], []];
    for (const b of list) {
      const p = b.p, n = p.length / 2;
      if (n < 3 || b.lugar || b.h < 2.9 || this.fach.de(b).cub || b.kind === 'church') continue;
      const bb = b.bbox, w = bb[2] - bb[0], dpt = bb[3] - bb[1];
      if (w < 5 || dpt < 5) continue;
      let base = Infinity; for (let q = 0; q < n; q++) base = Math.min(base, T.heightAt(p[q * 2], p[q * 2 + 1]));
      if (base < -0.3) base = Math.max(base, 0.4);
      const top = base + b.h, area = w * dpt;
      const ind = b.kind === 'industrial';
      const inside = (x, z, r) => pointInPoly(x, z, p) && pointInPoly(x + r, z, p) && pointInPoly(x - r, z, p) && pointInPoly(x, z + r, p) && pointInPoly(x, z - r, p);
      const tryPut = (type, r, ang) => {
        for (let t = 0; t < 6; t++) {
          const x = bb[0] + r + rnd() * (w - 2 * r), z = bb[1] + r + rnd() * (dpt - 2 * r);
          if (inside(x, z, r)) { items[type].push([x, top, z, ang ?? rnd() * 6.28, b]); return true; }
        }
        return false;
      };
      if (ind) { for (let i = 0; i < Math.min(6, area / 300); i++) tryPut(1, 1, 0); continue; }
      if (b.h >= 8 && area > 90) tryPut(0, 2.2, Math.round(rnd() * 4) * Math.PI / 2);
      const m = Math.min(9, Math.floor(area / 55) + 1);
      for (let i = 0; i < m; i++) {
        const r = rnd();
        tryPut(r < 0.34 ? 2 : r < 0.5 ? 1 : r < 0.66 ? 4 : r < 0.82 ? 3 : 6, 1.1);
      }
      if (b.kind !== 'public' && area > 45 && rnd() < 0.45) tryPut(5, 1.9);   // ropa tendida
      if (b.h < 8 && area > 130 && rnd() < 0.3) tryPut(0, 2.2, Math.round(rnd() * 4) * Math.PI / 2);
    }
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    items.forEach((arr, type) => {
      if (!arr.length) return;
      const M = type === 2 && propModels(); // el aparato de aire, modelado
      const m = M ? new THREE.InstancedMesh(M.geo.aire, M.mat, arr.length) : new THREE.InstancedMesh(this.roofGeos[type], this.roofMat || (this.roofMat = roofMaterial()), arr.length);
      if (type === 0) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(arr.length * 3), 3);
      arr.forEach(([x, y, z, a, b], i) => {
        q.setFromAxisAngle(up, a); mat.compose(v.set(x, y, z), q, one); m.setMatrixAt(i, mat);
        if (type === 0) m.setColorAt(i, this.fach.de(b).col);
      });
      m.castShadow = true; m.userData.smallCaster = true; m.receiveShadow = true; m.userData.sharedGeo = true; m.userData.roofProp = type === 0 ? 1.7 : 1; m.computeBoundingSphere(); add(m);   // el casetón se ve desde más lejos
    });
  }

  // ---------------------------------------------------------------- marcas viales
  // cruces(k)(calle, x, z): ¿cae el punto dentro de la calzada de otra calle?
  cruces(k) {
    if (this._cruces?.k === k) return this._cruces.f;
    const d = this.d;
    // las líneas se cortan en los cruces: ahí la calzada es de la otra calle
    const otras = []; for (const o of d.roadsBy[k]) if (DRIVABLE.has(o.kind) && !o.unpaved && !o.bridge && !/^(service|track)$/.test(o.kind)) for (let q = 0, n = o.p.length / 2 - 1; q < n; q++) otras.push([o.p[q * 2], o.p[q * 2 + 1], o.p[q * 2 + 2], o.p[q * 2 + 3], o.width / 2 + 0.3, o, q === 0, q === n - 1]);
    const G = new Map(), M = 24;   // por celdas: se pregunta miles de veces por trozo
    for (const o of otras) for (let i = Math.floor((Math.min(o[0], o[2]) - o[4]) / M); i <= Math.floor((Math.max(o[0], o[2]) + o[4]) / M); i++) for (let j = Math.floor((Math.min(o[1], o[3]) - o[4]) / M); j <= Math.floor((Math.max(o[1], o[3]) + o[4]) / M); j++) { const q = i * 65536 + j, l = G.get(q); l ? l.push(o) : G.set(q, [o]); }
    const f = (r0, x, z) => {
      if (r0.bridge) return false;
      for (const [ax, az, bx, bz, hw, o, ini, fin] of G.get(Math.floor(x / M) * 65536 + Math.floor(z / M)) || []) {
        if (o === r0 || x < Math.min(ax, bx) - hw || x > Math.max(ax, bx) + hw || z < Math.min(az, bz) - hw || z > Math.max(az, bz) + hw) continue;
        const vx = bx - ax, vz = bz - az, t = ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1); if ((ini && t <= 0) || (fin && t >= 1)) continue; // continuación de la misma calle
        const c = Math.max(0, Math.min(1, t)); if (Math.hypot(x - ax - vx * c, z - az - vz * c) < hw) return true;
      }
      return false;
    };
    this._cruces = { k, f }; return f;
  }

  markingsGeo(x0, z0, k) {
    const d = this.d, P = [], C = [], I = [], NN = [], Q = [];
    const white = [0.5, 0.49, 0.455];
    const inChunk = (x, z) => x >= x0 && x < x0 + CHUNK && z >= z0 && z < z0 + CHUNK;
    // luz de las farolas cercanas: los mismos círculos que pinta paint() en la máscara del suelo
    const glow = (x, z) => { let g = 0; for (const l of d.lampsBy[k]) { const r = Math.hypot(x - l[0], z - l[1]); if (r < 11) g += (1 - r / 11) * 0.78; } return Math.min(1, g); };
    const quad = (ax, az, bx, bz, w, col, lift = 0.07) => {
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) return;
      const nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2;
      const v0 = P.length / 3;
      for (const [x, z, s] of [[ax + nx, az + nz, 1], [ax - nx, az - nz, -1], [bx - nx, bz - nz, -1], [bx + nx, bz + nz, 1]]) {
        P.push(x, this.groundAt(x, z) + lift, z); C.push(...col); NN.push(0, 1, 0); Q.push(s * w / 2, w / 2, glow(x, z));
      }
      I.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    };
    let r0 = null; const cruces = this.cruces(k), enCruce = (x, z) => cruces(r0, x, z), cebras = this.chunkCebras = [];
    const reales = d.cebras.filter(c => c.x > x0 - 20 && c.x < x0 + CHUNK + 20 && c.z > z0 - 20 && c.z < z0 + CHUNK + 20), enCebra = (x, z) => reales.some(c => c.r === r0 && Math.abs((x - c.x) * c.tx + (z - c.z) * c.tz) < c.largo / 2 + 0.4 && Math.abs((z - c.z) * c.tx - (x - c.x) * c.tz) < r0.width / 2 + 1);
    const line = (p, off, w, dash, gap, col) => {
      let acc = 0, on = true, rem = dash;
      for (let q = 0; q < p.length / 2 - 1; q++) {
        let ax = p[q * 2], az = p[q * 2 + 1]; const bx = p[q * 2 + 2], bz = p[q * 2 + 3];
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
        const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz * off, nz = tx * off;
        let s = 0;
        while (s < L) {
          const step = Math.min(rem, L - s);
          const sx = ax + tx * s + nx, sz = az + tz * s + nz, ex = ax + tx * (s + step) + nx, ez = az + tz * (s + step) + nz;
          if (on && inChunk((sx + ex) / 2, (sz + ez) / 2)) {
            // subdividir tramos largos para seguir el relieve
            const segs = Math.max(1, Math.ceil(step / 6));
            for (let r = 0; r < segs; r++) {
              const px = sx + (ex - sx) * r / segs, pz = sz + (ez - sz) * r / segs, qx = (ex - sx) / segs, qz = (ez - sz) / segs, n = Math.max(1, Math.round(Math.hypot(qx, qz)));
              for (let i = 0, a = -1; i <= n; i++) { // tramos seguidos fuera de los cruces, de metro en metro
                const libre = i < n && !enCruce(px + qx * (i + 0.5) / n, pz + qz * (i + 0.5) / n) && !enCebra(px + qx * (i + 0.5) / n, pz + qz * (i + 0.5) / n);
                if (libre) { if (a < 0) a = i; } else if (a >= 0) { quad(px + qx * a / n, pz + qz * a / n, px + qx * i / n, pz + qz * i / n, w, col); a = -1; }
              }
            }
          }
          s += step; rem -= step;
          if (rem <= 1e-6) { on = !on; rem = on ? dash : gap; if (gap === 0) on = true; }
        }
        acc += L;
      }
    };
    const urb = d.buildingsBy[k].length > 25, gastada = [0.33, 0.32, 0.29], amarilla = [0.42, 0.29, 0.05];
    for (const r of d.roadsBy[k]) {
      if (!DRIVABLE.has(r.kind) || r.unpaved || r.kind === 'service' || r.kind === 'track' || r.kind === 'living_street') continue;
      const w = r.width; r0 = r;
      const big = /motorway|trunk|primary/.test(r.kind);
      if (r.vista ? r.centro : !r.oneway && w >= 5.5) { const s = r.vista ? r.centro === 's' : big; line(r.p, 0, 0.12, s ? 1e9 : 3, s ? 0 : 4.5, white); }
      const lanes = r.lanes || (r.oneway ? Math.max(1, Math.round(w / 3.3)) : Math.max(2, Math.round(w / 3.3)));
      if (r.oneway && lanes >= 2) for (let l = 1; l < lanes; l++) line(r.p, -w / 2 + l * w / lanes, 0.12, 3, 6, white);
      if (!r.oneway && lanes >= 4) for (const s of [-1, 1]) line(r.p, s * w / 4, 0.12, 3, 6, white);
      if (big || r.kind === 'secondary') for (const s of [-1, 1]) line(r.p, s * (w / 2 - 0.35), urb ? 0.1 : 0.15, 1e9, 0, urb ? gastada : white);
      // línea amarilla de prohibido aparcar, frecuente en las calles de los cascos (estimación)
      const az = Math.abs(Math.sin(r.i * 47.3) * 1931.7) % 1;
      if (urb && !r.vista && !big && r.kind !== 'secondary' && w >= 4.4 && az < 0.3) line(r.p, -(w / 2 - 0.22), 0.1, 1e9, 0, amarilla);
    }
    // pasos de cebra: en los semáforos y en los pasos reales (OpenStreetMap y Mapillary)
    for (const [sx, sz] of d.signals.concat(d.crossings)) {
      if (!inChunk(sx, sz)) continue;
      let best = null, bd = 18;
      for (const r of d.roadsBy[k]) {
        if (!DRIVABLE.has(r.kind)) continue;
        const p = r.p;
        for (let q = 0; q < p.length / 2 - 1; q++) {
          const dd = segDist(sx, sz, p[q * 2], p[q * 2 + 1], p[q * 2 + 2], p[q * 2 + 3]);
          if (dd.d < bd) { bd = dd.d; best = { r, q, t: dd.t }; }
        }
      }
      if (!best || best.r.vista) continue;   // en las calles vistas, solo las cebras de la foto
      const p = best.r.p, q = best.q;
      const ax = p[q * 2], az = p[q * 2 + 1], bx = p[q * 2 + 2], bz = p[q * 2 + 3];
      const L = Math.hypot(bx - ax, bz - az); const tx = (bx - ax) / L, tz = (bz - az) / L;
      const cx = ax + (bx - ax) * best.t, cz = az + (bz - az) * best.t, w = best.r.width; cebras.push([cx, cz, tx, tz, w]);
      for (let s = -w / 2 + 0.4; s < w / 2 - 0.3; s += 1.0) {
        const px = cx - tz * s, pz = cz + tx * s;
        quad(px - tx * 2, pz - tz * 2, px + tx * 2, pz + tz * 2, 0.5, white, 0.08);
      }
    }
    for (const { x, z, tx, tz, r, largo, elevado } of reales) {
      if (!inChunk(x, z)) continue;
      const w = r.width, h = largo / 2; if (!elevado) cebras.push([x, z, tx, tz, w]);
      // elevado: losas claras a lo ancho; si no, las franjas de siempre, con el largo medido
      if (elevado) for (let s = -3; s <= 3; s += 0.6) quad(x + tx * s + tz * (w / 2 - 0.2), z + tz * s - tx * (w / 2 - 0.2), x + tx * s - tz * (w / 2 - 0.2), z + tz * s + tx * (w / 2 - 0.2), 0.44, [0.36, 0.33, 0.25], 0.075);
      else for (let s = -w / 2 + 0.4; s < w / 2 - 0.3; s += 1.0) { const px = x - tz * s, pz = z + tx * s; quad(px - tx * h, pz - tz * h, px + tx * h, pz + tz * h, 0.5, white, 0.08); }
    }
    const tinta = [white, amarilla, [0.25, 0.32, 0.36]];   // blanco, amarillo y el azul gastado de los carriles bici
    for (const [ax, az, bx, bz, w, c] of d.trazosBy[k]) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4)); for (let i = 0; i < n; i++) quad(ax + (bx - ax) * i / n, az + (bz - az) * i / n, ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n, w, tinta[c], c === 2 ? 0.06 : 0.076); }
    if (!P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 3)); // metros desde el eje de la franja, medio ancho y luz de farola
    g.setIndex(I);
    return g;
  }

  // ---------------------------------------------------------------- vegetación, farolas, playa
  vegetation(k, add) {
    const list = this.d.treesBy[k]; if (!list.length) return;
    const counts = [0, 0, 0]; for (const t of list) counts[t[2]]++;
    const meshes = counts.map((n, kind) => {
      if (!n) return null;
      const m = new THREE.InstancedMesh(this.treeGeos[kind], this.treeMat, n);
      m.castShadow = true; m.receiveShadow = true; m.userData.sharedGeo = true; m.userData.tree = true; m.count = 0; return m;
    });
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [x, z, kind, porte = 1, forma] of list) {
      const h = this.T.heightAt(x, z); if (h < 0.1) continue;
      const r = Math.abs(Math.sin(x * 12.9898 + z * 78.233)) % 1;
      q.setFromAxisAngle(up, r * 6.28);
      const sc = (kind === 1 ? 0.85 + r * 0.45 : 0.75 + r * 0.55) * porte;
      s.set(sc, sc * (0.9 + r * 0.2), sc); if (FORMAS[forma]) s.set(porte, porte * FORMAS[forma], porte);
      mat.compose(v.set(x, h - 0.1, z), q, s);
      const m = meshes[kind]; m.setMatrixAt(m.count++, mat);
    }
    for (const m of meshes) if (m) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); add(m); }
  }

  lamps(k, add) {
    const list = this.d.lampsBy[k].filter(l => !l[3]); if (!list.length) return;   // las de las fichas con modelo propio las pone adornos.js
    const a = new THREE.InstancedMesh(this.lampGeos.metal, this.lampMetal, list.length);
    const b = new THREE.InstancedMesh(this.lampGeos.head, this.lampHead, list.length);
    a.userData.sharedGeo = b.userData.sharedGeo = true; a.castShadow = true; a.userData.smallCaster = true; a.userData.poste = true;
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const luz = this.lampGeos.head; if (!luz.boundingBox) luz.computeBoundingBox(); const cab = luz.boundingBox.getCenter(new THREE.Vector3());
    let n = 0;
    for (const [x, z, rumbo] of list) {
      // orientar el brazo hacia la calle más cercana
      let best = rumbo === undefined ? null : [x + Math.sin(rumbo * Math.PI / 180), z - Math.cos(rumbo * Math.PI / 180)], bd = 30;
      if (!best) for (const r of this.d.roadsBy[k]) {
        if (!DRIVABLE.has(r.kind)) continue;
        const p = r.p;
        for (let i = 0; i < p.length / 2 - 1; i++) {
          const dd = segDist(x, z, p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3]);
          if (dd.d < bd) { bd = dd.d; best = [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * dd.t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * dd.t]; }
        }
      }
      const ang = best ? Math.atan2(-(best[1] - z), best[0] - x) + Math.PI : 0;
      q.setFromAxisAngle(up, ang);
      mat.compose(v.set(x, this.T.heightAt(x, z), z), q, s);
      list[n].foco = v.copy(cab).applyMatrix4(mat).toArray();
      a.setMatrixAt(n, mat); b.setMatrixAt(n, mat); n++;
    }
    a.count = b.count = n;
    a.computeBoundingSphere(); b.computeBoundingSphere();
    add(a); add(b);
  }

  beachProps(x0, z0, k, add) {
    const beaches = this.d.areasBy[k].filter(a => a.cls === 'beach');
    if (!beaches.length) return;
    const rnd = mulberry(k * 31 + 7), T = this.T, pts = [];
    for (const b of beaches) {
      const [a0, b0, a1, b1] = b.bbox;
      for (let t = 0; t < 400 && pts.length < 260; t++) {
        const x = Math.max(a0, x0) + rnd() * (Math.min(a1, x0 + CHUNK) - Math.max(a0, x0));
        const z = Math.max(b0, z0) + rnd() * (Math.min(b1, z0 + CHUNK) - Math.max(b0, z0));
        const sd = T.sdAt(x, z);
        if (sd < 6 || sd > 40 || !pointInPoly(x, z, b.p)) continue;
        pts.push([x, z]);
      }
    }
    if (!pts.length) return;
    const pole = new THREE.InstancedMesh(this.paraGeo.pole, this.paraMats[0], pts.length);
    const top = new THREE.InstancedMesh(this.paraGeo.top, this.paraMats[1], pts.length);
    pole.userData.sharedGeo = top.userData.sharedGeo = true; top.castShadow = true;
    const cols = ['#b34a38', '#c79b38', '#3a679b', '#d6d4ca', '#46857d', '#b06f86'];
    const mat = new THREE.Matrix4(), c = new THREE.Color();
    pts.forEach(([x, z], i) => {
      mat.makeRotationY(rnd() * 6.28); mat.setPosition(x, T.heightAt(x, z) - 0.1, z);
      pole.setMatrixAt(i, mat); top.setMatrixAt(i, mat); top.setColorAt(i, c.set(cols[Math.floor(rnd() * cols.length)]));
    });
    pole.computeBoundingSphere(); top.computeBoundingSphere();
    add(pole); add(top);
    // gente en la playa: tumbados en la toalla junto a las sombrillas, de pie en la orilla y bañándose
    const G0 = this.beachGeos || (this.beachGeos = beachPeopleGeos());
    const lying = new THREE.InstancedMesh(G0.lying, this.beachMats.skin, pts.length);
    const towel = new THREE.InstancedMesh(G0.towel, this.beachMats.towel, pts.length);
    const standing = new THREE.InstancedMesh(G0.standing, this.beachMats.skin, 120);
    const swim = new THREE.InstancedMesh(G0.swim, this.beachMats.skin, 120);
    for (const o of [lying, towel, standing, swim]) { o.userData.sharedGeo = true; o.userData.beach = true; o.castShadow = o !== towel; o.count = 0; }
    const skin = () => c.setHSL(0.06 + rnd() * 0.03, 0.45, 0.32 + rnd() * 0.38);
    pts.forEach(([x, z]) => {
      if (rnd() < 0.35) return;
      const a = rnd() * 6.28, ox = Math.cos(a) * 1.6, oz = Math.sin(a) * 1.6, y = T.heightAt(x + ox, z + oz);
      mat.makeRotationY(rnd() * 6.28); mat.setPosition(x + ox, y + 0.02, z + oz);
      towel.setMatrixAt(towel.count, mat); towel.setColorAt(towel.count++, c.set(cols[Math.floor(rnd() * cols.length)]));
      lying.setMatrixAt(lying.count, mat); lying.setColorAt(lying.count++, skin());
    });
    // orilla y agua: buscar puntos cerca de la línea de costa dentro de la playa
    for (const b of beaches) {
      const [a0, b0, a1, b1] = b.bbox;
      for (let t = 0; t < 600 && (standing.count < 120 || swim.count < 120); t++) {
        const x = Math.max(a0, x0) - 30 + rnd() * (Math.min(a1, x0 + CHUNK) - Math.max(a0, x0) + 60);
        const z = Math.max(b0, z0) - 30 + rnd() * (Math.min(b1, z0 + CHUNK) - Math.max(b0, z0) + 60);
        const sd = T.sdAt(x, z);
        if (sd > 1 && sd < 9 && standing.count < 120 && rnd() < 0.5) {
          mat.makeRotationY(rnd() * 6.28); mat.setPosition(x, T.heightAt(x, z), z);
          standing.setMatrixAt(standing.count, mat); standing.setColorAt(standing.count++, skin());
        } else if (sd < -3 && sd > -22 && swim.count < 120 && rnd() < 0.4) {
          mat.makeRotationY(rnd() * 6.28); mat.setPosition(x, -0.05, z);
          swim.setMatrixAt(swim.count, mat); swim.setColorAt(swim.count++, skin());
        }
      }
    }
    for (const o of [lying, towel, standing, swim]) if (o.count) { o.computeBoundingSphere(); add(o); }
  }

  // estanques, salinas, piscinas, espigones y tableros de puente
  waterAndSlabs(k, add) {
    const out = [];
    const d = this.d, T = this.T;
    const groups = { water: [], saltpond: [], pool: [] };
    for (const a of d.areasBy[k]) {
      if (!groups[a.cls]) continue;
      // asignar cada zona a un único trozo (el de su primer vértice) para no duplicarla
      const [ci, cj] = d.chunkOf(a.p[0], a.p[1]); if (d.key(ci, cj) !== k) continue;
      if (T.sdAt(a.p[0], a.p[1]) < -2 && a.cls === 'water') continue;
      groups[a.cls].push(a);
    }
    for (const cls in groups) {
      const P = [], I = [];
      for (const a of groups[cls]) {
        const n = a.p.length / 2; if (n < 3) continue;
        const contour = [], holes = [];
        for (let q = 0; q < n; q++) contour.push(new THREE.Vector2(a.p[q * 2], a.p[q * 2 + 1]));
        for (const h of a.holes) { const hh = []; for (let q = 0; q < h.length / 2; q++) hh.push(new THREE.Vector2(h[q * 2], h[q * 2 + 1])); holes.push(hh); }
        let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { continue; }
        const all = contour.concat(...holes);
        let y = Infinity; for (let q = 0; q < n; q += Math.max(1, n >> 3)) y = Math.min(y, T.heightAt(a.p[q * 2], a.p[q * 2 + 1]));
        y = Math.max(y, 0.05) + (cls === 'pool' ? 0.25 : 0.06);
        const v0 = P.length / 3;
        for (const v of all) P.push(v.x, y, v.y);
        for (const t of tris) I.push(v0 + t[0], v0 + t[2], v0 + t[1]);
      }
      if (!I.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      // forzar normales hacia arriba
      const nn = g.attributes.normal; for (let q = 0; q < nn.count; q++) nn.setXYZ(q, 0, 1, 0);
      const m = add(new THREE.Mesh(g, this.pondMats[cls])); m.receiveShadow = true; out.push(m);
    }
    // espigones y pantalanes con volumen
    const chunkX0 = d.X0 + (k % d.nx) * CHUNK, chunkZ0 = d.Z0 + Math.floor(k / d.nx) * CHUNK;
    const P = [], I = [], S = []; // S: metros a lo largo, metros a lo ancho, tipo (0 muelle, 1 puente de coches, 2 pasarela) y profundidad bajo la cara de arriba
    for (const dk of this.decks) {
      if (dk.kind !== 'pier') continue;
      const p = dk.poly; const [ci, cj] = d.chunkOf(p[0], p[1]); if (d.key(ci, cj) !== k) continue;
      const n = p.length / 2 - (p[0] === p[p.length - 2] && p[1] === p[p.length - 1] ? 1 : 0);
      const contour = []; for (let q = 0; q < n; q++) contour.push(new THREE.Vector2(p[q * 2], p[q * 2 + 1]));
      let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { continue; }
      const v0 = P.length / 3, ax = longAxis(p), ca = Math.cos(ax), sa = Math.sin(ax), s = (v, h) => S.push(v.x * ca + v.y * sa, v.y * ca - v.x * sa, 0, h);
      for (const v of contour) { P.push(v.x, dk.top, v.y); s(v, 0); }
      for (const t of tris) I.push(v0 + t[0], v0 + t[2], v0 + t[1]);
      for (let q = 0; q < n; q++) {
        const a = contour[q], b = contour[(q + 1) % n]; const w0 = P.length / 3;
        P.push(a.x, dk.top, a.y, b.x, dk.top, b.y, b.x, -3, b.y, a.x, -3, a.y); s(a, 0); s(b, 0); s(b, dk.top + 3); s(a, dk.top + 3);
        I.push(w0, w0 + 1, w0 + 2, w0, w0 + 2, w0 + 3, w0, w0 + 2, w0 + 1, w0, w0 + 3, w0 + 2);
      }
    }
    for (const dk of this.decks) {
      if (dk.kind !== 'bridge') continue;
      const p = dk.p, n = p.length / 2, tp = DRIVABLE.has(dk.road.kind) ? 1 : 2; let acc = 0;
      for (let q = 0; q < n - 1; q++) {
        const l0 = acc; acc += Math.hypot(p[q * 2 + 2] - p[q * 2], p[q * 2 + 3] - p[q * 2 + 1]);
        const mx = (p[q * 2] + p[q * 2 + 2]) / 2, mz = (p[q * 2 + 1] + p[q * 2 + 3]) / 2;
        if (mx < chunkX0 || mx >= chunkX0 + CHUNK || mz < chunkZ0 || mz >= chunkZ0 + CHUNK) continue;
        const ax = p[q * 2], az = p[q * 2 + 1], bx = p[q * 2 + 2], bz = p[q * 2 + 3];
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
        const nx = -(bz - az) / L * dk.w / 2, nz = (bx - ax) / L * dk.w / 2;
        const ha = dk.hs[q] - 0.02, hb = dk.hs[q + 1] - 0.02;
        const v0 = P.length / 3;
        P.push(ax + nx, ha, az + nz, ax - nx, ha, az - nz, bx - nx, hb, bz - nz, bx + nx, hb, bz + nz);
        P.push(ax + nx, ha - 1.1, az + nz, ax - nx, ha - 1.1, az - nz, bx - nx, hb - 1.1, bz - nz, bx + nx, hb - 1.1, bz + nz);
        for (const h of [0, 1.1]) for (const [l, w] of [[l0, 1], [l0, -1], [acc, -1], [acc, 1]]) S.push(l, w * dk.w / 2, tp + (dk.w / 2) / 100, h);
        I.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
        I.push(v0, v0 + 3, v0 + 7, v0, v0 + 7, v0 + 4, v0 + 1, v0 + 5, v0 + 6, v0 + 1, v0 + 6, v0 + 2);
        I.push(v0 + 4, v0 + 6, v0 + 5, v0 + 4, v0 + 7, v0 + 6);
      }
    }
    if (I.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4)); g.setIndex(I);
      const ng = g.toNonIndexed(); ng.computeVertexNormals();
      // pantalanes de madera en el Mar Menor, piedra y hormigón en el resto
      { const pp = ng.attributes.position, cc = new Float32Array(pp.count * 3);
        for (let q = 0; q < pp.count; q += 3) {
          const cx = (pp.getX(q) + pp.getX(q + 1) + pp.getX(q + 2)) / 3, cz = (pp.getZ(q) + pp.getZ(q + 1) + pp.getZ(q + 2)) / 3;
          const wood = this.T.lagoonAt(cx, cz) > 0.5;
          for (let r = 0; r < 3; r++) { cc[(q + r) * 3] = wood ? 0.55 : 1; cc[(q + r) * 3 + 1] = wood ? 0.42 : 1; cc[(q + r) * 3 + 2] = wood ? 0.3 : 1; }
        }
        ng.setAttribute('color', new THREE.BufferAttribute(cc, 3)); }
      const m = add(new THREE.Mesh(ng, this.slabMat)); m.castShadow = true; m.receiveShadow = true; out.push(m);
      g.dispose();
    }
    return out;
  }

  // ¿qué superficie hay bajo las ruedas? (para la física)
  surfaceAt(x, z) {
    const d = this.d;
    const [i, j] = d.chunkOf(x, z);
    const c = this.chunks.get(d.key(i, j));
    if (c && c.maskData) {
      const r = c.maskRes, px = Math.floor((x - c.x0) / CHUNK * r), pz = Math.floor((z - c.z0) / CHUNK * r);
      if (px >= 0 && pz >= 0 && px < r && pz < r) {
        const o = (pz * r + px) * 4;
        if (c.maskData[o] > 100) return 'asphalt';
        if (c.maskData[o + 2] > 200) return 'sand';
      }
    }
    if (c && c.swGrid && onSidewalk(c.swGrid, x, z)) return 'asphalt';
    for (const dk of this.deckGrid.get(this.dkey(x, z)) || []) if (deckHeightAt(dk, x, z) !== null) return 'asphalt';
    return 'dirt';
  }
}

// ---------------------------------------------------------------- pintura de las marcas viales
// Gastada sobre el mismo árido que pinta groundMaterial: el asfalto asoma por los granos altos, las grietas y los bordes.
function markingMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet; sh.uniforms.uWet = G.uWet; sh.uniforms.uNight = G.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aQ; varying vec3 vQ; varying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix*vec4(transformed,1.)).xyz; vQ = aQ;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vQ; varying vec3 vWPos; uniform float uWet, uNight; ${NOISE} ${DETAIL_GLSL} vec2 gRel; float gCov;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 q = vWPos.xz; float fw = length(fwidth(q));
        vec3 as = det2(q/2.5, 0.0, smoothstep(0.35, 0.65, vnoise(q*0.21)));
        vec3 ac = vec3(0.072,0.070,0.067)*mix(1.0, as.z, 0.75)*(0.86 + 0.28*vnoise(q*0.13 + 9.0));
        // desgaste por zonas; donde más, solo queda pintura entre los granos
        float z = vnoise(q*0.31 + 5.0)*0.55 + vnoise(q*1.7)*0.3 + vnoise(q*6.1)*0.15;
        gCov = 1.0 - 0.92*smoothstep(-0.02, 0.4, (as.z - 1.0)*0.75 + (z - 0.66)*1.5);
        // grietas finas (de ancho constante: distancia = valor / pendiente) y borde irregular
        float cv = vnoise(q*vec2(1.3, 0.8) + 3.0 + 0.3*vec2(vnoise(q*9.0), vnoise(q*9.0 + 17.0))) - 0.52, cr = abs(cv)*fw/max(fwidth(cv), 1e-4);
        gCov *= 1.0 - (1.0 - smoothstep(0.0015, 0.003 + fw, cr))*0.8*smoothstep(0.42, 0.56, z)*(1.0 - smoothstep(0.008, 0.03, fw));
        float e = vQ.y - abs(vQ.x) - vnoise(q*31.0)*0.012 - vnoise(q*8.0)*0.01*step(0.0, z - 0.45);
        gCov *= mix(smoothstep(-0.002, 0.005 + fw*0.5, e), 1.0, smoothstep(0.012, 0.03, fw));
        vec3 pc = diffuseColor.rgb*(0.8 + 0.26*vnoise(q*0.8 + 2.0))*mix(1.0, as.z, 0.22)*mix(vec3(1.0), vec3(0.78,0.765,0.74), smoothstep(0.55, 0.85, vnoise(q*vec2(2.3, 3.1))));
        diffuseColor.rgb = mix(ac, pc, gCov)*(1.0 - uWet*mix(0.45, 0.15, gCov));
        gRel = as.xy*mix(0.8, 0.45, gCov);
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal*faceDirection + (viewMatrix*vec4(gRel.x, 0.0, gRel.y, 0.0)).xyz*(1.0 - uWet*0.5)); // las franjas se ven por su cara de abajo: la normal sigue hacia arriba`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.9, 0.62, gCov), 0.3, uWet);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0,0.66,0.34)*vQ.z*vQ.z*uNight*1.5*mix(0.8, 1.2, gCov);');
  };
  m.customProgramCacheKey = () => 'marcas3';
  return m;
}

// Espigones, pantalanes y tableros de puente: tablas sobre pilotes en el Mar Menor, hormigón en el resto y asfalto en los puentes.
function slabMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xb2ada2, roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS; varying vec3 vWPos, vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix*vec4(transformed,1.)).xyz; vS = aS; vWN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vS; varying vec3 vWPos, vWN; ${NOISE} ${DETAIL_GLSL} vec3 gRel; float gRo;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        bool top = abs(vWN.y) > 0.5, madera = vColor.b < 0.6; float tipo = floor(vS.z + 0.001), half_ = (vS.z - tipo)*100.0;
        vec2 s = vS.xy; float fw = length(fwidth(s)), nr = 1.0 - smoothstep(0.02, 0.09, fw);
        vec3 h = det(top ? vWPos.xz/3.0 : vec2(s.x, vWPos.y)/3.0, 2.0); float n = vnoise(vWPos.xz*0.4 + vWPos.y);
        gRel = vec3(h.x, 0.0, h.y)*0.6; gRo = 0.9;
        vec3 conc = diffuseColor.rgb/max(vColor.rgb, vec3(0.01))*h.z*(0.82 + 0.3*n);
        vec3 col = conc;
        if (tipo > 0.5 && top) {
          if (tipo < 1.5) {
            // calzada con junta y bordillo de hormigón
            vec3 as = det2(vWPos.xz/2.5, 0.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.21)));
            float b = smoothstep(0.0, 0.02 + fw, half_ - 0.45 - abs(s.y));
            col = mix(conc*0.9, vec3(0.2,0.193,0.183)*mix(1.0, as.z, 0.75)*(0.86 + 0.28*vnoise(vWPos.xz*0.13 + 9.0)), b); gRel = mix(gRel, vec3(as.x, 0.0, as.y)*0.8, b);
          } else col *= 1.0 - 0.3*nr*(1.0 - smoothstep(0.01, 0.02 + fw, abs(fract(s.x/1.5) - 0.5)*1.5));
        } else if (madera && top) {
          // tablones atravesados, con su veta, su tono y la junta oscura
          float t = s.x/0.145, id = floor(t), j = abs(fract(t) - 0.5); float r = hsh(vec2(id, 3.0));
          vec3 g = det(vec2(s.y*0.25 + r*7.0, s.x*2.6), 2.0), g2 = det(vec2(s.y*0.8 + r*3.0, s.x*11.0), 2.0);
          col = mix(vec3(0.27,0.2,0.14), vec3(0.33,0.31,0.28), clamp(r*0.6 + n*0.6, 0.0, 1.0))*(0.8 + 0.4*r)*clamp(1.0 + ((g.z - 1.0)*2.2 + (g2.z - 1.0)*1.6)*mix(0.3, 1.0, nr), 0.3, 1.6);
          col *= 1.0 - 0.82*smoothstep(0.455, 0.475, j)*mix(0.4, 1.0, nr);
          vec2 cl = vec2(abs(j - 0.3)*0.145, abs(fract(s.y/0.9) - 0.5)*0.9); col = mix(col, vec3(0.1), (1.0 - smoothstep(0.005, 0.006 + fw, length(cl)))*nr);
          gRel = vec3(g2.y*0.4, 0.0, g2.x*0.4); gRo = 0.88;
        } else if (madera) {
          // de lado: viga de canto y pilotes; el hueco entre ellos queda en sombra
          float u = abs(vWN.x) > abs(vWN.z) ? vWPos.z : vWPos.x;
          float p = abs(fract(u/2.4) - 0.5)*2.4, pil = 1.0 - smoothstep(0.11, 0.12 + fw, p), viga = 1.0 - smoothstep(0.24, 0.25 + fw, vS.w);
          vec3 g = det(vec2(vWPos.y*0.4, u*4.0), 2.0); col = vec3(0.25,0.19,0.135)*g.z*g.z;
          col = mix(vec3(0.012,0.016,0.015), col*mix(1.0, 0.75 + 0.35*sqrt(max(0.0, 1.0 - p*p/0.0144)), pil*(1.0 - viga)), max(pil, viga));
        }
        if (!top) {
          float agua = tipo < 0.5 ? smoothstep(0.5, 0.05, vWPos.y) : 0.0; col = mix(col*(1.0 - agua*0.4), vec3(0.09,0.12,0.07), agua*0.55*step(0.02, col.r));
          col *= mix(1.0, det(vec2(s.x*0.9, vWPos.y*0.08), 2.0).z, madera ? 0.0 : 1.0);
        }
        diffuseColor.rgb = col;
      }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (abs(vWN.y) > 0.5) normal = normalize(normal + (viewMatrix*vec4(gRel, 0.0)).xyz);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRo;');
  };
  m.customProgramCacheKey = () => 'losa1';
  return m;
}

// ---------------------------------------------------------------- objetos de azotea
const roofMaterial = () => pieceMaterial({ key: 'azotea', dirt: 0.35, dirtTop: 0.5, dust: 0.3, extra: `
      if (mk == ${K.pintura} && vOP.z > 1.5 && vOP.y < 2.05) c *= 1.0 - 0.45*ln(fract(vOP.y*11.0) - 0.5, 0.12, fw*11.0)*near*step(1.1, vOP.y); // lamas de la puerta` });
// de una malla de piezas repetidas deja solo las que están a menos de D metros
// Deja solo los ejemplares a menos de D metros. Con `S`, los que dan sombra (a menos de S) van los primeros y el pase de sombras dibuja solo esos
function recorta(o, x, z, D, S = 0) {
  const A = o.userData.todas ||= { m: o.instanceMatrix.array.slice(), c: o.instanceColor?.array.slice(), n: o.count }, M = o.instanceMatrix.array, C = o.instanceColor?.array; let k = 0;
  for (let pase = S ? 0 : 1; pase < 2; pase++) { for (let i = 0; i < A.n; i++) {
    const a = i * 16, dx = A.m[a + 12] - x, dz = A.m[a + 14] - z, d2 = dx * dx + dz * dz; if (d2 > D * D || (S && (d2 < S * S) !== !pase)) continue;
    for (let q = 0; q < 16; q++) M[k * 16 + q] = A.m[a + q]; if (C) for (let q = 0; q < 3; q++) C[k * 3 + q] = A.c[i * 3 + q]; k++;
  } if (!pase) o.userData.conSombra = k; }
  if (S && !o.userData.sombraCerca) { o.userData.sombraCerca = true; o.onBeforeShadow = () => { o.userData.n = o.count; o.count = Math.min(o.count, o.userData.conSombra); }; o.onAfterShadow = () => { o.count = o.userData.n; }; }
  o.count = k; o.instanceMatrix.needsUpdate = true; if (C) o.instanceColor.needsUpdate = true;
}

function makeRoofGeos() {
  const P = Math.PI, G_ = 0x8a8e90;
  // 0) casetón de escalera (color de la fachada por instancia): puerta con marco, forjado volado y tubo de ventilación
  const cas = join([
    piece(box(2.6, 2.4, 3.0, 0, 1.2, 0, 'tb'), 0xffffff, K.enlucido), piece(box(2.86, 0.16, 3.26, 0, 2.48, 0), 0xb9b3a8, K.hormigon),
    piece(box(1.06, 2.08, 0.05, 0.6, 1.04, 1.52, 'kb'), 0x9c968a, K.hormigon), piece(box(0.88, 1.98, 0.03, 0.6, 0.99, 1.55, 'krltb'), 0x5a6468, K.pintura),
    piece(rev([[0.07, 2.56], [0.07, 3.1], [0, 3.14]], 5, -0.8, -0.9), 0xa9a49a, K.plastico),
  ]);
  // 1) depósito de agua de polietileno sobre bancada, con tapa y bajante
  const tank = join([
    piece(rev([[0.53, 0.3], [0.56, 0.36], [0.56, 1.14], [0.24, 1.36]], 8), 0xbfc0b8, K.nervado), piece(rev([[0.24, 1.34], [0.24, 1.42], [0, 1.45]], 5), 0x34474f, K.plastico),
    piece(box(1.1, 0.3, 1.1, 0, 0.15, 0, 'b'), 0x9a968c, K.hormigon),
  ]);
  // 2) aire acondicionado: carcasa sobre dos perfiles, rejilla con ventilador y tubos
  const ac = join([
    piece(box(0.9, 0.62, 0.34, 0, 0.36, 0, 'b'), 0xc4c3b9, K.pintura, 0.5, 0.05), piece(new THREE.CircleGeometry(0.245, 8).translate(-0.15, 0.36, 0.174), 0x4a4d50, K.rejilla),
    ...[-0.3, 0.3].map(x => piece(box(0.05, 0.05, 0.46, x, 0.025, 0, 'bk'), G_, K.galva)),
  ]);
  // 3) antena de televisión con su mástil, y parabólica con el brazo del receptor
  const dish = (inv) => { const g = rev([[0.34, 0.09], [0.0, 0.0]], 8), n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(-p.getX(i), 0.9, -p.getZ(i)).normalize(); if (inv) v.negate(); n.setXYZ(i, v.x, v.y, v.z); }
    if (inv) for (let i = 0; i < p.count; i += 3) { const a = new THREE.Vector3().fromBufferAttribute(p, i), b = new THREE.Vector3().fromBufferAttribute(p, i + 1); p.setXYZ(i, b.x, b.y - 0.006, b.z); p.setXYZ(i + 1, a.x, a.y - 0.006, a.z); }
    return piece(g.rotateX(P / 2 - 0.5).translate(0, 1.6, 0.09), 0xb9bab4, K.pintura, 0.5, 0.1); };
  const ant = join([
    piece(rev([[0.028, 0], [0.024, 3.2], [0, 3.21]], 5), G_, K.galva), piece(bar([-0.6, 2.95, 0], [0.65, 2.95, 0], 0.025, 0.025), G_, K.galva),
    ...[-0.5, -0.24, 0, 0.22, 0.42].map((x, i) => piece(bar([x, 2.95, -0.3 + i * 0.03], [x, 2.95, 0.3 - i * 0.03], 0.014, 0.014), 0xa4a8a9, K.galva)),
    dish(false), dish(true), piece(bar([0, 1.33, 0.12], [0, 1.47, 0.55], 0.02, 0.02), G_, K.galva), piece(box(0.06, 0.06, 0.1, 0, 1.5, 0.55, 'b'), 0x6b6e6c, K.plastico),
  ]);
  // 4) termo solar: captador con marco de aluminio, soporte y depósito horizontal
  const sol = join([
    piece(box(1.06, 0.07, 2.06, 0, 0.74, 0, 'tb').rotateX(-0.6), 0x9fa3a5, K.galva), piece(box(0.98, 0.02, 1.98, 0, 0.768, 0, 'rlbfk').rotateX(-0.6), 0x16202f, K.vidrio), piece(box(1.06, 0.02, 2.06, 0, 0.765, 0, 'rlbfk').rotateX(-0.6), 0x9fa3a5, K.galva),
    piece(rev([[0.0, -0.56], [0.24, -0.53], [0.24, 0.53], [0, 0.56]], 7).rotateZ(P / 2).translate(0, 1.27, -0.72), 0xc9c9c2, K.pintura, 0.4, 0.1),
    ...[-0.45, 0.45].map(x => piece(bar([x, 0, -0.75], [x, 1.1, -0.75], 0.04, 0.04), G_, K.galva)),
  ]);
  // 5) tendedero: dos postes, tres cuerdas y la colada
  const ropa = [[-1.05, 0, 0.62, 0.8, 0xe4e2da], [-0.3, 0, 0.5, 0.62, 0x5f7389], [0.45, 0, 0.7, 0.9, 0xd9d3c4], [-0.75, 1, 0.42, 0.55, 0x9a4f46], [0.15, 1, 0.95, 1.05, 0xeceae4], [-0.1, 2, 0.45, 0.6, 0x3d4650], [0.75, 2, 0.5, 0.7, 0xc9b98f]];
  const ten = join([
    ...[-1.6, 1.6].flatMap(x => [piece(bar([x, 0, 0], [x, 1.85, 0], 0.045, 0.045), G_, K.galva), piece(bar([x, 1.82, -0.6], [x, 1.82, 0.6], 0.035, 0.035), G_, K.galva)]),
    ...[-0.55, 0, 0.55].map(z => piece(bar([-1.6, 1.84, z], [1.6, 1.8, z], 0.008, 0.008), 0xd8d8d0, K.plastico)),
    ...ropa.map(([x, l, w, h, c]) => piece(box(w, h, 0.012, x, 1.81 - h / 2, (l - 1) * 0.55), c, K.tela)),
  ]);
  // 6) chimenea de obra con su caperuza, y claraboya baja al lado
  const chi = join([
    piece(box(0.5, 1.25, 0.5, 0, 0.62, 0, 'b'), 0xddd6c8, K.enlucido), piece(box(0.64, 0.07, 0.64, 0, 1.5, 0), 0xa9a298, K.hormigon),
    ...[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => piece(box(0.08, 0.24, 0.08, x, 1.36, z, 'tb'), 0xddd6c8, K.enlucido)),
  ]);
  return [cas, tank, ac, ant, sol, ten, chi];
}

// ---------------------------------------------------------------- gente de playa: cuerpo en piel (color por instancia), bañador y pelo
const beachMaterials = () => ({
  skin: pieceMaterial({ key: 'playa', dirt: 0, dust: 0, extra: `
      if (mk == ${K.tela}) c = (vI.z < 0.25 ? vec3(0.05,0.08,0.17) : vI.z < 0.5 ? vec3(0.32,0.06,0.06) : vI.z < 0.75 ? vec3(0.03) : vec3(0.08,0.2,0.2))*g2.z;` }),
  towel: pieceMaterial({ key: 'toalla', dirt: 0, dust: 0.1, polygonOffset: true, polygonOffsetFactor: -1, extra: `
      { float b = abs(vOP.z - 0.1); c = mix(c, vec3(0.6,0.58,0.53), max(step(0.72, b)*step(b, 0.8), step(0.84, b)*step(b, 0.87)) + (vI.z > 0.5 ? step(0.5, fract(vOP.x*4.0))*step(b, 0.68) : 0.0)); }` }),
});
function beachPeopleGeos() {
  const S = 0xffffff, HAIR = 0x2a1c12;
  const head = (y) => [piece(new THREE.SphereGeometry(0.1, 9, 7).scale(0.86, 1.12, 0.95).translate(0, y, 0.01), S, K.plastico, 0.6), piece(new THREE.SphereGeometry(0.107, 9, 4, 0, Math.PI * 2, 0, 1.75).rotateX(-0.45).scale(0.9, 1.1, 1).translate(0, y + 0.012, -0.004), HAIR, K.plastico, 0.85)];
  const body = () => {
    const parts = [
      piece(rev([[0.145, 0.8], [0.15, 0.88], [0.122, 1.04], [0.155, 1.24], [0.165, 1.33], [0.06, 1.4], [0.052, 1.46]], 9, 0, 0, true).scale(1, 1, 0.68), S, K.plastico, 0.6),
      piece(rev([[0.16, 0.7], [0.163, 0.82], [0.152, 0.92]], 9, 0, 0, true).scale(1.02, 1, 0.74), S, K.tela),
    ];
    for (const s of [-1, 1]) {
      parts.push(piece(rev([[0.036, 0.05], [0.055, 0.32], [0.05, 0.45], [0.078, 0.78]], 6, s * 0.082, 0, true), S, K.plastico, 0.6), piece(box(0.07, 0.055, 0.16, s * 0.085, 0.028, 0.03, 'b'), S, K.plastico, 0.6));
      parts.push(piece(rev([[0.0, 0], [0.032, 0.06], [0.036, 0.3], [0.045, 0.6], [0, 0.63]], 5, 0, 0, true).rotateZ(s * 0.16).translate(s * 0.28, 0.72, 0), S, K.plastico, 0.6));
    }
    return parts;
  };
  const standing = join([...body(), ...head(1.53)]);
  const lying = standing.clone().rotateY(Math.PI).rotateX(Math.PI / 2).translate(0, 0.12, -0.7);
  const towel = piece(new THREE.PlaneGeometry(0.95, 1.9).rotateX(-Math.PI / 2).translate(0, 0.01, 0.1), S, K.tela);
  const swim = join([...head(0.12), piece(rev([[0.0, -0.16], [0.16, -0.1], [0.17, -0.03], [0.06, 0.03]], 9, 0, 0, true).scale(1.25, 1, 0.75), S, K.plastico, 0.35)]);
  return { lying, towel, standing, swim };
}

// ---------------------------------------------------------------- utilidades geométricas
function pathPoly(ctx, p) { ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.closePath(); }
function pathLine(ctx, p) { ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); }
function longAxis(p) {
  let best = 0, ang = 0;
  for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = dx * dx + dz * dz; if (L > best) { best = L; ang = Math.atan2(dz, dx); } }
  return ang;
}
function hashPts(p) { return Math.abs(Math.floor(p[0] * 7.31 + p[1] * 3.17)) | 0; }
export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  let t = L2 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0; t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - ax - dx * t, pz - az - dz * t), t };
}
export function pointInPoly(x, z, p) {
  let inside = false;
  for (let i = 0, j = p.length / 2 - 1; i < p.length / 2; j = i++) {
    const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}
function deckHeightAt(dk, x, z) {
  if (dk.kind === 'pier') return pointInPoly(x, z, dk.poly) ? dk.top : null;
  const p = dk.p;
  let best = null, bd = dk.w / 2 + 0.3;
  for (let i = 0; i < p.length / 2 - 1; i++) {
    const r = segDist(x, z, p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3]);
    if (r.d < bd) { bd = r.d; best = dk.hs[i] + (dk.hs[i + 1] - dk.hs[i]) * r.t; }
  }
  return best;
}
