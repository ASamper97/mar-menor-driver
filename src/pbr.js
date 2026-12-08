// Materiales PBR de detalle (fase 3): texturas fotográficas CC0 de Poly Haven en dos matrices de capas (Texture2DArray),
// una de 1024 px para lo que se ve más de cerca (asfaltos, baldosa de acera y revoco) y otra de 512 px para el resto.
// Cada capa son dos imágenes: color (sRGB, con la oclusión ya multiplicada) y «NR» (normal X/Y en R/G, rugosidad en B).
// Así suelo y fachadas siguen siendo una llamada de dibujo por trozo y solo se añaden cuatro texturas al sombreador.
import * as THREE from 'three';

export const PBR_HI = ['asphalt_track', 'clean_asphalt', 'concrete_tiles', 'white_stucco_02'];
export const PBR_LO = ['gravel_road', 'coast_sand_05', 'dry_riverbed_rock', 'coral_stone_wall', 'concrete_wall_008', 'weathered_planks', 'worn_plaster_wall', 'clay_roof_tiles'];
// índices de capa (para los sombreadores)
export const L = { asphalt: 0, asphaltNew: 1, tiles: 2, stucco: 3, gravel: 0, sand: 1, rock: 2, stone: 3, concrete: 4, planks: 5, plaster: 6, roofTiles: 7 };
// albedo lineal medio de cada capa (calculado al preparar las texturas, ver docs/ASSETS.md): sirve para normalizar el detalle
export const AVG = {
  asphalt_track: 0.0137, clean_asphalt: 0.0578, concrete_tiles: 0.0955, white_stucco_02: 0.3758,
  gravel_road: 0.1124, coast_sand_05: 0.0390, dry_riverbed_rock: 0.0915, coral_stone_wall: 0.2189,
  concrete_wall_008: 0.2240, weathered_planks: 0.0605, worn_plaster_wall: 0.1546, clay_roof_tiles: 0.0490,
};

export const PBR = {
  uPbrHiA: { value: null }, uPbrHiN: { value: null }, uPbrLoA: { value: null }, uPbrLoN: { value: null }, uPbrOn: { value: 0 },
  bytes: 0,
};

// crossOrigin: algunos alojamientos (p. ej. githack) sirven los archivos desde otro dominio y, sin CORS, el lienzo
// quedaría «contaminado» y getImageData fallaría (medido en la Iris Xe: el PBR no se cargaba)
function loadImg(url) {
  return new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error('no se pudo cargar ' + url)); im.src = url; });
}

async function buildArray(names, size, suffix, srgb, base) {
  const data = new Uint8Array(size * size * 4 * names.length);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < names.length; i++) {
    const im = await loadImg(`${base}assets/tex/${names[i]}_${suffix}.jpg`);
    cx.drawImage(im, 0, 0, size, size);
    data.set(cx.getImageData(0, 0, size, size).data, i * size * size * 4);
  }
  const t = new THREE.DataArrayTexture(data, size, size, names.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8; t.needsUpdate = true;
  // tras subirla a la GPU no hace falta la copia en memoria de JavaScript (≈48 MB en equilibrada)
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
  PBR.bytes += size * size * 4 * names.length * 4 / 3; // con mipmaps
  return t;
}

// hi: tamaño de la matriz cercana (1024 en equilibrada y superiores, 512 en baja)
export async function loadPBR(hi = 1024, base = '') {
  const lo = Math.min(512, hi);
  const [hA, hN, lA, lN] = await Promise.all([
    buildArray(PBR_HI, hi, 'a', true, base), buildArray(PBR_HI, hi, 'n', false, base),
    buildArray(PBR_LO, lo, 'a', true, base), buildArray(PBR_LO, lo, 'n', false, base),
  ]);
  PBR.uPbrHiA.value = hA; PBR.uPbrHiN.value = hN; PBR.uPbrLoA.value = lA; PBR.uPbrLoN.value = lN; PBR.uPbrOn.value = 1;
  return PBR.bytes;
}

// GLSL común: declaraciones y ayudas para mezclar el detalle
export const PBR_GLSL = /* glsl */`
uniform mediump sampler2DArray uPbrHiA, uPbrHiN, uPbrLoA, uPbrLoN; uniform float uPbrOn;
vec4 pbrHiA(vec2 uv, float l){ return texture(uPbrHiA, vec3(uv, l)); }
vec4 pbrHiN(vec2 uv, float l){ return texture(uPbrHiN, vec3(uv, l)); }
vec4 pbrLoA(vec2 uv, float l){ return texture(uPbrLoA, vec3(uv, l)); }
vec4 pbrLoN(vec2 uv, float l){ return texture(uPbrLoN, vec3(uv, l)); }
float pbrLum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
