// Geometrías del tráfico y los aparcados a partir de los coches glTF ya procesados (tools/buildcar.mjs).
// Por modelo: «paint» (carrocería, color por instancia) y «rest» (resto con el color de la textura horneado por
// vértice y _AEMIT: 1 faro, 2 piloto, -1 cristal), en dos LOD: hi (~4.000 triángulos) y lo (~700).
// Se descartan interior, bajos, suspensión, volante y matrículas: en el tráfico no se ven tras las lunas tintadas.
// Uso: node buildfleet.mjs salida.glb modelo1.glb[:L] modelo2.glb ...
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { reorder, quantize } from '@gltf-transform/functions';
import sharp from 'sharp';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [OUT, ...INS] = process.argv.slice(2);
const SKIP = /interior|steering|suspension|bottom|plate|caliper|trim_?inner|_inner/i;
const out = new Document(); const buf = out.createBuffer(); const scn = out.createScene(); const rep = [];
const texCache = new Map();
async function texRGBA(tex) {
  if (!tex) return null; if (texCache.has(tex)) return texCache.get(tex);
  const { data, info } = await sharp(Buffer.from(tex.getImage())).resize(128, 128).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const r = { data, w: info.width, h: info.height }; texCache.set(tex, r); return r;
}
const sample = (t, u, v) => { if (!t) return [1, 1, 1]; u = u - Math.floor(u); v = v - Math.floor(v); const x = Math.min(t.w - 1, Math.floor(u * t.w)), y = Math.min(t.h - 1, Math.floor(v * t.h)), i = (y * t.w + x) * 4; return [t.data[i] / 255, t.data[i + 1] / 255, t.data[i + 2] / 255]; };
const lin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
for (const arg of INS) {
  const [file, Ls] = arg.split(':'); const name = file.split('/').pop().replace(/^car_/, '').replace('.glb', '');
  const doc = await io.read(file); const root = doc.getRoot();
  const G = { paint: { P: [], N: [], I: [] }, rest: { P: [], N: [], C: [], E: [], I: [] } };
  for (const node of root.listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    let skip = false; for (let p = node; p; p = p.getParentNode()) if (SKIP.test(p.getName())) skip = true; if (skip) continue;
    const M = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial(), mn = (mat?.getName() || '').toLowerCase();
      const isPaint = mn.startsWith('paint'), isGlass = /glass|transperent|transparent/.test(mn) || mat?.getAlphaMode() === 'BLEND';
      const emit = mn === 'headlight' ? 1 : mn === 'brakelight' ? 2 : isGlass ? -1 : 0;
      const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
      const g = isPaint ? G.paint : G.rest, base = g.P.length / 3;
      const t = isPaint || isGlass ? null : await texRGBA(mat?.getBaseColorTexture()); const f = mat?.getBaseColorFactor() || [1, 1, 1, 1];
      const a = [], n = [], q = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, a); nor.getElement(i, n);
        g.P.push(M[0]*a[0] + M[4]*a[1] + M[8]*a[2] + M[12], M[1]*a[0] + M[5]*a[1] + M[9]*a[2] + M[13], M[2]*a[0] + M[6]*a[1] + M[10]*a[2] + M[14]);
        let nx = M[0]*n[0] + M[4]*n[1] + M[8]*n[2], ny = M[1]*n[0] + M[5]*n[1] + M[9]*n[2], nz = M[2]*n[0] + M[6]*n[1] + M[10]*n[2]; const l = Math.hypot(nx, ny, nz) || 1;
        g.N.push(nx / l, ny / l, nz / l);
        if (!isPaint) {
          let c = isGlass ? [0.05, 0.06, 0.07] : [1, 1, 1];
          if (!isGlass && uv) { uv.getElement(i, q); c = sample(t, q[0], q[1]).map(lin); }
          if (!isGlass) c = c.map((v, k) => v * f[k]);
          if (emit === 1) c = c.map(v => Math.max(v, 0.6)); if (emit === 2) c = [Math.max(c[0], 0.5), c[1] * 0.4, c[2] * 0.4];
          g.C.push(...c); g.E.push(emit);
        }
      }
      if (idx) for (let i = 0; i < idx.getCount(); i++) g.I.push(base + idx.getScalar(i)); else for (let i = 0; i < pos.getCount(); i++) g.I.push(base + i);
    }
  }
  // normaliza: centro en xz, suelo en y = 0, largo L (si se da)
  const all = [...G.paint.P, ...G.rest.P]; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < all.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], all[i + k]); mx[k] = Math.max(mx[k], all[i + k]); }
  const s = Ls ? +Ls / (mx[2] - mn[2]) : 1, c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
  for (const g of [G.paint, G.rest]) for (let i = 0; i < g.P.length; i += 3) for (let k = 0; k < 3; k++) g.P[i + k] = (g.P[i + k] - c[k]) * s;
  const tris = { paint: G.paint.I.length / 3, rest: G.rest.I.length / 3 };
  for (const [lod, target] of [['hi', 5000]]) {
    for (const part of ['paint', 'rest']) {
      const g = G[part], pos = new Float32Array(g.P), ix = new Uint32Array(g.I);
      const share = tris[part] / (tris.paint + tris.rest), tgt = Math.max(60, Math.round(target * share)) * 3;
      // soldadura por posición para que las costuras no bloqueen la reducción
      const key = new Map(), rp = new Uint32Array(pos.length / 3);
      for (let i = 0; i < rp.length; i++) { const k = `${pos[i*3].toFixed(3)},${pos[i*3+1].toFixed(3)},${pos[i*3+2].toFixed(3)},${part === 'rest' ? g.E[i] : 0}`; let r = key.get(k); if (r === undefined) { r = i; key.set(k, r); } rp[i] = r; }
      const wix = ix.map(k => rp[k]);
      // simplificación que respeta la topología (sin pinchos ni agujeros); si no llega al objetivo se queda donde pueda
      let si = ix;
      if (ix.length > tgt) { const [a] = MeshoptSimplifier.simplify(wix, pos, 3, tgt, lod === 'hi' ? 0.01 : 0.04, []); si = a; }
      const map = new Map(), P = [], N = [], C = [], E = [], I = [];
      for (const k of si) { let j = map.get(k); if (j === undefined) { j = map.size; map.set(k, j); P.push(g.P[k*3], g.P[k*3+1], g.P[k*3+2]); N.push(g.N[k*3], g.N[k*3+1], g.N[k*3+2]); if (part === 'rest') { C.push(g.C[k*3], g.C[k*3+1], g.C[k*3+2]); E.push(g.E[k]); } } I.push(j); }
      const prim = out.createPrimitive()
        .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buf))
        .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buf))
        .setIndices(out.createAccessor().setType('SCALAR').setArray(map.size < 65536 ? new Uint16Array(I) : new Uint32Array(I)).setBuffer(buf));
      if (part === 'rest') { prim.setAttribute('COLOR_0', out.createAccessor().setType('VEC3').setArray(new Float32Array(C)).setBuffer(buf)); prim.setAttribute('_AEMIT', out.createAccessor().setType('SCALAR').setArray(new Float32Array(E)).setBuffer(buf)); }
      const m = out.createMesh(`${name}_${lod}_${part}`).addPrimitive(prim); scn.addChild(out.createNode(`${name}_${lod}_${part}`).setMesh(m));
      rep.push(`${name} ${lod} ${part}: ${I.length / 3} tri`);
    }
  }
  rep.push(`${name}: original ${tris.paint + tris.rest} tri sin interior; escala ${s.toFixed(3)}, caja ${((mx[0]-mn[0])*s).toFixed(2)} × ${((mx[1]-mn[1])*s).toFixed(2)} × ${((mx[2]-mn[2])*s).toFixed(2)} m`);
}
await out.transform(reorder({ encoder: MeshoptEncoder }), quantize());
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(OUT, out);
console.log(rep.join('\n'));
