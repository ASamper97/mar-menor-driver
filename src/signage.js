// Señalización con texto real (data/signage.json, generado por tools/signage.py a partir de OpenStreetMap):
// - placas de nombre de calle en las esquinas, con el modelo del Ayuntamiento de Cartagena (azul ultramar
//   RAL 5002, rótulo blanco en Antonio Bold, escudo arriba a la izquierda, filete blanco) y una placa
//   blanca genérica en los demás municipios;
// - paneles azules de autovía con el número de salida, los destinos y las placas de carretera con su color.
import * as THREE from 'three';

let fontsP = null;
export function loadSignFonts(base = '') {
  if (fontsP) return fontsP;
  if (typeof FontFace === 'undefined') return (fontsP = Promise.resolve());
  fontsP = Promise.all([['Antonio', 'vendor/fonts/antonio-700.woff2'], ['Overpass', 'vendor/fonts/overpass-700.woff2']].map(([f, u]) =>
    new FontFace(f, `url(${base}${u})`, { weight: '700' }).load().then(ff => document.fonts.add(ff)).catch(() => {})));
  return fontsP;
}

const BLUE_CT = '#00387b', WHITE = '#f4f2ec', SIGN_BLUE = '#0b4ea2';
const REFCOL = { a: ['#0b4ea2', '#ffffff'], e: ['#0a8f3c', '#ffffff'], n: ['#d0202a', '#ffffff'], o: ['#ef8a1c', '#111111'], g: ['#0a8f3c', '#ffffff'], y: ['#f2c400', '#111111'] };

// ---------------------------------------------------------------- placas de calle: atlas compartido
const AW = 2048, AH = 2048, CW = 204, CH = 112, COLS = Math.floor(AW / CW), ROWS = Math.floor(AH / CH);
const PW = 0.55, PH = 0.30;

function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.roundRect(X, Y, w, h, r); }
function fitFont(x, text, family, size, maxW) {
  let s = size; x.font = `700 ${s}px ${family}`;
  while (s > 8 && x.measureText(text).width > maxW) { s -= 1; x.font = `700 ${s}px ${family}`; }
  return s;
}

function drawPlate(x, ox, oy, sub, main, style) {
  const w = CW - 4, h = CH - 4, X = ox + 2, Y = oy + 2;
  x.clearRect(ox, oy, CW, CH);
  const ct = style === 0;
  roundRect(x, X, Y, w, h, 9); x.fillStyle = ct ? BLUE_CT : WHITE; x.fill();
  // filete a 10 mm del borde
  const ins = w * 0.018 + 1.5;
  roundRect(x, X + ins, Y + ins, w - 2 * ins, h - 2 * ins, 6); x.lineWidth = 2.2; x.strokeStyle = ct ? '#ffffff' : '#1d3260'; x.stroke();
  const fg = ct ? '#ffffff' : '#1d3260';
  let left = X + ins + 6;
  if (ct) {
    // escudo esquemático (85×106 mm) arriba a la izquierda
    const sw = w * 0.13, sh = h * 0.34, sx = X + ins + 5, sy = Y + ins + 5;
    x.fillStyle = '#ffffff';
    x.fillRect(sx + sw * 0.15, sy, sw * 0.7, sh * 0.16); // corona
    for (let k = 0; k < 3; k++) x.fillRect(sx + sw * (0.18 + k * 0.27), sy - sh * 0.1, sw * 0.12, sh * 0.12);
    x.beginPath(); x.moveTo(sx, sy + sh * 0.22); x.lineTo(sx + sw, sy + sh * 0.22); x.lineTo(sx + sw, sy + sh * 0.7);
    x.quadraticCurveTo(sx + sw, sy + sh, sx + sw / 2, sy + sh * 1.08); x.quadraticCurveTo(sx, sy + sh, sx, sy + sh * 0.7); x.closePath(); x.fill();
    x.fillStyle = BLUE_CT; x.fillRect(sx + sw * 0.2, sy + sh * 0.36, sw * 0.6, sh * 0.08); x.fillRect(sx + sw * 0.46, sy + sh * 0.3, sw * 0.08, sh * 0.5);
    left = sx + sw + 6;
  }
  const right = X + w - ins - 6, cx = (left + right) / 2, mw = right - left;
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const words = main.split(' ');
  let lines = [main];
  fitFont(x, main, 'Antonio, "Arial Narrow", sans-serif', 46, mw);
  if (x.measureText(main).width >= mw * 0.98 && words.length > 1) {
    // dos líneas equilibradas
    let best = null;
    for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '); const m = Math.max(a.length, b.length); if (!best || m < best[0]) best = [m, a, b]; }
    lines = [best[1], best[2]];
  }
  const size = Math.min(...lines.map(l => fitFont(x, l, 'Antonio, "Arial Narrow", sans-serif', lines.length > 1 ? 34 : 46, mw)));
  x.font = `700 ${size}px Antonio, "Arial Narrow", sans-serif`;
  const subH = sub ? 20 : 0, total = lines.length * size * 0.98 + subH;
  let y = Y + h / 2 - total / 2 + size * 0.84;
  for (const l of lines) { x.fillText(l, cx, y); y += size * 0.98; }
  if (sub) { fitFont(x, sub, 'Antonio, "Arial Narrow", sans-serif', 19, mw); x.fillText(sub, cx, y - size * 0.98 + subH + 2); }
}

