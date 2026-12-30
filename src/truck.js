// Camión de la basura de carga lateral: cabina baja, tolva, caja compactadora, portón trasero y brazo elevador
// en el lado derecho (−x en coordenadas del modelo; +z es hacia delante). Casi todo va fundido en una sola malla:
// el color, la rugosidad, el metal y la suciedad de cada pieza viajan en los vértices.
// Es la reserva: en cuanto llegan los modelos de Blender (tools/blender/camion.py y contenedores.py) los sustituyen.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomPlate } from './car.js';
import { uDet, DETAIL_GLSL, L as CAPA } from './detail.js';
import { G } from './sky.js';
import { loadModel } from './models.js';

export const ARM_Z = 1.75;             // posición longitudinal del brazo
export const BIN = { w: 1.3, h: 1.6, l: 1.8 }; // contenedor: fondo (x), alto, largo (z)

const PI = Math.PI;
const std = (color, roughness = 0.5, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });

// ---------------------------------------------------------------- material único
// aM = rugosidad, metal, suciedad (negativa: óxido y grasa), altura sobre el suelo
function piel({ grano = 0.25, relieve = 0.12, escala = 0.8, ...more } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...more });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM; vOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vM; varying vec3 vOP; varying vec3 vON; ${DETAIL_GLSL} uniform mat3 normalMatrix; vec3 gD; float gP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 oa = abs(vON); int ax = oa.y > max(oa.x, oa.z) ? 1 : (oa.x > oa.z ? 0 : 2);
      vec2 ouv = ax == 1 ? vOP.xz : (ax == 0 ? vec2(vOP.z, -vOP.y) : vec2(vOP.x, -vOP.y));
      gD = det(ouv*${(1 / escala).toFixed(3)}, ${CAPA.enlucido.toFixed(1)});
      float mancha = det(ouv*0.21 + 0.17, ${CAPA.hormigon.toFixed(1)}).z, fina = det(ouv*0.9 + 0.4, ${CAPA.hormigon.toFixed(1)}).z;
      float churre = ax == 1 ? 1.0 : det(vec2(ouv.x*1.1 + 0.3, ouv.y*0.05), ${CAPA.hormigon.toFixed(1)}).z;
      diffuseColor.rgb *= mix(1.0, gD.z, ${grano.toFixed(2)});
      float k = abs(vM.z), bajo = smoothstep(1.3, 0.3, vM.w), roto = clamp((1.0 - mancha)*1.6 + (1.0 - fina)*0.8, -0.5, 1.0);
      vec3 cP;
      if (vM.z >= 0.0) { // polvo de la calzada en los bajos, churretes de lluvia en lo alto
        gP = clamp(k*(bajo*(0.4 + 0.4*roto) + 0.04 + 0.14*max(roto, 0.0) + (ax == 1 ? 0.09 : 0.0) + 1.1*max(0.97 - churre, 0.0)), 0.0, 0.82);
        cP = mix(vec3(0.13, 0.12, 0.105), vec3(0.25, 0.215, 0.165), bajo);
      } else { gP = clamp(k*(0.5 + 1.3*roto), 0.0, 0.9); cP = mix(vec3(0.05, 0.04, 0.032), vec3(0.17, 0.075, 0.035), clamp(0.4 + roto, 0.0, 1.0)); }
      diffuseColor.rgb = mix(diffuseColor.rgb, cP*gD.z, gP);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(vM.x + (1.0 - gD.z)*0.12, 0.93, gP), 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y*(1.0 - gP);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dq = ax == 1 ? vec3(gD.x, 0.0, gD.y) : (ax == 0 ? vec3(0.0, -gD.y, gD.x) : vec3(gD.x, -gD.y, 0.0));
      normal = normalize(normal + normalMatrix*dq*${relieve.toFixed(2)});`);
  };
  const key = `piel${grano}|${relieve}|${escala}`;
  m.customProgramCacheKey = () => key;
  return m;
}

// acabados: color, rugosidad, metal, suciedad
const A = {
  blanco: ['#dfe2dc', 0.34, 0, 1], verde: ['#1a7049', 0.36, 0, 1], verdeOsc: ['#125238', 0.42, 0, 1], amarillo: ['#cf9a08', 0.42, 0, 0.8],
  negro: ['#191b1d', 0.55, 0, 0.55], goma: ['#121213', 0.88, 0, 0.45], chasis: ['#1c1f21', 0.55, 0.1, 0.6], hondo: ['#060707', 0.95, 0, 0],
  acero: ['#868d91', 0.42, 0.7, 0.7], alu: ['#a9afb2', 0.36, 0.85, 0.7], cromo: ['#dfe3e5', 0.07, 1, 0], roce: ['#7d7f7e', 0.45, 0.6, -0.6],
  llanta: ['#b4b9ba', 0.42, 0.25, 1], rojo: ['#8d0c0a', 0.16, 0, 0.2], naranja: ['#b8560a', 0.16, 0, 0.2], lente: ['#c9ced0', 0.12, 0.1, 0.2],
  forro: ['#24272a', 0.8, 0, 0], tela: ['#2f3a42', 0.92, 0, 0], chaleco: ['#b7d21c', 0.8, 0, 0], carne: ['#a86f4e', 0.7, 0, 0], azul: ['#1d3f7a', 0.4, 0, 0.5],
};
// prepara una pieza para fundirla: h fija la altura (piezas móviles), dy la desplaza, uv conserva las coordenadas de textura
function pinta(geo, ac, { h = null, dy = 0, uv = false, s = null } = {}) {
  if (geo.index) geo = geo.toNonIndexed();
  if (!uv && geo.attributes.uv) geo.deleteAttribute('uv');
  const [col, r, m, d] = typeof ac === 'string' ? A[ac] : ac, c = new THREE.Color(col), p = geo.attributes.position, n = p.count, C = new Float32Array(n * 3), M = new Float32Array(n * 4), o = geo.attributes.color;
  for (let i = 0; i < n; i++) {
    const k = o ? o.getX(i) : 1; C[i * 3] = c.r * k; C[i * 3 + 1] = c.g * k; C[i * 3 + 2] = c.b * k;
    M[i * 4] = r; M[i * 4 + 1] = m; M[i * 4 + 2] = s ?? d; M[i * 4 + 3] = h ?? p.getY(i) + dy;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('aM', new THREE.BufferAttribute(M, 4));
  return geo;
}
const funde = (l) => mergeGeometries(l.flat(Infinity).map(g => g.index ? g.toNonIndexed() : g));

// ---------------------------------------------------------------- piezas
// caja biselada barata (44 triángulos): las normales de cada cara se funden en el bisel y parece redondeado
function bis(w, h, d, x = 0, y = 0, z = 0, b = 0.015) {
  if (b < 0.0085) return new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(); // en piezas menudas el bisel no se aprecia
  const H = [w / 2, h / 2, d / 2], pos = [], nor = []; b = Math.min(b, Math.min(...H) * 0.95);
  const tri = (...v) => {
    let p = v.map(([s, f]) => s.map((q, i) => q * (i === f ? H[i] : H[i] - b))); const [a, e, c] = p, u = e.map((q, i) => q - a[i]), t = c.map((q, i) => q - a[i]);
    const o = (u[1] * t[2] - u[2] * t[1]) * (a[0] + e[0] + c[0]) + (u[2] * t[0] - u[0] * t[2]) * (a[1] + e[1] + c[1]) + (u[0] * t[1] - u[1] * t[0]) * (a[2] + e[2] + c[2]);
    if (o < 0) { p = [a, c, e]; v = [v[0], v[2], v[1]]; }
    p.forEach(q => pos.push(q[0] + x, q[1] + y, q[2] + z)); v.forEach(([s, f]) => nor.push(...s.map((q, i) => i === f ? q : 0)));
  };
  const quad = (a, e, c, f) => { tri(a, e, c); tri(a, c, f); }, S = (i, a, j, e, k, c) => { const s = [0, 0, 0]; s[i] = a; s[j] = e; s[k] = c; return s; };
  for (let f = 0; f < 3; f++) { const u = (f + 1) % 3, v = (f + 2) % 3;
    for (const q of [-1, 1]) quad(...[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, c]) => [S(f, q, u, a, v, c), f]));
    for (const a of [-1, 1]) for (const c of [-1, 1]) quad([S(f, -1, u, a, v, c), u], [S(f, 1, u, a, v, c), u], [S(f, 1, u, a, v, c), v], [S(f, -1, u, a, v, c), v]);
  }
  for (const a of [-1, 1]) for (const e of [-1, 1]) for (const c of [-1, 1]) tri([[a, e, c], 0], [[a, e, c], 1], [[a, e, c], 2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
const V = (p) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0);
const tiende = (g, p, q) => { const a = V(p), b = V(q); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
const dista = (p, q) => V(p).distanceTo(V(q));
const tubo = (p, q, r = 0.02, seg = 6, open = true) => tiende(new THREE.CylinderGeometry(r, r, dista(p, q), seg, 1, open), p, q);
const viga = (p, q, w = 0.04, d = 0.04, b = 0.006) => tiende(bis(w, dista(p, q), d, 0, 0, 0, b), p, q);
const disco = (r, h, x, y, z, eje = 'x', seg = 12) => { const g = new THREE.CylinderGeometry(r, r, h, seg); if (eje === 'x') g.rotateZ(-PI / 2); if (eje === 'z') g.rotateX(PI / 2); return g.translate(x, y, z); };
// superficie entre anillos de puntos (todos con el mismo número); cerrado une el último con el primero
function manto(rings, cerrado, crease = 0.6) {
  const n = rings[0].length, pos = rings.flat(2), idx = [], m = cerrado ? n : n - 1;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return toCreasedNormals(g, crease);
}
const reves = (geo) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const n of Object.keys(g.attributes)) { const a = g.attributes[n]; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.getComponent(i + 1, k); a.setComponent(i + 1, k, a.getComponent(i + 2, k)); a.setComponent(i + 2, k, t); } } const q = g.attributes.normal.array; for (let i = 0; i < q.length; i++) q[i] = -q[i]; return g; };
// contorno rectangular de esquinas redondas
function redondo(P, x0, y0, x1, y1, r) { P.moveTo(x0 + r, y0); P.lineTo(x1 - r, y0); P.absarc(x1 - r, y0 + r, r, -PI / 2, 0); P.lineTo(x1, y1 - r); P.absarc(x1 - r, y1 - r, r, 0, PI / 2); P.lineTo(x0 + r, y1); P.absarc(x0 + r, y1 - r, r, PI / 2, PI); P.lineTo(x0, y0 + r); P.absarc(x0 + r, y0 + r, r, PI, PI * 1.5); return P; }
const extr = (S, depth, bevel = 0, curveSegments = 4) => new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments });
// lado s de la cabina o la caja: el dibujo va en (z, y) y se coloca en x = s·X mirando hacia fuera
const lado = (geo, s, X) => geo.rotateY(s * PI / 2).translate(s * X, 0, 0);
// guardabarros: sector de corona en el plano (z, y)
function aleta(zc, yc, r, t, a0, a1, w, xc, seg = 9) { const S = new THREE.Shape(); S.absarc(0, 0, r + t, a0, a1); S.absarc(0, 0, r, a1, a0, true); return extr(S, w, 0, seg).rotateY(-PI / 2).translate(xc + w / 2, yc, zc); }

// ---------------------------------------------------------------- rotulación
const LIENZO = [2048, 1536], ROT = { izq: [0, 0, 1536, 736], der: [0, 736, 1536, 736], matr: [1536, 0, 512, 112], aviso: [1536, 116, 512, 200], puerta: [1536, 320, 512, 290], num: [1536, 614, 252, 160], ang: [1796, 614, 252, 252],
  vel: [1540, 778, 120, 120], mano: [1666, 778, 120, 120], brazo: [1536, 904, 512, 132], cintaA: [1536, 1042, 512, 30], cintaR: [1536, 1078, 512, 30], chorro: [1536, 1116, 512, 350] };
const ARIAL = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
// con `modelo`, el lienzo mide 2048 × 2048 y lleva los rótulos sueltos sobre fondo transparente que usa camion.glb
function atlas(matricula, modelo) {
  const c = document.createElement('canvas'); [c.width, c.height] = modelo ? [2048, 2048] : LIENZO; const x = c.getContext('2d'), azar = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
  const en = (n, f) => { const [a, b, w, h] = (modelo && ROTM[n]) || ROT[n]; x.save(); x.translate(a, b); x.beginPath(); x.rect(0, 0, w, h); x.clip(); f(w, h); x.restore(); };
  const txt = (s, px, py, font, col, al = 'center', max = 490) => { x.fillStyle = col; x.textAlign = al; x.font = `${font} ${ARIAL}`; x.fillText(s, px, py, max); }; // max condensa el texto si la letra del equipo es ancha
  if (modelo) rotulosModelo(x, en, txt, azar); else for (const [n, flip] of [['izq', true], ['der', false]]) en(n, (w, h) => {
    x.fillStyle = '#e6e8e3'; x.fillRect(0, 0, w, h);
    const ola = (y, a, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 16) x.lineTo(i, y + Math.sin((flip ? w - i : i) / w * PI * 1.6 + 0.4) * a); x.lineTo(w, h); x.fill(); };
    ola(452, 92, '#4fae9f'); ola(520, 84, '#1a7049'); ola(604, 62, '#125238');
    const t = flip ? w * 0.6 : w * 0.4; txt('RECOGIDA', t, 226, '900 150px', '#125238', 'center', 720); txt('de residuos urbanos', t, 292, '700 62px', '#125238', 'center', 560);
    // desgaste: rozaduras y desconchones pequeños
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(70,66,58,${0.08 + azar(i) * 0.2})`; x.lineWidth = 1 + azar(i + 9) * 1.5; const a = azar(i + 100) * w, b = h * (0.35 + azar(i + 200) * 0.65); x.beginPath(); x.moveTo(a, b); x.lineTo(a + (azar(i + 300) - 0.5) * 150, b + (azar(i + 400) - 0.5) * 14); x.stroke(); }
  });
  if (modelo) { // la pegatina se cuartea y se araña
    x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round';
    for (let i = 0; i < 420; i++) { x.strokeStyle = `rgba(0,0,0,${0.15 + azar(i) * 0.6})`; x.lineWidth = 0.6 + azar(i + 9) * 1.8; const a = azar(i + 100) * 2048, b = azar(i + 200) * 1500; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (azar(i + 300) - 0.5) * 60, b + (azar(i + 400) - 0.5) * 24); x.stroke(); }
    x.globalCompositeOperation = 'source-over';
  }
  en('matr', (w, h) => { x.fillStyle = '#e9e9e5'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f47a8'; x.fillRect(0, 0, 58, h); txt('E', 29, 98, '700 34px', '#fff'); x.strokeStyle = '#222'; x.lineWidth = 5; x.strokeRect(3, 3, w - 6, h - 6); txt(matricula, 284, 88, 'bold 86px', '#141414', 'center', 420); });
  en('aviso', (w, h) => { x.fillStyle = '#d9a90c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#161616'; x.lineWidth = 7; x.strokeRect(8, 8, w - 16, h - 16); txt('PARADAS FRECUENTES', w / 2, 84, '900 48px', '#161616', 'center', 450); txt('No se sitúe detrás del vehículo', w / 2, 146, '700 34px', '#161616', 'center', 440); });
  en('puerta', (w, h) => { x.fillStyle = '#1a7049'; x.beginPath(); x.moveTo(256, 10); x.quadraticCurveTo(352, 90, 256, 160); x.quadraticCurveTo(160, 90, 256, 10); x.fill(); x.strokeStyle = '#e6e8e3'; x.lineWidth = 7; x.beginPath(); x.moveTo(256, 36); x.lineTo(256, 160); x.stroke();
    txt('SERVICIO MUNICIPAL', w / 2, 212, '900 46px', '#125238'); txt('Recogida y limpieza viaria', w / 2, 258, '700 36px', '#2c3a34'); });
  en('num', (w, h) => txt('14', w / 2, 140, '900 168px', modelo ? LIB.sobre : '#e6e8e3'));
  en('ang', (w) => { x.fillStyle = '#d9a90c'; x.fillRect(0, 0, w, w); x.strokeStyle = '#b01c16'; x.lineWidth = 16; x.lineJoin = 'round'; x.beginPath(); x.moveTo(126, 30); x.lineTo(206, 160); x.lineTo(46, 160); x.closePath(); x.fillStyle = '#f0efe9'; x.fill(); x.stroke(); txt('!', 126, 146, '900 100px', '#161616'); txt('ÁNGULOS', 126, 205, '900 38px', '#161616', 'center', 190); txt('MUERTOS', 126, 240, '900 38px', '#161616', 'center', 190); });
  en('vel', (w) => { x.fillStyle = '#b01c16'; x.beginPath(); x.arc(60, 60, 58, 0, 7); x.fill(); x.fillStyle = '#eeeee9'; x.beginPath(); x.arc(60, 60, 45, 0, 7); x.fill(); txt('80', 60, 82, '900 62px', '#161616'); });
  en('mano', () => { x.fillStyle = '#161616'; x.beginPath(); x.moveTo(60, 4); x.lineTo(118, 112); x.lineTo(2, 112); x.fill(); x.fillStyle = '#d9a90c'; x.beginPath(); x.moveTo(60, 20); x.lineTo(104, 104); x.lineTo(16, 104); x.fill(); txt('!', 60, 98, '900 76px', '#161616'); });
  en('brazo', (w, h) => { x.fillStyle = '#d9a90c'; x.fillRect(0, 0, w, h); x.fillStyle = '#161616'; x.fillRect(0, 0, w, 58); txt('PELIGRO', w / 2, 48, '900 50px', '#d9a90c'); txt('Brazo elevador en movimiento', w / 2, 106, '700 36px', '#161616'); });
  for (const [n, a, b] of [['cintaA', '#d8b21a', '#c39c0f'], ['cintaR', '#b3201a', '#9a1712']]) en(n, (w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.strokeStyle = b; x.lineWidth = 2; for (let i = -h; i < w; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); } });
  en('chorro', (w, h) => { for (let i = 0; i < 60; i++) { const a = 14 + azar(i + 50) * (w - 40), an = 3 + azar(i + 90) * 15, l = h * (0.2 + azar(i + 70) ** 2 * 0.8), v = 0.03 + azar(i) * 0.09;
    for (const k of [1, 0.62, 0.28]) { const q = x.createLinearGradient(0, 0, 0, l * (1.4 - k * 0.4)); q.addColorStop(0, 'rgba(38,31,22,0)'); q.addColorStop(0.06, `rgba(38,31,22,${v})`); q.addColorStop(1, 'rgba(38,31,22,0)'); x.fillStyle = q; x.fillRect(a - an * k / 2, 0, an * k, l * (1.4 - k * 0.4)); } } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// posiciones propias del lienzo del modelo (las mismas que ROT en tools/blender/camion.py)
const ROTM = { lema: [0, 0, 1536, 470], cintaA: [0, 480, 1536, 24], cintaR: [0, 510, 1536, 24], franjas: [0, 540, 1536, 220], frontal: [0, 770, 1536, 120], gasoil: [720, 900, 300, 110], telef: [720, 1020, 780, 110], tapa: [940, 1140, 360, 200], puertab: [720, 1350, 512, 290] };
// Colores del camión según el municipio, tomados de fotos de la flota real; sin logotipos ni marcas de las empresas.
// pin: chapa (lo que el modelo trae en verde), ban: franja, bra: brazo elevador, bajo: parachoques; sobre: letras encima de la chapa.
// De San Javier y La Unión no hay foto libre a la vista: conservan el diseño verde inventado.
const BLANCO = '#e9ebe8', VERDE = { nombre: 'verde', hoja: '#1a6c46', tinta: '#124a33', sobre: '#e6e8e3' };
export const LIBREAS = {
  'San Pedro del Pinatar': { claro: true, pin: BLANCO, ban: '#ee8a1c', bra: '#dfe1dd', bajo: '#3a3d40', hoja: '#1f7a78', tinta: '#1d5f62', sobre: '#1d5f62' },
  'Torre-Pacheco': { claro: true, pin: '#e6e8e4', ban: '#1f7f7c', bra: '#dcded9', bajo: '#4a4d50', hoja: '#1f7f7c', tinta: '#22585a', sobre: '#22585a' },
  Cartagena: { claro: true, pin: '#eceeec', ban: '#4fae3a', bra: '#c0221c', bajo: '#33363a', hoja: '#4fae3a', tinta: '#20304a', sobre: '#20304a' },
  'Los Alcázares': { claro: true, pin: BLANCO, ban: '#2f86b8', bra: '#d9dbd8', bajo: '#3a3d40', hoja: '#2f86b8', tinta: '#1f4f7a', sobre: '#1f4f7a' },
};
let LIB = VERDE; const uLib = { uLib: { value: 0 }, uPin: { value: new THREE.Color() }, uBan: { value: new THREE.Color() }, uBra: { value: new THREE.Color() }, uBajo: { value: new THREE.Color() } };
// hay que llamarla antes de crear el camión: los rótulos se dibujan con estos colores
export function ponLibrea(nombre) {
  LIB = LIBREAS[nombre] || VERDE; uLib.uLib.value = LIB.claro ? 1 : 0;
  if (LIB.claro) for (const [u, c] of [['uPin', LIB.pin], ['uBan', LIB.ban], ['uBra', LIB.bra], ['uBajo', LIB.bajo]]) uLib[u].value.set(c);
}
const LIB_GLSL = `if (uLib > 0.5) { vec3 c0 = diffuseColor.rgb; float rg = c0.r/max(c0.g, 1e-3), bg = c0.b/max(c0.g, 1e-3), gr = c0.g/max(c0.r, 1e-3), br = c0.b/max(c0.r, 1e-3);
  float vd = (1.0 - smoothstep(0.5, 0.93, rg))*smoothstep(0.12, 0.24, bg)*(1.0 - smoothstep(0.98, 1.04, bg)), tq = smoothstep(0.64, 0.72, bg)*smoothstep(0.16, 0.26, c0.g);
  bool abajo = vOP.z > 3.1 && vOP.y < 0.93; if (abajo) vd = max(vd, 1.0 - smoothstep(0.94, 1.0, rg)); vec3 chapa = abajo ? uBajo : uPin; float kv = clamp(0.42 + c0.g*4.4, 0.35, 1.06);
  c0 = mix(c0, mix(chapa*kv, uBan*clamp(c0.g*2.1, 0.5, 1.1), tq), vd);
  float am = smoothstep(0.28, 0.35, gr)*(1.0 - smoothstep(0.62, 0.72, gr))*(1.0 - smoothstep(0.07, 0.16, br))*smoothstep(0.06, 0.14, c0.r);
  diffuseColor.rgb = mix(c0, uBra*clamp(diffuseColor.r*1.35, 0.4, 1.08), am); }`;
function rotulosModelo(x, en, txt) {
  const hoja = (cx, cy, k, a, b) => { x.save(); x.translate(cx, cy); x.scale(k, k); x.fillStyle = a; x.beginPath(); x.moveTo(0, -80); x.quadraticCurveTo(92, 0, 0, 80); x.quadraticCurveTo(-92, 0, 0, -80); x.fill(); x.strokeStyle = b; x.lineWidth = 8; x.beginPath(); x.moveTo(0, -48); x.lineTo(0, 92); x.moveTo(0, 4); x.lineTo(26, -20); x.moveTo(0, 34); x.lineTo(-26, 8); x.stroke(); x.restore(); };
  en('lema', () => { hoja(150, 150, 1.45, LIB.hoja, '#e4e6e0'); txt('RECOGIDA', 290, 196, '900 190px', LIB.tinta, 'left', 1000); txt('de residuos urbanos', 296, 276, '700 78px', LIB.tinta, 'left', 900); });
  en('telef', () => { txt('Separa bien. Mar Menor limpio.', 390, 56, '900 54px', LIB.sobre, 'center', 760); txt('Servicio municipal de recogida y limpieza', 390, 98, '500 32px', LIB.sobre, 'center', 760); });
  en('frontal', () => txt('SERVICIO MUNICIPAL DE RECOGIDA', 768, 92, '900 86px', LIB.sobre, 'center', 1420));
  en('gasoil', (w, h) => { x.fillStyle = '#1b1d1e'; x.fillRect(0, 0, w, h); txt('GASÓLEO A', w / 2, 52, '900 46px', '#e6e8e3', 'center', 270); txt('B7 · 300 l', w / 2, 94, '700 32px', '#e6e8e3', 'center', 270); });
  en('tapa', (w, h) => { x.fillStyle = '#e6e8e3'; x.fillRect(0, 0, w, h); hoja(62, 100, 0.8, LIB.hoja, '#e6e8e3'); txt('¿Cómo recogemos?', 120, 74, '900 30px', LIB.tinta, 'left', 226); txt('Unidad 14', 120, 118, '700 30px', '#2c3a34', 'left', 226); txt('Carga lateral', 120, 154, '500 26px', '#2c3a34', 'left', 226); });
  en('puertab', (w) => { hoja(w / 2, 86, 0.95, LIB.claro ? LIB.hoja : '#e6e8e3', LIB.claro ? '#e6e8e3' : '#1a6c46'); txt('SERVICIO MUNICIPAL', w / 2, 218, '900 46px', LIB.sobre); txt('Recogida y limpieza viaria', w / 2, 264, '700 36px', LIB.sobre); });
  en('franjas', (w, h) => { x.fillStyle = '#e4e4de'; x.fillRect(0, 0, w, h); x.fillStyle = '#b01c16'; for (let i = -2; i < 9; i++) { x.beginPath(); x.moveTo(i * 220, h); x.lineTo(i * 220 + 110, h); x.lineTo(i * 220 + 110 + h, 0); x.lineTo(i * 220 + h, 0); x.fill(); }
    x.strokeStyle = 'rgba(0,0,0,.09)'; x.lineWidth = 1; for (let i = -h; i < w + h; i += 9) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); } });
}
function chevrons() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d');
  x.fillStyle = '#e9e9e4'; x.fillRect(0, 0, 256, 32); x.fillStyle = '#b8231c';
  for (let i = -1; i < 9; i++) { x.beginPath(); x.moveTo(i * 32, 32); x.lineTo(i * 32 + 16, 32); x.lineTo(i * 32 + 32, 0); x.lineTo(i * 32 + 16, 0); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// pegatina: recorte del atlas sobre un plano de w × h; (ry, rx) lo orientan
function pega(n, w, h, x, y, z, ry = 0, rx = 0, dy = 0) {
  const [a, b, rw, rh] = ROT[n], g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv;
  for (let i = 0; i < 4; i++) u.setXY(i, (a + 1 + u.getX(i) * (rw - 2)) / LIENZO[0], 1 - (b + 1 + (1 - u.getY(i)) * (rh - 2)) / LIENZO[1]);
  return pinta(g.rotateX(rx).rotateY(ry).translate(x, y, z), ['#ffffff', 0.42, 0, 0.7], { uv: true, dy });
}

// ---------------------------------------------------------------- rueda de camión
// neumático con surcos y tacos en el hombro, llanta de disco con diez agujeros y diez tuercas; mira hacia +x
function rueda(R, gemela) {
  const gira = (pts, seg, dr) => manto(pts.map(([x, r], i) => Array.from({ length: seg }, (_, j) => { const a = -j / seg * 2 * PI, q = r - (dr ? dr(i, j) : 0); return [x, Math.cos(a) * q, Math.sin(a) * q]; })), true, 0.55);
  const T = [[-0.155, 0.43], [-0.14, 0.484], [-0.09, 0.5], [-0.062, 0.5], [-0.05, 0.482], [-0.038, 0.5], [0.038, 0.5], [0.05, 0.482], [0.062, 0.5], [0.09, 0.5], [0.14, 0.484], [0.155, 0.45], [0.161, 0.4], [0.154, 0.33], [0.138, 0.292]].map(([x, r]) => [x, r * R / 0.5]);
  const taco = (i, j) => (i === 1 || i === 10 ? 0.006 : 0) * (j % 2);
  const o = { h: 0.62 }, l = [pinta(gira(T, 38, taco), 'goma', o)];
  const D = gemela ? [[0.138, 0.3], [0.152, 0.292], [0.15, 0.276], [0.1, 0.262], [-0.03, 0.25], [-0.062, 0.2], [-0.062, 0.125], [0.03, 0.115], [0.075, 0.09], [0.078, 0.001]] : [[0.138, 0.3], [0.152, 0.292], [0.15, 0.276], [0.09, 0.262], [0.05, 0.25], [0.1, 0.205], [0.128, 0.165], [0.13, 0.115], [0.16, 0.095], [0.168, 0.001]];
  l.push(pinta(gira(D, 18), 'llanta', o));
  const xh = gemela ? -0.044 : 0.081, xt = gemela ? -0.055 : 0.137, inc = gemela ? 0.55 : -0.85;
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * 2 * PI;
    l.push(pinta(new THREE.CircleGeometry(0.03, 8).scale(1, 0.8, 1).rotateY(PI / 2).rotateZ(-inc).translate(xh + 0.004, 0.226, 0).rotateX(a), 'hondo', o));
    l.push(pinta(new THREE.CylinderGeometry(0.005, 0.017, 0.034, 5, 1, true).rotateZ(-PI / 2).translate(xt, 0.146, 0).rotateX(a + 0.3), 'roce', o));
  }
  if (gemela) l.push(pinta(gira([[-0.52, 0.42], [-0.49, 0.497], [-0.23, 0.497], [-0.2, 0.42]].map(([x, r]) => [x, r * R / 0.5]), 20), 'goma', o));
  return funde(l);
}

// ---------------------------------------------------------------- cabina
function cabina(W, F, K) {
  const hw = W / 2 - 0.02, z0 = F - 1.955, z1 = F - 0.03, y1 = 3.0, rt = 0.06, rf = 0.14, yt = y1 - rf, wz = 3.0 + F - 4.5;
  // el frente se inclina a partir de la cintura
  const incl = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > F - 0.5 && p.getY(i) > 1.82) p.setZ(i, p.getZ(i) - (p.getY(i) - 1.82) * 0.16); return g; };
  const zf = (y) => z1 - Math.max(0, y - 1.82) * 0.16;
  const cara = [];
  // laterales con hueco de ventanilla y paso de rueda
  const ven = [2.98, 1.93, 4.2, 2.79].map((v, i) => i % 2 ? v : v + F - 4.5);
  const costado = (s, X, hueco = true) => {
    const S = new THREE.Shape(), a0 = Math.asin((0.98 - 0.5) / 0.62), u = (z) => -s * z; const arc = [];
    for (let i = 0; i <= 10; i++) { const a = PI - a0 - (PI - a0 - 0.25) * i / 10; arc.push([wz + Math.cos(a) * 0.62, 0.5 + Math.sin(a) * 0.62]); }
    const pts = [[z0 + rt, arc[0][1]], ...arc.slice(1), [arc[10][0], 0.62], [z1 - rf, 0.62], [z1 - rf, 1.82], [z1 - rf, yt], [z0 + rt, yt]];
    pts.forEach(([z, y], i) => i ? S.lineTo(u(z), y) : S.moveTo(u(z), y));
    if (hueco) S.holes.push(redondo(new THREE.Path(), Math.min(u(ven[0]), u(ven[2])), ven[1], Math.max(u(ven[0]), u(ven[2])), ven[3], 0.07));
    return incl(lado(new THREE.ShapeGeometry(S, 4), s, X));
  };
  const lunaF = [-1.0, 1.87, 1.0, 2.75];
  const frente = (d) => { const S = new THREE.Shape(); redondo(S, -hw + rf, 0.8, hw - rf, yt, 0.001); S.holes.push(redondo(new THREE.Path(), ...lunaF, 0.08)); return incl(new THREE.ShapeGeometry(S, 4).translate(0, 0, z1 - d)); };
  cara.push(costado(1, hw), costado(-1, hw), frente(0), incl(new THREE.PlaneGeometry(2 * (hw - rt), yt - 0.7).rotateY(PI).translate(0, (yt + 0.7) / 2, z0)));
  // esquinas y borde del techo redondeados
  const aro = (y, d, n = 4) => { const o = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) { const r = sz > 0 ? rf : rt, m = Math.max(r, d), q = Math.max(0.001, r - d); for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * PI / 2; o.push([sx * (hw - m) + Math.cos(a) * q, y, (sz > 0 ? z1 - m : z0 + m) + Math.sin(a) * q]); } } return o; };
  const rec = (r, k) => r.slice(k * 5, k * 5 + 5);
  for (let k = 0; k < 4; k++) cara.push(incl(manto([k < 2 ? 0.62 : 0.98, 1.82, yt].map(y => rec(aro(y, 0), k)), false, 1)));
  const techo = [0, 1, 2, 3, 4].map(i => aro(yt + Math.sin(i / 4 * PI / 2) * rf, (1 - Math.cos(i / 4 * PI / 2)) * rf)); techo.push(techo[4].map(() => [0, y1 + 0.012, (z0 + z1) / 2]));
  cara.push(incl(manto(techo, true, 1)));
  K.p(cara.map(g => pinta(g, 'blanco')));
  // forro interior: las mismas caras del revés, para que por las lunas no se vea la chapa por detrás
  K.p([costado(1, hw - 0.05), costado(-1, hw - 0.05), frente(0.05), new THREE.PlaneGeometry(2.3, 1.9).rotateY(PI).translate(0, 1.9, z0 + 0.05), new THREE.PlaneGeometry(2.4, 1.85).rotateX(-PI / 2).translate(0, y1 - 0.1, (z0 + z1) / 2)].map(g => pinta(reves(g), 'forro')));
  // gomas de las lunas y cristales
  const goma = (x0, y0, x1, y2, r) => { const S = redondo(new THREE.Shape(), x0 - 0.028, y0 - 0.028, x1 + 0.028, y2 + 0.028, r + 0.028); S.holes.push(redondo(new THREE.Path(), x0 + 0.014, y0 + 0.014, x1 - 0.014, y2 - 0.014, r)); return extr(S, 0.03, 0, 3).translate(0, 0, -0.022); };
  const luna = [];
  for (const s of [1, -1]) {
    const a = Math.min(-s * ven[0], -s * ven[2]), b = Math.max(-s * ven[0], -s * ven[2]);
    K.p(pinta(incl(lado(goma(a, ven[1], b, ven[3], 0.07), s, hw)), 'goma', { s: 0.3 }));
    luna.push(incl(lado(new THREE.PlaneGeometry(b - a, ven[3] - ven[1]).translate((a + b) / 2, (ven[1] + ven[3]) / 2, -0.012), s, hw)));
  }
  K.p(pinta(incl(goma(...lunaF, 0.08).translate(0, 0, z1)), 'goma', { s: 0.3 }));
  luna.push(incl(new THREE.PlaneGeometry(2.0, 0.88, 1, 1).translate(0, 2.31, z1 - 0.012)));
  // frente: rejilla con lamas, visera, limpiaparabrisas y paragolpes
  K.p(pinta(extr(redondo(new THREE.Shape(), -0.86, 1.08, 0.86, 1.7, 0.06), 0.02, 0.006).translate(0, 0, z1 - 0.004), 'negro'));
  for (let i = 0; i < 5; i++) K.p(pinta(bis(1.6, 0.05, 0.03, 0, 1.17 + i * 0.11, z1 + 0.022, 0.012), i === 4 ? 'alu' : 'chasis'));
  K.p(pinta(bis(2.06, 0.03, 0.2, 0, 2.86, zf(2.86) + 0.07, 0.012), 'negro'));
  for (const x of [0.2, -0.72]) { const L0 = [x, 1.9, zf(1.9) + 0.03], L1 = [x + 0.4, 2.42, zf(2.42) + 0.028]; K.p(pinta(viga(L0, L1, 0.018, 0.012), 'negro'), pinta(viga([x + 0.13, 2.0, zf(2.0) + 0.018], [x + 0.55, 2.62, zf(2.62) + 0.014], 0.014, 0.02), 'goma'), pinta(disco(0.025, 0.03, x, 1.895, zf(1.9) + 0.02, 'z', 8), 'negro')); }
  K.p(pinta(bis(2 * hw + 0.01, 0.52, 0.34, 0, 0.7, F - 0.14, 0.07), 'verde'), pinta(bis(2 * hw - 0.1, 0.12, 0.26, 0, 0.42, F - 0.14, 0.04), 'negro'), pinta(bis(0.66, 0.16, 0.02, 0, 0.52, F + 0.028, 0.006), 'negro'), pinta(bis(1.05, 0.12, 0.02, 0, 0.78, F + 0.028, 0.02), 'hondo'));
  for (const s of [-1, 1]) {
    const x = s * 0.92; K.p(pinta(bis(0.46, 0.25, 0.03, x, 0.74, F + 0.02, 0.03), 'negro'));
    for (const d of [-0.105, 0.105]) { K.p(pinta(new THREE.TorusGeometry(0.089, 0.013, 5, 16).translate(x + d, 0.74, F + 0.036), 'cromo')); K.head.push(new THREE.SphereGeometry(0.086, 14, 4, 0, 2 * PI, 0, PI / 2).scale(1, 0.24, 1).rotateX(PI / 2).translate(x + d, 0.74, F + 0.03)); }
    K.p(pinta(disco(0.045, 0.02, s * 0.62, 0.55, F + 0.028, 'z', 12), 'lente'));
    K.inter.push(bis(0.05, 0.2, 0.16, s * (hw - 0.005), 0.74, F - 0.13, 0.02));
    // estribo, junta de la puerta, tirador, espejo y aleta
    const X = s * hw, u = (z) => z + F - 4.5;
    K.p(pinta(bis(0.02, 0.44, 0.56, X, 0.87, u(3.94), 0.01), 'negro'));
    for (const y of [0.66, 0.95]) K.p(pinta(bis(0.07, 0.03, 0.46, X + s * 0.005, y, u(3.94), 0.008), 'alu', { s: 1.2 }));
    const J = [[2.9, 1.17], [2.9, 2.85], [4.27, 2.85], [4.27, 1.12], [3.62, 1.12], [3.4, 1.17]].map(([z, y]) => [X + s * 0.001, y, z > 4 ? u(z) - Math.max(0, y - 1.82) * 0.16 : u(z)]);
    J.push([J[3][0], 1.82, u(4.27)]); for (const [a, b] of [[0, 1], [1, 2], [2, 6], [6, 3], [3, 4], [4, 5], [5, 0]]) K.p(pinta(viga(J[a], J[b], 0.014, 0.011, 0.001), 'hondo'));
    K.p(pinta(bis(0.012, 0.085, 0.24, X + s * 0.002, 1.76, u(3.07), 0.005), 'hondo'), pinta(bis(0.024, 0.032, 0.21, X + s * 0.024, 1.775, u(3.07), 0.01), 'negro'));
    for (const y of [1.45, 2.05]) K.p(pinta(bis(0.022, 0.09, 0.04, X + s * 0.006, y, u(4.285) - Math.max(0, y - 1.82) * 0.16, 0.006), 'blanco'));
    K.p(pinta(tubo([X + s * 0.03, 1.95, u(2.84)], [X + s * 0.03, 2.65, u(2.84)], 0.014), 'negro'), pinta(tubo([X, 1.95, u(2.84)], [X + s * 0.036, 1.95, u(2.84)], 0.014), 'negro'), pinta(tubo([X, 2.65, u(2.84)], [X + s * 0.036, 2.65, u(2.84)], 0.014), 'negro'));
    K.p(pinta(aleta(wz, 0.5, 0.59, 0.045, 0.16, PI - 0.68, 0.46, s * (hw - 0.205), 12), 'negro'));
    const mx = s * (W / 2 + 0.15), mz = F - 0.2;
    K.p(pinta(tubo([s * (hw - 0.03), 2.74, mz - 0.04], [mx, 2.74, mz], 0.016), 'negro'), pinta(tubo([s * (hw - 0.02), 2.08, mz - 0.02], [mx, 2.08, mz], 0.016), 'negro'), pinta(tubo([mx, 2.05, mz], [mx, 2.77, mz], 0.014), 'negro'),
      pinta(bis(0.2, 0.4, 0.1, mx, 2.5, mz, 0.035), 'negro'), pinta(bis(0.2, 0.2, 0.1, mx, 2.17, mz, 0.035), 'negro'),
      pinta(bis(0.17, 0.36, 0.01, mx, 2.5, mz - 0.05, 0.003), 'cromo'), pinta(bis(0.17, 0.16, 0.01, mx, 2.17, mz - 0.05, 0.003), 'cromo'));
    K.peg.push(pega('puerta', 0.78, 0.44, s * (hw + 0.004), 1.5, u(3.62), s * PI / 2));
  }
  // techo: spoiler verde, antena y bocina
  K.p(pinta(bis(W - 0.34, 0.13, 1.05, 0, 3.05, F - 1.25, 0.05), 'verde'), pinta(tubo([0.45, 3.1, F - 1.65], [0.45, 3.75, F - 1.85], 0.006, 5), 'negro'));
  for (const s of [-1, 1]) K.p(pinta(new THREE.CylinderGeometry(0.02, 0.05, 0.3, 9).rotateX(-PI / 2).translate(s * 0.12, 3.15, F - 0.85), 'cromo'), pinta(disco(0.115, 0.05, s * 0.75, 3.135, F - 1.0, 'y'), 'negro'));
  // interior: salpicadero, volante a la izquierda, dos asientos y conductor con chaleco
  const q = (z) => z + F - 4.5;
  K.p(pinta(bis(2.3, 0.32, 0.36, 0, 1.76, q(4.2), 0.06), 'forro'), pinta(new THREE.TorusGeometry(0.22, 0.016, 4, 14).rotateX(-1.0).translate(0.55, 2.0, q(3.92)), 'negro', { s: 0 }));
  for (const x of [0.55, -0.55]) K.p(pinta(bis(0.5, 0.16, 0.5, x, 1.6, q(3.38), 0.05), 'tela'), pinta(bis(0.48, 0.72, 0.14, x, 2.02, q(3.08), 0.05), 'tela'), pinta(bis(0.26, 0.18, 0.1, x, 2.5, q(3.07), 0.04), 'tela'));
  K.p(pinta(bis(0.4, 0.52, 0.24, 0.55, 1.98, q(3.3), 0.08), 'chaleco'), pinta(new THREE.SphereGeometry(0.105, 8, 6).scale(0.9, 1.15, 1).translate(0.55, 2.4, q(3.34)), 'carne'), pinta(new THREE.SphereGeometry(0.115, 10, 4, 0, 2 * PI, 0, PI / 2).scale(0.92, 0.9, 1.05).translate(0.55, 2.43, q(3.33)), 'tela'));
  for (const s of [-1, 1]) K.p(pinta(tubo([0.55 + s * 0.21, 2.16, q(3.32)], [0.55 + s * 0.24, 1.9, q(3.55)], 0.05, 6), 'chaleco'), pinta(tubo([0.55 + s * 0.24, 1.9, q(3.55)], [0.55 + s * 0.17, 2.02, q(3.86)], 0.038, 6), 'carne'));
  return funde(luna.map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; }));
}

