// Vegetación. Los árboles se modelan en Blender (tools/blender/arboles.py): cerca, tronco y ramas con corteza
// escaneada y ramitas retratadas en tarjetas; lejos, un retrato de cada árbol desde ocho lados en un solo cuadro.
// world.js instancia por trozos el modelo lejano; updateVegetation() pone el cercano alrededor de la cámara (con un
// tope de ejemplares) y siembra el matorral de los solares y las hierbas de los bordillos.
// Tipos: 0 árbol de alineación (ficus, naranjo o morera), 1 palmera (datilera o washingtonia), 2 pino carrasco.
// Si los modelos no se pueden cargar queda la reserva: los árboles dibujados en un canvas de más abajo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { G, mulberry } from './sky.js';
import { F, FAROLAS_GLSL } from './noche.js';
import { onSidewalk, CURB } from './sidewalks.js';
import { DRIVABLE } from './data.js';
import { zonasDe } from './pueblos.js';
import { propModels } from './props.js';

// ---------------------------------------------------------------- modelos de Blender
const SPECIES = ['ficus', 'naranjo', 'morera', 'datilera', 'washingtonia', 'pino', 'ficusG', 'ficusM'], SCRUB = ['mataA', 'mataB', 'hierba', 'verde'];
// los ficus monumentales y los podados en mesa no salen de la posición: la ficha los pide y la matriz los marca con un alto falso (×1,5 o ÷1,5)
export const FORMAS = { ficusG: 1.5, ficusM: 1 / 1.5 };
const forma = (A, k) => { const r = Math.hypot(A[k], A[k + 1], A[k + 2]) / (A[k + 5] || 1); return r < 0.75 ? 6 : r > 1.35 ? 7 : -1; };
let M = null;                                  // modelos y texturas; null mientras no estén (o si fallan)
const uVeg = { value: new THREE.Vector4(0, 0, 0, 8) };   // cámara (x, z), radio de los árboles cercanos y ancho del fundido
const uMata = { value: new THREE.Vector4(0, 0, 40, 0) };

// Se llama una vez, antes de crear World. Nunca lanza: si algo falla se queda la reserva.
export async function preloadTrees(base = document.baseURI, aniso = 4) {
  if (M) return true;
  const url = (f) => new URL('assets/models/' + f, base).href, img = async (f) => { const i = new Image(); i.src = url(f); await i.decode(); return i; };
  const tex = (i, srgb, a = 2) => { const t = new THREE.Texture(i); t.flipY = false; t.anisotropy = Math.min(a, aniso); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  // las cinco cortezas vienen en columna: una capa por corteza, que así se repite sin costuras
  const layers = (i, srgb) => {
    const w = i.width, n = Math.round(i.height / w), c = document.createElement('canvas'); c.width = w; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
    const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, w, i.height).data.buffer), w, w, n); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, aniso); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  try {
    const [g, col, nor, bc, bn, lc, ln] = await Promise.all([new GLTFLoader().loadAsync(url('arbol.glb')), img('arbol_col.webp'), img('arbol_nor.jpg'), img('arbol_corteza_col.jpg'), img('arbol_corteza_nor.jpg'), img('arbol_lejos_col.webp'), img('arbol_lejos_nor.jpg')]);
    const geo = {}, size = [];
    for (const o of g.scene.children) { const q = o.geometry; q.setAttribute('aMat', q.getAttribute('_mat')); q.deleteAttribute('_mat'); geo[o.name] = q; if (o.userData.cuadro) size[SPECIES.indexOf(o.name)] = new THREE.Vector2(...o.userData.cuadro); }
    for (const n of [...SPECIES, ...SCRUB]) if (!geo[n]) throw new Error('falta ' + n);
    M = { geo, size: { value: size }, col: tex(col, true, 2), nor: tex(nor, false, 1), bark: { value: layers(bc, true) }, barkN: { value: layers(bn) }, farC: tex(lc, true), farN: { value: tex(ln) } };
    return true;
  } catch (e) { console.warn('árboles: se usan los de reserva', e); return false; }
}

// Un cuadro por árbol; el sombreador lo encara a la cámara (o a la luz) y elige retrato. Las esquinas dan el volumen para el descarte
export function makeTreeGeos() {
  if (!M) return reserveGeos();
  return [[0, 1, 2, 6, 7], [3, 4], [5]].map((L, kind) => {
    const w = Math.max(...L.map(i => M.size.value[i].x)) / 2, h = Math.max(...L.map(i => M.size.value[i].y)), g = new THREE.BufferGeometry(), A = (n, v, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, s));
    A('position', [-w, 0, 0, w, 0, 0, w, h, 0, -w, h, 0], 3); A('normal', [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3); A('uv', [0, 0, 1, 0, 1, 1, 0, 1], 2); A('aKind', [kind, kind, kind, kind], 1); g.setIndex([0, 1, 2, 0, 2, 3]); return g;
  });
}
export const treeMaterial = () => M ? farMaterial() : reserveMaterial();

// La especie sale de la posición, con enteros para que el procesador y la tarjeta gráfica coincidan: por manzanas, con alguna suelta
const hash = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return (n ^ (n >>> 16)) & 255; };
// sitio más cercano (a menos de 3,5 m) donde ese tipo de árbol sale de la especie pedida: así las fichas pueden elegirla
export function sitioDe(especie, kind, x, z) {
  const e = SPECIES.indexOf(especie); let m = null, md = 3.5; if (e < 0) return [x, z];
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const r = Math.hypot(i, j) / 2; if (r < md && speciesAt(kind, x + i / 2, z + j / 2) === e) { md = r; m = [x + i / 2, z + j / 2]; } }
  return m || [x, z];
}
const speciesAt = (kind, x, z) => {
  if (kind === 2) return 5;
  const i = Math.floor(x * 2), j = Math.floor(z * 2), q = hash(i, j) < 30 ? hash(i + 17, j) : hash(Math.floor(x * 0.01171875), Math.floor(z * 0.01171875));
  return kind === 0 ? (q < 120 ? 0 : q < 178 ? 1 : 2) : (q < 140 ? 3 : 4);
};
const COMMON = /* glsl */`
  uint hh(ivec2 p){ uint n = uint(p.x)*374761393u + uint(p.y)*668265263u; n = (n ^ (n >> 13))*1274126177u; return (n ^ (n >> 16)) & 255u; }
  float th(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }`;
const DITHER = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }';
// el recorte mantiene la cobertura en los mipmaps: el alfa crece con el nivel que se lee
const ALPHA = /* glsl */`float mipA(float a, vec2 dx, vec2 dy, float px){ float l = max(0.0, 0.5*log2(max(dot(dx, dx), dot(dy, dy))*px*px)); return min(1.0, a*(1.0 + l*0.12)); }`;
const CUTA = 0.42;
// luz envolvente y luz que atraviesa la hoja a contraluz, con parte de la sombra propia
const LEAFLIGHT = (cond) => `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  if (${cond}) {
    vec3 sl = directionalLights[0].color, sd = directionalLights[0].direction;
    float lit = clamp(directLight.color.g/max(sl.g, 1e-4), 0.0, 1.0), nl = dot(normal, sd);
    float wrap = clamp((nl + 0.5)/1.5, 0.0, 1.0) - clamp(nl, 0.0, 1.0), thru = pow(clamp(dot(-geometryViewDir, sd), 0.0, 1.0), 3.0);
    reflectedLight.directDiffuse += sl*material.diffuseColor*vec3(1.2, 1.25, 0.65)*RECIPROCAL_PI*(wrap*0.7*lit + (0.11 + thru*0.6)*(0.25 + 0.75*lit));
  }
  #endif`;
// el reflejo del entorno en la hoja no se aprecia y cuesta tanto como todo lo demás: solo se lee su luz difusa
const LIGHTMAPS = THREE.ShaderChunk.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', '');
const TINT = 'float r1 = th(floor(ip.xz*2.0)*0.013), r2 = th(ip.xz*0.021 + 7.7); vTint = (0.84 + 0.30*r1)*mix(vec3(0.94, 1.0, 1.05), vec3(1.07, 1.0, 0.86), r2);';

