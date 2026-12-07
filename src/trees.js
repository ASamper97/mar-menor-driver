// Árboles con follaje de verdad: copas hechas de tarjetas con textura de hojas (alfa recortado),
// normales "esféricas" para que la copa se ilumine como un volumen, núcleo oscuro para que no se vea
// a través, ramas, y palmeras con frondas de foliolos. Una textura atlas dibujada en canvas.
// Tipos: 0 árbol de alineación (ficus/morera), 1 palmera, 2 pino carrasco.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, mulberry } from './sky.js';

const AT = 1024;
// regiones del atlas en uv [u0, v0, u1, v1] (v hacia arriba)
const R_LEAF = [0, 0.5, 0.5, 1], R_NEEDLE = [0.5, 0.5, 1, 1], R_FROND = [0, 0.25, 1, 0.5], R_BARK = [0, 0, 0.5, 0.25], R_PALMBARK = [0.5, 0, 1, 0.25];

function drawAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = AT; const x = c.getContext('2d');
  const rnd = mulberry(91);
  const px = (r) => [r[0] * AT, (1 - r[3]) * AT, (r[2] - r[0]) * AT, (r[3] - r[1]) * AT];
  // hojas anchas: racimo denso con borde irregular
  {
    const [x0, y0, w, h] = px(R_LEAF);
    x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
    for (let i = 0; i < 1400; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * w * 0.46;
      const cx = x0 + w / 2 + Math.cos(a) * rr, cy = y0 + h / 2 + Math.sin(a) * rr * 0.92;
      const L = 7 + rnd() * 9, W = L * (0.42 + rnd() * 0.15), rot = rnd() * Math.PI * 2;
      const g = 70 + rnd() * 70, lit = (1 - rr / (w * 0.5)) * 0.25;
      x.fillStyle = `rgb(${Math.floor(g * (0.5 + lit))},${Math.floor(g * (0.88 + lit))},${Math.floor(g * (0.34 + lit * 0.5))})`;
      x.beginPath(); x.ellipse(cx, cy, L, W, rot, 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(20,40,10,0.35)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx - Math.cos(rot) * L, cy - Math.sin(rot) * L); x.lineTo(cx + Math.cos(rot) * L, cy + Math.sin(rot) * L); x.stroke();
    }
    x.restore();
  }
  // acículas de pino: mechones radiales
  {
    const [x0, y0, w, h] = px(R_NEEDLE);
    x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
    for (let t = 0; t < 70; t++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * w * 0.38;
      const cx = x0 + w / 2 + Math.cos(a) * rr, cy = y0 + h / 2 + Math.sin(a) * rr * 0.8;
      for (let i = 0; i < 40; i++) {
        const b = rnd() * Math.PI * 2, L = 14 + rnd() * 22, g = 60 + rnd() * 50;
        x.strokeStyle = `rgb(${Math.floor(g * 0.55)},${Math.floor(g * 0.95)},${Math.floor(g * 0.45)})`; x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(b) * L, cy + Math.sin(b) * L); x.stroke();
      }
    }
    x.restore();
  }
  // fronda de palmera: nervio central y foliolos (la fronda va a lo largo de u)
  {
    const [x0, y0, w, h] = px(R_FROND);
    x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
    const cy = y0 + h / 2;
    for (let i = 0; i < 150; i++) {
      const t = i / 150, px0 = x0 + 10 + t * (w - 20);
      const len = Math.sin(Math.min(1, t * 1.15) * Math.PI) * h * 0.47 + 6;
      for (const s of [-1, 1]) {
        const g = 75 + rnd() * 45;
        x.strokeStyle = `rgb(${Math.floor(g * 0.62)},${Math.floor(g * 0.98)},${Math.floor(g * 0.42)})`; x.lineWidth = 3.2;
        x.beginPath(); x.moveTo(px0, cy); x.quadraticCurveTo(px0 + len * 0.25, cy + s * len * 0.5, px0 + len * 0.55, cy + s * len); x.stroke();
      }
    }
    x.strokeStyle = '#8a8a50'; x.lineWidth = 5; x.beginPath(); x.moveTo(x0, cy); x.lineTo(x0 + w, cy); x.stroke();
    x.restore();
  }
  // corteza
  {
    const [x0, y0, w, h] = px(R_BARK);
    x.fillStyle = '#5e4a39'; x.fillRect(x0, y0, w, h);
    for (let i = 0; i < 900; i++) { const v = 60 + rnd() * 50; x.fillStyle = `rgba(${v},${v * 0.8},${v * 0.6},0.6)`; x.fillRect(x0 + rnd() * w, y0 + rnd() * h, 2 + rnd() * 3, 8 + rnd() * 30); }
    const [p0, q0, pw, ph] = px(R_PALMBARK);
    x.fillStyle = '#8a7356'; x.fillRect(p0, q0, pw, ph);
    // anillos/escamas de la palmera (a lo largo de v)
    for (let j = 0; j < 40; j++) { const yy = q0 + j / 40 * ph; x.fillStyle = 'rgba(60,45,30,0.55)'; x.fillRect(p0, yy, pw, 2.5); x.fillStyle = 'rgba(180,150,110,0.25)'; x.fillRect(p0, yy + 3, pw, 2); }
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(70,55,40,${0.2 + rnd() * 0.3})`; x.fillRect(p0 + rnd() * pw, q0 + rnd() * ph, 6 + rnd() * 10, 2); }
  }
  // parche blanco opaco para los núcleos de las copas (se tiñen con el color del vértice)
  x.fillStyle = '#ffffff'; x.fillRect(488, 1000, 24, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// tarjeta (quad) orientada, con uv de una región del atlas y normales hacia fuera desde un centro
function card(center, pos, size, rot, region, rnd, normalFrom) {
  const g = new THREE.PlaneGeometry(size, size);
  g.rotateZ(rnd() * Math.PI * 2);
  g.applyQuaternion(rot);
  g.translate(pos.x, pos.y, pos.z);
  const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, region[0] + uv.getX(i) * (region[2] - region[0]), region[1] + uv.getY(i) * (region[3] - region[1]));
    const v = new THREE.Vector3().fromBufferAttribute(p, i).sub(normalFrom).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function tint(g, col, k = 0) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(col);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function uvRegion(g, r, su = 1, sv = 1) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + ((uv.getX(i) * su) % 1) * (r[2] - r[0]), r[1] + ((uv.getY(i) * sv) % 1) * (r[3] - r[1]));
  return g;
}

function crown(center, rx, ry, n, size, region, rnd, color) {
  const parts = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    // repartidas sobre la superficie de un elipsoide, algo hacia dentro
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), k = 0.55 + rnd() * 0.45;
    const dir = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a));
    const pos = new THREE.Vector3(dir.x * rx * k, dir.y * ry * k, dir.z * rx * k).add(center);
    e.set((rnd() - 0.5) * 2.4, rnd() * Math.PI * 2, (rnd() - 0.5) * 2.4); q.setFromEuler(e);
    parts.push(tint(card(center, pos, size * (0.8 + rnd() * 0.4), q, region, rnd, center.clone().add(new THREE.Vector3(0, -ry * 0.4, 0))), new THREE.Color(color).multiplyScalar(0.85 + rnd() * 0.3)));
  }
  return parts;
}

export function makeTreeGeos() {
  const rnd = mulberry(5);
  const bark = (g) => tint(uvRegion(g, R_BARK, 2, 1), '#ffffff');
  // 0) árbol de alineación: tronco, tres ramas, copa de ~34 tarjetas y núcleo
  const broad = [];
  broad.push(bark(new THREE.CylinderGeometry(0.15, 0.24, 3.4, 8).translate(0, 1.7, 0)));
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.4, b = new THREE.CylinderGeometry(0.06, 0.11, 2.2, 6).translate(0, 1.1, 0);
    b.rotateZ(0.6); b.rotateY(a); b.translate(0, 3.1, 0); broad.push(bark(b));
  }
  const c0 = new THREE.Vector3(0, 4.9, 0);
  const core = new THREE.IcosahedronGeometry(1.25, 1); core.scale(1.1, 0.8, 1.1); core.translate(c0.x, c0.y, c0.z);
  { const uv = new Float32Array(core.attributes.position.count * 2).fill(0); core.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); uvRegion(core, [0.488, 0.006, 0.496, 0.016]); }
  broad.push(tint(core, '#26361c'));
  broad.push(...crown(c0, 2.4, 1.8, 34, 2.3, R_LEAF, rnd, '#ffffff'));
  const g0 = mergeGeometries(broad.map(clean));

  // 1) palmera: tronco curvado con anillos y ~16 frondas texturizadas
  const palm = [];
  const tr = new THREE.CylinderGeometry(0.17, 0.25, 9, 10, 14, true);
  const tp = tr.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i) + 4.5; const bend = (y / 9) ** 2 * 0.9; tp.setXYZ(i, tp.getX(i) + bend, y, tp.getZ(i)); }
  tr.computeVertexNormals();
  palm.push(tint(uvRegion(tr, R_PALMBARK, 1, 3), '#ffffff'));
  const top = new THREE.Vector3(0.9, 9, 0);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + rnd() * 0.3, droop = 0.3 + rnd() * 0.55 + (i % 2) * 0.15, L = 3.6 + rnd() * 1.0, W = 1.25;
    const segs = 8, P = [], UV = [], N = [];
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const pt = t => new THREE.Vector3(Math.cos(a) * L * t, Math.sin(t * Math.PI * 0.55) * 1.1 - t * t * L * droop, Math.sin(a) * L * t);
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs, p0 = pt(t0), p1 = pt(t1);
      // ligera forma de V (la fronda se pliega por el nervio)
      const up0 = new THREE.Vector3(0, 0.18 * W, 0), up1 = up0;
      const A = p0.clone().addScaledVector(side, W / 2).add(up0), B = p0.clone().addScaledVector(side, -W / 2).add(up0), C = p1.clone().addScaledVector(side, W / 2).add(up1), D = p1.clone().addScaledVector(side, -W / 2).add(up1);
      const M0 = p0, M1 = p1;
      const tri = (a1, b1, c1, ua, ub, uc) => { P.push(...a1.toArray(), ...b1.toArray(), ...c1.toArray()); UV.push(...ua, ...ub, ...uc); };
      const U = (t, v) => [R_FROND[0] + t * (R_FROND[2] - R_FROND[0]), R_FROND[1] + v * (R_FROND[3] - R_FROND[1])];
      tri(A, M0, C, U(t0, 1), U(t0, 0.5), U(t1, 1)); tri(M0, M1, C, U(t0, 0.5), U(t1, 0.5), U(t1, 1));
      tri(M0, B, M1, U(t0, 0.5), U(t0, 0), U(t1, 0.5)); tri(B, D, M1, U(t0, 0), U(t1, 0), U(t1, 0.5));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.translate(top.x, top.y, top.z);
    // normales hacia arriba y hacia fuera (copa luminosa)
    const n = new Float32Array(P.length); const pp = g.attributes.position;
    for (let k = 0; k < pp.count; k++) { const v = new THREE.Vector3(pp.getX(k) - top.x, 1.6, pp.getZ(k) - top.z).normalize(); n[k * 3] = v.x; n[k * 3 + 1] = v.y; n[k * 3 + 2] = v.z; }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    palm.push(tint(g, new THREE.Color('#ffffff').multiplyScalar(0.85 + rnd() * 0.25)));
  }
  const nut = new THREE.IcosahedronGeometry(0.55, 1); nut.translate(top.x, top.y - 0.25, top.z);
  { nut.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nut.attributes.position.count * 2), 2)); uvRegion(nut, [0.6, 0.1, 0.61, 0.11]); }
  palm.push(tint(nut, '#9a8460'));
  const g1 = mergeGeometries(palm.map(clean));

  // 2) pino carrasco: tronco inclinado, copa en parasol con tarjetas de acículas
  const pine = [];
  const pt = new THREE.CylinderGeometry(0.17, 0.32, 6.5, 8, 6);
  const pp = pt.attributes.position;
  for (let i = 0; i < pp.count; i++) { const y = pp.getY(i) + 3.25; pp.setXYZ(i, pp.getX(i) + Math.sin(y * 0.5) * 0.4, y, pp.getZ(i) + y * 0.08); }
  pt.computeVertexNormals(); pine.push(bark(pt));
  const pc = new THREE.Vector3(0.2, 7.1, 0.55);
  const pcore = new THREE.IcosahedronGeometry(1.6, 1); pcore.scale(1.7, 0.55, 1.7); pcore.translate(pc.x, pc.y, pc.z);
  { pcore.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pcore.attributes.position.count * 2), 2)); uvRegion(pcore, [0.488, 0.006, 0.496, 0.016]); }
  pine.push(tint(pcore, '#34452c'));
  pine.push(...crown(pc, 3.2, 1.1, 30, 2.4, R_NEEDLE, rnd, '#ffffff'));
  const g2 = mergeGeometries(pine.map(clean));
  return [g0, g1, g2];
}
function clean(g) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

export function treeMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: drawAtlas(), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.45 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.11;
          float sw = max(0., position.y-2.5)*0.014;
          float gust = 0.7 + 0.3*sin(uTime*0.37 + ph*0.2);
          transformed.x += sin(uTime*1.3+ph)*sw*gust*(1.0+0.35*sin(uTime*3.1+position.y*1.7+position.x));
          transformed.z += cos(uTime*1.1+ph)*sw*0.6*gust;
          transformed.y += sin(uTime*2.7+position.x*2.0+position.z*1.3)*sw*0.25;
        #endif`);
    // las tarjetas de hojas usan normales de volumen: no se invierten en la cara trasera
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      // luz que atraviesa las hojas (translucidez) a contraluz
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.05, 0.07, 0.02);`);
  };
  m.customProgramCacheKey = () => 'tree2';
  return m;
}
