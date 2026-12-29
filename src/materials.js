// Materiales: suelo pintado por trozos, fachadas procedurales, agua del Mar Menor y del Mediterráneo.
import * as THREE from 'three';
import { G } from './sky.js';
import { uDet, DETAIL_GLSL } from './detail.js';

export const NOISE = /* glsl */`
float hsh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float hsh3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+1.),f.x),f.y); }
float fbm3(vec2 p){ return vnoise(p)*.55+vnoise(p*2.13+7.)*.3+vnoise(p*4.7+3.)*.15; }
`;

// ---------------------------------------------------------------- suelo
// map: color pintado en canvas. maskMap: R asfalto, G charco de luz de farola, B arena/tierra suelta.
export function groundMaterial(map, maskMap) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
  m.userData.mask = { value: maskMap };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDet = uDet; sh.uniforms.uMask = m.userData.mask; sh.uniforms.uWet = G.uWet; sh.uniforms.uNight = G.uNight; sh.uniforms.uTime = G.uTime;
    sh.uniforms.uCoast = G.uCoast; sh.uniforms.uCoastO = G.uCoastO; sh.uniforms.uCoastS = G.uCoastS;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; uniform sampler2D uMask, uCoast; uniform vec2 uCoastO, uCoastS; uniform float uWet,uNight,uTime; ${NOISE} ${DETAIL_GLSL}
      float gAsph; float gWetMix; float gPud; vec2 gRel;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 mk = texture2D(uMask, vMapUv).rgb;
      gAsph = mk.r;
      float dn = fbm3(vWPos.xz*0.9);
      float dn2 = vnoise(vWPos.xz*7.0);
      gRel = vec2(0.0);
      diffuseColor.rgb *= 0.92 + dn*0.12;
      // asfalto: árido con relieve, rodadas algo más claras, parches y manchas de aceite
      if (gAsph > 0.02) {
        vec3 as = det2(vWPos.xz/2.5, 0.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.21)));
        float patchy = smoothstep(0.6, 0.64, vnoise(floor(vWPos.xz*vec2(0.11, 0.16)) + 4.0)*0.6 + vnoise(vWPos.xz*0.05)*0.5);
        vec3 ac = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333)))*vec3(1.05,1.0,0.93), 0.8)*2.1;
        ac *= mix(1.0, as.z, 0.75) * (0.86 + 0.28*vnoise(vWPos.xz*0.13 + 9.0)) * (1.0 - patchy*0.16);
        ac *= 1.0 - smoothstep(0.66, 0.8, vnoise(vWPos.xz*0.55))*0.2;
        diffuseColor.rgb = mix(diffuseColor.rgb, ac, gAsph); gRel += as.xy*0.8*gAsph;
      }
      // acera: baldosa de 40 cm con juntas (se desvanece a distancia)
      float side = smoothstep(0.3,0.42,mk.b)*(1.0-smoothstep(0.6,0.72,mk.b))*(1.0-gAsph);
      if (side > 0.01) { vec3 bd = det(vWPos.xz*0.5, 5.0); diffuseColor.rgb *= mix(1.0, bd.z, side*0.8); gRel += bd.xy*0.8*side; }
      // detalle de suelo sin asfaltar: matas de monte bajo y piedras sobre la ortofoto (que a ras de suelo es borrosa)
      float soil = (1.0 - gAsph) * (1.0 - side) * smoothstep(0.02, 0.1, diffuseColor.r - diffuseColor.b) * step(0.4, vWPos.y);
      if (soil > 0.01) {
        vec2 sq = vWPos.xz; float sfw = length(fwidth(sq));
        float near = 1.0 - smoothstep(0.08, 0.5, sfw);
        vec3 td = det2(sq/3.0, 4.0, smoothstep(0.35, 0.65, vnoise(sq*0.17)));
        diffuseColor.rgb *= mix(1.0, td.z, soil*0.85); gRel += td.xy*0.9*soil;
        float scrub = smoothstep(0.55, 0.72, vnoise(sq*0.55)*0.7 + dn*0.3) * smoothstep(0.35, 0.6, dn2);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.55,0.62,0.45), scrub*soil*0.75);
        if (near > 0.01) {
          diffuseColor.rgb *= 1.0 + (vnoise(sq*2.1) - 0.5)*0.22*soil*near;
        }
      }
      // playa: arena clara con ondas y pisadas
      float arena = smoothstep(0.75, 0.9, mk.b)*(1.0 - gAsph);
      if (arena > 0.01) { vec3 sd = det2(vWPos.xz/2.2, 1.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.3))); float l0 = dot(diffuseColor.rgb, vec3(0.3,0.6,0.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(0.62,0.51,0.36)*(0.75 + l0*0.6), 0.7)*(0.9 + 0.2*vnoise(vWPos.xz*1.7))*sd.z, arena);
        gRel = mix(gRel, sd.xy*1.3 + (vec2(vnoise(vWPos.xz*3.1), vnoise(vWPos.xz*3.1 + 40.)) - 0.5)*0.35, arena); }
      // césped y matorral verde: tono real, briznas y calvas
      float verde = smoothstep(0.012, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b))*(1.0 - gAsph)*(1.0 - side);
      if (verde > 0.01) { vec3 vd = det2(vWPos.xz/1.7, 4.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.31))); float l1 = dot(diffuseColor.rgb, vec3(0.3,0.6,0.1));
        float br = vnoise(vWPos.xz*vec2(23., 61.))*0.5 + vnoise(vWPos.zx*vec2(29., 71.))*0.5; br = mix(0.5, br, 1.0 - smoothstep(0.01, 0.06, length(fwidth(vWPos.xz))));
        vec3 gc = mix(vec3(0.115,0.15,0.05), vec3(0.24,0.22,0.10), smoothstep(0.4, 0.75, fbm3(vWPos.xz*0.23)))*(0.6 + 1.1*br)*(0.65 + min(l1, 0.5)*1.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, gc*mix(1.0, vd.z, 0.6), verde); gRel += vd.xy*0.8*verde; }
      float gris = (1.0 - verde)*(1.0 - gAsph)*(1.0 - side)*(1.0 - soil)*(1.0 - arena)*step(0.4, vWPos.y);
      if (gris > 0.01) { vec3 hd = det2(vWPos.xz*0.25, 2.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.19))), g2 = det(vWPos.xz/2.5, 0.0);
        diffuseColor.rgb *= mix(1.0, hd.z*mix(1.0, g2.z, 0.45), gris); gRel += (hd.xy*0.7 + g2.xy*0.4)*gris; }
      // tipo de orilla (muelle / roca) y pendiente del terreno
      vec4 cst = texture2D(uCoast, (vWPos.xz - uCoastO)/uCoastS);
      float csd = (cst.r*255.0 - 128.0)*0.5;
      vec3 fN = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
      float slope = 1.0 - abs(fN.y);
      float wy = vWPos.y;
      // roca: costa rocosa de Cabo de Palos y Calblanque y laderas empinadas (no en calles)
      float rockM = max(cst.a*smoothstep(26.0, 6.0, csd), smoothstep(0.09, 0.22, slope)) * (1.0 - gAsph);
      if (rockM > 0.01) {
        float rn = fbm3(vWPos.xz*0.35 + vWPos.y*0.2), rc = vnoise(vWPos.xz*2.3 + vWPos.y*1.7);
        vec3 rockCol = mix(vec3(0.30,0.28,0.25), vec3(0.55,0.48,0.38), rn) * (0.8 + rc*0.35);
        rockCol *= 1.0 - smoothstep(0.62, 0.72, vnoise(vWPos.xz*0.9 + vWPos.y))*0.35; // grietas
        rockCol = mix(rockCol, vec3(0.16,0.2,0.14), smoothstep(0.4, -0.2, wy)*0.7); // algas bajo el agua
        vec3 rd = det(vWPos.xz/3.0 + vWPos.y*0.3, 4.0); rockCol *= rd.z; gRel = mix(gRel, rd.xy*1.2, rockM);
        diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, rockM);
      }
      // muelle: losa de hormigón con juntas hasta el borde del agua
      float quayM = cst.b*smoothstep(14.0, 6.0, csd)*step(0.3, wy)*(1.0 - gAsph*0.6);
      if (quayM > 0.01) {
        vec2 qq = vWPos.xz/3.0; float qj = max(step(0.96, fract(qq.x)), step(0.96, fract(qq.y)));
        vec3 conc = vec3(0.6,0.58,0.54)*(0.88 + hsh(floor(qq))*0.14 + (fbm3(vWPos.xz*0.5)-0.5)*0.12)*(1.0 - qj*0.18);
        vec3 qd = det(vWPos.xz/4.0, 2.0); conc *= qd.z; gRel = mix(gRel, qd.xy*0.8, quayM);
        diffuseColor.rgb = mix(diffuseColor.rgb, conc, quayM);
      }
      // fondo marino y arena mojada (solo en playas)
      float soft = 1.0 - max(cst.a, cst.b);
      vec3 seabed = mix(vec3(0.78,0.72,0.55), vec3(0.42,0.46,0.38), clamp(-wy/4.0,0.,1.));
      seabed = mix(seabed, vec3(0.2,0.23,0.17), 1.0 - soft);
      diffuseColor.rgb = mix(diffuseColor.rgb, seabed, smoothstep(0.25,-0.3,wy));
      diffuseColor.rgb *= mix(1.0, 0.72, smoothstep(0.55,0.15,wy)*smoothstep(-0.4,0.1,wy)*step(0.8,mk.b)*soft);
      // lluvia: el asfalto se oscurece y forma charcos
      float puddle = smoothstep(0.55,0.75, fbm3(vWPos.xz*0.12+3.))*gAsph;
      gWetMix = uWet*(0.55+0.45*gAsph);
      gPud = puddle*uWet;
      diffuseColor.rgb *= 1.0 - gWetMix*0.35 - gPud*0.2;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 rl = gRel*(1.0 - gPud)*(1.0 - gWetMix*0.5); normal = normalize(normal + (viewMatrix*vec4(rl.x, 0.0, rl.y, 0.0)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(0.97, 0.86, gAsph);
      roughnessFactor = mix(roughnessFactor, 0.6, smoothstep(0.4, -0.1, vWPos.y)); // orilla mojada
      roughnessFactor = mix(roughnessFactor, mix(0.5, 0.08, gAsph*smoothstep(0.5,0.72,fbm3(vWPos.xz*0.12+3.))), gWetMix);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0,0.66,0.34)*mk.g*mk.g*uNight*1.5;`);
  };
  m.customProgramCacheKey = () => 'ground7';
  return m;
}

// ---------------------------------------------------------------- edificios
// rótulos de comercio: palabras genéricas, 2 columnas x 12 filas
let signTex = null;
function shopSigns() {
  if (signTex) return signTex;
  const W = ['PANADERÍA', 'FARMACIA', 'CAFETERÍA', 'FERRETERÍA', 'PELUQUERÍA', 'FRUTERÍA', 'ULTRAMARINOS', 'ZAPATERÍA', 'BAR', 'LIBRERÍA', 'ESTANCO', 'CARNICERÍA', 'ÓPTICA', 'FLORISTERÍA', 'MODA', 'REGALOS', 'MERCERÍA', 'DROGUERÍA', 'PIZZERÍA', 'ELECTRICIDAD', 'PESCADERÍA', 'PAPELERÍA', 'HELADERÍA', 'TALLER'];
  const F = ['700 62px Georgia, serif', '900 62px "Arial Narrow", Arial, sans-serif', '600 58px "Trebuchet MS", Verdana, sans-serif', 'italic 700 62px Georgia, serif'];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  W.forEach((w, i) => { x.font = F[(i * 7) % 4]; x.fillText(w, (i % 2) * 512 + 256, (Math.floor(i / 2) + 0.53) * 1024 / 12, 470); });
  signTex = new THREE.CanvasTexture(c); signTex.anisotropy = 8; return signTex;
}
// Atributos por vértice: uv = (metros a lo largo de la fachada, metros de altura), aB = (semilla, tipo, altura total, cubierta[0/1])
export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSigns = { value: shopSigns() }; sh.uniforms.uZenith = G.uZenith; sh.uniforms.uHorizon = G.uHorizon;
    sh.uniforms.uDet = uDet; sh.uniforms.uSunDir = G.uSunDir; sh.uniforms.uNight = G.uNight; sh.uniforms.uWet = G.uWet; sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aB; attribute vec2 aUv; flat varying vec4 vB; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vB = aB; vF = aUv; vWPos = (modelMatrix*vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      flat varying vec4 vB; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN; uniform float uNight,uWet,uTime; ${NOISE}
      uniform vec3 uSunDir, uZenith, uHorizon; uniform sampler2D uSigns; ${DETAIL_GLSL}
      // lo que refleja un cristal a pie de calle: las casas de enfrente recortadas contra el cielo
      vec3 streetRef(vec3 R){ float az = atan(R.x, R.z)*7.0; float top = 0.16 + 0.3*hsh(vec2(floor(az), 3.)); float hz = smoothstep(top-0.02, top+0.02, R.y);
        vec3 cs = mix(vec3(0.34,0.31,0.27), vec3(0.2,0.2,0.21), hsh(vec2(floor(az), 8.)))*(0.7 + 0.3*step(0.45, fract(R.y*14.))*step(0.4, fract(az*3.)));
        return mix(cs*(R.y < 0. ? 0.6 : 1.0), mix(uHorizon, uZenith, clamp(R.y*1.3, 0., 1.)), hz); }
      float fWin, fGlass, fMetal, fSh; vec3 fEmit, fT, fB; vec2 fRel; vec4 fNo;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      fWin = 0.; fGlass = 0.; fMetal = 0.; fEmit = vec3(0.); fRel = vec2(0.); fNo = vec4(0.); fSh = 1.;
      float seed = floor(vB.x*4096.+0.5)/4096.; float kind = floor(vB.y+0.5); float H = vB.z; float rw = floor(vB.w+0.5); float roofTop = mod(rw, 2.0); bool realRoof = rw >= 2.0;
      vec3 wall = diffuseColor.rgb;
      bool isRoof = vWN.y > 0.5;
      if (isRoof) {
        vec2 q = vWPos.xz, dn = length(vWN.xz) > 0.04 ? normalize(vWN.xz) : vec2(0.,1.), ac = vec2(-dn.y, dn.x);
        fT = vec3(ac.x, 0., ac.y); fB = vec3(dn.x, 0., dn.y);
        if (roofTop > 0.5) {
          // teja árabe, alineada con la caída del faldón
          vec3 t = det(vec2(dot(q, ac), dot(q, dn)/max(vWN.y, 0.3))*0.5, 3.0); fRel = t.xy*0.9;
          vec3 base = realRoof ? wall*1.12 : mix(vec3(0.62,0.31,0.19), vec3(0.72,0.42,0.28), seed);
          diffuseColor.rgb = base*mix(1.0, t.z, 0.85)*(0.88 + 0.24*vnoise(q*0.5));
        } else {
          // azotea: baldosín catalán o mortero, con manchas de agua
          bool rojo = !realRoof && seed > 0.62;
          vec3 t = rojo ? det(q, 5.0) : det2(q*0.25, 2.0, smoothstep(0.35, 0.65, vnoise(q*0.2)));
          fRel = t.xy*0.7;
          vec3 base = realRoof ? wall : (rojo ? vec3(0.62,0.38,0.28) : mix(vec3(0.6,0.58,0.54), vec3(0.74,0.71,0.66), seed));
          diffuseColor.rgb = base*mix(1.0, t.z, 0.8)*(0.84 + 0.3*fbm3(q*0.3+seed*9.));
        }
      } else {
        float u = vF.x, v = vF.y;
        float fw = length(fwidth(vF));
        float hf = 1.0 - smoothstep(0.03, 0.1, fw);
        // ejes de la fachada: fT en el sentido de u, fB hacia arriba
        fB = vec3(0.,1.,0.); vec3 WN = normalize(vWN); fT = normalize(cross(fB, WN));
        fT *= dot(dFdx(vWPos),fT)*dFdx(u) + dot(dFdy(vWPos),fT)*dFdy(u) < 0. ? -1. : 1.;
        vec3 Vw = normalize(cameraPosition - vWPos);
        vec2 par = vec2(dot(Vw,fT), Vw.y)/max(dot(Vw,WN), 0.14);
        float sz_ = dot(uSunDir,WN); vec2 sp = vec2(dot(uSunDir,fT), uSunDir.y)/max(sz_, 0.05);
        float ground = (kind==2.||kind==4.||kind==10.||kind==8.) ? 3.8 : 3.0;
        float fh = 3.1;
        float bay = kind==10. ? 3.4 : (kind==1. ? 4.2 : 3.3) + floor(seed*3.)*0.3;
        float bi = floor(u/bay), bu = fract(u/bay);
        float flo = floor((v-ground)/fh); float fv = fract((v-ground)/fh);
        float r = hsh(vec2(bi, flo) + seed*31.7);
        bool viv = kind==0.||kind==1.||kind==2.||kind==4.||kind==6.;

        // --- paño: enlucido, ladrillo visto, chapa o sillería
        bool brick = (kind==2.||kind==0.||kind==4.) && fract(seed*7.3) > 0.62 && wall.r - wall.b > 0.09;
        if (brick) {
          vec3 t = det(vec2(u,-v)*0.5, 7.0); fRel = vec2(t.x,-t.y)*0.8;
          float mort = smoothstep(1.18, 1.32, t.z);
          wall = mix(mix(wall, vec3(0.60,0.34,0.23), 0.6)*t.z, vec3(0.62,0.58,0.52), mort*0.8);
          wall = mix(wall, mix(diffuseColor.rgb, vec3(0.6,0.37,0.27), 0.6), smoothstep(0.02, 0.09, fw));
        } else if (kind==3.) {
          vec3 t = det(vec2(v,u)*0.42, 6.0); fRel = vec2(t.y,t.x)*0.9; fMetal = 0.25;
          wall = mix(mix(vec3(0.66,0.69,0.72), vec3(0.86,0.86,0.84), seed), vec3(0.45,0.56,0.62), step(0.8, fract(seed*5.1)))*mix(1.0, t.z, 0.8);
          if (v < 1.3) { t = det(vec2(u,-v)*0.25, 2.0); wall = vec3(0.6,0.59,0.56)*t.z*(1.0-0.3*(1.0-smoothstep(0.0,0.03,min(fract(u/0.4),fract(v/0.2)*0.5)))*hf); fRel = vec2(t.x,-t.y)*0.7; fMetal = 0.; }
        } else if (kind==5.) {
          vec2 q = vec2(u*1.6, v*2.8); q.x += floor(q.y)*0.5; vec3 t = det(vec2(u,-v)*0.33, 2.0); fRel = vec2(t.x,-t.y);
          float jt = max(step(fract(q.x), 0.03), step(fract(q.y), 0.05))*hf;
          wall = vec3(0.84,0.76,0.61)*(0.86+0.2*hsh(floor(q)))*t.z*(1.0-0.35*jt);
        } else if (kind!=7.) {
          vec3 t = det2(vec2(u,-v)/3.0, 1.0, smoothstep(0.35, 0.65, vnoise(vec2(u,v)*0.23+seed*20.))); fRel = vec2(t.x,-t.y)*0.75;
          wall *= mix(1.0, t.z, 0.9);
        }
        // suciedad: salpicadura en la base, churretes desde la cornisa y manchas amplias
        float drip = smoothstep(0.55, 0.95, vnoise(vec2(u*2.3 + seed*40., v*0.12)))*smoothstep(H-5.0, H-0.6, v);
        wall *= (0.8 + 0.2*smoothstep(0.,1.6,v))*(0.92 + 0.13*vnoise(vec2(u*0.35, v*0.25)+seed*10.))*(1.0 - drip*0.2);
        diffuseColor.rgb = wall;
        // zócalo de piedra artificial
        if (viv && v < 0.85) {
          vec3 t = det(vec2(u,-v)*0.5, 2.0); fRel = vec2(t.x,-t.y);
          vec3 zc = mix(vec3(0.42,0.40,0.38), wall*0.62, step(0.5, fract(seed*11.)));
          diffuseColor.rgb = zc*t.z*(0.8+0.2*smoothstep(0.,0.5,v))*(1.0 - 0.3*step(fract(u/0.9), 0.012)*hf); if (v > 0.81) diffuseColor.rgb *= 1.25;
        }
        // línea de forjado
        if (viv && v>ground) { diffuseColor.rgb *= 1.0 - 0.14*(1.0-smoothstep(0.0,0.05,fv))*step(v, H-0.3); }

        // --- huecos: rc = (u0,v0,u1,v1) en metros, wt = 1 ventana, 2 escaparate, 3 puerta, 4 persiana metálica
        vec4 rc = vec4(0.); float wt = 0., rd = 0.17; bool balc = false, reja = false;
        float shopI = floor(u/5.5), shopR = hsh(vec2(shopI, seed*7.));
        if (kind==7.) { diffuseColor.rgb = vec3(0.9,0.92,0.9)*(0.8+0.2*step(0.05,fract(u/1.6))); fGlass = 0.4; }
        else if (kind==3.) { if (v > 1.3) { rc = vec4((bi+0.12)*bay, H-2.3, (bi+0.88)*bay, H-1.2); wt = 1.; rd = 0.08; }
          float gu = floor(u/14.0)*14.0; if (hsh(vec2(gu, seed)) > 0.45 && v < 4.2 && H > 5.5) { rc = vec4(gu+4.5, 0.0, gu+8.5, 4.2); wt = 4.; rd = 0.2; } }
        else if (kind==5.) { float k6 = floor(u/6.0)*6.0; if (H > 8.) { rc = vec4(k6+2.55, 4.0, k6+3.45, H-3.0); wt = 1.; rd = 0.4; } }
        else if (v < ground) {
          if (kind==1. || kind==6. || kind==0.) {
            float k7 = floor(u/7.0)*7.0, wd = fract((bi+0.5)*bay/7.0);
            if (u > k7+0.95 && u < k7+2.35) { rc = vec4(k7+1.05, 0.0, k7+2.2, 2.25); wt = 3.; rd = 0.22; }
            else if (wd < 0.02 || wd > 0.46) { rc = vec4((bi+0.3)*bay, 0.95, (bi+0.7)*bay, 2.25); wt = 1.; reja = fract(seed*17.+bi*0.37) > 0.35; }
          } else {
            rc = vec4(shopI*5.5+0.35, 0.0, shopI*5.5+5.15, 3.0); wt = (shopR < 0.35 && uNight < 0.5) || shopR < 0.16 ? 4. : 2.;
          }
        } else if (v < H-0.6) {
          float f0 = ground + flo*fh;
          if (f0 + fh < H + 0.4) {
            if (kind==10. || kind==8.) { rc = vec4((bi+0.05)*bay, f0+0.98, (bi+0.95)*bay, f0+fh*0.94); wt = 1.; rd = 0.9; }
            else {
              float ww = kind==1. ? 0.36 : 0.44; balc = (kind==2.||kind==0.) && r > 0.45;
              rc = vec4((bi+0.5-ww*0.5)*bay, f0+(balc ? 0.12 : 0.24*fh), (bi+0.5+ww*0.5)*bay, f0+0.79*fh); wt = 1.;
            }
          }
        } else if (v < H) {
          // cornisa: moldura clara con su sombra debajo
          vec3 t = det(vec2(u,-v)/3.0, 1.0); fRel = vec2(t.x,-t.y)*0.6;
          diffuseColor.rgb = mix(wall, vec3(0.86,0.84,0.8)*t.z, 0.55)*(0.55 + 0.45*smoothstep(H-0.62, H-0.5, v));
        } else {
          diffuseColor.rgb = wall*(0.95 - 0.14*smoothstep(0.55,1.0,vnoise(vec2(u*1.7, 3.0)))*smoothstep(H+0.9, H, v));
        }
        bool inR = wt > 0.5 && u > rc.x && u < rc.z && v > rc.y && v < rc.w;
        // recercado y alféizar
        if (wt==1. && !inR && viv && !brick && v>rc.y-0.12 && u>rc.x-0.13 && u<rc.z+0.13 && v<rc.w+0.13) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86,0.84,0.79)*(0.9+0.1*vnoise(vec2(u,v)*9.)), 0.75);
        if (wt==1. && !balc && viv && v<rc.y && v>rc.y-0.07 && u>rc.x-0.15 && u<rc.z+0.15) { diffuseColor.rgb = vec3(0.78,0.76,0.72); fRel.y += 0.35; }
        else if (wt==1. && !balc && viv && v<rc.y-0.07 && v>rc.y-0.3 && u>rc.x-0.13 && u<rc.z+0.13) diffuseColor.rgb *= 0.72 + 0.28*smoothstep(rc.y-0.07, rc.y-0.3, v);
        // churretes bajo las esquinas del alféizar
        if (wt==1. && viv && !inR && v<rc.y) { float cu = min(abs(u-rc.x), abs(u-rc.z)); diffuseColor.rgb *= 1.0 - 0.16*smoothstep(0.16, 0.02, cu)*smoothstep(rc.y-1.3, rc.y, v); }

        if (inR) {
          fRel = vec2(0.); fMetal = 0.;
          vec2 p = vec2(u,v) - par*rd, sz = rc.zw - rc.xy;
          float tx = par.x > 0. ? (u-rc.x)/par.x : (rc.z-u)/max(-par.x,1e-4), ty = par.y > 0. ? (v-rc.y)/par.y : (rc.w-v)/max(-par.y,1e-4);
          if (min(tx, ty) < rd) {
            // jamba, dintel o alféizar visto en el grueso del muro
            fNo = tx < ty ? vec4(fT*sign(par.x), 1.) : vec4(0., sign(par.y), 0., 1.);
            float k = min(tx, ty)/rd;
            diffuseColor.rgb = (viv ? mix(wall, vec3(0.84,0.82,0.77), 0.6) : wall)*mix(1.0, 0.62, k)*(ty < tx && par.y < 0. ? 0.7 : 1.0);
          } else {
            vec2 q = p - rc.xy; float rr = hsh(vec2(bi, flo)*1.7 + seed*13.1);
            vec2 ps = p + sp*rd; if (sz_ > 0.02) fSh = (ps.x<rc.x||ps.x>rc.z||ps.y<rc.y||ps.y>rc.w) ? 0.42 : 1.0;
            fSh *= 0.75 + 0.25*smoothstep(0.0, 0.5, sz.y - q.y);
            float aa = max(fw, 0.004);
            if (wt==4.) {
              vec3 t = det(vec2(p.x, -p.y)*0.5, 6.0); fRel = vec2(t.x,-t.y); fMetal = 0.35;
              diffuseColor.rgb = mix(vec3(0.62,0.63,0.62), mix(vec3(0.32,0.42,0.36), vec3(0.5,0.46,0.4), step(0.5, fract(shopR*9.))), step(0.55, fract(shopR*31.)))*t.z*(0.8+0.2*smoothstep(0.,0.6,q.y));
              if (q.y < 0.1) diffuseColor.rgb *= 0.55;
            } else if (wt==3.) {
              // puerta de madera o hierro con cuarterones y montante de vidrio
              vec3 dc = seed < 0.4 ? vec3(0.30,0.18,0.11) : (seed < 0.7 ? vec3(0.16,0.25,0.21) : vec3(0.44,0.43,0.41));
              vec2 c = vec2(fract(q.x/sz.x*2.0), fract(q.y/0.68)); vec2 e = min(c, 1.0-c)*vec2(sz.x*0.5, 0.68); float m = min(e.x,e.y);
              fRel.x += (smoothstep(0.07,0.09,m)-smoothstep(0.10,0.12,m))*(c.x<0.5&&e.x<e.y?-0.6:(e.x<e.y?0.6:0.)); fRel.y += (smoothstep(0.07,0.09,m)-smoothstep(0.10,0.12,m))*(e.y<=e.x?(c.y<0.5?-0.6:0.6):0.);
              diffuseColor.rgb = dc*(0.85+0.3*vnoise(vec2(q.x*40., q.y*1.5)))*(1.0-0.45*smoothstep(0.012+aa,0.0,abs(q.x-sz.x*0.5)));
              if (length(q-vec2(sz.x*0.56,1.02)) < 0.035) { diffuseColor.rgb = vec3(0.7,0.6,0.35); fMetal = 0.8; }
            } else if (wt==2.) {
              // escaparate: carpintería, zócalo y un local con fondo, techo iluminado y estanterías
              float mw = sz.x/3.0; float mx = mod(q.x, mw); mx = min(mx, mw-mx);
              float fr = max(1.0-smoothstep(0.03,0.03+aa,mx), max(1.0-smoothstep(0.05,0.05+aa,sz.y-q.y), 1.0-smoothstep(0.02,0.02+aa,abs(q.y-2.25))));
              if (q.y < 0.32 || fr > 0.5) { diffuseColor.rgb = shopR > 0.6 ? vec3(0.13,0.13,0.14) : vec3(0.58,0.58,0.57); fMetal = 0.5; }
              else {
                vec2 bk = p - par*2.6; vec3 sl = mix(vec3(1.0,0.84,0.62), vec3(0.88,0.94,1.0), step(0.6, shopR)); vec3 in_; float il;
                if (bk.y > 2.9) { float tt = (2.9-p.y)/max(-par.y,1e-3); vec2 cc = vec2(p.x-par.x*tt, tt); float lamp = step(abs(fract(cc.x/1.6)-0.5),0.2)*step(abs(fract(cc.y/1.2)-0.5),0.12); in_ = vec3(0.55); il = 0.5+lamp*2.2; }
                else if (bk.y < 0.05) { in_ = vec3(0.34,0.29,0.24); il = 0.42; }
                else {
                  float bw = 0.07 + 0.16*hsh(vec2(floor(bk.x/1.1), floor(bk.y/0.42)) + shopR); vec2 g = vec2(bk.x/bw, bk.y/0.42), id = floor(g), f = fract(g);
                  float gh = hsh(id + shopR*50.), hh = 0.35 + 0.5*hsh(vec2(floor(bk.x/1.1), id.y) + 7.) + 0.08*gh;
                  vec3 gc = mix(vec3(0.66,0.6,0.5), 0.5 + 0.3*cos(6.28*(gh*0.35 + shopR*3. + vec3(0.,0.12,0.3))), 0.5)*(0.55 + 0.6*fract(gh*7.));
                  float ed = smoothstep(0.0,0.12,f.x)*smoothstep(1.0,0.88,f.x);
                  in_ = mix(vec3(0.42,0.38,0.32)*(0.5 + 0.5*f.y), gc*(0.6 + 0.4*ed)*(0.7 + 0.3*smoothstep(0.,hh,f.y)), step(f.y, hh)*step(0.06, f.y)*step(bk.y, 2.1));
                  in_ *= 1.0 - 0.45*step(0.94, fract(bk.x/1.1)); if (f.y < 0.06 && bk.y < 2.2) in_ = vec3(0.6,0.57,0.52);
                  il = 0.55 + 0.35*smoothstep(0.4,2.6,bk.y);
                }
                diffuseColor.rgb = vec3(0.03); fGlass = 1.; fSh = 1.; fEmit = in_*sl*il*(0.2 + 0.7*uNight);
              }
            } else {
              float pers = (kind==3.||kind==5.) ? 0. : step(0.25, rr)*(rr*0.85); if (kind==10.||kind==8.) pers *= 0.4;
              float topq = sz.y - q.y;
              float nd = max(1.0, floor(sz.x/0.75+0.5)), dw = sz.x/nd; float mx = mod(q.x, dw); mx = min(mx, dw-mx);
              float e = min(min(mx, q.y), topq);
              if (topq < pers*sz.y) {
                // persiana enrollable de lamas de 5 cm
                vec3 t = det(vec2(p.x,-p.y), 6.0); fRel = vec2(t.x,-t.y)*0.8;
                vec3 pc = seed < 0.45 ? vec3(0.80,0.78,0.72) : (seed < 0.7 ? vec3(0.62,0.52,0.38) : (seed < 0.85 ? vec3(0.42,0.28,0.18) : vec3(0.74,0.75,0.75)));
                diffuseColor.rgb = pc*mix(1.0, t.z, 0.9)*(topq > pers*sz.y-0.05 ? 0.7 : 1.0);
              } else if (e < 0.05) {
                vec3 mc = fract(seed*13.) < 0.55 ? vec3(0.82,0.82,0.8) : (fract(seed*13.) < 0.8 ? vec3(0.30,0.19,0.12) : vec3(0.55,0.56,0.57));
                diffuseColor.rgb = mc*(e < 0.012 || e > 0.042 ? 0.55 : 1.0); fRel = vec2(0.);
              } else {
                vec3 inside = mix(vec3(0.05,0.06,0.07), vec3(0.13,0.12,0.11), rr);
                float cur = rr > 0.5 ? 1.0 : 0.0; float cw = min(q.x, sz.x-q.x);
                if (cur > 0.5 && cw < sz.x*(0.18+0.3*fract(rr*7.))) inside = vec3(0.6,0.57,0.51)*(0.72+0.28*sin(q.x*55.+sin(q.y*2.)*1.2));
                diffuseColor.rgb = inside; fGlass = 1.; fWin = 1.;
                fRel = (vec2(hsh(vec2(bi+floor(q.x/dw)*0.3, flo)), hsh(vec2(flo, bi+floor(q.x/dw)*0.7)))-0.5)*0.05;
                float lr = hsh(vec2(bi*3.1, flo*7.3)+seed), lit = step(0.55, lr)*uNight, tone = hsh(vec2(bi,flo)+2.0);
                vec3 lc = tone > 0.85 ? vec3(0.62,0.75,1.0) : (tone > 0.6 ? vec3(1.0,0.88,0.7) : vec3(1.0,0.72,0.42));
                float lv = clamp(q.y/sz.y, 0.0, 1.0);
                float interior = (0.45 + 0.55*smoothstep(0.0, 0.85, lv))*(1.0 - 0.55*step(lv, 0.32)*step(0.25, fract(bu*3.0 + rr*5.0)))*(0.7+0.6*cur*step(cw, sz.x*0.3));
                float tv = step(0.93, tone)*(0.75 + 0.25*sin(uTime*7.0 + rr*40.0));
                fEmit += mix(lc, vec3(0.45,0.6,1.0), tv)*lit*interior*(0.55 + 0.9*lr);
              }
            }
            diffuseColor.rgb *= fSh;
            if (fGlass > 0.5) { vec3 gn = normalize(WN + fT*fRel.x + fB*fRel.y), R = reflect(-Vw, gn); float fr = 0.05 + 0.95*pow(1.0 - clamp(dot(gn, Vw), 0., 1.), 4.0);
              fEmit += streetRef(R)*(1.0 - uNight*0.97)*min(fr + 0.05, 0.75)*(R.y > 0.3 ? 1.0 : 0.85); }
          }
          // reja de hierro en las ventanas bajas
          if (reja && (fract(u/0.13) < 0.13 || abs(fract((v-rc.y)/0.65)-0.5) < 0.02)) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06), hf); fGlass *= 1.0-hf; fEmit *= 1.0-hf; fNo.w = 0.; }
        }
        // balcón: canto de losa, barandilla de barrotes y sombra bajo la losa del de arriba
        if ((kind==2.||kind==0.) && v > ground-0.6 && v < H-0.6) {
          float f0 = ground + flo*fh, h_ = v - f0; bool ib = abs(bu-0.5) < 0.42;
          if (balc && ib && h_ < 1.05) {
            if (h_ < 0.15) { diffuseColor.rgb = vec3(0.74,0.72,0.68)*(0.92+0.16*vnoise(vec2(u*3.,v*20.))); fGlass = 0.; fMetal = 0.; fEmit = vec3(0.); fNo.w = 0.; fRel = vec2(0.); }
            else { float bar = max(1.0-smoothstep(0.012,0.012+fw,abs(fract(u/0.12)-0.5)*0.12), max(smoothstep(0.985,0.995,h_), step(h_,0.2)*step(0.17,h_)));
              float cov = mix(bar, 0.3, smoothstep(0.03,0.09,fw)); vec3 bc = fract(seed*23.) < 0.5 ? vec3(0.07,0.07,0.08) : vec3(0.7,0.7,0.68);
              diffuseColor.rgb = mix(diffuseColor.rgb, bc, cov); fGlass *= 1.0-cov; fEmit *= 1.0-cov; if (bar > 0.5) { fNo.w = 0.; fRel = vec2(0.); } }
          }
          float rUp = hsh(vec2(bi, flo+1.) + seed*31.7);
          if (rUp > 0.45 && ib && f0 + 2.*fh < H + 0.4) diffuseColor.rgb *= 1.0 - 0.45*smoothstep(fh-0.75, fh-0.02, h_);
        }
        if (viv && wt==1. && !balc && kind!=1. && v > ground && !inR) {
          // aparato de aire acondicionado
          float acr = hsh(vec2(bi*1.3, flo*2.1) + seed*5.0);
          vec2 aq = vec2((bu-0.03)*bay/0.8, (fv-0.05)*fh/0.56);
          if (acr > 0.8 && aq.x > 0. && aq.x < 1. && aq.y > 0. && aq.y < 1.) {
            float rr2 = length((aq-vec2(0.36,0.5))*vec2(0.8,0.56));
            diffuseColor.rgb = vec3(0.80,0.80,0.78)*(0.85+0.15*aq.y); fRel = vec2(0.);
            if (rr2 < 0.23) diffuseColor.rgb *= 0.28 + 0.3*step(0.55, fract(rr2*34.));
            if (min(aq.x,1.-aq.x)<0.03||aq.y<0.05) diffuseColor.rgb *= 0.6;
          }
        }
        if ((kind==2.||kind==4.||kind==10.||kind==8.) && v > 3.02 && v < 3.66 && shopR > 0.16) {
          // rótulo del comercio
          float su = 5.5 - (u - shopI*5.5); if (su > 0.35 && su < 5.15) {
            vec3 sc = 0.36 + 0.24*cos(6.2831*(shopR*3.7 + vec3(0.0,0.33,0.67))); sc = mix(mix(vec3(0.1,0.11,0.13), vec3(0.62,0.59,0.52), step(0.22, fract(shopR*19.))), sc*vec3(1.0,0.9,0.75), step(0.45, fract(shopR*19.)));
            float id = floor(fract(shopR*53.)*24.); vec2 gq = vec2((su-0.95)/3.6, (v-3.1)/0.5);
            vec2 suv = vec2((mod(id, 2.) + clamp(gq.x, 0., 1.))*0.5, 1. - (floor(id*0.5) + 1. - clamp(gq.y, 0., 1.))/12.);
            float on = textureGrad(uSigns, suv, vec2(dFdx(u)/7.2, 0.), vec2(0., dFdy(v)/6.)).r;
            diffuseColor.rgb = mix(sc, sc.g > 0.5 ? vec3(0.12,0.1,0.09) : vec3(0.92), on)*(v > 3.6 || v < 3.07 ? 0.6 : 1.0); fRel = vec2(0.); fGlass = 0.; fNo.w = 0.;
            fEmit = mix(sc*0.5, sc.g > 0.5 ? vec3(0.05) : vec3(1.0), on)*0.9*uNight*step(0.4, shopR);
          }
        }
        // a distancia el patrón de ventanas se sustituye por su color medio (evita el muaré)
        float lod = smoothstep(0.16, 0.6, fw);
        vec3 avg = (kind==3.||kind==7.) ? diffuseColor.rgb : mix(wall, vec3(0.2,0.21,0.22), kind==10.||kind==8. ? 0.4 : 0.24);
        diffuseColor.rgb = mix(diffuseColor.rgb, avg, lod); fRel *= 1.0 - lod; if (lod > 0.5) fNo.w = 0.;
        fGlass *= 1.0 - lod;
        fEmit = mix(fEmit, vec3(1.0,0.8,0.55)*0.13*uNight*step(0.5, float(kind!=3.&&kind!=7.)), lod);
        // de noche las farolas bañan las plantas bajas con luz cálida, en manchas cada ~25 m
        float pool = 0.35 + 0.65*pow(0.5 + 0.5*cos(u*0.2513 + seed*6.28), 2.0);
        fEmit += diffuseColor.rgb * vec3(1.0,0.74,0.48) * 0.42 * uNight * (1.0 - smoothstep(1.5, 9.0, v)) * pool * (1.0 - fGlass*0.6);
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 wn = fNo.w > 0.5 ? fNo.xyz : normalize(normalize(vWN) + fT*fRel.x + fB*fRel.y); normal = normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(0.9, 0.12, fGlass); roughnessFactor = mix(roughnessFactor, 0.4, fMetal);
      roughnessFactor = mix(roughnessFactor, roughnessFactor*0.4, uWet*float(vWN.y>0.5));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = fMetal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += fEmit;`);
  };
  m.customProgramCacheKey = () => 'bld6';
  return m;
}

