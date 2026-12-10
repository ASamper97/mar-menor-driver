// Kit modular de fachadas: balcones con losa, ménsulas y barandilla, recercados y alféizares, contraventanas de
// lamas, aparatos de aire acondicionado, toldos, marcos de puerta con escalón, rejas, pilastras de comercio,
// cornisas, impostas y aleros. Todo son cajas instanciadas (un solo tipo de geometría) con el dibujo en el
// sombreador (lamas, rejilla, rayas, barrotes), de modo que el kit entero cuesta dos llamadas de dibujo.
//
// Las decisiones (qué ventana lleva balcón, contraventanas o aire acondicionado) salen de un hash entero que
// el sombreador de las fachadas (bld3) calcula igual, bit a bit: de cerca se ven las piezas en 3D y de lejos
// el sombreador pinta las mismas piezas en la pared, sin saltos al cambiar de distancia.
//
// Se aplica a cualquier edificio del mapa a partir de su tipo, altura y semilla: no hay nada modelado a mano.
import { buildingFamily, FAM_KIT } from './territory.js';
import * as THREE from 'three';
import { G } from './sky.js';

// ---------------------------------------------------------------- hash entero compartido con GLSL
export function kh(x) {
  x >>>= 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0; x ^= x >>> 16; return x >>> 0;
}
export function kr(bi, flo, sd, salt) {
  const inner = (((Math.imul(flo >>> 0, 19349663) >>> 0) + (Math.imul(salt >>> 0, 83492791) >>> 0)) >>> 0) ^ (sd >>> 0);
  const h = kh(((Math.imul(bi >>> 0, 73856093) >>> 0) ^ kh(inner)) >>> 0);
  return (h >>> 8) / 16777216;
}
export const KIT_GLSL = /* glsl */`
uint kh(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float kr(float bi, float flo, float sd, float salt){
  uint inner = (uint(flo)*19349663u + uint(salt)*83492791u) ^ uint(sd);
  uint h = kh((uint(bi)*73856093u) ^ kh(inner));
  return float(h >> 8u) / 16777216.0;
}
// reglas comunes del kit (mismas constantes en facades.js)
float kitBalP(float kind){ return kind==2. ? 0.5 : kind==0. ? 0.35 : kind==4. ? 0.3 : kind==9. ? 0.15 : kind==1. ? 0.12 : 0.0; }
float kitShutP(float kind){ return kind==1.||kind==6. ? 0.75 : kind==0. ? 0.55 : kind==2. ? 0.4 : kind==4. ? 0.25 : 0.0; }
`;
const kitBalP = (k) => k === 2 ? 0.5 : k === 0 ? 0.35 : k === 4 ? 0.3 : k === 9 ? 0.15 : k === 1 ? 0.12 : 0;
const kitShutP = (k) => k === 1 || k === 6 ? 0.75 : k === 0 ? 0.55 : k === 2 ? 0.4 : k === 4 ? 0.25 : 0;

// rejilla de fachada: debe coincidir con materials.js (buildingMaterial)
export function facadeGrid(kind, seedQ, lm) {
  if (lm) return { ground: lm.fh, fh: lm.fh, bay: 3.6, ww: 0.44 }; // lugar emblemático: plantas reales (landmarks.js)
  const ground = (kind === 2 || kind === 4 || kind === 10 || kind === 8) ? 3.8 : 3.0;
  const bay = kind === 10 ? 3.4 : (kind === 1 ? 4.2 : 3.3) + Math.floor(seedQ * 3) * 0.3;
  const ww = kind === 1 ? 0.36 : 0.44;
  return { ground, fh: 3.1, bay, ww };
}

// paletas (Cabo de Palos: casas encaladas con carpintería azul o verde)
export const SHUTTER_COLS = ['#2f5f8a', '#3f7a4a', '#24456b', '#6b4a2e', '#e9e6dd', '#4a8c8c'];
const TRIM_COLS = ['#f4f1ea', '#ebe5d6', '#d9cdb5', '#c9b99c'];
const AWNING_COLS = ['#2d6a4f', '#1f4e79', '#9b2c2c', '#d9cfb4', '#c58b2a'];
const RAIL_COLS = ['#262626', '#eeeeea', '#2e4a3a', '#262626'];
export const SHUTTER_GLSL = `vec3 kitShutCol(float i){ return i<0.5?vec3(0.184,0.373,0.541):i<1.5?vec3(0.247,0.478,0.29):i<2.5?vec3(0.141,0.271,0.42):i<3.5?vec3(0.42,0.29,0.18):i<4.5?vec3(0.914,0.902,0.867):vec3(0.29,0.549,0.549); }`;

// patrones de las cajas
export const PAT = { plain: 0, louver: 1, ac: 2, awning: 3, metal: 4, stone: 5, wood: 6, rail: 7, grille: 8, tile: 9, glass: 10 };

