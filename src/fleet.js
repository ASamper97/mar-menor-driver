// Flota instanciada: coches, furgonetas, autobuses, motos y bicis del tráfico con muy pocas llamadas de dibujo.
// Cada modelo son dos mallas instanciadas: la pintura (con color por vehículo) y el resto (cristales, ruedas,
// gomas, faros y pilotos, con brillo nocturno).
import * as THREE from 'three';
import { addNightLight } from './nightlight.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { wheelGeo } from './car.js';
import { carBody, splitGroups, carTexture, WHITE_UV, paintMask } from './carbody.js';
import { G } from './sky.js';
import { BUS_DOOR, BUS_DWELL } from './busstops.js';

const BUS_ENTRIES = [BUS_DOOR, -0.4];

// ---- fase 3: modelos glTF (Daniel Zhabotinsky, CC BY 4.0) para el tráfico y los aparcados, generados por
// tools/buildfleet.mjs: por modelo, «paint» y «rest» (color horneado y luces) en LOD hi (~4.000 tri) y lo (~700).
// Cada tipo de vehículo puede tener varias variantes; las que no tienen modelo siguen siendo procedurales.
export const GLTF_FLEET = { mini: ['milano95', 'compact07'], hatch: ['ace11', 'sigil07'], sedan: ['kiri10', 'kiri94', 'olympic95'], wagon: ['sialia68'], suv: ['urban10'] };
export const FLEETG = { ready: false, geo: {} };
export async function loadFleetGltf(base = '') {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  const gl = await l.loadAsync(`${base}assets/models/fleet_cars.glb`);
  gl.scene.updateMatrixWorld(true);
  gl.scene.traverse((o) => {
    if (!o.isMesh) return;
    const [name, lod, part] = o.name.split('_'); const g = o.geometry.clone();
    if (g.attributes._aemit) { g.setAttribute('aEmit', g.attributes._aemit); g.deleteAttribute('_aemit'); }
    // la cuantización deja posiciones y normales en enteros normalizados: se pasan a coma flotante (con su escala)
    // ANTES de aplicar la transformación del nodo, que si no se recortaría a [-1, 1]
    for (const k of ['position', 'normal', 'color', 'aEmit']) { const a = g.attributes[k]; if (a && !(a.array instanceof Float32Array)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) { f[i * a.itemSize + c] = a.getComponent(i, c); } g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } }
    g.applyMatrix4(o.matrixWorld);
    ((FLEETG.geo[name] ||= {})[lod] ||= {})[part] = g;
  });
  FLEETG.ready = true;
}

export const KINDS = {
  mini: { L: 3.62, W: 1.66, belt: 0.96, roof: 1.5, wb: 2.37, style: 'hatch', mass: 950, speed: 0.95 },
  hatch: { L: 4.05, W: 1.78, belt: 0.98, roof: 1.48, wb: 2.55, style: 'hatch', mass: 1150, speed: 1 },
  sedan: { L: 4.7, W: 1.84, belt: 1.0, roof: 1.45, wb: 2.8, style: 'sedan', mass: 1420, speed: 1 },
  wagon: { L: 4.65, W: 1.82, belt: 1.0, roof: 1.47, wb: 2.75, style: 'wagon', mass: 1450, speed: 1 },
  combi: { L: 4.38, W: 1.8, belt: 1.07, roof: 1.82, wb: 2.75, style: 'combi', mass: 1500, speed: 0.95 },
  suv: { L: 4.55, W: 1.9, belt: 1.15, roof: 1.72, wb: 2.7, style: 'suv', mass: 1650, speed: 1 },
  van: { L: 4.9, W: 1.95, belt: 1.15, roof: 2.0, wb: 3.0, style: 'van', mass: 1850, speed: 0.9 },
  bus: { L: 12, W: 2.55, belt: 1.2, roof: 3.1, wb: 6.2, style: 'bus', mass: 12000, speed: 0.75 },
  moto: { L: 2.1, W: 0.8, belt: 0.9, roof: 1.6, wb: 1.4, style: 'moto', mass: 280, speed: 1.1 },
  bike: { L: 1.8, W: 0.6, belt: 0.8, roof: 1.7, wb: 1.05, style: 'bike', mass: 90, speed: 0.4 },
};

function colored(geo, color, emit = 0) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const c = new THREE.Color(color), n = geo.attributes.position.count;
  const a = new Float32Array(n * 3), e = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; e[i] = emit; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.setAttribute('aEmit', new THREE.BufferAttribute(e, 1));
  return geo;
}
// invierte el orden de los vértices tras un escalado negativo (si no, las caras quedarían hacia dentro)
function flipWinding(geo) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name], it = a.itemSize, arr = a.array;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < it; k++) { const t = arr[(i + 1) * it + k]; arr[(i + 1) * it + k] = arr[(i + 2) * it + k]; arr[(i + 2) * it + k] = t; }
  }
  return geo; // las normales ya las corrige scale() con su matriz normal
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r, h, x, y, z, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg).rotateZ(Math.PI / 2).translate(x, y, z);