// ---- lejos: vértices comunes al color y a la sombra. En la sombra la "cámara" es la luz
const FARVERT = (depth) => /* glsl */`
  attribute float aKind; uniform vec4 uVeg; uniform vec2 uSize[8]; varying vec4 vF; varying vec2 vQ; flat varying float vW; varying float vFade; flat varying vec3 vR, vT; varying vec3 vTint; ${COMMON}
  vec3 vC; vec3 farPos(){
    vec3 ip = instanceMatrix[3].xyz; int sp = 5; ivec2 c = ivec2(floor(ip.xz*2.0));
    uint q = hh(c) < 30u ? hh(c + ivec2(17, 0)) : hh(ivec2(floor(ip.xz*0.01171875)));
    if (aKind < 0.5) sp = q < 120u ? 0 : (q < 178u ? 1 : 2); else if (aKind < 1.5) sp = q < 140u ? 3 : 4;
    vec3 to = ${depth ? 'vec3(viewMatrix[0].z, 0.0, viewMatrix[2].z)' : 'vec3(cameraPosition.x - ip.x, 0.0, cameraPosition.z - ip.z)'}; to = normalize(to + vec3(1e-5, 0.0, 0.0));
    float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);
    if (aKind < 0.5) { float fo = sx/sy; if (fo < 0.75) { sp = 6; sy /= 1.5; } else if (fo > 1.35) { sp = 7; sy *= 1.5; } }
    float az = atan(-dot(to.xz, instanceMatrix[2].xz), dot(to.xz, instanceMatrix[0].xz))/0.785398163 + 8.0, f = floor(az);
    vW = smoothstep(0.38, 0.62, az - f); vF = vec4(mod(f, 8.0), mod(f + 1.0, 8.0), float(sp), 0.0)/vec4(8.0, 8.0, 8.0, 1.0);
    vQ = vec2(uv.x, 1.0 - uv.y); vT = to; vR = cross(vec3(0.0, 1.0, 0.0), to); ${TINT} if (sp == 5) vTint *= 0.84;
    vFade = smoothstep(uVeg.z - uVeg.w, uVeg.z, distance(ip.xz, uVeg.xy));
    if (vFade <= ${depth ? '0.5' : '0.0'}) return vec3(0.0, -1e4, 0.0);
    vC = ip; return ip + vR*(uv.x - 0.5)*uSize[sp].x*sx + vec3(0.0, uv.y*uSize[sp].y*sy, 0.0);
  }`;
const FARFRAG = `uniform sampler2D uFarN; varying vec4 vF; varying vec2 vQ; flat varying float vW; varying float vFade; flat varying vec3 vR, vT; varying vec3 vTint; ${DITHER} ${ALPHA}
  vec2 cel(float f){ return vec2(f, vF.z) + clamp(vQ, 0.004, 0.996)*vec2(0.125, 1.0/8.0); }`;
function farMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: M.farC, roughness: 0.85, side: THREE.DoubleSide, alphaTest: CUTA, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uVeg = uVeg; sh.uniforms.uSize = M.size; sh.uniforms.uFarN = M.farN; sh.uniforms.uNight = G.uNight; sh.uniforms.uFar = F;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLuz; uniform float uNight;' + FAROLAS_GLSL + FARVERT(false)).replace('#include <begin_vertex>', 'vec3 fp = farPos(); vec3 transformed = fp; vLuz = uNight > 0.01 ? farLuz(fp) : 0.0;')
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(fp, 1.0); gl_Position = projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>', '#if defined(USE_SHADOWMAP) || defined(USE_ENVMAP)\nvec4 worldPosition = vec4(fp + vT*0.6, 1.0);\n#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0\n{ vec3 L = -normalize(vec3(directionalShadowMatrix[0][0].z, directionalShadowMatrix[0][1].z, directionalShadowMatrix[0][2].z)); float lh = max(length(L.xz), 0.2), s = dot(worldPosition.xz - vC.xz, L.xz/lh); worldPosition.xyz += L*clamp((0.7 - s)/lh, 0.0, 14.0); }   // su propia sombra es un cuadro plano: se lee por delante de él, o partiría la copa en dos\n#endif\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLuz; uniform float uNight;' + FARFRAG)
      .replace('#include <emissivemap_fragment>', LUZ)
      .replace('#include <map_fragment>', `vec2 dx = dFdx(vQ)*vec2(0.125, 1.0/8.0), dy = dFdy(vQ)*vec2(0.125, 1.0/8.0);
        vec4 f0 = textureGrad(map, cel(vF.x), dx, dy), f1 = textureGrad(map, cel(vF.y), dx, dy); float w1 = vW*f1.a/max(1e-3, (1.0 - vW)*f0.a + vW*f1.a);
        diffuseColor = vec4(mix(f0.rgb, f1.rgb, w1)*vTint*0.96, mipA(mix(f0.a, f1.a, vW), dx, dy, 2048.0)); if (vFade < 1.0 && ign(gl_FragCoord.xy) >= vFade) discard;`)
      .replace('#include <normal_fragment_maps>', `vec3 fn = mix(textureGrad(uFarN, cel(vF.x), dx, dy).xyz, textureGrad(uFarN, cel(vF.y), dx, dy).xyz, w1)*2.0 - 1.0;
        normal = normalize((viewMatrix*vec4(vR*fn.x + vec3(0.0, fn.y, 0.0) + vT*fn.z, 0.0)).xyz);`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.5; material.specularF90 = 0.06;')
      .replace('#include <lights_fragment_maps>', LIGHTMAPS).replace('#include <lights_fragment_end>', LEAFLIGHT('f0.g > f0.r*1.05'));
  };
  m.customProgramCacheKey = () => 'arbolLejos4';
  M.farDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: M.farC, alphaTest: 0.4, side: THREE.DoubleSide });
  M.farDepth.onBeforeCompile = (sh) => {
    sh.uniforms.uVeg = uVeg; sh.uniforms.uSize = M.size;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FARVERT(true)).replace('#include <begin_vertex>', 'vec3 fp = farPos(); vec3 transformed = fp;').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(fp, 1.0); gl_Position = projectionMatrix*mvPosition;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FARFRAG).replace('#include <map_fragment>', 'diffuseColor.a = texture2D(map, cel(vW < 0.5 ? vF.x : vF.y)).a;');
  };
  M.farDepth.customProgramCacheKey = () => 'arbolLejosS2';
  return m;
}

// de noche: la luz de las farolas cercanas (noche.js) y un resto del resplandor del pueblo
const LUZ = '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*vec3(1.0, 0.72, 0.42)*(vLuz*0.9 + uNight*0.085);';
// ---- cerca: árboles y matas con el mismo material. aMat = (oclusión, tono, balanceo, papel): papel 0-4 corteza, 5 hoja, 6 fronda, 7 seca, 8 dátiles, 9 acícula
const NEARVERT = (mata) => /* glsl */`
  attribute vec4 aMat; ${mata ? 'attribute float aVar, aTipo;' : ''} uniform float uTime; uniform vec4 uVeg; flat varying float vK; varying float vAO, vFade; varying vec3 vTint; ${COMMON}
  vec3 nearPos(vec3 p){
    vec3 ip = instanceMatrix[3].xyz; vK = floor(aMat.w + 0.5); vAO = aMat.x/255.0; float d = distance(ip.xz, uVeg.xy); ${TINT} if (vK < 4.5) vTint = vec3(0.86 + 0.28*r1);
    ${mata ? `vFade = 1.0; if (abs(aVar - aTipo) > 0.5) return vec3(0.0, -1e4, 0.0); p *= smoothstep(uVeg.z, uVeg.z*0.72, d); vTint = mix(vec3(0.78, 0.74, 0.70), vec3(1.18, 1.12, 1.0), r1)*mix(vec3(1.0), vec3(0.95, 1.06, 0.88), step(0.8, r2));` : 'vFade = 1.0 - smoothstep(uVeg.z - uVeg.w, uVeg.z, d);'}
    vTint *= aMat.y/127.0*(vK == 9.0 ? 0.84 : 1.0);
    float ph = ip.x*0.13 + ip.z*0.11, s = aMat.z/255.0*${mata ? '0.05' : '0.065'}, gust = 0.7 + 0.3*sin(uTime*0.37 + ph*0.2);
    p.x += sin(uTime*1.3 + ph)*s*gust*(1.0 + 0.35*sin(uTime*3.1 + position.y*1.7 + position.x)); p.z += cos(uTime*1.1 + ph)*s*0.6*gust; p.y += sin(uTime*2.7 + position.x*2.0 + position.z*1.3)*s*0.3;
    return p;
  }`;
