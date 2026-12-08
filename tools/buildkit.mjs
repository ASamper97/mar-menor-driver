// Construye assets/models/kit_cabo.glb (geometrías con 2 LOD) y el atlas kit_a.jpg / kit_n.jpg (512 px por celda)
import { NodeIO, Document } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
const R = '../models_raw/', OUT = process.argv[2];
await MeshoptSimplifier.ready;
const io = new NodeIO();
const CELL = 512, CW = 3, CH = 2;
// celdas del atlas: [modelo, material]
const CELLS = [['outdoor_table_chair_set_01', 'outdoor_table_chair_set_01_chair'], ['outdoor_table_chair_set_01', 'outdoor_table_chair_set_01_table'],
  ['modular_street_seating', 'modular_street_seating_timber'], ['modular_street_seating', 'modular_street_seating_supports'],
  ['modular_street_seating', 'modular_street_seating_armrests'], ['lifebuoy', 'lifebuoy']];
const cellOf = (model, mat) => CELLS.findIndex(c => c[0] === model && c[1] === mat);
// piezas: nombre, modelo, nodos, ratio LOD0, ratio LOD1
const PARTS = [
  ['chair', 'outdoor_table_chair_set_01', ['outdoor_table_chair_set_01_chair_01'], 0, 500],
  ['table', 'outdoor_table_chair_set_01', ['outdoor_table_chair_set_01_table'], 0, 300],
  ['bench', 'modular_street_seating', ['crossbar', 'legs_double', 'legs_single', 'back_support_r', 'back_support_l', 'arm_rest_01', 'arm_rest_02', 'seat', 'seat_back'], 3000, 700],
  ['lifebuoy', 'lifebuoy', ['lifebuoy'], 1500, 300],
];
const docs = {};
const getDoc = async (m) => docs[m] ??= await io.read(`${R}${m}/${m}_1k.gltf`);
const out = new Document(); const buf = out.createBuffer(); const scene = out.createScene();
const report = [];
for (const [name, model, nodes, r0, r1] of PARTS) {
  const doc = await getDoc(model);
  const P = [], N = [], U = [], I = [];
  for (const node of doc.getRoot().listNodes()) {
    if (!nodes.includes(node.getName()) || !node.getMesh()) continue;
    const M = node.getWorldMatrix();
    for (const p of node.getMesh().listPrimitives()) {
      const cell = cellOf(model, p.getMaterial().getName()); if (cell < 0) throw new Error('sin celda ' + p.getMaterial().getName());
      const cx = (cell % CW) / CW, cy = Math.floor(cell / CW) / CH;
      const pos = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL').getArray(), uv = p.getAttribute('TEXCOORD_0').getArray(), idx = p.getIndices().getArray();
      const base = P.length / 3;
      for (let i = 0; i < pos.length / 3; i++) {
        const x = pos[i*3], y = pos[i*3+1], z = pos[i*3+2];
        P.push(M[0]*x + M[4]*y + M[8]*z + M[12], M[1]*x + M[5]*y + M[9]*z + M[13], M[2]*x + M[6]*y + M[10]*z + M[14]);
        const a = nor[i*3], b = nor[i*3+1], c = nor[i*3+2];
        let nx = M[0]*a + M[4]*b + M[8]*c, ny = M[1]*a + M[5]*b + M[9]*c, nz = M[2]*a + M[6]*b + M[10]*c; const l = Math.hypot(nx, ny, nz) || 1;
        N.push(nx/l, ny/l, nz/l);
        // uv del atlas con un margen de 4 px para el filtrado
        const pad = 4 / CELL, u = Math.min(1, Math.max(0, uv[i*2])), v = Math.min(1, Math.max(0, uv[i*2+1]));
        U.push(cx + (pad + u * (1 - 2*pad)) / CW, cy + (pad + v * (1 - 2*pad)) / CH);
      }
      for (const k of idx) I.push(base + k);
    }
  }
  // centrado: xz en el centro de la caja, y = 0 en el suelo
  let mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i+k]); mx[k] = Math.max(mx[k], P[i+k]); }
  const c = [(mn[0]+mx[0])/2, mn[1], (mn[2]+mx[2])/2];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) P[i+k] -= c[k];
  const pos = new Float32Array(P), ix = new Uint32Array(I);
  // soldadura por posición para que las costuras de uv no bloqueen la simplificación
  const key = new Map(), rep = new Uint32Array(pos.length / 3);
  for (let i = 0; i < rep.length; i++) { const k = `${pos[i*3].toFixed(4)},${pos[i*3+1].toFixed(4)},${pos[i*3+2].toFixed(4)}`; let r = key.get(k); if (r === undefined) { r = i; key.set(k, r); } rep[i] = r; }
  const wix = ix.map(k => rep[k]);
  const lods = [];
  lods.push(r0 ? MeshoptSimplifier.simplifySloppy(wix, pos, 3, null, r0 * 3, 1)[0] : ix); // LOD0: original o reducción suave
  lods.push(MeshoptSimplifier.simplifySloppy(wix, pos, 3, null, r1 * 3, 1)[0]);
  for (let l = 0; l < 2; l++) {
    const si = lods[l];
    // compacta los vértices usados
    const map = new Map(), p2 = [], n2 = [], u2 = [], i2 = [];
    for (const k of si) { let j = map.get(k); if (j === undefined) { j = map.size; map.set(k, j); p2.push(P[k*3], P[k*3+1], P[k*3+2]); n2.push(N[k*3], N[k*3+1], N[k*3+2]); u2.push(U[k*2], U[k*2+1]); } i2.push(j); }
    const prim = out.createPrimitive()
      .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(p2)).setBuffer(buf))
      .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(new Float32Array(n2)).setBuffer(buf))
      .setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(new Float32Array(u2)).setBuffer(buf))
      .setIndices(out.createAccessor().setType('SCALAR').setArray(map.size < 65536 ? new Uint16Array(i2) : new Uint32Array(i2)).setBuffer(buf));
    const mesh = out.createMesh(`${name}_lod${l}`).addPrimitive(prim);
    scene.addChild(out.createNode(`${name}_lod${l}`).setMesh(mesh));
    report.push(`${name} lod${l}: ${i2.length/3} tri (original ${ix.length/3}), tamaño ${(mx[0]-mn[0]).toFixed(2)}×${(mx[1]-mn[1]).toFixed(2)}×${(mx[2]-mn[2]).toFixed(2)} m`);
  }
}
await io.write(`${OUT}/kit_cabo.glb`, out);
// atlas: color × AO (A), y normal XY + rugosidad (N)
const W = CELL * CW, H = CELL * CH;
const A = Buffer.alloc(W * H * 3, 128), Nn = Buffer.alloc(W * H * 3, 128);
for (let ci = 0; ci < CELLS.length; ci++) {
  const [m, mat] = CELLS[ci], t = `${R}${m}/textures/${mat}_`;
  const rd = async (s) => (await sharp(`${t}${s}_1k.jpg`).resize(CELL, CELL).removeAlpha().raw().toBuffer());
  const d = await rd('diff'), arm = await rd('arm'), nr = await rd('nor_gl');
  const ox = (ci % CW) * CELL, oy = Math.floor(ci / CW) * CELL;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const s = (y * CELL + x) * 3, dst = ((oy + y) * W + ox + x) * 3; // convenio glTF: v=0 arriba (cargar con flipY = false)
    const ao = arm[s] / 255;
    for (let k = 0; k < 3; k++) A[dst + k] = Math.round(d[s + k] * (0.35 + 0.65 * ao));
    Nn[dst] = nr[s]; Nn[dst + 1] = nr[s + 1]; Nn[dst + 2] = arm[s + 1];
  }
}
await sharp(A, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88 }).toFile(`${OUT}/kit_a.jpg`);
await sharp(Nn, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 92 }).toFile(`${OUT}/kit_n.jpg`);
console.log(report.join('\n'));