// pieza cilíndrica (cápsula) entre dos puntos
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function limb(a, b, r, seg = 7) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len), 2, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
function tube(a, b, r, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
// perfil lateral (z adelante, y arriba) extruido en x con bisel: carenados de moto
function side(pts, w, bevel = 0.03) {
  const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: w - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(w - 2 * bevel) / 2); g.rotateY(-Math.PI / 2); // x de la forma → z, extrusión → x
  return g;
}
function wheel(rest, z, R, tw, rimCol = '#8d9196', spokes = 0) {
  rest.push(colored(new THREE.TorusGeometry(R - tw / 2, tw / 2, 6, 22).rotateY(Math.PI / 2).translate(0, R, z), '#141414'));
  if (spokes) {
    rest.push(colored(new THREE.TorusGeometry(R - tw, 0.012, 4, 22).rotateY(Math.PI / 2).translate(0, R, z), rimCol));
    for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; rest.push(colored(tube(V3(0, R, z), V3(0, R + Math.sin(a) * (R - tw), z + Math.cos(a) * (R - tw)), 0.004, 3), '#b8bcc0')); }
  } else rest.push(colored(new THREE.CylinderGeometry(R - tw * 0.9, R - tw * 0.9, 0.07, 14).rotateZ(Math.PI / 2).translate(0, R, z), rimCol));
}
// rueda de los coches del entorno: neumático con perfil, llanta con radios o de chapa con tapacubos, buje y tambor
// oscuro detrás (unos 400 triángulos; la del jugador tiene unos 1.700). x: cara exterior hacia +x
const WK = { hatch: 'family', wagon: 'family', sedan: 'spoke', suv: 'steel', van: 'steel', combi: 'steel' };
const WGEO = new Map();
function envWheel(R, w, style, lo) {
  const key = `${R}|${w}|${style}|${lo}`; if (WGEO.has(key)) return WGEO.get(key);
  const kind = WK[style] || 'family', seg = lo ? 10 : 16, r0 = R * (kind === 'steel' ? 0.6 : 0.66), out = w / 2;
  const pts = [new THREE.Vector2(r0, -out)];
  const np = lo ? 3 : 5;
  for (let i = 0; i <= np; i++) { const a = -Math.PI / 2 + i / np * Math.PI; pts.push(new THREE.Vector2(R - 0.045 + Math.cos(a) * 0.045, Math.sin(a) * (out - 0.015))); }
  pts.push(new THREE.Vector2(r0, out));
  const tire = new THREE.LatheGeometry(pts, seg).rotateZ(Math.PI / 2);
  const rim = [], rimDark = [];
  const face = out - 0.03;
  rimDark.push((lo ? new THREE.CircleGeometry(r0 - 0.005, seg).rotateY(Math.PI / 2) : new THREE.CylinderGeometry(r0 - 0.005, r0 - 0.005, 0.02, seg).rotateZ(Math.PI / 2)).translate(face - 0.05, 0, 0)); // fondo (tambor)
  rim.push(new THREE.RingGeometry(r0 - 0.035, r0, seg, 1).rotateY(Math.PI / 2).translate(face, 0, 0)); // pestaña
  if (lo) rim.push(new THREE.CircleGeometry(r0 * 0.5, 8).rotateY(Math.PI / 2).translate(face - 0.01, 0, 0));
  else if (kind === 'steel') {
    rim.push(new THREE.RingGeometry(r0 * 0.55, r0 - 0.035, seg, 1).rotateY(Math.PI / 2).translate(face - 0.025, 0, 0));
    rim.push(new THREE.CylinderGeometry(r0 * 0.42, r0 * 0.5, 0.04, 12).rotateZ(Math.PI / 2).translate(face - 0.005, 0, 0)); // tapacubos
  } else {
    const n = kind === 'spoke' ? 10 : 5, wid = kind === 'spoke' ? 0.03 : 0.06;
    for (let i = 0; i < n; i++) { const sp = new THREE.BoxGeometry(0.03, r0 - 0.07, wid).translate(0, (r0 - 0.07) / 2 + 0.06, 0); sp.rotateX(i / n * Math.PI * 2); rim.push(sp.translate(face - 0.012, 0, 0)); }
    rim.push(new THREE.CylinderGeometry(0.07, 0.08, 0.05, 10).rotateZ(Math.PI / 2).translate(face, 0, 0));
  }
  const g = { tire, rim: mergeGeometries(rim.map(q => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); return q; })), dark: mergeGeometries(rimDark.map(q => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); return q; })) };
  WGEO.set(key, g); return g;
}

