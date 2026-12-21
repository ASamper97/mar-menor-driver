// Gestor del mundo por trozos: terreno pintado, edificios, marcas viales, árboles, farolas, agua y puentes.
import * as THREE from 'three';
import { CHUNK, DRIVABLE } from './data.js';
import { groundMaterial, buildingMaterial, waterMaterial, NOISE } from './materials.js';
import { makeTreeGeos, treeMaterial } from './trees.js';
import { buildingFamily, FAM_WALLS } from './territory.js';
import { TerritoryProps } from './territoryprops.js';
import { makeLampGeos, makeWindmill, makeLighthouse, makeFaroCaboPalos, makeSailboat, makeMotorboat, makeParasolGeo } from './props.js';
import { G, mulberry } from './sky.js';
import { StreetProps } from './streetprops.js';
import { ParkedCars, cullParked } from './parked.js';
import { buildSeafront } from './seafront.js';
import { buildMonuments } from './monuments.js';
import { buildLandmarks } from './landmarks.js';
import { PropPool } from './proppool.js';
import { mergeStatic, mergeClusters } from './staticmerge.js';
import { buildLocalKit } from './localkit.js';
import { buildPlazas, updatePlazas } from './plazas.js';
import { updateNightLight } from './nightlight.js';
import { sidewalksGen, sidewalkMaterials, onSidewalk, CURB } from './sidewalks.js';
import { PBR, PBR_GLSL } from './pbr.js';
import { KIT, KitNear } from './kit.js';
import { PALMS } from './vegkit.js';
import { Signage } from './signage.js';
import { Quays } from './harbour.js';
import { Marina } from './marina.js';
import { FacadeKit } from './facades.js';
import { Scatter } from './scatter.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
// perfilado opcional (globalThis.__mmdProf = (etiqueta, ms) => …): cronometra cada paso de un trabajo por partes
// array tipado que crece por duplicación, con push(...) y length como un Array
class TBuf {
  constructor(T, n = 1 << 14) { this.T = T; this.a = new T(n); this.length = 0; }
  push() {
    const k = arguments.length;
    if (this.length + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.length + k)); b.set(this.a); this.a = b; }
    for (let i = 0; i < k; i++) this.a[this.length++] = arguments[i];
    return this.length;
  }
  out() { return this.a.slice(0, this.length); }
}
const profNext = (job, tag) => { const PR = globalThis.__mmdProf; if (!PR) return job.next(); const t = performance.now(); const r = job.next(); PR(tag, performance.now() - t); return r; };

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

const WALL_PALETTES = {
  house: ['#f3f0e7', '#f1eadb', '#ece0c6', '#e8d0a0', '#e2ad8e', '#efe0a8', '#f6f4ee', '#dcd3c3', '#cfdde3', '#e9c9b4'],
  apartments: ['#e9dfcc', '#dcc7a5', '#c99f7e', '#e7e2d9', '#b98c6e', '#d8ad74', '#efe9dc', '#cfc3ad', '#e3cdb0'],
  tower: ['#f2efe7', '#e6dfcf', '#cfd8dc', '#e8d9bc', '#dcc4a6', '#ece8de', '#c9b49a'],
  industrial: ['#a9adb1', '#c3c6c8', '#d7d5cf', '#9fa79f'],
  civic: ['#e4d7be', '#d8c7a6', '#ece5d5'],
  church: ['#d9ccb0'],
};

