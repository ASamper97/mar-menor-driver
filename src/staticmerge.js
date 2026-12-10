// Fase 3 (optimización 3): las piezas fijas de faros, molinos y edificios singulares se construían como decenas de
// mallas sueltas (el faro de Cabo de Palos, unas doscientas: cada ventana, ménsula y barrote era una llamada, y otra en
// la pasada de sombras). mergeStatic las funde, dentro de cada objeto, en una malla por material; y las de material
// liso (MeshStandardMaterial sin texturas ni sombreador propio) en una sola por acabado, llevando el color de cada pieza
// a los colores de vértice. Lo que se mueve o se enciende (rotor, haz, linterna) se pasa en «keep» y no se toca.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const plain = (m) => m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && !m.map && !m.normalMap && !m.emissiveMap && !m.alphaMap
  && !m.onBeforeCompile.toString().includes('replace') && !m.transparent && m.emissiveIntensity * (m.emissive.r + m.emissive.g + m.emissive.b) === 0;

// geometría lista para fundir: sin índice, con posición y normal (y color si hace falta), en el espacio de «root»
function prep(mesh, rootInv, withColor, keepColorAttr) {
  let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && !(keepColorAttr && n === 'color')) g.deleteAttribute(n);
  if (!g.attributes.normal) g.computeVertexNormals();
  g.morphAttributes = {}; g.clearGroups();
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld));
  if (withColor) {
    const c = mesh.material.color, n = g.attributes.position.count, old = g.attributes.color, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r * (old ? old.getX(i) : 1); a[i * 3 + 1] = c.g * (old ? old.getY(i) : 1); a[i * 3 + 2] = c.b * (old ? old.getZ(i) : 1); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  return g;
}

export function mergeStatic(root, keep = []) {
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert(), skip = new Set();
  for (const k of keep) k?.traverse?.(o => skip.add(o));
  const byMat = new Map(), byFinish = new Map(), olds = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skip.has(o) || Array.isArray(o.material)) return;
    const m = o.material;
    if (plain(m) && !m.vertexColors) {
      // acabado: rugosidad y metal redondeados (las diferencias de una décima no se ven a la distancia de estas piezas)
      const k = [Math.round(m.roughness * 4), Math.round(m.metalness * 2), m.side, m.flatShading ? 1 : 0].join('|');
      (byFinish.get(k) || byFinish.set(k, { m, list: [] }).get(k)).list.push(o);
    } else (byMat.get(m) || byMat.set(m, []).get(m)).push(o);
  });
  const add = (geos, mat, src) => {
    if (!geos.length) return;
    const g = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!g) return;
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = src.some(o => o.castShadow); mesh.receiveShadow = src.some(o => o.receiveShadow);
    mesh.layers.mask = src[0].layers.mask; mesh.userData.merged = src.length;
    root.add(mesh);
  };
  let before = 0, after = 0;
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const vc = !!mat.vertexColors && list.every(o => o.geometry.attributes.color);
    add(list.map(o => prep(o, rootInv, false, vc)), mat, list); olds.push(...list); before += list.length; after++;
  }
  for (const { m, list } of byFinish.values()) {
    if (list.length < 2) continue;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: m.roughness, metalness: m.metalness, side: m.side });
    add(list.map(o => prep(o, rootInv, true, false)), mat, list); olds.push(...list); before += list.length; after++;
  }
  for (const o of olds) { o.parent.remove(o); }
  root.userData.mergeStats = { before, after };
  return root;
}

// los edificios singulares de una misma celda (1 km) en un solo grupo, fundidos por material: comparten la piedra y el
// metal de landmarks.js, así que una celda con cuatro edificios pasa de ocho llamadas a dos
export function mergeClusters(groups, scene, cell = 1000) {
  const cells = new Map(), out = [];
  for (const g of groups) { const k = Math.floor(g.position.x / cell) + ',' + Math.floor(g.position.z / cell); (cells.get(k) || cells.set(k, []).get(k)).push(g); }
  for (const list of cells.values()) {
    if (list.length === 1) { mergeStatic(list[0]); out.push(list[0]); continue; }
    const c = new THREE.Group(); let x = 0, z = 0;
    for (const g of list) { x += g.position.x; z += g.position.z; }
    c.position.set(x / list.length, 0, z / list.length); scene.add(c); c.updateMatrixWorld(true);
    for (const g of list) c.attach(g);
    mergeStatic(c);
    for (const g of list) if (!g.children.length) c.remove(g);
    c.userData.ids = list.map(g => g.userData.id);
    out.push(c);
  }
  return out;
}