// piloto sentado: cadera, rodillas, pies, hombros y manos en el manillar
function rider(rest, o) {
  const { hip, knee, foot, sh, hand, helmet, jacket = '#2d3138', pants = '#1f2836', skin = '#d9b08c' } = o;
  for (const s of [-1, 1]) {
    const k = V3(s * 0.13, knee[1], knee[2]), f = V3(s * 0.14, foot[1], foot[2] + (o.pedal ? s * 0.12 : 0)), h = V3(s * 0.11, hip[1], hip[2]);
    if (o.pedal) k.z += s * 0.08, k.y += s * 0.07;
    rest.push(colored(limb(h, k, 0.075), pants), colored(limb(k, f, 0.06), pants), colored(new THREE.BoxGeometry(0.1, 0.08, 0.22).translate(f.x, f.y, f.z + 0.05), '#121212'));
    const sp = V3(s * 0.19, sh[1], sh[2]), hp = V3(s * hand[0], hand[1], hand[2]);
    const el = sp.clone().lerp(hp, 0.5); el.y -= 0.06; el.x += s * 0.06;
    rest.push(colored(limb(sp, el, 0.055), jacket), colored(limb(el, hp, 0.05), jacket), colored(new THREE.SphereGeometry(0.045, 6, 5).translate(hp.x, hp.y, hp.z), o.glove || '#151515'));
  }
  const pelvis = V3(0, hip[1], hip[2]), chest = V3(0, sh[1] - 0.05, sh[2]);
  rest.push(colored(new THREE.BoxGeometry(0.34, 0.2, 0.26).translate(0, hip[1] + 0.02, hip[2]), pants));
  rest.push(colored(limb(pelvis.clone().setY(hip[1] + 0.14), chest, 0.17, 8), jacket));
  rest.push(colored(new THREE.BoxGeometry(0.42, 0.14, 0.24).translate(0, sh[1] - 0.04, sh[2]), jacket));
  const head = V3(0, sh[1] + 0.22, sh[2] + 0.04);
  if (helmet) {
    rest.push(colored(new THREE.SphereGeometry(0.155, 12, 10).scale(1, 1.02, 1.12).translate(head.x, head.y, head.z), helmet));
    rest.push(colored(new THREE.SphereGeometry(0.157, 10, 6, -0.9, 1.8, 1.15, 0.6).scale(1, 1.02, 1.12).rotateY(0).translate(head.x, head.y, head.z), '#0d1014'));
  } else {
    rest.push(colored(new THREE.SphereGeometry(0.115, 10, 8).translate(head.x, head.y - 0.02, head.z), skin));
    rest.push(colored(new THREE.SphereGeometry(0.12, 10, 6, 0, Math.PI * 2, 0, 1.3).translate(head.x, head.y, head.z - 0.01), '#2a1d14'));
  }
  rest.push(colored(limb(V3(0, sh[1], sh[2]), V3(0, sh[1] + 0.1, sh[2] + 0.02), 0.05), skin));
}

