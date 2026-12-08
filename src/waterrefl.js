// Reflejo plano del agua (y = 0) a baja resolución: cielo, relieve, edificios, árboles, barcos y muelles.
// Se basa en el Reflector de three.js (cámara espejo con plano de recorte oblicuo), pero solo dibuja la
// capa 2, a un cuarto de resolución, sin sombras y únicamente cuando la cámara está cerca del agua.
import * as THREE from 'three';

export const REFL_LAYER = 2;

export class WaterReflection {
  constructor(renderer, scale = 0.25) {
    this.r = renderer; this.scale = scale;
    // dos destinos alternos: se dibuja en uno mientras el agua aún puede estar leyendo el otro (con uno solo,
    // Direct3D esperaba a que la GPU terminase el fotograma anterior: ~5–8 ms de CPU parada en la Iris Xe)
    this.rts = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: true }); t.texture.generateMipmaps = false; return t; });
    this.rt = this.rts[0]; this.ri = 0;
    this.texU = { value: this.rt.texture };
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(REFL_LAYER);
    this.texMat = new THREE.Matrix4();
    this.on = { value: 0 };
    this.frame = 0;
    this._v = new THREE.Vector3(); this._t = new THREE.Vector3(); this._l = new THREE.Vector3(); this._rot = new THREE.Matrix4();
    this._plane = new THREE.Plane(); this._clip = new THREE.Vector4(); this._q = new THREE.Vector4(); this._cc = new THREE.Color();
    this.normal = new THREE.Vector3(0, 1, 0);
  }
  setSize(w, h) { for (const t of this.rts) t.setSize(Math.max(64, Math.round(w * this.scale)), Math.max(32, Math.round(h * this.scale))); }

  // want: 0..1 (se apaga lejos del agua o en las alturas); every: cada cuántos fotogramas se redibuja
  update(scene, camera, want, every = 2) {
    this.on.value += (want - this.on.value) * 0.15;
    if (this.on.value < 0.02 || (this.frame++ % every)) return false;
    const cam = this.cam, N = this.normal;
    const cp = this._v.setFromMatrixPosition(camera.matrixWorld);
    if (cp.y <= 0.05) return false;
    // posición y punto de mira reflejados en el plano y = 0
    this._rot.extractRotation(camera.matrixWorld);
    const look = this._l.set(0, 0, -1).applyMatrix4(this._rot).add(cp);
    cam.position.set(cp.x, -cp.y, cp.z);
    this._t.set(look.x, -look.y, look.z);
    cam.up.set(0, 1, 0).applyMatrix4(this._rot).reflect(N);
    cam.lookAt(this._t);
    cam.far = Math.min(camera.far, 1500); cam.near = camera.near;
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    this.texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.texMat.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // plano de recorte oblicuo: nada de lo que hay bajo el agua (cascos, fondo) aparece en el reflejo
    this._plane.setFromNormalAndCoplanarPoint(N, this._t.set(0, 0.02, 0)).applyMatrix4(cam.matrixWorldInverse);
    const c = this._clip.set(this._plane.normal.x, this._plane.normal.y, this._plane.normal.z, this._plane.constant), P = cam.projectionMatrix.elements, q = this._q;
    q.x = (Math.sign(c.x) + P[8]) / P[0]; q.y = (Math.sign(c.y) + P[9]) / P[5]; q.z = -1; q.w = (1 + P[10]) / P[14];
    c.multiplyScalar(2 / c.dot(q));
    P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w;
    const r = this.r, prev = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, alpha = r.getClearAlpha();
    r.getClearColor(this._cc);
    r.shadowMap.autoUpdate = false;
    this.ri = 1 - this.ri; this.rt = this.rts[this.ri];
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear();
    r.render(scene, cam);
    this.texU.value = this.rt.texture;
    r.setRenderTarget(prev); r.setClearColor(this._cc, alpha); r.shadowMap.autoUpdate = sh;
    return true;
  }
}
