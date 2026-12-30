// Geometrías procedurales: árboles, farolas, semáforos, molinos, faros, barcos, sombrillas, y el taller de piezas que
// comparten con el mobiliario urbano: varias materias (acero, madera, plástico…) en una sola malla y un material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './sky.js';
import { mulberry } from './sky.js';
import { uDet, DETAIL_GLSL } from './detail.js';
import { loadModel } from './models.js';

// ---------------------------------------------------------------- mobiliario modelado (tools/blender/mobiliario.py)
// Llamar antes de crear World y después de initModels(). Nunca lanza: si falla, quedan las piezas de este archivo.
let MOB = null;
export async function preloadProps() {
  if (MOB) return true;
  try {
    const { parts, material } = await loadModel('mob'), geo = {}; for (const [n, o] of Object.entries(parts)) geo[n] = o.geometry;
    for (const n of ['farola', 'farola_luz', 'semaforo', 'papelera', 'banco', 'hidrante', 'bolardo', 'jardinera', 'aire', 'silla', 'mesa']) if (!geo[n]) throw new Error('falta ' + n);
    material.envMapIntensity = 0.9; MOB = { geo, mat: material }; return true;
  } catch (e) { console.warn('mobiliario: se usa el de reserva', e); return false; }
}
// { geo: {farola, farola_luz, semaforo, papelera, banco, hidrante, bolardo, jardinera, aire, silla, mesa}, mat } o null
export const propModels = () => MOB;

// ---------------------------------------------------------------- piezas con acabado por vértice
// aM = (acabado, rugosidad, metal). El acabado elige grano, relieve y desgaste en pieceMaterial().
export const K = { pintura: 0, galva: 1, maderaX: 2, maderaY: 3, plastico: 4, hormigon: 5, vidrio: 6, rejilla: 7, difusor: 8, tela: 9, nervado: 10, perforada: 11, enlucido: 12, fundicion: 13, silleria: 14, sillar: 15 };
const FIN = [[0.5, 0.15], [0.5, 0.6], [0.78, 0], [0.8, 0], [0.55, 0], [0.92, 0], [0.12, 0.1], [0.6, 0.3], [0.35, 0], [0.95, 0], [0.5, 0], [0.5, 0.25], [0.92, 0], [0.55, 0.4], [0.93, 0], [0.93, 0]];

export function piece(geo, color, kind = K.pintura, rough = FIN[kind][0], metal = FIN[kind][1]) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color), n = geo.attributes.position.count, C = new Float32Array(n * 3), M = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { C.set([c.r, c.g, c.b], i * 3); M.set([kind, rough, metal], i * 3); }
  for (const a of Object.keys(geo.attributes)) if (a !== 'position' && a !== 'normal') geo.deleteAttribute(a);
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('aM', new THREE.BufferAttribute(M, 3));
  return geo;
}
const geoOf = (P, N) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; };

