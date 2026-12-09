// Codifica las texturas PBR de assets/tex en KTX2 (UASTC + Zstandard, con mipmaps) para que la GPU las guarde
// comprimidas (BC7/ASTC/ETC2 según el equipo: 1 byte por píxel en lugar de 4). Uso: node tools/buildktx.mjs
// Requiere: npm i ktx2-encoder sharp
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp';
import fs from 'fs';
const DIR = new URL('../assets/tex/', import.meta.url).pathname, OUT = DIR + 'ktx/';
fs.mkdirSync(OUT, { recursive: true });
const HI = ['asphalt_track', 'clean_asphalt', 'concrete_tiles', 'white_stucco_02'];
const LO = ['gravel_road', 'coast_sand_05', 'dry_riverbed_rock', 'coral_stone_wall', 'concrete_wall_008', 'weathered_planks', 'worn_plaster_wall', 'clay_roof_tiles'];
const jobs = [];
for (const n of HI) for (const s of [1024, 512]) for (const k of ['a', 'n']) jobs.push([n, s, k]);
for (const n of LO) for (const k of ['a', 'n']) jobs.push([n, 512, k]);
const dec = async (b) => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
for (const [n, s, k] of jobs) {
  const f = `${OUT}${n}_${k}_${s}.ktx2`; if (fs.existsSync(f)) continue;
  const src = await sharp(`${DIR}${n}_${k}.jpg`).resize(s, s).png().toBuffer();
  const out = await encodeToKTX2(new Uint8Array(src), { isUASTC: true, generateMipmap: true, needSupercompression: true, uastcLDRQualityLevel: 2,
    isNormalMap: false, isSetKTX2SRGBTransferFunc: k === 'a', imageDecoder: dec });
  fs.writeFileSync(f, out); console.log(f.split('/').pop(), out.length);
}