// lo: versión ligera (unos 700 triángulos) para los coches aparcados
export function buildModel(kind, lo = false) {
  const s = KINDS[kind];
  const paint = [], rest = [];
  if (kind === 'moto') {
    // escúter tipo 125 cc (el más habitual en Cartagena y La Manga), con piloto y casco
    const zf = 0.66, zr = -0.66, R = 0.29;
    paint.push(side([[0.5, 0.5], [0.64, 0.86], [0.66, 1.06], [0.56, 1.13], [0.44, 0.98], [0.33, 0.6], [0.3, 0.42], [0.42, 0.42]], 0.48, 0.05)); // escudo frontal
    paint.push(side([[0.28, 0.42], [-0.05, 0.4], [-0.35, 0.44], [-0.7, 0.6], [-0.96, 0.76], [-0.98, 0.84], [-0.82, 0.88], [-0.2, 0.8], [0.02, 0.62], [0.2, 0.52]], 0.36, 0.05)); // carrocería trasera
    paint.push(side([[zf + 0.25, 0.56], [zf + 0.12, 0.64], [zf - 0.12, 0.64], [zf - 0.2, 0.58], [zf - 0.05, 0.6]], 0.14, 0.02)); // guardabarros
    rest.push(colored(side([[0.05, 0.79], [-0.15, 0.86], [-0.55, 0.9], [-0.82, 0.92], [-0.86, 0.86], [-0.3, 0.8], [-0.05, 0.76]], 0.3, 0.05), '#16171a')); // asiento
    rest.push(colored(new THREE.BoxGeometry(0.38, 0.05, 0.5).translate(0, 0.43, 0.06), '#2a2b2e')); // piso
    for (const x of [-0.06, 0.06]) rest.push(colored(tube(V3(x, R, zf), V3(x, 1.02, 0.52), 0.022), '#3a3d42')); // horquilla
    rest.push(colored(tube(V3(-0.33, 1.14, 0.52), V3(0.33, 1.14, 0.52), 0.018), '#222'), colored(new THREE.BoxGeometry(0.22, 0.1, 0.12).translate(0, 1.13, 0.54), '#1c1d20'));
    for (const x of [-1, 1]) { rest.push(colored(tube(V3(x * 0.22, 1.14, 0.52), V3(x * 0.27, 1.34, 0.5), 0.008), '#222'), colored(new THREE.BoxGeometry(0.1, 0.06, 0.02).translate(x * 0.28, 1.36, 0.5), '#16171a')); }
    rest.push(colored(new THREE.BoxGeometry(0.2, 0.1, 0.05).translate(0, 0.98, 0.69).rotateX(0), '#ffffff', 1));
    rest.push(colored(new THREE.BoxGeometry(0.18, 0.06, 0.04).translate(0, 0.82, -0.98), '#c01010', 2));
    rest.push(colored(new THREE.BoxGeometry(0.12, 0.1, 0.02).translate(0, 0.62, -0.97), '#f2f2ee'));
    rest.push(colored(tube(V3(0.16, 0.36, -0.2), V3(0.17, 0.42, -0.78), 0.05, 8), '#4a4c50'));
    wheel(rest, zf, R, 0.1); wheel(rest, zr, R, 0.11);
    rider(rest, { hip: [0, 0.95, -0.32], knee: [0, 0.95, 0.1], foot: [0, 0.48, 0.18], sh: [0, 1.46, -0.2], hand: [0.3, 1.14, 0.5], helmet: '#d8dadc', jacket: '#2b2f36' });
  } else if (kind === 'bike') {
    // bicicleta urbana con cuadro de diamante y ciclista
    const zf = 0.53, zr = -0.52, R = 0.34, bb = V3(0, 0.3, 0), st = V3(0, 0.86, -0.17), ht = V3(0, 0.86, 0.38), hb = V3(0, 0.62, 0.43);
    for (const [a, b2] of [[bb, st], [st, ht], [bb, hb], [ht, hb], [bb, V3(0, R, zr)], [st, V3(0, R, zr)], [hb, V3(0, R, zf)]]) paint.push(tube(a, b2, 0.022));
    paint.push(tube(V3(0, 0.86, -0.17), V3(0, 0.98, -0.2), 0.016), tube(V3(0, 0.86, 0.38), V3(0, 1.02, 0.36), 0.018));
    rest.push(colored(new THREE.BoxGeometry(0.15, 0.05, 0.26).translate(0, 1.0, -0.22), '#141414'));
    rest.push(colored(tube(V3(-0.27, 1.03, 0.36), V3(0.27, 1.03, 0.36), 0.014), '#2b2b2b'));
    rest.push(colored(new THREE.TorusGeometry(0.1, 0.008, 4, 14).rotateY(Math.PI / 2).translate(0.04, 0.3, 0), '#777'));
    wheel(rest, zf, R, 0.04, '#9aa0a6', 16); wheel(rest, zr, R, 0.04, '#9aa0a6', 16);
    rest.push(colored(new THREE.BoxGeometry(0.06, 0.04, 0.03).translate(0, 0.9, -0.66), '#c01010', 2));
    rider(rest, { hip: [0, 1.04, -0.2], knee: [0, 0.78, 0.08], foot: [0, 0.3, 0.02], sh: [0, 1.48, 0.06], hand: [0.25, 1.05, 0.36], helmet: null, jacket: '#3b6ea5', pants: '#2a2f3a', pedal: true });
  } else if (kind === 'bus') {
    // autobús urbano de piso bajo: aristas redondeadas, ventanas con montantes, puertas a la derecha
    const L = s.L, W = s.W, H = 3.05;
    // Dejar volumen detrás del parabrisas para el salpicadero, el conductor y los pasamanos.
    paint.push(new RoundedBoxGeometry(W, H - 0.35, L - 1.26, 3, 0.16).translate(0, 0.35 + (H - 0.35) / 2, -0.63),
      new RoundedBoxGeometry(W, 0.8, 1.65, 2, 0.12).translate(0, 0.75, 5.175),
      new RoundedBoxGeometry(W, 0.57, 1.65, 2, 0.12).translate(0, H - 0.285, 5.175));
    const dark = '#0e151b';
    // ventanas laterales con montantes y luna delantera/trasera
    for (const x of [-1, 1]) {
      let z = L / 2 - 0.3;
      while (z > -L / 2 + 0.7) {
        const len = 1.29;
        rest.push(colored(box(0.02, 1.15, len, x * (W / 2 + 0.005), 2.23, z - len / 2), '#233846', -1));
        z -= len + 0.12;
      }
      for (const [y, h, color] of [[1.52, 0.2, '#0f5261'], [1.36, 0.045, '#eda533'], [2.91, 0.08, '#104858']]) {
        rest.push(colored(box(0.024, h, L - 0.32, x * W / 2, y, 0), color));
      }
      for (const z of [-5.5, -1.7, 1.8, 5.85]) rest.push(colored(box(0.04, 0.07, 0.14, x * W / 2, 0.69, z), '#ffad3b'));
    }
    // Huecos y peldaños tras las hojas deslizantes del lado de la acera (-X).
    for (const dz of BUS_ENTRIES) {
      const x = -W / 2;
      rest.push(colored(box(0.05, 2.48, 1.27, x, 1.59, dz), dark));
      rest.push(colored(box(0.04, 0.035, 1.08, x - 0.017, 2.77, dz), '#fbe5be', 1));
      for (const y of [0.39, 0.55]) rest.push(colored(box(0.04, 0.064, 1.19, x - 0.018, y, dz), '#e8b64e'));
      for (const side of [-1, 1]) rest.push(colored(box(0.04, 1.65, 0.035, x - 0.018, 1.49, dz + side * 0.36), '#e0ab36'));
    }
    rest.push(colored(box(2.41, 1.66, 0.05, 0, 1.79, 4.77), '#142129'),
      colored(box(2.38, 0.34, 0.44, 0, 1.27, 5.76), '#22303a'),
      colored(box(2.39, 0.27, 0.04, 0, 1.11, 6), dark),
      colored(box(2.34, 0.06, 0.05, 0, 2.49, 6), dark),
      colored(box(0.55, 0.86, 0.16, 0.64, 1.63, 4.9), '#304252'));
    for (const side of [-1, 1]) {
      paint.push(box(0.14, 1.04, 1.22, side * 1.2, 1.36, 5.23));
      rest.push(colored(box(0.04, 1.01, 1.18, side * 1.115, 1.385, 5.25), '#20333a'));
      rest.push(colored(box(0.145, 1.54, 0.22, side * 1.19, 1.79, 5.87), '#14242d'));
    }
    for (const x of [-0.92, -0.18]) rest.push(colored(tube(V3(x, 1.32, 5.24), V3(x, 2.5, 5.24), 0.023), '#d4a348'));
    const body = (x, y, z, w, h, depth, color) => rest.push(colored(
      new THREE.SphereGeometry(1, 10, 7).scale(w, h, depth).translate(x, y, z), color));
    body(0.64, 1.52, 5.11, 0.25, 0.36, 0.17, '#3c6476');
    body(0.64, 1.84, 5.155, 0.071, 0.092, 0.07, '#a56948');
    body(0.64, 1.802, 5.14, 0.125, 0.052, 0.128, '#25495b');
    body(0.64, 1.975, 5.17, 0.105, 0.144, 0.113, '#b67d5e');
    body(0.64, 2.04, 5.155, 0.112, 0.093, 0.117, '#322622');
    body(0.64, 1.959, 5.282, 0.016, 0.026, 0.017, '#bb815f');
    for (const side of [-1, 1]) {
      body(0.64 + side * 0.102, 1.972, 5.16, 0.018, 0.036, 0.02, '#aa7051');
      body(0.64 + side * 0.046, 1.993, 5.274, 0.04, 0.024, 0.013, '#121c21');
    }
    rest.push(colored(box(0.04, 0.009, 0.01, 0.64, 2, 5.28), dark));
    rest.push(colored(new THREE.TorusGeometry(0.195, 0.019, 6, 18).rotateX(-0.88).translate(0.64, 1.54, 5.5), dark));
    for (const side of [-1, 1]) {
      const x = 0.64 + side * 0.19;
      rest.push(colored(tube(V3(x, 1.71, 5.13), V3(x + side * 0.04, 1.47, 5.29), 0.065), '#3c6476'),
        colored(tube(V3(x + side * 0.04, 1.47, 5.29), V3(x, 1.56, 5.5), 0.04), '#ae7553'));
    }
    // Paragolpes, parrilla de láminas y pilotos empotrados.
    rest.push(colored(box(2.35, 0.13, 0.09, 0, 0.49, 5.984), '#25353b'),
      colored(box(1.05, 0.24, 0.04, 0, 0.805, 6.01), dark),
      colored(box(2.33, 0.053, 0.04, 0, 0.99, 6.014), '#10505f'));
    for (const y of [0.74, 0.805, 0.87]) rest.push(colored(box(1.02, 0.014, 0.025, 0, y, 6.035), '#798993'));
    for (const x of [-0.87, 0.1]) {
      rest.push(colored(tube(V3(x, 1.02, 6.05), V3(x + 0.45, 1.28, 6.05), 0.014), dark));
      rest.push(colored(box(0.84, 0.034, 0.03, x + 0.35, 1.28, 6.05), dark));
    }
    rest.push(colored(new THREE.BoxGeometry(W - 0.4, 0.9, 0.03).translate(0, 2.25, -L / 2 - 0.01), dark));
    // Matriz ámbar sin número de línea ni destino ficticio.
    rest.push(colored(box(2.26, 0.37, 0.04, 0, 2.73, 6.03), '#11171b'));
    const led = ['11110 10001 01111', '10001 10001 10000', '11110 10001 01110', '10001 10001 00001', '11110 01110 11110'];
    led.forEach((row, i) => [...row].forEach((v, j) => {
      if (v === '1') rest.push(colored(box(0.045, 0.045, 0.014, (j - 8) * 0.061, 2.85 - i * 0.06, 6.056), '#ffaf28', 3));
    }));
    rest.push(colored(new THREE.BoxGeometry(W + 0.03, 0.4, L - 0.2).translate(0, 0.58, 0), '#3a3f45')); // faldón
    rest.push(colored(new RoundedBoxGeometry(1.4, 0.3, 3.2, 2, 0.08).translate(0, H + 0.12, -1.5), '#d9dcdf')); // climatizador
    for (const z of [L / 2 - 2.6, -L / 2 + 3.0]) for (const x of [-1, 1]) {
      const arch = new THREE.Shape(); arch.absarc(0, 0, 0.62, 0, Math.PI, false); arch.lineTo(0.62, 0);
      rest.push(colored(new THREE.ShapeGeometry(arch, 10).rotateY(x * Math.PI / 2).translate(x * (W / 2 + 0.008), 0.48, z), '#0b0c0d'));
      rest.push(colored(cyl(0.48, 0.3, x * (W / 2 - 0.12), 0.48, z, 18), '#161616'), colored(cyl(0.3, 0.32, x * (W / 2 - 0.12), 0.48, z, 12), '#8d9196'));
      rest.push(colored(cyl(0.13, 0.055, x * (W / 2 + 0.05), 0.48, z, 12), '#50565a'));
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4;
        rest.push(colored(cyl(0.035, 0.016, x * (W / 2 + 0.045), 0.48 + 0.21 * Math.cos(a), z + 0.21 * Math.sin(a), 6), '#353a3d'));
      }
    }
    for (const x of [-1, 1]) {
      rest.push(colored(box(0.54, 0.21, 0.09, x * 0.87, 0.8, 6), '#25343a'),
        colored(box(0.33, 0.112, 0.048, x * 0.83, 0.8, 6.05), '#e5e9e9', 1),
        colored(box(0.084, 0.116, 0.045, x * 1.064, 0.8, 6.05), '#ff9d24'));
      rest.push(colored(new THREE.BoxGeometry(0.22, 0.5, 0.05).translate(x * 1.08, 1.05, -L / 2 - 0.03), '#c01010', 2));
      const mx = x * (W / 2 + 0.28);
      rest.push(colored(tube(V3(x * (W / 2 - 0.05), 2.6, 5.9), V3(mx, 2.55, 6.22), 0.026), dark),
        colored(box(0.05, 0.2, 0.05, mx, 2.48, 6.22), dark),
        colored(new RoundedBoxGeometry(0.13, 0.39, 0.19, 1, 0.032).translate(mx, 2.3, 6.22), dark));
    }
    rest.push(colored(box(0.55, 0.14, 0.06, 0, 0.56, 6.026), dark),
      colored(box(0.51, 0.105, 0.02, 0, 0.56, 6.06), '#e3e5e5'));
  } else {
    const cb = carBody(s, lo ? 18 : 24), [pb, gb, tb] = splitGroups(cb.geo);
    pb.userData.keepUv = true; paint.push(pb);
    if (gb) rest.push(colored(gb, '#0c1216', -1)); // aEmit -1: cristal (brillo y reflejo en el sombreador)
    if (tb) rest.push(colored(tb, '#16181b'));
    const zA = -s.L / 2 + cb.cabinT[1] * s.L;
    if (!lo) for (const x of [-1, 1]) paint.push(box(0.16, 0.11, 0.08, x * (s.W / 2 + 0.02), cb.frontH + 0.1, zA - 0.18));
    const R = cb.R, wg = envWheel(R, 0.22, s.style, lo), rimCol = s.style === 'van' || s.style === 'combi' ? '#7d8288' : '#a9adb2';
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const az = sz > 0 ? cb.axles[0] : cb.axles[1], x = sx * (s.W / 2 - 0.13);
      const side = (geo) => { geo = geo.clone(); if (sx < 0) { geo.scale(-1, 1, 1); geo = flipWinding(geo); } return geo.translate(x, R, az); };
      rest.push(colored(side(wg.tire), '#191919'), colored(side(wg.dark), '#202224'), colored(side(wg.rim), rimCol));
    }
  }
  // la pintura conserva las coordenadas de la textura de detalle; las piezas sueltas usan su parche blanco
  const pg = mergeGeometries(paint.map(g => {
    g = g.index ? g.toNonIndexed() : g;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.userData.keepUv || !g.attributes.uv) { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = WHITE_UV[0]; a[i * 2 + 1] = WHITE_UV[1]; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); }
    return g;
  }));
  const rg = mergeGeometries(rest);
  return { paint: pg, rest: rg };
}

