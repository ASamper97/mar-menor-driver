// Modelos hechos en Blender (tools/blender): la malla va en assets/models/<nombre>.glb y sus texturas aparte, en
// <nombre>_col.jpg (color), <nombre>_nor.jpg (relieve) y <nombre>_orm.jpg (R oclusión, G rugosidad, B metal).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltf = new GLTFLoader(), cache = new Map(), texs = new Map();
let base = document.baseURI, aniso = 4, maxTex = 4096;
export function initModels(b, a, size) { base = b; aniso = Math.min(8, a); maxTex = size; }

export function modelTexture(file, srgb) {
  const k = file + srgb; if (texs.has(k)) return texs.get(k);
  const p = (async () => {
    const im = new Image(); im.src = new URL('assets/models/' + file, base).href; await im.decode();
    let src = im; const m = Math.max(im.width, im.height);
    if (m > maxTex) { src = document.createElement('canvas'); src.width = im.width * maxTex / m; src.height = im.height * maxTex / m; src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
    const t = new THREE.Texture(src); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  })();
  texs.set(k, p); return p;
}

// Devuelve { scene, parts: {nombre: Mesh}, material }. Las piezas comparten material; clonar para variantes de color.
export function loadModel(name, { tex = name, mat = {} } = {}) {
  if (cache.has(name)) return cache.get(name);
  const p = (async () => {
    const [g, col, nor, orm] = await Promise.all([gltf.loadAsync(new URL(`assets/models/${name}.glb`, base).href),
      modelTexture(tex + '_col.jpg', true), modelTexture(tex + '_nor.jpg', false), modelTexture(tex + '_orm.jpg', false)]);
    const material = new THREE.MeshStandardMaterial({ map: col, normalMap: nor, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, ...mat });
    const parts = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (o.isMesh) { o.material = material; o.castShadow = o.receiveShadow = true; parts[o.name] = o; } });
    return { scene: g.scene, parts, material };
  })();
  cache.set(name, p); return p;
}
