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
  // Marquesina de 3,6 m, abierta hacia +Z. Un lote para las piezas opacas y otro para el vidrio.
  const metal = '#315263', trim = '#b7ccca', orange = '#f3aa3c';
  const box = (w, h, d, x, y, z, col) => [new THREE.BoxGeometry(w, h, d).translate(x, y, z), col];
  const frame = [
    box(3.84, 0.26, 1.94, 0, -0.115, 0.1, '#c2b9a7'),
    box(3.76, 0.11, 1.86, 0, 2.58, 0.14, '#e6e9e3'),
    box(3.65, 0.08, 1.73, 0, 2.49, 0.14, metal),
    box(3.65, 0.37, 0.08, 0, 2.35, 1.02, metal),
    box(3.65, 0.036, 0.1, 0, 2.16, 1.02, orange),
    box(3.45, 0.085, 0.09, 0, 0.18, -0.62, metal),
    box(0.94, 1.68, 0.13, 1.13, 1.23, -0.526, metal),
    box(0.89, 1.62, 0.04, 1.13, 1.23, -0.451, trim),
  ];
  for (const [x, z] of [[-1.74, -0.62], [1.74, -0.62], [0.53, -0.62], [-1.74, 0.9]]) {
    frame.push(box(0.09, 2.56, 0.09, x, 1.23, z, metal), box(0.17, 0.14, 0.17, x, 0.06, z, trim));
  }
  for (const y of [0.92, 1.38]) {
    frame.push(box(3.39, 0.035, 0.04, 0, y, -0.62, '#d4e5e1'), box(0.04, 0.035, 1.43, -1.74, y, 0.14, '#d4e5e1'));
  }
  // Banco de listones de madera, respaldo, patas, apoyabrazos y travesaño.
  for (const x of [-1.32, 0.12]) {
    frame.push(box(0.07, 0.45, 0.37, x, 0.22, -0.24, metal), box(0.055, 0.43, 0.06, x, 0.6, -0.48, metal),
      box(0.045, 0.22, 0.045, x, 0.55, -0.08, trim), box(0.055, 0.045, 0.43, x, 0.65, -0.27, trim));
  }
  frame.push(box(1.95, 0.055, 0.08, -0.6, 0.4, -0.24, metal));
  for (let j = 0; j < 5; j++) frame.push(box(2, 0.05, 0.082, -0.6, 0.46, -0.415 + j * 0.094, j % 2 ? '#ac663d' : '#c98752'));
  for (const y of [0.63, 0.76]) frame.push(box(2, 0.105, 0.045, -0.6, y, -0.44, '#bf7d4a'));
  const shelterSolid = merge(frame);
  const shelterGlass = merge([
    box(3.42, 2.22, 0.025, 0, 1.32, -0.62, '#82afba'),
    box(0.025, 2.22, 1.45, -1.74, 1.32, 0.14, '#82afba'),
  ]);
  const stopPole = merge([
    [new THREE.CylinderGeometry(0.045, 0.055, 2.65, 10).translate(0, 1.3, 0), metal],
    [new THREE.CylinderGeometry(0.115, 0.135, 0.18, 10).translate(0, 0.07, 0), trim],
    box(0.57, 0.73, 0.09, 0, 2.4, 0.06, metal),
    box(0.57, 0.045, 0.1, 0, 2.03, 0.06, orange),
  ]);
  // contenedores de reciclaje: amarillo (envases), azul (papel), iglú verde (vidrio) y gris (resto)
  const bin = (x, c) => [[new THREE.BoxGeometry(1.4, 1.25, 1.1).translate(x, 0.75, 0), c], [new THREE.BoxGeometry(1.45, 0.12, 1.15).translate(x, 1.42, 0), c], [new THREE.CylinderGeometry(0.08, 0.08, 0.15, 6).translate(x - 0.5, 0.07, 0.4), '#222'], [new THREE.CylinderGeometry(0.08, 0.08, 0.15, 6).translate(x + 0.5, 0.07, 0.4), '#222']];
  const bins = merge([...bin(-2.4, '#e2b21c'), ...bin(-0.8, '#2058a8'), [new THREE.SphereGeometry(0.85, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.35, 1).translate(0.9, 0.05, 0), '#3f7d3a'], ...bin(2.5, '#5d6466')]);
  // señal de entrada a población: poste galvanizado y placa blanca (la cara lleva el nombre)
  const signPost = merge([[new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8).translate(-0.55, 1.3, -0.03), '#a9aeb3'], [new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8).translate(0.55, 1.3, -0.03), '#a9aeb3'], [new THREE.BoxGeometry(1.9, 0.62, 0.03).translate(0, 2.25, -0.03), '#9aa0a5']]);
  return { chimney, shaft, headframe, shelterSolid, shelterGlass, stopPole, bins, signPost };
}

