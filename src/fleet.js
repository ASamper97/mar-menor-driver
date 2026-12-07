// Flota instanciada: coches, furgonetas, autobuses, motos y bicis del tráfico con muy pocas llamadas de dibujo.
// Cada modelo son dos mallas instanciadas: la pintura (con color por vehículo) y el resto (cristales, ruedas,
// gomas, faros y pilotos, con brillo nocturno).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wheelGeo } from './car.js';
import { carBody, splitGroups } from './carbody.js';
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

function rider(z, lean = 0.25) {
  const torso = new THREE.CapsuleGeometry(0.2, 0.45, 3, 8).rotateX(lean).translate(0, 1.25, z);
  const head = new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.72, z + 0.14);
  const legs = [-0.14, 0.14].map(x => new THREE.CapsuleGeometry(0.075, 0.6, 3, 6).rotateX(-1.1).translate(x, 0.82, z + 0.25));
  return { torso, head, legs };
}

// lo: versión ligera (unos 700 triángulos) para los coches aparcados
export function buildModel(kind, lo = false) {
  const s = KINDS[kind];
  const paint = [], rest = [];
  if (kind === 'moto') {
    paint.push(box(0.32, 0.35, 1.1, 0, 0.72, 0.05), box(0.28, 0.18, 0.5, 0, 0.95, -0.3));
    rest.push(colored(cyl(0.3, 0.1, 0, 0.3, 0.72), '#151515'), colored(cyl(0.3, 0.1, 0, 0.3, -0.72), '#151515'));
    rest.push(colored(box(0.06, 0.06, 0.7, 0, 1.0, 0.55).rotateX(0.5), '#9a9a9a'), colored(box(0.6, 0.04, 0.04, 0, 1.15, 0.55), '#222'));
    rest.push(colored(box(0.16, 0.12, 0.06, 0, 0.95, 0.85), '#ffffff', 1), colored(box(0.14, 0.06, 0.04, 0, 0.9, -0.62), '#c01010', 2));
    const r = rider(-0.05, 0.35);
    rest.push(colored(r.torso, '#2c2f36'), colored(r.head, '#111318'), ...r.legs.map(l => colored(l, '#1e2a3a')));
  } else if (kind === 'bike') {
    rest.push(colored(new THREE.TorusGeometry(0.33, 0.025, 6, 20).rotateY(Math.PI / 2).translate(0, 0.35, 0.52), '#1a1a1a'));
    rest.push(colored(new THREE.TorusGeometry(0.33, 0.025, 6, 20).rotateY(Math.PI / 2).translate(0, 0.35, -0.52), '#1a1a1a'));
    paint.push(box(0.05, 0.05, 1.0, 0, 0.62, 0).rotateX(0.0), box(0.05, 0.55, 0.05, 0, 0.62, -0.2), box(0.05, 0.05, 0.6, 0, 0.82, 0.25).rotateX(-0.4));
    const r = rider(-0.1, 0.45);
    rest.push(colored(r.torso, '#3b6ea5'), colored(r.head, '#e9c4a0'), ...r.legs.map(l => colored(l, '#222')));
  } else if (kind === 'bus') {
    const L = s.L, W = s.W;
    paint.push(box(W, 2.4, L, 0, 1.75, 0));
    rest.push(colored(box(W + 0.02, 1.0, L - 1.6, 0, 2.2, -0.2), '#101820'), colored(box(W - 0.2, 1.2, 0.05, 0, 2.0, L / 2 + 0.01), '#101820'));
    rest.push(colored(box(W + 0.03, 0.25, L, 0, 0.75, 0), '#1c5fa8'));
    for (const z of [L / 2 - 2.2, -L / 2 + 2.4]) for (const x of [-1, 1]) rest.push(colored(cyl(0.5, 0.3, x * (W / 2 - 0.15), 0.5, z, 14), '#161616'));
    for (const x of [-1, 1]) { rest.push(colored(box(0.35, 0.18, 0.05, x * 0.9, 0.9, L / 2 + 0.03), '#ffffff', 1)); rest.push(colored(box(0.3, 0.3, 0.05, x * 1.0, 1.0, -L / 2 - 0.03), '#c01010', 2)); }
    rest.push(colored(box(1.6, 0.3, 0.06, 0, 2.95, L / 2 + 0.02), '#ffb000', 1));
  } else {
    const cb = carBody(s, lo ? 10 : 20), [pb, gb, tb] = splitGroups(cb.geo);
    paint.push(pb);
    if (gb) rest.push(colored(gb, '#0c1216'));
    if (tb) rest.push(colored(tb, '#16181b'));
    const zA = -s.L / 2 + cb.cabinT[1] * s.L;
    if (!lo) for (const x of [-1, 1]) paint.push(box(0.2, 0.12, 0.09, x * (s.W / 2 + 0.05), s.belt + 0.06, zA - 0.12));
    rest.push(colored(box(s.W * 0.84, 0.13, 0.1, 0, 0.33, s.L / 2 - 0.03), '#16181b'), colored(box(s.W * 0.84, 0.13, 0.1, 0, 0.35, -s.L / 2 + 0.03), '#16181b'));
    const R = cb.R;
    if (lo) {
      for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) rest.push(colored(cyl(R, 0.22, sx * (s.W / 2 - 0.13), R, sz * s.wb / 2, 7), '#1b1b1b'));
    } else {
      const wg = wheelGeo(R, 0.24, 10);
      for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        rest.push(colored(wg.tire.clone().translate(sx * (s.W / 2 - 0.14), R, sz * s.wb / 2), '#1b1b1b'));
        const d = wg.disc.clone(); if (sx < 0) d.scale(-1, 1, 1); rest.push(colored(d.translate(sx * (s.W / 2 - 0.14), R, sz * s.wb / 2), '#9a9da1'));
      }
    }
    for (const x of [-1, 1]) {
      rest.push(colored(box(0.4, 0.1, 0.08, x * s.W * 0.31, cb.frontH * 0.84, s.L / 2 - 0.02), '#ffffff', 1));
      rest.push(colored(box(0.34, 0.1, 0.06, x * s.W * 0.34, cb.rearH * 0.86, -s.L / 2 + 0.015), '#c01010', 2));
    }
  }
  const pg = mergeGeometries(paint.map(g => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
  const rg = mergeGeometries(rest);
  return { paint: pg, rest: rg };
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
      const a = new THREE.InstancedMesh(m.paint, this.paintMat, n), b = new THREE.InstancedMesh(m.rest, this.restMat, n);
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
