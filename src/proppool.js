// Fase 3 (optimización 1): el mobiliario urbano, los carteles y los rótulos se construyen por trozo de 500 m, con una
// malla instanciada por tipo y trozo. Cerca de la cámara hay hasta nueve trozos con el mismo banco, la misma papelera o
// la misma placa, y cada uno costaba su propia llamada (y otra en la pasada de sombras). Este gestor junta en una sola
// malla instanciada las instancias de todos los trozos visibles que comparten geometría y material, y oculta las mallas
// de cada trozo (siguen existiendo: guardan los datos, las colisiones y lo que se derriba).
//
// Quedan fuera: las mallas que gestiona KitNear (cambian sus instancias según la distancia), las de varios materiales y
// las que no están en el origen. Las mallas con atributos por instancia (rótulos, placas) se juntan copiando también
// esos atributos.
import * as THREE from 'three';

export const PROPPOOL = { dirty: true };

const ID = new THREE.Matrix4();
let UID = 0;

// identidad de la geometría base (sin los atributos por instancia): las placas y rótulos de cada trozo llevan una
// geometría propia (un cuadrado de 4 vértices) para sus atributos por instancia, pero la base es la misma: en las
// pequeñas se compara el contenido, en las grandes la identidad del atributo
function geoKey(g) {
  if (g.userData.poolKey) return g.userData.poolKey;
  const part = (a, name) => {
    if (!a) return '-';
    if (a.array.length > 4096) return name + ':' + (a.uuid ||= THREE.MathUtils.generateUUID());
    const u = new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.byteLength >> 2);
    let h = 2166136261 >>> 0; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0;
    return name + ':' + a.itemSize + ':' + a.array.length + ':' + h.toString(36);
  };
  const names = Object.keys(g.attributes).filter(n => !g.attributes[n].isInstancedBufferAttribute).sort();
  return (g.userData.poolKey = names.map(n => part(g.attributes[n], n)).join(';') + '|' + part(g.index, 'i') + '|' + g.groups.length);
}

export class PropPool {
  constructor(scene) {
    this.scene = scene; this.pools = new Map(); this.sig = ''; this.wait = 0;
    this.stats = { pools: 0, members: 0, instances: 0, rebuilds: 0, ms: 0 };
  }
  eligible(o) {
    if (o.userData.poolable !== undefined) return o.userData.poolable;
    let ok = o.isInstancedMesh && !o.userData.kitSet && !Array.isArray(o.material) && !o.morphTargetInfluences;
    if (ok) { o.updateMatrixWorld(); ok = o.matrixWorld.equals(ID); }
    if (ok && o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) ok = false;
    o.userData.poolable = ok;
    return ok;
  }
  key(o) {
    const g = o.geometry, inst = Object.keys(g.attributes).filter(n => g.attributes[n].isInstancedBufferAttribute).sort();
    return [o.material.uuid, geoKey(g), inst.join(','), o.instanceColor ? 'c' : '', o.layers.mask, o.renderOrder, o.receiveShadow ? 'r' : ''].join('|');
  }
  // chunks: trozos cargados; vis(c): si su mobiliario se dibuja (distancia)
  update(chunkIt, vis) {
    const chunks = [...chunkIt];
    // firma barata del estado: trozos visibles y número de objetos de cada uno
    let sig = '';
    for (const c of chunks) if (vis(c)) sig += (c._uid ||= ++UID) + ':' + c.objs.length + (c._shadowNear ? 's' : '') + ';';
    if (sig !== this.sig) { this.sig = sig; PROPPOOL.dirty = true; }
    if (!PROPPOOL.dirty) return;
    if (this.wait-- > 0) return;          // como mucho una reconstrucción cada pocos fotogramas mientras se carga
    this.wait = 8; PROPPOOL.dirty = false;
    const t0 = performance.now();
    const groups = new Map();
    for (const c of chunks) {
      const v = vis(c);
      for (const o of c.objs) {
        if (!o.userData.smallProp || !this.eligible(o)) continue;
        o.visible = false;                 // la dibuja el conjunto (o nadie, si el trozo está lejos)
        if (!v || !o.count) continue;
        const k = this.key(o); let gr = groups.get(k); if (!gr) groups.set(k, gr = []); gr.push(o);
      }
    }
    // conjuntos sin miembros visibles: se liberan (su material puede ser de un trozo que ya no existe)
    for (const [k, p] of this.pools) if (!groups.has(k)) { this.scene.remove(p); p.geometry.dispose(); p.dispose(); this.pools.delete(k); }
    let members = 0, instances = 0;
    for (const [k, list] of groups) {
      let n = 0; for (const o of list) n += o.count;
      let p = this.pools.get(k);
      if (!p || p.userData.cap < n) {
        if (p) { this.scene.remove(p); p.geometry.dispose(); p.dispose(); }
        p = this.make(list[0], Math.max(64, 1 << Math.ceil(Math.log2(n * 1.25)))); this.pools.set(k, p); this.scene.add(p);
      }
      const M = p.instanceMatrix.array, C = p.instanceColor?.array, ia = p.userData.inst;
      let at = 0, cast = false;
      for (const o of list) {
        const c = o.count;
        M.set(o.instanceMatrix.array.subarray(0, c * 16), at * 16);
        if (C) C.set(o.instanceColor.array.subarray(0, c * 3), at * 3);
        for (const name of ia) { const a = o.geometry.attributes[name], s = a.itemSize; p.geometry.attributes[name].array.set(a.array.subarray(0, c * s), at * s); }
        cast ||= o.castShadow;
        at += c;
      }
      p.count = at; p.visible = at > 0; p.castShadow = cast;
      p.instanceMatrix.needsUpdate = true; if (C) p.instanceColor.needsUpdate = true;
      for (const name of ia) p.geometry.attributes[name].needsUpdate = true;
      p.computeBoundingSphere();
      members += list.length; instances += at;
    }
    this.stats = { pools: groups.size, members, instances, rebuilds: this.stats.rebuilds + 1, ms: +(performance.now() - t0).toFixed(2) };
  }
  // vuelta atrás (q.propPool = false, para medir o si algo falla): libera los conjuntos y devuelve a cada trozo lo suyo
  disable(chunkIt) {
    if (!this.pools.size && !this.sig) return;
    for (const p of this.pools.values()) { this.scene.remove(p); p.geometry.dispose(); p.dispose(); }
    this.pools.clear(); this.sig = ''; PROPPOOL.dirty = true;
    for (const c of chunkIt) for (const o of c.objs) if (o.userData.poolable) { o.userData.poolable = undefined; o.visible = !!c._propVis; }
  }
  make(o, cap) {
    const src = o.geometry, g = new THREE.BufferGeometry(), inst = [];
    for (const name in src.attributes) {
      const a = src.attributes[name];
      if (a.isInstancedBufferAttribute) { g.setAttribute(name, new THREE.InstancedBufferAttribute(new a.array.constructor(cap * a.itemSize), a.itemSize, a.normalized)); inst.push(name); }
      else g.setAttribute(name, a);
    }
    if (src.index) g.setIndex(src.index);
    for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    const p = new THREE.InstancedMesh(g, o.material, cap);
    if (o.instanceColor) p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    p.count = 0; p.layers.mask = o.layers.mask; p.renderOrder = o.renderOrder; p.receiveShadow = o.receiveShadow;
    p.userData.cap = cap; p.userData.inst = inst; p.userData.pool = true;
    if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) p.onBeforeRender = o.onBeforeRender;
    return p;
  }
}