// caja sin las caras que no se ven (omit: letras de +x −x +y −y +z −z → 'r','l','t','b','f','k')
export function box(w, h, d, x, y, z, omit = '') {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), P = [], N = [], p = g.attributes.position.array, n = g.attributes.normal.array;
  [...'rltbfk'].forEach((c, i) => { if (!omit.includes(c)) { P.push(...p.slice(i * 18, i * 18 + 18)); N.push(...n.slice(i * 18, i * 18 + 18)); } });
  return geoOf(P, N).translate(x, y, z);
}
// revolución de un perfil [[r, y]…]: redonda alrededor, con aristas vivas entre tramos o suavizada (subiendo, mira hacia fuera)
export function rev(prof, seg, x = 0, z = 0, smooth = false) {
  const P = [], N = [], n = prof.length;
  const seg_ = Array.from({ length: n - 1 }, (_, k) => { const dr = prof[k + 1][0] - prof[k][0], dy = prof[k + 1][1] - prof[k][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
  const nor = (k, i) => { if (!smooth) return seg_[k]; const a = seg_[Math.max(0, i - 1)], b = seg_[Math.min(n - 2, i)], q = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l]; };
  for (let k = 0; k < n - 1; k++) {
    const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], n0 = nor(k, k), n1 = nor(k, k + 1);
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2;
      const v = (r, y, t, q) => { P.push(x + Math.cos(t) * r, y, z + Math.sin(t) * r); N.push(Math.cos(t) * q[0], q[1], Math.sin(t) * q[0]); };
      if (r0 > 0) { v(r0, y0, a, n0); v(r1, y1, r1 > 0 ? a : (a + b) / 2, n1); v(r0, y0, b, n0); }
      if (r1 > 0) { v(r0, y0, r0 > 0 ? b : (a + b) / 2, n0); v(r1, y1, a, n1); v(r1, y1, b, n1); }
    }
  }
  return geoOf(P, N);
}
// tubo a lo largo de un trazado en el plano xy, con radio por punto
export function tube(pts, rad, seg) {
  const P = [], N = [], n = pts.length;
  const ring = pts.map(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    return Array.from({ length: seg + 1 }, (_, k) => { const t = k / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nn = [ty * c, -tx * c, s]; return [[x + nn[0] * rad[i], y + nn[1] * rad[i], nn[2] * rad[i]], nn]; });
  });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) for (const v of [ring[i][k], ring[i + 1][k], ring[i][k + 1], ring[i][k + 1], ring[i + 1][k], ring[i + 1][k + 1]]) { P.push(...v[0]); N.push(...v[1]); }
  return geoOf(P, N);
}
// barra de sección w×h entre dos puntos, sin tapas salvo que se pidan
export function bar(a, b, w, h, caps = false) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const up = Math.abs(B.y - A.y) > L * 0.98 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4().lookAt(B, A, up).setPosition(A.add(B).multiplyScalar(0.5));
  return box(w, h, L, 0, 0, 0, caps ? '' : 'fk').applyMatrix4(m);
}
// piel entre secciones con el mismo número de puntos (en sentido antihorario mirando hacia la primera), con aristas vivas; skip: lados que no se ven
export function skin(rings, { capA = false, capB = false, skip = [] } = {}) {
  const P = [], n = rings[0].length, tri = (a, b, c) => P.push(...a, ...b, ...c);
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) {
    if (skip.includes(i * n + k)) continue;
    const a = rings[i][k], b = rings[i][(k + 1) % n], c = rings[i + 1][(k + 1) % n], d = rings[i + 1][k];
    tri(a, b, c); tri(a, c, d);
  }
  const fan = (r, inv) => { for (let k = 1; k < n - 1; k++) inv ? tri(r[0], r[k + 1], r[k]) : tri(r[0], r[k], r[k + 1]); };
  if (capA) fan(rings[0], true); if (capB) fan(rings[rings.length - 1], false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  return g;
}
export const join = (list) => mergeGeometries(list);