export class World {
  constructor(data, scene, renderer, quality) {
    this.d = data; this.scene = scene; this.renderer = renderer; this.q = quality;
    this.T = data.terrain;
    this.chunks = new Map();
    this.queue = [];
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();
    this.bmat = buildingMaterial();
    this.treeGeos = makeTreeGeos(); this.treeMat = treeMaterial();
    this.lampGeos = makeLampGeos();
    KIT.near = new KitNear(scene);
    this.street = new StreetProps();
    this.signage = new Signage(data.signage, data, CHUNK);
    this.street.skipDir = !!data.signage?.dirs;
    this.tprops = new TerritoryProps(data.territory, data);
    this.quays = new Quays(data.quays, data, CHUNK, data.slipways);
    this.marina = new Marina(data, data.terrain, data.quays, CHUNK);
    this.facades = new FacadeKit(scene, data.terrain, data.raw.buildingKinds, quality);
    this.scatter = new Scatter(scene, data, quality);
    this.parked = new ParkedCars();
    this.propPool = new PropPool(scene);
    this.lampMetal = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.5, metalness: 0.6 });
    this.lampHead = new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0xffc27a, emissiveIntensity: 0, roughness: 0.4 });
    this.markMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
    this.slabMat = new THREE.MeshStandardMaterial({ color: 0xb2ada2, roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 1, flatShading: true });
    this.pondMats = {
      water: new THREE.MeshStandardMaterial({ color: 0x3f6f73, roughness: 0.06, metalness: 0.2, side: THREE.DoubleSide }),
      saltpond: new THREE.MeshStandardMaterial({ color: 0xd69c9e, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide }),
      pool: new THREE.MeshStandardMaterial({ color: 0x3bc3d6, roughness: 0.04, metalness: 0.1, emissive: 0x0a3f48, emissiveIntensity: 0.4, side: THREE.DoubleSide }),
    };
    this.paraGeo = makeParasolGeo();
    this.beachMats = { skin: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), towel: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }) };
    this.paraMats = [new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }), new THREE.MeshStandardMaterial({ vertexColors: false, color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide })];
    this.decks = []; // puentes y pantalanes por los que se puede circular
    this.deckGrid = new Map();
    this.buildDecks();
    this.buildWater();
    this.buildFar();
    this.buildLandmarks();
    this.center = new THREE.Vector3();
    this.orthoSet = new Set(data.ortho ? data.ortho.list : []);
    this.orthoCache = new Map();
  }

  // ---------------------------------------------------------------- ortofoto PNOA por atlas de 4 km
  orthoFor(i, j) {
    const o = this.d.ortho; if (!o) return null;
    const ai = Math.floor(i / o.per), aj = Math.floor(j / o.per), key = `${ai}_${aj}`;
    if (!this.orthoSet.has(key)) return null;
    let e = this.orthoCache.get(key);
    if (!e) {
      e = { key, img: null, used: performance.now() };
      this.orthoCache.set(key, e);
      fetch(this.d.base + `data/ortho/${key}.jpg`).then(r => r.blob()).then(b => createImageBitmap(b)).then(bm => orthoFilter(bm)).then(([bm, filtered, small, S]) => { e.img = bm; e.filtered = filtered; e.small = small; e.smallS = S; this.orthoReady = true; }).catch(() => { this.orthoSet.delete(key); });
      if (this.orthoCache.size > 9) {
        let old = null; for (const v of this.orthoCache.values()) if (v.img && v !== e && (!old || v.used < old.used)) old = v;
        if (old) { old.img.close?.(); this.orthoCache.delete(old.key); }
      }
    }
    e.used = performance.now();
    return { key, img: e.img, filtered: e.filtered, small: e.small, smallS: e.smallS, sx: (i % o.per) * o.res, sy: (j % o.per) * o.res, res: o.res };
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
    this.estacioProfile();
    for (const a of this.d.areas) {
      if (a.cls !== 'pier') continue;
      this.addDeck({ poly: a.p, top: 0, kind: 'pier', bbox: a.bbox });
    }
  }
  // Puente del Estacio: gálibo real de 7 m sobre el mar (mangawik.com, allyouneedinmurcia.com, foros náuticos), así que
  // el tablero queda a unos 8 m y las calzadas suben a él por rampas del 5,5 % (los vanos de acceso y los terraplenes);
  // antes era un tablero genérico de 3 m. Afecta a la calzada, al carril bici y a la acera, que cruzan juntos.
  estacioProfile() {
    const T = this.T, TOP = 8.0, SLOPE = 0.055, LAND = 5, near = (x, z, a, b) => Math.hypot(x - a, z - b) < 1.5;
    const bridges = this.decks.filter(dk => dk.kind === 'bridge' && Math.hypot(dk.p[0] - 10685, dk.p[1] + 4621) < 60);
    if (!bridges.length) return;
    this.estacio = { bridges, ramps: [] };
    for (const dk of bridges) {
      dk.hs = dk.hs.map((_, i) => TOP + 0.15 * Math.sin(Math.PI * i / (dk.hs.length - 1)));
      dk.estacio = true;
      const n = dk.p.length / 2;
      for (const [ex, ez] of [[dk.p[0], dk.p[1]], [dk.p[n * 2 - 2], dk.p[n * 2 - 1]]]) {
        const r = this.d.roads.find(r => !r.bridge && r.kind === dk.road.kind && (near(r.p[0], r.p[1], ex, ez) || near(r.p[r.p.length - 2], r.p[r.p.length - 1], ex, ez)))
          || this.d.roads.find(r => !r.bridge && (DRIVABLE.has(r.kind) || /footway|cycleway|pedestrian/.test(r.kind)) && (near(r.p[0], r.p[1], ex, ez) || near(r.p[r.p.length - 2], r.p[r.p.length - 1], ex, ez)));
        if (!r) continue;
        let pts = []; for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i], r.p[i + 1]]);
        if (!near(pts[0][0], pts[0][1], ex, ez)) pts.reverse();
        const p = [], hs = []; let d = 0;
        for (let i = 0; i < pts.length; i++) {
          const d0 = d;
          if (i) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          // rellano de 5 m a la altura del tablero: la losa del puente sobresale unos metros de su eje y, sin él, la
          // rampa empezaba 28 cm por debajo (escalón medido al cruzar a 50 km/h)
          if (i && d0 < LAND && d > LAND) { const t = (LAND - d0) / (d - d0); p.push(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t); hs.push(TOP); }
          const g = Math.max(T.heightAt(pts[i][0], pts[i][1]), 0.6), h = TOP - Math.max(0, d - LAND) * SLOPE;
          if (h <= g + 0.05) {                                 // corta en el punto exacto en que la rampa llega al suelo
            if (i) { const [px, pz] = pts[i - 1], dd = Math.hypot(pts[i][0] - px, pts[i][1] - pz) || 1, h0 = hs[hs.length - 1], t = Math.min(1, Math.max(0, (h0 - g) / (SLOPE * dd)));
              p.push(px + (pts[i][0] - px) * t, pz + (pts[i][1] - pz) * t); hs.push(g); }
            break;
          }
          p.push(pts[i][0], pts[i][1]); hs.push(h);
        }
        if (p.length >= 4) { const rk = { p, hs, w: r.width + 1.2, kind: 'bridge', road: r, ramp: true, estacio: true }; this.addDeck(rk); this.estacio.ramps.push(rk); }
      }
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
    const data = T.coast; // el mismo búfer que usa Terrain (data.js), sin copia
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

  // terreno lejano de toda la región, a 100 m, con colores por cota. En teselas de 3,2 km para que la
  // cámara descarte las que no ve; las que quedan enteras bajo el agua no se crean.
  buildFar() {
    const T = this.T, d = this.d, S = 100, TILE = 64; // teselas de 6,4 km: ~4 veces menos llamadas de dibujo que con 3,2 km (91 → ~25 vistas desde el puerto)
    const nx = Math.ceil((d.X1 - d.X0) / S), nz = Math.ceil((d.Z1 - d.Z0) / S);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    // cerca de la cámara ya están los trozos detallados: allí no se dibuja (a 100 m de paso la malla lejana
    // sobresalía del relieve real en las laderas, como la explanada beige junto al faro de Cabo de Palos)
    const hole = { value: Math.min(this.q.radius * CHUNK, this.q.far) - 450 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uCamPos = G.uCamPos; sh.uniforms.uFarHole = hole;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFarW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFarW = (modelMatrix * vec4(transformed, 1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFarW; uniform vec3 uCamPos; uniform float uFarHole;').replace('void main() {', 'void main() {\n  if (length(vFarW - uCamPos.xz) < uFarHole) discard;');
    };
    mat.customProgramCacheKey = () => 'farterrain1';
    this.far = new THREE.Group(); this.far.layers.enable(2);
    const c = new THREE.Color();
    for (let tj = 0; tj < nz; tj += TILE) for (let ti = 0; ti < nx; ti += TILE) {
      const cx = Math.min(TILE, nx - ti), cz = Math.min(TILE, nz - tj);
      const g = new THREE.PlaneGeometry(cx * S, cz * S, cx, cz).rotateX(-Math.PI / 2);
      g.translate(d.X0 + (ti + cx / 2) * S, 0, d.Z0 + (tj + cz / 2) * S);
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      let land = false;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const h = T.heightAt(x, z); if (h > -0.5) land = true;
        pos.setY(i, h - 2.0);
        if (h > 60) c.set('#8b8169'); else if (h > 15) c.set('#9b8b66'); else c.set('#a39070');
        c.offsetHSL(0, 0, (Math.sin(x * 0.01) * Math.cos(z * 0.013)) * 0.03);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      if (!land) { g.dispose(); continue; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = false; m.layers.enable(2);
      this.far.add(m);
    }
    this.scene.add(this.far);
  }

  buildLandmarks() {
    this.windmills = []; this.lighthouses = []; this.boats = [];
    this.monuments = buildMonuments(this, this.scene);
    // optimización 3: piezas fijas fundidas por material (ver staticmerge.js)
    this.landmarks = this.q.mergeStatic === false ? buildLandmarks(this, this.scene) : mergeClusters(buildLandmarks(this, this.scene), this.scene);
    // kit de identidad local: fuentes, banderas de los ayuntamientos, C-101, Torre Llagostera (data/localkit.json)
    this.localkit = buildLocalKit(this, this.scene);
    // cierre de la fase 3: pavimentos, ficus, estatuas, Zoco y boyas del Estacio (data/plazas.json)
    this.plazas = buildPlazas(this, this.scene);
    for (const m of this.monuments) m.layers.enable(2);
    for (const [x, z, name] of this.d.windmills) {
      // salineros: los de San Pedro y el de La Manga etiquetado «Molino Salinero» en OpenStreetMap; el resto, harineros
      const salt = /quint|calcetera|salinero/i.test(name || '');
      const m = makeWindmill(salt ? 'salinero' : 'harinero', Math.abs(Math.round(x * 7 + z))); m.position.set(x, this.T.heightAt(x, z) - 0.3, z); m.rotation.y = (x * 13 + z) % 6.28;
      if (this.q.mergeStatic !== false) mergeStatic(m, [m.userData.rotor]);
      m.userData.name = name; this.scene.add(m); this.windmills.push(m);
    }
    for (const [x, z, name, h] of this.d.lighthouses) {
      const H = /palos/i.test(name) ? 46 : Math.max(14, Math.min(h || 18, 40));
      const real = /cabo de palos/i.test(name);
      // el modelo propio sustituye a los edificios genéricos que ocupan su sitio
      if (real) for (const b of this.d.buildings) { const cx = (b.bbox[0] + b.bbox[2]) / 2, cz = (b.bbox[1] + b.bbox[3]) / 2; if (Math.hypot(cx - x, cz - z) < 17) b.hidden = true; }
      const m = real ? makeFaroCaboPalos() : makeLighthouse(H); m.position.set(x, this.T.heightAt(x, z), z); m.userData.name = name;
      if (this.q.mergeStatic !== false) mergeStatic(m, [m.userData.pivot, m.userData.lantern]);
      m.traverse(o => o.layers.enable(2));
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
    KIT.near?.update(camPos);
    this.center.copy(camPos);
    const d = this.d;
    // coches aparcados: solo los trozos cercanos (son muchos)
    const pd = this.q.parkDist || 320;
    this._pc = (this._pc || 0) + 1;
    const moved = !this._pcPos || Math.hypot(camPos.x - this._pcPos.x, camPos.z - this._pcPos.z) > 15;
    for (const c of this.chunks.values()) if (c.parkedMeshes) {
      const dx = Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), dz = Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK);
      const vis = Math.hypot(dx, dz) < pd, sh = Math.hypot(dx, dz) < 60;
      for (const m of c.parkedMeshes) {
        m.visible = vis; m.castShadow = sh && !m.userData.blob;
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
    // fase 3: el mobiliario urbano, los carteles y los rótulos de los trozos cuyo borde queda a más de 260 m no se
    // dibujan (a esa distancia ocupan menos de un píxel o dos): en Cartagena eran decenas de llamadas por trozo lejano
    const pd2 = this.q.propDist || 260;
    for (const c of this.chunks.values()) {
      const dx = Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), dz = Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK), v = Math.hypot(dx, dz) < pd2;
      const vo = Math.hypot(dx, dz) < 170;
      if (c._orchVis !== vo) { c._orchVis = vo; for (const o of c.objs) { if (o.userData.orchNear) o.visible = vo; else if (o.userData.orchFar) o.visible = !vo; } }
      if (c._propVis === v) continue; c._propVis = v;
      for (const o of c.objs) if (o.userData.smallProp && !o.userData.poolable) o.visible = v;
    }
    // optimización 1: las mallas instanciadas del mobiliario de los trozos visibles, juntas por geometría y material
    if (this.q.propPool !== false) this.propPool.update(this.chunks.values(), (c) => c._propVis); else this.propPool.disable(this.chunks.values());
    const rd = this.q.roofDist || 260;
    for (const c of this.chunks.values()) {
      const dx = Math.max(c.x0 - camPos.x, 0, camPos.x - c.x0 - CHUNK), dz = Math.max(c.z0 - camPos.z, 0, camPos.z - c.z0 - CHUNK), v = Math.hypot(dx, dz) < rd;
      if (c._roofVis === v) continue; c._roofVis = v;
      for (const o of c.objs) if (o.userData.roofProp) o.visible = v;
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
    const t0 = performance.now();
    let built = 0;
    for (const w of jobs) {
      if (built > 0 && performance.now() - t0 > budgetMs) break;
      const k = this.d.key(w.i, w.j);
      const old = this.chunks.get(k);
      if (w.refresh && old) { this.repaint(old); built++; continue; }
      const c = this.buildChunk(w.i, w.j, w.lod, old);
      if (old) this.disposeChunk(old, c);
      this.chunks.set(k, c);
      built++;
    }
    this.pending = jobs.length - built;
    // tareas diferidas de los trozos cercanos, de la más cercana a la más lejana
    const withTasks = [...this.chunks.values()].filter(c => c.tasks && c.tasks.length && !c.disposed);
    if (withTasks.length) {
      withTasks.sort((a, b) => Math.hypot(a.x0 + CHUNK / 2 - camPos.x, a.z0 + CHUNK / 2 - camPos.z) - Math.hypot(b.x0 + CHUNK / 2 - camPos.x, b.z0 + CHUNK / 2 - camPos.z));
      let ran = built > 0 ? 1 : 0; // si ya se ha construido un trozo en este fotograma, las tareas respetan el presupuesto
      for (const c of withTasks) {
        while (c.tasks.length && (ran === 0 || performance.now() - t0 < budgetMs)) { c.tasks.shift()(); ran++; }
        if (performance.now() - t0 >= budgetMs) break;
      }
      this.pending += withTasks.reduce((a, c) => a + c.tasks.length, 0);
    }
    this.facades.update(camPos, this.chunks.values());
    this.scatter.update(camPos, this.chunks.values());
    // el agua y el terreno lejano siguen a la cámara
    this.water.position.set(Math.round(camPos.x / 100) * 100, 0, Math.round(camPos.z / 100) * 100);
    // animaciones de elementos singulares
    const t = G.uTime.value;
    const cx = camPos.x, cz = camPos.z, near = (o, r) => Math.abs(o.position.x - cx) < r && Math.abs(o.position.z - cz) < r;
    for (const m of this.windmills) { m.visible = near(m, 2600); if (m.visible) m.userData.rotor.rotation.z = t * 0.6; }
    for (const m of this.lighthouses) m.visible = near(m, 7000) || G.uNight.value > 0.3;
    for (const m of this.landmarks) m.visible = near(m, 2000);
    for (const m of this.localkit || []) m.visible = near(m, 1500);
    for (const m of this.plazas || []) { const c = m.userData.center; m.visible = c ? Math.abs(c[0] - cx) < 1500 && Math.abs(c[1] - cz) < 1500 : near(m, m.userData.buoyLight ? 3000 : 1500); }
    if (this.plazas) updatePlazas(this.plazas, t);
    updateNightLight(this.d, cx, cz);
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
    // bañistas: ocupación según la hora (vacía de noche y a primera hora, llena a mediodía) y nada más allá
    // de 200–320 m, donde apenas ocupan un píxel
    if (day !== this._beachDay || this._bt % 30 === 0) {
      this._beachDay = day;
      const h = window.__game?.sky.hour ?? 12;
      const occ = !day ? 0 : h < 8 ? 0.05 : h < 11 ? 0.2 + (h - 8) * 0.25 : h < 18 ? 1 : h < 21 ? 1 - (h - 18) * 0.27 : 0.05;
      for (const c of this.chunks.values()) for (const o of c.objs) if (o.userData.beach) {
        const sp = o.boundingSphere, dd = sp ? Math.hypot(sp.center.x - camPos.x, sp.center.z - camPos.z) - sp.radius : 0;
        o.count = Math.round((o.userData.full || 0) * occ);
        o.visible = day && o.count > 0 && dd < o.userData.far;
      }
    }
  }

  // vuelve a pintar el suelo de un trozo (cuando llega su ortofoto) sin rehacer la geometría
  repaint(c) {
    const res = c.lod === 0 ? this.q.texNear : c.lod === 1 ? 256 : 96;
    const { albedo, mask, maskData } = this.paint(c.i, c.j, res, c.lod);
    c.waitOrtho = this._lastOrthoWait; c.maskData = maskData; c.maskRes = res >> 1;
    if (!c.tmesh || c.tjob) return;
    const m = c.tmesh.material;
    const ta = new THREE.CanvasTexture(albedo); ta.colorSpace = THREE.SRGBColorSpace; ta.anisotropy = this.maxAniso;
    const tm = new THREE.CanvasTexture(mask);
    m.map.dispose(); m.userData.mask.value.dispose();
    m.map = ta; m.userData.mask.value = tm; m.needsUpdate = true;
  }

  disposeChunk(c, keep) {
    c.disposed = true; c.tasks = null;
    if (c.kit) { c.kit = null; this.facades.dirty = true; }
    if (c.scatter) { c.scatter = null; this.scatter.dirty = true; }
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
    const add = (o) => { this.scene.add(o); c.objs.push(o); if (o.userData.orchFar || o.userData.orchNear) c._orchVis = undefined; return o; };
    // mobiliario, carteles y rótulos: objetos pequeños que se ocultan en los trozos lejanos (ver update)
    const addSmall = (o) => { o.userData.smallProp = true; c._propVis = undefined; return add(o); };
    // terreno: pintado, texturas y malla. Al cambiar de nivel de detalle se hace por partes en los fotogramas
    // siguientes (pintar un trozo cerca de 20–50 ms y su malla 10–20 ms) mientras sigue a la vista el anterior
    const res = lod === 0 ? this.q.texNear : lod === 1 ? 256 : 96;
    const seg = lod === 0 ? 64 : lod === 1 ? 24 : 10;
    const self = this;
    const tgen = function* () {
      const { albedo, mask, maskData } = yield* self.paintGen(i, j, res, lod);
      c.waitOrtho = self._lastOrthoWait;
      const ta = new THREE.CanvasTexture(albedo); ta.colorSpace = THREE.SRGBColorSpace; ta.anisotropy = self.maxAniso; ta.wrapS = ta.wrapT = THREE.ClampToEdgeWrapping;
      const tm = new THREE.CanvasTexture(mask); tm.wrapS = tm.wrapT = THREE.ClampToEdgeWrapping;
      const geo = yield* self.terrainGen(x0, z0, seg);
      return { ta, tm, maskData, geo };
    };
    const finishTerrain = ({ ta, tm, maskData, geo }) => {
      c.maskData = maskData; c.maskRes = res >> 1;
      const tmesh = add(new THREE.Mesh(geo, groundMaterial(ta, tm)));
      tmesh.userData.ownMat = true; tmesh.receiveShadow = true; tmesh.layers.enable(1); tmesh.layers.enable(2);
      c.tmesh = tmesh;
    };
    if (old && old.tmesh) {
      // si el trozo anterior aún no había terminado su terreno, se sigue viendo el de antes y su trabajo se abandona
      const oldT = old.tmesh; c.shared.push(oldT); c.objs.push(oldT); c.tmesh = oldT; c.maskData = old.maskData; c.maskRes = old.maskRes;
      const job = tgen();
      c.tjob = () => {
        if (c.disposed) return;
        const t0 = performance.now(); let r;
        while (!(r = profNext(job, 'terreno')).done) if (performance.now() - t0 > 3) { c.tasks.unshift(c.tjob); return; }
        const t1 = performance.now();
        this.scene.remove(oldT); oldT.geometry.dispose(); oldT.material.map?.dispose(); oldT.material.userData.mask?.value?.dispose(); oldT.material.dispose();
        c.objs.splice(c.objs.indexOf(oldT), 1); c.shared.splice(c.shared.indexOf(oldT), 1);
        finishTerrain(r.value); c.tjob = null;
        globalThis.__mmdProf?.('terreno: cierre', performance.now() - t1);
      };
    } else { const it = tgen(); let r; while (!(r = it.next()).done); finishTerrain(r.value); }
    // edificios (se reutilizan entre niveles 0 y 1)
    if (lod <= 1 || this.q.farBuildings) {
      if (old && old.bmesh && (old.lod <= 1) === (lod <= 1)) { c.bmesh = old.bmesh; c.shared.push(old.bmesh); c.objs.push(old.bmesh); }
      else {
        // la malla nueva se construye por partes; mientras tanto sigue a la vista la del nivel anterior
        const job = this.buildingsGen(d.buildingsBy[k], lod >= 2);
        let oldB = null;
        if (old && old.bmesh) { oldB = old.bmesh; c.shared.push(oldB); c.objs.push(oldB); }
        c.bjob = () => {
          if (c.disposed) return;
          const t0 = performance.now(); let r;
          while (!(r = profNext(job, 'edificios')).done) if (performance.now() - t0 > 3) { c.tasks.unshift(c.bjob); return; }
          if (oldB) { this.scene.remove(oldB); oldB.geometry.dispose(); c.objs.splice(c.objs.indexOf(oldB), 1); c.shared.splice(c.shared.indexOf(oldB), 1); }
          const g = r.value;
          if (g) { c.bmesh = add(new THREE.Mesh(g, this.bmat)); c.bmesh.castShadow = lod <= 1; c.bmesh.userData.smallCaster = lod <= 1; c.bmesh.receiveShadow = true; c.bmesh.layers.enable(1); c.bmesh.layers.enable(2); c._shadowNear = undefined; }
        };
      }
    }
    if (lod <= 1) {
      if (old && old.slabs && old.lod <= 1) { for (const s of old.slabs) { c.shared.push(s); c.objs.push(s); } c.slabs = old.slabs; }
      else c.slabs = this.waterAndSlabs(k, add);
    }
    if (lod === 0) {
      // el detalle de cerca se construye por partes en fotogramas siguientes (evita tirones al conducir)
      const T = [];
      { const job = this.markingsGen(x0, z0, k); const markingsStep = () => { if (c.disposed) return; const t0 = performance.now(); let r; while (!(r = job.next()).done) if (performance.now() - t0 > 3) { c.tasks.unshift(markingsStep); return; } if (r.value) add(new THREE.Mesh(r.value, this.markMat)).receiveShadow = true; }; T.push(markingsStep); }
      if (d.sidewalks) {
        const job = sidewalksGen(d.sidewalks[`${i},${j}`], this.T, x0, z0, CHUNK, this.tprops.by?.get(k)?.bus);
        const sidewalksStep = () => { if (c.disposed) return; const t0 = performance.now(); let r; while (!(r = job.next()).done) if (performance.now() - t0 > 3) { c.tasks.unshift(sidewalksStep); return; } const sw = r.value; if (sw) { add(new THREE.Mesh(sw.mesh, sidewalkMaterials().top)).receiveShadow = true; c.swGrid = sw.grid; } };
        T.push(sidewalksStep);
      }
      const hAt = (x, z) => this.T.heightAt(x, z) + (c.swGrid && onSidewalk(c.swGrid, x, z) ? CURB : 0);
      T.push(() => this.vegetation(k, add));
      T.push(() => this.orchards(k, x0, z0, add));
      T.push(() => this.cropRows(k, x0, z0, add));
      T.push(() => {
        const job = this.scatter.job(k, x0, z0, CHUNK, c);
        const step = () => { if (c.disposed) return; const r = job.step(3); if (r === undefined) c.tasks.unshift(step); else c.scatter = r; };
        step();
      });
      T.push(() => this.lamps(k, add));
      T.push(() => { c.knock = this.street.build(this.d.signsBy[k], this.d.propsBy[k], { heightAt: hAt }, addSmall); });
      T.push(() => { const pk = this.parked.build(d, k, x0, z0, CHUNK, hAt, add); c.parkedObs = pk.obs; c.parkedMeshes = pk.meshes; c.parkedCars = pk.cars; c._roofVis = undefined; });
      T.push(() => { this.roofProps(d.buildingsBy[k], k, add); c._roofVis = undefined; c._shadowNear = undefined; });
      T.unshift(() => {
        const around = []; for (let jj = j - 1; jj <= j + 1; jj++) for (let ii = i - 1; ii <= i + 1; ii++) if (ii >= 0 && jj >= 0 && ii < d.nx && jj < d.nz) around.push(...d.buildingsBy[d.key(ii, jj)]);
        // por partes (unos 3 ms por fotograma): en Cartagena un trozo entero cuesta ~200 ms de una vez
        const job = this.facades.job(d.buildingsBy[k], around);
        const step = () => { if (c.disposed) return; const r = job.step(3); if (r === undefined) c.tasks.unshift(step); else c.kit = r; };
        step();
      });
      T.push(() => this.beachProps(x0, z0, k, addSmall));
      if (this.tprops.has(k)) T.push(() => { c.stopObs = this.tprops.build(k, this.T, hAt, addSmall, d); });
      T.push(() => buildSeafront(this, k, x0, z0, CHUNK, add));
      T.push(() => this.signage.plates(k, { heightAt: hAt }, addSmall));
      T.push(() => this.signage.dirs(k, { heightAt: hAt }, addSmall));
      T.push(() => this.signage.shops(k, { heightAt: hAt }, addSmall));
      T.push(() => this.signage.panels(k, this.T, add));
      if (this.quays.has(k)) T.unshift(() => this.quays.build(k, this.T, add, 0));
      if (this.marina.has(k)) T.unshift(() => { c.portObs = this.marina.build(k, add); });
      c.tasks = T;
    } else if (lod === 1) c.tasks = [() => this.signage.panels(k, this.T, add), () => this.quays.build(k, this.T, add, 1), () => { c.portObs = this.marina.build(k, add, 1); }];
    if (c.bjob) { c.tasks = c.tasks || []; c.tasks.unshift(c.bjob); }
    if (c.tjob) { c.tasks = c.tasks || []; c.tasks.unshift(c.tjob); }
    return c;
  }

  terrainGeo(x0, z0, seg) { const it = this.terrainGen(x0, z0, seg); let r; while (!(r = it.next()).done); return r.value; }
  *terrainGen(x0, z0, seg) {
    const T = this.T, s = CHUNK / seg, n = seg + 1;
    const pos = [], nor = [], uv = [], idx = [];
    const N = new THREE.Vector3();
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * s, z = z0 + j * s;
        pos.push(x, T.heightAt(x, z, true), z); T.normalAt(x, z, N); nor.push(N.x, N.y, N.z); uv.push(i / seg, 1 - j / seg);
      }
      if (j % 4 === 3) yield;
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
  paint(i, j, res, lod) { const it = this.paintGen(i, j, res, lod); let r; while (!(r = it.next()).done); return r.value; }
  *paintGen(i, j, res, lod) {
    const d = this.d, k = d.key(i, j), x0 = d.X0 + i * CHUNK, z0 = d.Z0 + j * CHUNK, sc = res / CHUNK;
    const mk = (w) => { const c = document.createElement('canvas'); c.width = c.height = w; return c; };
    const A = mk(res), M = mk(res >> 1);
    const a = A.getContext('2d'), m = M.getContext('2d', { willReadFrequently: lod <= 1 }); // la máscara se lee: lienzo en CPU (leer uno en GPU espera a la tarjeta)
    a.setTransform(sc, 0, 0, sc, -x0 * sc, -z0 * sc);
    m.setTransform(sc / 2, 0, 0, sc / 2, -x0 * sc / 2, -z0 * sc / 2);
    // fondo: ortofoto PNOA si la hay; si no, tierra mediterránea pintada
    const ort = this.orthoFor(i, j);
    this._lastOrthoWait = ort && !ort.img ? ort.key : null;
    const hasOrtho = !!(ort && ort.img);
    a.fillStyle = '#a08c69'; a.fillRect(x0, z0, CHUNK, CHUNK);
    if (hasOrtho) {
      if (ort.filtered) a.drawImage(ort.img, ort.sx, ort.sy, ort.res, ort.res, x0, z0, CHUNK, CHUNK); // ya ajustada en el hilo de trabajo
      else if (lod >= 2) {
        // lejos: sin filtro de lienzo (caro), solo el oscurecido equivalente con un producto
        a.drawImage(ort.img, ort.sx, ort.sy, ort.res, ort.res, x0, z0, CHUNK, CHUNK);
        a.globalCompositeOperation = 'multiply'; a.fillStyle = 'rgb(189,189,189)'; a.fillRect(x0, z0, CHUNK, CHUNK); a.globalCompositeOperation = 'source-over';
      } else { a.imageSmoothingQuality = 'high'; a.filter = 'brightness(0.74) saturate(1.15) contrast(1.08)'; a.drawImage(ort.img, ort.sx, ort.sy, ort.res, ort.res, x0, z0, CHUNK, CHUNK); a.filter = 'none'; }
    }
    yield;
    const rnd = mulberry(k * 7 + 3);
    if (lod <= 1 && !hasOrtho) {
      for (let q = 0; q < 60; q++) {
        const x = x0 + rnd() * CHUNK, z = z0 + rnd() * CHUNK, r = 10 + rnd() * 50;
        const g = a.createRadialGradient(x, z, 0, x, z, r);
        const col = rnd() < 0.5 ? 'rgba(120,110,70,0.25)' : 'rgba(190,170,130,0.22)';
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = g; a.fillRect(x - r, z - r, r * 2, r * 2);
      }
    }
    m.fillStyle = '#000'; m.fillRect(x0, z0, CHUNK, CHUNK);
    // zonas
    const areas = [...d.areasBy[k]].sort((p, q) => AREA_ORDER.indexOf(p.cls) - AREA_ORDER.indexOf(q.cls));
    // aparcamientos de tierra: casi ninguno lleva surface= en OSM, así que se mira el color de la ortofoto
    // dentro del polígono (gris → asfalto; ocre → tierra, que se deja tal cual con su detalle de suelo)
    const dirtPark = (ar) => {
      // muestra la ortofoto original en un lienzo de 24×24 px (leer el lienzo grande obligaba a bajarlo de la GPU)
      if (!hasOrtho) return false;
      if (ort.small) {
        // copia pequeña de la hoja (512 px, ~8 m por píxel) preparada en el hilo de trabajo: sin leer la GPU
        const S2 = ort.smallS; let r = 0, g = 0, b = 0, n = 0;
        for (let t = 0; t < 200 && n < 60; t++) {
          const x = ar.bbox[0] + rnd() * (ar.bbox[2] - ar.bbox[0]), z = ar.bbox[1] + rnd() * (ar.bbox[3] - ar.bbox[1]);
          if (!pointInPoly(x, z, ar.p)) continue;
          const px = Math.floor((ort.sx + (x - x0) * ort.res / CHUNK) * S2 / ort.img.width), pz = Math.floor((ort.sy + (z - z0) * ort.res / CHUNK) * S2 / ort.img.width);
          if (px < 0 || pz < 0 || px >= S2 || pz >= S2) continue;
          const o4 = (pz * S2 + px) * 4; r += ort.small[o4]; g += ort.small[o4 + 1]; b += ort.small[o4 + 2]; n++;
        }
        if (n < 4) return false;
        r /= n; g /= n; b /= n;
        return r - b > 16 && r > 85;
      }
      const [bx0, bz0, bx1, bz1] = ar.bbox, S = 24;
      const cv = this._dpc || (this._dpc = Object.assign(document.createElement('canvas'), { width: S, height: S }));
      const cx = cv.getContext('2d', { willReadFrequently: true });
      const k2 = ort.res / CHUNK; // píxeles de la ortofoto por metro; (ort.sx, ort.sy) es la esquina de este trozo
      cx.clearRect(0, 0, S, S);
      cx.drawImage(ort.img, ort.sx + (bx0 - x0) * k2, ort.sy + (bz0 - z0) * k2, Math.max(1, (bx1 - bx0) * k2), Math.max(1, (bz1 - bz0) * k2), 0, 0, S, S);
      const px = cx.getImageData(0, 0, S, S).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let q = 0; q < S * S; q++) {
        const x = bx0 + ((q % S) + 0.5) / S * (bx1 - bx0), z = bz0 + (Math.floor(q / S) + 0.5) / S * (bz1 - bz0);
        if (!pointInPoly(x, z, ar.p) || px[q * 4 + 3] < 200) continue;
        r += px[q * 4]; g += px[q * 4 + 1]; b += px[q * 4 + 2]; n++;
      }
      if (n < 8) return false;
      const kb = ort.filtered ? 1 : 0.8; r = r / n * kb; g = g / n * kb; b = b / n * kb; // mismo ajuste de brillo que al pintar
      return r - b > 16 && r > 85;
    };
    let pa = 0;
    for (const ar of areas) {
      if (++pa % 10 === 0) yield;
      const fill = AREA_FILL[ar.cls]; if (!fill) continue;
      if (ar.cls === 'parking' && (ar._dirt ?? (ar._dirt = dirtPark(ar)))) continue;
      // con ortofoto solo se repintan las superficies pavimentadas de geometría conocida (nítidas de cerca)
      if (!hasOrtho || ar.cls === 'pier' || ar.cls === 'plaza' || ar.cls === 'parking' || ar.cls === 'pitch') {
        a.beginPath(); pathPoly(a, ar.p); for (const h of ar.holes) pathPoly(a, h);
        a.fillStyle = fill; a.fill('evenodd');
        if (lod <= 1) this.areaPattern(a, ar, rnd);
      } else if (lod === 0 && (ar.cls === 'farmland' || ar.cls === 'orchard')) {
        // fase 3: sobre la ortofoto, solo la textura de surcos y caballones multiplicada y suave (conserva su color)
        a.save(); a.globalCompositeOperation = 'multiply'; a.globalAlpha = 0.4; this.areaPattern(a, ar, rnd); a.restore();
      }
      if (ar.cls === 'beach' || ar.cls === 'sand' || ar.cls === 'bare') { m.beginPath(); pathPoly(m, ar.p); m.fillStyle = '#0000ff'; m.fill(); }
    }
    yield;
    // calles
    const roads = d.roadsBy[k];
    const dens = d.buildingsBy[k].length;
    const urbanChunk = dens > 25;
    a.lineJoin = m.lineJoin = 'round'; a.lineCap = m.lineCap = 'round';
    // aceras
    for (const r of roads) {
      if (!URBAN.has(r.kind) || r.unpaved) continue;
      if (!urbanChunk && r.kind !== 'residential' && r.kind !== 'living_street') continue;
      a.beginPath(); pathLine(a, r.p); a.lineWidth = r.width + 5.6; a.strokeStyle = '#aca08a'; a.stroke();
      m.beginPath(); pathLine(m, r.p); m.lineWidth = r.width + 5.6; m.strokeStyle = '#000080'; m.stroke();
    }
    if (lod === 0) for (const r of roads) {
      if (!URBAN.has(r.kind) || r.unpaved) continue;
      if (!urbanChunk && r.kind !== 'residential' && r.kind !== 'living_street') continue;
      a.beginPath(); pathLine(a, r.p); a.lineWidth = r.width + 0.7; a.strokeStyle = '#c9c4ba'; a.stroke();
    }
    // caminos y sendas
    for (const r of roads) {
      if (DRIVABLE.has(r.kind) && r.kind !== 'track') continue;
      if (hasOrtho && r.kind !== 'track' && r.kind !== 'pedestrian') continue; // en la foto ya se ven
      const w = Math.max(r.width, lod ? 3 : 0), dirt = r.kind === 'track' || r.kind === 'path';
      // camino de tierra: borde difuso hacia el terreno y, de cerca, rodadas con la franja central más clara
      if (dirt) { a.beginPath(); pathLine(a, r.p); a.lineWidth = w + 2.2; a.strokeStyle = 'rgba(160,138,100,0.35)'; a.stroke(); }
      a.beginPath(); pathLine(a, r.p); a.lineWidth = w;
      a.strokeStyle = r.kind === 'cycleway' ? '#8c6a5f' : dirt ? '#b59d74' : r.kind === 'pedestrian' ? '#cfc0a5' : '#c4b597';
      a.stroke();
      if (dirt && lod === 0 && r.kind === 'track' && w >= 2.5) this.ruts(a, r.p, w);
    }
    // asfalto
    const kinds = ['service', 'unclassified', 'residential', 'living_street', 'road', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary', 'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];
    let pr = 0;
    for (const kd of kinds) for (const r of roads) {
      if (r.kind !== kd) continue;
      if (++pr % 40 === 0) yield;
      a.beginPath(); pathLine(a, r.p); a.lineWidth = r.width;
      a.strokeStyle = r.unpaved ? (hasOrtho ? 'rgba(166,143,105,0.6)' : '#a68f69') : (ASPH[kd.replace('_link', '')] || '#444');
      a.stroke();
      if (r.unpaved && lod === 0) this.ruts(a, r.p, r.width);
      if (!r.unpaved) { m.beginPath(); pathLine(m, r.p); m.lineWidth = r.width; m.strokeStyle = '#ff0000'; m.stroke(); }
    }
    yield;
    // charcos de luz de las farolas (canal verde de la máscara)
    m.globalCompositeOperation = 'lighter';
    for (const [x, z] of d.lampsBy[k]) {
      // caída casi gaussiana (antes lineal hasta 11 m: borde duro) y algo más de alcance, con menos pico
      // perfil más cerrado: entre dos farolas a 19 m (mediana en Cartagena) queda un valle visible en vez de un
      // asfalto iluminado por igual
      const g = m.createRadialGradient(x, z, 0, x, z, 13);
      g.addColorStop(0, 'rgba(0,200,0,1)'); g.addColorStop(0.25, 'rgba(0,150,0,1)'); g.addColorStop(0.5, 'rgba(0,70,0,1)'); g.addColorStop(0.75, 'rgba(0,20,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g; m.fillRect(x - 13, z - 13, 26, 26);
    }
    m.globalCompositeOperation = 'source-over';
    // la lectura de la máscara (para la física y el monte bajo) solo hace falta cerca: leer un lienzo es caro
    const maskData = lod <= 1 ? m.getImageData(0, 0, M.width, M.height).data : null;
    return { albedo: A, mask: M, maskData };
  }

  // rodadas de un camino sin asfaltar: dos bandas más oscuras y compactadas con la franja central algo más clara
  ruts(a, p, w) {
    a.beginPath(); pathLine(a, p); a.lineWidth = w * 0.7; a.strokeStyle = 'rgba(118,96,68,0.45)'; a.stroke();
    a.beginPath(); pathLine(a, p); a.lineWidth = w * 0.3; a.strokeStyle = 'rgba(176,160,112,0.75)'; a.stroke();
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
      // alcorque húmedo y sombra bajo cada árbol, en el mismo marco de plantación que orchards() (antes los
      // círculos verdes iban en otra rejilla y no coincidían con los árboles)
      const sp = 5.5 + (h % 3) * 0.5, Rt = R - 2;
      a.fillStyle = 'rgba(74,64,44,0.9)';
      for (let u = -Rt; u <= Rt; u += sp) for (let w = -Rt; w <= Rt; w += sp * 0.9) { a.beginPath(); a.arc(u, w, 1.9, 0, 6.3); a.fill(); }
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
  buildingsGeo(list, simple) { const it = this.buildingsGen(list, simple); let r; while (!(r = it.next()).done); return r.value; }
  // por partes: en La Manga un trozo de 1.000 edificios costaba ~70 ms de una vez (tirón al conducir)
  *buildingsGen(list, simple) {
    if (!list.length) return null;
    const T = this.T;
    // búferes tipados que crecen por duplicación: el cierre ya no convierte arrays JS enormes de una vez
    // (en Cartagena ese último paso llegaba a 270 ms en la Iris Xe)
    const P = new TBuf(Float32Array), N = new TBuf(Float32Array), C = new TBuf(Float32Array), UV = new TBuf(Float32Array), B = new TBuf(Float32Array), I = new TBuf(Uint32Array), E = new TBuf(Float32Array);
    const col = new THREE.Color();
    const padE = () => { while (E.length < P.length / 3 * 2) E.push(0, 0); };
    let bc = 0;
    for (const b of list) {
      if (++bc % 4 === 0) yield;
      if (b.hidden) continue;
      const p = b.p, n = p.length / 2;
      if (n < 3) continue;
      // orientación antihoraria en (x, z)
      let area = 0; for (let q = 0; q < n; q++) { const r = (q + 1) % n; area += p[q * 2] * p[r * 2 + 1] - p[r * 2] * p[q * 2 + 1]; }
      const ccw = area > 0;
      let base = Infinity;
      for (let q = 0; q < n; q++) base = Math.min(base, T.heightAt(p[q * 2], p[q * 2 + 1]));
      if (base < -0.3) base = Math.max(base, 0.4);
      const H = b.h, top = base + H;
      const seed = ((b.i * 2654435761) >>> 0) / 4294967296;
      // familia territorial (territory.js) codificada en el tipo: tipo + 16 × familia
      const fam = buildingFamily(b, T), fw = FAM_WALLS[fam];
      const kindIdx = b.lm ? Math.min(15, b.lm.floors) + 16 * (b.lm.brick ? 7 : 6) : this.d.raw.buildingKinds.indexOf(b.kind) + 16 * fam;
      const pal = (fw && (fw[b.kind] || (b.kind === 'hotel' || b.kind === 'commercial' || b.kind === 'generic' ? fw.apartments : null))) || WALL_PALETTES[b.kind] || (b.kind === 'hotel' || b.kind === 'commercial' ? WALL_PALETTES.apartments : WALL_PALETTES.house);
      col.set(pal[Math.floor(seed * pal.length * 7) % pal.length]);
      if (b.color) { try { col.set(b.color.split(';')[0]); col.lerp(new THREE.Color(0xe8e2d4), 0.35); } catch { } }
      if (b.lm) col.set(b.lm.wall); // lugar emblemático: color documentado (data/landmarks.json)
      const roofT = b.roof && n === 4 ? 1 : 0;
      // color real del tejado (ortofoto PNOA), en lineal
      let rr = 1, rg = 1, rb = 1, rflag = 0;
      if (b.rc) { const t = new THREE.Color(((b.rc >> 16) & 255) / 255, ((b.rc >> 8) & 255) / 255, (b.rc & 255) / 255).convertSRGBToLinear(); rr = t.r; rg = t.g; rb = t.b; rflag = 2; }
      let u = 0;
      // azotea con peto (no en las cubiertas a cuatro aguas ni en casetas bajas)
      const par = !simple && !roofT && H >= 4.5 && b.kind !== 'industrial' ? (H > 12 ? 1.1 : 0.9) : 0;
      // escaparates (fase 3, cierre): solo en los lados que dan a una calle, y fuera del casco y de los barrios urbanos
      // solo si OSM tiene algún comercio a menos de 25 m (antes, todos los bajos de todos los bloques eran tiendas)
      const se = this.d.shopEdges?.get(b.i), seCom = se !== undefined && (se & 0x80000000) !== 0;
      const shopOK = se === undefined ? null : (seCom || b.kind === 'commercial' || fam === 1 || fam === 2);
      for (let q = 0; q < n; q++) {
        const a = ccw ? q : n - 1 - q, bq = ccw ? (q + 1) % n : (n - 2 - q + n) % n;
        const oe = ccw ? q : (n - 2 - q + n) % n, wflag = shopOK === null ? 0 : (shopOK && oe < 31 && (se >> oe) & 1) ? 0 : 8;
        const ax = p[a * 2], az = p[a * 2 + 1], bx = p[bq * 2], bz = p[bq * 2 + 1];
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
        // normal exterior para polígono antihorario en (x,z) con z al sur
        const nx = (bz - az) / L, nz = -(bx - ax) / L;
        const v0 = P.length / 3;
        const wallTop = top + par;
        P.push(ax, base - 0.6, az, bx, base - 0.6, bz, bx, wallTop, bz, ax, wallTop, az);
        for (let r = 0; r < 4; r++) { N.push(-nx, 0, -nz); C.push(col.r, col.g, col.b); B.push(seed, kindIdx, H, wflag); }
        UV.push(u, -0.6, u + L, -0.6, u + L, H + par, u, H + par);
        for (let r = 0; r < 4; r++) E.push(u, u + L); // tramo de la pared (para que las ventanas no doblen esquinas)
        I.push(v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
        if (par) {
          // cara interior del peto, un poco más oscura (se marca con normal y = 0.001 para no invertirla luego)
          const ix = -nx * 0.22, iz = -nz * 0.22, v1 = P.length / 3;
          P.push(ax + ix, top, az + iz, bx + ix, top, bz + iz, bx + ix, wallTop, bz + iz, ax + ix, wallTop, az + iz);
          for (let r = 0; r < 4; r++) { N.push(-nx, 0.001, -nz); C.push(col.r * 0.82, col.g * 0.82, col.b * 0.82); B.push(seed, kindIdx, H, 0); }
          UV.push(u, H, u + L, H, u + L, H + par, u, H + par);
          I.push(v1, v1 + 1, v1 + 2, v1, v1 + 2, v1 + 3);
          // albardilla: tapa del peto
          const v2 = P.length / 3;
          P.push(ax, wallTop, az, bx, wallTop, bz, bx + ix, wallTop, bz + iz, ax + ix, wallTop, az + iz);
          for (let r = 0; r < 4; r++) { N.push(0, 1, 0); C.push(0.8, 0.79, 0.76); B.push(seed, kindIdx, H, 4); }
          UV.push(u, H + par, u + L, H + par, u + L, H + par, u, H + par);
          I.push(v2, v2 + 1, v2 + 2, v2, v2 + 2, v2 + 3);
          padE();
        }
        u += L;
      }
      // cubierta
      if (roofT && !simple) {
        this.hipRoof(p, top, seed, kindIdx, H, P, N, C, UV, B, I, [rr, rg, rb], rflag);
      } else {
        const contour = []; for (let q = 0; q < n; q++) contour.push(new THREE.Vector2(p[q * 2], p[q * 2 + 1]));
        let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { tris = []; }
        const v0 = P.length / 3;
        for (let q = 0; q < n; q++) { P.push(p[q * 2], top, p[q * 2 + 1]); N.push(0, 1, 0); C.push(rr, rg, rb); UV.push(0, H); B.push(seed, kindIdx, H, rflag); }
        for (const t of tris) I.push(v0 + t[0], v0 + t[2], v0 + t[1]);
        // comprobar sentido de la cubierta
        if (tris.length) {
          const t = tris[0];
          const ax = p[t[1] * 2] - p[t[0] * 2], az = p[t[1] * 2 + 1] - p[t[0] * 2 + 1], bx = p[t[2] * 2] - p[t[0] * 2], bz = p[t[2] * 2 + 1] - p[t[0] * 2 + 1];
          if ((az * bx - ax * bz) > 0) { const L = I.length; for (let q = L - tris.length * 3; q < L; q += 3) { const ia = I.a, tmp = ia[q + 1]; ia[q + 1] = ia[q + 2]; ia[q + 2] = tmp; } }
        }
      }
      padE();
    }
    // las normales de pared se escribieron hacia dentro: se invierten para todo el lote
    yield;
    const na = N.a, F32 = Math.fround(0.001);
    for (let q = 0; q < N.length; q += 3) {
      if (q % 60000 === 0 && q) yield;
      if (na[q + 1] === 0) { na[q] = -na[q]; na[q + 2] = -na[q + 2]; } else if (na[q + 1] === F32) na[q + 1] = 0;
    }
    yield;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P.out(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N.out(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(C.out(), 3));
    yield;
    g.setAttribute('aUv', new THREE.BufferAttribute(UV.out(), 2));
    g.setAttribute('aB', new THREE.BufferAttribute(B.out(), 4));
    padE(); g.setAttribute('aE', new THREE.BufferAttribute(E.out(), 2));
    g.setIndex(new THREE.BufferAttribute(I.out(), 1));
    yield;
    g.computeBoundingSphere();
    return g;
  }

  // azoteas con vida: casetón de escalera, depósitos, aires acondicionados, antenas y termos solares
  roofProps(list, k, add) {
    if (!this.roofGeos) this.roofGeos = makeRoofGeos();
    const T = this.T, rnd = mulberry(k * 977 + 3), items = [[], [], [], [], []];
    for (const b of list) {
      if (b.hidden) continue;
      const p = b.p, n = p.length / 2;
      if (n < 3 || b.h < 4.5 || (b.roof && n === 4) || b.kind === 'church') continue;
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
      const m = Math.min(6, Math.floor(area / 70) + 1);
      for (let i = 0; i < m; i++) {
        const r = rnd();
        tryPut(r < 0.3 ? 2 : r < 0.6 ? 1 : r < 0.8 ? 4 : 3, 1.2);
      }
    }
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    items.forEach((arr, type) => {
      if (!arr.length) return;
      const m = new THREE.InstancedMesh(this.roofGeos[type], this.roofMat || (this.roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })), arr.length);
      if (type === 0) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(arr.length * 3), 3);
      arr.forEach(([x, y, z, a, b], i) => {
        q.setFromAxisAngle(up, a); mat.compose(v.set(x, y, z), q, one); m.setMatrixAt(i, mat);
        if (type === 0) { const fw = FAM_WALLS[buildingFamily(b, this.T)]; const pal = (fw && fw[b.kind]) || WALL_PALETTES[b.kind] || WALL_PALETTES.apartments; m.setColorAt(i, b.lm ? c.set(b.lm.wall) : c.set(pal[Math.floor(((b.i * 2654435761) >>> 0) / 4294967296 * pal.length * 7) % pal.length])); }
      });
      m.castShadow = false; m.receiveShadow = true; m.userData.sharedGeo = true; m.userData.roofProp = true; m.computeBoundingSphere(); add(m);
    });
  }

  hipRoof(p, top, seed, kindIdx, H, P, N, C, UV, B, I, rcol = [1, 1, 1], rflag = 0) {
    // cubierta a cuatro aguas sobre un cuadrilátero
    const pts = [0, 1, 2, 3].map(q => new THREE.Vector3(p[q * 2], top, p[q * 2 + 1]));
    const e0 = pts[0].distanceTo(pts[1]), e1 = pts[1].distanceTo(pts[2]);
    const c = pts.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(0.25);
    const along = e0 > e1 ? pts[1].clone().sub(pts[0]).normalize() : pts[2].clone().sub(pts[1]).normalize();
    const L = Math.max(e0, e1), W = Math.min(e0, e1);
    const rh = Math.min(W * 0.32, 3.2);
    const half = Math.max(0, L / 2 - W / 2);
    const r1 = c.clone().addScaledVector(along, half).setY(top + rh), r2 = c.clone().addScaledVector(along, -half).setY(top + rh);
    const tri = (a, b, cc) => {
      const v0 = P.length / 3;
      const nn = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(cc, a)).normalize();
      if (nn.y < 0) { nn.negate(); [b, cc] = [cc, b]; }
      for (const v of [a, b, cc]) { P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z); C.push(rcol[0], rcol[1], rcol[2]); UV.push(0, H); B.push(seed, kindIdx, H, 1 + rflag); }
      I.push(v0, v0 + 1, v0 + 2);
    };
    for (let q = 0; q < 4; q++) {
      const a = pts[q], b = pts[(q + 1) % 4];
      const m = a.clone().add(b).multiplyScalar(0.5);
      const ra = m.distanceToSquared(r1) < m.distanceToSquared(r2) ? r1 : r2;
      const rb = ra === r1 ? r2 : r1;
      tri(a, b, ra);
      if (a.distanceToSquared(ra) > a.distanceToSquared(rb) + 0.01 || b.distanceToSquared(ra) > b.distanceToSquared(rb) + 0.01) tri(a, ra, rb);
    }
    // eliminar triángulos hacia abajo duplicados no es necesario: el sentido se corrige en tri()
    const vs = P.length / 3; // tapa inferior no hace falta (no se ve)
    return vs;
  }

  // ---------------------------------------------------------------- marcas viales
  markingsGeo(x0, z0, k) { const it = this.markingsGen(x0, z0, k); let r; while (!(r = it.next()).done); return r.value; }
  *markingsGen(x0, z0, k) {
    const d = this.d, P = [], C = [], I = [], NN = [];
    const white = [0.92, 0.92, 0.9], yellow = [0.95, 0.75, 0.2];
    const inChunk = (x, z) => x >= x0 && x < x0 + CHUNK && z >= z0 && z < z0 + CHUNK;
    const quad = (ax, az, bx, bz, w, col, lift = 0.07) => {
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) return;
      const nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2;
      const v0 = P.length / 3;
      for (const [x, z] of [[ax + nx, az + nz], [ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz]]) {
        P.push(x, this.groundAt(x, z) + lift, z); C.push(...col); NN.push(0, 1, 0);
      }
      I.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    };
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
            for (let r = 0; r < segs; r++) quad(sx + (ex - sx) * r / segs, sz + (ez - sz) * r / segs, sx + (ex - sx) * (r + 1) / segs, sz + (ez - sz) * (r + 1) / segs, w, col);
          }
          s += step; rem -= step;
          if (rem <= 1e-6) { on = !on; rem = on ? dash : gap; if (gap === 0) on = true; }
        }
        acc += L;
      }
    };
    let yc = 0;
    for (const r of d.roadsBy[k]) {
      if (++yc % 4 === 0) yield;
      if (!DRIVABLE.has(r.kind) || r.unpaved || r.kind === 'service' || r.kind === 'track' || r.kind === 'living_street') continue;
      const w = r.width;
      const big = /motorway|trunk|primary/.test(r.kind);
      if (!r.oneway && w >= 5.5) line(r.p, 0, 0.12, big ? 1e9 : 3, big ? 0 : 4.5, white);
      const lanes = r.lanes || (r.oneway ? Math.max(1, Math.round(w / 3.3)) : Math.max(2, Math.round(w / 3.3)));
      if (r.oneway && lanes >= 2) for (let l = 1; l < lanes; l++) line(r.p, -w / 2 + l * w / lanes, 0.12, 3, 6, white);
      if (!r.oneway && lanes >= 4) for (const s of [-1, 1]) line(r.p, s * w / 4, 0.12, 3, 6, white);
      if (big || r.kind === 'secondary') for (const s of [-1, 1]) line(r.p, s * (w / 2 - 0.35), 0.15, 1e9, 0, white);
    }
    // pasos de cebra: en los semáforos y en los pasos reales (OpenStreetMap y Mapillary)
    for (const list of [d.signals, d.crossings]) for (const [sx, sz] of list) {
      if (!inChunk(sx, sz)) continue;
      if (++yc % 12 === 0) yield;
      let best = null, bd = 18;
      for (const r of d.roadsBy[k]) {
        if (!DRIVABLE.has(r.kind)) continue;
        const p = r.p;
        for (let q = 0; q < p.length / 2 - 1; q++) {
          const dd = segDist(sx, sz, p[q * 2], p[q * 2 + 1], p[q * 2 + 2], p[q * 2 + 3]);
          if (dd.d < bd) { bd = dd.d; best = { r, q, t: dd.t }; }
        }
      }
      if (!best) continue;
      const p = best.r.p, q = best.q;
      const ax = p[q * 2], az = p[q * 2 + 1], bx = p[q * 2 + 2], bz = p[q * 2 + 3];
      const L = Math.hypot(bx - ax, bz - az); const tx = (bx - ax) / L, tz = (bz - az) / L;
      const cx = ax + (bx - ax) * best.t, cz = az + (bz - az) * best.t, w = best.r.width;
      for (let s = -w / 2 + 0.4; s < w / 2 - 0.3; s += 1.0) {
        const px = cx - tz * s, pz = cz + tx * s;
        quad(px - tx * 2, pz - tz * 2, px + tx * 2, pz + tz * 2, 0.5, white, 0.08);
      }
    }
    if (!P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    return g;
  }

  // ---------------------------------------------------------------- vegetación, farolas, playa
  vegetation(k, add) {
    const list = this.d.treesBy[k]; if (!list.length) return;
    // fase 3: las palmeras se reparten en tres especies (canaria, datilera, Washingtonia) para el detalle cercano:
    // índices 0 árbol, 1-3 palmeras, 4 pino
    const spOf = (x, z, kind) => kind === 1 ? 1 + Math.floor((Math.abs(Math.sin(x * 3.17 + z * 1.91)) * 1000) % 100 < 45 ? 0 : (Math.abs(Math.sin(x * 3.17 + z * 1.91)) * 1000) % 100 < 80 ? 1 : 2) : kind === 2 ? 4 : 0;
    // t[3] === 'w': especie fijada por data/plazas.json (Washingtonia del paseo de Alfonso XII)
    const spT = (t) => t[3] === 'w' ? 3 : spOf(t[0], t[1], t[2]);
    const counts = [0, 0, 0, 0, 0]; for (const t of list) counts[spT(t)]++;
    const meshes = counts.map((n, slot) => {
      if (!n) return null;
      const m = new THREE.InstancedMesh(this.treeGeos[slot >= 1 && slot <= 3 ? 1 : slot === 4 ? 2 : 0], this.treeMat, n);
      m.castShadow = true; m.receiveShadow = true; m.userData.sharedGeo = true; m.userData.tree = true; m.count = 0; m.layers.enable(2); return m;
    });
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const t of list) {
      const [x, z, kind] = t;
      const h = this.T.heightAt(x, z); if (h < 0.1) continue;
      const r = Math.abs(Math.sin(x * 12.9898 + z * 78.233)) % 1;
      q.setFromAxisAngle(up, r * 6.28);
      const sc = kind === 1 ? 0.85 + r * 0.45 : 0.75 + r * 0.55;
      s.set(sc, sc * (0.9 + r * 0.2), sc);
      mat.compose(v.set(x, h - 0.1, z), q, s);
      const m = meshes[spT(t)]; m.setMatrixAt(m.count++, mat);
    }
    meshes.forEach((m, slot) => {
      if (!m) return; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); add(m);
      if (slot >= 1) KIT.near?.register(m, 'veg:' + (slot === 4 ? 'pine' : PALMS[slot - 1]), slot === 4 ? 60 : 50);
    });
  }

  // fase 3: frutales (cítricos y almendros) en hileras dentro de los huertos cartografiados (landuse=orchard de OSM),
  // orientados según el eje largo de la parcela; solo en los trozos cercanos y sin sombra propia (coste)
  // Cultivos en hileras (fase 3): solo donde la ortofoto PNOA se ve verde dentro de una parcela agrícola (bloques de
  // 16 m de tools/agri.py). Caballones de sección triangular a 0,9 m, paralelos al lado largo de la parcela, con el tono
  // variando por bloque. No se afirma qué cultivo es: es una representación genérica de cultivo herbáceo u hortícola.
  // Una malla por trozo, solo en los trozos cercanos.
  cropRows(k, x0, z0, add) {
    const G = this.d.agri?.green; if (!G) return;
    const BS = this.d.agri.block || 16, x1 = x0 + CHUNK, z1 = z0 + CHUNK, P = [], N = [], C = [], T = this.T;
    const seen = new Set();
    for (const ar of this.d.areasBy[k]) {
      if (ar.cls !== 'farmland' || seen.has(ar.i)) continue; seen.add(ar.i);
      const g = G[ar.i]; if (!g) continue;
      const [ang, cx, cz, bl] = g, ca = Math.cos(ang), sa = Math.sin(ang);
      // fase 3 (cierre): menos saturación y más variación. Cada parcela con su marco de plantación (0,75–1,1 m), su
      // altura y uno de tres tonos verdes apagados (no se sabe qué cultivo es: no se elige especie); filas partidas en
      // tramos de 4 m con altura propia y algún hueco; 1,5 m de tierra en el borde de la parcela (la transición con el
      // camino); a más de 260 m del trozo no se dibujan (la ortofoto ya da el verde)
      const ph = Math.abs(Math.sin(ar.i * 3.7)) % 1, ph2 = Math.abs(Math.sin(ar.i * 9.1 + 2)) % 1;
      const step = 0.75 + ph * 0.35, H0 = 0.18 + ph2 * 0.16, wd = step * 0.36;
      const TONES = [[0.075, 0.13, 0.05], [0.06, 0.115, 0.07], [0.095, 0.135, 0.045]], tone = TONES[Math.floor(ph2 * 2.999)];
      const has = new Set(); for (let q = 0; q < bl.length; q += 2) has.add(bl[q] + ',' + bl[q + 1]);
      for (let q = 0; q < bl.length; q += 2) {
        const iu = bl[q], iv = bl[q + 1], u0 = iu * BS, v0 = iv * BS;
        const mx = cx + (u0 + BS / 2) * ca - (v0 + BS / 2) * sa, mz = cz + (u0 + BS / 2) * sa + (v0 + BS / 2) * ca;
        if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) continue;
        const uA = has.has((iu - 1) + ',' + iv) ? 0 : 1.5, uB = has.has((iu + 1) + ',' + iv) ? BS : BS - 1.5;
        const rA = has.has(iu + ',' + (iv - 1)) ? step / 2 : 1.5, rB = has.has(iu + ',' + (iv + 1)) ? BS : BS - 1.5;
        const off = (((v0 + rA - step / 2) % step) + step) % step, r0 = rA + (off > 1e-6 ? step - off : 0);   // filas continuas entre bloques
        for (let r = r0; r < rB; r += step) {
          const v = v0 + r, nx = -sa, nz = ca;
          for (let u = uA; u < uB - 0.5; u += 4) {
            const ue = Math.min(uB, u + 4), hs = Math.abs(Math.sin(ar.i * 1.3 + (u0 + u) * 0.71 + v * 3.17)) % 1;
            if (hs < 0.08) continue;                                    // hueco (marra) en la fila
            const vig = 0.7 + 0.5 * (Math.abs(Math.sin((u0 + u) * 0.05 + v * 0.07 + ar.i)) % 1);   // vigor por zonas
            const h = H0 * (0.75 + 0.5 * hs) * vig, k2 = 0.8 + 0.3 * vig;
            const ax = cx + (u0 + u) * ca - v * sa, az = cz + (u0 + u) * sa + v * ca, bx = cx + (u0 + ue) * ca - v * sa, bz = cz + (u0 + ue) * sa + v * ca;
            const ya = T.heightAt(ax, az), yb = T.heightAt(bx, bz);
            for (const s of [-1, 1]) {
              const A = [ax + nx * s * wd, ya + 0.02, az + nz * s * wd], B = [bx + nx * s * wd, yb + 0.02, bz + nz * s * wd], Ta = [ax, ya + h, az], Tb = [bx, yb + h, bz];
              const ln = Math.hypot(h, wd), Nn = [nx * s * h / ln, wd / ln, nz * s * h / ln];
              const tri = s > 0 ? [A, B, Tb, A, Tb, Ta] : [A, Tb, B, A, Ta, Tb];
              for (const p of tri) { P.push(...p); N.push(...Nn); const top = p === Ta || p === Tb; C.push(tone[0] * k2 * (top ? 1.1 : 0.7), tone[1] * k2 * (top ? 1.1 : 0.7), tone[2] * k2 * (top ? 1.1 : 0.7)); }
            }
          }
        }
      }
    }
    if (!P.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    if (!this.cropMat) {
      // matas: moteado en espacio de mundo a la escala de una planta (≈0,45 m), con huecos de tierra entre ellas
      this.cropMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
      this.cropMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW;\nfloat ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
          .replace('#include <color_fragment>', `#include <color_fragment>
            vec2 cp = vCW.xz / 0.45; vec2 ci = floor(cp), cf = fract(cp) - 0.5; float r = ch(ci);
            cf -= (vec2(ch(ci + 1.7), ch(ci + 5.3)) - 0.5) * 0.4;                 // mata desplazada en su celda
            float plant = smoothstep(0.55, 0.2 + 0.25 * r, length(cf)) * step(0.12, ch(ci + 9.1));   // y alguna marra
            diffuseColor.rgb *= mix(0.55, 1.0 + 0.25 * (r - 0.5), plant) * (0.88 + 0.24 * ch(ci * 0.37 + 3.1));
            float big = ch(floor(vCW.xz / 7.0)) * 0.5 + ch(floor(vCW.xz / 3.0) + 7.0) * 0.5;
            diffuseColor.rgb *= 0.85 + 0.25 * big;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.1, 0.07), (1.0 - plant) * 0.5);
            float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.8);`);
      };
      this.cropMat.customProgramCacheKey = () => 'crop3';
    }
    const m = new THREE.Mesh(geo, this.cropMat); m.receiveShadow = true; m.castShadow = false; m.userData.smallProp = true; add(m);
  }

  orchards(k, x0, z0, add) {
    const list = this.d.areasBy[k].filter(a => a.cls === 'orchard'); if (!list.length) return;
    if (!this.orchGeos) {
      // copas de varios lóbulos (antes una sola esfera: de lejos el huerto se veía como bolas verdes en cuadrícula):
      // tres variantes por especie, cada lóbulo con su normal redondeada y su tono; tronco con dos ramas
      const rnd = mulberry(4242);
      const lobe = (cx, cy, cz, r, c, k2) => {
        const g = new THREE.IcosahedronGeometry(r, 0).toNonIndexed(); g.deleteAttribute('uv');
        const p = g.attributes.position, n = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3), cc = new THREE.Color(c);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), j = 1 + 0.16 * Math.sin(x * 5.1 + z * 4.3 + cx) * Math.cos(y * 4.7 + cz);
          p.setXYZ(i, cx + x * j, cy + y * 0.85 * j, cz + z * j);
          const l = Math.hypot(x, y, z) || 1; n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l;
          const sh = (0.72 + 0.32 * Math.min(1, Math.max(0, (cy + y - 1.0) / 2.4))) * k2;
          col[i * 3] = cc.r * sh; col[i * 3 + 1] = cc.g * sh; col[i * 3 + 2] = cc.b * sh;
        }
        g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
      };
      const wood = (g, c) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
      const tree = (citrus) => {
        const parts = [wood(new THREE.CylinderGeometry(0.09, 0.14, 1.2, 5).translate(0, 0.6, 0), citrus ? '#5a4632' : '#6a5a4a')];
        for (const s of [-1, 1]) parts.push(wood(new THREE.CylinderGeometry(0.05, 0.08, 1.0, 4).translate(0, 0.5, 0).rotateZ(s * 0.5 + (rnd() - 0.5) * 0.3).rotateY(rnd() * 3).translate(0, 1.0, 0), citrus ? '#5a4632' : '#6a5a4a'));
        const nL = citrus ? 3 : 4;
        for (let i = 0; i < nL; i++) {
          const a = i / nL * 6.28 + rnd(), rr = citrus ? 0.55 : 0.85, y = (citrus ? 1.9 : 2.1) + (rnd() - 0.3) * 0.6;
          const base = citrus ? (rnd() < 0.5 ? '#2c5524' : '#355f2a') : (rnd() < 0.5 ? '#6b7f44' : '#7c8a55');
          parts.push(lobe(Math.cos(a) * rr, y, Math.sin(a) * rr, (citrus ? 0.95 : 0.8) + rnd() * 0.35, base, 0.9 + rnd() * 0.2));
        }
        parts.push(lobe(0, citrus ? 2.5 : 2.6, 0, citrus ? 1.0 : 0.7, citrus ? '#336128' : '#76864e', 1.05));
        return mergeGeometries(parts);
      };
      this.orchGeos = [[tree(true), tree(true)], [tree(false), tree(false)]]; // dos variantes por especie (cada una es una llamada de dibujo)
      // cerca: copa de racimos de hojas (tarjetas cruzadas con un atlas de hojas pintado por procedimiento, recorte alfa
      // y normales esféricas para que se ilumine como un volumen); el tronco y las ramas son los mismos
      const leafTex = (citrus) => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), r2 = mulberry(citrus ? 11 : 23);
        for (let i = 0; i < (citrus ? 1700 : 1100); i++) {
          const a = r2() * 6.283, d = Math.sqrt(r2()) * 118 * (0.75 + 0.25 * Math.sin(a * 5 + 1)), px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
          const sh = 0.55 + 0.45 * (1 - d / 128) * (0.7 + 0.3 * r2()), hue = citrus ? [40 + r2() * 25, 80 + r2() * 40, 30 + r2() * 15] : [95 + r2() * 30, 110 + r2() * 30, 70 + r2() * 20];
          x.fillStyle = `rgb(${hue[0] * sh | 0},${hue[1] * sh | 0},${hue[2] * sh | 0})`;
          x.save(); x.translate(px, py); x.rotate(r2() * 6.283); x.beginPath(); x.ellipse(0, 0, citrus ? 5.5 : 3.2, citrus ? 2.8 : 1.4, 0, 0, 6.283); x.fill(); x.restore();
        }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
      };
      const cards = (citrus, seed) => {
        const r3 = mulberry(seed), P = [], N = [], U = [], idx = [];
        const cy = citrus ? 2.25 : 2.35, R = citrus ? 1.75 : 1.55;
        const quad = (ox, oy, oz, ax, ay, az, bx, by, bz, s) => {
          const b0 = P.length / 3;
          for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            const px = ox + (u - 0.5) * ax * s + (v - 0.5) * bx * s, py = oy + (u - 0.5) * ay * s + (v - 0.5) * by * s, pz = oz + (u - 0.5) * az * s + (v - 0.5) * bz * s;
            P.push(px, py, pz); const nx = px, ny = (py - cy) * 1.2, nz = pz, l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); U.push(u, v);
          }
          idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
        };
        for (let i = 0; i < 14; i++) {
          const a = r3() * 3.14, t = (r3() - 0.5) * 0.9, ox = (r3() - 0.5) * R * 0.7, oz = (r3() - 0.5) * R * 0.7, oy = cy + (r3() - 0.45) * R * 0.6;
          quad(ox, oy, oz, Math.cos(a), 0, Math.sin(a), -Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t), R * (1.1 + r3() * 0.5));
        }
        quad(0, cy + R * 0.35, 0, 1, 0, 0, 0, 0, 1, R * 1.6);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx);
        return g;
      };
      this.orchNear = [0, 1].map(t => [0, 1].map(vi => cards(t === 0, 100 + t * 10 + vi)));
      // cuerpo interior de cerca: los mismos lóbulos encogidos y en sombra, para que manden las hojas
      this.orchCore = this.orchGeos.map((vs, t) => vs.map(gg => { const g2 = gg.clone(), p = g2.attributes.position, c = g2.attributes.color, cy = t === 0 ? 2.25 : 2.35;
        for (let i = 0; i < p.count; i++) if (c.getY(i) > c.getX(i) * 1.05) { p.setXYZ(i, p.getX(i) * 0.78, cy + (p.getY(i) - cy) * 0.78, p.getZ(i) * 0.78); c.setXYZ(i, c.getX(i) * 0.7, c.getY(i) * 0.7, c.getZ(i) * 0.7); }
        return g2; }));
      this.orchNearMat = [true, false].map(citrus => new THREE.MeshStandardMaterial({ map: leafTex(citrus), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }));
      this.orchMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
      // follaje: racimos de hojas en espacio de mundo (claros y huecos oscuros) y un poco de luz transmitida
      this.orchMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOW;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 w = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nw = instanceMatrix * w;\n#endif\nvOW = (modelMatrix * w).xyz; }');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOW;\nfloat oh(vec3 p){ return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }')
          .replace('#include <color_fragment>', `#include <color_fragment>
            if (vOW.y - floor(vOW.y) > -1.0 && diffuseColor.g > diffuseColor.r * 1.05) {
              float a = oh(vOW * 7.0), b = oh(vOW * 3.1 + 5.0);
              diffuseColor.rgb *= 0.72 + 0.4 * a * (0.6 + 0.4 * b);
            }`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.05, 0.07, 0.03);');
      };
      this.orchMat.customProgramCacheKey = () => 'orch2';
    }
    const P = [[[], []], [[], []]], x1 = x0 + CHUNK, z1 = z0 + CHUNK;
    let total = 0;
    for (const ar of list) {
      const h = hashPts(ar.p), sp = 5.5 + (h % 3) * 0.5, ang = longAxis(ar.p), ca = Math.cos(ang), sa = Math.sin(ang), type = h % 4 === 0 ? 1 : 0;
      const [bx0, bz0, bx1, bz1] = ar.bbox, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, R = Math.hypot(bx1 - bx0, bz1 - bz0) / 2;
      for (let u = -R; u <= R; u += sp) for (let w = -R; w <= R; w += sp * 0.9) {
        // plantación en marco real, pero con marras (árboles que faltan) y pequeños desvíos
        const r1 = Math.abs(Math.sin(u * 12.9898 + w * 78.233 + h)) % 1, r2 = Math.abs(Math.sin(u * 39.346 + w * 11.135 + h)) % 1;
        if (r1 < 0.05) continue;
        const uu = u + (r1 - 0.5) * 0.7, ww = w + (r2 - 0.5) * 0.7;
        const x = cx + uu * ca - ww * sa, z = cz + uu * sa + ww * ca;
        if (x < x0 || x >= x1 || z < z0 || z >= z1 || !pointInPoly(x, z, ar.p)) continue;
        if (ar.holes.some(hh => pointInPoly(x, z, hh))) continue;
        P[type][r2 < 0.5 ? 0 : 1].push([x, z]); if (++total > 7000) break;
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    P.forEach((byV, t) => byV.forEach((pts, vi) => {
      if (!pts.length) return;
      // lejos los lóbulos; cerca un cuerpo interior en sombra y las tarjetas de hojas, que dan el contorno de follaje
      const ims = [[this.orchGeos[t][vi], this.orchMat, 'orchFar'], [this.orchCore[t][vi], this.orchMat, 'orchNear'], [this.orchNear[t][vi], this.orchNearMat[t], 'orchNear']].map(([g, mat, tag]) => {
        const im = new THREE.InstancedMesh(g, mat, pts.length); im.userData[tag] = true; return im; });
      pts.forEach(([x, z], i) => { const r = Math.abs(Math.sin(x * 12.9898 + z * 78.233)) % 1, sc = 0.72 + r * 0.5; q.setFromAxisAngle(up, r * 6.28); m4.compose(v.set(x, this.T.heightAt(x, z) - 0.05, z), q, s.set(sc, sc * (0.85 + r * 0.3), sc)); for (const im of ims) im.setMatrixAt(i, m4); });
      for (const im of ims) { im.computeBoundingSphere(); im.receiveShadow = true; im.castShadow = false; im.userData.sharedGeo = true; im.visible = !im.userData.orchNear; add(im); }
    }));
  }

  lamps(k, add) {
    const list = this.d.lampsBy[k]; if (!list.length) return;
    const a = new THREE.InstancedMesh(this.lampGeos.metal, this.lampMetal, list.length);
    const b = new THREE.InstancedMesh(this.lampGeos.head, this.lampHead, list.length);
    a.userData.sharedGeo = b.userData.sharedGeo = true; a.castShadow = true; a.userData.smallCaster = true;
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let n = 0;
    for (const [x, z] of list) {
      // orientar el brazo hacia la calle más cercana
      let best = null, bd = 30;
      for (const r of this.d.roadsBy[k]) {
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
    const cols = ['#e8543a', '#f2c230', '#2f7bd8', '#f4f4f0', '#2aa198', '#e86fa0'];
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
    for (const o of [lying, towel, standing, swim]) if (o.count) { o.computeBoundingSphere(); o.userData.full = o.count; o.userData.far = o === lying || o === towel ? 320 : 200; add(o); }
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
    const P = [], I = [];
    const DP = [], DU = [], DI = []; // pantalanes de tablas (geometría aparte, con coordenadas de tablazón)
    for (const dk of this.decks) {
      if (dk.kind !== 'pier') continue;
      const p = dk.poly; const [ci, cj] = d.chunkOf(p[0], p[1]); if (d.key(ci, cj) !== k) continue;
      const n = p.length / 2 - (p[0] === p[p.length - 2] && p[1] === p[p.length - 1] ? 1 : 0);
      const contour = []; for (let q = 0; q < n; q++) contour.push(new THREE.Vector2(p[q * 2], p[q * 2 + 1]));
      let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { continue; }
      // ancho medio ≈ 2·área / perímetro: los estrechos son pantalanes de tablas sobre pilotes; los anchos, muelles
      let area = 0, per = 0; for (let q = 0; q < n; q++) { const a = contour[q], b = contour[(q + 1) % n]; area += a.x * b.y - b.x * a.y; per += a.distanceTo(b); }
      const width = Math.abs(area) / per;
      // en el Mar Menor también los anchos (balnearios) son de tablas sobre pilotes
      let lcx = 0, lcz = 0; for (const v of contour) { lcx += v.x; lcz += v.y; }
      const inLagoon = this.T.lagoonAt(lcx / n, lcz / n) > 0.5;
      if ((width < 5 || (inLagoon && width < 40)) && per > 12) {
        // eje largo: dirección del lado más largo; las tablas van atravesadas
        let best = 0, ax = 1, az = 0;
        for (let q = 0; q < n; q++) { const a = contour[q], b = contour[(q + 1) % n], L = a.distanceTo(b); if (L > best) { best = L; ax = (b.x - a.x) / L; az = (b.y - a.y) / L; } }
        // origen local: las coordenadas absolutas podían caer por debajo de -40 y el tablero entero se pintaba como canto liso
        let u0 = Infinity, v0 = Infinity; for (const v of contour) { u0 = Math.min(u0, v.x * ax + v.y * az); v0 = Math.min(v0, -v.x * az + v.y * ax); }
        const uvOf = (x, z) => [x * ax + z * az - u0, -x * az + z * ax - v0];
        const d0 = DP.length / 3, top = dk.top, th = 0.32;
        for (const v of contour) { DP.push(v.x, top, v.y); DU.push(...uvOf(v.x, v.y)); }
        for (const t of tris) DI.push(d0 + t[0], d0 + t[2], d0 + t[1]);
        for (let q = 0; q < n; q++) {
          // canto del tablero (sin pared hasta el fondo: se ve el agua por debajo)
          const a = contour[q], b = contour[(q + 1) % n], w0 = DP.length / 3, L = a.distanceTo(b);
          DP.push(a.x, top, a.y, b.x, top, b.y, b.x, top - th, b.y, a.x, top - th, a.y);
          DU.push(0, -50, L, -50, L, -50.3, 0, -50.3);
          DI.push(w0, w0 + 1, w0 + 2, w0, w0 + 2, w0 + 3, w0, w0 + 2, w0 + 1, w0, w0 + 3, w0 + 2);
          // pilotes cada ~5 m a lo largo del borde
          for (let s = 2; s < L - 1; s += 5) {
            const px = a.x + (b.x - a.x) * s / L, pz = a.y + (b.y - a.y) * s / L, r = 0.14, pv = DP.length / 3;
            const cxp = px - (b.y - a.y) / L * 0.25, czp = pz + (b.x - a.x) / L * 0.25; // un poco hacia dentro
            for (const [ox, oz] of [[-r, -r], [r, -r], [r, r], [-r, r]]) DP.push(cxp + ox, top - th, czp + oz);
            for (const [ox, oz] of [[-r, -r], [r, -r], [r, r], [-r, r]]) DP.push(cxp + ox, -3, czp + oz);
            for (let e = 0; e < 8; e++) DU.push(0, -60);
            for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; DI.push(pv + e, pv + f, pv + 4 + f, pv + e, pv + 4 + f, pv + 4 + e, pv + e, pv + 4 + f, pv + f, pv + e, pv + 4 + e, pv + 4 + f); }
          }
        }
        continue;
      }
      const v0 = P.length / 3;
      for (const v of contour) P.push(v.x, dk.top, v.y);
      for (const t of tris) I.push(v0 + t[0], v0 + t[2], v0 + t[1]);
      for (let q = 0; q < n; q++) {
        const a = contour[q], b = contour[(q + 1) % n]; const w0 = P.length / 3;
        P.push(a.x, dk.top, a.y, b.x, dk.top, b.y, b.x, -3, b.y, a.x, -3, a.y);
        I.push(w0, w0 + 1, w0 + 2, w0, w0 + 2, w0 + 3, w0, w0 + 2, w0 + 1, w0, w0 + 3, w0 + 2);
      }
    }
    for (const dk of this.decks) {
      if (dk.kind !== 'bridge') continue;
      const p = dk.p; const n = p.length / 2;
      for (let q = 0; q < n - 1; q++) {
        const mx = (p[q * 2] + p[q * 2 + 2]) / 2, mz = (p[q * 2 + 1] + p[q * 2 + 3]) / 2;
        if (mx < chunkX0 || mx >= chunkX0 + CHUNK || mz < chunkZ0 || mz >= chunkZ0 + CHUNK) continue;
        const ax = p[q * 2], az = p[q * 2 + 1], bx = p[q * 2 + 2], bz = p[q * 2 + 3];
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
        const nx = -(bz - az) / L * dk.w / 2, nz = (bx - ax) / L * dk.w / 2;
        const ha = dk.hs[q] - 0.02, hb = dk.hs[q + 1] - 0.02;
        const v0 = P.length / 3;
        P.push(ax + nx, ha, az + nz, ax - nx, ha, az - nz, bx - nx, hb, bz - nz, bx + nx, hb, bz + nz);
        P.push(ax + nx, ha - 1.1, az + nz, ax - nx, ha - 1.1, az - nz, bx - nx, hb - 1.1, bz - nz, bx + nx, hb - 1.1, bz + nz);
        I.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
        I.push(v0, v0 + 3, v0 + 7, v0, v0 + 7, v0 + 4, v0 + 1, v0 + 5, v0 + 6, v0 + 1, v0 + 6, v0 + 2);
        I.push(v0 + 4, v0 + 6, v0 + 5, v0 + 4, v0 + 7, v0 + 6);
      }
    }
    if (I.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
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
      // superficie del puente con asfalto: se pinta con un material oscuro encima
      g.dispose();
    }
    if (DI.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(DP, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(DU, 2)); g.setIndex(DI);
      const ng = g.toNonIndexed(); ng.computeVertexNormals(); g.dispose();
      if (!this.plankMat) this.plankMat = plankMaterial();
      const m = add(new THREE.Mesh(ng, this.plankMat)); m.castShadow = true; m.receiveShadow = true; m.layers.enable(2); out.push(m);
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

// ---------------------------------------------------------------- objetos de azotea
function makeRoofGeos() {
  const vc = (g, hex) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // 0) casetón de escalera (color de la fachada por instancia), con puerta y remate
  const cas = mergeGeometries([vc(box(2.6, 2.5, 3.0, 0, 1.25, 0), '#ffffff'), vc(box(0.9, 2.0, 0.04, 0.6, 1.0, 1.52), '#3b3e42')]);
  // 1) depósito de agua sobre soporte (o extractor en las naves)
  const tank = mergeGeometries([vc(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 7).translate(0, 0.85, 0), '#dcdcd6'), vc(box(1.1, 0.3, 1.1, 0, 0.15, 0), '#8a8d90')]);
  // 2) aire acondicionado con rejilla
  const ac = mergeGeometries([vc(box(0.9, 0.62, 0.34, 0, 0.36, 0), '#d6d8d9'), vc(new THREE.CircleGeometry(0.22, 7).translate(-0.15, 0.36, 0.172), '#4a4d50')]);
  // 3) antena de televisión
  const ant = mergeGeometries([vc(new THREE.CylinderGeometry(0.025, 0.03, 3.2, 5).translate(0, 1.6, 0), '#8c8f92'), vc(box(1.2, 0.025, 0.025, 0, 2.9, 0), '#8c8f92'), vc(box(0.8, 0.025, 0.025, 0, 2.55, 0), '#8c8f92'), vc(new THREE.CircleGeometry(0.32, 7).rotateX(-0.4).translate(0, 1.6, 0.1), '#d0d2d0')]);
  // 4) termo solar: placa inclinada y depósito horizontal
  const sol = mergeGeometries([vc(box(1.0, 0.05, 2.0, 0, 0.75, 0).rotateX(-0.6), '#1b2a44'), vc(new THREE.CylinderGeometry(0.25, 0.25, 1.1, 6).rotateZ(Math.PI / 2).translate(0, 1.25, -0.7), '#e2e2de')]);
  return [cas, tank, ac, ant, sol];
}

// ---------------------------------------------------------------- gente de playa
function beachPeopleGeos() {
  const g = (geo) => { geo = geo.index ? geo.toNonIndexed() : geo; geo.deleteAttribute('uv'); return geo; };
  const body = new THREE.CapsuleGeometry(0.17, 1.15, 3, 8).rotateX(Math.PI / 2).translate(0, 0.17, 0);
  const head = new THREE.SphereGeometry(0.12, 10, 8).translate(0, 0.2, 0.82);
  const towel = new THREE.PlaneGeometry(0.95, 1.9).rotateX(-Math.PI / 2).translate(0, 0.01, 0.1);
  const st = new THREE.CapsuleGeometry(0.17, 1.1, 3, 8).translate(0, 0.72, 0);
  const sth = new THREE.SphereGeometry(0.12, 10, 8).translate(0, 1.52, 0);
  const sw = new THREE.SphereGeometry(0.12, 10, 8).translate(0, 0.12, 0);
  const sws = new THREE.SphereGeometry(0.2, 10, 6).scale(1.3, 0.45, 0.8).translate(0, -0.02, 0);
  return { lying: mergeGeometries([g(body), g(head)]), towel: g(towel), standing: mergeGeometries([g(st), g(sth)]), swim: mergeGeometries([g(sw), g(sws)]) };
}

// ---------------------------------------------------------------- utilidades geométricas
// Ajuste de color de la ortofoto (brillo, saturación y contraste) una sola vez por hoja de 2.048 px y en un hilo
// de trabajo: hacerlo con el filtro del lienzo en cada trozo costaba decenas de ms en el hilo principal.
let _ofw = null, _ofq = new Map(), _ofn = 0;
function orthoFilter(bm) {
  try {
    if (!_ofw) {
      const src = `onmessage = (e) => { const { id, bm } = e.data; try { const c = new OffscreenCanvas(bm.width, bm.height); const x = c.getContext('2d');
        x.filter = 'brightness(0.74) saturate(1.15) contrast(1.08)'; x.drawImage(bm, 0, 0); bm.close();
        const S = 512, sc = new OffscreenCanvas(S, S), sx = sc.getContext('2d'); sx.drawImage(c, 0, 0, S, S); const small = sx.getImageData(0, 0, S, S).data;
        const out = c.transferToImageBitmap(); postMessage({ id, out, small, S }, [out, small.buffer]); }
        catch (err) { postMessage({ id, out: bm, raw: true }, [bm]); } };`;
      _ofw = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      _ofw.onmessage = (e) => { const r = _ofq.get(e.data.id); _ofq.delete(e.data.id); r?.(e.data.out, e.data.raw, e.data.small, e.data.S); };
    }
    const id = ++_ofn;
    return new Promise((res) => { _ofq.set(id, (out, raw, small, S) => res([out, !raw, small, S])); _ofw.postMessage({ id, bm }, [bm]); });
  } catch { return Promise.resolve([bm, false]); }
}

// tablazón de pantalán: tablas de 14 cm atravesadas con juntas, vetas, clavos y tonos distintos; los cantos
// (v < -40) son una tabla de remate y los pilotes (v < -55) madera oscura con la franja mojada
function plankMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPbrLoA: PBR.uPbrLoA, uPbrLoN: PBR.uPbrLoN, uPbrHiA: PBR.uPbrHiA, uPbrHiN: PBR.uPbrHiN, uPbrOn: PBR.uPbrOn });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPl; varying float vPy; varying vec3 vWPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPl = uv; vPy = position.y; vWPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPl; varying float vPy; varying vec3 vWPos; ${NOISE} ${PBR_GLSL}
      vec2 plN; float plW, plR;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 wood; plN = vec2(0.0); plW = 0.0; plR = 0.85;
      if (vPl.y < -55.0) { wood = vec3(0.24,0.19,0.14) * mix(0.55, 1.0, smoothstep(-0.2, 0.4, vPy)); }
      else if (vPl.y < -40.0) { wood = vec3(0.5,0.4,0.3); }
      else {
        float pi = floor(vPl.x / 0.14), pf = fract(vPl.x / 0.14);
        float tone = hsh(vec2(pi, floor(vPl.y / 2.4 + hsh(vec2(pi, 3.0)))));
        wood = mix(vec3(0.2,0.15,0.105), vec3(0.32,0.26,0.19), tone);   // madera curtida (lineal)
        float fd = uPbrOn * (1.0 - smoothstep(30.0, 80.0, length(vWPos - cameraPosition)));
        // fase 3: veta, nudos, clavos y relieve de la foto (Poly Haven «Weathered Planks»), una tabla de la foto por tabla
        // del pantalán: u recorre el ancho (la foto tiene unas nueve tablas por repetición) y v el largo
        if (fd > 0.01) {
          vec2 uw = vec2(vPl.x / (0.14 * 9.0), vPl.y / 1.26 + hsh(vec2(pi, 7.0)));
          vec4 a = pbrLoA(uw, 5.0), n = pbrLoN(uw, 5.0);
          wood *= mix(1.0, clamp(mix(pbrLum(a.rgb) / 0.0605, 1.0, 0.35), 0.45, 1.5), fd);
          plN = (n.rg * 2.0 - 1.0) * fd; plW = fd; plR = n.b;
        } else wood *= 0.9 + 0.1 * vnoise(vec2(vPl.y * 3.0, pi * 7.0));                 // veta
        wood *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.07, pf));                        // junta
        float cut = fract(vPl.y / 2.4 + hsh(vec2(pi, 3.0)));
        wood *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.012, cut));                        // testa de la tabla
        wood *= 0.85 + 0.15 * smoothstep(0.3, 0.7, vnoise(vPl * 0.4));                  // manchas de sol y agua
      }
      diffuseColor.rgb = wood;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, clamp(plR, 0.5, 1.0), plW);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (plW > 0.01) { vec3 nw = (vec4(normal, 0.0) * viewMatrix).xyz;
        // tangentes a partir de las derivadas de posición y uv: la tablazón puede ir en cualquier dirección
        vec3 p1 = dFdx(vWPos), p2 = dFdy(vWPos); vec2 t1 = dFdx(vPl), t2 = dFdy(vPl);
        vec3 tT = p1 * t2.y - p2 * t1.y, tB = p2 * t1.x - p1 * t2.x;
        if (dot(tT, tT) > 1e-12 && dot(tB, tB) > 1e-12) {
          nw = normalize(nw + (normalize(tT) * plN.x + normalize(tB) * plN.y) * 0.6); normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); } }`);
  };
  m.customProgramCacheKey = () => 'plank2-pbr';
  return m;
}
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
