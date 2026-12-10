// Geometrías procedurales: árboles, palmeras, pinos, farolas, semáforos, molinos, faros, barcos, sombrillas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './sky.js';
import { mulberry } from './sky.js';

function colorize(geo, color, jitter = 0, rnd = Math.random) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const n = geo.attributes.position.count, c = new Float32Array(n * 3), col = new THREE.Color(color);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (rnd() - 0.5) * jitter;
    for (let j = 0; j < 3; j++) { c[(i + j) * 3] = col.r * k; c[(i + j) * 3 + 1] = col.g * k; c[(i + j) * 3 + 2] = col.b * k; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k);
  return geo;
}

function blob(r, detail, rnd, squash = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const k = 1 + (Math.sin(v.x * 3.1 + v.y * 2.3) * 0.5 + Math.sin(v.z * 4.7) * 0.5) * 0.18 + (rnd() - 0.5) * 0.12;
    p.setXYZ(i, v.x * k, v.y * k * squash, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function makeTreeGeos() {
  const rnd = mulberry(5);
  // árbol de alineación (ficus, morera, olmo)
  const trunk = colorize(new THREE.CylinderGeometry(0.16, 0.26, 3.2, 7).translate(0, 1.6, 0), 0x6b5440, 0.1, rnd);
  const crowns = [];
  for (let i = 0; i < 4; i++) {
    const b = blob(1.6 + rnd() * 0.6, 1, rnd, 0.8).translate((rnd() - 0.5) * 1.6, 4.2 + rnd() * 1.2, (rnd() - 0.5) * 1.6);
    crowns.push(colorize(b, new THREE.Color().setHSL(0.22 + rnd() * 0.07, 0.38 + rnd() * 0.12, 0.17 + rnd() * 0.07), 0.3, rnd));
  }
  const broad = mergeGeometries([trunk, ...crowns]);

  // palmera datilera / washingtonia
  const parts = [];
  const tr = new THREE.CylinderGeometry(0.17, 0.24, 9, 8, 12, true);
  const tp = tr.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i) + 4.5; const bend = (y / 9) ** 2 * 0.9; tp.setXYZ(i, tp.getX(i) * (1 + 0.08 * Math.sin(y * 9)) + bend, y, tp.getZ(i) * (1 + 0.08 * Math.sin(y * 9))); }
  tr.computeVertexNormals();
  parts.push(colorize(tr, 0x8a7458, 0.15, rnd));
  const top = new THREE.Vector3(0.9, 9, 0);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + rnd() * 0.3, droop = 0.35 + rnd() * 0.5, L = 3.4 + rnd() * 1.0;
    const g = new THREE.BufferGeometry(); const v = [];
    const segs = 6;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const P = t => new THREE.Vector3(Math.cos(a) * L * t, Math.sin(t * Math.PI * 0.55) * 1.2 - t * t * L * droop, Math.sin(a) * L * t);
      const w0 = Math.sin(t0 * Math.PI) * 0.55 + 0.05, w1 = Math.sin(t1 * Math.PI) * 0.55 + 0.05;
      const side = new THREE.Vector3(-Math.sin(a), 0.25, Math.cos(a)).normalize();
      const p0 = P(t0), p1 = P(t1);
      const A = p0.clone().addScaledVector(side, w0), B = p0.clone().addScaledVector(side, -w0), C = p1.clone().addScaledVector(side, w1), D = p1.clone().addScaledVector(side, -w1);
      const M = p0.clone().add(new THREE.Vector3(0, 0.12, 0)), M1 = p1.clone().add(new THREE.Vector3(0, 0.12, 0));
      v.push(...A.toArray(), ...M.toArray(), ...C.toArray(), ...M.toArray(), ...M1.toArray(), ...C.toArray());
      v.push(...M.toArray(), ...B.toArray(), ...M1.toArray(), ...B.toArray(), ...D.toArray(), ...M1.toArray());
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.translate(top.x, top.y, top.z); g.computeVertexNormals();
    parts.push(colorize(g, new THREE.Color().setHSL(0.2 + rnd() * 0.04, 0.45, 0.24 + rnd() * 0.06), 0.15, rnd));
  }
  parts.push(colorize(blob(0.6, 0, rnd).translate(top.x, top.y - 0.3, top.z), 0x7a6338, 0.2, rnd));
  const palm = mergeGeometries(parts);

  // pino carrasco: copa en parasol
  const pt = new THREE.CylinderGeometry(0.18, 0.34, 6.5, 7, 6);
  const pp = pt.attributes.position;
  for (let i = 0; i < pp.count; i++) { const y = pp.getY(i) + 3.25; pp.setXYZ(i, pp.getX(i) + Math.sin(y * 0.5) * 0.4, y, pp.getZ(i) + y * 0.08); }
  pt.computeVertexNormals();
  const pparts = [colorize(pt, 0x5a4636, 0.15, rnd)];
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 1.8;
    pparts.push(colorize(blob(1.9 + rnd() * 0.7, 1, rnd, 0.45).translate(Math.cos(a) * r, 6.6 + rnd() * 0.9, Math.sin(a) * r + 0.5),
      new THREE.Color().setHSL(0.27 + rnd() * 0.04, 0.35, 0.2 + rnd() * 0.05), 0.25, rnd));
  }
  const pine = mergeGeometries(pparts);
  return [broad, palm, pine];
}