// ---------------------------------------------------------------- caja compactadora
// chapa plegada: el perfil de costillas se barre por el costado, la esquina y el techo
function caja(W, bz0, bz1) {
  const za = bz0 + 0.14, zb = bz1 - 0.1, X = W / 2 - 0.045, N = 8, paso = (zb - za) / N, prof = [[za, 0, 0.75]];
  for (let i = 1; i < N; i++) { const z = za + i * paso; prof.push([z - 0.13, 0, 1], [z - 0.062, 0, 0.72], [z - 0.036, 0.04, 1], [z + 0.036, 0.04, 1], [z + 0.062, 0, 0.72], [z + 0.13, 0, 1]); }
  prof.push([zb, 0, 0.75]);
  const cam = [[X, 1.1, 1, 0], [X, 1.4, 1, 0], [X, 3.19, 1, 0]]; for (let i = 1; i <= 3; i++) { const a = i / 3 * PI / 2; cam.push([X - 0.165 + Math.cos(a) * 0.165, 3.19 + Math.sin(a) * 0.165, Math.cos(a), Math.sin(a)]); }
  const todo = [...cam, ...cam.slice().reverse().map(([x, y, nx, ny]) => [-x, y, -nx, ny])], pos = [], uv = [], sh = [], idx = [], n = prof.length;
  todo.forEach(([x, y, nx, ny]) => prof.forEach(([z, h, k]) => {
    pos.push(x + nx * h, y + ny * h, z); sh.push(k, k, k);
    const [a, b, w, hh] = x > 0 ? ROT.izq : ROT.der, t = (z - za) / (zb - za), u = x > 0 ? 1 - t : t;
    uv.push((a + 2 + u * (w - 4)) / LIENZO[0], 1 - (b + 2 + (1 - Math.min(1, (y - 1.1) / 2.26)) * (hh - 4)) / LIENZO[1]);
  }));
  // en el centro del techo la textura salta de un lado a otro: esa tira usa un punto blanco
  for (let i = 0; i < todo.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, c = a + n; idx.push(a, c, a + 1, c, c + 1, a + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(sh, 3)); g.setIndex(idx);
  g = toCreasedNormals(g, 0.5);
  { const q = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i += 3) if (Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > 3.34) for (let k = 0; k < 3; k++) q.setXY(i + k, 20 / LIENZO[0], 1 - 20 / LIENZO[1]); }
  // sobre las costillas, un tablero liso lleva el rótulo: misma proyección, así que el dibujo no se corta
  const l = [g]; for (const s of [-1, 1]) { const zc = (za + zb) / 2 - (zb - za) * 0.1, p = new THREE.PlaneGeometry(2.5, 0.82), u = p.attributes.uv, q = s > 0 ? ROT.izq : ROT.der; p.rotateY(s * PI / 2).translate(s * (W / 2 - 0.0005), 2.71, zc);
    for (let i = 0; i < 4; i++) { const t = (p.attributes.position.getZ(i) - za) / (zb - za); u.setXY(i, (q[0] + 2 + (s > 0 ? 1 - t : t) * (q[2] - 4)) / LIENZO[0], 1 - (q[1] + 2 + (1 - (p.attributes.position.getY(i) - 1.1) / 2.26) * (q[3] - 4)) / LIENZO[1]); } l.push(p); }
  return funde(l.map(q => pinta(q, ['#ffffff', 0.36, 0, 1], { uv: true })));
}

