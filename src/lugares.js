// Lugares reales de los pueblos, levantados en Blender sobre su huella catastral a partir de fotos libres
// (tools/blender/lugares.py). Un solo material para todos: mosaicos de Poly Haven en una textura por capas, el
// color de la pintura por vértice y un mapa propio de cada obra con la oclusión, los chorretones y la humedad.
// Qué obras hay lo dice la ficha de cada pueblo («lugares»). Cada una se descarga al acercarse y se suelta al alejarse: así caben muchas
// sin cargar el móvil. Uso: await cargarLugares(base, aniso, tam); buildMonuments() llama a colocarLugares() y el bucle, a actualizarLugares().
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { G } from './sky.js';

const CAPAS = [['enlucido', 2], ['sillar', 1.5], ['marmol', 2], ['teja', 2.5], ['tabla', 1.6], ['plana', 4], ['escama', 1.5], ['ladrillo', 2], ['mampuesto', 2]]; // en la malla: 0 a 6 mosaicos, 7 liso, 8 vidrio, 9 ladrillo, 10 mampuesto
const obras = [], VISTA = 1700, DETALLE = 190; let enCurso = 0;
let base = document.baseURI, mos = null, aniso = 4;

const imagen = async (f) => { const im = new Image(); im.src = new URL('assets/models/' + f, base).href; await im.decode(); return im; };

// Las mallas van en .glb; si llegaran comprimidas con gzip, se reconoce la firma y se abren.
async function malla(gltf, k) {
  const r = await fetch(new URL(`assets/models/lugar_${k}.glb`, base)); if (!r.ok) throw new Error('HTTP ' + r.status);
  let b = await r.arrayBuffer(); const u = new Uint8Array(b, 0, 2);
  if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return gltf.parseAsync(b, '');
}

