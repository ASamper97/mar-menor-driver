// Señales de tráfico y mobiliario urbano reales, situados con los objetos que Mapillary detecta en sus fotos
// (CC BY-SA 4.0). Las caras de las señales se dibujan en un atlas de canvas; el orden coincide con tools/mapillary.py.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SPEEDS = [20, 30, 40, 50, 60, 70, 80, 90, 100, 120];
const FACES = ['stop', 'yield', 'noentry', 'crossing', 'roundabout', 'noparking', 'noovertaking', 'warning', 'warnround',
  'info', 'direction', 'ahead', 'keepright', 'prohibition', ...SPEEDS.map(v => 'speed' + v), 'parking', 'oneway'];
// silueta trasera (gris) de cada forma
const SHAPE = { stop: 'oct', yield: 'tridown', crossing: 'square', info: 'square', direction: 'square', parking: 'square', oneway: 'square', warning: 'tri', warnround: 'tri' };
const BACK = { circle: 26, tri: 27, tridown: 28, oct: 29, square: 30 };
const COLS = 8, ROWS = 4, CELL = 128;

const RED = '#c8102e', BLUE = '#1d4f9c', WHITE = '#f6f6f2', BLACK = '#1a1a1a', GREY = '#8d9196';

function drawAtlas() {
  const c = document.createElement('canvas'); c.width = COLS * CELL; c.height = ROWS * CELL;
  const x = c.getContext('2d');
  const cell = (i, fn) => { x.save(); x.translate((i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2); fn(); x.restore(); };
  const circle = (r, fill, stroke, lw) => { x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); } };
  const poly = (pts, fill, stroke, lw) => { x.beginPath(); pts.forEach(([a, b], k) => k ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fillStyle = fill; x.fill(); if (stroke) { x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); } };
  const tri = (down) => { const r = 58, s = down ? -1 : 1; return [[0, -s * r * 0.95], [r, s * r * 0.75], [-r, s * r * 0.75]]; };
  const oct = (r) => Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + k * Math.PI / 4; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const text = (t, size, col, y = 0) => { x.fillStyle = col; x.font = `bold ${size}px Arial, Helvetica, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, y); };
  const arrow = (rot, col) => { x.save(); x.rotate(rot); x.fillStyle = col; x.beginPath(); x.moveTo(0, -38); x.lineTo(22, -10); x.lineTo(8, -10); x.lineTo(8, 34); x.lineTo(-8, 34); x.lineTo(-8, -10); x.lineTo(-22, -10); x.closePath(); x.fill(); x.restore(); };
  const draw = {
    stop: () => { poly(oct(60), RED, WHITE, 5); text('STOP', 34, WHITE, 2); },
    yield: () => poly(tri(true), WHITE, RED, 14),
    noentry: () => { circle(60, RED); x.fillStyle = WHITE; x.fillRect(-44, -10, 88, 20); },
    crossing: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); poly([[0, -46], [46, 36], [-46, 36]], WHITE); x.fillStyle = BLACK; x.fillRect(-26, 22, 52, 6); x.beginPath(); x.arc(0, -14, 6, 0, 7); x.fill(); x.fillRect(-3, -7, 6, 20); x.fillRect(-12, 12, 6, 12); x.fillRect(6, 12, 6, 12); },
    roundabout: () => { circle(60, BLUE); x.strokeStyle = WHITE; x.lineWidth = 10; x.beginPath(); x.arc(0, 0, 30, 0.3, 5.9); x.stroke(); poly([[30, -14], [44, 8], [18, 8]], WHITE); },
    noparking: () => { circle(56, BLUE, RED, 10); x.strokeStyle = RED; x.lineWidth = 10; x.beginPath(); x.moveTo(-40, -40); x.lineTo(40, 40); x.stroke(); },
    noovertaking: () => { circle(56, WHITE, RED, 10); x.fillStyle = RED; x.fillRect(-28, -10, 22, 34); x.fillStyle = BLACK; x.fillRect(6, -10, 22, 34); },
    warning: () => { poly(tri(false), WHITE, RED, 14); x.fillStyle = BLACK; x.fillRect(-5, -22, 10, 34); x.fillRect(-5, 18, 10, 10); },
    warnround: () => { poly(tri(false), WHITE, RED, 14); x.strokeStyle = BLACK; x.lineWidth = 6; x.beginPath(); x.arc(0, 8, 18, 0.3, 5.9); x.stroke(); },
    info: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); text('i', 74, WHITE, 4); },
    direction: () => { x.fillStyle = BLUE; x.fillRect(-64, -64, 128, 128); x.fillStyle = WHITE; x.fillRect(-60, -60, 120, 3); x.fillRect(-60, 57, 120, 3); x.fillRect(-46, -26, 70, 10); x.fillRect(-46, 4, 54, 10); x.fillRect(-46, 30, 62, 10); arrow(Math.PI / 2, WHITE); },
    ahead: () => { circle(60, BLUE); arrow(0, WHITE); },
    keepright: () => { circle(60, BLUE); arrow(Math.PI * 0.75, WHITE); },
    prohibition: () => { circle(56, WHITE, RED, 12); },
    parking: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); text('P', 86, WHITE, 6); },
    oneway: () => { x.fillStyle = BLUE; x.fillRect(-58, -58, 116, 116); arrow(0, WHITE); },
  };
  FACES.forEach((f, i) => cell(i, () => {
    if (draw[f]) draw[f]();
    else { const v = +f.slice(5); circle(56, WHITE, RED, 11); text(String(v), v >= 100 ? 42 : 52, BLACK, 3); }
  }));
  cell(BACK.circle, () => circle(60, GREY)); cell(BACK.tri, () => poly(tri(false), GREY, GREY, 14)); cell(BACK.tridown, () => poly(tri(true), GREY, GREY, 14));
  cell(BACK.oct, () => poly(oct(62), GREY)); cell(BACK.square, () => { x.fillStyle = GREY; x.fillRect(-60, -60, 120, 120); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true;
  return t;
}

function shapeOf(f) { const n = FACES[f]; return SHAPE[n] || 'circle'; }

export class StreetProps {
  constructor() {
    this.atlas = null;
    // placa: cuadrado de 0.7 m; los paneles de dirección se estiran por instancia
    const plate = new THREE.PlaneGeometry(0.7, 0.7);
    this.plateGeo = plate;
    this.plateMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05, alphaTest: 0.5, side: THREE.FrontSide });
    this.plateMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vMapUv = (vec2(mod(aCell, ${COLS}.0), ${ROWS - 1}.0 - floor(aCell / ${COLS}.0)) + uv * 0.96 + 0.02) / vec2(${COLS}.0, ${ROWS}.0);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.12;');
    };
    this.plateMat.customProgramCacheKey = () => 'signplate1';
    // poste de señal
    this.poleGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6).translate(0, 1.3, 0);
    this.poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.7 });
    // mobiliario: poste de tendido, papelera, banco, hidrante
    const pole = new THREE.CylinderGeometry(0.09, 0.14, 8.5, 6).translate(0, 4.25, 0);
    const cross = new THREE.BoxGeometry(1.4, 0.08, 0.08).translate(0, 8.0, 0);
    const bin = new THREE.CylinderGeometry(0.22, 0.2, 0.8, 10).translate(0, 0.55, 0);
    const binPost = new THREE.CylinderGeometry(0.03, 0.03, 0.6, 5).translate(0, 0.3, -0.24);
    const seat = new THREE.BoxGeometry(1.7, 0.06, 0.42).translate(0, 0.45, 0);
    const back = new THREE.BoxGeometry(1.7, 0.42, 0.05).translate(0, 0.72, -0.2).rotateX(0);
    const legs = [-0.7, 0.7].map(lx => new THREE.BoxGeometry(0.06, 0.45, 0.4).translate(lx, 0.22, 0));
    const hyd = new THREE.CylinderGeometry(0.11, 0.13, 0.7, 8).translate(0, 0.35, 0);
    const strip = g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; };
    this.propGeos = [mergeGeometries([pole, cross].map(strip)), mergeGeometries([bin, binPost].map(strip)), mergeGeometries([seat, back, ...legs].map(strip)), strip(hyd)];
    this.propMats = [
      new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x2f5d3a, roughness: 0.6, metalness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xb8221c, roughness: 0.5, metalness: 0.2 }),
    ];
  }

  // devuelve los obstáculos del trozo: [x, z, radio, ref]; ref permite derribar el objeto (ver knock)
  build(signs, props, T, add) {
    const obs = [];
    if (signs?.length) {
      if (!this.atlas) { this.atlas = drawAtlas(); this.plateMat.map = this.atlas; this.plateMat.needsUpdate = true; }
      const n = signs.length;
      const front = new THREE.InstancedMesh(this.plateGeo, this.plateMat, n);
      const backM = new THREE.InstancedMesh(this.plateGeo, this.plateMat, n);
      const poles = new THREE.InstancedMesh(this.poleGeo, this.poleMat, n);
      const cf = new Float32Array(n), cb = new Float32Array(n);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qb = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      signs.forEach(([x, z, f, a], i) => {
        const y = T.heightAt(x, z), dir = FACES[f] === 'direction';
        q.setFromAxisAngle(up, a); qb.setFromAxisAngle(up, a + Math.PI);
        const h = dir ? 2.75 : 2.25, fx = Math.sin(a) * 0.045, fz = Math.cos(a) * 0.045;
        s.set(dir ? 2.4 : 1, dir ? 1.1 : 1, 1);
        m.compose(v.set(x + fx, y + h, z + fz), q, s); front.setMatrixAt(i, m);
        m.compose(v.set(x + fx * 0.6, y + h, z + fz * 0.6), qb, s); backM.setMatrixAt(i, m);
        m.compose(v.set(x, y - 0.05, z), q, s.set(1, dir ? 1.2 : 1, 1)); poles.setMatrixAt(i, m);
        cf[i] = f; cb[i] = BACK[shapeOf(f)];
        obs.push([x, z, 0.09, { type: 'sign', meshes: [front, backM, poles], i, x, z, y, a, f, dir, alive: true, mass: 25 }]);
      });
      front.geometry = this.plateGeo.clone(); backM.geometry = this.plateGeo.clone();
      front.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cf, 1));
      backM.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cb, 1));
      poles.userData.sharedGeo = true; poles.userData.smallCaster = front.userData.smallCaster = true; poles.castShadow = true; front.castShadow = true;
      for (const o of [front, backM, poles]) { o.computeBoundingSphere(); add(o); }
    }
    if (props?.length) {
      const counts = [0, 0, 0, 0]; for (const p of props) counts[p[2]]++;
      const meshes = counts.map((c, k) => c ? new THREE.InstancedMesh(this.propGeos[k], this.propMats[k], c) : null);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
      for (const o of meshes) if (o) { o.count = 0; o.userData.sharedGeo = true; o.userData.smallCaster = true; o.castShadow = true; }
      for (const [x, z, k, a] of props) {
        const o = meshes[k]; if (!o) continue;
        const y = T.heightAt(x, z) - 0.05;
        q.setFromAxisAngle(up, a); m.compose(v.set(x, y, z), q, s);
        const i = o.count++; o.setMatrixAt(i, m);
        const R = [0.16, 0.24, 0.5, 0.14][k];
        obs.push([x, z, R, k === 0 ? null : { type: 'prop', k, meshes: [o], i, x, z, y, a, alive: true, mass: [0, 15, 45, 60][k] }]);
      }
      for (const o of meshes) if (o) { o.computeBoundingSphere(); add(o); }
    }
    return obs;
  }

  // pieza suelta para la física de derribo: grupo con las mismas mallas, el origen en el centro de masas
  loose(ref) {
    const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner);
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion().setFromAxisAngle(up, ref.a), m = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let com;
    if (ref.type === 'sign') {
      const dir = ref.dir, h = dir ? 2.75 : 2.25, fx = Math.sin(ref.a) * 0.045, fz = Math.cos(ref.a) * 0.045;
      sc.set(dir ? 2.4 : 1, dir ? 1.1 : 1, 1);
      const mk = (cell, ry, k) => {
        const g = this.plateGeo.clone(); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array([cell]), 1));
        const im = new THREE.InstancedMesh(g, this.plateMat, 1);
        m.compose(v.set(fx * k, h, fz * k), new THREE.Quaternion().setFromAxisAngle(up, ref.a + ry), sc); im.setMatrixAt(0, m); im.castShadow = true; return im;
      };
      inner.add(mk(ref.f, 0, 1), mk(BACK[shapeOf(ref.f)], Math.PI, 0.6));
      const pole = new THREE.Mesh(this.poleGeo, this.poleMat); pole.scale.y = dir ? 1.2 : 1; pole.position.y = -0.05; pole.castShadow = true; inner.add(pole);
      com = 1.6;
    } else {
      const mesh = new THREE.Mesh(this.propGeos[ref.k], this.propMats[ref.k]); mesh.quaternion.copy(q); mesh.castShadow = true; inner.add(mesh);
      com = [4, 0.5, 0.45, 0.35][ref.k];
    }
    inner.position.y = -com;
    root.position.set(ref.x, ref.y + com, ref.z);
    root.userData.com = com; root.userData.sharedGeo = true;
    return root;
  }
  hide(ref) {
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const o of ref.meshes) { o.setMatrixAt(ref.i, z); o.instanceMatrix.needsUpdate = true; }
    ref.alive = false;
  }
}