const STYLED = { hatch: 1, sedan: 1, suv: 1, van: 1, wagon: 1, combi: 1 };
// sombra de contacto: mancha suave bajo la carrocería (una sola malla instanciada para todos los coches)
let BLOB = null;
export function blobMaterial() {
  if (BLOB) return BLOB;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  BLOB = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return BLOB;
}
export const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.035, 0);
// cristales (aEmit < -0.5): casi espejo; el resto conserva su rugosidad
export const GLASS_GLSL = [
  ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  if (vEmit < -0.5) roughnessFactor = 0.05;'],
  ['#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  if (vEmit < -0.5) metalnessFactor = 0.55;'],
];
const FP = {};
function fleetPaint(style) {
  if (FP[style]) return FP[style];
  const tx = carTexture(style);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tx.map, emissiveMap: tx.emi, emissive: 0xffffff, roughness: 0.36, metalness: 0.15 });
  m.onBeforeCompile = (sh) => {
    paintMask(sh);
    sh.uniforms.uNight = G.uNight;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', `vec4 emL = texture2D( emissiveMap, vEmissiveMapUv );
        totalEmissiveRadiance = emL.r * vec3(1.0, 0.95, 0.85) * uNight * 2.5 + emL.g * vec3(1.0, 0.06, 0.04) * (0.25 + uNight * 1.6);`);
  };
  m.customProgramCacheKey = () => 'fleetpaint1m';
  return (FP[style] = addNightLight(m, 'fp'));
}
export class Fleet {
  constructor(scene, max) {
    this.scene = scene; this.models = {};
    this.paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.15 });
    this.restMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 });
    this.restMat.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = G.uNight;
      // aBrake (por instancia): pilotos de freno encendidos
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEmit; attribute float aBrake; varying float vEmit; varying float vBrake;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmit = aEmit; vBrake = aBrake;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEmit; varying float vBrake; uniform float uNight;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (vEmit > 2.5) totalEmissiveRadiance += vec3(1.6,0.62,0.035);
          else if (vEmit > 0.5) totalEmissiveRadiance += (vEmit < 1.5 ? vec3(1.0,0.95,0.85)*(0.3+uNight*5.0) : vec3(1.0,0.08,0.05)*(0.6+uNight*1.8+vBrake*3.0));`);
      for (const [a, b] of GLASS_GLSL) sh.fragmentShader = sh.fragmentShader.replace(a, b);
    };
    this.restMat.customProgramCacheKey = () => 'fleet3';
    addNightLight(this.paintMat, 'fpm'); addNightLight(this.restMat, 'fr');
    // por tipo: modelo cercano y, para los turismos, el modelo ligero de los aparcados a partir de LOD_D metros
    const mkSet = (k, m, n) => {
      const a = new THREE.InstancedMesh(m.paint, KINDS[k].style in STYLED ? fleetPaint(KINDS[k].style) : this.paintMat, n), b = new THREE.InstancedMesh(m.rest, this.restMat, n);
      a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      const brake = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); brake.setUsage(THREE.DynamicDrawUsage); b.geometry.setAttribute('aBrake', brake);
      for (const o of [a, b]) { o.count = 0; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.visible = false; scene.add(o); }
      return { a, b, n, i: 0, brake, sx: KINDS[k].W * 1.18, sz: KINDS[k].L * 1.1, blob: k !== 'bike' };
    };
    this.lo = {};
    for (const k of Object.keys(KINDS)) {
      const n = k === 'bus' ? 12 : max;
      this.models[k] = mkSet(k, buildModel(k), n);
      if (KINDS[k].style in STYLED) this.lo[k] = mkSet(k, buildModel(k, true), n);
    }
    // Una sola malla para las cuatro hojas de cada autobús visible.
    const leaf = mergeGeometries([
      colored(box(0.036, 2.44, 0.59, 0, 1.59, 0), '#263036'),
      colored(box(0.02, 1.15, 0.51, -0.012, 2.23, 0), '#28434c'),
      colored(box(0.02, 0.95, 0.51, -0.012, 1.03, 0), '#28434c'),
      colored(box(0.02, 0.035, 0.5, -0.016, 1.57, 0), '#ffd16a'),
    ]);
    this.doors = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.28 }), this.models.bus.n * 4);
    this.doors.count = 0; this.doors.frustumCulled = false; scene.add(this.doors);
    this.windshields = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.32, 1.31).translate(0, 1.85, 6.012),
      new THREE.MeshStandardMaterial({ color: '#365869', transparent: true, opacity: 0.43, depthWrite: false, roughness: 0.09 }), this.models.bus.n);
    this.windshields.instanceMatrix = this.models.bus.a.instanceMatrix;
    this.windshields.count = 0; this.windshields.frustumCulled = false; scene.add(this.windshields);
    this._mkSet = mkSet; this._max = max; this.vmodels = null;
    const total = Object.values(this.models).reduce((t, m) => t + m.n, 0);
    this.blob = new THREE.InstancedMesh(blobGeo, blobMaterial(), total); this.blob.count = 0; this.blob.frustumCulled = false; this.blob.renderOrder = 1; scene.add(this.blob);
    this.bi = 0; this._m = new THREE.Matrix4(); this._s = new THREE.Matrix4();
    // descarte por vista: cámara (la asigna main.js), frustum y esfera de prueba
    this.camera = null; this._fr = new THREE.Frustum(); this._pm = new THREE.Matrix4(); this._sp = new THREE.Sphere(); this.stats = { drawn: 0, lo: 0, culled: 0 };
  }
  // variantes glTF: se crean al cargar el modelo (una pareja de mallas instanciadas por modelo y LOD)
  buildVariants() {
    this.vmodels = {};
    for (const k in GLTF_FLEET) {
      this.vmodels[k] = GLTF_FLEET[k].filter(n => FLEETG.geo[n]).map(n => {
        const g = FLEETG.geo[n].hi; const set = this._mkSet(k, { paint: g.paint, rest: g.rest.clone() }, this._max); set.a.material = this.paintMat;
        return { hi: set, lo: this.lo[k] || this.models[k] };   // lejos, el modelo procedural ligero
      });
      if (!this.vmodels[k].length) delete this.vmodels[k];
    }
  }
  begin() {
    this.doors.count = 0;
    if (FLEETG.ready && !this.vmodels) this.buildVariants();
    for (const k in this.models) this.models[k].i = 0;
    if (this.vmodels) for (const k in this.vmodels) for (const v of this.vmodels[k]) v.hi.i = 0;
    for (const k in this.lo) this.lo[k].i = 0;
    this.bi = 0; this.stats.drawn = this.stats.lo = this.stats.culled = 0;
    const c = this.camera;
    if (c) { this._pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this._fr.setFromProjectionMatrix(this._pm); }
  }
  // LOD_D: a partir de aquí el modelo ligero; NEAR: siempre se dibujan (sus sombras pueden caer en la vista)
  // st (opcional): objeto del coche, guarda si va en modelo detallado para aplicar histéresis (entra a 70 m, sale a 82 m)
  add(kind, matrix, color, brake = 0, variant = 0, st = null) {
    const vs = this.vmodels && this.vmodels[kind], vv = vs && vs[variant % vs.length];
    let m = vv ? vv.hi : this.models[kind]; if (!m) return;
    const c = this.camera;
    if (c) {
      const e = matrix.elements, x = e[12], y = e[13], z = e[14], cp = c.position;
      const d = Math.hypot(x - cp.x, z - cp.z);
      if (d > 28) {
        this._sp.center.set(x, y + 1, z); this._sp.radius = KINDS[kind].L * 0.5 + 4; // margen para la sombra
        if (!this._fr.intersectsSphere(this._sp)) { this.stats.culled++; return; }
      }
      const hiNow = st ? (st._hi ? d < 82 : d < 70) : d <= 60; if (st) st._hi = hiNow;
      if (!hiNow && (vv || this.lo[kind])) { m = vv ? vv.lo : this.lo[kind]; this.stats.lo++; }
    }
    if (m.i >= m.n) return;
    if (kind === 'bus') {
      const t = st?.dwell || 0;
      const f = Math.max(0, Math.min(1, (BUS_DWELL - t) / 0.8, t / 0.8));
      const open = f * f * (3 - 2 * f);
      for (const z of BUS_ENTRIES) for (const side of [-1, 1]) {
        this._s.makeTranslation(-KINDS.bus.W / 2 - 0.063 - 0.07 * open, 0, z + side * (0.3 + open * 0.41));
        this.doors.setMatrixAt(this.doors.count++, this._m.multiplyMatrices(matrix, this._s));
      }
    }
    m.a.setMatrixAt(m.i, matrix); m.b.setMatrixAt(m.i, matrix); m.a.setColorAt(m.i, color); m.brake.array[m.i] = brake; m.i++; this.stats.drawn++;
    if (m.blob) this.blob.setMatrixAt(this.bi++, this._m.multiplyMatrices(matrix, this._s.makeScale(m.sx, 1, m.sz)));
  }
  end() {
    this.windshields.count = this.models.bus.i;
    this.windshields.visible = this.windshields.count > 0;
    this.doors.visible = this.doors.count > 0;
    if (this.doors.visible) this.doors.instanceMatrix.needsUpdate = true;
    const sets = [this.models, this.lo];
    if (this.vmodels) for (const k in this.vmodels) this.vmodels[k].forEach((v, i) => { sets.push({ [k + i + 'h']: v.hi }); });
    for (const set of sets) for (const k in set) {
      const m = set[k]; m.a.count = m.b.count = m.i; m.a.visible = m.b.visible = m.i > 0;
      if (!m.i) continue;
      m.a.instanceMatrix.needsUpdate = m.b.instanceMatrix.needsUpdate = true; m.a.instanceColor.needsUpdate = true; m.brake.needsUpdate = true;
    }
    this.blob.count = this.bi; this.blob.visible = this.bi > 0; if (this.bi) this.blob.instanceMatrix.needsUpdate = true;
  }
}
