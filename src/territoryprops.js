// Elementos reales de identidad territorial (data/territory.json, de OpenStreetMap; tools/territory.py):
// chimeneas y pozos de la Sierra Minera, castillete minero, marquesinas de autobús, contenedores de reciclaje y
// carteles de entrada a las poblaciones (señal S-500). Geometría compartida e instanciada por trozo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const ni = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (parts) => mergeGeometries(parts.map(([g, c]) => { g = ni(g); g.deleteAttribute('uv'); return paint(g, c); }));

function geos() {
  // chimenea minera: base cuadrada de mampostería, fuste troncocónico de ladrillo y remate (~18 m)
  const chimney = merge([
    [new THREE.BoxGeometry(2.6, 3.0, 2.6).translate(0, 1.5, 0), '#8f7f6a'],
    [new THREE.BoxGeometry(2.9, 0.35, 2.9).translate(0, 3.1, 0), '#a39480'],
    [new THREE.CylinderGeometry(0.75, 1.15, 14.5, 14, 1, true).translate(0, 3.25 + 7.25, 0), '#9a5a3e'],
    [new THREE.CylinderGeometry(0.9, 0.82, 0.5, 14).translate(0, 18.0, 0), '#8a4e36'],
    [new THREE.CylinderGeometry(0.62, 0.62, 0.05, 14).translate(0, 18.26, 0), '#1b1b1b'],
  ]);
  // pozo minero: brocal de mampostería y cercado bajo (radio 1; se escala por el contorno cartografiado)
  const shaft = merge([
    [new THREE.CylinderGeometry(1.0, 1.05, 0.9, 16, 1, true).translate(0, 0.45, 0), '#8c7a63'],
    [new THREE.CylinderGeometry(0.93, 0.93, 0.05, 16).translate(0, 0.86, 0), '#1a1714'],
    [new THREE.TorusGeometry(1.0, 0.05, 4, 16).rotateX(Math.PI / 2).translate(0, 0.9, 0), '#9c8c76'],
  ]);
  // castillete: estructura de celosía de acero con poleas arriba (~14 m)
  const hfParts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const a = new THREE.Vector3(sx * 2.2, 0, sz * 2.2), b = new THREE.Vector3(sx * 0.9, 13, sz * 0.9);
    const m = new THREE.CylinderGeometry(0.14, 0.18, a.distanceTo(b), 6); m.translate(0, a.distanceTo(b) / 2, 0);
    m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); m.translate(a.x, a.y, a.z);
    hfParts.push([m, '#3b3630']);
  }
  for (const y of [3.5, 7, 10.5]) { const s = 2.2 - (2.2 - 0.9) * y / 13; for (const r of [0, Math.PI / 2]) for (const o of [-1, 1]) hfParts.push([new THREE.BoxGeometry(2 * s, 0.14, 0.14).rotateY(r).translate(r ? o * s : 0, y, r ? 0 : o * s), '#3b3630']); }
  hfParts.push([new THREE.BoxGeometry(2.4, 0.3, 2.4).translate(0, 13.1, 0), '#3b3630']);
  for (const o of [-0.6, 0.6]) hfParts.push([new THREE.TorusGeometry(1.1, 0.08, 5, 18).translate(0, 14.2, o), '#4a443c']);
  const headframe = merge(hfParts);
  // marquesina: cubierta, trasera y laterales de vidrio ahumado, postes, banco y panel publicitario (abre hacia +z)
  const shelterSolid = merge([
    [new THREE.BoxGeometry(3.6, 0.12, 1.7).translate(0, 2.45, 0.15), '#d9dcde'],
    [new THREE.BoxGeometry(0.08, 2.4, 0.08).translate(-1.75, 1.2, -0.6), '#8d9194'],
    [new THREE.BoxGeometry(0.08, 2.4, 0.08).translate(1.75, 1.2, -0.6), '#8d9194'],
    [new THREE.BoxGeometry(0.08, 2.4, 0.08).translate(-1.75, 1.2, 0.85), '#8d9194'],
    [new THREE.BoxGeometry(2.2, 0.06, 0.38).translate(-0.4, 0.48, -0.4), '#7a7e81'],
    [new THREE.BoxGeometry(1.0, 1.7, 0.14).translate(1.2, 1.25, -0.62), '#2a2c2e'],
  ]);
  const shelterGlass = merge([
    [new THREE.BoxGeometry(3.4, 2.0, 0.03).translate(0, 1.25, -0.62), '#9fb3bd'],
    [new THREE.BoxGeometry(0.03, 2.0, 1.2).translate(-1.75, 1.25, 0.0), '#9fb3bd'],
  ]);
  // contenedores de reciclaje: amarillo (envases), azul (papel), iglú verde (vidrio) y gris (resto)
  const bin = (x, c) => [[new THREE.BoxGeometry(1.4, 1.25, 1.1).translate(x, 0.75, 0), c], [new THREE.BoxGeometry(1.45, 0.12, 1.15).translate(x, 1.42, 0), c], [new THREE.CylinderGeometry(0.08, 0.08, 0.15, 6).translate(x - 0.5, 0.07, 0.4), '#222'], [new THREE.CylinderGeometry(0.08, 0.08, 0.15, 6).translate(x + 0.5, 0.07, 0.4), '#222']];
  const bins = merge([...bin(-2.4, '#e2b21c'), ...bin(-0.8, '#2058a8'), [new THREE.SphereGeometry(0.85, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.35, 1).translate(0.9, 0.05, 0), '#3f7d3a'], ...bin(2.5, '#5d6466')]);
  // señal de entrada a población: poste galvanizado y placa blanca (la cara lleva el nombre)
  const signPost = merge([[new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8).translate(-0.55, 1.3, -0.03), '#a9aeb3'], [new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8).translate(0.55, 1.3, -0.03), '#a9aeb3'], [new THREE.BoxGeometry(1.9, 0.62, 0.03).translate(0, 2.25, -0.03), '#9aa0a5']]);
  return { chimney, shaft, headframe, shelterSolid, shelterGlass, bins, signPost };
}

