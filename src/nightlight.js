// Luz de las farolas sobre los vehículos (fase 3): de noche las fachadas reciben un charco de luz cálida en las plantas
// bajas (materials.js) y el suelo los charcos de cada farola (canal verde de la máscara del trozo), pero los coches no
// recibían nada y se veían casi negros. Este módulo pinta, en una textura de 512 × 512 m que sigue a la cámara, los
// mismos charcos de las farolas reales (radio de 11 m, como en la máscara del suelo) y da a los materiales de los
// vehículos un término de luz con la misma tinta cálida que las fachadas: una base tenue y más luz bajo las farolas.
// No es una luz nueva (no hay más luces dinámicas): reutiliza los datos de farolas y la tinta del resto del juego.
import * as THREE from 'three';
import { G } from './sky.js';

const SIZE = 512, RES = 256, R = 11;
const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
if (cv) { cv.width = cv.height = RES; }
const tex = cv ? new THREE.CanvasTexture(cv) : null;
if (tex) { tex.colorSpace = THREE.NoColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; }
export const NL = { uNLTex: { value: tex }, uNLo: { value: new THREE.Vector3(-1e6, -1e6, SIZE) } };
let lastX = 1e9, lastZ = 1e9;

export function updateNightLight(d, cx, cz) {
  if (!cv || G.uNight.value < 0.02) return;
  if (Math.abs(cx - lastX) < 96 && Math.abs(cz - lastZ) < 96) return;
  lastX = cx; lastZ = cz;
  const x0 = Math.round(cx / 32) * 32 - SIZE / 2, z0 = Math.round(cz / 32) * 32 - SIZE / 2, k = RES / SIZE;
  const g = cv.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, RES, RES);
  g.globalCompositeOperation = 'lighter';
  const [i0, j0] = d.chunkOf(x0, z0), [i1, j1] = d.chunkOf(x0 + SIZE, z0 + SIZE);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (i < 0 || j < 0 || i >= d.nx || j >= d.nz) continue;
    for (const [x, z] of d.lampsBy[d.key(i, j)]) {
      const px = (x - x0) * k, pz = (z - z0) * k;
      if (px < -R || pz < -R || px > RES + R || pz > RES + R) continue;
      const gr = g.createRadialGradient(px, pz, 0, px, pz, R * k);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(px - R * k, pz - R * k, 2 * R * k, 2 * R * k);
    }
  }
  tex.needsUpdate = true;
  NL.uNLo.value.set(x0, z0, SIZE);
}

// añade el término a un material estándar o físico (también instanciado): emisión = albedo × tinta × (base + charco)
export function addNightLight(mat, key = '') {
  // clave del programa: la del material antes de envolverlo (la de serie es el texto de su onBeforeCompile)
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uNLTex = NL.uNLTex; sh.uniforms.uNLo = NL.uNLo; sh.uniforms.uNightNL = G.uNight;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNLW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 nw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          nw = instanceMatrix * nw;
          #endif
          vNLW = (modelMatrix * nw).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNLW; uniform sampler2D uNLTex; uniform vec3 uNLo; uniform float uNightNL;')
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        if (uNightNL > 0.01) {
          vec2 nuv = (vNLW.xz - uNLo.xy) / uNLo.z;
          float lit = (nuv.x > 0.0 && nuv.y > 0.0 && nuv.x < 1.0 && nuv.y < 1.0) ? min(texture2D(uNLTex, nuv).r, 1.0) : 0.0;
          // misma tinta que las fachadas; la parte de arriba de la carrocería recibe más que los bajos
          float up = 0.6 + 0.4 * clamp(normal.y * 0.5 + 0.5, 0.0, 1.0);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.45) * uNightNL * (0.14 + 0.85 * lit * lit) * up;
        }`);
  };
  mat.customProgramCacheKey = () => prevKey + '|NL' + key;
  mat.needsUpdate = true;
  return mat;
}
