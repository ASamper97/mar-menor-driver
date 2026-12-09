// Prepara un coche de Sketchfab según el contrato de src/car.js: frente en +Z, ruedas WheelFront/Rear L/R,
// pintura «paint 1», faros «headlight», pilotos «brakelight», matrículas PlateFront/PlateRear, sin emblemas.
// La orientación se deduce de la posición de faros y pilotos; las ruedas se identifican por su posición.
// Uso: node buildcar.mjs entrada.glb salida.glb [tex=1024]
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [IN, OUT, TEX = '1024'] = process.argv.slice(2);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(IN); const root = doc.getRoot(); const scene = root.listScenes()[0];
const log = [];
const anc = (n, re) => { for (let p = n.getParentNode(); p; p = p.getParentNode()) if (re.test(p.getName())) return true; return false; };
const top = (re) => root.listNodes().filter(n => re.test(n.getName()) && !anc(n, re));
const center = (n) => { const b = getBounds(n); return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]; };
const avg = (ns) => { const c = [0, 0, 0]; ns.forEach(n => { const p = center(n); c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }); return c.map(v => v / ns.length); };
// emblemas fuera
for (const n of top(/Badges|^decals$/i)) { log.push(`${n.getName()}: eliminado (emblemas o rótulos)`); n.dispose(); }
// orientación: de los pilotos a los faros
const heads = top(/_?head ?lights?$/i), brakes = top(/_?brake ?lights?\d*$/i);
let yaw = 0;
if (heads.length && brakes.length) { const h = avg(heads), b = avg(brakes); yaw = -Math.atan2(h[0] - b[0], h[2] - b[2]); }
else if (process.env.YAW) yaw = +process.env.YAW * Math.PI / 180;
const rot = (p) => [p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw), p[1], -p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)];
// ruedas por posición (antes de girar: se calcula con la rotación)
const wheels = top(/wheel(?!.*steer)/i).filter(n => !/steer/i.test(n.getName()));
for (const w of wheels) { const p = rot(center(w)); const nm = `Wheel${p[2] > 0 ? 'Front' : 'Rear'}${p[0] > 0 ? 'L' : 'R'}`; log.push(`${w.getName()} → ${nm}`); w.setName(nm); }
// matrículas
for (const n of top(/(Numberplates?|NP)_(Front|Rear)/i)) { const f = /front/i.test(n.getName()); n.setName(f ? 'PlateFront' : 'PlateRear'); }
// materiales
for (const mat of root.listMaterials()) if (/(bodymat|_body)$/i.test(mat.getName()) || mat.getName() === 'body') { log.push('pintura: ' + mat.getName()); mat.setName('paint 1'); }
const meshesUnder = (n) => { const out = []; n.traverse(c => { if (c.getMesh()) out.push(c.getMesh()); }); return out; };
const split = (ns, name) => { for (const n of ns) for (const mesh of meshesUnder(n)) for (const p of mesh.listPrimitives()) {
  const c = p.getMaterial().clone().setName(name); c.setEmissiveTexture(c.getBaseColorTexture()); c.setEmissiveFactor([0, 0, 0]); p.setMaterial(c); log.push(`${n.getName()}: material ${name}`); } };
split(heads, 'headlight'); split(brakes, 'brakelight');
const pivot = doc.createNode('mmd_axis').setRotation([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]);
for (const c of scene.listChildren()) { scene.removeChild(c); pivot.addChild(c); } scene.addChild(pivot);
const b = getBounds(scene); log.push(`giro ${(yaw * 180 / Math.PI).toFixed(0)}°, caja ${b.min.map((v, i) => (b.max[i] - v).toFixed(2)).join(' × ')}`);
await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, resize: [+TEX, +TEX] }), reorder({ encoder: MeshoptEncoder }), quantize());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(OUT, doc);
console.log(log.join('\n'));
