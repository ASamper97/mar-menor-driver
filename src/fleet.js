// Flota instanciada: coches, furgonetas, autobuses, motos y bicis del tráfico con muy pocas llamadas de dibujo.
// Cada modelo son dos mallas instanciadas: la pintura (con color por vehículo) y el resto (cristales, ruedas,
// gomas, faros y pilotos, con brillo nocturno).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { wheelGeo } from './car.js';
import { carBody, splitGroups, carTexture, WHITE_UV, paintMask } from './carbody.js';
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
    paint.push(new RoundedBoxGeometry(W, H - 0.35, L, 3, 0.16).translate(0, 0.35 + (H - 0.35) / 2, 0));
    const dark = '#0e151b';
    // ventanas laterales con montantes y luna delantera/trasera
    for (const x of [-1, 1]) {
      let z = L / 2 - 1.2; const doorsZ = [L / 2 - 1.05, -0.4];
      while (z > -L / 2 + 0.7) {
        const len = 1.25; rest.push(colored(new THREE.BoxGeometry(0.02, 1.05, len).translate(x * (W / 2 + 0.005), 2.28, z - len / 2), dark)); z -= len + 0.12;
      }
      if (x < 0) for (const dz of doorsZ) rest.push(colored(new THREE.BoxGeometry(0.025, 2.45, 1.2).translate(x * (W / 2 + 0.01), 1.6, dz), '#1a2128'));
    }
    rest.push(colored(new THREE.BoxGeometry(W - 0.22, 1.95, 0.03).translate(0, 1.95, L / 2 + 0.01), dark));
    rest.push(colored(new THREE.BoxGeometry(W - 0.4, 0.9, 0.03).translate(0, 2.25, -L / 2 - 0.01), dark));
    rest.push(colored(new THREE.BoxGeometry(1.7, 0.28, 0.04).translate(0, 2.8, L / 2 + 0.02), '#ffb000', 1)); // letrero de destino
    rest.push(colored(new THREE.BoxGeometry(W + 0.03, 0.4, L - 0.2).translate(0, 0.58, 0), '#3a3f45')); // faldón
    rest.push(colored(new RoundedBoxGeometry(1.4, 0.3, 3.2, 2, 0.08).translate(0, H + 0.12, -1.5), '#d9dcdf')); // climatizador
    for (const z of [L / 2 - 2.6, -L / 2 + 3.0]) for (const x of [-1, 1]) {
      const arch = new THREE.Shape(); arch.absarc(0, 0, 0.62, 0, Math.PI, false); arch.lineTo(0.62, 0);
      rest.push(colored(new THREE.ShapeGeometry(arch, 10).rotateY(x * Math.PI / 2).translate(x * (W / 2 + 0.008), 0.48, z), '#0b0c0d'));
      rest.push(colored(cyl(0.48, 0.3, x * (W / 2 - 0.12), 0.48, z, 18), '#161616'), colored(cyl(0.3, 0.32, x * (W / 2 - 0.12), 0.48, z, 12), '#8d9196'));
    }
    for (const x of [-1, 1]) {
      rest.push(colored(new THREE.BoxGeometry(0.42, 0.16, 0.05).translate(x * 0.88, 0.85, L / 2 + 0.03), '#ffffff', 1));
      rest.push(colored(new THREE.BoxGeometry(0.22, 0.5, 0.05).translate(x * 1.08, 1.05, -L / 2 - 0.03), '#c01010', 2));
      rest.push(colored(tube(V3(x * (W / 2 - 0.05), 2.6, L / 2 - 0.1), V3(x * (W / 2 + 0.25), 2.55, L / 2 + 0.2), 0.02), '#1a1a1a'), colored(new THREE.BoxGeometry(0.06, 0.38, 0.2).translate(x * (W / 2 + 0.28), 2.3, L / 2 + 0.22), '#1a1a1a'));
    }
    rest.push(colored(new THREE.BoxGeometry(0.52, 0.11, 0.02).translate(0, 0.62, L / 2 + 0.02), '#f4f4f0'));
  } else {
    const cb = carBody(s, lo ? 18 : 24), [pb, gb, tb] = splitGroups(cb.geo);
    pb.userData.keepUv = true; paint.push(pb);
    if (gb) rest.push(colored(gb, '#0c1216'));
    if (tb) rest.push(colored(tb, '#16181b'));
    const zA = -s.L / 2 + cb.cabinT[1] * s.L;
    if (!lo) for (const x of [-1, 1]) paint.push(box(0.16, 0.11, 0.08, x * (s.W / 2 + 0.02), cb.frontH + 0.1, zA - 0.18));
    const R = cb.R;
    if (lo) {
      for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) rest.push(colored(cyl(R, 0.22, sx * (s.W / 2 - 0.13), R, sz > 0 ? cb.axles[0] : cb.axles[1], 8), '#1b1b1b'));
    } else {
      const wg = wheelGeo(R, 0.24, 10);
      for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        const az = sz > 0 ? cb.axles[0] : cb.axles[1];
        rest.push(colored(wg.tire.clone().translate(sx * (s.W / 2 - 0.13), R, az), '#1b1b1b'));
        const d = wg.disc.clone(); if (sx < 0) d.scale(-1, 1, 1); rest.push(colored(d.translate(sx * (s.W / 2 - 0.13), R, az), '#9a9da1'));
      }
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

const STYLED = { hatch: 1, sedan: 1, suv: 1, van: 1 };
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
  return (FP[style] = m);
}
export class Fleet {
  constructor(scene, max) {
    this.scene = scene; this.models = {};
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
    for (const k of Object.keys(KINDS)) {
      const m = buildModel(k), n = k === 'bus' ? 12 : max;
      const a = new THREE.InstancedMesh(m.paint, KINDS[k].style in STYLED ? fleetPaint(KINDS[k].style) : this.paintMat, n), b = new THREE.InstancedMesh(m.rest, this.restMat, n);
      a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      for (const o of [a, b]) { o.count = 0; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; scene.add(o); }
      this.models[k] = { a, b, n, i: 0 };
    }
  }
  begin() { for (const k in this.models) this.models[k].i = 0; }
  add(kind, matrix, color) {
    const m = this.models[kind]; if (!m || m.i >= m.n) return;
    m.a.setMatrixAt(m.i, matrix); m.b.setMatrixAt(m.i, matrix); m.a.setColorAt(m.i, color); m.i++;
  }
  end() {
    for (const k in this.models) {
      const m = this.models[k]; m.a.count = m.b.count = m.i;
      m.a.instanceMatrix.needsUpdate = m.b.instanceMatrix.needsUpdate = true; m.a.instanceColor.needsUpdate = true;
    }
  }
}