// Material de piezas: un solo programa para todo el mobiliario. extra: GLSL propio del objeto (con su clave);
// dirt / dirtTop: salpicadura desde el suelo hasta esa altura; local: mallas de muchas piezas con sus coordenadas propias
// en aL y su eje en planta en aR (ver Builder en seafront.js)
export function pieceMaterial({ extra = '', key = '', dirt = 0.6, dirtTop = 0.9, dust = 0.25, wear = 0.6, local = false, ...params } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...params });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${local ? 'attribute vec3 aL; attribute vec2 aR;' : ''}attribute vec3 aM; varying vec3 vOP, vON, vM; flat varying vec3 vI;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vOP = position; vON = normal; vM = aM; vI = vec3(1.0, 0.0, 0.37);
        #ifdef USE_INSTANCING
          vI = vec3(normalize(instanceMatrix[0].xz + vec2(1e-6, 0.0)), fract(instanceMatrix[3].x*0.137 + instanceMatrix[3].z*0.211));
        #endif
        ${local ? 'vOP = aL; vI.xy = aR; vON = vec3(dot(normal.xz, aR), normal.y, dot(normal.xz, vec2(-aR.y, aR.x)));' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP, vON, vM; flat varying vec3 vI; ${DETAIL_GLSL}
      vec2 gN; float gRough, gMetal, gEmi; int gAx;
      float ln(float d, float w, float f){ return 1.0 - smoothstep(w, w + f, abs(d)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int mk = int(vM.x + 0.5); vec3 c = diffuseColor.rgb, oa = abs(vON);
      gAx = oa.y > max(oa.x, oa.z) ? 1 : (oa.x > oa.z ? 0 : 2);
      vec2 ouv = gAx == 1 ? vOP.xz : (gAx == 0 ? vec2(vOP.z, -vOP.y) : vec2(vOP.x, -vOP.y));
      float fw = max(length(fwidth(vOP)), 1e-4), near = 1.0 - smoothstep(0.012, 0.05, fw);
      vec2 su = ouv + vec2(vI.z*7.3, vI.z*3.1);
      vec3 g1 = det(su*1.1, 2.0), g2 = det(su.yx*0.27, 2.0);
      float streak = gAx == 1 ? 1.0 : det(vec2(su.x*2.7, su.y*0.22), 2.0).z;
      gN = vec2(0.0); gRough = vM.y; gMetal = vM.z; gEmi = 0.0;
      if (mk == ${K.galva}) {
        vec3 sp = det(su*4.3, 1.0);
        c *= mix(1.0, g1.z, 0.7)*mix(1.0, sp.z, 1.2)*mix(1.0, streak, 0.55); gN = sp.xy*0.25; gRough += (1.0 - g1.z)*0.5;
      } else if (mk == ${K.maderaX} || mk == ${K.maderaY}) {
        // la veta sigue la pieza; en los postes, a lo largo y repartida alrededor
        vec2 w = mk == ${K.maderaX} ? (gAx == 1 ? vOP.xz : (gAx == 0 ? vOP.zy : vOP.xy)) : vec2(vOP.y, length(vOP.xz) < 0.3 ? atan(vOP.z, vOP.x)*0.12 : (oa.x > oa.z ? vOP.z : vOP.x));
        float slat = floor(w.y*9.0);
        w.x += slat*0.37 + vI.z*5.0;
        vec3 a = det(vec2(w.x*0.22, w.y*2.6), 2.0), b = det(vec2(w.x*0.7, w.y*13.0), 2.0);
        float gr = (a.z - 1.0)*1.6 + (b.z - 1.0)*1.3*near;
        c *= clamp(1.0 + gr*1.5, 0.35, 1.5);
        c = mix(c, vec3(dot(c, vec3(0.3,0.5,0.2)))*vec3(1.1,1.05,0.98), clamp(0.3 + (1.0 - g2.z)*2.0, 0.0, 0.75)); // madera agrisada por el sol
        gN = vec2(b.y, b.x)*0.5*near; gRough -= gr*0.1;
      } else if (mk == ${K.plastico}) {
        c *= mix(1.0, g2.z, 0.35)*mix(1.0, streak, 0.35); gRough += (1.0 - g1.z)*0.4;
      } else if (mk == ${K.hormigon}) {
        c *= mix(1.0, g1.z, 0.9)*mix(1.0, g2.z, 0.6)*mix(1.0, streak, 0.6); gN = g1.xy*0.6;
      } else if (mk == ${K.vidrio}) {
        // captador solar: tubos bajo el cristal y polvo
        float t = abs(fract(vOP.x*9.0) - 0.5); c *= mix(1.0, 0.72 + 0.5*smoothstep(0.12, 0.2, t), near); c = mix(c, vec3(0.42,0.4,0.36), 0.05 + clamp((1.0 - g2.z)*0.7, 0.0, 0.3));
        gRough += clamp((1.0 - g2.z)*1.2, 0.0, 0.4);
      } else if (mk == ${K.nervado}) {
        float r = vOP.y*7.5; c *= mix(1.0, streak, 0.6)*mix(1.0, g2.z, 0.4)*(0.93 + 0.07*cos(r*6.2832)); gN.y = sin(r*6.2832)*0.2; gRough += (1.0 - g1.z)*0.4;
      } else if (mk == ${K.perforada}) {
        // chapa perforada al tresbolillo
        float an = atan(vOP.z, vOP.x)*2.6; vec2 q = vec2(an, vOP.y*9.5)*2.0; q.x += step(1.0, mod(q.y, 2.0))*0.5;
        float band = smoothstep(0.27, 0.29, vOP.y)*(1.0 - smoothstep(0.76, 0.78, vOP.y));
        float o = 1.0 - smoothstep(0.24, 0.24 + fw*30.0, length(fract(q) - 0.5));
        c *= mix(1.0, g2.z, 0.6)*mix(1.0, streak, 0.5); c = mix(c, c*0.12, band*mix(0.2, o, near));
      } else if (mk == ${K.enlucido}) {
        vec3 e = det(su*0.5, 1.0); c *= mix(1.0, e.z, 1.0)*mix(1.0, g2.z, 0.6)*mix(1.0, streak, 0.35); gN = e.xy*0.6;
      } else if (mk == ${K.silleria} || mk == ${K.sillar}) {
        // piedra a hiladas: en torres redondas, repartida alrededor
        vec3 s = det(vec2(gAx == 1 || mk == ${K.sillar} ? ouv.x : atan(vOP.z, vOP.x)*2.0, ouv.y)*0.16, 7.0); c *= mix(1.0, s.z, 0.8)*mix(1.0, g2.z, 0.8)*mix(1.0, streak, 0.7); gN = s.xy*0.7;
      } else if (mk == ${K.fundicion}) {
        vec3 f = det(su*3.0, 4.0); c *= mix(1.0, f.z, 0.6)*mix(1.0, g2.z, 0.6); gN = f.xy*0.5; gRough += (1.0 - f.z)*0.3;
      } else if (mk == ${K.tela}) {
        vec3 f = det(su*3.4, 2.0); c *= mix(1.0, g2.z, 0.5)*mix(1.0, f.z, 0.25); gN = g1.xy*0.5;
      } else if (mk == ${K.rejilla}) {
        // ventilador tras la rejilla: aros concéntricos y aspas
        vec2 q = vOP.xy - vec2(-0.15, 0.36); float r = length(q), a = atan(q.y, q.x);
        float ring = ln(fract(r*42.0) - 0.5, 0.14, fw*42.0), asp = smoothstep(-0.2, 0.2, sin(a*3.0 + r*9.0));
        c = mix(vec3(0.03,0.032,0.034)*(1.0 + asp*1.6), vec3(0.3), mix(0.3, ring, near)*0.7); c = mix(c, vec3(0.45), 1.0 - smoothstep(0.03, 0.04, r));
      } else if (mk == ${K.difusor}) {
        gEmi = 1.5; c *= mix(1.0, g2.z, 0.6);
      } else {
        // pintura: aguas de lluvia y desconchones que dejan ver el óxido
        c *= mix(1.0, g2.z, 0.5)*mix(1.0, streak, 0.45); gN = g1.xy*0.12;
        float chip = smoothstep(0.8, 0.68, g1.z*0.75 + det(su*5.0, 2.0).z*0.25)*${wear.toFixed(2)};
        c = mix(c, vec3(0.16,0.085,0.05)*g1.z, chip); gRough = mix(gRough + (1.0 - g1.z)*0.5, 0.95, chip); gMetal *= 1.0 - chip;
      }
      ${extra}
      // salpicadura de la calle y polvo en las caras de arriba
      float sucio = ${dirt.toFixed(2)}*smoothstep(${dirtTop.toFixed(2)}, 0.0, vOP.y)*clamp(0.55 + (1.0 - g2.z)*2.5 + (1.0 - g1.z)*2.0, 0.0, 1.0);
      sucio = max(sucio, ${dust.toFixed(2)}*smoothstep(0.6, 0.95, vON.y)*clamp(0.6 + (1.0 - g1.z)*2.5, 0.0, 1.0));
      c = mix(c, vec3(0.27,0.235,0.19)*g1.z, sucio); gRough = clamp(mix(gRough, 0.95, sucio), 0.05, 1.0); gMetal *= 1.0 - sucio;
      diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 dq = gAx == 1 ? vec3(gN.x, 0.0, gN.y) : (gAx == 0 ? vec3(0.0, -gN.y, gN.x) : vec3(gN.x, -gN.y, 0.0));
        dq = vec3(dq.x*vI.x - dq.z*vI.y, dq.y, dq.x*vI.y + dq.z*vI.x); normal = normalize(normal + (viewMatrix*vec4(dq, 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= gEmi;');
  };
  const id = `pieza1|${key}|${local}|${dirt}|${dirtTop}|${dust}|${wear}`;
  m.customProgramCacheKey = () => id;
  return m;
}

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

// ---------------------------------------------------------------- farola: columna troncocónica galvanizada con
// placa de anclaje y puerta de registro (en el sombreador), brazo curvo y luminaria con carcasa y difusor
export function makeLampGeos() {
  if (MOB) return { metal: MOB.geo.farola, head: MOB.geo.farola_luz };
  const col = tube([[0, 0.03], [0, 1.02], [0, 1.16], [0, 6.6], [-0.12, 7.14], [-0.46, 7.52], [-1.14, 7.655]], [0.118, 0.114, 0.082, 0.057, 0.052, 0.047, 0.04], 5);
  const metal = join([piece(col, 0x8d9290, K.galva), piece(box(0.4, 0.045, 0.4, 0, 0.0225, 0, 'rlbfk'), 0x7b7f7e, K.galva)]);
  // carcasa: del cuello al vuelo, más ancha en el centro y acabada en filo; por debajo, el difusor
  const sec = (x, w, y0, y1) => [[x, y0, -w], [x, y0, w], [x, y1, w * 0.72], [x, y1, -w * 0.72]];
  const shell = skin([sec(-1.07, 0.055, 7.595, 7.69), sec(-1.32, 0.165, 7.585, 7.72), sec(-1.825, 0.11, 7.598, 7.612)], { skip: [4] });
  const lens = skin([[[-1.74, 7.59, -0.095], [-1.74, 7.59, 0.095], [-1.31, 7.59, 0.13], [-1.31, 7.59, -0.13]].reverse(), [[-1.7, 7.485, -0.08], [-1.7, 7.485, 0.08], [-1.33, 7.572, 0.12], [-1.33, 7.572, -0.12]].reverse()], { capB: true, skip: [0] });
  return { metal, head: join([piece(shell, 0x7e8382, K.pintura, 0.5, 0.2), piece(lens, 0xcfd0c8, K.difusor)]) };
}

export function lampMaterials() {
  if (MOB) { const head = MOB.mat.clone(); head.emissive.set(0xffc27a); head.emissiveIntensity = 0; return { metal: MOB.mat, head }; }
  const metal = pieceMaterial({ key: 'farola', dirt: 0.75, dirtTop: 1.3, extra: `
      { float an = atan(vOP.z, vOP.x) - 1.5708, arc = an*0.12;
        // puerta de registro con su cerradura
        vec2 dq = vec2(abs(arc) - 0.055, abs(vOP.y - 0.62) - 0.21); float dd = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0);
        if (vOP.y > 0.1 && vOP.y < 1.02 && vOP.z > 0.0) { c *= 1.0 - ln(dd, 0.003, fw + 0.002)*0.75*near; c = mix(c, vec3(0.03), (1.0 - smoothstep(0.009, 0.009 + fw, length(vec2(arc, vOP.y - 0.76))))*near); }
        // tuercas de la placa de anclaje y cordón de soldadura
        if (vOP.y < 0.05 && vON.y > 0.5) { float r = length(abs(vOP.xz) - 0.15); c *= 1.0 - ln(r - 0.03, 0.006, fw)*0.6; c = mix(c, vec3(0.3,0.29,0.27), 1.0 - smoothstep(0.02, 0.022 + fw, r)); }
        c *= 1.0 - ln(vOP.y - 1.1, 0.012, 0.02)*0.25;
        // óxido que sube desde la base
        float ox = smoothstep(0.34, 0.02, vOP.y)*smoothstep(1.02, 0.86, g1.z); c = mix(c, vec3(0.2,0.1,0.055), ox*0.7); gMetal *= 1.0 - ox; gRough = mix(gRough, 0.9, ox);
        // pegatina con el número de inventario
        vec2 pq = vec2(arc/0.045, (vOP.y - 1.75)/0.06); if (vOP.z > 0.0 && max(abs(pq.x), abs(pq.y)) < 1.0) { float d = step(0.35, fract(pq.x*2.0 + 0.2))*step(abs(pq.y), 0.5); c = mix(vec3(0.62,0.6,0.52), vec3(0.05), d*near*0.9); gMetal = 0.0; gRough = 0.5; } }` });
  const head = pieceMaterial({ key: 'luminaria', dirt: 0, dust: 0.45, wear: 0.15, emissive: 0xffc27a, emissiveIntensity: 0 });
  return { metal, head };
}

// ---------------------------------------------------------------- semáforo: caja con viseras y pantalla de contraste
export function makeTrafficLightGeos() {
  const H = 0x24272a, parts = [
    piece(tube([[0, 0.02], [0, 3.0]], [0.085, 0.066], 6), 0x5d6466, K.galva),
    piece(box(0.3, 0.04, 0.3, 0, 0.02, 0, 'b'), 0x7b7f7e, K.galva),
    piece(box(0.32, 0.95, 0.2, 0, 3.3, 0.03), H, K.plastico, 0.5),
    piece(box(0.62, 1.25, 0.012, 0, 3.3, 0, 'rltb'), H, K.plastico, 0.65),
    piece(box(0.11, 0.17, 0.08, 0, 1.12, 0.1, 'kb'), 0x9c7a26, K.plastico, 0.6),
  ];
  // viseras: medio tubo con la boca hacia abajo, por fuera y por dentro
  for (const y of [3.0, 3.3, 3.6]) for (const s of [1, -1]) {
    const P = [], N = [], r = s > 0 ? 0.122 : 0.116;
    for (let i = 0; i < 4; i++) {
      const a0 = -0.45 + i / 4 * (Math.PI + 0.9), a1 = -0.45 + (i + 1) / 4 * (Math.PI + 0.9);
      const v = (a, z) => { P.push(Math.cos(a) * r, y + Math.sin(a) * r, z); N.push(Math.cos(a) * s, Math.sin(a) * s, 0); };
      const z1 = a => 0.17 + 0.13 * Math.max(0, Math.sin(a)); // más larga por arriba
      const q = [[a0, 0.12], [a1, 0.12], [a1, z1(a1)], [a0, z1(a0)]];
      for (const k of s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) v(...q[k]);
    }
    parts.push(piece(geoOf(P, N), 0x1a1c1e, K.plastico, 0.7));
  }
  const lamp = (y) => {
    const g = new THREE.CircleGeometry(0.1, 8), p = g.attributes.position, n = g.attributes.normal;
    p.setZ(0, 0.022); for (let i = 1; i < p.count; i++) n.setXYZ(i, p.getX(i) * 5, p.getY(i) * 5, 0.86);
    return g.translate(0, y, 0.135);
  };
  return { metal: MOB ? MOB.geo.semaforo : join(parts), red: lamp(3.6), amber: lamp(3.3), green: lamp(3.0) };
}

export function trafficLightMaterial() {
  if (MOB) return MOB.mat;
  return pieceMaterial({ key: 'semaforo', dirt: 0.7, dirtTop: 1.0, wear: 0.3, extra: `
      if (vOP.y > 2.5 && abs(vOP.z) < 0.0065 && oa.z > 0.5) { // pantalla: orla blanca
        float d = max(abs(vOP.x) - 0.31, abs(vOP.y - 3.3) - 0.625) + 0.045; c = mix(c, vec3(0.5,0.5,0.47)*g1.z, (1.0 - ln(d, 0.0, fw))*step(0.0, d)*step(0.0, vON.z)); }
      if (vOP.y > 2.8 && oa.x > 0.9 && abs(vOP.x) > 0.15) c *= 1.0 - 0.5*max(ln(vOP.y - 3.15, 0.004, fw), ln(vOP.y - 3.45, 0.004, fw))*near;
      if (vOP.y > 1.0 && vOP.y < 1.25 && vON.z > 0.5 && vOP.z > 0.13) { float r = length(vec2(vOP.x, vOP.y - 1.1)); c = mix(c, vec3(0.04), 1.0 - smoothstep(0.028, 0.028 + fw, r)); c = mix(c, vec3(0.45), 1.0 - smoothstep(0.018, 0.018 + fw, r)); }` });
}

const shadowed = (g) => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// Molino de viento del Campo de Cartagena: torre troncocónica encalada, caperuza y velas triangulares.
let MILL = null;
export function makeWindmill() {
  if (!MILL) {
    const wall = 0xd9d3c6, wood = 0x5d4a38;
    const torre = join([
      piece(rev([[3.48, 0], [3.36, 0.7], [2.62, 8.75], [2.82, 8.85], [2.82, 9.05]], 20), wall, K.enlucido),
      piece(rev([[3.12, 8.95], [2.0, 10.45], [0, 11.6]], 20), 0x4e4032, K.maderaY, 0.85),
      piece(box(1.5, 2.35, 0.5, 0, 1.17, 3.32, 'kb'), 0xa89b84, K.hormigon), piece(box(1.1, 2.0, 0.05, 0, 1.0, 3.57, 'kb'), 0x3f5a72, K.maderaY),
      piece(box(0.7, 0.9, 0.2, 0, 5.4, 2.92, 'k'), 0xa89b84, K.hormigon), piece(box(0.5, 0.7, 0.04, 0, 5.4, 3.04, 'k'), 0x2a3036, K.pintura),
    ]);
    const poles = [piece(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 8).rotateX(Math.PI / 2), wood, K.maderaY)], sails = [];
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      poles.push(piece(bar([0, 0, 0], [0, 8, 0], 0.13, 0.13, false).rotateZ(a), wood, K.maderaY));
      // vela triangular con algo de bolsa
      const v = [[0, 1.2, 0], [0, 4.6, 0], [0, 8, 0], [2.2, 7.6, 0.1], [1.15, 4.5, 0.42]], P = [];
      for (const t of [[0, 4, 1], [1, 4, 2], [4, 3, 2]]) for (const k of t) P.push(...v[k]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); sails.push(piece(g.rotateZ(a), 0xcfc8b6, K.tela));
    }
    MILL = { torre, poles: join(poles), sails: join(sails), mat: pieceMaterial({ dirt: 0.5, dirtTop: 1.6 }), cloth: pieceMaterial({ dirt: 0, dust: 0, side: THREE.DoubleSide }) };
  }
  const g = new THREE.Group(), rotor = new THREE.Group(); rotor.position.set(0, 9.8, 3.1);
  rotor.add(new THREE.Mesh(MILL.poles, MILL.mat), new THREE.Mesh(MILL.sails, MILL.cloth));
  g.add(new THREE.Mesh(MILL.torre, MILL.mat), rotor);
  g.userData.rotor = rotor;
  return shadowed(g);
}

// Faro (Cabo de Palos: torre de sillería de unos 51 m)
export function makeLighthouse(h = 30) {
  const g = new THREE.Group(), r = y => 3.8 - 1.2 * y / h; // radio de la torre a una altura
  const body = [
    piece(box(14, 5.6, 14, 0, 2.8, 0, 'b'), 0xd3cbb8, K.enlucido), piece(box(14.6, 0.4, 14.6, 0, 5.8, 0), 0xa99c84, K.hormigon), piece(box(14.3, 0.7, 14.3, 0, 0.35, 0, 'b'), 0x8f8672, K.silleria),
    piece(rev([[3.8, 5], [2.6, h - 0.9], [3.0, h - 0.6], [3.55, h - 0.05], [3.6, h], [3.6, h + 0.5], [0, h + 0.5]], 24), 0xa89b82, K.silleria),
    piece(box(1.5, 2.6, 0.2, 0, 1.3, 7.05, 'kb'), 0x3d5145, K.maderaY),
  ];
  for (const s of [-4.4, 4.4]) for (const [x, z, a] of [[s, 7.02, 0], [s, -7.02, Math.PI], [7.02, s, Math.PI / 2], [-7.02, s, -Math.PI / 2]]) body.push(piece(box(1.1, 1.7, 0.08, 0, 0, 0, 'k').rotateY(a).translate(x, 3.1, z), 0x26303a, K.pintura, 0.25));
  for (let y = 9, k = 0; y < h - 3; y += 6, k++) { const a = k * 2.1; body.push(piece(box(0.6, 1.3, 0.3, 0, 0, r(y) - 0.06, 'k').rotateY(a).translate(0, y, 0), 0x23282d, K.pintura, 0.3)); }
  // barandilla de la galería
  for (let i = 0; i < 12; i++) {
    const p = i / 12 * Math.PI * 2, q = (i + 1) / 12 * Math.PI * 2, P = (a, y) => [Math.cos(a) * 3.45, y, Math.sin(a) * 3.45];
    body.push(piece(bar(P(p, h + 0.5), P(p, h + 1.5), 0.05, 0.05), 0x33383a, K.fundicion)); for (const y of [1.0, 1.5]) body.push(piece(bar(P(p, h + y), P(q, h + y), 0.045, 0.045), 0x33383a, K.fundicion));
  }
  body.push(piece(rev([[1.95, h + 0.5], [1.95, h + 1.0], [1.85, h + 1.0]], 16), 0x8f8672, K.hormigon),
    piece(rev([[2.05, h + 3.55], [2.05, h + 3.75], [1.55, h + 4.7], [0.7, h + 5.35], [0.18, h + 5.5], [0.18, h + 6.1], [0, h + 6.2]], 16), 0x34423a, K.pintura, 0.45, 0.4));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; body.push(piece(bar([Math.cos(a) * 1.84, h + 1, Math.sin(a) * 1.84], [Math.cos(a) * 1.84, h + 3.6, Math.sin(a) * 1.84], 0.07, 0.07), 0x33383a, K.fundicion)); }
  g.add(new THREE.Mesh(join(body), LMAT || (LMAT = pieceMaterial({ dirt: 0.45, dirtTop: 2 }))));
  const lan = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 2.6, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a3032, emissive: 0xfff2c0, emissiveIntensity: 0, roughness: 0.12, metalness: 0.5 })); lan.position.y = h + 2.3; g.add(lan);
  const beamG = new THREE.ConeGeometry(14, 700, 24, 8, true).rotateZ(Math.PI / 2).translate(350, 0, 0);   // se apaga con la distancia
  { const P = beamG.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.fill(Math.pow(Math.max(0, 1 - P.getX(i) / 700), 2.2), i * 3, i * 3 + 3); beamG.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: 0xfff1c8, vertexColors: true, transparent: true, opacity: 0.013, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const pivot = new THREE.Group(); pivot.position.y = h + 2.1; pivot.add(beam);
  const beam2 = beam.clone(); beam2.rotation.y = Math.PI; pivot.add(beam2);
  g.add(pivot);
  g.userData = { lantern: lan, pivot };
  g.traverse(o => { if (o.isMesh && o.material !== beam.material) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
let LMAT = null, BOAT = null;

// casco: secciones de popa (−z) a proa (+z) con pantoque y arrufo; la línea de flotación queda en y = 0
function hull(len, beam, free, draft, paint, S = [[-0.5, 0.78, 1], [-0.2, 1, 0.97], [0.15, 0.94, 1.02], [0.38, 0.52, 1.14], [0.5, 0.03, 1.26]]) {
  const sec = S.map(([t, w, f], i) => { const z = t * len, b = beam / 2 * w, k = i === S.length - 1 ? 0.15 : 1; return [[b * 0.94, free * f, z], [b, free * f * 0.45, z], [b * 0.55, -draft * k, z], [-b * 0.55, -draft * k, z], [-b, free * f * 0.45, z], [-b * 0.94, free * f, z]]; });
  const shell = skin(sec.map(s => [...s].reverse()), { capA: true }), dk = skin(sec.map(s => [[s[5][0] * 0.98, s[5][1] - 0.02, s[5][2]], [s[0][0] * 0.98, s[0][1] - 0.02, s[0][2]]]));
  // skin() cierra la sección: de las dos tiras de la cubierta solo vale la que mira hacia arriba
  const p = dk.attributes.position.array, n = dk.attributes.normal.array, P = [], N = [];
  for (let i = 0; i < n.length; i += 9) if (n[i + 1] > 0.3) { P.push(...p.slice(i, i + 9)); N.push(...n.slice(i, i + 9)); }
  return [piece(shell, paint, K.plastico, 0.3), piece(geoOf(P, N), 0xb9ab92, K.maderaY, 0.75)];
}
const boat = (parts) => { const m = new THREE.Mesh(join(parts), BOAT || (BOAT = pieceMaterial({ key: 'barco', dirt: 0, dust: 0.1, wear: 0.2, side: THREE.DoubleSide, extra: `
      if (mk == ${K.plastico} && vOP.y < 0.16) { c = mix(c*0.5, vec3(0.10,0.13,0.09), 0.5); gRough = 0.8; } // patente y verdín bajo la flotación` }))); m.castShadow = true; const g = new THREE.Group(); g.add(m); return g; };

export function makeSailboat(rnd) {
  const paint = rnd() < 0.7 ? 0xdedfdb : 0x1f3350, white = 0xd6d6d0;
  const sail = rnd() < 0.85 ? 0xd9d7cd : 0xa8462f;
  const tri = (a, b, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.computeVertexNormals(); return piece(g, sail, K.tela, 0.85); };
  const R = Math.cos(0.3), Q = Math.sin(0.3), boom = (d, y) => [Q * d, y, 0.6 - R * d];
  return boat([...hull(7, 2.3, 0.72, 0.35, paint),
    piece(box(1.15, 0.34, 2.3, 0, 0.88, 0.5, 'b'), white, K.plastico, 0.35), piece(box(1.17, 0.13, 1.7, 0, 0.92, 0.45, 'tbfk'), 0x1c242b, K.vidrio, 0.15),
    piece(rev([[0.06, 0.8], [0.045, 9.4], [0, 9.42]], 5, 0, 0.6), 0xa9adaf, K.galva, 0.35), piece(bar([0, 1.5, 0.6], boom(3.4, 1.5), 0.08, 0.08), 0xa9adaf, K.galva, 0.35),
    tri([0, 1.6, 0.55], [0, 9.2, 0.55], [Q * 1.9 + 0.22, 4.6, 0.6 - R * 1.9]), tri([0, 1.6, 0.55], [Q * 1.9 + 0.22, 4.6, 0.6 - R * 1.9], boom(3.3, 1.62)), tri([0, 8.2, 0.68], [0.16, 2.6, 2.3], [0, 1.0, 3.35]), tri([0, 8.2, 0.68], [0.25, 1.5, 1.2], [0.16, 2.6, 2.3]), tri([0.16, 2.6, 2.3], [0.25, 1.5, 1.2], [0, 1.0, 3.35])]);
}

export function makeMotorboat(rnd) {
  const dark = rnd() < 0.5;
  return boat([...hull(6, 2.2, 0.8, 0.3, 0xdcddd9, [[-0.5, 0.86, 0.95], [0.08, 1, 1], [0.36, 0.6, 1.12], [0.5, 0.03, 1.22]]),
    piece(box(1.3, 0.62, 1.5, 0, 1.08, 0.55, 'b'), 0xd6d7d3, K.plastico, 0.3), piece(box(1.34, 0.3, 1.4, 0, 1.2, 0.56, 'tb'), 0x141b22, K.plastico, 0.08),
    piece(box(1.44, 0.06, 1.75, 0, 1.42, 0.5, 'b'), dark ? 0x22303f : 0xcfcfc9, K.plastico, 0.4),
    piece(box(0.42, 0.62, 0.36, 0, 0.95, -3.1), 0x1c1f22, K.plastico, 0.3)]);
}

export function makeParasolGeo() {
  const pole = piece(rev([[0.028, 0], [0.024, 2.42], [0, 2.46]], 5), 0xb9bdbf, K.galva);
  // lona de diez gajos con faldón
  const R = 1.25, P = [], n = 10, at = (i, r, y) => [Math.cos(i / n * 6.28319) * r, y, Math.sin(i / n * 6.28319) * r];
  for (let i = 0; i < n; i++) {
    const tri = (...v) => { for (const q of v) P.push(...q); };
    tri([0, 2.45, 0], at(i + 1, R, 2.05), at(i, R, 2.05));
    tri(at(i, R, 2.05), at(i + 1, R, 2.05), at(i + 1, R * 1.01, 1.9)); tri(at(i, R, 2.05), at(i + 1, R * 1.01, 1.9), at(i, R * 1.01, 1.9));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  return { pole, top: piece(g, 0xffffff, K.tela) };
}
export const parasolMaterials = () => [pieceMaterial({ dirt: 0.5, dirtTop: 0.5 }), pieceMaterial({ key: 'lona', dirt: 0, dust: 0.12, side: THREE.DoubleSide, extra: `
      { float ga = atan(vOP.z, vOP.x)/0.62832; if (vI.z > 0.45) c = mix(c, vec3(0.62, 0.6, 0.55)*g2.z, step(1.0, mod(ga + 10.0, 2.0)));
        c *= 1.0 - 0.3*ln(fract(ga + 0.5) - 0.5, 0.012, fw*2.0)*near; if (!gl_FrontFacing) c *= 0.8; }` })];