// uVer: el vehículo visto desde la cámara; lo que se interponga entre los dos se abre para no taparlo
const uVer = { value: new THREE.Vector4(0, 0, -1, 0) };
const NEARFRAG = `uniform vec4 uVer; uniform mediump sampler2DArray uBark, uBarkN; flat varying float vK; varying float vAO, vFade; varying vec3 vTint; ${DITHER} ${ALPHA}`;
function nearMaterial(mata) {
  const u = mata ? uMata : uVeg, key = mata ? 'mata3' : 'arbolCerca3';
  const m = new THREE.MeshStandardMaterial({ map: M.col, normalMap: M.nor, roughness: 0.8, side: THREE.DoubleSide, alphaTest: CUTA, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: G.uTime, uVeg: u, uBark: M.bark, uBarkN: M.barkN, uVer, uNight: G.uNight, uFar: F });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLuz; uniform float uNight;' + FAROLAS_GLSL + NEARVERT(mata)).replace('#include <begin_vertex>', 'vec3 transformed = nearPos(position); vLuz = uNight > 0.01 ? farLuz((instanceMatrix*vec4(transformed, 1.0)).xyz) : 0.0;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLuz; uniform float uNight;' + NEARFRAG)
      .replace('#include <emissivemap_fragment>', LUZ)
      .replace('#include <map_fragment>', `bool wood = vK < 4.5; vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), plano = normalize(cross(sx, sy)); vec4 tx = texture2D(map, vMapUv);
        if (wood) tx = vec4(textureGrad(uBark, vec3(vMapUv, vK), ux, uy).rgb, 1.0);
        else {
          tx.a = mipA(tx.a, ux, uy, 2048.0); if (tx.a < 0.3) discard;
          // las tarjetas vistas de canto se deshacen: no asoman como láminas
          if (vK < 5.5 || vK > 8.5) tx.a *= smoothstep(${mata ? '0.05, 0.3' : '0.10, 0.42'}, abs(dot(plano, normalize(vViewPosition))));
          if (vK == 7.0) tx.rgb = mix(vec3(tx.g), tx.rgb, 0.4)*vec3(1.75, 1.32, 0.92); else if (vK == 8.0) tx.rgb *= vec3(1.3, 0.62, 0.16);
        }
        diffuseColor = vec4(tx.rgb*vTint*(wood ? vAO : 0.32 + 0.68*vAO), tx.a); float ver = vFade;
        if (uVer.w > 0.5) { vec3 q = -vViewPosition; float L2 = dot(uVer.xyz, uVer.xyz), k = clamp(dot(q, uVer.xyz)/L2, 0.0, 1.0); if (k < 0.86) ver = min(ver, 0.1 + 0.9*smoothstep(1.3, 2.7, distance(q, uVer.xyz*k))); }
        if (ver < 1.0 && ign(gl_FragCoord.xy) < 1.0 - ver) discard;`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '').replace('mat3 tbn = getTangentFrame( - vViewPosition, normal,', 'mat3 tbn = getTangentFrame( - vViewPosition, vK < 4.5 ? normal : plano*faceDirection,'))
      .replace('#include <normal_fragment_maps>', `vec3 mn = (wood ? textureGrad(uBarkN, vec3(vMapUv, vK), ux, uy).xyz : textureGrad(normalMap, vMapUv, ux, uy).xyz)*2.0 - 1.0;
        normal = normalize(normal + (tbn[0]*mn.x - tbn[1]*mn.y)*(wood ? 1.3 : 0.55));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = wood ? 0.92 : (vK > 6.5 ? 0.9 : 0.62);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (!wood) { material.specularColor *= 0.7*vAO; material.specularF90 = 0.10*vAO; }')
      .replace('#include <lights_fragment_maps>', LIGHTMAPS).replace('#include <lights_fragment_end>', LEAFLIGHT('!wood'));
  };
  m.customProgramCacheKey = () => key;
  const s = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: M.col, alphaTest: 0.4, side: THREE.DoubleSide });
  s.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: G.uTime, uVeg: u });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + NEARVERT(mata)).replace('#include <begin_vertex>', 'vec3 transformed = nearPos(position); if (vFade < 0.5) transformed = vec3(0.0, -1e4, 0.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vK;').replace('#include <map_fragment>', 'if (vK > 4.5) diffuseColor.a = texture2D(map, vMapUv).a;');
  };
  s.customProgramCacheKey = () => key + 'S';
  return [m, s];
}

// ---------------------------------------------------------------- lo que rodea a la cámara
const inPoly = (x, z, p) => { let r = false; for (let i = 0, j = p.length / 2 - 1; i < p.length / 2; j = i++) { const a = p[i * 2 + 1], b = p[j * 2 + 1]; if ((a > z) !== (b > z) && x < (p[j * 2] - p[i * 2]) * (z - a) / (b - a) + p[i * 2]) r = !r; } return r; };
const WILD = { scrub: 1, bare: 0.75, wetland: 0.9, rock: 0.35, forest: 0.45, farmland: 0.05, industrial: -1, residential: -1 };   // densidad de matas por tipo de suelo; -1: lo decide el color
const TILE = 14, STEP = 0.8, SIZE = 500;                                                  // SIZE = lado del trozo de world.js
let VEG = null;

// Llamar una vez por fotograma, después de world.update(). Sin modelos no hace nada.
const tmpV = new THREE.Vector3();
export function updateVegetation(world, cam, camera, target) {
  if (!M) return;
  if (camera && target) { camera.updateMatrixWorld(); tmpV.copy(target).applyMatrix4(camera.matrixWorldInverse); const l = tmpV.length(); uVer.value.set(tmpV.x, tmpV.y, tmpV.z, l > 4 && l < 24 ? 1 : 0); } else uVer.value.w = 0;
  if (!VEG || VEG.world !== world) setup(world);
  const v = VEG, dx = cam.x - v.x, dz = cam.z - v.z; v.t++;
  const moved = dx * dx + dz * dz > 2.2;
  if (moved || v.t % 20 === 0) nearTrees(v, cam);
  if (v.pots && moved) planters(v, cam);
  if (v.R) scrub(v, cam, moved);
  if (moved) { v.x = cam.x; v.z = cam.z; }
}

function setup(world) {
  if (VEG) for (const m of [...VEG.near, VEG.mata, VEG.pots]) { m?.removeFromParent(); m?.dispose(); }
  // topes por calidad (alta, media, equilibrada, baja): árboles cercanos, su radio, matas y su radio
  const q = world.q, [cap, N, capM, R] = q.msaa >= 4 ? [70, 62, 2600, 46] : q.tex >= 1024 ? [32, 40, 1400, 38] : q.tex >= 512 ? [20, 32, 700, 30] : [10, 22, 0, 0], [mat, dep] = nearMaterial(false), [mm] = nearMaterial(true);
  const mk = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.castShadow = !!shadow; o.customDepthMaterial = shadow || undefined; o.receiveShadow = true; world.scene.add(o); return o; };
  const parts = SCRUB.map((s, i) => { const g = M.geo[s].clone(); g.setAttribute('aVar', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1)); return g; }), scrubGeo = mergeGeometries(parts);
  scrubGeo.setAttribute('aTipo', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capM)), 1));
  VEG = { world, t: 0, x: 1e9, z: 1e9, cap, capM, N, R, soil: new WeakMap(), tiles: new Map(), dirty: true,
    near: SPECIES.map(s => mk(M.geo[s], mat, cap, dep)), mata: mk(scrubGeo, mm, Math.max(1, capM)) };
  const P = propModels(); if (P) { VEG.pots = mk(P.geo.jardinera, P.mat, POTS); VEG.pots.castShadow = true; }
}

function nearTrees(v, cam) {
  const list = [], R = v.N;
  for (const c of v.world.chunks.values()) {
    if (cam.x < c.x0 - R || cam.x > c.x0 + SIZE + R || cam.z < c.z0 - R || cam.z > c.z0 + SIZE + R) { for (const o of c.objs) if (o.userData.tree) o.customDepthMaterial ||= M.farDepth; continue; }
    for (const o of c.objs) if (o.userData.tree) {
      o.customDepthMaterial ||= M.farDepth; const A = o.instanceMatrix.array, kind = o.geometry.attributes.aKind.array[0];
      for (let i = 0, k = 0; i < o.count; i++, k += 16) { const d = Math.hypot(A[k + 12] - cam.x, A[k + 14] - cam.z); if (d < R) list.push([d, A, k, kind]); }
    }
  }
  list.sort((a, b) => a[0] - b[0]);
  uVeg.value.set(cam.x, cam.z, list.length > v.cap ? list[v.cap][0] : R, 7);     // con muchos árboles el radio se encoge: nunca hay más de `cap`
  for (const m of v.near) m.count = 0;
  for (const [, A, k, kind] of list.slice(0, v.cap)) { const fo = kind === 0 ? forma(A, k) : -1, m = v.near[fo < 0 ? speciesAt(kind, A[k + 12], A[k + 14]) : fo], q = 16 * m.count++; m.instanceMatrix.array.set(A.subarray(k, k + 16), q); if (fo > 0) m.instanceMatrix.array[q + 5] *= fo === 6 ? 1 / 1.5 : 1.5; }
  for (const m of v.near) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } }
}

// jardineras que cierran las terrazas de los bares por los dos lados; sus plantas se siembran con el matorral
const POTS = 28;
function planters(v, cam) {
  const by = v.world.signage?.terrBy, o = v.pots, L = []; if (!by) return;
  for (const c of v.world.chunks.values()) {
    if (cam.x < c.x0 - 60 || cam.x > c.x0 + SIZE + 60 || cam.z < c.z0 - 60 || cam.z > c.z0 + SIZE + 60) continue;
    for (const [x, z, a, w, depth] of by.get?.(c.k ?? v.world.d.key(...v.world.d.chunkOf(c.x0 + 1, c.z0 + 1))) || []) {
      const d = Math.hypot(x - cam.x, z - cam.z); if (d > 60 || depth < 1.6) continue;
      for (const s of [-1, 1]) { const e = s * (w / 2 + 0.05), n = Math.min(depth - 0.7, 1.5); L.push([d, x + Math.cos(a) * e + Math.sin(a) * n, z - Math.sin(a) * e + Math.cos(a) * n, a + Math.PI / 2]); }
    }
  }
  L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, POTS); v.potList = L; v.dirty = true; o.count = L.length; o.visible = L.length > 0;
  L.forEach(([, x, z, r], i) => { const A = o.instanceMatrix.array, q = i * 16, c = Math.cos(r), s = Math.sin(r); A.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, v.world.T.heightAt(x, z) + CURB, z, 1], q); L[i].push(A[q + 13]); }); o.instanceMatrix.needsUpdate = true;
}

// color del suelo pintado de un trozo, a 2 m por píxel: dice si hay tierra o pavimento
function soilOf(v, c) {
  const im = c.objs[0]?.material?.map?.image; if (!im) return null;
  let s = v.soil.get(c); if (s && s.im === im) return s;
  const e = document.createElement('canvas'); e.width = e.height = 250; const x = e.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 250, 250);
  s = { im, d: x.getImageData(0, 0, 250, 250).data }; v.soil.set(c, s); return s;
}

// matas de una loseta de TILE metros: [x, y, z, giro, escala, tipo, rango]; null si el trozo aún no está listo
function sowTile(v, i, j) {
  const w = v.world, d = w.d, x0 = i * TILE, z0 = j * TILE, [ci, cj] = d.chunkOf(x0 + TILE / 2, z0 + TILE / 2), k = d.key(ci, cj), c = w.chunks.get(k);
  if (!c || c.lod !== 0 || c.waitOrtho || (c.tasks && c.tasks.length > 9)) return null;      // la acera es de las primeras tareas del trozo
  const soil = soilOf(v, c); if (!soil) return null;
  const rnd = mulberry((i * 73856093 ^ j * 19349663) >>> 0), out = [], T = w.T, sw = c.swGrid, areas = d.areasBy[k].filter(a => a.bbox[0] < x0 + TILE && a.bbox[2] > x0 && a.bbox[1] < z0 + TILE && a.bbox[3] > z0);
  const paths = d.roadsBy[k].filter(r => !DRIVABLE.has(r.kind) || r.unpaved), built = (x, z, m) => { for (const b of d.buildingsNear(x, z)) if (x > b.bbox[0] - m && x < b.bbox[2] + m && z > b.bbox[1] - m && z < b.bbox[3] + m && (inPoly(x, z, b.p) || inPoly(x + m, z, b.p) || inPoly(x - m, z, b.p) || inPoly(x, z + m, b.p) || inPoly(x, z - m, b.p))) return true; return false; };
  const mask = (x, z) => { const r = c.maskRes, a = Math.floor((x - c.x0) / SIZE * r), b = Math.floor((z - c.z0) / SIZE * r); return a < 0 || b < 0 || a >= r || b >= r ? 0 : (b * r + a) * 4; };
  const walk = (x, z) => sw && onSidewalk(sw, x, z), firmes = zonasDe(d.X0 + ci * SIZE, d.Z0 + cj * SIZE, SIZE).zonas;   // soleras, plazas y parques cuidados: ahí no crecen matojos
  for (let a = 0; a < TILE / STEP; a++) for (let b = 0; b < TILE / STEP; b++) {
    const x = x0 + (a + rnd()) * STEP, z = z0 + (b + rnd()) * STEP, r = rnd(), o = mask(x, z), asph = c.maskData[o] > 60;
    if (T.sdAt(x, z) < 4 || firmes.some(q => x > q.bb[0] && x < q.bb[2] && z > q.bb[1] && z < q.bb[3] && inPoly(x, z, q.poly.flat()))) continue;
    if (asph || walk(x, z)) {
      // hierbas en la junta del bordillo: solo donde la acera acaba junto a la calzada
      if (asph || r > 0.09 || !(!walk(x + 0.5, z) || !walk(x - 0.5, z) || !walk(x, z + 0.5) || !walk(x, z - 0.5))) continue;
      let q = null; for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let t = 0; while (t < 0.7 && walk(x + ex * t, z + ez * t)) t += 0.08; if (t < 0.7 && (!q || t < q[2])) q = [x + ex * t, z + ez * t, t, ex, ez]; }
      if (q) out.push(q[0] + q[3] * 0.05, T.heightAt(q[0], q[1]) - 0.01, q[1] + q[4] * 0.05, r * 600, 0.35 + rnd() * 0.45, r < 0.05 ? 3 : 2, rnd());
      continue;
    }
    let den = -1; for (const ar of areas) if (inPoly(x, z, ar.p)) { const q = WILD[ar.cls]; if (q < 0) continue; if (q === undefined) { den = 0; break; } den = Math.max(den, q); }
    if (den === 0) continue;
    // sin zona declarada (solares, márgenes): tierra según la foto aérea y lejos de las casas
    const px = Math.min(249, Math.max(0, Math.floor((x - c.x0) / 2))), pz = Math.min(249, Math.max(0, Math.floor((z - c.z0) / 2))), p = (pz * 250 + px) * 4, R = soil.d[p], Gg = soil.d[p + 1], B = soil.d[p + 2];
    if (den < 0) { if (c.maskData[o + 2] > 60) continue;  if (R - B < 16 || R < Gg || R > 205 || built(x, z, 4.5)) continue; den = 0.8; } else if (built(x, z, 1.2)) continue;
    // calvas de tierra: manchas grandes, como en la foto de San Pedro
    const n = Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2.1) * Math.sin(z * 0.27 + Math.sin(x * 0.13) * 1.7); if (r > den * (0.62 + 0.5 * n)) continue;
    if (paths.some(q => { for (let s = 0; s < q.p.length - 2; s += 2) { const ax = q.p[s], az = q.p[s + 1], ex = q.p[s + 2] - ax, ez = q.p[s + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < q.width / 2 + 0.3) return true; } return false; })) continue;
    const t = rnd(), g = Gg > R * 0.97 ? 0.25 : 0.05; out.push(x, T.heightAt(x, z) - 0.05, z, rnd() * 6.283, (0.55 + rnd() * 0.75) * (0.85 + 0.3 * n), t < g ? 3 : t < 0.34 ? 2 : t < 0.68 ? 0 : 1, rnd());
  }
  return out;
}

function scrub(v, cam, moved) {
  const R = v.R, i0 = Math.floor((cam.x - R) / TILE), i1 = Math.floor((cam.x + R) / TILE), j0 = Math.floor((cam.z - R) / TILE), j1 = Math.floor((cam.z + R) / TILE), want = [];
  if (moved || v.wait) {
    v.wait = false;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (!v.tiles.has(i + ',' + j)) want.push([Math.hypot((i + 0.5) * TILE - cam.x, (j + 0.5) * TILE - cam.z), i, j]);
    want.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let n = 0;
    for (const [, i, j] of want) { if (n && performance.now() - t0 > 1.5) { v.wait = true; break; } const s = sowTile(v, i, j); n++; if (s) { v.tiles.set(i + ',' + j, s); v.dirty = true; } else v.wait = true; }
    if (v.tiles.size > 220) for (const k of v.tiles.keys()) { const [i, j] = k.split(',').map(Number); if (i < i0 - 3 || i > i1 + 3 || j < j0 - 3 || j > j1 + 3) v.tiles.delete(k); }
  }
  if (!moved && !v.dirty) return;
  v.dirty = false; uMata.value.set(cam.x, cam.z, R, 0);
  let total = 0; const use = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const s = v.tiles.get(i + ',' + j); if (s) { use.push([Math.hypot((i + 0.5) * TILE - cam.x, (j + 0.5) * TILE - cam.z), s]); total += s.length / 7; } }
  use.sort((a, b) => a[0] - b[0]);            // de cerca a lejos: lo tapado se descarta antes de sombrearlo
  const keep = v.capM / Math.max(total, 1), m = v.mata, A = m.instanceMatrix.array, K = m.geometry.attributes.aTipo.array; let n = 0;
  const put = (x, y, z, r, sc, h, k) => { const o = 16 * n, c = Math.cos(r) * sc, e = Math.sin(r) * sc; K[n++] = k; A[o] = c; A[o + 1] = 0; A[o + 2] = -e; A[o + 3] = 0; A[o + 4] = 0; A[o + 5] = h; A[o + 6] = 0; A[o + 7] = 0; A[o + 8] = e; A[o + 9] = 0; A[o + 10] = c; A[o + 11] = 0; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1; };
  for (const [d, x, z, r, y] of v.potList || []) if (d < R) for (let k = -2; k <= 2 && n < v.capM; k++) { const h = k % 2 ? 0.55 : 1.15; put(x + Math.cos(r) * k * 0.19, y + 0.42, z - Math.sin(r) * k * 0.19, r + k * 1.9, h, h, k % 2 ? 1 : 3); }
  for (const [, s] of use) for (let q = 0; q < s.length && n < v.capM; q += 7) if (s[q + 6] <= keep && Math.hypot(s[q] - cam.x, s[q + 2] - cam.z) <= R) put(s[q], s[q + 1], s[q + 2], s[q + 3], s[q + 4], s[q + 4] * (0.8 + s[q + 6] * 0.4), s[q + 5]);
  m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.aTipo.needsUpdate = true;
}

// ================================================================ reserva: árboles sin modelos
const AW = 2048, AH = 1024, CUT = 0.45;
// celdas del atlas en píxeles [x, y, ancho, alto]; van alineadas a 256 para que no se mezclen en los mipmaps
const C_FICUS = [0, 0, 512, 512], C_ORANGE = [512, 0, 512, 512], C_MULBERRY = [1024, 0, 512, 512], C_PINE = [1536, 0, 512, 512];
const C_DATE = [0, 512, 1024, 256], C_FAN = [0, 768, 1024, 256];
const C_BARK = [1024, 512, 256, 512], C_PINEBARK = [1280, 512, 256, 512], C_DATEBARK = [1536, 512, 256, 512], C_FANBARK = [1792, 512, 256, 512];
const LEAFY = [C_FICUS, C_ORANGE, C_MULBERRY, C_PINE, C_DATE, C_FAN];
// papel de cada vértice (atributo aFol): madera, hoja que cambia de especie, fronda, faldón, faldón solo de washingtonia, racimo solo de datilera
const WOOD = 0, LEAF = 1, FROND = 2, SKIRT = 3, FANSKIRT = 4, DATES = 5, NEEDLE = 6, STIPE = 7;

const rgb = (c, k = 1, a = 1) => `rgba(${c.map(v => Math.max(0, Math.min(255, v * k)) | 0).join(',')},${a})`;

// ---------------------------------------------------------------- dibujo del atlas
function drawAtlas() {
  const c = document.createElement('canvas'); c.width = AW; c.height = AH;
  const x = c.getContext('2d', { willReadFrequently: true }), rnd = mulberry(91);
  const inCell = ([x0, y0, w, h], f) => { x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip(); x.translate(x0, y0); f(w, h); x.restore(); };
  const vary = (col, dry) => {
    if (rnd() < dry) return [100 + rnd() * 24, 90 + rnd() * 18, 58 + rnd() * 14];
    const k = 0.8 + rnd() * 0.4, y = rnd() * rnd() * 0.35;      // brillo y algo de amarillo
    return [col[0] * k * (1 + y), col[1] * k * (1 + y * 0.35), col[2] * k * (1 - y * 0.4)];
  };
  // hoja con punta, dos mitades con distinta luz, más clara hacia la punta, y nervio; ninguna toca el borde de la celda
  const leaf = (px, py, a, L, W, col, k) => {
    const ca = Math.cos(a), sa = Math.sin(a), inside = (v) => v > 7 && v < 505; if (!inside(px + ca * L) || !inside(py + sa * L) || !inside(px) || !inside(py)) return;
    const P = (u, v) => [px + ca * u - sa * v, py + sa * u + ca * v], tip = P(L, 0);
    const up = Math.sin(a + Math.PI / 2) < 0 ? 1 : -1;
    for (const s of [1, -1]) {
      const g = x.createLinearGradient(px, py, ...tip), q = k * (s === up ? 1.08 : 0.88);
      g.addColorStop(0, rgb(col, q * 0.72)); g.addColorStop(0.55, rgb(col, q)); g.addColorStop(1, rgb(col, q * 1.14)); x.fillStyle = g;
      x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(...P(L * 0.22, W * 0.62 * s), ...P(L * 0.68, W * 0.6 * s), ...tip); x.closePath(); x.fill();
    }
    x.strokeStyle = rgb([col[0] * 1.2 + 12, col[1] * 1.15 + 12, col[2] * 1.2 + 10], k, 0.6); x.lineWidth = Math.max(0.7, W * 0.045);
    x.beginPath(); x.moveTo(px, py); x.lineTo(...P(L * 0.86, 0)); x.stroke();
  };
  // ramillas cortas y desordenadas que tiran hacia fuera; tres capas, las de detrás más oscuras
  const spray = (w, h, layers, twigs, gap, put, twigCol) => {
    const ph = rnd() * 6.28, edge = (a) => w * (0.385 + 0.055 * Math.sin(a * 3 + ph) + 0.035 * Math.sin(a * 7 + ph * 2));
    for (let l = 0; l < layers; l++) {
      if (l) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(12,16,8,0.30)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
      for (let t = 0; t < twigs; t++) {
        const a0 = (t * 2.399963 + rnd()) + l * 0.7, R = edge(a0) * (0.62 + rnd() * 0.42), r0 = R * Math.pow(t / twigs, 0.6) * 0.82;
        const mid = t < twigs * 0.25; let a = a0 + (mid ? 2 + rnd() * 2.3 : (rnd() - 0.5) * 1.7), px = w / 2 + Math.cos(a0) * r0, py = h / 2 + Math.sin(a0) * r0;
        const len = mid ? w * 0.17 : Math.max(w * 0.11, R - r0), n = Math.max(4, Math.round(len / gap)), st = len / n, pts = [];
        for (let i = 0; i <= n; i++) { pts.push([px, py, a]); a += (rnd() - 0.5) * 0.28; px += Math.cos(a) * st; py += Math.sin(a) * st; }
        x.strokeStyle = rgb(twigCol, 0.7 + l * 0.15); x.lineWidth = 2.2; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
        put(pts, 0.62 + 0.19 * l + (rnd() - 0.5) * 0.12, l);
      }
    }
  };
  const broad = (cell, col, L, W, dry, layers, twigs, gap, extra) => inCell(cell, (w, h) => {
    spray(w, h, layers, twigs, gap, (pts, k) => {
      pts.forEach((p, i) => {
        for (const s of [1, -1]) if (rnd() < 0.86) leaf(p[0] + (rnd() - 0.5) * 6, p[1] + (rnd() - 0.5) * 6, p[2] + s * (0.4 + rnd() * 1.1), L * (0.75 + rnd() * 0.45), W * (0.8 + rnd() * 0.4), vary(col, dry), k);
        if (i === pts.length - 1) leaf(p[0], p[1], p[2], L, W, vary(col, 0), k * 1.1);
      });
    }, [92, 78, 58]);
    extra?.(w, h);
  });
  broad(C_FICUS, [80, 96, 54], 23, 13, 0.008, 3, 40, 12);
  broad(C_ORANGE, [66, 88, 38], 28, 14, 0.006, 3, 32, 14, (w, h) => {
    for (let i = 0; i < 9; i++) {
      const a = rnd() * 6.28, r = (0.12 + rnd() * 0.25) * w, px = w / 2 + Math.cos(a) * r, py = h / 2 + Math.sin(a) * r, R = 9 + rnd() * 3;
      const g = x.createRadialGradient(px - R * 0.3, py - R * 0.4, R * 0.1, px, py, R);
      g.addColorStop(0, '#d98a35'); g.addColorStop(0.6, '#c26a1c'); g.addColorStop(1, '#7d430f');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, R, 0, 6.3); x.fill();
      for (let k = 0; k < 3; k++) leaf(px + (rnd() - 0.5) * R, py - R * 0.9, 1.57 + (rnd() - 0.5) * 2.6, 24, 15, vary([66, 88, 38], 0), 0.95);
    }
  });
  broad(C_MULBERRY, [84, 99, 55], 30, 22, 0.01, 3, 30, 14);
  // pino carrasco: ramillas claras con acículas cortas y finas en pincel
  inCell(C_PINE, (w, h) => {
    spray(w, h, 3, 60, 13, (pts, k) => {
      pts.forEach((p, i) => {
        const end = i / (pts.length - 1), n = end < 0.15 ? 3 : 5 + end * 9;
        for (let j = 0; j < n; j++) {
          if (Math.hypot(p[0] - w / 2, p[1] - h / 2) > w * 0.42) break;
          const col = vary([90, 103, 62], 0.015), b = p[2] + (rnd() - 0.5) * 2.3, L = 20 + rnd() * 18;
          x.strokeStyle = rgb(col, k * (0.72 + rnd() * 0.6)); x.lineWidth = 1.1 + rnd() * 0.6;
          x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[0] + Math.cos(b) * L * 0.5, p[1] + Math.sin(b) * L * 0.5, p[0] + Math.cos(b + 0.15) * L, p[1] + Math.sin(b + 0.15) * L); x.stroke();
        }
      });
    }, [120, 104, 82]);
  });
  // fronda de datilera (a lo largo de u): raquis y foliolos rígidos hacia delante, cada uno con su luz
  inCell(C_DATE, (w, h) => {
    const cy = h / 2;
    for (let l = 0; l < 2; l++) for (let i = 0; i < 62; i++) {
      const t = (i + rnd() * 0.8) / 62, px = 60 + t * (w - 100), len = h * 0.47 * Math.min(1, 0.35 + t * 3.2) * Math.pow(1 - t * t * 0.86, 0.6);
      for (const s of [-1, 1]) {
        if (rnd() < 0.05) continue;
        const fwd = 0.5 + t * 0.9 + (rnd() - 0.5) * 0.7, ex = px + len * fwd, ey = cy + s * len * (0.8 + rnd() * 0.2), wd = 2.9 + rnd() * 1.5, col = vary([92, 106, 72], 0.01), k = (l ? 0.98 : 0.66) + (s > 0 ? 0 : 0.1);
        x.fillStyle = rgb(col, k);
        x.beginPath(); x.moveTo(px - wd, cy); x.quadraticCurveTo(px + len * fwd * 0.42 - wd, cy + s * len * 0.52, ex, ey); x.quadraticCurveTo(px + len * fwd * 0.5 + wd, cy + s * len * 0.44, px + wd, cy); x.fill();
      }
    }
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#8f7f50'); g.addColorStop(0.4, '#8c8c58'); g.addColorStop(1, '#6d7a48');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, cy - 9); x.lineTo(w - 30, cy - 1.5); x.lineTo(w - 30, cy + 1.5); x.lineTo(0, cy + 9); x.fill();
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { x.strokeStyle = '#7f7a4c'; x.lineWidth = 2; x.beginPath(); x.moveTo(12 + i * 6, cy); x.lineTo(30 + i * 7, cy + s * (14 + i * 4)); x.stroke(); }
  });
  // hoja de washingtonia: pecíolo largo y abanico plegado con los segmentos abiertos en la punta
  inCell(C_FAN, (w, h) => {
    const cy = h / 2, hx = w * 0.63, N = 40;
    const g = x.createLinearGradient(0, 0, hx, 0); g.addColorStop(0, '#7a5a38'); g.addColorStop(0.35, '#7f8450'); g.addColorStop(1, '#7c8a4c');
    x.fillStyle = g; x.beginPath(); x.moveTo(0, cy - 15); x.lineTo(hx + 10, cy - 9); x.lineTo(hx + 10, cy + 9); x.lineTo(0, cy + 15); x.fill();
    for (let l = 0; l < 2; l++) for (let i = 0; i < N; i++) {
      const f = (i + 0.5) / N * 2 - 1, a = f * 2.15 + (rnd() - 0.5) * 0.05, R = w * 0.35 * (1 - 0.22 * Math.abs(f)) * (l ? 0.84 + rnd() * 0.18 : 0.78);
      const ex = Math.cos(a) * R, ey = Math.sin(a) * Math.min(R, h * 0.5) * (Math.abs(f) > 0.35 ? 0.97 : 1), col = vary([90, 106, 64], 0.03), k = (l ? 1 : 0.68) * (i % 2 ? 1.1 : 0.84);
      const nx = -ey / Math.hypot(ex, ey), ny = ex / Math.hypot(ex, ey), wd = 7;
      x.fillStyle = rgb(col, k); x.beginPath(); x.moveTo(hx, cy); x.lineTo(hx + ex * 0.48 + nx * wd, cy + ey * 0.48 + ny * wd); x.lineTo(hx + ex, cy + ey); x.lineTo(hx + ex * 0.48 - nx * wd, cy + ey * 0.48 - ny * wd); x.fill();
    }
  });
  // cortezas píxel a píxel con ruido que cierra a lo ancho; en el sombreador la luminosidad hace también de relieve
  const T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = rnd();
  const sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  const noise = (u, v, nx, ny, s) => {          // u, v en 0…1; nx, ny celdas por lado
    const a = u * nx, b = v * ny, i = Math.floor(a), j = Math.floor(b); let f = a - i, g = b - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    const h = (p, q) => T[((((p % nx) + nx) % nx) * 73 + q * 179 + s * 911) & 4095], l = h(i, j), m = h(i, j + 1);
    return (l + (h(i + 1, j) - l) * f) * (1 - g) + (m + (h(i + 1, j + 1) - m) * f) * g;
  };
  const bark = ([x0, y0, w, h], f) => {
    const im = x.createImageData(w, h), D = im.data;
    for (let y = 0, o = 0; y < h; y++) for (let i = 0; i < w; i++, o += 4) { const [r, g, b] = f(i / w, y / h); D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255; }
    x.putImageData(im, x0, y0);
  };
  const tone = (a, b, t, k) => [0, 1, 2].map(i => (a[i] + (b[i] - a[i]) * t) * k);
  // ficus: gris liso con manchas, estrías finas y lenticelas
  bark(C_BARK, (u, v) => {
    const wv = u + (noise(u, v, 4, 6, 1) - 0.5) * 0.10, st = 1 - Math.abs(noise(wv + 1, v, 15, 5, 2) * 2 - 1), fi = noise(wv + 1, v, 60, 34, 3), gr = noise(u, v, 128, 256, 4);
    const spot = noise(u, v, 5, 8, 5) * 0.6 + noise(u, v, 13, 24, 6) * 0.4, len = sm(0.72, 0.9, noise(u, v, 12, 95, 7));
    return tone([112, 104, 92], [150, 144, 130], sm(0.3, 0.7, spot), 0.80 + fi * 0.16 + gr * 0.14 - sm(0.8, 1, st) * 0.13 * fi - len * 0.14);
  });
  // pino: placas alargadas (celdas) grises con el surco rojizo y oscuro
  const NX = 10, NY = 11;
  bark(C_PINEBARK, (u, v) => {
    const a = (u + (noise(u, v, 9, 16, 8) - 0.5) * 0.05 + (noise(u, v, 34, 70, 18) - 0.5) * 0.035) * NX, b = (v + (noise(u, v, 9, 16, 9) - 0.5) * 0.06 + (noise(u, v, 34, 70, 19) - 0.5) * 0.03) * NY, i = Math.floor(a), j = Math.floor(b); let d1 = 9, d2 = 9, id = 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const k = ((((i + p) % NX) + NX) % NX) * 31 + (j + q + 2) * 57, dx = i + p + T[k & 4095] - a, dy = j + q + T[(k + 1777) & 4095] - b, d = Math.hypot(dx, dy * 0.8);
      if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
    }
    const cr = sm(0.0, 0.34, d2 - d1), fl = noise(u, v, 26, 60, 10), gr = noise(u, v, 128, 256, 11), n = T[(id + 333) & 4095];
    return tone([84, 68, 57], tone([116, 105, 95], [130, 112, 97], n, 1), cr, 0.70 + 0.16 * cr * n + fl * 0.34 + gr * 0.18);
  });
  inCell(C_DATEBARK, (w, h) => {
    x.fillStyle = '#4c4034'; x.fillRect(0, 0, w, h);
    // tabalas: bases de hoja cortadas, en espiral, cada una con su corte claro y su sombra debajo
    const nx = 6, ny = 13, cw = w / nx, ch = h / ny;
    for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) {
      const px = (i + (j & 1) * 0.5) * cw + cw / 2 + (rnd() - 0.5) * 7, py = j * ch + ch / 2 + (rnd() - 0.5) * 9, k = 0.72 + rnd() * 0.4;
      x.fillStyle = 'rgba(28,22,17,0.85)'; x.beginPath(); x.ellipse(px, py + 6, cw * 0.56, ch * 0.62, 0, 0, 6.3); x.fill();
      x.fillStyle = rgb([128, 112, 90], k); x.beginPath(); x.moveTo(px - cw * 0.52, py + ch * 0.3); x.quadraticCurveTo(px, py + ch * 0.62, px + cw * 0.52, py + ch * 0.3); x.lineTo(px + cw * 0.26, py - ch * 0.5); x.lineTo(px - cw * 0.26, py - ch * 0.5); x.fill();
      x.fillStyle = rgb([148, 131, 107], k); x.beginPath(); x.ellipse(px, py + ch * 0.24, cw * 0.38, ch * 0.12, (rnd() - 0.5) * 0.3, 0, 6.3); x.fill();
      for (let f = 0; f < 9; f++) { x.strokeStyle = `rgba(60,48,36,${0.2 + rnd() * 0.35})`; x.lineWidth = 1; const fx = px + (rnd() - 0.5) * cw * 0.8; x.beginPath(); x.moveTo(fx, py - ch * 0.4); x.lineTo(fx + (rnd() - 0.5) * 5, py + ch * 0.4); x.stroke(); }
    }
    for (let i = 0; i < 2600; i++) { const v = rnd() < 0.65 ? 20 + rnd() * 30 : 150 + rnd() * 70; x.fillStyle = `rgba(${v | 0},${v * 0.94 | 0},${v * 0.86 | 0},${0.25 * rnd()})`; x.fillRect(rnd() * w - 3, rnd() * h - 7, 1 + rnd() * 3, 1 + rnd() * 7); }
  });
  // washingtonia: gris con cicatrices anulares muy juntas y grietas verticales
  bark(C_FANBARK, (u, v) => {
    const r = v * 46 + (noise(u, v, 5, 12, 12) - 0.5) * 0.8 + (noise(u, v, 24, 60, 20) - 0.5) * 0.7, t = r - Math.floor(r), fi = noise(u, v, 70, 60, 13), gr = noise(u, v, 128, 256, 14);
    const cr = sm(0.88, 1, 1 - Math.abs(noise(u + (noise(u, v, 6, 20, 15) - 0.5) * 0.05 + 1, v, 17, 9, 16) * 2 - 1));
    return tone([106, 95, 82], [144, 134, 118], noise(u, v, 4, 9, 17), 0.72 + sm(0, 0.35, t) * 0.24 + fi * 0.16 + gr * 0.14 - cr * 0.12);
  });
  return atlasTexture(x.getImageData(0, 0, AW, AH).data);
}

// Mipmaps propios: promedio ponderado por alfa (sin halos), color extendido bajo los huecos y alfa reescalado por
// celda para que en todos los niveles sobreviva al recorte la misma superficie de hoja.
function atlasTexture(base) {
  const raw = [{ data: new Uint8ClampedArray(base.buffer), width: AW, height: AH }];
  for (let w = AW / 2, h = AH / 2; h >= 2; w /= 2, h /= 2) {
    const S = raw[raw.length - 1].data, W = w * 2, D = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y * 2 * W + x * 2) * 4; let r = 0, g = 0, b = 0, a = 0;
      for (const q of [p, p + 4, p + W * 4, p + W * 4 + 4]) { const k = S[q + 3]; if (k) { a += k; r += S[q] * S[q] * k; g += S[q + 1] * S[q + 1] * k; b += S[q + 2] * S[q + 2] * k; } }
      const o = (y * w + x) * 4; if (a) { D[o] = Math.sqrt(r / a); D[o + 1] = Math.sqrt(g / a); D[o + 2] = Math.sqrt(b / a); D[o + 3] = a / 4; }
    }
    raw.push({ data: D, width: w, height: h });
  }
  for (let l = raw.length - 2; l >= 0; l--) {
    const { data: D, width: w, height: h } = raw[l], up = raw[l + 1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (D[o + 3] < 8) { const q = ((y >> 1) * up.width + (x >> 1)) * 4; D[o] = up.data[q]; D[o + 1] = up.data[q + 1]; D[o + 2] = up.data[q + 2]; } }
  }
  const thr = CUT * 255;
  for (const c of LEAFY) {
    let cover = 0;
    raw.forEach(({ data: D, width: w }, l) => {
      const k = w / AW, x0 = c[0] * k, y0 = c[1] * k, cw = c[2] * k, ch = c[3] * k, hist = new Uint32Array(256);
      for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) hist[D[(y * w + x) * 4 + 3]]++;
      if (!l) { for (let i = Math.ceil(thr); i < 256; i++) cover += hist[i]; cover /= cw * ch; return; }
      let n = 0, t = 255; const goal = Math.min(0.95, cover * 1.04) * cw * ch; while (t > 8 && (n += hist[t]) < goal) t--;
      const s = thr / t;
      for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) D[(y * w + x) * 4 + 3] *= s;
    });
  }
  const mips = raw.map(m => ({ data: new Uint8Array(m.data.buffer), width: m.width, height: m.height }));
  const t = new THREE.DataTexture(mips[0].data, AW, AH, THREE.RGBAFormat);
  t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- geometría
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UV = ([x, y, w, h], u, v, pad = 3) => [(x + pad + u * (w - pad * 2)) / AW, (y + pad + v * (h - pad * 2)) / AH];
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.f = []; }
  // vértice: posición, normal, uv, brillo o color y papel
  vert(p, n, uv, k, fol) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.t.push(uv[0], uv[1]); if (Array.isArray(k)) this.c.push(...k); else this.c.push(k, k, k); this.f.push(fol); }
  quad(a, b, c, d) { for (const v of [a, b, c, a, c, d]) this.vert(...v); }
  geo() {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('uv', this.t, 2); A('aFol', this.f, 1);
    return mergeGeometries([g]);
  }
  // tubo por una lista de centros y radios; la corteza va y vuelve cada `per` tramos para no cortar la textura
  tube(pts, rad, sides, cell, per, fol, shade = () => 1, bump = 0) {
    const rings = pts.map((c, i) => {
      const d = (pts[i + 1] || c).clone().sub(pts[i - 1] || c).normalize(), e = Math.abs(d.y) > 0.6 ? V(1, 0, 0) : V(0, 1, 0);
      const s = e.clone().cross(d).normalize(), q = d.clone().cross(s), out = [];
      const m = i % (per * 2), v = (m > per ? per * 2 - m : m) / per;
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(q, Math.sin(a));
        out.push([c.clone().addScaledVector(n, rad[i] * (1 + bump * Math.sin(a * 3 + i * 1.3))), n, UV(cell, j / sides, v), shade(c.y), fol]);
      }
      return out;
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) this.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]);
  }
  // copa por lóbulos: tarjetas repartidas por la piel de cada lóbulo; las normales mezclan lóbulo y copa,
  // y el color de vértice se oscurece hacia dentro y hacia abajo
  crown(center, R, lobes, size, cell, fol, rnd, out = 0.55) {
    const q = new THREE.Quaternion(), z = V(0, 0, 1);
    for (const { c, r, n } of lobes) for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.3 + rnd() * 0.4) / n * 1.75, a = i * 2.399963 + rnd() * 0.7, s = Math.sqrt(Math.max(0, 1 - y * y)), k = 0.55 + 0.45 * Math.sqrt(rnd());
      const dir = V(s * Math.cos(a), y, s * Math.sin(a)), pos = V(c.x + dir.x * r.x * k, c.y + dir.y * r.y * k, c.z + dir.z * r.z * k);
      const far = Math.hypot((pos.x - center.x) / R.x, (pos.y - center.y) / R.y, (pos.z - center.z) / R.z);
      if (far > 0.72) pos.sub(center).multiplyScalar(0.72 / far).add(center);      // ninguna rama se queda suelta fuera de la copa
      const face = dir.clone().multiplyScalar(out).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)).normalize();
      q.setFromUnitVectors(z, face); const roll = rnd() * 6.283, S = size * (0.78 + rnd() * 0.44) / 2, tone = 0.84 + rnd() * 0.3, flip = rnd() < 0.5;
      const vs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => {
        const p = V(u * S * Math.cos(roll) - w * S * Math.sin(roll), u * S * Math.sin(roll) + w * S * Math.cos(roll), 0).applyQuaternion(q).add(pos);
        const g = V((p.x - center.x) / R.x, (p.y - center.y) / R.y, (p.z - center.z) / R.z), d = Math.min(1.15, g.length());
        const nl = V((p.x - c.x) / r.x, (p.y - c.y) / r.y, (p.z - c.z) / r.z).normalize();
        const nn = nl.multiplyScalar(0.75).add(g.clone().normalize().multiplyScalar(0.6)).add(V(0, 0.22, 0)).normalize();
        const ao = (0.58 + 0.42 * THREE.MathUtils.smoothstep(d, 0.25, 1.05)) * (0.74 + 0.26 * THREE.MathUtils.smoothstep(g.y, -0.9, 0.5));
        return [p, nn, UV(cell, (flip ? -u : u) / 2 + 0.5, w / 2 + 0.5), ao * tone, fol];
      });
      this.quad(...vs);
    }
  }
  // fronda: nervio que arranca con un ángulo y va cayendo; dos bandas plegadas en V por el nervio
  frond(o, az, el, droop, L, W, fold, roll, segs, cell, fol, col, base = 0.12) {
    const h = V(Math.cos(az), 0, Math.sin(az)), side = V(-Math.sin(az), 0, Math.cos(az)), rows = [];
    let p = o.clone().addScaledVector(h, base);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, th = el - droop * Math.pow(t, 1.25), d = h.clone().multiplyScalar(Math.cos(th)).setY(Math.sin(th)), up = side.clone().cross(d).negate();
      if (up.y < 0 && Math.abs(th) < 1.5) up.negate();
      const w = side.clone().multiplyScalar(Math.cos(roll * t)).addScaledVector(up, Math.sin(roll * t)), k = 0.55 + 0.45 * Math.min(1, t * 2.4);
      const nn = up.clone().multiplyScalar(0.8).add(V(h.x * 0.45, 0.45, h.z * 0.45)).normalize(), c = col.map(v => v * k);
      rows.push([-1, 0, 1].map(s => [p.clone().addScaledVector(w, s * W / 2).addScaledVector(up, s ? fold * W : 0), nn.clone().addScaledVector(w, -s * Math.sign(fold) * 0.35).normalize(), UV(cell, t, (s + 1) / 2, 1), c, fol]));
      p = p.clone().addScaledVector(d, L / segs);
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < 2; j++) this.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
  }
}

const TOP = [0.9, 9, 0];     // centro del penacho de la palmera
function reserveGeos() {
  const rnd = mulberry(5), lobe = (x, y, z, rx, ry, n) => ({ c: V(x, y, z), r: V(rx, ry, rx), n });
  // 0) árbol de alineación: tronco con cuello, cruz de cuatro ramas y copa de siete lóbulos
  const b0 = new Build();
  const dim = (y) => 1 - 0.45 * THREE.MathUtils.smoothstep(y, 2.6, 4.2);
  b0.tube([V(0, 0, 0), V(0.02, 0.35, 0), V(0.05, 1.7, 0.03), V(0, 3.3, 0)], [0.27, 0.19, 0.16, 0.19], 8, C_BARK, 2, WOOD, dim, 0.06);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * 6.283 + 0.5 + rnd() * 0.5, r = 0.85 + rnd() * 0.4, ca = Math.cos(a), sa = Math.sin(a);
    b0.tube([V(ca * 0.05, 3.05, sa * 0.05), V(ca * r * 0.55, 3.9, sa * r * 0.55), V(ca * r * 1.25, 5.1 + rnd() * 0.4, sa * r * 1.25)], [0.12, 0.08, 0.035], 4, C_BARK, 1, WOOD, dim);
  }
  b0.crown(V(0, 5.0, 0), V(3.05, 2.3, 3.05), [lobe(0.15, 5.95, -0.1, 1.4, 1.0, 12), lobe(1.45, 4.95, 0.5, 1.3, 1.1, 10), lobe(-0.25, 4.75, 1.6, 1.25, 1.05, 10),
    lobe(-1.6, 5.05, 0.25, 1.2, 1.1, 10), lobe(-0.5, 4.7, -1.55, 1.25, 1.1, 10), lobe(1.15, 4.8, -1.25, 1.2, 1.0, 9), lobe(0, 4.5, 0, 1.3, 0.9, 11)], 1.9, C_FICUS, LEAF, rnd);

  // 1) palmera: estípite curvado con ensanche bajo el penacho, frondas en espiral, faldón seco y racimos
  const b1 = new Build(), pts = [], rad = [];
  for (let i = 0; i <= 12; i++) { const y = 9.05 * i / 12; pts.push(V((y / 9) ** 2 * 0.9, y, 0)); rad.push(i === 0 ? 0.30 : 0.225 - y * 0.007 + 0.12 * THREE.MathUtils.smoothstep(y, 7.4, 8.7)); }
  b1.tube(pts, rad, 9, C_DATEBARK, 2, STIPE, (y) => 1 - 0.35 * THREE.MathUtils.smoothstep(y, 7.6, 9), 0.03);
  const top = V(...TOP), N = 28;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), el = THREE.MathUtils.lerp(1.38, -0.42, Math.pow(f, 0.85)) + (rnd() - 0.5) * 0.16, k = (1.08 - f * 0.26) * (0.9 + rnd() * 0.2);
    b1.frond(top.clone().add(V(0, 0.12 - f * 0.45, 0)), i * 2.399963 + rnd() * 0.3, el, 0.75 + rnd() * 0.45 + f * 0.1, 2.9 + 1.2 * Math.sin(Math.min(1, f * 1.6 + 0.12) * 1.57) + rnd() * 0.4, 1.12, 0.2 - f * 0.28, (rnd() - 0.5) * 0.9, 5, C_DATE, FROND,
      f > 0.86 ? [k * 1.25, k * 1.02, k * 0.8] : [k, k, k]);
  }
  for (let i = 0; i < 22; i++) {
    const always = i % 5 === 0, lay = (i % 3) / 2;
    b1.frond(top.clone().add(V(0, -0.05 - lay * 0.8, 0)), i * 2.399963 + rnd() * 0.4, -1.0 - rnd() * 0.25, 0.42, 2.1 + rnd() * 0.5, 0.95, -0.1, (rnd() - 0.5) * 0.7, 2, C_DATE, always ? SKIRT : FANSKIRT, Array(3).fill(1.1 + rnd() * 0.5), 0.14);
  }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.283 + rnd() * 0.5, c = V(top.x + Math.cos(a) * 0.62, top.y - 0.72 - rnd() * 0.2, Math.sin(a) * 0.62), s = V(-Math.sin(a), 0, Math.cos(a)), n = V(Math.cos(a), 0.4, Math.sin(a)).normalize();
    const at = (u, v) => [c.clone().addScaledVector(s, u * 0.34).add(V(Math.cos(a) * -v * 0.18, v * 0.62, Math.sin(a) * -v * 0.18)), n, UV(C_PINE, 0.18 + (u + 1) * 0.32, 0.18 + (v + 1) * 0.32), [1.85, 1.15, 0.65], DATES];
    b1.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
  }

  // 2) pino carrasco: tronco torcido, ramas a la vista y copa abierta por pisos
  const b2 = new Build(), stem = (y) => V(Math.sin(y * 0.5) * 0.4, y, y * 0.08), dimP = (y) => 1 - 0.4 * THREE.MathUtils.smoothstep(y, 5.4, 7);
  b2.tube([0, 0.5, 2.3, 4.2, 5.9, 7.1].map(stem), [0.36, 0.27, 0.24, 0.2, 0.16, 0.09], 7, C_PINEBARK, 1, WOOD, dimP, 0.05);
  for (const [y0, a, r, y1] of [[4.6, 0.6, 2.0, 6.2], [5.0, 2.7, 1.9, 6.6], [5.4, 4.5, 2.1, 6.7]]) {
    const o = stem(y0); b2.tube([o, V(o.x + Math.cos(a) * r * 0.5, y0 + (y1 - y0) * 0.35, o.z + Math.sin(a) * r * 0.5), V(o.x + Math.cos(a) * r, y1, o.z + Math.sin(a) * r)], [0.1, 0.075, 0.03], 4, C_PINEBARK, 1, WOOD, dimP);
  }
  b2.crown(V(0.2, 7.0, 0.55), V(3.4, 1.7, 3.4), [lobe(0.1, 8.0, 0.5, 1.5, 0.75, 13), lobe(1.9, 6.75, 1.4, 1.25, 0.65, 10), lobe(-1.6, 7.05, 1.4, 1.35, 0.7, 11), lobe(-0.4, 7.15, -1.35, 1.4, 0.7, 11),
    lobe(1.8, 7.35, -0.5, 1.2, 0.65, 9), lobe(0.3, 7.2, 0.7, 1.5, 0.6, 9)], 1.75, C_PINE, NEEDLE, rnd, 0.5);
  return [b0.geo(), b1.geo(), b2.geo()];
}

function reserveMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: drawAtlas(), vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, alphaTest: CUT, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform float uTime; attribute float aFol; varying float vFol;
        float th(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFol = aFol;
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
          // la especie se elige por manzanas (con alguna suelta) y el tono, árbol a árbol
          float r1 = th(floor(ip*2.0)*0.013), zone = r1 < 0.12 ? th(ip*0.017 + 3.1) : th(floor(ip/85.0) + 0.5);
          if (aFol == ${LEAF}.0) vMapUv.x += zone < 0.5 ? 0.0 : (zone < 0.72 ? 0.25 : 0.5);
          bool fan = zone > 0.55;
          if (fan && aFol >= ${FROND}.0 && aFol <= ${FANSKIRT}.0) vMapUv.y += 0.25;
          if (fan && aFol == ${STIPE}.0) vMapUv.x += 0.125;
          if ((!fan && aFol == ${FANSKIRT}.0) || (fan && aFol == ${DATES}.0)) transformed = vec3(${TOP.map(v => v.toFixed(1)).join(',')});
          if (aFol != ${WOOD}.0) { float r2 = th(ip*0.021 + 7.7); vColor.rgb *= (0.86 + 0.26*r1)*mix(vec3(0.94, 1.0, 1.04), vec3(1.06, 1.0, 0.88), r2); }
          float ph = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.11;
          float sw = max(0., position.y-2.5)*0.014;
          float gust = 0.7 + 0.3*sin(uTime*0.37 + ph*0.2);
          transformed.x += sin(uTime*1.3+ph)*sw*gust*(1.0+0.35*sin(uTime*3.1+position.y*1.7+position.x));
          transformed.z += cos(uTime*1.1+ph)*sw*0.6*gust;
          transformed.y += sin(uTime*2.7+position.x*2.0+position.z*1.3)*sw*0.25;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFol;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        bool wood = vFol < 0.5 || vFol > 6.5;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
        if (wood) diffuseColor.a = 1.0;
        // las tarjetas de copa vistas de canto se deshacen: no asoman como láminas
        else if (vFol < 1.5 || vFol > 5.5) diffuseColor.a *= smoothstep(0.16, 0.55, abs(dot(normalize(cross(sx, sy)), normalize(vViewPosition))));
        else if (vFol > 2.5 && vFol < 4.5) diffuseColor.rgb = mix(vec3(diffuseColor.g), diffuseColor.rgb, 0.35)*vec3(1.12, 0.82, 0.52);`)
      // las tarjetas de hojas usan normales de volumen: no se invierten en la cara trasera
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      // relieve de la corteza a partir de su luminosidad
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv);
        if (wood) {
          float h0 = sampledDiffuseColor.g;
          vec2 dh = vec2(textureGrad(map, vMapUv + ux, ux, uy).g - h0, textureGrad(map, vMapUv + uy, ux, uy).g - h0)*0.07;
          vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1)*faceDirection;
          normal = normalize(abs(dt)*normal - sign(dt)*(dh.x*R1 + dh.y*R2));
        }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if (!wood) { material.specularColor *= 0.5; material.specularF90 = 0.06; }`)
      // luz envolvente y luz que atraviesa la hoja a contraluz, con parte de la sombra propia
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        if (!wood) {
          vec3 sl = directionalLights[0].color, sd = directionalLights[0].direction;
          float lit = clamp(directLight.color.g/max(sl.g, 1e-4), 0.0, 1.0), nl = dot(normal, sd);
          float wrap = clamp((nl + 0.5)/1.5, 0.0, 1.0) - clamp(nl, 0.0, 1.0), thru = pow(clamp(dot(-geometryViewDir, sd), 0.0, 1.0), 3.0);
          reflectedLight.directDiffuse += sl*material.diffuseColor*vec3(1.25, 1.3, 0.6)*RECIPROCAL_PI*(wrap*0.8*lit + thru*0.9*(0.2 + 0.8*lit));
        }
        #endif`);
  };
  m.customProgramCacheKey = () => 'tree3';
  return m;
}