export function treeMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.11;
          float sw = max(0., position.y-2.5)*0.012;
          transformed.x += sin(uTime*1.3+ph)*sw*(1.0+0.3*sin(uTime*3.1+position.y));
          transformed.z += cos(uTime*1.1+ph)*sw*0.6;
        #endif`);
  };
  m.customProgramCacheKey = () => 'tree1';
  return m;
}

export function makeLampGeos() {
  const pole = new THREE.CylinderGeometry(0.07, 0.11, 7.5, 5, 1, true).translate(0, 3.75, 0);
  const arm = new THREE.CylinderGeometry(0.04, 0.04, 1.6, 4, 1, true).rotateZ(Math.PI / 2 - 0.15).translate(-0.75, 7.55, 0);
  const base = new THREE.CylinderGeometry(0.16, 0.2, 0.5, 6, 1, true).translate(0, 0.25, 0);
  const metal = mergeGeometries([pole, arm, base].map(g => { g.deleteAttribute('uv'); return g; }));
  const head = new THREE.BoxGeometry(0.75, 0.16, 0.34).translate(-1.45, 7.62, 0);
  head.deleteAttribute('uv');
  return { metal, head };
}

export function makeTrafficLightGeos() {
  const pole = new THREE.CylinderGeometry(0.07, 0.09, 3.2, 6).translate(0, 1.6, 0);
  const box = new THREE.BoxGeometry(0.32, 0.95, 0.26).translate(0, 3.3, 0);
  const metal = mergeGeometries([pole, box].map(g => { g.deleteAttribute('uv'); return g; }));
  const lamp = (y) => new THREE.CircleGeometry(0.1, 8).translate(0, y, 0.135); // disco plano: 8 triángulos
  return { metal, red: lamp(3.6), amber: lamp(3.3), green: lamp(3.0) };
}