function plateCanvas(name) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 168; const x = c.getContext('2d');
  x.fillStyle = '#f7f7f4'; x.fillRect(0, 0, 512, 168); x.strokeStyle = '#151515'; x.lineWidth = 9; x.strokeRect(10, 10, 492, 148);
  x.fillStyle = '#151515'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let fs = 70; do { x.font = `600 ${fs}px "Arial Narrow", Arial, sans-serif`; fs -= 4; } while (x.measureText(name).width > 400 && fs > 30);
  x.fillText(name, 256, 88);
  return c;
}

export class TerritoryProps {
  constructor(data, d) {
    this.ok = !!data; if (!this.ok) return;
    this.by = new Map();
    const put = (type, x, z, rest) => { const [i, j] = d.chunkOf(x, z); if (i < 0 || j < 0 || i >= d.nx || j >= d.nz) return; const k = d.key(i, j); let o = this.by.get(k); if (!o) this.by.set(k, o = { chimney: [], shaft: [], headframe: [], bus: [], bins: [], entry: [] }); o[type].push([x, z, ...rest]); };
    for (const [x, z] of data.chimneys) put('chimney', x, z, []);
    for (const [x, z, r] of data.shafts) put('shaft', x, z, [r || 2]);
    for (const [x, z, name] of data.headframes) put('headframe', x, z, [name]);
    for (const [x, z, a, sh] of data.bus) if (sh !== 0) put('bus', x, z, [a]);
    for (const [x, z] of data.recycling) put('bins', x, z, []);
    for (const [x, z, a, name] of data.entries) put('entry', x, z, [a, name]);
    this.stats = { chimneys: data.chimneys.length, shafts: data.shafts.length, bus: data.bus.length, bins: data.recycling.length, entries: data.entries.length };
  }
  has(k) { return this.ok && this.by.has(k); }
  // obs: obstáculos para la física (lista de cajas giradas, igual que el mobiliario urbano)
  build(k, T, hAt, add, d) {
    const o = this.ok && this.by.get(k); if (!o) return;
    if (!this.g) {
      this.g = geos();
      this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });
      this.metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 });
      this.glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false });
      this.plates = new Map();
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
    const inst = (geo, mat, list, fn, shadow = true) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => { const [x, z, a = 0, sc = 1] = fn(it); q.setFromAxisAngle(up, a); m4.compose(v.set(x, T.heightAt(x, z), z), q, s.set(sc, sc, sc)); im.setMatrixAt(i, m4); });
      im.computeBoundingSphere(); im.castShadow = shadow; im.receiveShadow = true; im.userData.sharedGeo = true; add(im); return im;
    };
    inst(this.g.chimney, this.mat, o.chimney, ([x, z]) => [x, z, ((x * 7 + z * 3) % 6.28)]);
    // pozos: el contorno de OSM es el cercado; el brocal visible mide como mucho 2,5 m de radio
    inst(this.g.shaft, this.mat, o.shaft, ([x, z, r]) => [x, z, 0, Math.max(0.9, Math.min(2.5, r * 0.45))]);
    inst(this.g.headframe, this.metal, o.headframe, ([x, z]) => [x, z, 0.4]);
    const bh = (x, z) => [x, z];
    inst(this.g.shelterSolid, this.metal, o.bus, ([x, z, a]) => [...bh(x, z), a]);
    inst(this.g.shelterGlass, this.glass, o.bus, ([x, z, a]) => [...bh(x, z), a], false);
    inst(this.g.bins, this.mat, o.bins, ([x, z]) => [x, z, ((x * 13 + z * 7) % 6.28)]);
    if (o.entry.length) {
      inst(this.g.signPost, this.metal, o.entry, ([x, z, a]) => [x, z, a]);
      for (const [x, z, a, name] of o.entry) {
        let mt = this.plates.get(name);
        if (!mt) { const tex = new THREE.CanvasTexture(plateCanvas(name)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; mt = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 }); this.plates.set(name, mt); }
        const pl = new THREE.Mesh(this.plateGeo || (this.plateGeo = new THREE.PlaneGeometry(1.85, 0.6)), mt);
        pl.position.set(x, T.heightAt(x, z) + 2.25, z); pl.rotation.y = a; pl.translateZ(0.0); pl.userData.sharedGeo = true; add(pl);
      }
    }
  }
}
