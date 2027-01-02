// Luz de noche en la calle: las ocho farolas más cercanas alumbran árboles, lluvia y suelo mojado (en los sombreadores), cada farola
// visible lleva su halo y el cielo recoge el resplandor del pueblo. Sin luces de Three.js: cuesta lo mismo con diez farolas que con mil.
import * as THREE from 'three';
import { G } from './sky.js';

const N = 8, MAX = 160, VISTA = 230;
export const F = { value: Array.from({ length: N }, () => new THREE.Vector4(0, -1e4, 0, 0)) };   // x, y, z del foco y cuánto pesa

// luz que llega a un punto (sin sombra) y su brillo sobre una superficie mojada: alargado hacia quien mira, como en la calle
export const FAROLAS_GLSL = /* glsl */`
  uniform vec4 uFar[${N}];
  float farLuz(vec3 p){ float s = 0.0; for (int i = 0; i < ${N}; i++) { vec3 d = uFar[i].xyz - p; s += uFar[i].w/(1.0 + dot(d, d)*0.09); } return s; }
  vec3 farBrillo(vec3 p, vec3 n, float k){ vec3 v = normalize(cameraPosition - p); float s = 0.0;
    for (int i = 0; i < ${N}; i++) { vec3 d = uFar[i].xyz - p; float q = inversesqrt(dot(d, d)); vec3 h = normalize(v + d*q); s += uFar[i].w*pow(max(dot(n, h), 0.0), k)*min(1.0, 9.0*q); }
    return vec3(1.0, 0.68, 0.36)*s*(0.06 + 0.94*pow(1.0 - max(dot(n, v), 0.0), 4.0)); }`;

let nube = null, lista = [], en = [1e9, 1e9], t = 0;

function crea(scene) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
  nube = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uNight: G.uNight, uRain: G.uRain, uAlto: { value: 800 } },
    vertexShader: `uniform float uRain, uAlto; varying float vA; void main(){ vec4 m = viewMatrix*vec4(position, 1.0); float d = length(m.xyz);
      m.xyz *= max(0.0, 1.0 - 0.7/d);   // delante del farol, para que no lo corte su propia carcasa
      gl_Position = projectionMatrix*m; gl_PointSize = min(uAlto*projectionMatrix[1][1]*(1.5 + uRain*1.1)/max(d, 1.0), 400.0);
      vA = (1.0 - smoothstep(${(VISTA * 0.6).toFixed(1)}, ${VISTA.toFixed(1)}, d))*smoothstep(0.6, 2.6, d); }`,
    fragmentShader: `uniform float uNight, uRain; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5)*2.0; if (r > 1.0) discard; float c = 1.0 - r;
      gl_FragColor = vec4(vec3(1.0, 0.7, 0.38)*(c*c*c*(0.34 + 0.2*uRain) + exp(-r*r*90.0)*1.1)*vA*uNight, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  nube.frustumCulled = false; nube.renderOrder = 5; nube.name = 'halos'; scene.add(nube);
}

const P = new THREE.Vector3(), W = new THREE.Vector3();
// cada fotograma; d: datos del mundo, T: relieve. Devuelve el resplandor del lugar: 0 en el campo, 1 en el centro de un pueblo
export function actualizaNoche(scene, d, T, camera, dt, alto) {
  const no = G.uNight.value, c = camera.position; if (!nube) crea(scene);
  nube.visible = no > 0.02; if (!nube.visible) { t = 0; return; }
  t -= dt; if (t <= 0 || Math.hypot(c.x - en[0], c.z - en[1]) > 25) {
    t = 2; en = [c.x, c.z]; lista = []; const [ci, cj] = d.chunkOf(c.x, c.z);
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) if (i >= 0 && j >= 0 && i < d.nx && j < d.nz) for (const l of d.lampsBy[d.key(i, j)]) {
      const r = Math.hypot(l[0] - c.x, l[1] - c.z); if (r < VISTA + 25) lista.push([l, r]);
    }
    lista.sort((a, b) => a[1] - b[1]);
    const a = nube.geometry.attributes.position; let n = 0;
    for (const [l] of lista) for (const f of l.focos || (l.foco ? [l.foco] : [])) if (n < MAX) a.setXYZ(n++, ...f);   // el foco lo apunta quien coloca la farola
    nube.geometry.setDrawRange(0, n); a.needsUpdate = true; if (lista.some(([l, r]) => !l.foco && r < 150)) t = 0.3;   // manzana a medio levantar: se repasa enseguida
    const g = Math.min(1, lista.length / 90), o = G.uResplandor.value; G.uResplandor.value = o < 0 ? g : o + (g - o) * 0.5;
  }
  nube.material.uniforms.uAlto.value = alto / 2;
  // las más cercanas a lo que se está mirando; la novena marca dónde se apagan, para que ninguna entre de golpe
  camera.getWorldDirection(W); P.set(c.x + W.x * 9, 0, c.z + W.z * 9); const m = [];
  for (const [l] of lista) { const r = Math.hypot(l[0] - P.x, l[1] - P.z); if (r < 70) m.push([l, r]); }
  m.sort((a, b) => a[1] - b[1]); const fin = m[N] ? m[N][1] : 70;
  F.value.forEach((v, i) => { const q = m[i]; if (!q) return v.set(0, -1e4, 0, 0); const [l, r] = q, f = l.foco || [l[0], T.heightAt(l[0], l[1]) + 5, l[1]], k = Math.min(1, Math.max(0, (fin - r) / (fin * 0.3 + 1e-3))); v.set(f[0], f[1], f[2], no * k * k * (3 - 2 * k)); });
}