const CELL = 50;
function pip(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length / 2 - 1; i < p.length / 2; j = i++) {
    const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// ---------------------------------------------------------------- material del kit
function kitMaterial(cut) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uKitR = G.uKitR; sh.uniforms.uNight = G.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aPat; flat varying float vPat; varying vec3 vObj; varying vec3 vObjN; flat varying vec3 vScl; varying vec3 vKW; uniform float uKitR;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vPat = aPat; vObj = position; vObjN = normal;
      vScl = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vKW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
      // fuera del radio del kit la pieza se colapsa (sin descartes en el fragmento: conserva el test de profundidad temprano)
      vec3 kc = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float kj = fract(sin(dot(kc.xz, vec2(12.9898, 78.233))) * 43758.5453);
      float kdist = distance(kc.xz, cameraPosition.xz);
      // piezas pequeñas (alféizares, ménsulas, aparatos, rejas) solo hasta 70 m; el resto hasta el radio del kit
      float ksz = max(max(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)), length(instanceMatrix[2].xyz));
      if (kdist > uKitR - 14.0 * kj || (ksz < 1.0 && kdist > 60.0 + 10.0 * kj)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      flat varying float vPat; varying vec3 vObj; varying vec3 vObjN; flat varying vec3 vScl; varying vec3 vKW; uniform float uKitR, uNight;
      float khs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float kMetal; float kRough; vec3 kEmit;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      vec3 lp = vObj * vScl; // coordenadas locales en metros (centro de la caja)
      bool front = vObjN.z > 0.5;
      ${cut ? `if (vPat > 6.5 && vPat < 7.5) {
        // barandilla de barrotes: pasamanos, zócalo y barrotes cada 11 cm; el resto es hueco
        float y = vObj.y + 0.5;
        float bw = fwidth(lp.x / 0.11);
        bool solid = y > 0.93 || y < 0.07 || abs(fract(lp.x / 0.11) - 0.5) > 0.38 || abs(vObjN.y) > 0.5;
        // de lejos los barrotes son más finos que un píxel: trama ordenada con su cobertura media (sin muaré)
        if (bw > 0.45 && !(y > 0.93 || y < 0.07)) { vec2 f = mod(floor(gl_FragCoord.xy), 2.0); solid = (f.x + 2.0 * f.y) < 1.0; }
        if (!solid) discard;
      } else if (vPat > 7.5 && vPat < 8.5) {
        // reja de ventana: barrotes verticales cada 12 cm y dos pletinas
        float y = vObj.y + 0.5;
        bool solid = abs(y - 0.08) < 0.03 || abs(y - 0.92) < 0.03 || abs(fract(lp.x / 0.12) - 0.5) > 0.4 || abs(vObjN.y) > 0.5;
        if (!solid) discard;
      }` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      kMetal = 0.0; kRough = 0.8; kEmit = vec3(0.0);
      vec3 base = diffuseColor.rgb;
      if (vPat > 0.5 && vPat < 1.5) {
        // contraventana de lamas: bastidor y lamas inclinadas
        vec2 q = (vObj.xy + 0.5) * vScl.xy;
        float fr = step(0.05, q.x) * step(q.x, vScl.x - 0.05) * step(0.05, q.y) * step(q.y, vScl.y - 0.05);
        float sl = fract(q.y / 0.045);
        diffuseColor.rgb = base * mix(1.0, 0.72 + 0.28 * smoothstep(0.0, 0.7, sl), fr * float(front));
        diffuseColor.rgb *= 0.92 + 0.08 * khs(floor(q * vec2(3.0, 1.0)));
        kRough = 0.6;
      } else if (vPat > 1.5 && vPat < 2.5) {
        // aire acondicionado: carcasa clara, rejilla del ventilador y lamas laterales
        if (front) {
          vec2 q = (vObj.xy + 0.5) * vScl.xy; vec2 c = vec2(vScl.x * 0.36, vScl.y * 0.5);
          float r = length(q - c), R = vScl.y * 0.38;
          if (r < R) diffuseColor.rgb = base * (0.35 + 0.25 * step(0.5, fract(r * 55.0)));
          else if (q.x > vScl.x * 0.72 && q.x < vScl.x * 0.95) diffuseColor.rgb = base * (0.6 + 0.4 * step(0.5, fract(q.y * 30.0)));
        }
        diffuseColor.rgb *= 0.9 + 0.1 * (vObj.y + 0.5);
        kRough = 0.5;
      } else if (vPat > 2.5 && vPat < 3.5) {
        // toldo de rayas con faldón
        float st = step(0.5, fract(lp.x / 0.32));
        diffuseColor.rgb = mix(base, vec3(0.93, 0.91, 0.86), st * 0.85);
        kRough = 0.95;
      } else if (vPat > 3.5 && vPat < 4.5) {
        kMetal = 0.6; kRough = 0.45;
      } else if (vPat > 4.5 && vPat < 5.5) {
        // piedra / mármol del alféizar y de la losa del balcón
        diffuseColor.rgb = base * (0.9 + 0.1 * khs(floor(vKW.xz * 3.0 + vKW.y * 5.0)));
        kRough = 0.55;
      } else if (vPat > 5.5 && vPat < 6.5) {
        // puerta (fase 3): de cuarterones en relieve a dos hojas, de una hoja con montante de vidrio y reja, o de tablas
        vec2 q = (vObj.xy + 0.5) * vScl.xy, uvd = q / vScl.xy; float dv2 = vPat - 6.0;
        vec3 c = base * (0.88 + 0.08 * khs(floor(q * vec2(2.0, 8.0))));
        if (front) {
          if (dv2 < 0.1) {
            float lu = fract(uvd.x * 2.0), row = uvd.y < 0.4 ? 0.0 : uvd.y < 0.72 ? 1.0 : 2.0;
            vec2 pq = vec2(lu, uvd.y), lo = vec2(0.17, row == 0.0 ? 0.07 : row == 1.0 ? 0.46 : 0.78), hi = vec2(0.83, row == 0.0 ? 0.37 : row == 1.0 ? 0.69 : 0.94);
            vec2 e = min(pq - lo, hi - pq) * vec2(vScl.x * 0.5, vScl.y); float ed = min(e.x, e.y);
            if (ed > 0.0) c *= ed < 0.035 ? ((pq.x - lo.x < hi.x - pq.x) == (pq.y - lo.y > hi.y - pq.y) ? 0.74 : 1.14) : 1.05;
            c *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 0.012, abs(uvd.x - 0.5) * vScl.x));
          } else if (dv2 < 0.3) {
            if (uvd.y > 0.7 && uvd.y < 0.95 && uvd.x > 0.12 && uvd.x < 0.88) {
              float bars = step(0.43, abs(fract(uvd.x * 7.0) - 0.5));
              c = mix(vec3(0.05, 0.06, 0.07), vec3(0.1), bars); kMetal = 0.4 * (1.0 - bars); kRough = 0.08 + 0.5 * bars;
            } else { vec2 e = min(uvd - vec2(0.12, 0.08), vec2(0.88, 0.62) - uvd) * vScl.xy; if (e.x > 0.0 && e.y > 0.0) c *= min(e.x, e.y) < 0.03 ? 0.8 : 1.05; }
          } else c *= 0.82 + 0.18 * step(0.08, fract(q.x / 0.14));
          c *= 0.75 + 0.25 * smoothstep(0.0, 0.12, uvd.y);
          if (length((uvd - vec2(dv2 < 0.1 ? 0.43 : 0.84, 0.47)) * vScl.xy) < 0.03) { c = vec3(0.42, 0.33, 0.17); kMetal = 0.85; kRough = 0.35; }
        }
        diffuseColor.rgb = c;
        if (kMetal < 0.01) kRough = 0.65;
      } else if (vPat > 6.5 && vPat < 8.5) {
        kMetal = 0.5; kRough = 0.5;
      } else if (vPat > 9.5) {
        // vidrio de mirador: paños con junquillos claros, reflejo del cielo
        vec2 q = (vObj.xy + 0.5) * vScl.xy;
        float jx = step(0.04, fract(q.x / 0.62)) * step(fract(q.x / 0.62), 0.96), jy = step(0.05, fract(q.y / 0.55)) * step(fract(q.y / 0.55), 0.95);
        diffuseColor.rgb = mix(base, vec3(0.08, 0.1, 0.12), jx * jy * float(front));
        kMetal = 0.35 * jx * jy; kRough = mix(0.6, 0.06, jx * jy);
      } else if (vPat > 8.5) {
        // azulejo: cuadrícula de 15 cm con dos tonos
        vec2 q = vec2(lp.x + lp.z, lp.y) / 0.15; vec2 f = fract(q);
        float j = step(0.06, f.x) * step(0.06, f.y);
        diffuseColor.rgb = mix(vec3(0.78), base * (0.85 + 0.3 * khs(floor(q))), j);
        kRough = 0.25;
      } else {
        // enlucido / pintura: algo de grano y suciedad abajo
        diffuseColor.rgb = base * (0.94 + 0.06 * khs(floor(vKW.xz * 6.0 + vKW.y * 9.0)));
      }
      // las caras ocultas contra la pared, un poco más oscuras (sombra de contacto en las aristas)
      diffuseColor.rgb *= 1.0 - 0.25 * float(vObjN.z < -0.5);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = kRough;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = kMetal;`);
  };
  m.customProgramCacheKey = () => cut ? 'kit3c' : 'kit3';
  return m;
}
function kitDepthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uKitR = G.uKitR;
    sh.uniforms.uCamXZ = G.uKitCam;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aPat; flat varying float vPat; varying vec3 vObj; varying vec3 vObjN; flat varying vec3 vScl; uniform float uKitR; uniform vec2 uCamXZ;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPat = aPat; vObj = position; vObjN = normal; vScl = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 kc = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; if (distance(kc.xz, uCamXZ) > uKitR) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      flat varying float vPat; varying vec3 vObj; varying vec3 vObjN; flat varying vec3 vScl;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      vec3 lp = vObj * vScl;
      if (vPat > 6.5 && vPat < 7.5) { float y = vObj.y + 0.5; if (!(y > 0.93 || y < 0.07 || abs(fract(lp.x / 0.11) - 0.5) > 0.38 || abs(vObjN.y) > 0.5)) discard; }
      else if (vPat > 7.5 && vPat < 8.5) { float y = vObj.y + 0.5; if (!(abs(y - 0.08) < 0.03 || abs(y - 0.92) < 0.03 || abs(fract(lp.x / 0.12) - 0.5) > 0.4 || abs(vObjN.y) > 0.5)) discard; }`);
  };
  m.customProgramCacheKey = () => 'kitdepth3';
  return m;
}