// ---------------------------------------------------------------- portón trasero (coordenadas de su bisagra; hacia atrás es −z)
const PERFIL = [[0, 0], [0.36, -0.1], [0.45, -0.2], [0.69, -1.05], [0.7, -1.17], [0.62, -2.16], [0.56, -2.25], [0, -2.3]];
const atras = (y) => { for (let i = 1; i < PERFIL.length - 1; i++) { const [a, b] = PERFIL[i], [c, d] = PERFIL[i + 1]; if (y <= b && y >= d) return a + (c - a) * (b - y) / (b - d); } return 0; };
function porton(W, H, K) {
  const t = { dy: H }, w = 1.13, S = (d) => { const s = new THREE.Shape(); PERFIL.forEach(([z, y], i) => { const q = [z ? z - d : 0, y > -0.15 ? y - d : y < -2.2 ? y + d : y]; i ? s.lineTo(...q) : s.moveTo(...q); }); return s; };
  const losa = (x0, x1, d, b = 0.012) => extr(S(d), x1 - x0 - 2 * b, b).rotateY(PI / 2).translate(x0 + b, 0, 0);
  K.p(pinta(losa(-w + 0.03, w - 0.03, 0.055, 0), 'verde', t), pinta(losa(w - 0.075, w, 0), 'verde', t), pinta(losa(-w, -w + 0.075, 0), 'verde', t));
  for (const x of [-0.42, 0.42]) K.p(pinta(losa(x - 0.04, x + 0.04, 0.008), 'verde', t));
  // travesaños, cerco inferior y cara interior manchada
  for (const [y, h, d] of [[-0.55, 0.08, 0.03], [-1.11, 0.13, 0.02], [-2.12, 0.16, 0.016]]) K.p(pinta(bis(2 * w - 0.1, h, 0.09, 0, y, -(atras(y) - 0.045 - d + 0.02), 0.014), 'verde', t));
  K.p(pinta(bis(2 * w - 0.14, 2.1, 0.02, 0, -1.18, 0.006, 0.005), 'roce', t), pinta(bis(2 * w - 0.1, 0.09, 0.5, 0, -2.3, -0.3, 0.02), 'chasis', { dy: H, s: -0.7 }), pinta(tubo([0.5, -2.32, -0.46], [0.5, -2.5, -0.46], 0.035, 8), 'negro', t));
  // bisagras, tiradores, ganchos de cierre y orejetas de los cilindros
  K.p(pinta(tubo([-1.05, 0.03, -0.03], [1.05, 0.03, -0.03], 0.034, 9, false), 'acero', t));
  for (const x of [-0.95, -0.42, 0.42, 0.95]) K.p(pinta(bis(0.07, 0.1, 0.22, x, 0.03, -0.1, 0.02), 'verdeOsc', t));
  for (const s of [-1, 1]) {
    const z = -atras(-1.5) - 0.03; K.p(pinta(tubo([s * 0.95, -1.27, z - 0.02], [s * 0.95, -1.53, z - 0.01], 0.014), 'amarillo', t), pinta(tubo([s * 0.95, -1.27, z - 0.02], [s * 0.95, -1.27, z + 0.08], 0.014), 'amarillo', t), pinta(tubo([s * 0.95, -1.53, z - 0.01], [s * 0.95, -1.53, z + 0.08], 0.014), 'amarillo', t));
    K.p(pinta(bis(0.05, 0.3, 0.11, s * 1.12, -2.1, -0.1, 0.02), 'acero', t), pinta(disco(0.04, 0.09, s * 1.13, -2.02, -0.1, 'x', 10), 'roce', t));
    K.p(pinta(bis(0.05, 0.16, 0.16, s * 1.14, CIL.g[0], CIL.g[1], 0.03), 'verdeOsc', t), pinta(disco(0.035, 0.14, s * 1.18, CIL.g[0], CIL.g[1], 'x', 10), 'acero', t));
    // luces altas, catadióptrico y matrícula de servicio
    K.p(pinta(bis(0.3, 0.12, 0.04, s * 0.86, -0.3, -atras(-0.3), 0.02), 'negro', t), pinta(bis(0.1, 0.075, 0.03, s * 0.94, -0.3, -atras(-0.3) - 0.02, 0.012), 'naranja', t));
    K.tail.push(bis(0.12, 0.075, 0.03, s * 0.81, -0.3, -atras(-0.3) - 0.02, 0.012));
    const inc = Math.atan2(0.08, 0.99);
    K.peg.push(vertical('cintaR', 0.8, 0.045, s * 1.0925, -0.62, -atras(-0.62) - 0.004, -Math.atan2(0.24, 0.85), H), vertical('cintaR', 0.8, 0.045, s * 1.0925, -1.68, -atras(-1.68) - 0.004, inc, H));
  }
  // tablero de franjas reflectantes sobre los nervios
  const yb = -1.79, zb = -atras(yb) - 0.02, inc = Math.atan2(0.08, 0.99);
  K.p(pinta(bis(2.0, 0.32, 0.022, 0, 0, 0, 0.006).rotateX(-inc).translate(0, yb, zb), 'acero', t));
  K.chev.push(new THREE.PlaneGeometry(1.96, 0.28).rotateX(inc).rotateY(PI).translate(0, yb, zb - 0.0125));
  const y2 = -0.82, i2 = -Math.atan2(0.24, 0.85), pon = (n, a, b, x, y, i, d) => pega(n, a, b, x, y, -atras(y) + d, PI, i, H);
  K.peg.push(pon('aviso', 0.72, 0.28, 0, y2, i2, 0.05), pon('num', 0.38, 0.24, 0.74, y2 - 0.02, i2, 0.05), pon('ang', 0.26, 0.26, -0.66, y2, i2, 0.05), pon('vel', 0.17, 0.17, -0.74, -1.4, inc, 0.05), pon('chorro', 2.1, 0.5, 0, -1.4, inc, 0.046), pon('chorro', 2.1, 0.62, 0, -0.52, i2, 0.047));
}
// cinta en vertical sobre el portón: se gira el recorte un cuarto de vuelta
const vertical = (n, l, w, x, y, z, inc, dy) => { const g = pega(n, l, w, 0, 0, 0), q = g.rotateZ(PI / 2).rotateX(inc).rotateY(PI).translate(x, y, z), a = q.attributes.aM, p = q.attributes.position; for (let i = 0; i < a.count; i++) a.setW(i, p.getY(i) + dy); return q; };
const CIL = { g: [-0.78, -0.3], a: [-1.86, -0.05], l: 1.0 }; // cilindros: anclajes (y, z) en el portón y en la caja, y largo de la camisa

