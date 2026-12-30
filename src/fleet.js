// Flota instanciada: coches, furgonetas, autobuses, motos y bicis del tráfico con muy pocas llamadas de dibujo.
// Los coches son los modelos de Blender (carbody.js): los que están cerca de la cámara, con todo el detalle; los demás,
// con la versión ligera. Autobuses (y coches, si faltan los modelos) usan la malla procedural con su lámina; motos y bicis, dos:
// la pintura (con color por vehículo) y el resto (ruedas, piloto y luces, con brillo nocturno).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { carModel, carShader, carKit, kitMaterial, shareGeo } from './carbody.js';
import { G } from './sky.js';

export const KINDS = {
  hatch: { L: 4.05, W: 1.78, belt: 0.98, roof: 1.48, wb: 2.55, style: 'hatch', mass: 1150, speed: 1 },
  sedan: { L: 4.7, W: 1.84, belt: 1.0, roof: 1.45, wb: 2.8, style: 'sedan', mass: 1420, speed: 1 },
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
  rest.push(colored(limb(V3(-0.07, hip[1] + 0.02, hip[2]), V3(0.07, hip[1] + 0.02, hip[2]), 0.125, 8), pants));
  rest.push(colored(limb(pelvis.clone().setY(hip[1] + 0.14), chest, 0.15, 8), jacket));
  rest.push(colored(limb(V3(-0.14, sh[1] - 0.02, sh[2]), V3(0.14, sh[1] - 0.02, sh[2]), 0.09, 8), jacket));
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

function buildBike(kind) {
  const paint = [], rest = [];
  if (kind === 'moto') {
    // escúter tipo 125 cc (el más habitual en Cartagena y La Manga), con piloto y casco
    const zf = 0.66, zr = -0.66, R = 0.29;
    const shield = side([[0.5, 0.5], [0.64, 0.86], [0.66, 1.06], [0.56, 1.13], [0.44, 0.98], [0.33, 0.6], [0.3, 0.42], [0.42, 0.42]], 0.48, 0.05), sp = shield.attributes.position; // escudo frontal, más estrecho por el faro y curvado hacia atrás
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), k = Math.min(1, Math.max(0, (y - 0.85) / 0.28)); sp.setX(i, x * (1 - 0.32 * k)); sp.setZ(i, sp.getZ(i) - x * x * 1.6); }
    shield.computeVertexNormals(); paint.push(shield);
    paint.push(side([[0.28, 0.42], [-0.05, 0.4], [-0.35, 0.44], [-0.7, 0.6], [-0.96, 0.76], [-0.98, 0.84], [-0.82, 0.88], [-0.2, 0.8], [0.02, 0.62], [0.2, 0.52]], 0.36, 0.05)); // carrocería trasera
    paint.push(side([[zf + 0.25, 0.56], [zf + 0.12, 0.64], [zf - 0.12, 0.64], [zf - 0.2, 0.58], [zf - 0.05, 0.6]], 0.14, 0.02)); // guardabarros
    rest.push(colored(side([[0.05, 0.79], [-0.15, 0.86], [-0.55, 0.9], [-0.82, 0.92], [-0.86, 0.86], [-0.3, 0.8], [-0.05, 0.76]], 0.3, 0.05), '#16171a')); // asiento
    rest.push(colored(new THREE.BoxGeometry(0.38, 0.05, 0.5).translate(0, 0.43, 0.06), '#2a2b2e')); // piso
    for (const x of [-0.06, 0.06]) rest.push(colored(tube(V3(x, R, zf), V3(x, 1.02, 0.52), 0.022), '#3a3d42')); // horquilla
    rest.push(colored(tube(V3(-0.33, 1.14, 0.52), V3(0.33, 1.14, 0.52), 0.018), '#222'), colored(new THREE.BoxGeometry(0.22, 0.1, 0.12).translate(0, 1.13, 0.54), '#1c1d20'));
    for (const x of [-1, 1]) { rest.push(colored(tube(V3(x * 0.22, 1.14, 0.52), V3(x * 0.27, 1.34, 0.5), 0.008), '#222'), colored(new THREE.BoxGeometry(0.1, 0.06, 0.02).translate(x * 0.28, 1.36, 0.5), '#16171a')); }
    rest.push(colored(new THREE.BoxGeometry(0.2, 0.1, 0.05).translate(0, 0.98, 0.69).rotateX(0), '#ffffff', 1));
    rest.push(colored(new THREE.BoxGeometry(0.18, 0.06, 0.04).translate(0, 0.82, -0.98), '#c01010', 2));
    rest.push(colored(new THREE.BoxGeometry(0.12, 0.1, 0.02).translate(0, 0.62, -0.97), '#d9d9d4'), colored(new THREE.BoxGeometry(0.09, 0.022, 0.004).translate(0, 0.64, -0.981), '#1c1d20'), colored(new THREE.BoxGeometry(0.07, 0.022, 0.004).translate(0, 0.6, -0.981), '#1c1d20'));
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
    rest.push(colored(new THREE.BoxGeometry(0.06, 0.04, 0.03).translate(0, 0.91, -0.215), '#c01010', 2));
    rider(rest, { hip: [0, 1.04, -0.2], knee: [0, 0.78, 0.08], foot: [0, 0.3, 0.02], sh: [0, 1.48, 0.06], hand: [0.25, 1.05, 0.36], helmet: null, jacket: '#4a5c70', pants: '#2a2f3a', pedal: true });
  }
  const pg = mergeGeometries(paint.map(g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
  return { paint: pg, rest: mergeGeometries(rest) };
}

const paintedMat = (style) => carShader(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.45, transparent: true }), style, 'trafico');
// de cada clase del tráfico salen variantes: parte de las berlinas son familiares y parte de las furgonetas, grandes
const VARIANT = { sedan: ['familiar', 0.38], van: ['furgon', 0.36] }, WHITE = new THREE.Color('#dcddda');
const NEAR = 42; // metros: por debajo, modelo completo
export class Fleet {
  constructor(scene, max) {
    this.scene = scene; this.models = {}; this.cam = null;
    this.paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.15 });
    this.restMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 });
    this.restMat.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = G.uNight;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEmit; varying float vEmit;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmit = aEmit;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEmit; uniform float uNight;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (vEmit > 0.5) totalEmissiveRadiance += (vEmit < 1.5 ? vec3(1.0,0.95,0.85)*(0.3+uNight*5.0) : vec3(1.0,0.08,0.05)*(0.6+uNight*1.8));`);
    };
    this.restMat.customProgramCacheKey = () => 'fleet1';
    for (const k of [...Object.keys(KINDS), 'familiar', 'furgon']) {
      const n = k === 'bus' ? 12 : max, bike = k === 'moto' || k === 'bike', K = carKit(k);
      if (K) { this.models[k] = this.pool(K.near, kitMaterial(K, 'trafico', true), n, 3); this.models[k].far = this.pool(K.far, kitMaterial(K, 'trafico', false), n, 3); this.models[k].R = K.R; continue; }
      if (!KINDS[k]) continue;
      if (!bike) { this.models[k] = this.pool(carModel(k, 1), paintedMat(k), n, 1); continue; }
      const m = buildBike(k), a = new THREE.InstancedMesh(m.paint, this.paintMat, n), b = new THREE.InstancedMesh(m.rest, this.restMat, n);
      a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      for (const o of [a, b]) this.show(o); this.models[k] = { a, b, rnd: null, n, i: 0 };
    }
    const any = Object.values(this.models)[0].a; // de la cámara solo se sabe al dibujar: vale la del fotograma anterior
    any.onBeforeRender = (r, sc, cam) => { if (cam.isPerspectiveCamera && cam.layers.mask & 1) (this.cam ||= new THREE.Vector3()).setFromMatrixPosition(cam.matrixWorld); };
  }
  show(o) { o.count = 0; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; this.scene.add(o); }
  // malla instanciada con sus atributos por coche: aRnd (azar) o aFx (azar, giro de las ruedas, freno)
  pool(geo, mat, n, size) {
    const g = shareGeo(geo), rnd = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); g.setAttribute(size === 3 ? 'aFx' : 'aRnd', rnd);
    const a = new THREE.InstancedMesh(g, mat, n); a.renderOrder = -1; // lleva sombra de contacto y lunas transparentes: antes que lo demás transparente
    a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.show(a); return { a, b: null, rnd, n, i: 0 };
  }
  begin() { for (const k in this.models) { const m = this.models[k]; m.i = 0; if (m.far) m.far.i = 0; } }
  add(kind, matrix, color) {
    const az = color.azar ??= Math.random(), v = VARIANT[kind]; if (v && az * 7.31 % 1 < v[1] && this.models[v[0]]) { kind = v[0]; }
    let m = this.models[kind]; if (!m) return;
    if (m.far) {
      // el color es propio de cada coche: sirve también para recordar por dónde iba, girar las ruedas y saber si frena
      const e = matrix.elements, x = e[12], z = e[14], now = performance.now(), s = color.st ||= { x, z, a: 0, v: 0, br: 0, t: now }, d = Math.hypot(x - s.x, z - s.z), dt = Math.max(0.004, (now - s.t) / 1000);
      if (d < 5) { s.a = (s.a + d / m.R) % (Math.PI * 2); const w = d / dt; s.br += ((w < s.v - dt * 1.2 || w < 0.4 ? 1 : 0) - s.br) * Math.min(1, dt * 7); s.v += (w - s.v) * Math.min(1, dt * 6); } s.x = x; s.z = z; s.t = now;
      if (kind === 'van' || kind === 'furgon') { if (az * 13.7 % 1 < 0.72) color = WHITE; }
      if (this.cam && Math.hypot(x - this.cam.x, z - this.cam.z) > NEAR) m = m.far; if (m.i >= m.n) return;
      const f = m.rnd.array, o = m.i * 3; f[o] = az; f[o + 1] = s.a; f[o + 2] = s.br;
    } else { if (m.i >= m.n) return; if (m.rnd) m.rnd.array[m.i] = az; } // suciedad y matrícula propias de cada coche
    m.a.setMatrixAt(m.i, matrix); m.b?.setMatrixAt(m.i, matrix); m.a.setColorAt(m.i, color); m.i++;
  }
  end() {
    const put = (m) => {
      m.a.count = m.i; m.a.instanceMatrix.needsUpdate = m.a.instanceColor.needsUpdate = true;
      if (m.b) { m.b.count = m.i; m.b.instanceMatrix.needsUpdate = true; }
      if (m.rnd) m.rnd.needsUpdate = true;
    };
    for (const k in this.models) { put(this.models[k]); if (this.models[k].far) put(this.models[k].far); }
  }
}
