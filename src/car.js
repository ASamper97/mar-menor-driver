// Coches: modelo procedural con pintura metalizada y física de conducción con deslizamiento de neumáticos.
import * as THREE from 'three';
import { addNightLight } from './nightlight.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './sky.js';
import { carBody, splitGroups, carTexture, WHITE_UV, paintMask } from './carbody.js';

export const CARS = [
  { id: 'calima', name: 'Calima', desc: 'Compacto ágil, ideal para el casco de Cartagena (modelo 3D: Daniel Zhabotinsky, CC BY 4.0)', color: '#a8140f', style: 'hatch', gltf: 'assets/models/car_milano95.glb', L: 3.95, W: 1.78, belt: 0.98, roof: 1.48, wb: 2.55, power: 0.9, top: 52, drive: 'fwd', mass: 1150 },
  { id: 'salitre', name: 'Salitre', desc: 'Berlina tranquila para la autovía del Mar Menor (modelo 3D: Daniel Zhabotinsky, CC BY 4.0)', color: '#e9e8e3', style: 'sedan', gltf: 'assets/models/car_kiri94.glb', L: 4.6, W: 1.84, belt: 1.0, roof: 1.45, wb: 2.8, power: 1.05, top: 60, drive: 'fwd', mass: 1420 },
  { id: 'levante', name: 'Levante', desc: 'Deportivo de propulsión trasera: derrapa con estilo (modelo 3D: Daniel Zhabotinsky, CC BY 4.0)', color: '#1d4fa8', style: 'coupe', gltf: 'assets/models/car_libeccio91.glb', L: 4.1, W: 1.86, belt: 0.86, roof: 1.27, wb: 2.6, power: 1.55, top: 74, drive: 'rwd', mass: 1380 },
  { id: 'calblanque', name: 'Calblanque', desc: 'Todocamino para pistas y calas de tierra (modelo 3D: Daniel Zhabotinsky, CC BY 4.0)', color: '#4f6b3a', style: 'suv', gltf: 'assets/models/car_urban10.glb', L: 4.4, W: 1.9, belt: 1.15, roof: 1.72, wb: 2.7, power: 1.15, top: 56, drive: 'awd', mass: 1650 },
  { id: 'caldero', name: 'Caldero', desc: 'Furgoneta de reparto: lenta, pesada y muy útil (modelo 3D: Daniel Zhabotinsky, CC BY 4.0)', color: '#f1c232', style: 'van', gltf: 'assets/models/car_frenchvan.glb', L: 4.4, W: 1.95, belt: 1.15, roof: 2.0, wb: 3.0, power: 0.95, top: 46, drive: 'fwd', mass: 1850 },
  { id: 'mistral', name: 'Mistral GT', desc: 'Prototipo eléctrico con interior completo (modelo 3D: Eric Chadwick, CC BY 4.0)', color: '#8e1020', style: 'coupe', gltf: 'assets/models/concept-car.glb', L: 4.36, W: 2.0, belt: 0.86, roof: 1.15, wb: 2.8, power: 1.7, top: 80, drive: 'rwd', mass: 1600 },
  { id: 'flamenco', name: 'Flamenco', desc: 'Biplaza rosa salinas para el paseo de La Manga (modelo 3D: Daniel Zhabotinsky, CC BY 4.0)', color: '#e77fa0', style: 'cabrio', gltf: 'assets/models/car_lolita91.glb', L: 4.05, W: 1.8, belt: 0.88, roof: 1.25, wb: 2.5, power: 1.25, top: 64, drive: 'rwd', mass: 1200 },
  { id: 'brisa', name: 'Brisa', desc: 'Utilitario propio del juego, modelado en Blender por código (tools/blender/car_brisa.py)', color: '#b3261e', style: 'hatch', gltf: 'assets/models/car_brisa.glb', L: 3.95, W: 1.76, belt: 0.98, roof: 1.45, wb: 2.48, power: 0.92, top: 53, drive: 'fwd', mass: 1120 },
];

// pintura con la textura de detalle del modelo; los faros (R) y pilotos (G) del mapa de luces se encienden aparte
export function paintMat(color, style, opts = {}) {
  const tx = carTexture(style);
  // pintura metalizada salvo los colores lisos (blanco, amarillo); con interior, la chapa es de doble cara y
  // sus caras interiores hacen de guarnecido oscuro (se ven a través de las lunas tintadas)
  const solid = /^#(e|f|d)[0-9a-f]{5}$/i.test(String(color)) && !/^#e7/i.test(String(color));
  const inner = !!opts.inner;
  const m = new THREE.MeshPhysicalMaterial({ color, map: tx.map, emissiveMap: tx.emi, emissive: 0xffffff, metalness: solid ? 0.0 : 0.32, roughness: solid ? 0.36 : 0.3, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.0, side: inner ? THREE.DoubleSide : THREE.FrontSide, shadowSide: THREE.BackSide });
  const uH = { value: new THREE.Color(0, 0, 0) }, uT = { value: new THREE.Color(0, 0, 0) };
  m.onBeforeCompile = (sh) => {
    paintMask(sh);
    sh.uniforms.uHeadC = uH; sh.uniforms.uTailC = uT;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHeadC, uTailC;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${inner ? 'if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.07, 0.065, 0.06);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      // faros y pilotos: lente lisa sobre reflector (brillo de vidrio aunque estén apagados)
      vec4 emL0 = texture2D( emissiveMap, vEmissiveMapUv );
      roughnessFactor = mix( roughnessFactor, 0.04, max( emL0.r, emL0.g ) );`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = mix( metalnessFactor, 0.6, emL0.r );`)
      .replace('#include <emissivemap_fragment>', `vec4 emL = texture2D( emissiveMap, vEmissiveMapUv ); totalEmissiveRadiance = emL.r * uHeadC + emL.g * uTailC;`);
  };
  m.customProgramCacheKey = () => 'carpaint3m' + (inner ? 'i' : '') + (solid ? 's' : '');
  // objetos con la misma interfaz que los materiales antiguos de faros y pilotos
  const head = { set emissiveIntensity(v) { uH.value.setRGB(1.0, 0.95, 0.85).multiplyScalar(v * 0.6); }, userData: {} };
  const tail = { set emissiveIntensity(v) { uT.value.setRGB(1.0, 0.06, 0.04).multiplyScalar(v * 0.8); }, userData: {} };
  addNightLight(m, 'pm' + (inner ? 'i' : '') + (solid ? 's' : ''));
  return { m, head, tail };
}
const paintCache = new Map();
function paint(color) {
  if (!paintCache.has(color)) paintCache.set(color, addNightLight(new THREE.MeshPhysicalMaterial({ color, metalness: 0.0, roughness: 0.4, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.0 }), 'pp'));
  return paintCache.get(color);
}
const MAT = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0a0f13, metalness: 0.25, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.15 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.9 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: 0.9, roughness: 0.25 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }),
  interior: new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.8 }),
};
function headMat() { const m = new THREE.MeshStandardMaterial({ color: 0xeeeeee, emissive: 0xfff6e0, emissiveIntensity: 0.2, roughness: 0.1, metalness: 0.3 }); m.userData.own = true; return m; }
function tailMat() { const m = new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0xff1a10, emissiveIntensity: 0.3, roughness: 0.2 }); m.userData.own = true; return m; }