// movimientos comunes a la reserva y al modelo: brazo, portón, rotativos e intermitentes
function mandos({ W, dp, grip, fingers, carro, beam, gate, cil, vast, amber, inter, flash }) {
  const arm = {
    working: false,
    // coloca la pinza en (x, y, z) del camión, con giro a (vuelco) y ry; close: 0 abierta … 1 cerrada
    pose(x, y, z, a, ry, close) {
      grip.position.set(x, y, z); grip.rotation.set(0, ry, a, 'ZYX');
      fingers[0].rotation.y = -(1 - close) * 0.5; fingers[1].rotation.y = (1 - close) * 0.5;
      // la viga va del carro al punto del larguero de la pinza que queda frente a las guías
      const ca = Math.cos(a), sa = Math.sin(a), t = (ARM_Z - z + Math.sin(ry) * dp) / Math.cos(ry), q = Math.cos(ry) * dp + Math.sin(ry) * t;
      const x0 = -W / 2 + 0.02, x1 = x + ca * q, y1 = y + sa * q, y0 = Math.min(2.98, Math.max(0.95, y1)), len = Math.hypot(x1 - x0, y1 - y0);
      carro.position.set(x0, y0, ARM_Z); beam.position.set(x0, y0, ARM_Z); beam.scale.x = len; beam.rotation.z = Math.atan2(y0 - y1, x0 - x1); beam.visible = len > 0.07;
    },
    stow() { for (const d of fingers) d.scale.x = 0.12; this.pose(-W / 2 - 0.12 - BIN.w / 2 - 0.02, 1.15, ARM_Z, 0, 0, 1); },
    reach(k) { for (const d of fingers) d.scale.x = 0.12 + 0.88 * k; },
    gate(k) {
      const a = gate.rotation.x = k * 1.25, y = CIL.g[0] * Math.cos(a) - CIL.g[1] * Math.sin(a) - CIL.a[0], z = CIL.g[0] * Math.sin(a) + CIL.g[1] * Math.cos(a) - CIL.a[1];
      cil.rotation.x = Math.atan2(z, y); vast.position.y = Math.hypot(y, z);
    },
  };
  arm.stow(); arm.gate(0);
  return { arm, tick() {
    const on = arm.working || arm.beacon, t = performance.now() / 1000, k = on ? Math.pow(Math.max(0, Math.sin(t * 7)), 3) : 0;
    amber.emissiveIntensity = k * 7; flash.intensity = k * (12 + G.uNight.value * 60); inter.emissiveIntensity = arm.working && t * 1.4 % 1 < 0.5 ? 3 : 0;
  } };
}
const mancha = () => { const sc = document.createElement('canvas'); sc.width = sc.height = 64; const x = sc.getContext('2d'), q = x.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.8)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(sc); };
function sombraSuelo(W, L) {
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.3, L * 1.12), new THREE.MeshBasicMaterial({ map: mancha(), transparent: true, depthWrite: false, opacity: 0.75 }));
  sh.rotation.x = -PI / 2; sh.position.y = 0.03; sh.renderOrder = 2; return sh;
}