// Un único atlas por trozo para rótulos y planos. La descarga del trozo libera también su textura.
function busSigns(stops, d, hAt, add) {
  if (!stops.length) return;
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const cols = Math.ceil(Math.sqrt(stops.length / 2));
  canvas.width = cols * 384; canvas.height = Math.ceil(stops.length / cols) * 192;
  const panels = [];
  stops.forEach(([x, z, a, sh, name], i) => {
    const ox = (i % cols) * 384, oy = Math.floor(i / cols) * 192;
    ctx.save(); ctx.translate(ox, oy);
    const panel = (w, h, dx, y, dz, u, v, sw, sv) => {
      const g = new THREE.PlaneGeometry(w, h).translate(dx, y, dz).rotateY(a).translate(x, hAt(x, z), z);
      const uv = g.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setXY(j,
        (ox + u + uv.getX(j) * sw) / canvas.width, 1 - (oy + v + (1 - uv.getY(j)) * sv) / canvas.height);
      panels.push(g);
    };
    // Solo nombres geográficos reconocibles. Evitar comercios, marcas y destinos inventados.
    const street = name.split(/ - | \(/)[0]; // algunos nombres llevan un comercio tras la calle
    const place = /^(Calle |Plaza |Paseo |Avenida |Playa |Cala |Puente |Cabo de Palos$|La Manga del Mar Menor$|La Gola$|Oficina de Turismo$|La Isleta$|Los Geranios$)/i.test(street);
    ctx.fillStyle = '#073d50'; ctx.fillRect(0, 0, 384, 192);
    ctx.fillStyle = '#ffbf52'; ctx.fillRect(3, 3, 65, 34);
    ctx.font = 'bold 24px Arial'; ctx.fillStyle = '#0b3446'; ctx.fillText('BUS', 11, 29);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 23px Arial';
    ctx.fillText(place ? street : 'Parada de autobús', 82, 28, 293);
    if (sh === 0) {
      // Pictograma propio de autobús sobre poste en las paradas sin cubierta.
      ctx.fillStyle = '#fff'; ctx.fillRect(4, 44, 104, 140);
      ctx.fillStyle = '#164457'; ctx.fillRect(18, 60, 76, 65);
      for (const q of [24, 76]) ctx.fillRect(q, 120, 12, 14);
      ctx.fillStyle = '#d4e9e9'; ctx.fillRect(25, 72, 62, 31);
      ctx.fillStyle = '#ffb134';
      for (const q of [25, 77]) ctx.fillRect(q, 111, 10, 7);
      ctx.font = 'bold 36px Arial'; ctx.fillStyle = '#0b3446'; ctx.fillText('BUS', 19, 170);
      panel(0.52, 0.68, 0, 2.4, 0.11, 5, 45, 102, 138);
    } else {
      panel(3.59, 0.346, 0, 2.35, 1.064, 1, 1, 382, 38);
      // Callejero orientado al norte a partir de las mismas vías que recorre el jugador.
      ctx.fillStyle = '#ecede2'; ctx.fillRect(0, 43, 82, 148);
      ctx.save(); ctx.beginPath(); ctx.rect(2, 60, 78, 105); ctx.clip();
      const [ci, cj] = d.chunkOf(x, z), drawn = new Set();
      for (let u = ci - 1; u <= ci + 1; u++) for (let v = cj - 1; v <= cj + 1; v++) {
        for (const r of d.roadsBy[d.key(u, v)] || []) {
          if (drawn.has(r) || r.bbox[0] > x + 250 || r.bbox[2] < x - 250 || r.bbox[1] > z + 320 || r.bbox[3] < z - 320) continue;
          drawn.add(r); ctx.beginPath();
          for (let j = 0; j < r.p.length; j += 2) ctx.lineTo(41 + (r.p[j] - x) / 6, 112 + (r.p[j + 1] - z) / 6);
          ctx.lineWidth = Math.max(0.4, r.width / 7);
          ctx.strokeStyle = /primary|secondary/.test(r.kind) ? '#d49131' : '#68929b'; ctx.stroke();
        }
      }
      ctx.fillStyle = '#e14526'; ctx.beginPath(); ctx.arc(41, 112, 4, 0, 2 * Math.PI); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#073d50'; ctx.font = 'bold 9px Arial'; ctx.fillText('ENTORNO', 6, 55);
      ctx.font = 'bold 8px Arial'; ctx.fillText('Usted está aquí', 6, 180);
      panel(0.85, 1.565, 1.13, 1.23, -0.426, 1, 44, 80, 146);
    }
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.56, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.28 });
  const mesh = new THREE.Mesh(mergeGeometries(panels), mat);
  mesh.userData.ownMat = true; add(mesh);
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
    for (const [x, z, a, sh, name] of data.bus) put('bus', x, z, [a, sh, name]);
    for (const [x, z] of data.recycling) put('bins', x, z, []);
    for (const [x, z, a, name] of data.entries) put('entry', x, z, [a, name]);
    this.stats = { chimneys: data.chimneys.length, shafts: data.shafts.length, bus: data.bus.length, bins: data.recycling.length, entries: data.entries.length };
  }
  has(k) { return this.ok && this.by.has(k); }
  // Devuelve los círculos de colisión de las paradas de este trozo.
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
    const inst = (geo, mat, list, fn, shadow = true, height = (x, z) => T.heightAt(x, z)) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => { const [x, z, a = 0, sc = 1] = fn(it); q.setFromAxisAngle(up, a); m4.compose(v.set(x, height(x, z), z), q, s.set(sc, sc, sc)); im.setMatrixAt(i, m4); });
      im.computeBoundingSphere(); im.castShadow = shadow; im.receiveShadow = true; im.userData.sharedGeo = true; add(im); return im;
    };
    inst(this.g.chimney, this.mat, o.chimney, ([x, z]) => [x, z, ((x * 7 + z * 3) % 6.28)]);
    // pozos: el contorno de OSM es el cercado; el brocal visible mide como mucho 2,5 m de radio
    inst(this.g.shaft, this.mat, o.shaft, ([x, z, r]) => [x, z, 0, Math.max(0.9, Math.min(2.5, r * 0.45))]);
    inst(this.g.headframe, this.metal, o.headframe, ([x, z]) => [x, z, 0.4]);
    const shelters = o.bus.filter(b => b[3] !== 0), poles = o.bus.filter(b => b[3] === 0);
    const at = ([x, z, a]) => [x, z, a];
    inst(this.g.shelterSolid, this.mat, shelters, at, true, hAt);
    inst(this.g.shelterGlass, this.glass, shelters, at, false, hAt);
    inst(this.g.stopPole, this.mat, poles, at, true, hAt);
    busSigns(o.bus, d, hAt, add);
    // Colisión de banco, cristales, panel y poste. El frente queda abierto para entrar a pie.
    const obstacles = poles.map(([x, z]) => [x, z, 0.11]);
    for (const [x, z, a] of shelters) {
      const cs = Math.cos(a), sn = Math.sin(a);
      const hit = (u, v, r) => obstacles.push([x + cs * u + sn * v, z - sn * u + cs * v, r]);
      for (let j = 0; j < 8; j++) hit(-1.72 + j * 0.49, -0.6, 0.19);
      for (let j = 0; j < 3; j++) hit(-1.74, -0.1 + j * 0.5, 0.14);
      for (let j = 0; j < 5; j++) hit(-1.4 + j * 0.4, -0.25, 0.25);
    }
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
    return obstacles;
  }
}