// cuerpo: secciones con esquinas redondeadas y "tumblehome", perfil lateral por estilo
export function loftBody(spec) {
  const { L, W, belt, style } = spec, segs = 36, ring = 24;
  const y0 = 0.26;
  const S = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
  const prof = (t) => { // t: 0 delante, 1 detrás
    const nose = style === 'coupe' || style === 'cabrio' ? 0.6 : style === 'van' ? 0.86 : style === 'suv' ? 0.8 : 0.7;
    const tail = style === 'sedan' ? 0.93 : style === 'van' || style === 'suv' ? 1.0 : style === 'hatch' ? 0.98 : 0.9;
    // capó que sube hacia el parabrisas y maletero que cae ligeramente
    let top = belt * (nose + (1 - nose) * S(0, 0.3, t));
    top = top * (1 - S(0.86, 1, t)) + belt * tail * S(0.86, 1, t);
    top -= 0.05 * Math.exp(-(((t - 0.03) / 0.03) ** 2)); // labio del paragolpes
    const endT = Math.min(t, 1 - t);
    const w = W / 2 * (0.86 + 0.14 * Math.sin(Math.min(1, endT / 0.16) * Math.PI / 2));
    const bottom = y0 + (endT < 0.09 ? (0.09 - endT) * 1.6 : 0);
    return { top, w, bottom };
  };
  const pos = [], idx = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs, z = L / 2 - t * L, { top, w, bottom } = prof(t);
    for (let r = 0; r < ring; r++) {
      const a = r / ring * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      const x0 = Math.sign(c) * Math.pow(Math.abs(c), 0.32);
      const yy = Math.sign(sn) * Math.pow(Math.abs(sn), 0.42);
      const tumble = yy > 0 ? 1 - 0.1 * yy * yy : 1 - 0.06 * yy * yy;
      const y = (top + bottom) / 2 + yy * (top - bottom) / 2;
      pos.push(x0 * w * tumble, y, z);
    }
  }
  for (let s = 0; s < segs; s++) for (let r = 0; r < ring; r++) {
    const a = s * ring + r, b = s * ring + (r + 1) % ring, c = a + ring, d = b + ring;
    idx.push(a, b, c, b, d, c);
  }
  const capF = pos.length / 3; pos.push(0, (prof(0).top + prof(0).bottom) / 2, L / 2);
  const capB = pos.length / 3; pos.push(0, (prof(1).top + prof(1).bottom) / 2, -L / 2);
  for (let r = 0; r < ring; r++) { idx.push(capF, (r + 1) % ring, r); idx.push(capB, segs * ring + r, segs * ring + (r + 1) % ring); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function cabin(spec) {
  const { L, W, belt, roof, style } = spec;
  let zA, zB, zC, zD;
  if (style === 'van') { zA = L / 2 - 0.55; zB = L / 2 - 1.15; zC = -L / 2 + 0.12; zD = -L / 2 + 0.05; }
  else if (style === 'suv') { zA = L * 0.22; zB = L * 0.06; zC = -L * 0.4; zD = -L * 0.46; }
  else if (style === 'hatch') { zA = L * 0.2; zB = L * 0.02; zC = -L * 0.36; zD = -L * 0.47; }
  else if (style === 'sedan') { zA = L * 0.18; zB = L * 0.02; zC = -L * 0.2; zD = -L * 0.33; }
  else { zA = L * 0.12; zB = -L * 0.06; zC = -L * 0.22; zD = -L * 0.38; }
  const wb = W / 2 * 0.93, wt = W / 2 * (style === 'van' ? 0.9 : 0.74);
  const yb = belt - 0.02, yt = roof;
  const v = [
    [-wb, yb, zA], [wb, yb, zA], [wb, yb, zD], [-wb, yb, zD],
    [-wt, yt, zB], [wt, yt, zB], [wt, yt, zC], [-wt, yt, zC],
  ];
  const quad = (a, b, c, d) => [...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[d]];
  const glass = new THREE.BufferGeometry(), top = new THREE.BufferGeometry();
  const gp = [...quad(0, 1, 5, 4), ...quad(2, 3, 7, 6), ...quad(1, 2, 6, 5), ...quad(3, 0, 4, 7)];
  glass.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); glass.computeVertexNormals();
  const roofG = new THREE.BufferGeometry();
  const rp = quad(4, 5, 6, 7).map((x, i) => i % 3 === 1 ? x + 0.012 : x);
  roofG.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); roofG.computeVertexNormals();
  // pilares
  const pil = [];
  const pillar = (a, b) => {
    const A = new THREE.Vector3(...v[a]), B = new THREE.Vector3(...v[b]);
    const len = A.distanceTo(B); const g = new THREE.BoxGeometry(0.07, len, 0.1);
    const m = new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0, 0, 1)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    g.applyMatrix4(m); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); g.deleteAttribute('uv'); return g;
  };
  pil.push(pillar(0, 4), pillar(1, 5), pillar(2, 6), pillar(3, 7));
  const bz = (zA + zD) / 2 + 0.1, btz = (zB + zC) / 2 + 0.05;
  for (const s of [-1, 1]) pil.push(pillarFrom([s * (wb + 0.005), yb, bz], [s * (wt + 0.005), yt, btz]));
  return { glass, roof: roofG, pillars: mergeGeometries(pil), zA, zD, wt };
}
function pillarFrom(a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.BoxGeometry(0.06, A.distanceTo(B), 0.12);
  const m = new THREE.Matrix4().lookAt(A, B, new THREE.Vector3(0, 0, 1)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  g.applyMatrix4(m); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); g.deleteAttribute('uv'); return g;
}

export function wheelGeo(R, w, seg = 24) {
  const pts = [];
  const r0 = R * 0.62;
  pts.push(new THREE.Vector2(r0, -w / 2));
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI; pts.push(new THREE.Vector2(R - 0.05 + Math.cos(a) * 0.05, Math.sin(a) * (w / 2 - 0.02) * 1.0 + 0)); }
  pts.push(new THREE.Vector2(r0, w / 2));
  const tire = new THREE.LatheGeometry(pts, seg).rotateZ(Math.PI / 2);
  const disc = new THREE.CylinderGeometry(r0, r0, 0.04, Math.max(10, seg - 4)).rotateZ(Math.PI / 2).translate(w / 2 - 0.05, 0, 0);
  const spokes = [];
  for (let i = 0; i < 5; i++) { const s = new THREE.BoxGeometry(0.05, r0 * 1.9, 0.07).translate(w / 2 - 0.02, 0, 0); s.rotateX(i / 5 * Math.PI); spokes.push(s); }
  const hub = new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10).rotateZ(Math.PI / 2).translate(w / 2, 0, 0);
  for (const g of [disc, hub, ...spokes]) g.deleteAttribute('uv');
  return { tire, rim: mergeGeometries([hub, ...spokes]), disc };
}