function camionReserva(spec, opts = {}) {
  const g = new THREE.Group(), L = spec.L, W = spec.W, F = L / 2, B = -L / 2;
  const bz0 = B + 0.75, bz1 = ARM_Z - 0.76, bl = bz1 - bz0, bc = (bz0 + bz1) / 2, HB = 3.35;
  const tex = atlas(opts.plate || randomPlate());
  const pintura = piel(), rotulo = piel({ map: tex }), pegat = piel({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const chev = std('#ffffff', 0.4, 0, { map: chevrons() }), glass = std('#0b1311', 0.05, 0.1, { transparent: true, opacity: 0.62 });
  const head = std('#e2e4e4', 0.08, 0.35, { emissive: 0xfff6e0, emissiveIntensity: 0.2 }), tail = std('#6a0b09', 0.18, 0, { emissive: 0xe00e08, emissiveIntensity: 0.3 });
  const amber = std('#a85a06', 0.18, 0, { emissive: 0xff9a10, emissiveIntensity: 0 }), inter = std('#b8560a', 0.18, 0, { emissive: 0xff8a10, emissiveIntensity: 0 });
  for (const m of [head, tail, amber, inter]) m.userData.own = true;
  const add = (geo, m, padre = g, shadow = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; padre.add(o); return o; };
  // cada conjunto acumula sus piezas y al final se funde por material
  const cesta = () => { const K = { pint: [], peg: [], head: [], tail: [], inter: [], chev: [] }; K.p = (...l) => K.pint.push(...l.flat(Infinity)); return K; }, K = cesta(), P = K.p;

  // bastidor: largueros, travesaños, ejes, ballestas y calderines
  const zd = spec.wb / 2 + 0.55, zt = [-spec.wb / 2 + 0.35, -spec.wb / 2 - 0.75];
  for (const s of [-1, 1]) {
    P(pinta(bis(0.07, 0.27, L - 1.2, s * 0.42, 0.74, -0.2, 0.006), 'chasis'), pinta(bis(0.1, 0.1, bl, s * 0.42, 0.98, bc, 0.006), 'chasis'));
    for (const z of zt) P(pinta(bis(0.09, 0.06, 1.0, s * 0.56, 0.62, z, 0.006), 'chasis'), pinta(disco(0.1, 0.28, s * 0.44, 0.5, z, 'x', 10), 'chasis'));
    P(pinta(bis(0.09, 0.05, 1.2, s * 0.62, 0.62, zd, 0.006), 'chasis'), pinta(tubo([s * 0.24, 0.62, -1.2], [s * 0.24, 0.62, -0.5], 0.12, 10, false), 'chasis'));
  }
  for (const z of [-4.0, -2.65, -1.2, 0.4, 1.75, 3.3]) P(pinta(bis(0.8, 0.16, 0.08, 0, 0.74, z, 0.006), 'chasis'));
  for (const z of zt) P(pinta(tubo([-0.9, 0.5, z], [0.9, 0.5, z], 0.075, 8), 'chasis'), pinta(new THREE.SphereGeometry(0.2, 10, 7).translate(0, 0.5, z), 'chasis'));
  P(pinta(tubo([0, 0.5, zt[0]], [0, 0.72, 2.2], 0.05, 8), 'acero'), pinta(bis(1.9, 0.1, 0.1, 0, 0.5, zd, 0.02), 'chasis'), pinta(bis(0.7, 0.5, 0.9, 0, 0.85, 3.3, 0.05), 'chasis'));
  // costado izquierdo: depósito de aluminio con cinchas y depósito de aditivo; derecho: silencioso, baterías y caja de válvulas
  const tan = redondo(new THREE.Shape(), -0.26, -0.27, 0.26, 0.27, 0.13);
  P(pinta(extr(tan, 1.15, 0.02).translate(W / 2 - 0.33, 0.68, 0.02), 'alu'), pinta(disco(0.055, 0.05, W / 2 - 0.09, 0.82, 0.95, 'x', 12), 'negro'), pinta(bis(0.42, 0.42, 0.36, W / 2 - 0.3, 0.7, 1.46, 0.04), 'negro'), pinta(disco(0.045, 0.05, W / 2 - 0.3, 0.93, 1.46, 'y', 12), 'azul'));
  for (const z of [0.25, 0.92]) P(pinta(extr(redondo(new THREE.Shape(), -0.27, -0.28, 0.27, 0.28, 0.135), 0.05).translate(W / 2 - 0.33, 0.68, z), 'chasis'));
  P(pinta(bis(0.42, 0.46, 0.62, -W / 2 + 0.32, 0.7, 0.52, 0.05), 'acero', { s: -0.5 }), pinta(bis(0.02, 0.34, 0.5, -W / 2 + 0.1, 0.7, 0.52, 0.006), 'alu'), pinta(tubo([-W / 2 + 0.3, 0.52, 0.26], [-W / 2 + 0.16, 0.42, 0.08], 0.045, 10), 'roce'), pinta(disco(0.036, 0.01, 0, 0, 0, 'y', 10).rotateX(-0.9).translate(-W / 2 + 0.17, 0.43, 0.1), 'hondo'));
  for (let i = 0; i < 6; i++) P(pinta(bis(0.012, 0.03, 0.42, -W / 2 + 0.088, 0.58 + i * 0.05, 0.52, 0.004), 'chasis'));
  for (const s of [-1, 1]) {
    // protección lateral, aletas de las ruedas traseras y faldones de goma
    const x = s * (W / 2 - 0.05); for (const y of [0.52, 0.82]) P(pinta(bis(0.035, 0.11, 1.18, x, y, -0.78, 0.012), 'alu'));
    for (const z of [-1.2, -0.4]) P(pinta(bis(0.04, 0.5, 0.06, x - s * 0.035, 0.72, z, 0.008), 'chasis'), pinta(viga([x - s * 0.03, 0.9, z], [s * 0.42, 0.9, z], 0.05, 0.05), 'chasis'));
    P(pinta(aleta(zt[0], 0.5, 0.56, 0.018, 0.1, 1.05, 0.56, s * (W / 2 - 0.32), 6), 'negro'), pinta(aleta(zt[1], 0.5, 0.56, 0.018, PI - 1.05, PI - 0.1, 0.56, s * (W / 2 - 0.32), 6), 'negro'), pinta(bis(0.56, 0.1, 0.2, s * (W / 2 - 0.32), 0.97, (zt[0] + zt[1]) / 2, 0.02), 'negro'));
    P(pinta(bis(0.56, 0.52, 0.012, s * (W / 2 - 0.32), 0.52, zt[1] - 0.62, 0.004), 'goma'), pinta(bis(0.56, 0.04, 0.03, s * (W / 2 - 0.32), 0.78, zt[1] - 0.615, 0.008), 'acero'));
    P(pinta(bis(0.5, 0.1, 0.012, s * (W / 2 - 0.32), 0.32, zt[1] - 0.627, 0.003), 'chasis'));
    // larguero inferior de la caja con luces de gálibo
    P(pinta(bis(0.09, 0.16, bl, s * (W / 2 - 0.047), 1.09, bc, 0.012), 'verdeOsc'));
    for (const z of [-3.3, -1.2, 0.7]) P(pinta(bis(0.02, 0.045, 0.1, s * (W / 2 - 0.02), 0.985, z, 0.008), 'naranja'));
    // trasera: estribo de rejilla, pilotos agrupados en su caja y catadióptrico
    const xl = s * (W / 2 - 0.3), zl = B + 0.055;
    P(pinta(bis(0.56, 0.2, 0.09, xl, 0.76, zl + 0.025, 0.02), 'negro'), pinta(bis(0.1, 0.18, 0.4, s * 0.72, 0.74, B + 0.3, 0.006), 'chasis'), pinta(bis(0.1, 0.13, 0.03, xl - s * 0.205, 0.77, zl - 0.03, 0.014), 'lente'));
    K.tail.push(bis(0.145, 0.13, 0.03, xl + s * 0.045, 0.77, zl - 0.03, 0.014), bis(0.1, 0.13, 0.03, xl - s * 0.09, 0.77, zl - 0.03, 0.014)); K.inter.push(bis(0.11, 0.13, 0.03, xl + s * 0.185, 0.77, zl - 0.03, 0.014));
    P(pinta(bis(0.12, 0.05, 0.02, s * 1.05, 0.5, B + 0.02, 0.008), 'rojo'));
    for (const y of [1.45, 2.95]) P(pinta(bis(0.02, 0.05, 0.1, s * (W / 2 - 0.012), y, bz1 - 0.05, 0.008), 'naranja'));
  }
  P(pinta(bis(W - 0.1, 0.16, 0.14, 0, 0.5, B + 0.1, 0.02), 'chasis'), pinta(bis(0.66, 0.15, 0.02, 0, 0.5, B + 0.024, 0.006), 'negro'), pinta(bis(1.2, 0.05, 0.22, 0, 0.62, B + 0.2, 0.01), 'acero'), pinta(disco(0.05, 0.05, 0, 0.62, B + 0.32, 'z', 10), 'negro'));

  const lunas = cabina(W, F, K);

  // tolva: paredes con nervios, forro interior gastado, suelo y mamparo
  const zt0 = ARM_Z - 0.75, zt1 = ARM_Z + 0.75, xr = -W / 2 + 0.16;
  P(pinta(bis(0.06, 1.95, 1.5, W / 2 - 0.075, 1.98, ARM_Z, 0.01), 'verde'), pinta(bis(0.05, 1.75, 1.5, xr, 1.88, ARM_Z, 0.01), 'verde'), pinta(bis(W - 0.1, 2.0, 0.07, 0, 2.0, zt1 - 0.01, 0.01), 'verde'));
  P(pinta(bis(0.012, 1.4, 1.42, W / 2 - 0.115, 2.24, ARM_Z, 0.003), 'roce'), pinta(bis(0.012, 1.2, 1.42, xr + 0.034, 2.13, ARM_Z, 0.003), 'roce'), pinta(bis(W - 0.3, 1.4, 0.012, 0, 2.24, zt1 - 0.052, 0.003), 'roce'), pinta(bis(2.2, 0.1, 1.44, 0.045, 1.55, ARM_Z, 0.006), 'roce', { s: -1 }));
  P(pinta(bis(0.09, 0.07, 1.5, W / 2 - 0.075, 2.97, ARM_Z, 0.02), 'verdeOsc'), pinta(bis(0.09, 0.07, 1.5, xr, 2.76, ARM_Z, 0.02), 'roce', { s: -0.35 }), pinta(bis(W - 0.1, 0.07, 0.1, 0, 3.01, zt1 - 0.01, 0.02), 'verdeOsc'));
  for (const z of [zt0 + 0.12, ARM_Z, zt1 - 0.16]) P(pinta(bis(0.05, 1.8, 0.08, W / 2 - 0.03, 1.98, z, 0.012), 'verde'));
  P(pinta(bis(0.03, 0.5, 0.42, W / 2 - 0.045, 1.4, ARM_Z + 0.3, 0.01), 'verdeOsc'), pinta(bis(0.03, 0.04, 0.1, W / 2 - 0.02, 1.4, ARM_Z + 0.42, 0.008), 'acero'));
  // escalerilla de acceso a la tolva en el lado izquierdo
  for (const z of [ARM_Z - 0.52, ARM_Z - 0.16]) P(pinta(tubo([W / 2, 1.15, z], [W / 2, 2.85, z], 0.014), 'alu'));
  for (let i = 0; i < 6; i++) P(pinta(tubo([W / 2, 1.25 + i * 0.3, ARM_Z - 0.52], [W / 2, 1.25 + i * 0.3, ARM_Z - 0.16], 0.012, 6), 'alu'));
  // boca de la prensa en el frente de la caja
  P(pinta(bis(W - 0.36, 0.86, 0.02, 0, 2.03, bz1 + 0.008, 0.004), 'hondo'), pinta(bis(W - 0.5, 0.7, 0.03, 0, 1.96, bz1 + 0.018, 0.02), 'roce', { s: -0.8 }), pinta(bis(W - 0.3, 0.08, 0.06, 0, 2.5, bz1 + 0.03, 0.014), 'amarillo'));

  // caja: chapa rotulada, cercos en los extremos, interior y accesorios del techo
  const cerco = (z, d, hueco) => { const S = redondo(new THREE.Shape(), -W / 2, 1.0, W / 2, 3.4, 0.17); if (hueco) S.holes.push(redondo(new THREE.Path(), -1.06, 1.2, 1.06, 3.2, 0.05)); return extr(S, d - 0.024, 0.012, 3).translate(0, 0, z + 0.012); };
  P(pinta(cerco(bz0, 0.16, true), 'verde'), pinta(cerco(bz1 - 0.12, 0.12, false), 'verde'), pinta(bis(W - 0.2, 0.08, bl - 0.1, 0, 1.06, bc, 0.006), 'chasis'));
  P(pinta(reves(bis(2.12, 2.0, 1.2, 0, 2.2, bz0 + 0.63, 0.001)), 'roce', { s: -0.9 }), pinta(bis(2.04, 1.9, 0.06, 0, 2.2, bz0 + 1.1, 0.02), 'acero', { s: -0.5 }));
  for (const x of [-0.6, 0, 0.6]) P(pinta(bis(0.08, 1.8, 0.06, x, 2.2, bz0 + 1.05, 0.012), 'acero', { s: -0.5 }));
  for (const s of [-1, 1]) {
    P(pinta(bis(0.05, 0.05, bl - 0.25, s * 0.86, 3.41, bc, 0.012), 'blanco'));
    P(pinta(bis(0.08, 0.2, 0.18, s * 1.19, HB + CIL.a[0], bz0 + CIL.a[1] + 0.03, 0.03), 'verdeOsc'), pinta(disco(0.03, 0.14, s * 1.19, HB + CIL.a[0], bz0 + CIL.a[1], 'x', 10), 'acero'));
    P(pinta(bis(0.03, 0.85, 2.53, s * (W / 2 - 0.0165), 2.71, (bz0 + 0.14 + bz1 - 0.1) / 2 - (bl - 0.24) * 0.1, 0.0085), 'blanco'));
    // faros de trabajo hacia el brazo y hacia atrás
    P(pinta(bis(0.13, 0.09, 0.07, s * 0.9, 3.45, bz0 + 0.1, 0.02), 'negro'), pinta(bis(0.11, 0.07, 0.01, s * 0.9, 3.45, bz0 + 0.062, 0.003), 'lente'));
  }
  P(pinta(bis(0.8, 0.06, 0.62, 0, 3.43, bc + 0.9, 0.02), 'blanco'), pinta(tubo([-0.25, 3.47, bc + 0.66], [0.25, 3.47, bc + 0.66], 0.012), 'acero'), pinta(disco(0.115, 0.05, 0, 3.415, bz0 + 0.2, 'y'), 'negro'), pinta(bis(0.1, 0.09, 0.09, 0, 3.44, bz0 + 0.02, 0.02), 'negro'));
  for (const x of [-0.18, -0.24, -0.3]) P(pinta(tubo([x, 3.415, bz0 + 0.1], [x, 3.415, bz1 - 0.02], 0.013, 5), 'goma')); // latiguillos hidráulicos
  add(caja(W, bz0, bz1), rotulo);
  for (const s of [-1, 1]) {
    K.chev.push(new THREE.PlaneGeometry(bl - 0.3, 0.12).rotateY(s * PI / 2).translate(s * (W / 2 + 0.0015), 1.09, bc));
    K.peg.push(pega('cintaA', bl - 0.34, 0.045, s * (W / 2 + 0.002), 3.17, bc, s * PI / 2), pega('chorro', bl - 0.4, 0.55, s * (W / 2 - 0.0435), 2.9, bc, s * PI / 2));
    K.peg.push(pega('matr', 0.52, 0.11, 0, 0.5, s > 0 ? F + 0.0395 : B + 0.012, s > 0 ? 0 : PI));
  }
  K.peg.push(pega('mano', 0.2, 0.2, xr - 0.0265, 2.5, ARM_Z - 0.16, -PI / 2), pega('mano', 0.16, 0.16, W / 2 - 0.028, 1.52, ARM_Z + 0.3, PI / 2), pega('chorro', 1.4, 0.7, xr - 0.026, 2.36, ARM_Z, -PI / 2), pega('num', 0.6, 0.38, 0, 3.1165, F - 1.25, PI, -PI / 2));

  // guías del elevador: perfiles en U, cilindro central y travesaños
  for (const d of [-0.35, 0.35]) { P(pinta(bis(0.02, 2.68, 0.13, -W / 2 + 0.1, 1.94, ARM_Z + d, 0.004), 'acero')); for (const e of [-0.06, 0.06]) P(pinta(bis(0.11, 2.68, 0.016, -W / 2 + 0.056, 1.94, ARM_Z + d + e, 0.004), 'acero')); }
  for (const y of [0.66, 3.24]) P(pinta(bis(0.12, 0.1, 0.84, -W / 2 + 0.07, y, ARM_Z, 0.015), 'amarillo'));
  P(pinta(viga([-W / 2 + 0.08, 0.72, ARM_Z - 0.35], [-0.42, 0.72, ARM_Z - 0.35], 0.09, 0.09), 'chasis'), pinta(viga([-W / 2 + 0.08, 0.72, ARM_Z + 0.35], [-0.42, 0.72, ARM_Z + 0.35], 0.09, 0.09), 'chasis'));
  P(pinta(tubo([-W / 2 + 0.07, 0.7, ARM_Z], [-W / 2 + 0.07, 2.0, ARM_Z], 0.045, 10), 'negro'), pinta(tubo([-W / 2 + 0.07, 2.0, ARM_Z], [-W / 2 + 0.07, 3.2, ARM_Z], 0.024, 8), 'cromo'));

  // portón articulado arriba, con sus dos cilindros
  const gate = new THREE.Group(); gate.position.set(0, HB, bz0); g.add(gate); const Q = cesta(); porton(W, HB, Q);
  add(funde(Q.pint), pintura, gate); add(mergeGeometries(Q.chev), chev, gate, false); add(funde(Q.peg), pegat, gate, false); add(funde(Q.tail), tail, gate, false);
  const cil = new THREE.Group(); cil.position.set(0, HB + CIL.a[0], bz0 + CIL.a[1]); g.add(cil);
  add(funde([-1, 1].flatMap(s => [pinta(tubo([s * 1.19, 0, 0], [s * 1.19, CIL.l, 0], 0.036, 10, false), 'negro', { h: 2 }), pinta(disco(0.042, 0.05, s * 1.19, CIL.l, 0, 'y', 10), 'acero', { h: 2 })])), pintura, cil);
  const vast = add(funde([-1, 1].map(s => pinta(tubo([s * 1.19, -0.94, 0], [s * 1.19, 0, 0], 0.021, 8), 'cromo', { h: 2 }))), pintura, cil);

  add(funde(K.pint), pintura); add(funde(K.peg), pegat, g, false); add(mergeGeometries(K.chev), chev, g, false); add(lunas, glass, g, false);
  add(mergeGeometries(K.head.map(q => { q = q.index ? q.toNonIndexed() : q; if (q.attributes.uv) q.deleteAttribute('uv'); return q; })), head, g, false); add(funde(K.tail), tail, g, false); add(funde(K.inter), inter, g, false);
  add(mergeGeometries([[-0.75, F - 1.0, 3.15], [0.75, F - 1.0, 3.15], [0, bz0 + 0.2, 3.44]].map(([x, z, y]) => new THREE.LatheGeometry([[0.095, 0], [0.09, 0.12], [0.07, 0.155], [0, 0.17]].map(p => new THREE.Vector2(...p)), 14).translate(x, y, z))), amber, g, false);
  const flash = new THREE.PointLight(0xffa030, 0, 26, 1.6); flash.position.set(-0.9, 3.7, F - 1); g.add(flash);

  // brazo elevador: carro que sube por las guías, viga telescópica y pinza que sigue al contenedor
  const f = { h: 1.9 };
  const carro = add(funde([pinta(bis(0.03, 0.44, 0.8, 0, 0, 0, 0.01), 'amarillo', f), pinta(bis(0.05, 0.08, 0.6, 0.02, 0.17, 0, 0.01), 'amarillo', f), pinta(bis(0.05, 0.08, 0.6, 0.02, -0.17, 0, 0.01), 'amarillo', f), ...[-0.35, 0.35].flatMap(z => [-0.15, 0.15].map(y => pinta(disco(0.05, 0.05, 0.035, y, z, 'x', 10), 'roce', f)))]), pintura);
  // tres tramos en unidades de largo: la viga se estira con scale.x (0 en el carro, −1 en la pinza)
  const beam = add(funde([pinta(bis(0.42, 0.17, 0.36, -0.21, 0, 0, 0.012), 'amarillo', f), pinta(bis(0.36, 0.13, 0.29, -0.58, 0, 0, 0.01), 'amarillo', f), pinta(bis(0.25, 0.095, 0.22, -0.875, 0, 0, 0.008), 'acero', f), pinta(bis(0.014, 0.2, 0.39, -0.42, 0, 0, 0.004), 'chasis', f), pinta(bis(0.012, 0.155, 0.32, -0.76, 0, 0, 0.004), 'chasis', f), pinta(tubo([0, 0.115, 0.08], [-0.42, 0.115, 0.08], 0.022, 6), 'negro', f), pinta(tubo([-0.42, 0.115, 0.08], [-0.76, 0.115, 0.08], 0.012, 6), 'cromo', f)]), pintura);
  const grip = new THREE.Group(), dp = BIN.w / 2 + 0.055, pz = BIN.l / 2 + 0.078; g.add(grip);
  add(funde([pinta(bis(0.055, 0.2, 2 * pz + 0.1, dp, 0, 0, 0.012), 'amarillo', f), pinta(bis(0.045, 0.3, 0.5, dp, 0, 0, 0.012), 'amarillo', f), ...[-1, 1].map(s => pinta(disco(0.034, 0.27, dp, 0, s * pz, 'y', 10), 'acero', f)), ...[-0.55, 0.55].map(z => pinta(bis(0.03, 0.14, 0.24, dp - 0.035, 0, z, 0.01), 'goma', f))]), pintura, grip);
  add(pega('brazo', 0.44, 0.113, dp - 0.0235, 0.01, 0, -PI / 2, 0, 1.9), pegat, grip, false);
  const fingers = [-1, 1].map(s => { const m = add(funde([pinta(bis(0.96, 0.15, 0.045, -0.48, 0, 0, 0.012), 'amarillo', f), pinta(bis(0.62, 0.12, 0.04, -0.56, 0, -s * 0.04, 0.012), 'goma', f), pinta(bis(0.7, 0.03, 0.075, -0.36, 0.055, s * 0.02, 0.008), 'amarillo', f)]), pintura, grip); m.position.set(dp, 0, s * pz); return m; });

  // seis ruedas: eje directriz delante, doble eje detrás con gemelas
  const R = 0.5, wd = rueda(R, false), wt = rueda(R, true), wheels = [];
  const zu = Math.min(zt[0], zt[1]); // el último eje es direccional
  for (const [z, front] of [[zd, true], [zt[0], false], [zt[1], false]]) for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * (W / 2 - 0.2), R, z);
    const spin = new THREE.Group(); pivot.add(spin); add(front ? wd : wt, pintura, spin).rotation.y = s < 0 ? PI : 0;
    g.add(pivot); wheels.push({ pivot, spin, front, trasera: !front && z === zu });
  }
  const sh = sombraSuelo(W, L); g.add(sh);

  g.userData = { wheels, head, tail, R, spec, shadow: sh, ...mandos({ W, dp, grip, fingers, carro, beam, gate, cil, vast, amber, inter, flash }) };
  return g;
}

