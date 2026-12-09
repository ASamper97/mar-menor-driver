// Vegetación de detalle cercano (fase 3): palmera canaria, datilera, Washingtonia, pino piñonero, chumbera y palmito
// de PlantCatalog y rhcreations (Sketchfab, CC BY 4.0), reprocesados con tools/buildveg.mjs. Hojas con el color
// horneado por vértice (un material) y tronco con su textura. Las palmeras y pinos de cada trozo siguen siendo
// los procedurales ligeros; a menos de 50-60 m el gestor de detalle (kit.js) dibuja el modelo de la especie.
import * as THREE from 'three';
import { KIT } from './kit.js';
import { G } from './sky.js';

export const VEG = { ready: false, geo: {}, mats: {} };
export const PALMS = ['canary', 'date', 'washingtonia'];

function folMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.11;
          float sw = max(0., position.y - 2.0) * 0.012 * (0.7 + 0.3*sin(uTime*0.37 + ph*0.2));
          transformed.x += sin(uTime*1.3 + ph + position.z*0.3) * sw;
          transformed.z += cos(uTime*1.1 + ph + position.x*0.3) * sw * 0.6;
        #endif`);
    // los foliolos son finos: no se oscurecen por la cara trasera y dejan pasar algo de luz
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.06, 0.08, 0.03);');
  };
  m.customProgramCacheKey = () => 'vegfol1';
  return m;
}

export async function loadVeg(base = '') {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gl = await new GLTFLoader().loadAsync(`${base}assets/models/veg_kit.glb`);
  const fol = folMaterial();
  gl.scene.traverse((o) => {
    if (!o.isMesh) return;
    VEG.geo[o.name] = o.geometry;
    if (/_fol$/.test(o.name)) VEG.mats[o.name] = fol;
    else { const m = o.material; m.side = THREE.DoubleSide; if (m.map) m.map.anisotropy = 4; if (/_card$/.test(o.name)) { m.alphaTest = 0.5; m.transparent = false; } VEG.mats[o.name] = m; }
  });
  for (const sp of [...PALMS, 'pine']) {
    const defs = ['trunk', 'fol', 'card'].filter((p) => VEG.geo[`${sp}_${p}`]).map((p) => ({ geo: VEG.geo[`${sp}_${p}`], mat: VEG.mats[`${sp}_${p}`] }));
    // el mundo (y su gestor de detalle) puede no existir aún: las definiciones quedan pendientes para su constructor
    if (defs.length) { (KIT.pendingDefs ||= {})['veg:' + sp] = defs; if (KIT.near) KIT.near.defs['veg:' + sp] = defs; }
  }
  VEG.ready = true;
}