// ---------------------------------------------------------------- agua
export function waterMaterial(sdTex, terrain) {
  return new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uSd: { value: sdTex }, uOrigin: { value: new THREE.Vector2(terrain.ex0, terrain.ez0) },
      uSize: { value: new THREE.Vector2(terrain.snx * terrain.ss, terrain.snz * terrain.ss) },
    }]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D uSd; uniform vec2 uOrigin, uSize;
      uniform float uTime, uNight, uRain; uniform vec3 uSunDir, uSunColor, uZenith, uHorizon, uCamPos;
      varying vec3 vW;
      ${NOISE}
      vec2 wv(vec2 p, vec2 d, float f, float s, float t){ float ph = dot(p,d)*f + t*s; return d*cos(ph)*f; }
      void main(){
        vec2 uv = (vW.xz - uOrigin)/uSize;
        vec4 cs = texture2D(uSd, uv); vec2 sl = cs.rg;
        float quay = cs.b, rocky = cs.a;
        float sd = (sl.r*255.0 - 128.0)*0.5;
        if (uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) { sd = -63.5; sl.g = 0.; quay = 0.; rocky = 0.; }
        float lagoon = sl.g;
        // profundidad aparente: playa tendida, roca que cae deprisa, muelle con calado junto a la pared
        float depth = clamp(mix(mix(0.4 - sd*0.1, 1.2 - sd*0.25, rocky), 3.5 - sd*0.12, quay), 0., 8.);
        float dist = length(uCamPos - vW);
        // oleaje: suma de ondas + ruido, más calmado en la laguna
        float calm = mix(mix(1.0, 0.45, lagoon), 0.35, quay);
        vec2 p = vW.xz; float t = uTime;
        // cada componente se apaga con la distancia según su frecuencia (evita el muaré en el horizonte)
        float fa = 1.0 - smoothstep(400., 1500., dist), fb = 1.0 - smoothstep(250., 900., dist), fc = 1.0 - smoothstep(150., 600., dist), fd = 1.0 - smoothstep(70., 280., dist);
        // fase deformada y amplitud por zonas: rompe el patrón de bandas regulares que se veía desde lejos
        float wn = vnoise(p*0.006 + 3.1);
        vec2 pw = p + vec2(wn, vnoise(p*0.017+17.3))*90.0;
        float amp = 0.3 + 1.1*wn*wn;
        vec2 g = (wv(pw, normalize(vec2(0.8,0.6)), 0.21, 1.3, t)*0.3*fa + wv(pw, normalize(vec2(-0.3,1.0)), 0.37, 1.9, t)*0.2*fb)*amp
               + wv(pw, normalize(vec2(0.9,-0.4)), 0.73, 2.6, t)*0.12*fc + wv(p, normalize(vec2(-0.7,-0.7)), 1.6, 3.9, t)*0.05*fd;
        vec2 nn = vec2(vnoise(p*0.6+t*0.35)-0.5, vnoise(p*0.6+31.-t*0.3)-0.5)*0.35*fc + vec2(vnoise(p*2.7-t*0.8)-0.5, vnoise(p*2.7+11.+t*0.7)-0.5)*0.18*fd;
        g = (g*calm + nn*(0.6+uRain*0.8));
        // a lo lejos, rugosidad media en lugar de detalle
        if (fb < 0.99) g += (vec2(vnoise(p*0.02+t*0.02)-0.5, vnoise(p*0.02+5.)-0.5)*0.07 + vec2(vnoise(p*0.07-t*0.05)-0.5, vnoise(p*0.07+9.)-0.5)*0.05)*(1.0-fb);
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(uCamPos - vW);
        vec3 R = reflect(-V, N);
        float fres = 0.02 + 0.98*pow(1.0 - max(dot(N,V),0.), 5.0);
        float ry = max(R.y, 0.0);
        vec3 sky = mix(uHorizon, uZenith, pow(ry, 0.6));
        sky += uSunColor * pow(max(dot(R, uSunDir),0.), 12.0) * 0.25 * (1.0-uNight);
        // reflejo aproximado de la orilla: cerca de muelles y roca, lo que se refleja a ras de horizonte son
        // fachadas y peñas, no cielo (evita el aspecto de piscina en las dársenas)
        float shoreRef = max(quay, rocky*0.6) * (1.0 - smoothstep(0.02, 0.3, ry)) * smoothstep(-60.0, -15.0, -abs(sd));
        sky = mix(sky, mix(uHorizon, vec3(0.3,0.29,0.26), 0.7) * 0.45, shoreRef*0.9);
        fres = min(fres, mix(1.0, 0.6, quay));
        vec3 deepMed = vec3(0.02,0.16,0.27), deepLag = vec3(0.05,0.30,0.32);
        vec3 shallow = mix(vec3(0.16,0.55,0.55), vec3(0.28,0.7,0.62), lagoon);
        vec3 sand = vec3(0.55,0.62,0.5);
        // dársenas: agua más verdosa y quieta; fondos de roca con algas en vez de arena
        vec3 deep = mix(mix(deepMed, deepLag, lagoon), vec3(0.03,0.17,0.19), quay);
        shallow = mix(shallow, vec3(0.1,0.36,0.34), rocky);
        vec3 body = mix(deep, shallow, exp(-depth*0.55));
        body = mix(body, mix(sand, vec3(0.24,0.27,0.18), rocky), exp(-depth*2.2)*0.8*(1.0-quay));
        float lightAmt = clamp(uSunDir.y*1.4+0.15, 0.04, 1.0) * (1.0 - uNight*0.9);
        body *= lightAmt*0.9 + 0.1;
        vec3 col = mix(body, sky, fres);
        float spec = pow(max(dot(R, uSunDir), 0.), 900.0) * 60.0 + pow(max(dot(R, uSunDir), 0.), 120.0)*1.2;
        col += uSunColor * spec * step(0.0, uSunDir.y) * (1.0 - uRain*0.8);
        // luna
        vec3 md = normalize(vec3(-uSunDir.x*0.8+0.2, abs(uSunDir.y)*0.9+0.25, -uSunDir.z));
        col += vec3(0.7,0.8,1.0) * (pow(max(dot(R, md),0.), 1500.0) * 1.2 + pow(max(dot(R, md),0.), 60.0)*0.06) * uNight;
        // espuma en la orilla
        float fo = 0.0;
        if (sd > -7.0) {
          fo = smoothstep(-5.0, -0.5, sd) * (0.5 + 0.5*sin(t*1.6 - sd*1.3 + vnoise(p*0.3)*4.0));
          fo *= smoothstep(0.35, 0.75, vnoise(p*1.8 + vec2(t*0.4, 0.)));
          // en la roca la ola rompe: espuma más ancha e irregular; junto al muelle solo un chapoteo fino
          if (rocky > 0.01) fo = mix(fo, smoothstep(-7.0, -0.8, sd) * smoothstep(0.3, 0.7, vnoise(p*0.9 + vec2(t*0.6, -t*0.3))) * (0.6 + 0.4*sin(t*1.1 - sd*0.8)), rocky);
          if (quay > 0.01) fo = mix(fo, smoothstep(-1.6, -0.4, sd) * smoothstep(0.45, 0.8, vnoise(p*3.0 + vec2(t*0.5, 0.))) * 0.35, quay);
        }
        col = mix(col, vec3(0.92,0.95,0.95)*(lightAmt*0.85+0.15), fo*0.75*(1.0-lagoon*0.6));
        float alpha = mix(mix(0.55, 0.97, smoothstep(0.0, 1.6, depth)), 0.97, quay);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