// ---------------------------------------------------------------- contenedores
export const FRACTIONS = {
  resto: { name: 'resto', body: '#4d5a55', lid: '#59646a', kg: 420 },
  envases: { name: 'envases', body: '#f0b90b', lid: '#f7cd3a', kg: 160 },
  papel: { name: 'papel y cartón', body: '#1f62b5', lid: '#3b80d6', kg: 230 },
  vidrio: { name: 'vidrio', body: '#1e8748', lid: '#33a860', kg: 520 },
};
const LABEL = {
  resto: ['RESTO', 'Bolsa cerrada, dentro del contenedor', 'No: vidrio, papel, envases ni escombros'], envases: ['ENVASES', 'Plásticos, latas y briks', 'No: juguetes, vidrio ni papel'],
  papel: ['PAPEL', 'Papel y cartón plegado', 'No: briks ni papel sucio'], vidrio: ['VIDRIO', 'Botellas, tarros y frascos sin tapa', 'No: cristales, espejos ni cerámica'],
};
const cache = {}; let binM = null;
function etiqueta(kind, col) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 512; const x = c.getContext('2d'), [a, b, d] = LABEL[kind];
  const t = (s, px, py, f, k, al = 'left', max = 540) => { x.font = `${f} ${ARIAL}`; x.fillStyle = k; x.textAlign = al; x.fillText(s, px, py, max); };
  x.fillStyle = '#e4e5df'; x.fillRect(0, 0, 768, 512); x.fillStyle = col; x.fillRect(0, 0, 768, 206); t(a, 384, 160, `900 ${a.length > 6 ? 150 : 166}px`, kind === 'envases' ? '#1b2428' : '#f2f3ee', 'center', 700);
  t(b, 206, 296, '700 38px', '#1b2428'); t(d, 206, 350, '500 30px', '#4a5257'); x.fillStyle = '#c9cbc4'; x.fillRect(30, 440, 708, 3); t(`Servicio municipal de recogida · C-0${412 + Object.keys(LABEL).indexOf(kind) * 37}`, 30, 484, '500 28px', '#4a5257');
  // pictograma
  x.fillStyle = col; x.fillRect(30, 236, 150, 176); x.fillStyle = x.strokeStyle = '#f2f3ee'; x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath();
  if (kind === 'vidrio') { x.moveTo(94, 256); x.lineTo(116, 256); x.lineTo(116, 300); x.quadraticCurveTo(136, 318, 136, 344); x.lineTo(136, 394); x.lineTo(74, 394); x.lineTo(74, 344); x.quadraticCurveTo(74, 318, 94, 300); x.fill(); }
  else if (kind === 'papel') { x.strokeRect(68, 258, 74, 130); for (let i = 0; i < 4; i++) { x.moveTo(84, 284 + i * 24); x.lineTo(126, 284 + i * 24); } x.stroke(); }
  else if (kind === 'envases') { x.moveTo(66, 300); x.lineTo(84, 262); x.lineTo(126, 262); x.lineTo(144, 300); x.lineTo(144, 392); x.lineTo(66, 392); x.closePath(); x.moveTo(66, 300); x.lineTo(144, 300); x.stroke(); }
  else { x.moveTo(92, 288); x.quadraticCurveTo(40, 330, 62, 388); x.lineTo(148, 388); x.quadraticCurveTo(170, 330, 118, 288); x.fill(); x.fillRect(90, 256, 30, 24); }
  x.strokeStyle = 'rgba(60,54,44,.35)'; x.lineWidth = 2; for (let i = 0; i < 14; i++) { const p = (i * 197) % 700, q = (i * 331) % 480; x.beginPath(); x.moveTo(p, q); x.lineTo(p + 30 + i * 6, q + (i % 5) * 6 - 10); x.stroke(); }
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; return m;
}
const BY = 1.27; // altura de la boca y de la bisagra
function cuba(body) {
  // contorno con nervios: en los costados anchos dejan libre el hueco de la pegatina
  const hx = BIN.w / 2 - 0.022, hz = BIN.l / 2 - 0.022, r = 0.1, nerv = (cs) => cs.flatMap(c => [[c - 0.05, 0], [c - 0.034, 1], [c + 0.034, 1], [c + 0.05, 0]]), P = [];
  const esq = (sx, sz, a0) => { for (let i = 0; i <= 3; i++) { const a = a0 + i / 3 * PI / 2, c = Math.cos(a), s = Math.sin(a); P.push([sx * (hx - r) + c * r, sz * (hz - r) + s * r, c, s, 0]); } };
  const cx = nerv([-0.65, 0.65]), cz = nerv([-0.28, 0.28]);
  cx.forEach(([t, n]) => P.push([hx, t, 1, 0, n])); esq(1, 1, 0); cz.slice().reverse().forEach(([t, n]) => P.push([t, hz, 0, 1, n])); esq(-1, 1, PI / 2);
  cx.slice().reverse().forEach(([t, n]) => P.push([-hx, t, -1, 0, n])); esq(-1, -1, PI); cz.forEach(([t, n]) => P.push([t, -hz, 0, -1, n])); esq(1, -1, PI * 1.5);
  const k = (y) => 0.86 + 0.14 * Math.min(1, (y - 0.12) / 1.1), fila = ([y, n, e]) => P.map(([x, z, nx, nz, q]) => { const o = q * n * 0.02 + e; return [x * k(y) + nx * o, y, z * k(y) + nz * o]; });
  const fuera = manto([[0.12, 0, -0.04], [0.17, 0, 0], [0.24, 1, 0], [1.0, 1, 0], [1.05, 0, 0], [1.07, 0, 0.02], [1.15, 0, 0.02], [1.165, 0, 0.002], [1.23, 0, 0.03], [BY, 0, 0.03], [BY, 0, -0.045]].map(fila), true, 0.5);
  const dentro = manto([[BY, 0, -0.045], [0.24, 0, -0.045]].map(fila), true, 0.9), suelo = (y, s) => { const g = new THREE.PlaneGeometry(BIN.w * 0.8, BIN.l * 0.82).rotateX(s * PI / 2); return g.translate(0, y, 0); };
  const l = [pinta(fuera, [body, 0.5, 0, 1]), pinta(dentro, [body, 0.75, 0, -0.75]), pinta(suelo(0.121, 1), 'negro'), pinta(suelo(0.26, -1), 'negro', { s: -0.9 })];
  // patas, zócalo del pedal en el lado de la acera y pasadores de los costados
  for (const x of [-0.38, 0.38]) for (const z of [-0.62, 0.62]) l.push(pinta(bis(0.2, 0.14, 0.2, x, 0.07, z, 0.02), 'negro'));
  l.push(pinta(tubo([-0.67, 0.27, -0.55], [-0.67, 0.27, 0.55], 0.02, 8, false), 'acero', { s: -0.5 })); for (const z of [-0.5, 0.5]) l.push(pinta(viga([-0.67, 0.27, z], [-0.5, 0.33, z], 0.03, 0.03), 'acero', { s: -0.5 }));
  for (const s of [-1, 1]) { l.push(pinta(bis(0.34, 0.07, 0.03, 0, 1.11, s * 0.905, 0.01), 'negro'), pinta(bis(0.03, 0.05, 0.36, s * 0.645, 1.11, 0.62, 0.01), [body, 0.5, 0, 1])); }
  return funde(l);
}
function tapa(kind, col) {
  // sección en (x, y) desde la bisagra; las dos vertientes llevan las bocas
  const T = [[-0.012, -0.03], [-0.012, 0.09], [0.012, 0.125], [0.29, 0.32], [0.4, 0.37], [0.66, 0.4], [0.92, 0.37], [1.03, 0.32], [1.308, 0.125], [1.332, 0.09], [1.332, -0.03]], o = { dy: BY }, cx = 0.66;
  const anillo = (z, e) => T.map(([x, y]) => [cx + (x - cx) * (1 + e / 0.66), y < 0 ? y : y + e, z]), R = [[-0.945, -0.05], [-0.925, 0]];
  const nz = kind === 'vidrio' ? [-0.31, 0.31] : kind === 'envases' ? [0] : []; for (const c of [-0.78, ...nz, 0.78]) R.push([c - 0.045, 0], [c - 0.033, 0.014], [c + 0.033, 0.014], [c + 0.045, 0]);
  R.push([0.925, 0], [0.945, -0.05]);
  const S = new THREE.Shape(anillo(0, -0.05).map(p => new THREE.Vector2(p[0], p[1]))), ac = [col, 0.42, 0, 1];
  const l = [pinta(manto(R.map(q => anillo(...q)), false, 0.75), ac, o), pinta(new THREE.ShapeGeometry(S).translate(0, 0, 0.945), ac, o), pinta(new THREE.ShapeGeometry(S).rotateY(PI).translate(2 * cx, 0, -0.945), ac, o)];
  // cara interior, que se ve al volcar
  const D = new THREE.Shape(anillo(0, -0.025).map(p => new THREE.Vector2(p[0], p[1]))), dentro = [reves(manto([anillo(-0.92, -0.025), anillo(0.92, -0.025)], false, 0.9)), reves(new THREE.ShapeGeometry(D).translate(0, 0, 0.92)), reves(new THREE.ShapeGeometry(D).rotateY(PI).translate(2 * cx, 0, -0.92))];
  l.push(dentro.map(q => pinta(q, [col, 0.8, 0, -0.6], o)));
  // bocas: cada pieza se dibuja tumbada sobre la vertiente (u a lo largo, v hacia arriba, n hacia fuera)
  const ang = Math.atan2(0.195, 0.278), pon = (g, s, ac2, v = 0) => { g.translate(0, 0.17 + v, 0).rotateY(s * PI / 2).applyMatrix4(new THREE.Matrix4().makeRotationZ(s * (PI / 2 - ang))); return pinta(g.translate(cx + s * 0.648, 0.125, 0), ac2, { ...o, s: 0.6 }); };
  const boca = (g, e) => g.translate(0, 0, e);
  for (const s of [-1, 1]) {
    if (kind === 'papel') { const M = redondo(new THREE.Shape(), -0.62, -0.085, 0.62, 0.085, 0.03); M.holes.push(redondo(new THREE.Path(), -0.575, -0.05, 0.575, 0.05, 0.02)); l.push(pon(extr(M, 0.03, 0, 2), s, 'negro'), pon(boca(new THREE.PlaneGeometry(1.17, 0.11), 0.008), s, 'hondo'), pon(bis(1.26, 0.02, 0.09, 0, 0.09, 0.04, 0.008), s, ac)); }
    else if (kind === 'resto') l.push(pon(extr(redondo(new THREE.Shape(), -0.6, -0.13, 0.6, 0.13, 0.05), 0.022, 0.008, 3), s, ac), pon(tubo([-0.4, -0.09, 0.055], [0.4, -0.09, 0.055], 0.013, 6), s, 'negro'), ...[-0.4, 0, 0.4].map(q => pon(bis(0.03, 0.03, 0.05, q, -0.09, 0.035, 0.006), s, 'negro')));
    else for (const q of kind === 'vidrio' ? [-0.55, 0, 0.55] : [-0.42, 0.42]) { const r = kind === 'vidrio' ? 0.105 : 0.135;
      l.push(pon(new THREE.LatheGeometry([[r + 0.024, 0], [r, 0.034], [r - 0.028, 0.03], [r - 0.028, 0.006]].map(p => new THREE.Vector2(...p)), 11).rotateX(PI / 2).translate(q, 0, 0), s, 'negro'), pon(new THREE.CircleGeometry(r - 0.02, 12).translate(q, 0, 0.01), s, 'hondo')); }
  }
  // charnelas y asidero
  for (const z of [-0.6, 0.6]) l.push(pinta(tubo([-0.018, -0.005, z - 0.1], [-0.018, -0.005, z + 0.1], 0.024, 7, false), 'negro', o));
  l.push(pinta(bis(0.03, 0.03, 0.5, 1.345, 0.02, 0, 0.01), 'negro', o));
  return funde(l);
}
function binParts(kind) {
  if (cache[kind]) return cache[kind];
  // plástico al sol: algo más apagado que el color de la aplicación
  const f = FRACTIONS[kind], mate = (c, l) => `#${new THREE.Color(c).offsetHSL(0, -0.12, l).getHexString()}`; binM ||= piel({ grano: 0.32, relieve: 0.22, escala: 0.4 });
  const inc = Math.atan(0.14 * (BIN.w / 2 - 0.022) / 1.1), y = 0.66, xl = (BIN.w / 2 - 0.022) * (0.86 + 0.14 * (y - 0.12) / 1.1) + 0.004;
  const lab = funde([-1, 1].map(s => pinta(new THREE.PlaneGeometry(0.96, 0.64).rotateX(inc).rotateY(s * PI / 2).translate(s * xl, y, 0), ['#ffffff', 0.45, 0, 0.75], { uv: true })));
  return cache[kind] = { body: cuba(mate(f.body, -0.03)), lid: tapa(kind, mate(f.lid, -0.03)), lab, labM: piel({ map: etiqueta(kind, mate(f.body, -0.02)), relieve: 0.05 }) };
}
function contenedorReserva(kind) {
  const P = binParts(kind), g = new THREE.Group(), hinge = new THREE.Group(); hinge.position.set(-BIN.w / 2 - 0.01, BY, 0);
  const b = new THREE.Mesh(P.body, binM), l = new THREE.Mesh(P.lid, binM), e = new THREE.Mesh(P.lab, P.labM);
  for (const m of [b, l, e]) m.receiveShadow = true; b.castShadow = l.castShadow = true;
  hinge.add(l); g.add(b, hinge, e); g.userData = { kind, hinge, full: true };
  return g;
}