// ---------------------------------------------------------------- lote instanciado global (crece según haga falta)
class Batch {
  constructor(scene, mat, cast, depthMat) {
    this.scene = scene; this.mat = mat; this.cast = cast; this.depthMat = depthMat; this.cap = 0; this.mesh = null; this.n = 0;
  }
  ensure(n) {
    if (n <= this.cap) return;
    const cap = Math.max(n, Math.ceil(this.cap * 1.5), 2048);
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const pat = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); pat.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPat', pat);
    const m = new THREE.InstancedMesh(geo, this.mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = this.cast; m.receiveShadow = true; m.count = 0;
    if (this.depthMat) m.customDepthMaterial = this.depthMat;
    if (this.cast) m.layers.enable(2); // en el reflejo solo losas, cornisas y toldos
    m.renderOrder = -1; // antes que las fachadas: lo que tapan no se sombrea dos veces
    m.userData.kit = true;
    this.scene.add(m); this.mesh = m; this.cap = cap;
  }
  fill(blocks) {
    let n = 0; for (const b of blocks) n += b.n;
    if (!n && !this.mesh) { this.n = 0; return; }
    this.ensure(n);
    const M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array, P = this.mesh.geometry.attributes.aPat.array;
    let o = 0;
    for (const b of blocks) {
      M.set(b.m.subarray(b.s * 16, (b.s + b.n) * 16), o * 16);
      C.set(b.c.subarray(b.s * 3, (b.s + b.n) * 3), o * 3);
      P.set(b.p.subarray(b.s, b.s + b.n), o);
      o += b.n;
    }
    this.mesh.count = n; this.n = n;
    this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, n * 16); this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.clearUpdateRanges(); this.mesh.instanceColor.addUpdateRange(0, n * 3); this.mesh.instanceColor.needsUpdate = true;
    const pa = this.mesh.geometry.attributes.aPat; pa.clearUpdateRanges(); pa.addUpdateRange(0, n); pa.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- generación por trozo
const COLS = new Map();
const colOf = (hex) => { let c = COLS.get(hex); if (!c) { const t = new THREE.Color(hex); COLS.set(hex, c = [t.r, t.g, t.b]); } return c; };
const STRIDE = 13; // px py pz tx tz w h d r g b pat tilt

class Emitter {
  constructor() { this.cells = new Map(); }
  cell(x, z) {
    const k = Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
    let c = this.cells.get(k); if (!c) this.cells.set(k, c = { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, cast: [], nc: [], cut: [] });
    return c;
  }
  // caja de w × h × d con la base centrada en (px, py, pz), alineada con la pared (t: tangente, n: normal exterior)
  box(cast, px, py, pz, tx, tz, w, h, d, col, pat, tilt = 0) {
    const c = this.cell(px, pz), cc = colOf(col);
    (pat === PAT.rail || pat === PAT.grille ? c.cut : cast ? c.cast : c.nc).push(px, py, pz, tx, tz, w, h, d, cc[0], cc[1], cc[2], pat, tilt);
  }
  *pack() {
    // por tipo (sombra / sin sombra), las celdas contiguas en un solo array; cede el paso cada 1.500 cajas
    const out = {};
    for (const kind of ['cast', 'nc', 'cut']) {
      let n = 0; for (const c of this.cells.values()) n += c[kind].length / STRIDE;
      const m = new Float32Array(n * 16), col = new Float32Array(n * 3), p = new Float32Array(n), cells = [];
      let o = 0;
      for (const c of this.cells.values()) {
        const L = c[kind]; if (!L.length) continue;
        cells.push({ x: c.x, z: c.z, s: o, n: L.length / STRIDE });
        for (let i = 0; i < L.length; i += STRIDE) {
          const px = L[i], py = L[i + 1], pz = L[i + 2], tx = L[i + 3], tz = L[i + 4], w = L[i + 5], h = L[i + 6], d = L[i + 7], tilt = L[i + 12];
          // base (-t, up, n): con la tangente invertida el sistema queda dextrógiro
          const nx = tz, nz = -tx, ct = Math.cos(tilt), st = Math.sin(tilt);
          const Xx = -tx * w, Xz = -tz * w;
          // inclinación (toldos): gira el eje vertical y el de profundidad alrededor de la tangente
          const Yx = nx * st * h, Yy = ct * h, Yz = nz * st * h;
          const Zx = nx * ct * d, Zy = -st * d, Zz = nz * ct * d;
          const j = o * 16;
          m[j] = Xx; m[j + 1] = 0; m[j + 2] = Xz; m[j + 3] = 0;
          m[j + 4] = Yx; m[j + 5] = Yy; m[j + 6] = Yz; m[j + 7] = 0;
          m[j + 8] = Zx; m[j + 9] = Zy; m[j + 10] = Zz; m[j + 11] = 0;
          m[j + 12] = px + (Yx + Zx) * 0.5; m[j + 13] = py + (Yy + Zy) * 0.5; m[j + 14] = pz + (Yz + Zz) * 0.5; m[j + 15] = 1;
          col[o * 3] = L[i + 8]; col[o * 3 + 1] = L[i + 9]; col[o * 3 + 2] = L[i + 10];
          p[o] = L[i + 11]; o++;
          if (o % 3000 === 0) yield;
        }
      }
      out[kind] = { m, c: col, p, cells, n };
    }
    return out;
  }
}

export class FacadeKit {
  constructor(scene, terrain, buildingKinds, quality) {
    this.T = terrain; this.kinds = buildingKinds; this.q = quality;
    this.R = quality.kitR || 0;
    G.uKitR.value = this.R;
    this.enabled = this.R > 0;
    if (!this.enabled) return;
    const mat = kitMaterial(false), cmat = kitMaterial(true), dmat = kitDepthMaterial();
    // macizas con sombra, macizas sin sombra y recortadas (barandillas y rejas, las únicas con discard)
    this.cast = new Batch(scene, mat, true, dmat);
    this.nc = new Batch(scene, mat, false, null);
    this.cut = new Batch(scene, cmat, true, dmat);
    this.dirty = true; this.last = null;
  }

