// El suelo de la calle a ras de camión: rodadas, aceite, grietas y polvo junto al bordillo; tapas, imbornales, alcorques,
// baldosa podotáctil, parches, malas hierbas y hojas. Todo un trozo va en una sola malla que se funde sobre el suelo.
// Las piezas salen del atlas assets/tex/calle.webp (tools/calle.py). Su sitio exacto es una estimación: no hay un censo público de tapas.
import { enBlando } from './pueblos.js';
import * as THREE from 'three';
import { G } from './sky.js';
import { NOISE } from './materials.js';
import { DRIVABLE } from './data.js';
import { CURB, onSidewalk } from './sidewalks.js';

// celdas del atlas: [u0, v0, u1, v1] en dieciseisavos… de 1024 px, con el origen arriba
const cel = (i, j, w = 1, h = 1) => [i / 4 + 0.002, j / 4 + 0.002, (i + w) / 4 - 0.002, (j + h) / 4 - 0.002];
const Z = { tapa: cel(0, 0), arqueta: cel(1, 0), imbornal: cel(2, 0), agua: cel(3, 0), tierra: cel(0, 1), rejilla: cel(1, 1), botones: cel(2, 1), acanalada: cel(3, 1),
  parche: cel(0, 2), grietas: cel(1, 2), aceite: cel(2, 2), hojas: cel(3, 2), grieta: cel(0, 3, 2, 0.5), zanja: cel(0, 3.5, 2, 0.5), hierba: cel(2, 3), polvo: cel(3, 3) };
const h1 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

