// Prepara un coche de Sketchfab (exportación glTF de Daniel Zhabotinsky) según el contrato de src/car.js:
// eje longitudinal +Z, ruedas WheelFrontL/R y WheelRearL/R, pintura «paint 1», faros «headlight», pilotos «brakelight».
// Uso: node buildcar.mjs entrada.glb salida.glb prefijo [tex=1024]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, reorder, quantize, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [IN, OUT, PFX, TEX = '1024'] = process.argv.slice(2);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(IN); const root = doc.getRoot();
const rename = { FL: 'WheelFrontL', FR: 'WheelFrontR', RL: 'WheelRearL', RR: 'WheelRearR' };
const log = [];
for (const n of root.listNodes()) {
  const nm = n.getName();
  let m = nm.match(new RegExp(`^${PFX}_Wheel\\w*_(FL|FR|RL|RR)$`)); if (m) { n.setName(rename[m[1]]); log.push(`${nm} → ${rename[m[1]]}`); continue; }
  if (/Badges/i.test(nm)) { n.dispose(); log.push(`${nm}: eliminado (emblemas)`); continue; }
  if (/Numberplates_Front$/.test(nm)) n.setName('PlateFront');
  if (/Numberplates_Rear$/.test(nm)) n.setName('PlateRear');
}
// materiales: pintura, faros y pilotos separados del atlas común de luces
const byNode = (re) => root.listNodes().filter(n => re.test(n.getName()));
const meshesUnder = (n) => { const out = []; n.traverse(c => { if (c.getMesh()) out.push(c.getMesh()); }); return out; };
for (const mat of root.listMaterials()) if (/Bodymat$/.test(mat.getName())) { mat.setName('paint 1'); log.push('pintura: ' + mat.getName()); }
const split = (re, name) => { for (const n of byNode(re)) for (const mesh of meshesUnder(n)) for (const p of mesh.listPrimitives()) {
  const c = p.getMaterial().clone().setName(name); c.setEmissiveTexture(c.getBaseColorTexture()); c.setEmissiveFactor([0, 0, 0]); p.setMaterial(c); log.push(`${n.getName()}: material ${name}`); } };
split(new RegExp(`^${PFX}_Headlights$`), 'headlight');
split(new RegExp(`^${PFX}_Brakelights$`), 'brakelight');
// giro de 90° para que el frente (+X en el original) quede en +Z
const scene = root.listScenes()[0]; const pivot = doc.createNode('mmd_axis').setRotation([0, -Math.SQRT1_2, 0, Math.SQRT1_2]);
for (const c of scene.listChildren()) { scene.removeChild(c); pivot.addChild(c); } scene.addChild(pivot);
await doc.transform(
  prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, resize: [+TEX, +TEX] }),
  reorder({ encoder: MeshoptEncoder }), quantize(),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(OUT, doc);
console.log(log.join('\n'));
