// Vegetación de detalle cercano a partir de modelos de PlantCatalog y rhcreations (Sketchfab, CC BY 4.0).
// Por especie: «trunk» (con su textura, que se repite) y «fol» (hojas, foliolos, peciolos: color horneado por
// vértice desde las texturas en tira del original, un solo material sin textura). Simplificación que respeta la
// topología. Uso: node buildveg.mjs salida.glb nombre=archivo.glb[:alto] ...
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [OUT, ...INS] = process.argv.slice(2);
const out = new Document(); const buf = out.createBuffer(); const scn = out.createScene(); const rep = [];
const lin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const texCache = new Map();
async function texRGBA(tex) { if (!tex) return null; if (texCache.has(tex)) return texCache.get(tex);
  const { data, info } = await sharp(Buffer.from(tex.getImage())).resize(64, 256, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const r = { data, w: info.width, h: info.height }; texCache.set(tex, r); return r; }
const sample = (t, u, v) => { if (!t) return [0.5, 0.5, 0.5]; u -= Math.floor(u); v -= Math.floor(v); const x = Math.min(t.w - 1, Math.floor(u * t.w)), y = Math.min(t.h - 1, Math.floor(v * t.h)), i = (y * t.w + x) * 4; return [t.data[i] / 255, t.data[i + 1] / 255, t.data[i + 2] / 255]; };
for (const arg of INS) {
  const [name, rest] = arg.split('='); const [file, Hs, Ts] = rest.split(':'); const H = Hs ? +Hs : 0, TRUNK = Ts ? +Ts : 0;
  const doc = await io.read(file); const root = doc.getRoot();
  const G = { trunk: { P: [], N: [], U: [], I: [], tex: null }, fol: { P: [], N: [], C: [], I: [] } };
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const M = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial(), mn = mat.getName(); const isTrunk = /trunk|bark|pine main/i.test(mn) || /Pine_Leaves/i.test(mn) && false;
      const alphaCard = /Pine_Leaves/i.test(mn);
      const g = isTrunk ? G.trunk : alphaCard ? (G.card ||= { P: [], N: [], U: [], I: [], tex: null }) : G.fol;
      if ((isTrunk || alphaCard) && !g.tex) g.tex = mat.getBaseColorTexture();
      const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
      const t = isTrunk || alphaCard ? null : await texRGBA(mat.getBaseColorTexture()); const f = mat.getBaseColorFactor();
      const base = g.P.length / 3, a = [], n = [], q = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, a); nor.getElement(i, n);
        g.P.push(M[0]*a[0] + M[4]*a[1] + M[8]*a[2] + M[12], M[1]*a[0] + M[5]*a[1] + M[9]*a[2] + M[13], M[2]*a[0] + M[6]*a[1] + M[10]*a[2] + M[14]);
        let nx = M[0]*n[0] + M[4]*n[1] + M[8]*n[2], ny = M[1]*n[0] + M[5]*n[1] + M[9]*n[2], nz = M[2]*n[0] + M[6]*n[1] + M[10]*n[2]; const l = Math.hypot(nx, ny, nz) || 1; g.N.push(nx / l, ny / l, nz / l);
        if (uv) uv.getElement(i, q); else q[0] = q[1] = 0;
        if (g === G.fol) { const c = sample(t, q[0], q[1]).map((v, k) => lin(v) * f[k]); g.C.push(...c); } else g.U.push(q[0], q[1]);
      }
      if (idx) for (let i = 0; i < idx.getCount(); i++) g.I.push(base + idx.getScalar(i)); else for (let i = 0; i < pos.getCount(); i++) g.I.push(base + i);
    }
  }
  // normalizar: pie del tronco en el origen, alto H (si se da)
  const parts = [G.trunk, G.fol, G.card].filter(Boolean); let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const g of parts) for (let i = 0; i < g.P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], g.P[i + k]); mx[k] = Math.max(mx[k], g.P[i + k]); }
  let bx = (mn[0] + mx[0]) / 2, bz = (mn[2] + mx[2]) / 2;
  if (G.trunk.P.length) { let sx = 0, sz = 0, c = 0; for (let i = 0; i < G.trunk.P.length; i += 3) if (G.trunk.P[i + 1] < mn[1] + 0.5) { sx += G.trunk.P[i]; sz += G.trunk.P[i + 2]; c++; } if (c) { bx = sx / c; bz = sz / c; } }
  const s = H ? H / (mx[1] - mn[1]) : 1;
  for (const g of parts) for (let i = 0; i < g.P.length; i += 3) { g.P[i] = (g.P[i] - bx) * s; g.P[i + 1] = (g.P[i + 1] - mn[1]) * s; g.P[i + 2] = (g.P[i + 2] - bz) * s; }
  // palmeras adultas: los modelos son ejemplares jóvenes con el estípite casi enterrado. Se sustituye su tronco por
  // un estípite de TRUNK metros (cilindro algo cónico e inclinado al azar, con la textura de tronco del propio modelo)
  // y la copa sube hasta su extremo.
  if (TRUNK) {
    let fmin = 1e9; for (let i = 1; i < G.fol.P.length; i += 3) fmin = Math.min(fmin, G.fol.P[i]);
    const up = TRUNK - fmin - 0.15; for (const g of [G.fol, G.card].filter(Boolean)) for (let i = 1; i < g.P.length; i += 3) g.P[i] += up;
    const r0 = name === 'washingtonia' ? 0.42 : name === 'canary' ? 0.5 : 0.24, r1 = name === 'washingtonia' ? 0.3 : name === 'canary' ? 0.44 : 0.2;
    const SEG = 14, ST = Math.ceil(TRUNK / 0.8), P = [], N = [], U = [], I = [];
    for (let j = 0; j <= ST; j++) { const t = j / ST, y = t * TRUNK, r = r0 + (r1 - r0) * t + (j === 0 ? 0.08 : 0);
      for (let k = 0; k <= SEG; k++) { const a = k / SEG * Math.PI * 2; P.push(Math.cos(a) * r, y, Math.sin(a) * r); N.push(Math.cos(a), 0.05, Math.sin(a)); U.push(k / SEG * 2, y / 1.6); } }
    for (let j = 0; j < ST; j++) for (let k = 0; k < SEG; k++) { const a = j * (SEG + 1) + k, b = a + SEG + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    G.trunk.P = P; G.trunk.N = N; G.trunk.U = U; G.trunk.I = I;
    rep.push(`${name}: estípite de ${TRUNK} m (copa +${up.toFixed(1)} m)`);
  }
  for (const [part, g] of Object.entries({ trunk: G.trunk, fol: G.fol, card: G.card })) {
    if (!g || !g.I.length) continue;
    const pos = new Float32Array(g.P), ix = new Uint32Array(g.I);
    let si = ix;
    const ratio = part === 'fol' ? 0.25 : ix.length > 3000 ? 0.4 : 1;
    if (ratio < 1) { const [a] = MeshoptSimplifier.simplify(ix, pos, 3, Math.floor(ix.length * ratio / 3) * 3, 0.01, []); si = a; }
    const map = new Map(), P = [], N = [], C = [], U = [], I = [];
    for (const k of si) { let j = map.get(k); if (j === undefined) { j = map.size; map.set(k, j); P.push(g.P[k*3], g.P[k*3+1], g.P[k*3+2]); N.push(g.N[k*3], g.N[k*3+1], g.N[k*3+2]); if (g.C) C.push(g.C[k*3], g.C[k*3+1], g.C[k*3+2]); else U.push(g.U[k*2], g.U[k*2+1]); } I.push(j); }
    const prim = out.createPrimitive().setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buf))
      .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buf))
      .setIndices(out.createAccessor().setType('SCALAR').setArray(map.size < 65536 ? new Uint16Array(I) : new Uint32Array(I)).setBuffer(buf));
    if (g.C) prim.setAttribute('COLOR_0', out.createAccessor().setType('VEC3').setArray(new Float32Array(C)).setBuffer(buf));
    else { prim.setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(new Float32Array(U)).setBuffer(buf));
      if (g.tex) { const img = await sharp(Buffer.from(g.tex.getImage())).resize({ width: part === 'card' ? 512 : 128, height: part === 'card' ? 512 : 512, fit: 'fill' }).webp({ quality: 85 }).toBuffer();
        const tx = out.createTexture(`${name}_${part}`).setImage(new Uint8Array(img)).setMimeType('image/webp');
        prim.setMaterial(out.createMaterial(`${name}_${part}`).setBaseColorTexture(tx).setAlphaMode(part === 'card' ? 'MASK' : 'OPAQUE')); } }
    scn.addChild(out.createNode(`${name}_${part}`).setMesh(out.createMesh(`${name}_${part}`).addPrimitive(prim)));
    rep.push(`${name} ${part}: ${ix.length / 3} → ${I.length / 3} tri`);
  }
  rep.push(`${name}: alto ${((mx[1] - mn[1]) * s).toFixed(1)} m, ancho ${((mx[0] - mn[0]) * s).toFixed(1)} m (escala ${s.toFixed(2)})`);
}
await io.write(OUT, out);
console.log(rep.join('\n'));