class PlateAtlas {
  constructor(cw = CW, ch = CH, draw = drawPlate) {
    this.cw = cw; this.ch = ch; this.draw = draw; this.cols = Math.floor(AW / cw); this.rows = Math.floor(AH / ch);
    this.c = document.createElement('canvas'); this.c.width = AW; this.c.height = AH;
    this.x = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const n = this.cols * this.rows; this.free = Array.from({ length: n }, (_, i) => n - 1 - i);
    this.cells = new Map(); // clave → { cell, refs }
    this.dirty = false;
  }
  get(key, sub, main, style) {
    let e = this.cells.get(key);
    if (!e) {
      if (!this.free.length) return -1;
      e = { cell: this.free.pop(), refs: 0 };
      this.draw(this.x, (e.cell % this.cols) * this.cw, Math.floor(e.cell / this.cols) * this.ch, sub, main, style, this.cw, this.ch);
      this.cells.set(key, e); this.dirty = true;
    }
    e.refs++; return e.cell;
  }
  release(keys) {
    for (const k of keys) { const e = this.cells.get(k); if (e && --e.refs <= 0) { this.cells.delete(k); this.free.push(e.cell); } }
  }
  flush() { if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; } }
}

function atlasMaterial(atlas, key, extra = {}) {
  const { cols, cw, ch } = atlas;
  const m = new THREE.MeshStandardMaterial({ map: atlas.tex, roughness: 0.4, metalness: 0.0, alphaTest: 0.5, ...extra });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        float pc = mod(aCell, ${cols}.0), pr = floor(aCell / ${cols}.0);
        vMapUv = vec2((pc * ${cw}.0 + 2.0 + uv.x * ${cw - 4}.0) / ${AW}.0, 1.0 - (pr * ${ch}.0 + 2.0 + (1.0 - uv.y) * ${ch - 4}.0) / ${AH}.0);`);
    if (extra.side === THREE.DoubleSide) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.5, 0.52, 0.54);');
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// cartel flecha blanco de carretera convencional / travesía: letra negra, orla negra, punta hacia el destino
function drawArrowPlate(x, ox, oy, name, _u, side, cw, ch) {
  x.clearRect(ox, oy, cw, ch);
  const X = ox + 2, Y = oy + 2, w = cw - 4, h = ch - 4, t = h * 0.42, r = side > 0;
  const shape = (ins) => {
    x.beginPath();
    if (r) { x.moveTo(X + ins, Y + ins); x.lineTo(X + w - t - ins * 0.4, Y + ins); x.lineTo(X + w - ins * 1.4, Y + h / 2); x.lineTo(X + w - t - ins * 0.4, Y + h - ins); x.lineTo(X + ins, Y + h - ins); }
    else { x.moveTo(X + w - ins, Y + ins); x.lineTo(X + t + ins * 0.4, Y + ins); x.lineTo(X + ins * 1.4, Y + h / 2); x.lineTo(X + t + ins * 0.4, Y + h - ins); x.lineTo(X + w - ins, Y + h - ins); }
    x.closePath();
  };
  shape(0); x.fillStyle = '#f7f7f4'; x.fill();
  shape(5); x.lineWidth = 3.5; x.strokeStyle = '#151515'; x.lineJoin = 'round'; x.stroke();
  x.fillStyle = '#151515'; x.textBaseline = 'middle'; x.textAlign = 'center';
  const left = r ? X + 14 : X + t + 6, right = r ? X + w - t - 6 : X + w - 14;
  let sz = 50; x.font = `700 ${sz}px Overpass, Arial, sans-serif`;
  while (sz > 18 && x.measureText(name).width > right - left) { sz -= 2; x.font = `700 ${sz}px Overpass, Arial, sans-serif`; }
  x.fillText(name, (left + right) / 2, Y + h / 2 + 3);
}

export class Signage {
  constructor(data, d, chunk) {
    this.data = data; this.d = d; this.CH = chunk;
    this.byChunk = new Map(); this.panelsBy = new Map();
    if (data?.plates) for (const p of data.plates) {
      const k = d.key(Math.floor((p[0] - d.X0) / chunk), Math.floor((p[1] - d.Z0) / chunk));
      let a = this.byChunk.get(k); if (!a) this.byChunk.set(k, a = []); a.push(p);
    }
    if (data?.panels) for (const p of data.panels) {
      const k = d.key(Math.floor((p.x - d.X0) / chunk), Math.floor((p.z - d.Z0) / chunk));
      let a = this.panelsBy.get(k); if (!a) this.panelsBy.set(k, a = []); a.push(p);
    }
    this.dirsBy = new Map();
    if (data?.dirs) for (const p of data.dirs) {
      const k = d.key(Math.floor((p[0] - d.X0) / chunk), Math.floor((p[1] - d.Z0) / chunk));
      let a = this.dirsBy.get(k); if (!a) this.dirsBy.set(k, a = []); a.push(p);
    }
    this.atlas = null;
    this.plateGeo = new THREE.PlaneGeometry(PW, PH);
    this.mat = null;
  }

  plates(k, T, add) {
    const list = this.byChunk.get(k); if (!list?.length) return;
    if (!this.atlas) {
      this.atlas = new PlateAtlas();
      this.mat = atlasMaterial(this.atlas, 'streetplate3', { roughness: 0.35 });
    }
    const names = this.data.plateNames, keys = [], cells = [], mats = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (const [x, z, a, y, ni, st] of list) {
      const [sub, main] = names[ni], key = ni + ':' + st;
      const cell = this.atlas.get(key, sub, main, st); if (cell < 0) continue;
      keys.push(key); cells.push(cell);
      q.setFromAxisAngle(up, a); m.compose(v.set(x, T.heightAt(x, z) + y, z), q, s); mats.push(m.clone());
    }
    if (!cells.length) return;
    this.atlas.flush();
    const g = this.plateGeo.clone();
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 1));
    const im = new THREE.InstancedMesh(g, this.mat, cells.length);
    mats.forEach((mm, i) => im.setMatrixAt(i, mm));
    im.computeBoundingSphere(); im.receiveShadow = true;
    im.userData.onDispose = () => this.atlas.release(keys);
    add(im);
  }

  // ------------------------------------------------------------ flechas de dirección (sobre los postes que detecta Mapillary)
  dirs(k, T, add) {
    const list = this.dirsBy.get(k); if (!list?.length) return;
    if (!this.datlas) {
      this.datlas = new PlateAtlas(340, 92, drawArrowPlate);
      this.dmat = atlasMaterial(this.datlas, 'dirplate1', { side: THREE.DoubleSide, roughness: 0.5 });
      this.dgeo = new THREE.PlaneGeometry(1.45, 0.38);
      this.dpole = new THREE.CylinderGeometry(0.045, 0.045, 3.0, 6).translate(0, 1.5, 0);
      this.poleMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.7 });
    }
    const keys = [], cells = [], mats = [], pm = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (const p of list) {
      const [x, z, a] = p, y = T.heightAt(x, z);
      q.setFromAxisAngle(up, a);
      const rx = Math.cos(a), rz = -Math.sin(a); // derecha de la placa vista de frente
      for (let i = 0; i < 2 && p[3 + i * 2]; i++) {
        const name = p[3 + i * 2], side = p[4 + i * 2], key = name + ':' + side;
        const cell = this.datlas.get(key, name, '', side); if (cell < 0) continue;
        keys.push(key); cells.push(cell);
        const off = side * 0.62; // la flecha sobresale del poste hacia su lado
        m.compose(v.set(x + rx * off + Math.sin(a) * 0.06, y + 2.62 - i * 0.44, z + rz * off + Math.cos(a) * 0.06), q, s); mats.push(m.clone());
      }
      m.compose(v.set(x, y - 0.05, z), q, s); pm.push(m.clone());
    }
    if (cells.length) {
      this.datlas.flush();
      const g = this.dgeo.clone(); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 1));
      const im = new THREE.InstancedMesh(g, this.dmat, cells.length); mats.forEach((mm, i) => im.setMatrixAt(i, mm));
      im.computeBoundingSphere(); im.castShadow = true; im.userData.smallCaster = true; im.userData.onDispose = () => this.datlas.release(keys); add(im);
    }
    const poles = new THREE.InstancedMesh(this.dpole, this.poleMat, pm.length); pm.forEach((mm, i) => poles.setMatrixAt(i, mm));
    poles.computeBoundingSphere(); poles.userData.sharedGeo = true; poles.castShadow = true; poles.userData.smallCaster = true; add(poles);
  }

  // ------------------------------------------------------------ paneles de autovía
  panels(k, T, add) {
    const list = this.panelsBy.get(k); if (!list?.length) return;
    const postMat = this.postMat || (this.postMat = new THREE.MeshStandardMaterial({ color: 0xa9aeb3, roughness: 0.45, metalness: 0.75 }));
    const backMat = this.backMat || (this.backMat = new THREE.MeshStandardMaterial({ color: 0x8e9398, roughness: 0.6, metalness: 0.5 }));
    for (const p of list) {
      const { canvas, w, h, arrow } = drawPanel(p);
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.06 });
      const grp = new THREE.Group();
      const y0 = T.heightAt(p.x, p.z), base = p.t === 'gore' ? 1.0 : 2.2;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); face.position.set(0, base + h / 2, 0.04);
      const back = new THREE.Mesh(arrow ? arrowShape(w, h) : new THREE.BoxGeometry(w, h, 0.06), backMat); back.position.set(0, base + h / 2, 0);
      grp.add(face, back);
      for (const sx of p.t === 'gore' ? [-w * 0.3, w * 0.25] : [-w * 0.32, w * 0.32]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, base + h - 0.1, 8), postMat);
        post.position.set(sx, (base + h - 0.1) / 2 - 0.3, -0.12); grp.add(post);
      }
      grp.position.set(p.x, y0, p.z); grp.rotation.y = p.a;
      grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      grp.userData.ownTex = tex; grp.userData.onDispose = () => { tex.dispose(); mat.dispose(); grp.traverse(o => o.isMesh && o.geometry.dispose()); };
      add(grp);
    }
  }
}

function arrowShape(w, h) {
  const s = new THREE.Shape(); const t = h * 0.5;
  s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2 - t, -h / 2); s.lineTo(w / 2, 0); s.lineTo(w / 2 - t, h / 2); s.lineTo(-w / 2, h / 2); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03);
}

// panel azul de autovía (preaviso o cartel flecha) dibujado en un canvas
function drawPanel(p) {
  const rows = p.rows.slice(0, 3), gore = p.t === 'gore';
  const PX = 110; // píxeles por metro
  const tmp = document.createElement('canvas').getContext('2d');
  // ancho: el destino más largo
  let tw = 0;
  for (const [name, ref] of rows) {
    tmp.font = '700 64px Overpass, Arial, sans-serif'; let wv = tmp.measureText(name).width;
    if (ref) { tmp.font = '700 44px Overpass, Arial, sans-serif'; wv += ref.split(/[ ;]/).filter(Boolean).reduce((s, r) => s + tmp.measureText(r).width + 46, 0); }
    tw = Math.max(tw, wv);
  }
  const rowH = 86, top = p.ex ? 96 : 30, bottom = gore ? 30 : 84;
  const arrowW = gore ? 0 : 170;
  const W = Math.min(1500, Math.max(520, tw + 80 + arrowW)), H = top + rows.length * rowH + bottom;
  const tip = gore ? H * 0.5 : 0;
  const c = document.createElement('canvas'); c.width = Math.ceil(W + tip); c.height = Math.ceil(H);
  const x = c.getContext('2d');
  // fondo y orla blanca
  const shape = (ins, r) => {
    x.beginPath();
    if (gore) { x.moveTo(ins + r, ins); x.lineTo(W - ins * 0.4, ins); x.lineTo(W + tip - ins * 1.6, H / 2); x.lineTo(W - ins * 0.4, H - ins); x.lineTo(ins + r, H - ins); x.arcTo(ins, H - ins, ins, H - ins - r, r); x.lineTo(ins, ins + r); x.arcTo(ins, ins, ins + r, ins, r); }
    else x.roundRect(ins, ins, W - 2 * ins, H - 2 * ins, r);
    x.closePath();
  };
  shape(0, 22); x.fillStyle = SIGN_BLUE; x.fill();
  shape(10, 14); x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke();
  x.textBaseline = 'middle';
  // número de salida en recuadro blanco
  if (p.ex) {
    x.font = '700 50px Overpass, Arial, sans-serif'; const ew = x.measureText(p.ex).width + 36;
    x.lineWidth = 5; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(30, 22, ew, 62, 8); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(p.ex, 30 + ew / 2, 55);
  }
  // filas: placa de carretera + destino
  let y = top + rowH / 2;
  for (const [name, ref, col] of rows) {
    let cx = 38;
    for (const r of (ref || '').split(/[ ;]/).filter(Boolean).slice(0, 2)) {
      const cc = REFCOL[refColour(r)] || REFCOL[col] || REFCOL.a;
      x.font = '700 44px Overpass, Arial, sans-serif'; const rw = x.measureText(r).width + 26;
      x.fillStyle = cc[0]; x.beginPath(); x.roundRect(cx, y - 30, rw, 60, 7); x.fill();
      x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke();
      x.fillStyle = cc[1]; x.textAlign = 'center'; x.fillText(r, cx + rw / 2, y + 2); cx += rw + 20;
    }
    x.font = '700 64px Overpass, Arial, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left';
    const maxw = W - cx - 40 - arrowW; let s = 64;
    while (s > 30 && x.measureText(name).width > maxw) { s -= 2; x.font = `700 ${s}px Overpass, Arial, sans-serif`; }
    x.fillText(name, cx, y + 4); y += rowH;
  }
  if (!gore) {
    // flecha de salida (oblicua hacia arriba a la derecha) y distancia
    x.save(); x.translate(W - 100, top + rows.length * rowH / 2); x.rotate(Math.PI / 4); x.fillStyle = '#fff';
    x.beginPath(); x.moveTo(0, -62); x.lineTo(36, -16); x.lineTo(12, -16); x.lineTo(12, 56); x.lineTo(-12, 56); x.lineTo(-12, -16); x.lineTo(-36, -16); x.closePath(); x.fill(); x.restore();
    x.font = '700 54px Overpass, Arial, sans-serif'; x.textAlign = 'right'; x.fillStyle = '#fff';
    x.fillText(`${p.dist} m`, W - 40, H - 44);
  }
  return { canvas: c, w: c.width / PX, h: c.height / PX, arrow: gore };
}

function refColour(r) {
  r = r.toUpperCase();
  if (r.startsWith('E-')) return 'e';
  if (/^(A|AP|CT|MU)-/.test(r)) return 'a';
  if (r.startsWith('N-')) return 'n';
  if (/^RM-[A-Z]/.test(r)) return 'y';
  return 'o';
}