async function capas(sufijo, tam) {
  const n = CAPAS.length, D = new Uint8Array(tam * tam * 4 * n), c = document.createElement('canvas'); c.width = c.height = tam; const x = c.getContext('2d', { willReadFrequently: true });
  const ims = await Promise.all(CAPAS.map(([k]) => imagen(`lugar_mos_${k}_${sufijo}.jpg`)));
  ims.forEach((im, i) => { x.drawImage(im, 0, 0, tam, tam); D.set(x.getImageData(0, 0, tam, tam).data, i * tam * tam * 4); });
  const t = new THREE.DataArrayTexture(D, tam, tam, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // ya está en la gráfica
  return t;
}

// Mosaicos comunes; si algo falla, el juego sigue con los edificios genéricos.
export async function cargarLugares(b, an = 4, tam = 1024) {
  base = b; aniso = Math.min(8, an);
  try { const [c, n] = await Promise.all([capas('col', Math.min(1024, tam)), capas('nor', Math.min(1024, tam))]); mos = { c: { value: c }, n: { value: n } }; return true; } catch (e) { console.warn('sin mosaicos de los lugares', e); return false; }
}

export async function cargarObra(k, vela) {
  const [g, im] = await Promise.all([malla(new GLTFLoader(), k), imagen(`lugar_${k}_uso.jpg`)]);
  let m; g.scene.traverse(o => { if (o.isMesh) m = o; }); const geo = m.geometry, e = m.userData.base ? m.userData : geo.userData;
  geo.setAttribute('aM', geo.attributes._m); geo.deleteAttribute('_m'); geo.setAttribute('aUso', geo.attributes.uv1); geo.deleteAttribute('uv1'); geo.setAttribute('aTinte', geo.attributes.color); geo.deleteAttribute('color');
  const uso = new THREE.Texture(im); uso.flipY = false; uso.anisotropy = aniso; uso.needsUpdate = true;
  return { geo, e, uso, mat: material(uso, e, vela) };
}

function material(uso, { mugre = [0.6, 0.54, 0.45], foco = 0.6 }, vela) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); if (vela) m.defines.VELA = 1;   // toldos: la tela pegada a la cámara se deshace para no tapar el camión
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uMosC: mos.c, uMosN: mos.n, uUso: { value: uso }, uNight: G.uNight, uWet: G.uWet, uMugre: { value: new THREE.Vector3(...mugre) }, uFoco: { value: foco } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aM; attribute vec2 aUso; attribute vec4 aTinte; varying vec2 vMt, vUso; varying vec3 vTi, vPl, vNl; varying vec3 vMx; flat varying float vCapa;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMt = uv/256.0; vUso = aUso; vTi = pow(aTinte.rgb, vec3(2.2)); vPl = position; vNl = normal; vMx = aM.yzw/255.0; vCapa = aM.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform highp sampler2DArray uMosC, uMosN; uniform sampler2D uUso; uniform float uNight, uWet, uFoco; uniform vec3 uMugre;
      varying vec2 vMt, vUso; varying vec3 vTi, vPl, vNl; varying vec3 vMx; flat varying float vCapa; float gAo, gVid, gRug; vec3 gNt;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      
      #ifdef VELA
        if (abs(vNl.y) > 0.35 && smoothstep(8.0, 21.0, length(vViewPosition)) <= fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
      #endif
      int cp = int(vCapa + 0.5); bool plano = cp == 7 || cp == 8; vec4 us = texture2D(uUso, vUso); gAo = us.r*vMx.x; gVid = cp == 8 ? 1.0 : 0.0;
      float esc = ${CAPAS.map(([, m], i) => `cp == ${i > 6 ? i + 2 : i} ? ${(1 / m).toFixed(5)} : `).join('')}0.9;
      vec3 q = vec3(vMt*esc, plano ? 0.0 : cp > 8 ? float(cp - 2) : float(cp)), tc = pow(texture(uMosC, q).rgb, vec3(2.2))*2.0, tn = texture(uMosN, q).rgb;
      // el revoco repite cada 2 m: una segunda lectura girada y mayor rompe la trama
      if (cp == 0) { vec3 q2 = vec3(vMt.x*0.171 - vMt.y*0.09, vMt.x*0.09 + vMt.y*0.171, 0.0); tc *= mix(vec3(1.0), pow(texture(uMosC, q2).rgb, vec3(2.2))*2.0, 0.8); }
      gNt = vec3(tn.xy*2.0 - 1.004, 1.0); gRug = tn.z; if (plano) { tc = mix(vec3(1.0), tc, cp == 7 ? 0.5 : 0.0); gNt.xy *= cp == 7 ? 0.35 : 0.012; gRug = vMx.z + (cp == 7 ? (tn.z - 0.6)*0.3 : 0.0); }
      if (cp == 3) { float r = texture(uMosC, vec3(vMt*0.053, 0.0)).g; tc *= 0.55 + 0.8*r; tc = mix(tc, vec3(dot(tc, vec3(0.33)))*vec3(1.0, 0.95, 0.82), 0.5); }
      if (cp == 2) { tc = mix(vec3(1.0), tc, 0.34); gNt.xy *= 0.16; gRug = 0.45 + 0.4*tn.z; } // aplacado pulido: solo la veta
      if (cp == 1) tc = mix(vec3(1.0), tc, 0.55);
      if (cp == 9) tc = mix(vec3(1.0), tc, 0.6);   // la junta clara del ladrillo no debe mandar
      if (cp == 5) { tc = mix(vec3(dot(tc, vec3(0.33))), tc, 0.35); tc = pow(tc, vec3(1.25)); }
      if (cp == 6) gRug = 0.42 + 0.25*tn.z;
      diffuseColor.rgb = vTi*tc;
      if (!plano) {
        float su = clamp(us.g*(cp == 3 ? 0.0 : 1.0), 0.0, 1.0);
        diffuseColor.rgb *= 1.0 + (us.b - 0.42)*(cp == 0 ? -0.5 : -0.25); diffuseColor.rgb *= mix(vec3(1.0), uMugre, su*0.95);
        diffuseColor.rgb *= mix(vec3(0.62, 0.57, 0.5), vec3(1.0), smoothstep(0.1, 0.75, vMx.x)); // polvo en los rincones de las piezas pequeñas
      }
      diffuseColor.rgb *= 1.0 - uWet*0.22*(1.0 - gVid);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(gRug, gRug*(vNl.y > 0.4 ? 0.35 : 0.75), uWet), 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', `
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 ux = dFdx(vMt), uy = dFdy(vMt); vec3 T1 = cross(py, normal)*ux.x + cross(normal, px)*uy.x, B1 = cross(py, normal)*ux.y + cross(normal, px)*uy.y;
        float d = max(dot(T1, T1), dot(B1, B1)); if (d > 1e-14) { float k = inversesqrt(d); normal = normalize(T1*k*gNt.x*1.1 + B1*k*gNt.y*1.1 + normal*gNt.z); } }`)
      .replace('#include <emissivemap_fragment>', `
      { float al = clamp(1.0 - vPl.y/9.0, 0.0, 1.0), ver = 1.0 - abs(vNl.y);
        totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0, 0.74, 0.46)*uNight*gAo*ver*(0.22*al*al + uFoco*0.26*exp(-max(vPl.y - 0.5, 0.0)*0.055)*(0.55 + 0.45*us.b)); // farolas y proyectores de fachada
        float mx = max(vTi.r, max(vTi.g, vTi.b)), co = smoothstep(0.7, 0.86, 1.0 - min(vTi.r, min(vTi.g, vTi.b))/max(mx, 1e-4)); // el vidrio de color tiñe la luz de dentro
        totalEmissiveRadiance += (gVid > 0.5 ? mix(vec3(1.0, 0.72, 0.4), vTi/max(mx, 1e-4)*vec3(0.9, 0.7, 0.55), co)*(0.5 + 0.5*us.b) : diffuseColor.rgb)*vMx.y*uNight*0.8; }`)
      .replace('#include <aomap_fragment>', `
      { float a = mix(gAo, 1.0, gVid*0.6); reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= a*(gVid > 0.5 ? 1.0 : 0.6); reflectedLight.directDiffuse *= mix(1.0, a, 0.35); }`);
  };
  m.customProgramCacheKey = () => vela ? 'lugarv' : 'lugar'; return m;
}

// Apunta las obras de todas las fichas y marca su edificio genérico (b.lugar) para que world.js no lo dibuje. La colisión sigue siendo la del catastro.
export function colocarLugares(world, scene) {
  if (!mos) return; const B = world.d.buildings; obras.length = 0;
  for (const p of world.d.pueblos) for (const [k, l] of Object.entries(p.lugares || {})) {
    if (l.edificio !== undefined && !B[l.edificio]) continue;
    for (const i of [l.edificio, ...(l.quita || [])]) if (B[i]) B[i].lugar = true;
    obras.push({ k, l, world, scene, lod: null, pide: false, vela: (p.velas || []).includes(k) });
  }
}

// Carga lo que se acerca y suelta lo que queda lejos. Devuelve cuántas obras faltan por llegar.
export function actualizarLugares(x, z) {
  for (const o of obras) {
    const d = Math.hypot(o.l.ancla[0] - x, o.l.ancla[1] - z);
    if (o.lod && d > VISTA + 1300) { o.scene.remove(o.lod); o.res.geo.dispose(); o.res.lejos.dispose(); o.res.uso.dispose(); o.res.mat.dispose(); o.lod = o.res = null; }
    else if (!o.lod && !o.pide && d < VISTA + 200 && enCurso < 3) {
      o.pide = true; enCurso++;
      cargarObra(o.k, o.vela).then(r => { o.pide = false; monta(o, r); }).catch(e => { console.warn('sin lugar', o.k, e); for (const i of [o.l.edificio, ...(o.l.quita || [])]) if (o.world.d.buildings[i]) o.world.d.buildings[i].lugar = false; }).finally(() => enCurso--);
    }
  }
  return obras.reduce((a, o) => a + (!o.lod && Math.hypot(o.l.ancla[0] - x, o.l.ancla[1] - z) < VISTA + 200), 0);
}

function monta(o, r) {
  const { geo, e, mat } = r, T = o.world.T, [x, z] = e.ancla, y = Math.max(...(e.apoyo || [[0, 0]]).map(([u, v]) => T.heightAt(x + u, z + v))) + (e.alza || 0);
  const cerca = new THREE.Mesh(geo, mat), g2 = new THREE.BufferGeometry(); // de lejos: la misma malla sin barrotes, tejas sueltas ni listones
  for (const a in geo.attributes) g2.setAttribute(a, geo.attributes[a]); g2.setIndex(geo.index); g2.setDrawRange(0, e.base); g2.boundingSphere = geo.boundingSphere; g2.boundingBox = geo.boundingBox;
  const lejos = new THREE.Mesh(g2, mat), lod = new THREE.LOD(); lod.name = 'lugar_' + o.k; r.lejos = g2;
  for (const m of [cerca, lejos]) { m.castShadow = m.receiveShadow = true; m.layers.enable(1); }
  lod.addLevel(cerca, 0); lod.addLevel(lejos, DETALLE, 0.05); lod.addLevel(new THREE.Object3D(), VISTA, 0.05); lod.position.set(x, y, z); lod.updateMatrixWorld(true); o.scene.add(lod); o.lod = lod; o.res = r;
}