// Molinos de viento de velas latinas (ocho velas triangulares y caperuza giratoria), en dos tipos documentados:
//  - harinero del Campo de Cartagena (Torre-Pacheco, Tío Pacorro, Bolea, Las Casicas…): torre troncocónica encalada
//    sobre su andén, la plataforma elevada alrededor de la base (Martínez Martínez, Revista Murciana de Antropología;
//    los restaurados se pintan de blanco, aunque antes eran de un rosa «Valencia», según la Asociación Molinos de Viento);
//  - salinero de San Pedro del Pinatar (Quintín, La Calcetera): mampostería de arenisca vista y sin andén, con el canal
//    de toma desde el Mar Menor y su compuerta al pie (Blanco Gago y Gracia Antolinos, «Los molinos de las salinas
//    de San Pedro del Pinatar», Jornadas de Patrimonio de la Región de Murcia; Guía Repsol).
export function makeWindmill(type = 'harinero', seed = 0) {
  const g = new THREE.Group(), salt = type === 'salinero';
  const wallMat = salt ? ashlarMat(0xb8a17a, true) : new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.9 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(salt ? 2.4 : 2.6, salt ? 3.2 : 3.4, 9, 20), wallMat); tower.position.y = 4.5; g.add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 2.6, 20), new THREE.MeshStandardMaterial({ color: salt ? 0x4f4234 : 0x5d4a38, roughness: 0.8 })); cap.position.y = 10.3; g.add(cap);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.3), new THREE.MeshStandardMaterial({ color: salt ? 0x5a4632 : 0x4a6a8a })); door.position.set(0, salt ? 1 : 2.1, 3.25); g.add(door);
  if (!salt) {
    // andén: plataforma circular de mampostería encalada con su escalera
    const stone = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.95 });
    const anden = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, 1.2, 28), stone); anden.position.y = 0.55; g.add(anden);
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 1.6), stone); st.position.set(0, 0.3, 6.4); g.add(st);
  } else {
    // canal de toma y compuerta al pie (el agua entra desde el Mar Menor hacia la noria de tímpanos)
    const conc = new THREE.MeshStandardMaterial({ color: 0x9f9786, roughness: 0.95 });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.8, 7), conc); w.position.set(s * 0.8, 0.1, -5.5); g.add(w); }
    const gate = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 0.12), new THREE.MeshStandardMaterial({ color: 0x3d3a35, roughness: 0.6, metalness: 0.5 })); gate.position.set(0, 0.5, -3.4); g.add(gate);
  }
  const rotor = new THREE.Group(); rotor.position.set(0, 9.8, 3.1);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a5238, roughness: 0.9 });
  const cloth = new THREE.MeshStandardMaterial({ color: salt ? 0xe6dfcd : 0xece6d6, roughness: 1, side: THREE.DoubleSide });
  const poles = [], sails = [];
  // velas más o menos desplegadas según el molino (no todos tienen el mismo trapo puesto)
  const furl = 0.75 + 0.25 * ((seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const pole = new THREE.BoxGeometry(0.12, 8, 0.12).translate(0, 4, 0).rotateZ(a); pole.deleteAttribute('uv'); poles.push(pole);
    const sh = new THREE.Shape(); sh.moveTo(0, 1.2); sh.lineTo(2.2 * furl, 1.2 + 6.4 * furl); sh.lineTo(0, 1.2 + 6.8 * furl); sh.lineTo(0, 1.2);
    const sg = new THREE.ShapeGeometry(sh).rotateZ(a); sg.deleteAttribute('uv'); sails.push(sg);
  }
  rotor.add(new THREE.Mesh(mergeGeometries(poles), wood), new THREE.Mesh(mergeGeometries(sails), cloth));
  g.add(rotor);
  g.userData.rotor = rotor;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// Faro (Cabo de Palos: torre de sillería de unos 51 m)
export function makeLighthouse(h = 30) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0xb8ab92, roughness: 0.9 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 14), new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.9 })); base.position.y = 3; g.add(base);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, h, 24), stone); t.position.y = h / 2; g.add(t);
  const gal = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x333333 })); gal.position.y = h + 0.25; g.add(gal);
  const lan = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 3.2, 16), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff2c0, emissiveIntensity: 0, roughness: 0.2, metalness: 0.4 })); lan.position.y = h + 2.1; g.add(lan);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2e3d33, metalness: 0.6, roughness: 0.4 })); dome.position.y = h + 3.7; g.add(dome);
  const beamG = new THREE.ConeGeometry(14, 700, 24, 1, true).rotateZ(Math.PI / 2).translate(350, 0, 0);
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const pivot = new THREE.Group(); pivot.position.y = h + 2.1; pivot.add(beam);
  const beam2 = beam.clone(); beam2.rotation.y = Math.PI; pivot.add(beam2);
  g.add(pivot);
  g.userData = { lantern: lan, pivot };
  g.traverse(o => { if (o.isMesh && o.material !== beam.material) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// sillería: hiladas de 50 cm y sillares de ~90 cm a matajuntas, con tono variable y llagas oscuras.
// En la torre (uCyl = 1) los sillares se cuentan a lo largo del perímetro.
function ashlarMat(color, cyl, rough = 0.9) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAP; varying vec3 vAN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAP = position; vAN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAP; varying vec3 vAN;
      float ah(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float row = floor(vAP.y / 0.5);
      float along = ${cyl ? 'atan(vAP.z, vAP.x) * length(vAP.xz)' : '(abs(vAN.x) > 0.5 ? vAP.z : vAP.x)'};
      float colx = (along + row * 0.45) / 0.9;
      vec2 cell = vec2(floor(colx), row);
      float mort = max(1.0 - smoothstep(0.0, 0.05, fract(vAP.y / 0.5)), 1.0 - smoothstep(0.0, 0.035, fract(colx)));
      diffuseColor.rgb *= (0.86 + ah(cell)*0.22) * (1.0 - mort*0.28) * (0.95 + 0.05*sin(vAP.y*0.7));`);
  };
  m.customProgramCacheKey = () => 'ashlar' + (cyl ? 'c' : 'b');
  return m;
}

// Faro de Cabo de Palos (1865): torre troncocónica de sillería gris de 51 m sobre la casa de los
// fareros, de planta cuadrada y dos alturas; cornisa sobre ménsulas, galería con barandilla y linterna.
export function makeFaroCaboPalos() {
  const g = new THREE.Group();
  const stone = ashlarMat(0x9d978c, true), house = ashlarMat(0xc6b998, false);
  const trim = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.5, metalness: 0.5 });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  // casa de los fareros: cuadrada, dos alturas, cornisa y pretil; ventanas con recercado claro
  const W = 21, Hh = 8.5;
  add(new THREE.BoxGeometry(W, Hh + 4, W), house, 0, (Hh - 4) / 2, 0); // se hunde en la ladera
  add(new THREE.BoxGeometry(W + 0.6, 0.35, W + 0.6), trim, 0, Hh + 0.15, 0);
  add(new THREE.BoxGeometry(W + 0.2, 0.9, W + 0.2), house, 0, Hh + 0.75, 0);
  add(new THREE.BoxGeometry(W + 0.5, 0.5, W + 0.5), trim, 0, 0.25, 0);
  for (const side of [0, 1, 2, 3]) for (let i = -3; i <= 3; i++) for (const fy of [2.1, 6.0]) {
    if (i === 0 && fy < 3 && side === 0) { // puerta
      const d = add(new THREE.BoxGeometry(1.6, 2.9, 0.1), dark, 0, 1.45, W / 2 + 0.02); d.rotation.y = 0; continue;
    }
    if (Math.abs(i) === 3) continue;
    const a = side * Math.PI / 2, r = W / 2 + 0.03, x = Math.sin(a) * r + Math.cos(a) * i * 2.8, z = Math.cos(a) * r - Math.sin(a) * i * 2.8;
    const fr = add(new THREE.BoxGeometry(1.35, 1.95, 0.08), trim, x, fy, z); fr.rotation.y = a;
    const gl = add(new THREE.BoxGeometry(0.95, 1.55, 0.1), dark, x + Math.sin(a) * 0.02, fy, z + Math.cos(a) * 0.02); gl.rotation.y = a;
  }
  // torre: arranca en el tejado de la casa, de 3,9 a 2,7 m de radio
  const t0 = Hh, H = 51, top = H - 6.5;
  add(new THREE.CylinderGeometry(4.3, 4.4, 1.2, 32), stone, 0, t0 + 1.2, 0); // basamento
  add(new THREE.CylinderGeometry(2.75, 3.9, top - t0, 32, 1, true), stone, 0, t0 + (top - t0) / 2 + 0.6, 0);
  // ventanucos de la escalera en vertical
  for (let y = t0 + 5; y < top - 3; y += 6.5) {
    const r = 3.9 - (3.9 - 2.75) * (y - t0) / (top - t0) + 0.02;
    add(new THREE.BoxGeometry(0.55, 1.1, 0.12), dark, 0, y, r);
  }
  // cornisa con ménsulas y galería
  add(new THREE.CylinderGeometry(3.6, 2.85, 1.0, 32), stone, 0, top + 1.1, 0);
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const m = add(new THREE.BoxGeometry(0.35, 0.8, 0.7), stone, Math.sin(a) * 2.95, top + 0.3, Math.cos(a) * 2.95); m.rotation.y = a; }
  add(new THREE.CylinderGeometry(3.7, 3.7, 0.25, 32), trim, 0, top + 1.7, 0);
  // barandilla de la galería
  const rail = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.4, metalness: 0.6 });
  add(new THREE.TorusGeometry(3.55, 0.05, 4, 48).rotateX(Math.PI / 2), rail, 0, top + 2.75, 0);
  for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; add(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 4), rail, Math.sin(a) * 3.55, top + 2.25, Math.cos(a) * 3.55); }
  // linterna: basamento, cristalera de 16 caras, cúpula oscura con veleta
  add(new THREE.CylinderGeometry(1.9, 1.9, 0.9, 16), trim, 0, top + 2.25, 0);
  const lan = add(new THREE.CylinderGeometry(1.75, 1.75, 2.6, 16), new THREE.MeshStandardMaterial({ color: 0x9fb3bf, emissive: 0xfff2c0, emissiveIntensity: 0, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.75 }), 0, top + 4.0, 0);
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; add(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 4), dark, Math.sin(a) * 1.77, top + 4.0, Math.cos(a) * 1.77); }
  add(new THREE.SphereGeometry(1.95, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1), dark, 0, top + 5.3, 0);
  add(new THREE.SphereGeometry(0.22, 10, 6), dark, 0, top + 6.75, 0);
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 4), dark, 0, top + 7.3, 0);
  const beamG = new THREE.ConeGeometry(14, 700, 24, 1, true).rotateZ(Math.PI / 2).translate(350, 0, 0);
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const pivot = new THREE.Group(); pivot.position.y = top + 4.0; pivot.add(beam);
  const beam2 = beam.clone(); beam2.rotation.y = Math.PI; pivot.add(beam2); g.add(pivot);
  g.userData = { lantern: lan, pivot };
  g.traverse(o => { if (o.isMesh && o.material !== beam.material && o !== lan) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

const boatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });
function vc(geo, color) {
  geo = geo.index ? geo.toNonIndexed() : geo; if (geo.attributes.uv) geo.deleteAttribute('uv');
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
export function makeSailboat(rnd) {
  const hull = new THREE.CylinderGeometry(0.01, 1.2, 7, 8, 1).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.3, 0);
  const mast = new THREE.CylinderGeometry(0.05, 0.06, 9, 5).translate(0, 4.8, 0.6);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 8.2); sh.lineTo(3.2, 0.2); sh.lineTo(0, 0);
  const sail = new THREE.ShapeGeometry(sh).rotateY(-Math.PI / 2 + 0.3).translate(0, 1, 0.6);
  const m = new THREE.Mesh(mergeGeometries([vc(hull, rnd() < 0.7 ? 0xf5f5f2 : 0x1f3f6a), vc(mast, 0xcccccc), vc(sail, rnd() < 0.85 ? 0xfbfbf8 : 0xe85c3a)]), boatMat);
  m.castShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}

export function makeMotorboat(rnd) {
  const hull = new THREE.CylinderGeometry(0.01, 1.1, 6, 8).rotateX(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.35, 0);
  const cab = new THREE.BoxGeometry(1.4, 0.9, 2.2).translate(0, 0.95, 0.4);
  const m = new THREE.Mesh(mergeGeometries([vc(hull, 0xf7f7f4), vc(cab, rnd() < 0.5 ? 0x223344 : 0xf0f0f0)]), boatMat);
  m.castShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}

export function makeParasolGeo() {
  const pole = new THREE.CylinderGeometry(0.03, 0.03, 2.3, 5).translate(0, 1.15, 0); pole.deleteAttribute('uv');
  const top = new THREE.ConeGeometry(1.25, 0.45, 10, 1, true).translate(0, 2.25, 0); top.deleteAttribute('uv');
  return { pole, top };
}