let _mat = null;
export function calleMaterial(aniso) {
  if (_mat) return _mat;
  const carga = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL(`../assets/tex/${n}`, import.meta.url).href); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, aniso); return t; };
  const m = new THREE.MeshStandardMaterial({ map: carga('calle.webp', true), normalMap: carga('calle_n.jpg'), normalScale: new THREE.Vector2(1, -1), transparent: true, depthWrite: false, roughness: 0.85,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, forceSinglePass: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = G.uWet; sh.uniforms.uNight = G.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; attribute vec2 aL; varying vec4 vC; varying vec2 vL; varying vec2 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aC; vL = aL; vP = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vC; varying vec2 vL; varying vec2 vP; uniform float uWet, uNight; ${NOISE}
      vec4 sobre(vec4 b, vec3 c, float a){ float t = a + b.a*(1.0 - a); return vec4((c*a + b.rgb*b.a*(1.0 - a))/max(t, 1e-4), t); }`)
      .replace('#include <map_fragment>', `
      if (vC.w > 0.5) {   // desgaste a lo largo de la calle: vC = metros desde el eje, medio ancho, metros recorridos, carriles
        vec4 o = vec4(0.03, 0.03, 0.03, 0.0); float lw = 2.0*vC.y/vC.w, p = mod(vC.x + vC.y, lw) - lw*0.5, borde = vC.y - abs(vC.x);
        float fw = fwidth(vC.x) + fwidth(vC.z)*0.3, n1 = vnoise(vP*0.35), n2 = vnoise(vP*2.7), n3 = vnoise(vP*13.0), cerca = 1.0 - smoothstep(0.02, 0.09, fw);
        float rod = exp(-pow((abs(p) - min(0.84, lw*0.3))/0.24, 2.0)), eje = exp(-pow(p/0.3, 2.0));
        o = sobre(o, vec3(0.19,0.183,0.17), rod*(0.1 + 0.2*n1)*(0.75 + 0.5*n2*cerca));                 // rodadas: árido pulido, más claro
        o = sobre(o, vec3(0.022,0.021,0.02), eje*(0.06 + 0.22*n1*n1)*(0.7 + 0.6*n2));                   // goteo de aceite entre rodadas
        o = sobre(o, vec3(0.2,0.165,0.12), smoothstep(0.8, 0.0, borde)*(0.06 + 0.24*n2)*(0.6 + 0.8*n3*cerca)); // tierra en la orilla
        // juntas de extendido y grietas: líneas de un par de centímetros con pulso, solo de cerca
        float j = abs(vC.x + (vnoise(vec2(vC.z*0.6, 1.0)) - 0.5)*0.12 + (vnoise(vec2(vC.z*7.0, 4.0)) - 0.5)*0.03 - vC.y*0.06);
        o = sobre(o, vec3(0.014), (1.0 - smoothstep(0.004, 0.012 + fw*1.2, j))*smoothstep(0.38, 0.6, vnoise(vec2(vC.z*0.07, 9.0 + vC.y)))*0.75*cerca);
        float k = floor(vC.z/7.0 + 0.5), tz = (hsh(vec2(k, vC.y)) - 0.5)*4.0, q = abs(vC.z - k*7.0 - tz + (vnoise(vec2(vC.x*0.9, k)) - 0.5)*0.9 + (vnoise(vec2(vC.x*6.0, k + 7.0)) - 0.5)*0.12);
        float lado = hsh(vec2(k, 3.0)); lado = lado < 0.35 ? 1.0 : lado < 0.7 ? step(0.0, vC.x) : 0.0;
        o = sobre(o, vec3(0.014), (1.0 - smoothstep(0.003, 0.010 + fw*1.2, q))*lado*(0.45 + 0.5*n2)*cerca);
        diffuseColor = vec4(o.rgb, o.a*vL.y);
      } else {
        vec4 tx = texture2D(map, vMapUv); diffuseColor = vec4(tx.rgb, tx.a*vL.y); if (diffuseColor.a < 0.01) discard;
        diffuseColor.rgb *= 0.86 + 0.28*vnoise(vP*0.9 + 3.0);
      }
      diffuseColor.rgb *= 1.0 - uWet*0.35;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vC.w > 0.5 ? 0.92 : texture2D(normalMap, vNormalMapUv).b, 0.35, uWet);')
      .replace('#include <normal_fragment_maps>', `if (vC.w < 0.5) {
      #include <normal_fragment_maps>
      }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0,0.66,0.34)*vL.x*vL.x*uNight*1.5;');
  };
  m.customProgramCacheKey = () => 'calle1';
  return _mat = m;
}

// c: { roads, trees, lamps, grid, bordes, cruces, cebras, plaza(x,z), T, x0, z0, size }
export function buildCalle(c) {
  const { roads, grid, T, x0, z0, size } = c, bordes = c.bordes || [], P = [], N = [], UV = [], C = [], LL = [], I = [];
  const dentro = (x, z) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size, acera = (x, z) => !!grid && onSidewalk(grid, x, z);
  const rej = (lista, xy, R) => { const m = new Map(); for (const o of lista) { const [x, z] = xy(o); for (let i = Math.floor((x - R) / 12); i <= Math.floor((x + R) / 12); i++) for (let j = Math.floor((z - R) / 12); j <= Math.floor((z + R) / 12); j++) { const k = i * 65536 + j, l = m.get(k); l ? l.push(o) : m.set(k, [o]); } } return (x, z) => m.get(Math.floor(x / 12) * 65536 + Math.floor(z / 12)) || []; };
  const farolas = rej(c.lamps, l => l, 11), cerca = rej(bordes, b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], 12);
  const luz = (x, z) => { let g = 0; for (const l of farolas(x, z)) { const r = Math.hypot(x - l[0], z - l[1]); if (r < 11) g += (1 - r / 11) * 0.78; } return Math.min(1, g); };
  // rectángulo centrado en (x,z): (tx,tz) su eje u, L y W sus medidas; up: sobre la acera
  const pieza = (cl, x, z, tx, tz, L, W, up, al = 1, lift = 0.07, partes = 1) => {
    const nx = -tz, nz = tx, g = luz(x, z), e = up ? CURB + 0.02 : lift, [u0, v0, u1, v1] = cl;
    for (let i = 0; i < partes; i++) {
      const a = i / partes, b = (i + 1) / partes, v = P.length / 3;
      for (const [s, t] of [[a, 0], [b, 0], [b, 1], [a, 1]]) { const px = x + tx * (s - 0.5) * L + nx * (t - 0.5) * W, pz = z + tz * (s - 0.5) * L + nz * (t - 0.5) * W;
        P.push(px, T.heightAt(px, pz) + e, pz); N.push(0, 1, 0); UV.push(u0 + (u1 - u0) * s, 1 - (v0 + (v1 - v0) * t)); C.push(0, 0, 0, 0); LL.push(g, al); }
      I.push(v, v + 2, v + 1, v, v + 3, v + 2);
    }
  };
  // el primer bordillo que corta la semirrecta (x,z)+(nx,nz)·s
  const bordillo = (x, z, nx, nz, max) => { let m = null, d = max;
    for (const b of bordes) { const ex = b[2] - b[0], ez = b[3] - b[1], k = nx * ez - nz * ex; if (Math.abs(k) < 1e-6) continue; const wx = b[0] - x, wz = b[1] - z, s = (wx * ez - wz * ex) / k, t = (wx * nz - wz * nx) / k; if (s > 0 && s < d && t >= 0 && t <= 1) { d = s; m = b; } }
    return m && { s: d, b: m }; };

  // 1. desgaste de las calzadas y piezas que van en ellas
  for (const r of roads) {
    if (!DRIVABLE.has(r.kind) || r.unpaved || r.bridge || r.tunnel || r.kind === 'track') continue;
    const w = r.width, H = w / 2 + 0.4, p = r.p, serv = r.kind === 'service', nl = Math.max(1, r.oneway ? Math.round(w / 3.4) : Math.max(w >= 5 ? 2 : 1, Math.round(w / 3.4))), viejo = h1(r.i, 5);
    let s0 = 0, ant = null;
    for (let q = 0; q < p.length / 2 - 1; q++) {
      const ax = p[q * 2], az = p[q * 2 + 1], dx = p[q * 2 + 2] - ax, dz = p[q * 2 + 3] - az, L = Math.hypot(dx, dz); if (L < 0.05) continue;
      const tx = dx / L, tz = dz / L, nx = -tz, nz = tx, n = Math.max(1, Math.ceil(L / 5));
      for (let i = q && ant ? 0 : 0; i <= n; i++) {
        const s = L * i / n, x = ax + tx * s, z = az + tz * s; if (!dentro(x, z)) { ant = null; continue; }
        const f = c.cruces(r, x, z) ? 0 : 1, g = luz(x, z), v = P.length / 3;
        for (const o of [-H, 0, H]) { const px = x + nx * o, pz = z + nz * o; P.push(px, T.heightAt(px, pz) + 0.045, pz); N.push(0, 1, 0); UV.push(0.6, 0.4); C.push(o, H, s0 + s, nl); LL.push(g, f); }
        if (ant !== null) for (const k of [0, 1]) I.push(ant + k, v + k + 1, v + k, ant + k, ant + k + 1, v + k + 1);
        ant = v;
      }
      if (!serv) for (let k = Math.ceil(s0 / 5.5); k * 5.5 < s0 + L; k++) {
        const s = k * 5.5 - s0, x = ax + tx * s, z = az + tz * s, a = h1(r.i, k), b = h1(k, r.i + 7), l = b * 2 - 1; if (!dentro(x, z) || c.cruces(r, x, z)) continue;
        const en = (o) => [x + nx * o, z + nz * o], [mx, mz] = en(l * w * 0.28);
        if (a < 0.13) pieza(Z.tapa, mx, mz, tx, tz, 0.86, 0.86, false, 1, 0.075);
        else if (a < 0.13 + viejo * 0.16) pieza(Z.grietas, mx, mz, tx, tz, 2.2 + b * 1.6, 1.8 + b, false, 0.85, 0.065);
        else if (a < 0.34) pieza(Z.parche, mx, mz, tx, tz, 1.4 + b * 2.6, 1 + h1(k, 3) * 1.2, false, 0.9, 0.062);
        else if (a < 0.42) pieza(Z.aceite, mx, mz, tx, tz, 1.3 + b, 1.1, false, 0.8, 0.065);
        else if (a < 0.42 + viejo * 0.24) pieza(Z.grieta, mx, mz, tx, tz, 6, 1.1, false, 0.9, 0.065, 2);
        else if (a > 0.955) { const [zx, zz] = en(l * 0.2 * w); pieza(Z.zanja, zx, zz, tx, tz, 7, 0.75, false, 0.95, 0.06, 2); }
      }
      s0 += L;
    }
  }

  // 2. junto a cada tramo de bordillo: polvo, hierbas, hojas, imbornales y registros de la acera
  bordes.forEach(([ax, az, bx, bz, nx, nz], i) => {
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.4) return;
    const tx = (bx - ax) / L, tz = (bz - az) / L, mx = (ax + bx) / 2, mz = (az + bz) / 2, h = h1(ax, az), h2 = h1(az, bx); if (!dentro(mx, mz)) return;
    // en la celda, la orilla del bordillo es v = 0: el eje u se elige para que el eje v salga hacia la calle
    const s = -tz * nx + tx * nz > 0 ? 1 : -1, ux = tx * s, uz = tz * s, W = 0.3 + 0.3 * h;
    pieza(Z.polvo, mx + nx * W / 2, mz + nz * W / 2, ux, uz, L, W, false, 0.5 + 0.5 * h2, 0.055);
    if (L < 1.6) return;
    if (h < 0.1) pieza(Z.hierba, mx + nx * 0.03, mz + nz * 0.03, ux, uz, 1.1, 0.75, false, 1, 0.06);
    if (h > 0.55 && h < 0.63) pieza(Z.hojas, mx + nx * 0.35, mz + nz * 0.35, ux, uz, 1.6, 0.9, false, 1, 0.07);
    if (h2 < 0.05) pieza(Z.imbornal, mx + nx * 0.22, mz + nz * 0.22, ux, uz, 0.8, 0.36, false, 1, 0.075);
    else if (h2 < 0.13) { const x = mx - nx * 0.95, z = mz - nz * 0.95; if (acera(x, z) && acera(x - nx * 0.4, z - nz * 0.4)) pieza(Z.arqueta, x, z, ux, uz, 0.66, 0.66, true); }
    else if (h2 < 0.32) { const x = mx - nx * 0.42, z = mz - nz * 0.42; if (acera(x, z)) pieza(Z.agua, x, z, ux, uz, 0.25, 0.25, true); }
  });

  // 3. alcorques: todo árbol que nace en acera o plaza
  for (const [x, z] of c.trees) {
    if (!dentro(x, z)) continue; const up = acera(x, z); if (!up && !c.plaza(x, z) || enBlando(x, z)) continue;
    let bd = 12, tx = 1, tz = 0; for (const b of cerca(x, z)) { const d = Math.hypot((b[0] + b[2]) / 2 - x, (b[1] + b[3]) / 2 - z); if (d < bd) { bd = d; tx = b[5]; tz = -b[4]; } }
    const h = h1(x, z); pieza(up || h < 0.35 ? Z.tierra : Z.rejilla, x, z, tx, tz, 1.15, 1.15, up, 1, 0.05);
    if (h > 0.35) pieza(Z.hojas, x + (h - 0.6) * 1.2, z + (h1(z, x) - 0.5), Math.cos(h * 40), Math.sin(h * 40), 2, 2, up, 0.95, 0.06);
  }

  // 4. pasos de cebra: baldosa de botones en las dos aceras, tras el bordillo
  for (const [cx, cz, tx, tz, w] of c.cebras || []) for (const l of [-1, 1]) {
    const k = bordillo(cx, cz, -tz * l, tx * l, w / 2 + 4); if (!k) continue;
    const [ax, az, bx, bz, nx, nz] = k.b, L = Math.hypot(bx - ax, bz - az), ux = nz, uz = -nx, hx = cx - tz * l * k.s, hz = cz + tx * l * k.s; if (L < 0.2) continue;
    for (let i = -2; i <= 2; i++) { const x = hx + ux * i * 0.8 - nx * 0.55, z = hz + uz * i * 0.8 - nz * 0.55; if (acera(x - nx * 0.3, z - nz * 0.3) && acera(x, z)) pieza(Z.botones, x, z, ux, uz, 0.8, 0.8, true); }
    for (let i = 0; i < 4; i++) { const x = hx - nx * (1.35 + i * 0.8), z = hz - nz * (1.35 + i * 0.8); if (!acera(x - nx * 0.5, z - nz * 0.5)) break; pieza(Z.acanalada, x, z, nx, nz, 0.8, 0.8, true); }
  }
  if (!I.length) return null;
  const g = new THREE.BufferGeometry();
  for (const [n, a, k] of [['position', P, 3], ['normal', N, 3], ['uv', UV, 2], ['aC', C, 4], ['aL', LL, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  g.setIndex(I); return g;
}