// ================================================================ modelos de Blender
// camion.glb y contenedor.glb llevan el color, el relieve y el desgaste horneados en su atlas. Aquí se añaden el grano fino,
// la lluvia, los cristales, las luces y los rótulos, que se dibujan en un lienzo para que se lean de cerca.
let modelos = null, carga = null; const espera = [];

// grano a escala de milímetros sobre el atlas, y brillo cuando llueve; rot: rótulo, con su propia mugre; tinte: color de la fracción
function pule(m, { rot = false, tinte = null, grano = 0.16, librea = false } = {}) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet; sh.uniforms.uWet = G.uWet; if (tinte) sh.uniforms.uTin = { value: tinte }; if (librea) Object.assign(sh.uniforms, uLib);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP; varying vec3 vON; ${DETAIL_GLSL} uniform mat3 normalMatrix; uniform float uWet; ${tinte ? 'uniform vec3 uTin;' : ''} ${librea ? 'uniform float uLib; uniform vec3 uPin, uBan, uBra, uBajo;' : ''} vec3 gD; float gP;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 oa = abs(vON); int ax = oa.y > max(oa.x, oa.z) ? 1 : (oa.x > oa.z ? 0 : 2); vec2 ouv = ax == 1 ? vOP.xz : (ax == 0 ? vec2(vOP.z, -vOP.y) : vec2(vOP.x, -vOP.y));
      gD = det(ouv*2.3, ${CAPA.enlucido.toFixed(1)}); gP = 0.0;
      ${tinte ? 'diffuseColor.rgb *= mix(vec3(1.0), uTin, texture2D(roughnessMap, vRoughnessMapUv).b);' : ''}
      ${librea ? LIB_GLSL : ''}
      ${rot ? `float gm = det(ouv*0.43 + 0.3, ${CAPA.hormigon.toFixed(1)}).z, gc = det(vec2(ouv.x*1.3, ouv.y*0.06), ${CAPA.hormigon.toFixed(1)}).z;
      gP = clamp(0.1 + (1.0 - gm)*0.9 + 1.3*max(0.96 - gc, 0.0), 0.04, 0.6); diffuseColor.rgb = mix(diffuseColor.rgb*0.9, vec3(0.11, 0.095, 0.07), gP);` : ''}
      diffuseColor.rgb *= mix(1.0, gD.z, ${grano.toFixed(2)})*(1.0 - 0.16*uWet);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp((roughnessFactor + (1.0 - gD.z)*0.14 + gP*0.5)*(1.0 - 0.45*uWet), 0.045, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dq = ax == 1 ? vec3(gD.x, 0.0, gD.y) : (ax == 0 ? vec3(0.0, -gD.y, gD.x) : vec3(gD.x, -gD.y, 0.0)); normal = normalize(normal + normalMatrix*dq*0.045);`);
  };
  const key = `pule${rot}|${!!tinte}|${grano}|${librea}`; m.customProgramCacheKey = () => key; return m;
}
// vidrio: la opacidad va por vértice (lunas tintadas, tulipas claras); el reflejo no se atenúa con ella y el polvo se ve a contraluz
function vidrio() {
  const m = std('#0a1210', 0.045, 0, { transparent: true, premultipliedAlpha: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOp; varying float vOp; varying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vOp = aOp;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vOp; varying vec3 vOP; ${DETAIL_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float pv = clamp((1.02 - det(vec2(vOP.x + vOP.z, vOP.y)*1.3, ${CAPA.hormigon.toFixed(1)}).z)*0.3 + 0.02, 0.0, 0.16)*vOp*1.6; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.27, 0.22), pv);`)
      .replace('#include <opaque_fragment>', `float kA = clamp(vOp + pv*0.6 + 0.9*pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 5.0), 0.0, 1.0);
      gl_FragColor = vec4(totalDiffuse*kA + totalSpecular, kA);`).replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'vidrio-camion'; return m;
}
// plástico de piloto: prismas en relieve que también modulan la luz
function lente(color, rough, emissive, fuerza, paso = 0.011) {
  const m = std(color, rough, 0, { emissive, emissiveIntensity: fuerza }); m.userData.own = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform mat3 normalMatrix; vec2 gQ;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ngQ = sin(vec2(vOP.x + vOP.z, vOP.y)*${(2 * PI / paso).toFixed(1)}); gQ *= 1.0 - smoothstep(0.25, 0.9, fwidth(vOP.y)*${(1 / paso).toFixed(1)}); diffuseColor.rgb *= 0.8 + 0.3*gQ.x*gQ.y;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + normalMatrix*vec3(gQ.x, gQ.y, 0.0)*0.22);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.85 + 0.45*gQ.x*gQ.y;');
  };
  m.customProgramCacheKey = () => 'lente' + paso; return m;
}