  // piezas del kit para los edificios de un trozo (misma recorrida de aristas que World.buildingsGeo).
  // around: edificios del trozo y de los vecinos, para no poner ventanas en las medianeras
  build(list, around = list) {
    const j = this.job(list, around); let r; while ((r = j.step(1e9)) === undefined); return r;
  }
  // por partes: step(ms) devuelve undefined mientras quede trabajo y luego el kit (o null)
  job(list, around = list) {
    const it = this.gen(list, around);
    return { step: (ms) => { const t0 = performance.now(); for (;;) { const r = it.next(); if (r.done) return r.value; if (performance.now() - t0 > ms) return undefined; } } };
  }
  *gen(list, around) {
    if (!this.enabled || !list || !list.length) return null;
    const T = this.T, E = new Emitter();
    // rejilla de 20 m con los edificios cercanos y su cota de coronación
    const grid = new Map(), tops = new Map();
    const topOf = (o) => { let t = tops.get(o); if (t === undefined) { let bs = Infinity; for (let q = 0; q < o.p.length / 2; q++) bs = Math.min(bs, T.heightAt(o.p[q * 2], o.p[q * 2 + 1])); if (bs < -0.3) bs = Math.max(bs, 0.4); t = bs + o.h; tops.set(o, t); } return t; };
    for (const o of around) {
      if (o.hidden) continue;
      for (let gx = Math.floor(o.bbox[0] / 20); gx <= Math.floor(o.bbox[2] / 20); gx++) for (let gz = Math.floor(o.bbox[1] / 20); gz <= Math.floor(o.bbox[3] / 20); gz++) {
        const k = gx + ',' + gz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o);
      }
    }
    yield;
    // cota absoluta hasta la que la pared queda tapada por un vecino en el punto (x, z)
    const cover = (self, x, z) => {
      let h = -Infinity;
      for (const o of grid.get(Math.floor(x / 20) + ',' + Math.floor(z / 20)) || []) {
        if (o === self || x < o.bbox[0] || x > o.bbox[2] || z < o.bbox[1] || z > o.bbox[3] || !pip(x, z, o.p)) continue;
        h = Math.max(h, topOf(o));
      }
      return h;
    };
    for (const b of list) {
      yield;
      if (b.hidden) continue;
      const p = b.p, n = p.length / 2; if (n < 3) continue;
      const kind = b.lm ? 2 : this.kinds.indexOf(b.kind);
      if (kind === 3 || kind === 5 || kind === 7) continue;
      let area = 0; for (let q = 0; q < n; q++) { const r = (q + 1) % n; area += p[q * 2] * p[r * 2 + 1] - p[r * 2] * p[q * 2 + 1]; }
      const ccw = area > 0;
      let base = Infinity; for (let q = 0; q < n; q++) base = Math.min(base, T.heightAt(p[q * 2], p[q * 2 + 1]));
      if (base < -0.3) base = Math.max(base, 0.4);
      const H = b.h;
      const seed = ((b.i * 2654435761) >>> 0) / 4294967296;
      const sd = Math.round(Math.fround(seed) * 4096), seedQ = sd / 4096;
      const { ground, fh, bay, ww } = facadeGrid(kind, seedQ, b.lm);
      const roofT = b.roof && n === 4 ? 1 : 0;
      // estilo del edificio
      // paletas de la familia territorial (territory.js); la costera usa las de Cabo de Palos
      const fam = buildingFamily(b, T), FK = FAM_KIT[fam];
      const pick = (arr, salt) => arr[Math.floor(kr(0, 0, sd, salt) * arr.length)];
      const trim = pick(FK ? FK.trim : TRIM_COLS, 10);
      const shutOn = kr(0, 0, sd, 7) < kitShutP(kind);
      // la puerta usa el color de carpintería del sombreador (mismo índice), así coinciden de cerca y de lejos
      const shutCol = FK && kr(0, 0, sd, 16) < 0.7 ? pick(FK.shut, 8) : SHUTTER_COLS[Math.floor(kr(0, 0, sd, 8) * SHUTTER_COLS.length)];
      const doorCol = SHUTTER_COLS[Math.floor(kr(0, 0, sd, 8) * SHUTTER_COLS.length)];
      const railCol = pick(FK ? FK.rail : RAIL_COLS, 11);
      const awnCol = pick(FK ? FK.awn : AWNING_COLS, 12);
      const miradorP = FK ? FK.mirador : 0;
      const towers = kind === 10 || kind === 8;
      let u = 0;
      for (let q = 0; q < n; q++) {
        const a = ccw ? q : n - 1 - q, bq = ccw ? (q + 1) % n : (n - 2 - q + n) % n;
        const ax = p[a * 2], az = p[a * 2 + 1], bx = p[bq * 2], bz = p[bq * 2 + 1];
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
        const tx = (bx - ax) / L, tz = (bz - az) / L, nx = tz, nz = -tx;
        const u0 = u, u1 = u + L; u += L;
        if (L < 1.6) continue;
        if (L > 25) yield; // manzanas grandes: cede el paso también entre fachadas
        const at = (uu, z = 0) => [ax + tx * (uu - u0) + nx * z, az + tz * (uu - u0) + nz * z];
        // medianeras: la pieza solo se pone si en su punto la pared asoma por encima del vecino
        const cov = new Map();
        const covAt = (uu) => { const kq = Math.round(uu * 2); let c = cov.get(kq); if (c === undefined) { const [x, zz] = at(uu, 0.6); c = cover(b, x, zz); cov.set(kq, c); } return c; };
        const put = (cast, uu, y, z, w, h, d, col, pat, tilt) => {
          if (base + y < covAt(uu) + 0.1 || (w > 2.5 && (base + y < covAt(uu - w / 2 + 0.3) + 0.1 || base + y < covAt(uu + w / 2 - 0.3) + 0.1))) return;
          const [x, zz] = at(uu, z); E.box(cast, x, base + y, zz, tx, tz, w, h, d, col, pat, tilt);
        };
        // cornisa bajo el peto o alero en las cubiertas inclinadas
        if (H >= 4.5) {
          if (roofT) put(true, (u0 + u1) / 2, H - 0.12, 0, L + 0.5, 0.14, 0.42, '#efe9dc', PAT.stone);
          else put(true, (u0 + u1) / 2, H - 0.58, 0, L, 0.2, 0.2, trim, PAT.stone);
        }
        if (towers) {
          // torres de La Manga: terrazas corridas con barandilla, una por planta
          for (let fl = 0; ground + (fl + 1) * fh < H - 0.6; fl++) {
            const y = ground + fl * fh;
            put(true, (u0 + u1) / 2, y - 0.05, 0, L, 0.16, 1.3, '#ecebe6', PAT.stone);
            // antepecho macizo de obra con pasamanos (lo habitual en los bloques de La Manga y Cartagena); con
            // barandillas recortadas costaba ~4 ms de GPU en Cartagena (miles de paños con discard)
            put(false, (u0 + u1) / 2, y + 0.11, 1.2, L, 0.95, 0.1, trim, PAT.plain);
            put(false, (u0 + u1) / 2, y + 1.06, 1.18, L, 0.05, 0.14, railCol === '#eeeeea' ? '#9a9da1' : railCol, PAT.metal);
          }
          continue;
        }
        // planta baja
        if (kind === 1 || kind === 6 || kind === 0) {
          // casas: puerta cada 7 m (franja 0,15–0,32) y ventanas con reja entre medias
          for (let k = Math.floor(u0 / 7); k * 7 < u1; k++) {
            const dc = (k + 0.235) * 7, dw = 0.17 * 7;
            if (dc - dw / 2 - 0.15 < u0 || dc + dw / 2 + 0.15 > u1 || 2.2 > H - 0.2) continue;
            put(false, dc - dw / 2 - 0.06, 0, 0, 0.12, 2.32, 0.08, trim, PAT.stone);
            put(false, dc + dw / 2 + 0.06, 0, 0, 0.12, 2.32, 0.08, trim, PAT.stone);
            put(false, dc, 2.2, 0, dw + 0.24, 0.14, 0.1, trim, PAT.stone);
            put(false, dc, -0.1, 0, dw + 0.5, 0.18, 0.38, '#bdb6aa', PAT.stone);
            // modelo de puerta (cuarterones, montante acristalado o tablas): misma elección que el sombreador de fachada
            const dm = kr(0, 0, sd, 15);
            put(false, dc, 0.02, 0.005, dw, 2.16, 0.03, doorCol, PAT.wood + (dm < 0.45 ? 0 : dm < 0.75 ? 0.2 : 0.4));
          }
          if (ground <= H - 0.6) for (let bi = Math.floor(u0 / bay); bi * bay < u1; bi++) {
            const x0 = (bi + 0.3) * bay, x1 = (bi + 0.7) * bay, xc = (x0 + x1) / 2, w = x1 - x0;
            if (x0 - 0.2 < u0 || x1 + 0.2 > u1) continue;
            const door0 = (Math.floor(x0 / 7) + 0.15) * 7, door1 = (Math.floor(x0 / 7) + 0.32) * 7, door2 = (Math.floor(x1 / 7) + 0.15) * 7, door3 = (Math.floor(x1 / 7) + 0.32) * 7;
            if ((x1 > door0 && x0 < door1) || (x1 > door2 && x0 < door3)) continue;
            put(false, xc, 0.84, 0, w + 0.3, 0.06, 0.15, '#d8d2c6', PAT.stone);
            put(false, x0 - 0.06, 0.9, 0, 0.12, 1.26, 0.06, trim, PAT.stone);
            put(false, x1 + 0.06, 0.9, 0, 0.12, 1.26, 0.06, trim, PAT.stone);
            put(false, xc, 2.1, 0, w + 0.24, 0.12, 0.08, trim, PAT.stone);
            if (kr(bi, 0, sd, 5) < 0.55) put(false, xc, 0.9, 0.1, w, 1.2, 0.03, railCol === '#eeeeea' ? '#262626' : railCol, PAT.grille);
          }
        } else if (ground <= H - 0.3) {
          // locales: pilastras cada 5,5 m e imposta sobre el rótulo
          for (let k = Math.ceil(u0 / 5.5); k * 5.5 <= u1; k++) {
            const x = k * 5.5; if (x - 0.35 < u0 || x + 0.35 > u1) continue;
            put(false, x, 0, 0, 0.62, 3.0, 0.12, trim, kr(k, 0, sd, 13) < 0.3 ? PAT.tile : PAT.stone);
          }
          put(false, (u0 + u1) / 2, 3.62, 0, L, 0.1, 0.12, trim, PAT.stone);
        }
        // plantas altas
        const hw = ww * 0.5 * bay;
        for (let fl = 0; ground + fl * fh + 0.8 * fh <= H - 0.6; fl++) {
          const yb = ground + fl * fh, y0 = yb + 0.22 * fh, y1 = yb + 0.8 * fh;
          for (let bi = Math.floor(u0 / bay); bi * bay < u1; bi++) {
            const uc = (bi + 0.5) * bay;
            if (uc - hw - 0.2 < u0 || uc + hw + 0.2 > u1) continue; // la ventana no cabe en esta pared
            const balc = kr(bi, fl, sd, 1) < kitBalP(kind) && uc - hw - 0.5 >= u0 && uc + hw + 0.5 <= u1;
            const wy0 = balc ? yb + 0.02 * fh : y0;
            // recercado
            put(false, uc - hw - 0.06, wy0, 0, 0.12, y1 - wy0 + 0.06, 0.07, trim, PAT.stone);
            put(false, uc + hw + 0.06, wy0, 0, 0.12, y1 - wy0 + 0.06, 0.07, trim, PAT.stone);
            put(true, uc, y1, 0, 2 * hw + 0.24, 0.14, 0.1, trim, PAT.stone);
            if (balc && fl <= 2 && kr(bi, fl, sd, 17) < miradorP) {
              // mirador acristalado (Cartagena y La Unión): vuelo con zócalo, paños de vidrio con junquillos y tejadillo
              const bw = 2 * hw + 0.7, bd = 0.7, mh = y1 - yb + 0.25, fc = kr(0, 0, sd, 18) < 0.6 ? '#f1eee6' : shutCol;
              put(true, uc, yb - 0.12, 0, bw + 0.1, 0.16, bd + 0.06, '#e4e0d8', PAT.stone);
              put(true, uc, yb + 0.04, 0, bw, 0.7, bd, fc, PAT.plain);
              put(true, uc, yb + 0.74, bd - 0.02, bw, mh - 0.74, 0.05, fc, PAT.glass);
              if (base + yb >= covAt(uc) + 0.1) for (const sgn of [-1, 1]) { const [x, zz] = at(uc + sgn * (bw / 2 - 0.02), bd / 2); E.box(true, x, base + yb + 0.74, zz, nx, nz, bd - 0.06, mh - 0.74, 0.04, fc, PAT.glass); }
              put(true, uc, yb + mh + 0.04, 0, bw + 0.12, 0.12, bd + 0.1, fc, PAT.plain);
            } else if (balc) {
              // balcón: losa con canto, ménsulas y barandilla en tres lados
              const bw = 2 * hw + 0.9, bd = 0.85;
              put(true, uc, yb - 0.1, 0, bw, 0.14, bd, '#e4e0d8', PAT.stone);
              put(false, uc - bw / 2 + 0.25, yb - 0.38, 0, 0.12, 0.28, bd * 0.7, '#ddd8cf', PAT.stone);
              put(false, uc + bw / 2 - 0.25, yb - 0.38, 0, 0.12, 0.28, bd * 0.7, '#ddd8cf', PAT.stone);
              put(true, uc, yb + 0.04, bd - 0.04, bw, 1.0, 0.035, railCol, PAT.rail);
              // laterales: cajas giradas (la tangente pasa a ser la normal)
              if (base + yb >= covAt(uc) + 0.1) for (const s of [-1, 1]) {
                const [x, zz] = at(uc + s * (bw / 2 - 0.02), bd / 2);
                E.box(true, x, base + yb + 0.04, zz, nx, nz, bd - 0.06, 1.0, 0.035, railCol, PAT.rail);
              }
              if (kr(bi, fl, sd, 4) < 0.3) put(true, uc, y1 + 0.32, 0, bw - 0.1, 0.03, 1.05, awnCol, PAT.awning, 0.42);
            } else {
              // alféizar de piedra
              put(false, uc, y0 - 0.07, 0, 2 * hw + 0.3, 0.07, 0.16, '#d6d0c4', PAT.stone);
              // contraventanas de lamas abiertas a los lados
              if (shutOn && kr(bi, fl, sd, 3) < 0.85) {
                put(false, uc - hw - 0.12 - hw * 0.5, y0, 0.01, hw * 0.96, y1 - y0, 0.04, shutCol, PAT.louver);
                put(false, uc + hw + 0.12 + hw * 0.5, y0, 0.01, hw * 0.96, y1 - y0, 0.04, shutCol, PAT.louver);
              }
            }
            // aparato de aire acondicionado a un lado (regla igual en el sombreador)
            const acx = uc - hw - (shutOn && !balc ? hw + 0.65 : 0.7);
            if (kind !== 1 && kr(bi, fl, sd, 2) < 0.16 && acx - 0.45 >= u0) {
              put(false, acx, y0 + 0.15, 0, 0.8, 0.55, 0.28, '#dcdedf', PAT.ac);
              put(false, acx, y0 + 0.07, 0, 0.7, 0.05, 0.3, '#8a8c8e', PAT.metal);
            }
          }
        }
      }
    }
    if (!E.cells.size) return null;
    const out = yield* E.pack();
    this.dirty = true;
    return out;
  }

  // sube a la GPU solo las celdas dentro del radio del kit
  update(camPos, chunks) {
    if (!this.enabled) return;
    G.uKitCam.value.set(camPos.x, camPos.z); // la cámara de sombras no es la del jugador
    if (!this.dirty && this.last && Math.hypot(camPos.x - this.last.x, camPos.z - this.last.z) < 10) return;
    this.dirty = false; this.last = { x: camPos.x, z: camPos.z };
    const r2 = (this.R + CELL * 0.75) ** 2, bc = [], bn = [], bx = [];
    for (const c of chunks) {
      const k = c.kit; if (!k || c.disposed) continue;
      for (const [arr, out] of [[k.cast, bc], [k.nc, bn], [k.cut, bx]]) for (const cl of arr.cells) {
        const dx = cl.x - camPos.x, dz = cl.z - camPos.z;
        if (dx * dx + dz * dz < r2) out.push({ m: arr.m, c: arr.c, p: arr.p, s: cl.s, n: cl.n });
      }
    }
    this.cast.fill(bc); this.nc.fill(bn); this.cut.fill(bx);
  }
}
