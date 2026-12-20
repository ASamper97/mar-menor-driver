// Mobiliario fotogramétrico de la fase 3 (modelos CC0 de Poly Haven reprocesados con tools/buildkit.mjs):
// mesa y silla de terraza, banco de listones y salvavidas. Todas las piezas comparten un atlas (color con la
// oclusión horneada + normal/rugosidad), así que cada tipo es una sola llamada de dibujo por trozo.
// Dos niveles de detalle: LOD1 (simplificado) en los trozos y LOD0 (malla completa) solo en un radio corto
// alrededor de la cámara, en una malla instanciada global que se rellena cada pocos fotogramas.
import * as THREE from 'three';

export const KIT = { ready: false, geo: {}, mat: null, bytes: 0 };
const NEAR = 24;           // radio del LOD0 (m)
const FAR = 230;           // más allá no se dibuja el LOD1

export async function loadKit(base = '') {
  const [{ GLTFLoader }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js')]);
  const gltf = await new Promise((res, rej) => new GLTFLoader().load(`${base}assets/models/kit_cabo.glb`, res, undefined, rej));
  gltf.scene.traverse((o) => { if (o.isMesh) KIT.geo[o.name] = o.geometry; });
  // la silla del modelo original está girada: se orienta con el respaldo hacia -z (mira a +z, como la procedural)
  { const g = KIT.geo.chair_lod0, p = g.attributes.position; let mx = 0, sx = 0, sz = 0, n = 0;
    for (let i = 0; i < p.count; i++) mx = Math.max(mx, p.getY(i));
    for (let i = 0; i < p.count; i++) if (p.getY(i) > mx * 0.75) { sx += p.getX(i); sz += p.getZ(i); n++; }
    const a = Math.PI - Math.atan2(sx / n, sz / n);
    for (const k of ['chair_lod0', 'chair_lod1']) { KIT.geo[k].rotateY(a); KIT.geo[k].computeBoundingBox(); const b = KIT.geo[k].boundingBox; KIT.geo[k].translate(-(b.min.x + b.max.x) / 2, 0, -(b.min.z + b.max.z) / 2); } }
  for (const k in KIT.geo) KIT.geo[k].computeBoundingSphere();
  const tl = new THREE.TextureLoader();
  const load = (f, srgb) => new Promise((res, rej) => tl.load(`${base}assets/models/${f}`, (t) => {
    t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; res(t);
  }, undefined, rej));
  const [a, n] = await Promise.all([load('kit_a.jpg', true), load('kit_n.jpg', false)]);
  KIT.bytes = (a.image.width * a.image.height * 4 * 4 / 3) * 2;
  const m = new THREE.MeshStandardMaterial({ map: a, normalMap: n, roughness: 1, metalness: 0 });
  // el mapa «n» lleva la normal en RG y la rugosidad en B: se reconstruye la Z y se usa B como rugosidad
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * clamp(texture2D(normalMap, vNormalMapUv).b, 0.25, 1.0);`)
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        'vec3 mapN; mapN.xy = texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0; mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));');
  };
  m.customProgramCacheKey = () => 'kit1';
  KIT.mat = m; KIT.ready = true;
  return KIT.bytes;
}

// Gestor de detalle cercano: cada malla LOD1 registrada guarda sus matrices; las instancias a menos de NEAR
// metros se ocultan en ella y se dibujan con la malla completa en una InstancedMesh global por tipo.
// aparición gradual del detalle cercano: tramado en pantalla según aFade por instancia (0 → 1 en ~0,4 s), mientras
// el modelo lejano sigue visible debajo; evita el salto brusco de modelo. Material propio para no afectar a los lejanos.
const _fadeCache = new Map();
function fadeMat(m) {
  if (_fadeCache.has(m)) return _fadeCache.get(m);
  const f = m.clone(), prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  f.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('void main() {', 'void main() {\n  if (vFade < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vFade) discard;');
  };
  f.customProgramCacheKey = () => (key ? key() : '') + '|fade';
  _fadeCache.set(m, f); return f;
}
export class KitNear {
  constructor(scene) {
    this.scene = scene; this.sets = new Set(); this.frame = 0;
    this.near = {}; this._m = new THREE.Matrix4(); this._z = new THREE.Matrix4().makeScale(0, 0, 0); this._v = new THREE.Vector3(); this._c = new THREE.Color();
    this.stats = { lod0: 0, lod1Meshes: 0 };
    this.defs = { ...(KIT.pendingDefs || {}) };    // tipo → [{ geo, mat, color }] (si no hay, el mobiliario del kit)
  }
  // las mallas cercanas de un tipo (una por material; las de pintura llevan color por instancia)
  nearMesh(kind) {
    let ims = this.near[kind];
    if (!ims) {
      const defs = this.defs[kind] || [{ geo: KIT.geo[kind + '_lod0'], mat: KIT.mat }];
      ims = this.near[kind] = defs.map((d) => {
        const im = new THREE.InstancedMesh(d.geo, fadeMat(d.mat), 256); im.count = 0; im.frustumCulled = false;
        if (im.geometry.attributes.aFade) im.geometry = d.geo.clone(); // geometría compartida por otro tipo: copia propia
        im.geometry.setAttribute('aFade', new THREE.InstancedBufferAttribute(new Float32Array(256).fill(1), 1));
        if (d.color) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(256 * 3).fill(1), 3);
        im.castShadow = true; im.receiveShadow = true; im.layers.enable(2); this.scene.add(im); return im;
      });
    }
    return ims;
  }
  // mesh: InstancedMesh LOD1 de un trozo; kind: 'chair' | 'table' | 'bench' | 'lifebuoy'
  // noHide: el propietario ya quita de su malla las instancias cercanas (aparcados: cullParked)
  // idx (opcional): solo esas instancias de la malla (aparcados: una malla por modelo con varias variantes cercanas)
  register(mesh, kind, R = 0, noHide = false, idx = null) {
    const n = idx ? idx.length : mesh.count, mats = new Float32Array(n * 16), src = mesh.instanceColor?.array;
    for (let i = 0; i < n; i++) { mesh.getMatrixAt(idx ? idx[i] : i, this._m); this._m.toArray(mats, i * 16); }
    let cols = null;
    if (src) { cols = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = idx ? idx[i] : i; cols[i * 3] = src[j * 3]; cols[i * 3 + 1] = src[j * 3 + 1]; cols[i * 3 + 2] = src[j * 3 + 2]; } }
    if (idx && !noHide) throw new Error('KitNear.register: idx solo con noHide');
    const set = { mesh, kind, mats, cols, R, noHide, idx, hidden: new Uint8Array(n), fade: new Float32Array(n), alive: new Uint8Array(n).fill(1) };
    this.sets.add(set); if (!mesh.userData.kitSet) mesh.userData.kitSet = set;
    const prev = mesh.userData.onDispose; mesh.userData.onDispose = () => { this.sets.delete(set); prev?.(); };
    return set;
  }
  // un objeto derribado deja de existir para el gestor
  kill(mesh, i) { const s = mesh.userData.kitSet; if (s) s.alive[i] = 0; }
  update(cp) {
    if (!this.sets.size || (this.frame++ % 6)) return;
    const R2 = NEAR * NEAR, counts = {};
    for (const k in this.near) counts[k] = 0;
    let vis = 0;
    for (const s of this.sets) {
      const mesh = s.mesh, bs = mesh.boundingSphere;
      if (bs) { this._v.copy(bs.center).applyMatrix4(mesh.matrixWorld); if (!s.R) mesh.visible = this._v.distanceTo(cp) - bs.radius < FAR; }
      if (!mesh.visible) continue; vis++;
      if (!this.defs[s.kind] && !KIT.geo[s.kind + '_lod0']) continue; // su modelo aún no ha llegado
      if (bs && this._v.distanceTo(cp) - bs.radius > (s.R || NEAR)) {
        if (s.noHide) continue; // nada cerca: restaura lo oculto
        let ch = false; s.fade.fill(0); for (let i = 0; i < s.hidden.length; i++) if (s.hidden[i]) { s.hidden[i] = 0; this._m.fromArray(s.mats, i * 16); mesh.setMatrixAt(i, this._m); ch = true; }
        if (ch) mesh.instanceMatrix.needsUpdate = true; continue;
      }
      const near = this.nearMesh(s.kind); let ch = false; const R2k = (s.R || NEAR) * (s.R || NEAR);
      for (let i = 0; i < s.hidden.length; i++) {
        if (!s.alive[i]) continue;
        // los aparcados usan el mismo centro que su último descarte (cullParked) para no duplicar ni perder coches
        const nc = s.noHide && mesh.userData.nearC, ox = nc ? nc[0] : cp.x, oz = nc ? nc[1] : cp.z;
        // histéresis: entra en el radio R y sale a 1,12 R, para que no parpadee en el borde
        const o = i * 16, dx = s.mats[o + 12] - ox, dz = s.mats[o + 14] - oz, d2 = dx * dx + dz * dz, close = s.fade[i] > 0 ? d2 < R2k * 1.2544 : d2 < R2k;
        const c = counts[s.kind] ?? 0;
        if (close && c < 256) {
          const fd = s.fade[i] = s.noHide ? 1 : Math.min(1, s.fade[i] + 0.34);
          this._m.fromArray(s.mats, o); for (const im of near) { im.setMatrixAt(c, this._m); im.geometry.attributes.aFade.array[c] = fd; if (im.instanceColor && s.cols) im.setColorAt(c, this._c.fromArray(s.cols, i * 3)); } counts[s.kind] = c + 1;
          if (fd >= 1 && !s.hidden[i] && !s.noHide) { s.hidden[i] = 1; mesh.setMatrixAt(i, this._z); ch = true; }
        } else { s.fade[i] = 0; if (s.hidden[i] && !s.noHide) { s.hidden[i] = 0; this._m.fromArray(s.mats, o); mesh.setMatrixAt(i, this._m); ch = true; } }
      }
      if (ch) mesh.instanceMatrix.needsUpdate = true;
    }
    let tot = 0;
    for (const k in this.near) for (const im of this.near[k]) { im.count = counts[k] ?? 0; im.instanceMatrix.needsUpdate = true; im.geometry.attributes.aFade.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; tot += im.count; }
    this.stats.lod0 = tot; this.stats.lod1Meshes = vis;
  }
}
