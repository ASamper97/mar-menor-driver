// Texturas de detalle con relieve (assets/tex, generadas por tools/textures.py), todas en una sola textura por capas.
// En cada capa: R,G = normal, B = luminosidad relativa. El color de base lo pone cada material.
import * as THREE from 'three';

const LAYERS = ['asfalto', 'enlucido', 'hormigon', 'teja', 'tierra', 'baldosa', 'chapa', 'ladrillo', 'asfalto2', 'desconchado', 'arena', 'cesped', 'muro', 'seco'];
// ajuste de escala por capa: los materiales escaneados no miden lo mismo que los primeros, y las coordenadas ya estaban puestas
const ESC = [0.625, 1.5, 1, 0.8, 1.5, 1, 1, 1.4286, 1, 1, 1, 1, 1, 1];
export const L = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
const neutral = () => { const t = new THREE.DataArrayTexture(new Uint8Array(LAYERS.length * 4).fill(128), 1, 1, LAYERS.length); t.needsUpdate = true; return t; };
export const uDet = { value: neutral() }, uDetC = { value: neutral() };   // uDetC: R,B relativos al verde medio y rugosidad

export async function loadDetail(base, size, aniso) {
  await Promise.all([carga(uDet, '', size, aniso, base), carga(uDetC, '_c', size / 2, aniso, base)]);
}
async function carga(u, suf, size, aniso, base) {
  const data = new Uint8Array(size * size * 4 * LAYERS.length).fill(128);
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true });
  await Promise.all(LAYERS.map(async (n, i) => {
    if (suf && n === 'hormigon') return;   // generada: sin foto de color
    try {
      const im = new Image(); im.src = new URL(`assets/tex/${n}${suf}.jpg`, base).href; await im.decode();
      x.drawImage(im, 0, 0, size, size); data.set(x.getImageData(0, 0, size, size).data, i * size * size * 4);
    } catch (e) { console.warn('sin textura', n, e); }   // la capa se queda neutra: se ve el color liso
  }));
  const t = new THREE.DataArrayTexture(data, size, size, LAYERS.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = Math.min(8, aniso); t.needsUpdate = true;
  u.value.dispose(); u.value = t; t.onUpdate = () => { t.source.data.data = null; t.onUpdate = null; };   // ya está en la GPU: libera la copia
}

// det(): relieve (xy, en −1…1) y luminosidad (z, 1 = neutra)
export const DETAIL_GLSL = /* glsl */`
uniform highp sampler2DArray uDet;
const float ESC[${LAYERS.length}] = float[${LAYERS.length}](${ESC.map(v => v.toFixed(4)).join(',')});
vec3 det(vec2 uv, float layer){ vec3 t = texture(uDet, vec3(uv*ESC[int(layer)], layer)).rgb; return vec3((t.xy - 0.502)*2.0, t.z*2.0); }
// dos muestras giradas y a distinta escala, mezcladas por zonas: no se nota la repetición
vec3 det2(vec2 uv, float layer, float k){ vec3 a = det(uv, layer); vec2 q = vec2(uv.x*0.8 - uv.y*0.6, uv.x*0.6 + uv.y*0.8)*0.77 + 0.37;
  vec3 b = det(q, layer); b.xy = vec2(b.x*0.8 + b.y*0.6, -b.x*0.6 + b.y*0.8); return mix(a, b, k); }
`;
// detC(): tono real del material escaneado (rgb, 1 = neutro) y su rugosidad (a); hace falta el uniforme uDetC
export const DETAIL_COLOR_GLSL = /* glsl */`
uniform highp sampler2DArray uDetC;
vec4 detC(vec2 uv, float layer){ vec3 t = texture(uDetC, vec3(uv*ESC[int(layer)], layer)).rgb; return vec4(t.r*1.992, 1.0, t.g*1.992, t.b); }
`;

// añade grano, relieve y suciedad a un material corriente de un objeto (en coordenadas del modelo, proyección por ejes)
export function detailed(m, { layer = L.hormigon, scale = 1, lum = 0.5, relief = 0.5, dirt = 0, dirtTop = 1.2, dirtCol = [0.34, 0.29, 0.22] } = {}) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP; varying vec3 vON; ${DETAIL_GLSL} uniform mat3 normalMatrix; vec3 gD; float gDirt;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 oa = abs(vON); int ax = oa.y > max(oa.x, oa.z) ? 1 : (oa.x > oa.z ? 0 : 2);
      vec2 ouv = ax == 1 ? vOP.xz : (ax == 0 ? vec2(vOP.z, -vOP.y) : vec2(vOP.x, -vOP.y));
      gD = det(ouv*${(1 / scale).toFixed(3)}, ${layer.toFixed(1)});
      diffuseColor.rgb *= mix(1.0, gD.z, ${lum.toFixed(2)});
      float gn = det(ouv*0.31 + 0.2, 2.0).z;
      gDirt = clamp(${dirt.toFixed(2)}*(smoothstep(${dirtTop.toFixed(2)}, 0.1, vOP.y)*0.9 + 0.12 + (1.0 - gn)*1.6), 0.0, 0.85);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${dirtCol.map(v => v.toFixed(2)).join(',')})*gD.z, gDirt);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor + (1.0 - gD.z)*0.25, 0.95, gDirt), 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dq = ax == 1 ? vec3(gD.x, 0.0, gD.y) : (ax == 0 ? vec3(0.0, -gD.y, gD.x) : vec3(gD.x, -gD.y, 0.0));
      normal = normalize(normal + normalMatrix*dq*${relief.toFixed(2)});`);
  };
  const key = `det${layer}|${scale}|${lum}|${relief}|${dirt}|${dirtTop}|${dirtCol}`;
  m.customProgramCacheKey = () => key;
  return m;
}