// Precarga los dos modelos. Conviene esperarla antes de crear el camión; si se llama tarde o falla, manda la geometría de reserva.
export function loadTruckModels() {
  return carga ||= (async () => {
    try {
      const [C, B] = await Promise.all([loadModel('camion'), loadModel('contenedor', { mat: { metalness: 0 } })]);
      pule(C.material, { librea: true }); B.material.metalnessMap = null;
      const con = (g, a) => { g = g.clone(); g.setAttribute('aOp', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(a), 1)); return g; }, geo = (M) => Object.fromEntries(Object.entries(M.parts).map(([k, o]) => [k, o.geometry]));
      const c = geo(C); c.vidrio = mergeGeometries([con(c.lunas, 0.42), con(c.tulipas, 0.1)]);
      modelos = { c, b: geo(B), mat: C.material, bin: B.material, vid: vidrio(), kinds: {} };
      for (const f of espera.splice(0)) f();
      return true;
    } catch (e) { console.warn('camión: se usa la geometría de reserva', e); espera.length = 0; return false; }
  })();
}

function montaCamion(g, spec, placa) {
  const M = modelos.c, L = spec.L, W = spec.W, F = L / 2, bz0 = -L / 2 + 0.75, HB = 3.35, dp = BIN.w / 2 + 0.055, pz = BIN.l / 2 + 0.078;
  const tex = atlas(placa, true); tex.flipY = false; tex.needsUpdate = true;
  const rot = pule(std('#ffffff', 0.4, 0, { map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { rot: true });
  const head = lente('#dfe3e4', 0.08, 0xfff6e0, 0.2, 0.02), tail = lente('#7a0c0a', 0.16, 0x8c0201, 0.3), amber = lente('#b45c06', 0.16, 0xff9a10, 0, 0.016), inter = lente('#b8560a', 0.16, 0xff8a10, 0);
  const add = (n, m = modelos.mat, padre = g, shadow = true) => { const o = new THREE.Mesh(M[n], m); o.castShadow = shadow; o.receiveShadow = true; padre.add(o); return o; };
  const grupo = (x, y, z, padre = g) => { const o = new THREE.Group(); o.position.set(x, y, z); padre.add(o); return o; };
  add('cuerpo'); add('rot_cuerpo', rot, g, false); add('vidrio', modelos.vid, g, false).renderOrder = 1; add('faros', head, g, false); add('pilotos', tail, g, false); add('intermitentes', inter, g, false); add('rotativos', amber);
  const gate = grupo(0, HB, bz0); add('porton', modelos.mat, gate); add('rot_porton', rot, gate, false); add('pilotos_p', tail, gate, false);
  const cil = grupo(0, HB + CIL.a[0], bz0 + CIL.a[1]); add('camisa', modelos.mat, cil); const vast = add('vastago', modelos.mat, cil);
  const flash = new THREE.PointLight(0xffa030, 0, 26, 1.6); flash.position.set(-0.9, 3.7, F - 1); g.add(flash);
  const carro = add('carro'), beam = add('viga'), grip = grupo(0, 0, 0); add('pinza', modelos.mat, grip); add('rot_pinza', rot, grip, false);
  const fingers = [-1, 1].map(s => { const m = add('dedo', modelos.mat, grip); m.position.set(dp, 0, s * pz); m.scale.z = s; return m; });
  const wheels = [], R = 0.5;
  for (const [z, front] of [[spec.wb / 2 + 0.55, true], [-spec.wb / 2 + 0.35, false], [-spec.wb / 2 - 0.75, false]]) for (const s of [-1, 1]) {
    const pivot = grupo(s * (W / 2 - 0.2), R, z), spin = grupo(0, 0, 0, pivot), r = add(front ? 'rueda_d' : 'rueda_t', modelos.mat, spin); r.rotation.y = s < 0 ? PI : 0;
    wheels.push({ pivot, spin, front, trasera: z === -spec.wb / 2 - 0.75 }); // el último eje es direccional
  }
  const sh = sombraSuelo(W, L); g.add(sh);
  Object.assign(g.userData, { wheels, head, tail, R, spec, shadow: sh, ...mandos({ W, dp, grip, fingers, carro, beam, gate, cil, vast, amber, inter, flash }) });
  return g;
}
export function buildTruckMesh(spec, opts = {}) {
  const placa = opts.plate || randomPlate();
  if (modelos) return montaCamion(new THREE.Group(), spec, placa);
  const g = camionReserva(spec, { ...opts, plate: placa }), viejos = [...g.children];
  espera.push(() => { const { arm } = g.userData; for (const o of viejos) { g.remove(o); o.traverse(q => q.geometry?.dispose()); } montaCamion(g, spec, placa); Object.assign(g.userData.arm, { working: arm.working, beacon: arm.beacon }); });
  loadTruckModels(); return g;
}

// ---------------------------------------------------------------- contenedores del modelo
const TIPOS = Object.keys(FRACTIONS), LB = [1536, 1024];
function rotulosBin() { // cuatro etiquetas de 640 × 420 y, a la derecha, franjas, un cartel arrancado, una firma y el número
  const c = document.createElement('canvas'); [c.width, c.height] = LB; const x = c.getContext('2d'), azar = (i) => { const v = Math.sin(i * 91.7 + 1.3) * 43758.5453; return v - Math.floor(v); };
  TIPOS.forEach((k, i) => x.drawImage(etiqueta(k, FRACTIONS[k].body).image, (i % 2) * 640, (i >> 1) * 420, 640, 420));
  x.save(); x.beginPath(); x.rect(1290, 0, 120, 480); x.clip(); x.fillStyle = '#e2e2dc'; x.fillRect(1290, 0, 120, 480); x.fillStyle = '#b01c16'; for (let i = -1; i < 6; i++) { x.beginPath(); x.moveTo(1290, i * 110); x.lineTo(1410, i * 110 + 120); x.lineTo(1410, i * 110 + 175); x.lineTo(1290, i * 110 + 55); x.fill(); } x.restore();
  x.fillStyle = '#d9d2bd'; x.fillRect(1296, 494, 218, 142); x.fillStyle = '#2b2b2b'; x.font = `900 40px ${ARIAL}`; x.fillText('SE ALQUILA', 1306, 540, 200); x.font = `700 24px ${ARIAL}`; x.fillText('piso cerca de la playa', 1306, 576, 200); for (let i = 0; i < 8; i++) x.fillRect(1300 + i * 27, 596, 2, 40);
  x.strokeStyle = 'rgba(20,22,26,.85)'; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(1310, 800); x.bezierCurveTo(1330, 640, 1380, 690, 1350, 790); x.bezierCurveTo(1390, 690, 1420, 700, 1400, 780); x.bezierCurveTo(1440, 720, 1470, 690, 1450, 760); x.quadraticCurveTo(1440, 820, 1510, 700); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(1320, 830); x.lineTo(1500, 812); x.stroke();
  x.fillStyle = '#e4e5df'; x.font = `900 66px ${ARIAL}`; x.fillText('C-0412', 1296, 930, 226);
  x.globalCompositeOperation = 'destination-out'; // roturas del cartel y arañazos
  for (let i = 0; i < 26; i++) { x.beginPath(); x.moveTo(1290 + azar(i) * 230, 640); x.lineTo(1290 + azar(i + 30) * 230, 640 - azar(i + 60) ** 2 * 130); x.lineTo(1290 + azar(i + 90) * 230, 640); x.fill(); }
  for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(0,0,0,${0.2 + azar(i) * 0.6})`; x.lineWidth = 0.6 + azar(i + 9) * 2; const a = azar(i + 100) * 1536, b = azar(i + 200) * 850; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (azar(i + 300) - 0.5) * 70, b + (azar(i + 400) - 0.5) * 30); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
}
function piezasBin(kind) {
  if (modelos.kinds[kind]) return modelos.kinds[kind];
  modelos.rotB ||= pule(std('#ffffff', 0.5, 0, { map: rotulosBin(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { rot: true });
  // plástico al sol: algo más apagado que el color de la aplicación; el atlas va en gris claro (0,8)
  const v = kind === 'vidrio', B = modelos.b, mat = (c, l) => { const m = modelos.bin.clone(); return pule(m, { tinte: new THREE.Color(c).offsetHSL(0, -0.1, l).multiplyScalar(1.25), grano: 0.22 }); }, f = FRACTIONS[kind];
  // la etiqueta de cada fracción es la misma con las coordenadas corridas; la firma solo sale en dos de las cuatro
  const e = (v ? B.rot_iglu : B.rot_cuba).clone(), u = e.attributes.uv = e.attributes.uv.clone(), i = TIPOS.indexOf(kind);
  for (let k = 0; k < u.count; k++) { const a = u.getX(k) * LB[0], b = u.getY(k) * LB[1]; if (a < 645) u.setXY(k, (a + (i % 2) * 640) / LB[0], (b + (i >> 1) * 420) / LB[1]); else if (b > 645 && b < 855 && i % 2) u.setXY(k, 0.999, 0.999); }
  return modelos.kinds[kind] = { cuba: v ? B.iglu : B.cuba, tapa: v ? B.iglu_tapa : B['tapa_' + kind], rot: e, mc: mat(f.body, -0.03), mt: mat(v ? f.body : f.lid, v ? -0.03 : -0.05), eje: v ? [-0.64, 0.98] : [-BIN.w / 2 - 0.01, BY] };
}
function montaContenedor(g, kind) {
  const P = piezasBin(kind), hinge = new THREE.Group(), [hx, hy] = P.eje; hinge.position.set(hx, hy, 0);
  const b = new THREE.Mesh(P.cuba, P.mc), l = new THREE.Mesh(P.tapa, P.mt), e = new THREE.Mesh(P.rot, modelos.rotB); l.position.set(-hx, -hy, 0);
  for (const m of [b, l, e]) m.receiveShadow = true; b.castShadow = l.castShadow = true;
  hinge.add(l); g.add(b, hinge, e); Object.assign(g.userData, { kind, hinge }); return g;
}
export function buildBin(kind) {
  if (modelos) { const g = montaContenedor(new THREE.Group(), kind); g.userData.full = true; return g; }
  const g = contenedorReserva(kind); espera.push(() => { const a = g.userData.hinge.rotation.z; g.clear(); montaContenedor(g, kind).userData.hinge.rotation.z = a; });
  loadTruckModels(); return g;
}