// Rueda de los coches del jugador: neumático de perfil bajo con dibujo, llanta según el estilo (multirradio,
// cinco radios dobles o chapa con embellecedor), tuercas, disco de freno ventilado y pinza (que no gira)
export function wheelGeo2(R, w, kind) {
  const r0 = R * (kind === 'utility' ? 0.64 : 0.7), out = w / 2;
  const pts = [new THREE.Vector2(r0 - 0.01, -out + 0.02)];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI; pts.push(new THREE.Vector2(R - 0.035 + Math.cos(a) * 0.035, Math.sin(a) * (out - 0.01))); }
  pts.push(new THREE.Vector2(r0 - 0.01, out - 0.02));
  const tire = new THREE.LatheGeometry(pts, 40).rotateZ(Math.PI / 2);
  const P = [];
  const tx = (g, x) => { g.deleteAttribute('uv'); return g.translate(x, 0, 0); };
  // barril y pestaña de la llanta
  P.push(tx(new THREE.CylinderGeometry(r0, r0, w * 0.86, 32, 1, true).rotateZ(Math.PI / 2), 0));
  P.push(tx(new THREE.TorusGeometry(r0 - 0.012, 0.014, 6, 32).rotateY(Math.PI / 2), out - 0.04));
  const face = out - 0.05;
  if (kind === 'utility') {
    // llanta de chapa con agujeros y embellecedor central
    const disc = new THREE.RingGeometry(0.07, r0 - 0.02, 32, 1).rotateY(Math.PI / 2);
    P.push(tx(disc, face - 0.02));
    P.push(tx(new THREE.CylinderGeometry(r0 * 0.45, r0 * 0.5, 0.05, 24).rotateZ(Math.PI / 2), face));
  } else {
    const n = kind === 'sport' ? 10 : 5, wid = kind === 'sport' ? 0.028 : 0.05;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      for (const off of kind === 'sport' ? [0] : [-0.03, 0.03]) {
        const sp = new THREE.BoxGeometry(0.035, r0 - 0.06, wid).translate(0, (r0 - 0.06) / 2 + 0.05, off);
        sp.rotateZ(0); sp.rotateX(a); P.push(tx(sp, face - 0.015));
      }
    }
    P.push(tx(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 20).rotateZ(Math.PI / 2), face));
  }
  // tuercas
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; P.push(tx(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6).rotateZ(Math.PI / 2).translate(0, Math.cos(a) * 0.05, Math.sin(a) * 0.05), face + 0.025)); }
  const rim = mergeGeometries(P.map(g => g.index ? g.toNonIndexed() : g));
  const brake = new THREE.CylinderGeometry(r0 * 0.82, r0 * 0.82, 0.028, 28).rotateZ(Math.PI / 2).translate(out - 0.12, 0, 0);
  brake.deleteAttribute('uv');
  const caliper = new THREE.BoxGeometry(0.06, 0.1, 0.16).translate(out - 0.1, r0 * 0.62, -0.05);
  return { tire, rim, brake, caliper };
}
const WHEEL_KIND = { coupe: 'sport', cabrio: 'sport', hatch: 'family', sedan: 'family', suv: 'utility', van: 'utility' };
// neumático con dibujo (surcos en la banda de rodadura) y flanco algo más brillante
const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.92 });
tireMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = position; vTn = normal;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float ang = atan(vTp.z, vTp.y);
      float tread = 1.0 - smoothstep(0.35, 0.6, abs(vTn.x));
      float grooves = step(0.82, fract(ang * 24.0 + abs(vTp.x) * 6.0)) + step(0.9, fract(vTp.x * 14.0 + 0.5));
      diffuseColor.rgb *= mix(1.0, 0.45, min(1.0, grooves) * tread);
      diffuseColor.rgb *= mix(1.25, 1.0, tread);`);
};
tireMat.customProgramCacheKey = () => 'tire2';
const brakeMat = new THREE.MeshStandardMaterial({ color: 0x5a5c60, metalness: 0.8, roughness: 0.45 });
const caliperMats = { sport: new THREE.MeshStandardMaterial({ color: 0xb81d1d, roughness: 0.4 }), family: new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.6 }), utility: new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.7 }) };
const rimMats = { sport: new THREE.MeshStandardMaterial({ color: 0x3d4045, metalness: 0.85, roughness: 0.3 }), family: new THREE.MeshStandardMaterial({ color: 0xc4c8cc, metalness: 0.9, roughness: 0.22 }), utility: new THREE.MeshStandardMaterial({ color: 0x9a9ea3, metalness: 0.7, roughness: 0.4 }) };

// habitáculo sencillo: asientos con respaldo y reposacabezas, salpicadero, volante y consola
function interiorGeo(spec, cb) {
  const { L, W } = spec, P = [], C = [];
  const zF = -L / 2 + cb.cabinT[1] * L, zR = -L / 2 + cb.cabinT[0] * L;
  const roofY = Math.min(cb.frontH, cb.rearH) + (spec.roof - Math.max(cb.frontH, cb.rearH)) * 0.85;
  const low = spec.style === 'coupe' || spec.style === 'cabrio';
  const seat = (x, z, w, col) => {
    const cush = new THREE.BoxGeometry(w, 0.14, 0.5).translate(x, 0.42, z);
    const back = new THREE.BoxGeometry(w, low ? 0.5 : 0.6, 0.12).rotateX(-0.22).translate(x, low ? 0.72 : 0.77, z - 0.27);
    const head = new THREE.BoxGeometry(w * 0.55, 0.16, 0.1).translate(x, low ? 1.03 : 1.13, z - 0.36);
    for (const g of [cush, back, head]) { P.push(g); C.push(col); }
  };
  const seatC = ['#2b2a29', '#4a3b2e', '#6d6252'][Math.abs(spec.id.charCodeAt(1)) % 3];
  const zS = zF - 0.75;
  seat(W * 0.22, zS, 0.5, seatC); seat(-W * 0.22, zS, 0.5, seatC);
  if (spec.style !== 'van' && zR < zS - 0.85) seat(0, zS - 0.85, W * 0.72, seatC);
  // salpicadero y consola
  P.push(new THREE.BoxGeometry(W * 0.86, 0.22, 0.42).translate(0, Math.min(cb.frontH + 0.04, roofY - 0.25), zF - 0.1)); C.push('#1d1d1e');
  P.push(new THREE.BoxGeometry(0.2, 0.26, 0.55).translate(0, 0.45, zS + 0.05)); C.push('#202021');
  // volante (conducción por la izquierda: lado +x mirando hacia +z)
  const sw = new THREE.TorusGeometry(0.17, 0.022, 6, 20).rotateX(Math.PI / 2 - 0.45).translate(W * 0.22, Math.min(cb.frontH + 0.12, roofY - 0.2), zF - 0.38);
  P.push(sw); C.push('#141414');
  const parts = P.map((g, i) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(C[i]), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; });
  return mergeGeometries(parts);
}
const interiorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const glassTint = new THREE.MeshPhysicalMaterial({ color: 0x0b1218, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.62 });

// Coche ligero para el tráfico: pocas llamadas de dibujo (carrocería, ruedas y luces compartidas)
const LITE = {};
function liteMats() {
  if (LITE.body) return LITE;
  LITE.body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15 });
  LITE.wheel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  LITE.head = headMat(); LITE.tail = tailMat(); LITE.head.userData.own = LITE.tail.userData.own = false;
  LITE.shadow = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.7 });
  return LITE;
}
function tint(geo, color) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
export function buildLiteCar(spec, color) {
  const M = liteMats(), g = new THREE.Group(), cb = carBody(spec), [pb, gb, tb] = splitGroups(cb.geo);
  const xf = (geo, x, y, z, ry = 0) => { geo = geo.index ? geo.toNonIndexed() : geo; if (geo.attributes.uv) geo.deleteAttribute('uv'); if (ry) geo.rotateY(ry); geo.translate(x, y, z); return geo; };
  const parts = [tint(pb, color)];
  if (gb) parts.push(tint(gb, '#0c1216'));
  if (tb) parts.push(tint(tb, '#16181b'));
  g.add(new THREE.Mesh(mergeGeometries(parts), M.body));
  g.children[0].castShadow = true;
  const R = cb.R, wg = wheelGeo(R, 0.24), wp = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const az = sz > 0 ? cb.axles[0] : cb.axles[1];
    wp.push(tint(xf(wg.tire.clone(), sx * (spec.W / 2 - 0.13), R, az), '#1b1b1b'));
    const d = wg.disc.clone(); if (sx < 0) d.scale(-1, 1, 1); wp.push(tint(xf(d, sx * (spec.W / 2 - 0.13), R, az), '#9a9da1'));
  }
  g.add(new THREE.Mesh(mergeGeometries(wp), M.wheel));
  const hp = [], tp = [];
  for (const s of [-1, 1]) {
    hp.push(xf(new THREE.BoxGeometry(spec.W * 0.2, cb.frontH * 0.14, 0.02), s * spec.W * 0.33, cb.frontH * 0.88, spec.L / 2 + 0.006));
    tp.push(xf(new THREE.BoxGeometry(spec.W * 0.2, cb.rearH * 0.2, 0.02), s * spec.W * 0.35, cb.rearH * 0.8, -spec.L / 2 - 0.006));
  }
  g.add(new THREE.Mesh(mergeGeometries(hp), M.head), new THREE.Mesh(mergeGeometries(tp), M.tail));
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(spec.W * 1.25, spec.L * 1.15), M.shadow);
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; sh.renderOrder = 2; g.add(sh);
  g.userData = { wheels: [], head: M.head, tail: M.tail, R, spec, shadow: sh, lite: true };
  return g;
}

export function buildCarMesh(spec, opts = {}) {
  const color = opts.color || spec.color, lite = !!opts.lite;
  const g = new THREE.Group();
  const xform = (geo, x, y, z, ry = 0) => { geo = geo.index ? geo.toNonIndexed() : geo; if (geo.attributes.uv) geo.deleteAttribute('uv'); if (ry) geo.rotateY(ry); geo.translate(x, y, z); return geo; };
  // carrocería de una pieza con lunas opacas, textura de detalle y luces en la chapa
  const cb = carBody(spec);
  const full = !lite;
  const pm = paintMat(color, spec.style, { inner: full });
  const body = new THREE.Mesh(cb.geo, [pm.m, full ? glassTint : MAT.glass, MAT.trim]);
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  g.userData.body = body;
  if (full) { const it = new THREE.Mesh(interiorGeo(spec, cb), interiorMat); it.receiveShadow = true; g.add(it); }
  const zA = -spec.L / 2 + cb.cabinT[1] * spec.L;
  // retrovisores en la base del pilar A
  const mir = [];
  for (const s of [-1, 1]) mir.push(xform(new THREE.BoxGeometry(0.16, 0.11, 0.08), s * (spec.W / 2 + 0.02), cb.frontH + 0.1, zA - 0.18));
  const mm = new THREE.Mesh(mergeGeometries(mir), paint(color)); mm.castShadow = true; g.add(mm);
  if (!lite) {
    const plateTex = plateTexture(opts.plate || randomPlate());
    const plM = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 });
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), plM); p.position.set(0, s > 0 ? 0.39 : 0.57, s * (spec.L / 2 + 0.006)); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  }
  const hm = pm.head, tm = pm.tail;
  if (spec.style === 'van' && !lite) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshStandardMaterial({ map: textTexture('CALDEROS DEL MAR MENOR', '#1a3b6b'), transparent: true }));
    for (const s of [-1, 1]) { const m = t.clone(); m.name = 'decal'; m.userData.side = s; m.position.set(s * (spec.W / 2 + 0.01), 0.8, -0.3); m.rotation.y = s * Math.PI / 2; g.add(m); }
  }
  // ruedas
  const R = cb.R;
  const wg = wheelGeo(R, 0.24), wk = WHEEL_KIND[spec.style] || 'family', wg2 = lite ? null : wheelGeo2(R, 0.24, wk);
  const wheels = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * (spec.W / 2 - 0.13), R, sz > 0 ? cb.axles[0] : cb.axles[1]);
    const spin = new THREE.Group(); pivot.add(spin);
    const t = new THREE.Mesh(lite ? wg.tire : wg2.tire, lite ? MAT.tire : tireMat); t.castShadow = !lite; spin.add(t);
    if (!lite) {
      const rim = new THREE.Mesh(wg2.rim, rimMats[wk]), disc = new THREE.Mesh(wg2.brake, brakeMat);
      const cal = new THREE.Mesh(wg2.caliper, caliperMats[wk]); cal.name = 'caliper';
      if (sx < 0) { rim.scale.x = -1; disc.scale.x = -1; cal.scale.x = -1; }
      spin.add(rim, disc); pivot.add(cal);
    } else {
      const disc = new THREE.Mesh(wg.disc, MAT.rim); if (sx < 0) disc.scale.x = -1; spin.add(disc);
    }
    g.add(pivot); wheels.push({ pivot, spin, front: sz > 0 });
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(spec.W * 1.25, spec.L * 1.15), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.75 }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; sh.renderOrder = 2; g.add(sh);
  if (!lite) {
    // sombra de contacto: núcleo oscuro bajo la carrocería y una mancha bajo cada rueda
    const core = new THREE.Mesh(new THREE.PlaneGeometry(spec.W * 0.95, spec.L * 0.92), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.6 }));
    core.position.z = 0.0; sh.add(core); core.position.set(0, 0, 0.002);
    for (const w of wheels) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.7), core.material); b.position.set(w.pivot.position.x, -w.pivot.position.z, 0.004); sh.add(b); }
  }
  g.userData = { ...g.userData, wheels, head: hm, tail: tm, R, spec, shadow: sh };
  // en calidad «baja» se queda el modelo procedural ligero
  if (spec.gltf && !lite && window.__game?.qName !== 'baja') attachGltf(g, spec, color);
  return g;
}

// ---------------------------------------------------------------- modelo glTF (opcional)
// Se dibuja primero el coche procedural; cuando llega el modelo, sustituye a la carrocería y sus ruedas se
// montan en los mismos pivotes, así que la física, la suspensión y el giro no cambian. Si falla la carga,
// se queda el procedural.
const gltfCache = new Map();
function loadGltf(url) {
  if (!gltfCache.has(url)) gltfCache.set(url, Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')])
    .then(([{ GLTFLoader }, { MeshoptDecoder }]) => new Promise((res, rej) => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.load(url, res, undefined, rej); })));
  return gltfCache.get(url);
}
function attachGltf(g, spec, color) {
  loadGltf((window.__game?.d?.base || '') + spec.gltf).then(gl => {
    if (g.userData.disposed) return;
    const root = gl.scene.clone(true);
    // los materiales se clonan para poder pintar cada coche de su color
    root.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
    const box = new THREE.Box3().setFromObject(root), sz = box.getSize(new THREE.Vector3());
    const k = spec.L / sz.z;
    root.scale.setScalar(k);
    root.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    const holder = new THREE.Group(); holder.add(root); holder.updateMatrixWorld(true);
    // ruedas: cada nodo Wheel* pasa al pivote procedural más cercano, conservando su orientación
    const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
    const wheelNodes = []; root.traverse(o => { if (/^Wheel(Front|Rear)(L|R)$/.test(o.name)) wheelNodes.push(o); });
    const tmpM = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    let R = g.userData.R;
    for (const wn of wheelNodes) {
      tmpM.multiplyMatrices(inv, wn.matrixWorld); tmpM.decompose(p, q, sc);
      const wb = new THREE.Box3().setFromObject(wn); R = (wb.max.y - wb.min.y) / 2 || R;
      let best = null, bd = Infinity;
      for (const w of g.userData.wheels) { const d = Math.sign(w.pivot.position.x) === Math.sign(p.x) && w.front === (p.z > 0) ? 0 : 1; if (d < bd) { bd = d; best = w; } }
      if (!best) continue;
      best.pivot.position.set(p.x, p.y, p.z);
      for (const c of [...best.spin.children, ...best.pivot.children.filter(c => c.name === 'caliper')]) c.visible = false;
      wn.parent.remove(wn); wn.position.set(0, 0, 0); wn.quaternion.copy(q); wn.scale.copy(sc); best.spin.add(wn);
    }
    g.userData.R = R;
    // ocultar la carrocería procedural (no las ruedas ni la sombra)
    const keep = new Set([g.userData.shadow, ...g.userData.wheels.map(w => w.pivot)]);
    // (los focos del vehículo y su objetivo se añaden al grupo antes de que llegue el modelo: no se ocultan)
    for (const c of g.children) if (!keep.has(c) && !c.isLight && c.name !== 'lightTarget' && c.name !== 'decal') c.visible = false;
    // rótulos laterales del juego (furgoneta): sobre el costado del modelo, a media altura de la caja
    { const hb = new THREE.Box3().setFromObject(holder); for (const c of g.children) if (c.name === 'decal') { c.position.x = c.userData.side * (hb.max.x + 0.012); c.position.y = hb.min.y + (hb.max.y - hb.min.y) * 0.62; c.position.z = (hb.min.z + hb.max.z) / 2 - 0.35; } }
    // materiales: pintura del color del coche, faros y pilotos controlables, todo proyecta sombra
    const paint = new THREE.Color(color), dent = [];
    let head = null, tail = null;
    holder.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const m = o.material, n = (m.name || '').toLowerCase();
      if (n.startsWith('paint 1')) {
        // pintura con barniz (clearcoat): de noche refleja farolas y fachadas iluminadas en vez de verse mate
        if (!m.userData.cc) { const pm = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(pm, m); pm.clearcoat = 1; pm.clearcoatRoughness = 0.06; pm.userData.cc = true; pm.userData.gltfEnv = true; o.material = pm; }
        const pm = o.material; pm.color.copy(paint); if (pm.metalness > 0.9) { pm.metalness = 0.35; pm.roughness = Math.max(pm.roughness, 0.28); } dent.push(o);
      }
      else if (n.startsWith('paint 2')) { m.color.copy(paint).multiplyScalar(0.25); dent.push(o); }
      else if (/glass/i.test(n)) { m.roughness = Math.min(m.roughness, 0.06); m.metalness = 0; m.envMapIntensity = 1.4; m.userData.gltfEnv = true; }
      // faros y pilotos: emisión uniforme (la textura del modelo dejaba la lente casi apagada de noche)
      if (n === 'headlight') { m.emissive = new THREE.Color(0xfff4e0); m.emissiveMap = null; head = head || m; o.material = head; }
      if (n === 'brakelight') { m.emissive = new THREE.Color(0xff1a10); m.emissiveMap = null; m.color.multiply(new THREE.Color(1, 0.35, 0.3)); tail = tail || m; o.material = tail; }
    });
    // luz de las farolas sobre la carrocería de noche (nightlight.js)
    holder.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.userData.nl) { addNightLight(o.material, 'car'); o.material.userData.nl = true; } });
    // matrículas: las del modelo se sustituyen por las españolas del juego, en la misma posición
    const plates = []; holder.traverse(o => { if (o.name === 'PlateFront' || o.name === 'PlateRear') plates.push(o); });
    // modelos sin matrícula (furgoneta): placas en los paragolpes, a 0,45 m del suelo y centradas
    if (!plates.length) {
      const hb = new THREE.Box3().setFromObject(holder); holder.updateMatrixWorld(true); const hInv = new THREE.Matrix4().copy(holder.matrixWorld).invert(); hb.applyMatrix4(hInv);
      const plM = new THREE.MeshStandardMaterial({ map: plateTexture(g.userData.plate || randomPlate()), roughness: 0.4 });
      for (const front of [true, false]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), plM); pl.position.set((hb.min.x + hb.max.x) / 2, hb.min.y + 0.45, front ? hb.max.z + 0.01 : hb.min.z - 0.01); if (!front) pl.rotation.y = Math.PI; holder.add(pl); }
    }
    if (plates.length) {
      holder.updateMatrixWorld(true); const hInv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
      const plM = new THREE.MeshStandardMaterial({ map: plateTexture(g.userData.plate || randomPlate()), roughness: 0.4 });
      for (const pn of plates) {
        const b = new THREE.Box3().setFromObject(pn).applyMatrix4(hInv), c = b.getCenter(new THREE.Vector3()); pn.visible = false;
        const front = pn.name === 'PlateFront', pl = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), plM);
        pl.position.set(c.x, c.y, front ? b.max.z + 0.004 : b.min.z - 0.004); if (!front) pl.rotation.y = Math.PI; holder.add(pl);
      }
    }
    // faros escamoteables (Flamenco): plegados de día, levantados cuando hacen falta las luces
    const isPop = (o) => /popup|_headlights$/i.test(o.name) && !/glass/i.test(o.name), pop = [];
    holder.traverse(o => { if (!isPop(o)) return; for (let p = o.parent; p; p = p.parent) if (isPop(p)) return; pop.push(o); });
    if (pop.some(o => /popup/i.test(o.name))) {
      // plegados, se ocultan y una tapa de carrocería cubre cada hueco del capó, a ras de su superficie (rayo vertical
      // contra la carrocería); al encender las luces se muestran levantados, tal como viene el modelo
      holder.updateMatrixWorld(true); const popSet = new Set(); for (const o of pop) o.traverse(c => popSet.add(c));
      const body = []; holder.traverse(o => { if (o.isMesh && !popSet.has(o)) body.push(o); });
      const lids = [], paintM = dent[0]?.material, rc = new THREE.Raycaster(), hInv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
      for (const sd of [-1, 1]) {
        const b = new THREE.Box3(), v = new THREE.Vector3();
        for (const o of pop) o.traverse(c => { if (!c.isMesh || !/panels/i.test(c.name + (c.parent?.name || ''))) return; const P = c.geometry.attributes.position;
          for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(c.matrixWorld).applyMatrix4(hInv); if (Math.sign(v.x) === sd) b.expandByPoint(v); } });
        if (b.isEmpty()) continue;
        const c = b.getCenter(new THREE.Vector3()), from = c.clone().setY(b.max.y + 1).applyMatrix4(holder.matrixWorld);
        rc.set(from, new THREE.Vector3(0, -1, 0)); const hit = rc.intersectObjects(body, false)[0]; if (!hit || !paintM) continue;
        const pt = hit.point.clone().applyMatrix4(hInv), nrm = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).transformDirection(hInv);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(b.max.x - b.min.x, 0.012, (b.max.z - b.min.z) * 0.92), paintM);
        lid.position.copy(pt); lid.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm.y > 0 ? nrm : nrm.negate()); lid.castShadow = true; holder.add(lid); lids.push(lid);
      }
      if (lids.length) g.userData.popup = { nodes: pop, lids, closed: null };
    }
    g.add(holder);
    if (head) g.userData.head = head;
    if (tail) g.userData.tail = tail;
    g.userData.dentMeshes = dent; g.userData.gltf = holder;
    window.__game?.applyReflections?.();
  }).catch(e => console.warn('Modelo glTF no disponible, se usa el procedural:', e?.message || e));
}

let _blob;
function blobTexture() {
  if (_blob) return _blob;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); _blob = new THREE.CanvasTexture(c); return _blob;
}
export function randomPlate() {
  const L = 'BCDFGHJKLMNPRSTVWXYZ', r = () => L[Math.floor(Math.random() * L.length)];
  return `${String(Math.floor(Math.random() * 10000)).padStart(4, '0')} ${r()}${r()}${r()}`;
}
function plateTexture(txt) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 56; const x = c.getContext('2d');
  x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, 256, 56); x.fillStyle = '#1f47a8'; x.fillRect(0, 0, 30, 56);
  x.fillStyle = '#ffd400'; x.font = 'bold 12px sans-serif'; x.fillText('E', 10, 46);
  x.fillStyle = '#111'; x.font = 'bold 38px "Arial Narrow", Arial, sans-serif'; x.fillText(txt, 40, 42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function textTexture(txt, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = color; let fs = 46; do { x.font = `bold ${fs}px Arial, sans-serif`; fs -= 2; } while (x.measureText(txt).width > 490 && fs > 12); x.textAlign = 'center'; x.fillText(txt, 256, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- física
const GEARS = [3.6, 2.2, 1.55, 1.18, 0.96, 0.8];
export class Vehicle {
  constructor(spec, world) {
    this.spec = spec; this.world = world;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector2(); // vel en (x,z) mundo
    this.heading = 0; this.yawRate = 0; this.steer = 0;
    this.y = 0; this.vy = 0; this.pitch = 0; this.roll = 0; this.pitchV = 0; this.rollV = 0;
    this.gear = 1; this.rpm = 900; this.throttle = 0; this.brake = 0; this.handbrake = false;
    this.slip = 0; this.wheelSpin = 0; this.damage = 0; this.impact = 0; this.inWater = 0; this.surface = 'asphalt';
    this.m = spec.mass; this.L = spec.wb; this.a = spec.wb * 0.47; this.b = spec.wb * 0.53;
    this.Iz = this.m * (spec.L * spec.L + spec.W * spec.W) / 12 * 1.15;
    this.mesh = buildCarMesh(spec, {}); this.mesh.userData.vehicle = this;
    this.light = new THREE.SpotLight(0xfff2dc, 0, 70, 0.55, 0.5, 1.6);
    this.light.position.set(0, 0.8, spec.L / 2); this.light.target.position.set(0, -1.5, spec.L / 2 + 18); this.light.target.name = 'lightTarget';
    this.mesh.add(this.light, this.light.target);
    this.lastSafe = null;
  }
  // abolladura: hunde la chapa alrededor del punto de choque (n apunta del obstáculo hacia el coche)
  dent(px, pz, nx, nz, s) {
    if (this.mesh.userData.dentMeshes?.length) return this.dentGltf(px, pz, nx, nz, s);
    const body = this.mesh.userData.body; if (!body) return;
    const g = body.geometry, pos = g.attributes.position;
    if (!this._orig) this._orig = pos.array.slice();
    const f = this.forward, r = new THREE.Vector2(-f.y, f.x);
    const dx = px - this.pos.x, dz = pz - this.pos.z;
    // a coordenadas del modelo: +z hacia delante, -x hacia la derecha
    const lx = -(dx * r.x + dz * r.y), lz = dx * f.x + dz * f.y;
    const inx = -(nx * r.x + nz * r.y), inz = nx * f.x + nz * f.y;
    const R = 0.55 + s * 0.5, depth = Math.min(0.2, 0.05 + s * 0.22), O = this._orig, A = pos.array;
    for (let i = 0; i < pos.count; i++) {
      const vx = A[i * 3], vy = A[i * 3 + 1], vz = A[i * 3 + 2];
      const d = Math.hypot(vx - lx, (vy - 0.65) * 0.8, vz - lz);
      if (d > R) continue;
      const w = (1 - d / R) ** 2 * depth;
      let nxv = vx + inx * w, nzv = vz + inz * w, nyv = vy - w * 0.25 * (vy > 0.9 ? 1 : 0);
      // tope: la chapa no se hunde más de 30 cm respecto a la forma original
      const ox = O[i * 3], oy = O[i * 3 + 1], oz = O[i * 3 + 2], dd = Math.hypot(nxv - ox, nyv - oy, nzv - oz);
      if (dd > 0.3) { const k = 0.3 / dd; nxv = ox + (nxv - ox) * k; nyv = oy + (nyv - oy) * k; nzv = oz + (nzv - oz) * k; }
      A[i * 3] = nxv; A[i * 3 + 1] = nyv; A[i * 3 + 2] = nzv;
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    // un golpe fuerte de frente o de culo rompe el faro o el piloto de ese lado
    if (s > 0.45 && Math.abs(lz) > this.spec.L * 0.35) { const m = lz > 0 ? this.mesh.userData.head : this.mesh.userData.tail; if (m) m.userData.broken = (m.userData.broken || 0) + 1; }
  }
  get speed() { return this.vel.length(); }
  // abolladuras en un modelo glTF: el golpe se pasa al espacio local de cada pieza de chapa
  dentGltf(px, pz, nx, nz, s) {
    const car = this.mesh; car.updateMatrixWorld(true);
    const hit = new THREE.Vector3(px, this.y + 0.65, pz), dir = new THREE.Vector3(-nx, 0, -nz);
    const R = 0.55 + s * 0.5, depth = Math.min(0.18, 0.05 + s * 0.2);
    for (const o of car.userData.dentMeshes) {
      const inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
      const lp = hit.clone().applyMatrix4(inv), ld = dir.clone().transformDirection(inv);
      const scale = new THREE.Vector3().setFromMatrixScale(o.matrixWorld).x || 1;
      if (!o.geometry.attributes.position) continue;
      if (!o.userData.orig) {
        // el modelo viene cuantizado (enteros normalizados): se pasa a coma flotante para poder deformarlo
        const gg = o.geometry.clone(), sp = gg.attributes.position, f = new Float32Array(sp.count * 3);
        for (let i = 0; i < sp.count; i++) { f[i * 3] = sp.getX(i); f[i * 3 + 1] = sp.getY(i); f[i * 3 + 2] = sp.getZ(i); }
        gg.setAttribute('position', new THREE.BufferAttribute(f, 3));
        if (gg.attributes.normal) { const sn = gg.attributes.normal, fn = new Float32Array(sn.count * 3); for (let i = 0; i < sn.count; i++) { fn[i * 3] = sn.getX(i); fn[i * 3 + 1] = sn.getY(i); fn[i * 3 + 2] = sn.getZ(i); } gg.setAttribute('normal', new THREE.BufferAttribute(fn, 3)); }
        o.geometry = gg; o.userData.orig = f.slice();
      }
      const A = o.geometry.attributes.position.array, O = o.userData.orig, Rl = R / scale, Dl = depth / scale, cap = 0.3 / scale;
      let moved = false;
      for (let i = 0; i < A.length; i += 3) {
        const d = Math.hypot(A[i] - lp.x, A[i + 1] - lp.y, A[i + 2] - lp.z); if (d > Rl) continue;
        const w = (1 - d / Rl) ** 2 * Dl;
        let x = A[i] + ld.x * w, y = A[i + 1] + ld.y * w, z = A[i + 2] + ld.z * w;
        const dd = Math.hypot(x - O[i], y - O[i + 1], z - O[i + 2]);
        if (dd > cap) { const kk = cap / dd; x = O[i] + (x - O[i]) * kk; y = O[i + 1] + (y - O[i + 1]) * kk; z = O[i + 2] + (z - O[i + 2]) * kk; }
        A[i] = x; A[i + 1] = y; A[i + 2] = z; moved = true;
      }
      if (moved) { o.geometry.attributes.position.needsUpdate = true; o.geometry.computeVertexNormals(); }
    }
  }

  get forward() { return new THREE.Vector2(Math.sin(this.heading), Math.cos(this.heading)); }
  get kmh() { return this.speed * 3.6; }
  place(x, z, heading) {
    this.pos.set(x, 0, z); this.heading = heading; this.vel.set(0, 0); this.yawRate = 0;
    this.y = this.world.groundAt(x, z) + 0.02; this.vy = 0; this.inWater = 0; this.lastSafe = { x, z, heading }; this._resetSusp = true;
  }

  step(dt, input) {
    const sp = this.spec, f = this.forward, r = new THREE.Vector2(-f.y, f.x); // derecha del coche
    let vLong = this.vel.dot(f), vLat = this.vel.dot(r);
    const spd = Math.abs(vLong);
    // superficie
    this.surface = this.world.surfaceAt(this.pos.x, this.pos.z);
    const wet = G.uWet.value;
    let mu = { asphalt: 1.08 - wet * 0.25, dirt: 0.78, sand: 0.58 }[this.surface];
    let roll = { asphalt: 0.012, dirt: 0.03, sand: 0.09 }[this.surface];
    if (sp.style === 'suv' && this.surface !== 'asphalt') { mu += 0.12; roll *= 0.6; }
    // dirección
    const maxSt = 0.62 / (1 + spd / 16);
    const target = input.steer * maxSt;
    this.steer += (target - this.steer) * Math.min(1, dt * (input.steer === 0 ? 9 : 6));
    // marcha automática y motor
    const wheelR = this.mesh.userData.R;
    let thr = input.throttle, brk = input.brake;
    const spdAll = this.vel.length();
    if (this.gear !== -1 && vLong < 0.6 && spdAll < 2.5 && brk > 0.1 && thr < 0.05) { this.gear = -1; }
    if (this.gear === -1 && vLong > -0.6 && thr > 0.1 && brk < 0.05) { this.gear = 1; }
    const reverse = this.gear === -1;
    if (reverse) { const t = thr; thr = brk; brk = t; }
    const ratio = reverse ? 3.4 : GEARS[this.gear - 1];
    const final = 3.9;
    const wheelRpm = spd / wheelR * 60 / (2 * Math.PI);
    let rpm = Math.max(850, wheelRpm * ratio * final);
    if (!reverse) {
      if (rpm > 6300 && this.gear < GEARS.length) this.gear++;
      else if (rpm < 2400 && this.gear > 1) this.gear--;
    }
    const torque = (120 + 95 * Math.sin(Math.min(1, rpm / 6800) * Math.PI * 0.9)) * sp.power;
    let Fdrive = thr * torque * ratio * final / wheelR * 0.86;
    if (rpm > 7000) Fdrive *= 0.2;
    if (spd * 3.6 > sp.top * 3.6 && !reverse) Fdrive = 0;
    if (reverse && spd > 8) Fdrive = 0;
    const dir = reverse ? -1 : 1;
    // cargas por eje con transferencia longitudinal
    const g = 9.81, hcg = 0.4;
    const ax = this._ax || 0;
    const Ff = Math.max(0.2, this.m * g * this.b / this.L - this.m * ax * hcg / this.L);
    const Fr = Math.max(0.2, this.m * g * this.a / this.L + this.m * ax * hcg / this.L);
    // fuerzas longitudinales
    const brakeF = brk * this.m * 8.5 * mu * Math.sign(vLong) * Math.min(1, spd * 2);
    const hb = input.handbrake;
    const drag = 0.42 * vLong * Math.abs(vLong) + roll * this.m * g * Math.sign(vLong) * Math.min(1, spd);
    // tracción
    const drivenLoad = sp.drive === 'rwd' ? Fr : sp.drive === 'fwd' ? Ff : Ff + Fr;
    const tractionMax = mu * drivenLoad;
    let wheelspin = 0;
    // control de tracción en tracción delantera e integral; la propulsión trasera puede patinar (derrapes)
    if (sp.drive !== 'rwd') Fdrive = Math.sign(Fdrive) * Math.min(Math.abs(Fdrive), tractionMax * 0.98);
    if (Math.abs(Fdrive) > tractionMax) { wheelspin = Math.min(1, (Math.abs(Fdrive) - tractionMax) / tractionMax); Fdrive = Math.sign(Fdrive) * tractionMax * (1 - wheelspin * 0.25); }
    this.wheelSpin = wheelspin;
    let Flong = Fdrive * dir - brakeF - drag;
    if (hb) Flong -= Math.sign(vLong) * Math.min(spd * this.m * 3, mu * Fr * 0.8);
    // fuerzas laterales (ángulos de deriva)
    // ángulos de deriva (válidos también marcha atrás: la fuerza lateral siempre se opone al deslizamiento)
    const vxa = Math.max(Math.abs(vLong), 1.5), sgnx = vLong >= 0 ? 1 : -1;
    const alphaF = Math.atan((vLat + this.yawRate * this.a) / vxa) - this.steer * sgnx;
    const alphaR = Math.atan((vLat - this.yawRate * this.b) / vxa);
    const Cf = 9.5 * Ff, Cr = 10.5 * Fr;
    let FyF = -Cf * alphaF, FyR = -Cr * alphaR;
    const maxF = mu * Ff, maxR = mu * Fr * (hb ? 0.42 : 1) * (sp.drive !== 'fwd' ? 1 - wheelspin * 0.6 : 1);
    const satF = Math.abs(FyF) > maxF, satR = Math.abs(FyR) > maxR;
    FyF = THREE.MathUtils.clamp(FyF, -maxF, maxF); FyR = THREE.MathUtils.clamp(FyR, -maxR, maxR);
    this.slip = Math.max(satR ? Math.min(1, Math.abs(alphaR) * 3) : 0, satF ? Math.min(1, Math.abs(alphaF) * 2) : 0, wheelspin * 0.8, hb && spd > 4 ? 0.8 : 0) * Math.min(1, spd / 6);
    // dinámica
    const cosS = Math.cos(this.steer);
    const fx = Flong - FyF * Math.sin(this.steer);
    const fy = FyF * cosS + FyR;
    const torq = this.a * FyF * cosS - this.b * FyR;
    const accLong = fx / this.m, accLat = fy / this.m;
    this._ax = accLong; this._ay = accLat;
    vLong += (accLong + vLat * this.yawRate) * dt;
    vLat += (accLat - vLong * this.yawRate) * dt;
    this.yawRate += torq / this.Iz * dt;
    // control de estabilidad: acerca el giro al que pide el volante (más suave en los deportivos)
    if (!hb && spd > 3) {
      const want = vLong * Math.tan(this.steer) / this.L;
      const esp = sp.drive === 'rwd' ? 1.2 : 3.2;
      const excess = this.yawRate - want;
      if (Math.abs(this.yawRate) > Math.abs(want) * 1.1) this.yawRate -= excess * Math.min(1, dt * esp);
    }
    // estabilización a baja velocidad
    if (spd < 2 && !thr) { this.yawRate *= 1 - Math.min(1, dt * 6); vLat *= 1 - Math.min(1, dt * 6); }
    if (spd < 0.3 && thr < 0.05 && brk > 0) { vLong = 0; }
    this.yawRate *= 1 - dt * 0.4;
    this.heading -= this.yawRate * dt;
    const f2 = this.forward, r2 = new THREE.Vector2(-f2.y, f2.x);
    this.vel.copy(f2).multiplyScalar(vLong).addScaledVector(r2, vLat);
    // agua: frena y se hunde
    if (this.inWater) { this.vel.multiplyScalar(1 - Math.min(1, dt * 1.6)); this.yawRate *= 0.95; }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt;
    this.rpm += (Math.min(7200, reverse ? rpm : rpm * (1 + wheelspin * 0.5) + (spd < 1 ? thr * 3500 : 0)) - this.rpm) * Math.min(1, dt * 8);
    this.throttle = thr; this.brake = brk; this.handbrake = hb;
    this.vLong = vLong;
  }

  // suspensión: carrocería con altura, cabeceo y balanceo sobre cuatro muelles (uno por rueda).
  // Los bordillos y baches se notan rueda a rueda; frenadas y curvas cargan el peso.
  settle(dt) {
    const sp = this.spec, f = this.forward, r = new THREE.Vector2(-f.y, f.x), W = this.world;
    const hx = sp.wb / 2, hw = sp.W / 2 - 0.2;
    const K = 19.4, C = 2.1, S0 = 9.81 / (4 * K), BUMP = 0.11, Ip = sp.wb * sp.wb / 5, Ir = sp.W * sp.W / 7.5, hcg = 0.45;
    const lo = [hx, hx, -hx, -hx], la = [-hw, hw, -hw, hw]; // del-izq, del-der, tras-izq, tras-der (la > 0: derecha)
    const g = this._g || (this._g = [0, 0, 0, 0]), gp = this._gp || (this._gp = [null, null, null, null]);
    for (let i = 0; i < 4; i++) g[i] = W.groundAt(this.pos.x + f.x * lo[i] + r.x * la[i], this.pos.z + f.y * lo[i] + r.y * la[i]);
    if (this._resetSusp) { this._resetSusp = false; const m = (g[0] + g[1] + g[2] + g[3]) / 4; this.y = m; this.vy = 0; this.pitch = this.roll = this.pitchV = this.rollV = 0; for (let i = 0; i < 4; i++) gp[i] = g[i]; }
    const gv = [0, 0, 0, 0];
    const spd = this.speed;
    for (let i = 0; i < 4; i++) {
      if (gp[i] === null) gp[i] = g[i];
      const step = g[i] - gp[i];
      gv[i] = THREE.MathUtils.clamp(step / Math.max(dt, 1e-3), -2.5, 2.5);
      // golpe contra un escalón (bordillo): la rueda pierde velocidad y la carrocería da un bote
      if (step > 0.07 && step < 0.6 && spd > 1.2) {
        const k = Math.min(1, step / 0.15) * (i < 2 ? 1 : 0.5);
        this.vel.multiplyScalar(1 - Math.min(0.15, k * (0.03 + spd * 0.0028)));
        this.impact = Math.max(this.impact, Math.min(0.9, k * (0.15 + spd / 40)));
        if (spd > 14) this.damage = Math.min(1, this.damage + k * 0.01);
      }
      gp[i] = g[i];
    }
    const ax = this._ax || 0, ay = this._ay || 0;
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    let contact = 0, wasAir = this._air || false;
    for (let s = 0; s < n; s++) {
      let F = 0, Mp = 0, Mr = 0; contact = 0;
      for (let i = 0; i < 4; i++) {
        const yi = this.y + this.pitch * lo[i] + this.roll * la[i];
        const vi = this.vy + this.pitchV * lo[i] + this.rollV * la[i];
        const c = g[i] - yi + S0;
        if (c <= 0) continue;
        contact++;
        let Fi = K * c + C * (gv[i] - vi);
        if (c > S0 + BUMP) Fi += K * 10 * (c - S0 - BUMP) + C * 4 * Math.max(0, gv[i] - vi); // tope de suspensión
        Fi = Math.max(0, Fi);
        F += Fi; Mp += Fi * lo[i]; Mr += Fi * la[i];
      }
      const accY = F - 9.81;
      const accP = (Mp + (contact ? ax * hcg : 0)) / Ip - this.pitchV * (contact ? 0.6 : 0.2);
      const accR = (Mr + (contact ? ay * hcg : 0)) / Ir - this.rollV * (contact ? 0.8 : 0.2);
      if (wasAir && contact && this.vy < -3) this.impact = Math.max(this.impact, Math.min(1, -this.vy / 9));
      wasAir = contact === 0;
      this.vy += accY * h; this.y += this.vy * h;
      this.pitchV += accP * h; this.pitch += this.pitchV * h;
      this.rollV += accR * h; this.roll += this.rollV * h;
    }
    this._air = contact === 0;
    // límites de seguridad (vuelcos no previstos)
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.6, 0.6); this.roll = THREE.MathUtils.clamp(this.roll, -0.5, 0.5);
    const gmax = Math.max(g[0], g[1], g[2], g[3]);
    if (this.y < gmax - 0.5) { this.y = gmax - 0.5; this.vy = Math.max(this.vy, 0); }
    // altura visible de cada rueda respecto a la carrocería
    const wo = this.wOff || (this.wOff = [0, 0, 0, 0]);
    for (let i = 0; i < 4; i++) wo[i] = THREE.MathUtils.clamp(g[i] - (this.y + this.pitch * lo[i] + this.roll * la[i]), -0.14, BUMP);
    // agua
    if (this.y < -0.45) { this.inWater += dt; } else { this.inWater = 0; if (this.speed < 30 && this.surface === 'asphalt') this.lastSafe = { x: this.pos.x, z: this.pos.z, heading: this.heading }; }
    this.pos.y = this.y;
  }

  sync(dt) {
    const m = this.mesh;
    m.position.set(this.pos.x, this.y + (this.inWater ? -Math.min(1.2, this.inWater * 0.8) : 0), this.pos.z);
    m.rotation.set(0, 0, 0); m.rotation.order = 'YXZ';
    m.rotation.y = this.heading; m.rotation.x = -this.pitch; m.rotation.z = -this.roll;
    const R = m.userData.R;
    for (const w of m.userData.wheels) {
      if (w.front) w.pivot.rotation.y = this.steer;
      if (this.wOff) { const i = (w.front ? 0 : 2) + (w.pivot.position.x < 0 ? 1 : 0); w.pivot.position.y = R + this.wOff[i]; }
      const spin = (this.vLong || 0) / R * dt * (this.handbrake && !w.front ? 0 : 1) * (1 + (!w.front && this.wheelSpin ? this.wheelSpin * 2 : 0));
      w.spin.rotation.x += spin;
    }
    const night = G.uNight.value;
    m.userData.head.emissiveIntensity = 0.3 + night * 6;
    const pu = m.userData.popup;
    if (pu) { const cl = night <= 0.25; if (cl !== pu.closed) { pu.closed = cl; for (const o of pu.nodes) o.visible = !cl; for (const l of pu.lids) l.visible = cl; } }
    // en los modelos glTF los pilotos son lentes pequeñas: necesitan más intensidad para leerse igual de noche
    m.userData.tail.emissiveIntensity = ((this.brake > 0.1 ? 4 : 0.4) + night * 1.5) * (m.userData.gltf ? 4.5 : 1);
    this.light.intensity = this.inWater ? 0 : night * 90;
    m.userData.shadow.material.opacity = 0.35 + night * 0.4;
  }
}
