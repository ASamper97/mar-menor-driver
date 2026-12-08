// Materiales: suelo pintado por trozos, fachadas procedurales, agua del Mar Menor y del Mediterráneo.
import * as THREE from 'three';
import { G } from './sky.js';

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
    sh.uniforms.uMask = m.userData.mask; sh.uniforms.uWet = G.uWet; sh.uniforms.uNight = G.uNight; sh.uniforms.uTime = G.uTime;
    sh.uniforms.uCoast = G.uCoast; sh.uniforms.uCoastO = G.uCoastO; sh.uniforms.uCoastS = G.uCoastS;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; uniform sampler2D uMask, uCoast; uniform vec2 uCoastO, uCoastS; uniform float uWet,uNight,uTime; ${NOISE}
      float gAsph; float gWetMix;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 mk = texture2D(uMask, vMapUv).rgb;
      gAsph = mk.r;
      float dn = fbm3(vWPos.xz*0.9);
      float dn2 = vnoise(vWPos.xz*7.0);
      diffuseColor.rgb *= 0.86 + dn*0.22 + (dn2-0.5)*0.08*(1.0-gAsph*0.5);
      // grietas y manchas de aceite en el asfalto
      diffuseColor.rgb *= 1.0 - gAsph*smoothstep(0.62,0.7,vnoise(vWPos.xz*0.35))*0.18;
      if (gAsph > 0.5) {
        vec2 ap = vWPos.xz; float afw = length(fwidth(ap)); float anear = 1.0 - smoothstep(0.05, 0.4, afw);
        // árido: grano fino del aglomerado, solo de cerca
        diffuseColor.rgb *= 1.0 + (hsh(floor(ap*22.0)) - 0.5)*0.12*anear;
        // parches de reparación: rectángulos de asfalto más nuevo (oscuros) o más viejo (claros)
        vec2 pc = floor(ap/7.0); float pr = hsh(pc + 17.0);
        if (pr > 0.86) { vec2 pf = fract(ap/7.0); vec2 pb = vec2(0.15 + hsh(pc)*0.3, 0.2 + hsh(pc+3.0)*0.3);
          float inP = step(pb.x, pf.x)*step(pf.x, pb.x + 0.35 + hsh(pc+5.0)*0.25)*step(pb.y, pf.y)*step(pf.y, pb.y + 0.3);
          diffuseColor.rgb *= mix(1.0, pr > 0.93 ? 0.78 : 1.12, inP*gAsph); }
        // red de grietas finas
        float cr = abs(vnoise(ap*0.9) - 0.5) + abs(vnoise(ap*2.3 + 7.0) - 0.5)*0.5;
        diffuseColor.rgb *= 1.0 - smoothstep(0.035, 0.0, cr)*0.35*anear*smoothstep(0.55, 0.7, vnoise(ap*0.08 + 3.0));
        // tapas de alcantarilla en el centro de la calzada
        vec2 mc = floor(ap/23.0); vec2 mp = (mc + vec2(0.3 + hsh(mc)*0.4, 0.3 + hsh(mc+9.0)*0.4))*23.0;
        float md = length(ap - mp);
        if (md < 0.4 && gAsph > 0.95 && hsh(mc+1.7) > 0.4) {
          float ring = smoothstep(0.36, 0.33, md)*smoothstep(0.3, 0.33, md), grid = step(0.5, fract((ap.x - mp.x)*6.0)) * step(md, 0.3);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16,0.16,0.17)*(0.85 + grid*0.25), smoothstep(0.37, 0.34, md));
          diffuseColor.rgb *= 1.0 - ring*0.4;
        }
        // marcas de frenada y de neumáticos
        float skid = smoothstep(0.78, 0.9, vnoise(vec2(ap.x*0.15, ap.y*0.15) + 11.0)) * smoothstep(0.45, 0.55, abs(fract(dot(ap, vec2(0.7071)) * 0.55) - 0.5)*2.0);
        diffuseColor.rgb *= 1.0 - skid*0.18*gAsph;
      }
      // acera: baldosa de 40 cm con juntas (se desvanece a distancia)
      float side = smoothstep(0.3,0.42,mk.b)*(1.0-smoothstep(0.6,0.72,mk.b))*(1.0-gAsph);
      vec2 tq = vWPos.xz/0.4; float tfw = length(fwidth(tq));
      float joint = max(step(0.92, fract(tq.x)), step(0.92, fract(tq.y)));
      diffuseColor.rgb *= 1.0 - side*joint*0.16*(1.0-smoothstep(0.3,0.9,tfw));
      diffuseColor.rgb *= 1.0 - side*(hsh(floor(tq))-0.5)*0.08*(1.0-smoothstep(0.5,1.2,tfw));
      // detalle de suelo sin asfaltar: matas de monte bajo y piedras sobre la ortofoto (que a ras de suelo es borrosa)
      float soil = (1.0 - gAsph) * (1.0 - side) * smoothstep(0.02, 0.1, diffuseColor.r - diffuseColor.b) * step(0.4, vWPos.y);
      if (soil > 0.01) {
        vec2 sq = vWPos.xz; float sfw = length(fwidth(sq));
        float near = 1.0 - smoothstep(0.08, 0.5, sfw);
        float scrub = smoothstep(0.55, 0.72, vnoise(sq*0.55)*0.7 + dn*0.3) * smoothstep(0.35, 0.6, dn2);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.55,0.62,0.45), scrub*soil*0.75);
        if (near > 0.01) {
          float stones = step(0.86, hsh(floor(sq*3.0))) * smoothstep(0.35, 0.1, length(fract(sq*3.0) - 0.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.25 + 0.04, stones*soil*near*0.6);
        }
      }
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
        diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, rockM);
      }
      // calas de canto rodado y roca (Cala Túnez, Cala Roja…): cantos grises y ocres en vez de arena lisa
      float peb = cst.a * step(0.8, mk.b) * step(-0.4, wy) * (1.0 - gAsph);
      if (peb > 0.01) {
        vec2 pq = vWPos.xz * 4.0; vec2 pc = floor(pq); vec2 pf = fract(pq) - 0.5;
        float pr = hsh(pc), stone = smoothstep(0.48, 0.3, length(pf + (vec2(hsh(pc + 3.1), hsh(pc + 7.7)) - 0.5) * 0.3));
        vec3 pcol = mix(vec3(0.45,0.42,0.38), vec3(0.68,0.6,0.5), pr) * (0.75 + 0.35*stone);
        pcol = mix(pcol, vec3(0.32,0.3,0.27), (1.0 - stone)*0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, pcol, peb * 0.9);
      }
      // muelle: losa de hormigón con juntas hasta el borde del agua
      float quayM = cst.b*smoothstep(14.0, 6.0, csd)*step(0.3, wy)*(1.0 - gAsph*0.6);
      if (quayM > 0.01) {
        vec2 qq = vWPos.xz/3.0; float qj = max(step(0.96, fract(qq.x)), step(0.96, fract(qq.y)));
        vec3 conc = vec3(0.6,0.58,0.54)*(0.88 + hsh(floor(qq))*0.14 + (fbm3(vWPos.xz*0.5)-0.5)*0.12)*(1.0 - qj*0.18);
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
      diffuseColor.rgb *= 1.0 - gWetMix*0.35 - puddle*uWet*0.2;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(0.97, 0.78, gAsph);
      roughnessFactor = mix(roughnessFactor, 0.6, smoothstep(0.4, -0.1, vWPos.y)); // orilla mojada
      roughnessFactor = mix(roughnessFactor, mix(0.5, 0.08, gAsph*smoothstep(0.5,0.72,fbm3(vWPos.xz*0.12+3.))), gWetMix);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0,0.66,0.34)*mk.g*mk.g*uNight*1.5;`);
  };
  m.customProgramCacheKey = () => 'ground5';
  return m;
}

// ---------------------------------------------------------------- edificios
// Atributos por vértice: uv = (metros a lo largo de la fachada, metros de altura), aB = (semilla, tipo, altura total, cubierta[0/1])
export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = G.uNight; sh.uniforms.uWet = G.uWet; sh.uniforms.uTime = G.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aB; attribute vec2 aUv; flat varying vec4 vB; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vB = aB; vF = aUv; vWPos = (modelMatrix*vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      flat varying vec4 vB; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN; uniform float uNight,uWet,uTime; ${NOISE}
      float fWin; float fGlass; float fMetal; vec3 fEmit;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      fWin = 0.; fGlass = 0.; fMetal = 0.; fEmit = vec3(0.);
      float seed = floor(vB.x*4096.+0.5)/4096.; float kind = floor(vB.y+0.5); float H = vB.z; float rw = floor(vB.w+0.5); float roofTop = mod(rw, 2.0); bool realRoof = rw >= 2.0;
      vec3 wall = diffuseColor.rgb;
      bool isRoof = vWN.y > 0.5;
      if (isRoof) {
        if (realRoof) {
          // color real de la cubierta (ortofoto PNOA) con algo de textura
          vec2 q = vWPos.xz;
          float fw2 = length(fwidth(q));
          if (roofTop > 0.5) {
            vec2 t = q*vec2(4.0,1.6); float row = fract(t.y + step(0.5,fract(t.x*0.5))*0.5);
            diffuseColor.rgb = wall*mix(0.78+0.22*smoothstep(0.0,0.35,row), 0.9, smoothstep(0.05,0.2,fw2))*(0.92+0.16*hsh(floor(t)));
          } else {
            diffuseColor.rgb = wall*(0.9 + 0.12*fbm3(q*0.35+seed*9.));
          }
        } else if (roofTop > 0.5) {
          // teja árabe
          vec2 q = vWPos.xz*vec2(4.0,1.6);
          float row = fract(q.y + step(0.5,fract(q.x*0.5))*0.5);
          diffuseColor.rgb = mix(vec3(0.62,0.28,0.17), vec3(0.74,0.38,0.24), hsh(floor(q)))*(0.78+0.22*smoothstep(0.0,0.35,row));
        } else {
          // azotea: hormigón claro, manchas, juntas
          vec2 q = vWPos.xz;
          float tile = step(0.04, fract(q.x*0.5))*step(0.04, fract(q.y*0.5));
          diffuseColor.rgb = mix(vec3(0.62,0.6,0.56), vec3(0.78,0.75,0.7), fbm3(q*0.3+seed*9.))*(0.92+0.08*tile);
        }
      } else {
        float u = vF.x, v = vF.y;
        float fw = length(fwidth(vF));
        float hf = 1.0 - smoothstep(0.03, 0.1, fw);
        float ground = (kind==2.||kind==4.||kind==10.||kind==8.) ? 3.8 : 3.0;
        float fh = 3.1;
        float bay = kind==10. ? 3.4 : (kind==1. ? 4.2 : 3.3) + floor(seed*3.)*0.3;
        float bi = floor(u/bay), bu = fract(u/bay);
        float flo = floor((v-ground)/fh); float fv = fract((v-ground)/fh);
        float r = hsh(vec2(bi, flo) + seed*31.7);
        // suciedad en la base y bajantes
        diffuseColor.rgb *= 0.82 + 0.18*smoothstep(0.,2.5,v);
        diffuseColor.rgb *= 0.94 + 0.06*vnoise(vec2(u*0.7, v*0.15)+seed*10.);
        // línea de forjado
        if (kind!=3. && kind!=7. && v>ground) diffuseColor.rgb *= 1.0 - 0.12*(1.0-smoothstep(0.0,0.06,fv))*step(v, H-0.3);
        if (kind==3.) {
          // nave industrial: chapa grecada
          diffuseColor.rgb = mix(vec3(0.68,0.7,0.72), vec3(0.85,0.86,0.86), seed) * (0.85 + 0.15*step(0.5, fract(u*2.0)));
          fMetal = 0.5;
          if (v > H-2.2 && v < H-1.2 && bu > 0.1 && bu < 0.9) { fWin = 1.; }
        } else if (kind==7.) {
          diffuseColor.rgb = vec3(0.92,0.93,0.92); fGlass = 0.4;
        } else if (kind==5.) {
          // iglesia: sillería y ventanas altas
          vec2 q = vec2(u*1.6, v*2.8);
          diffuseColor.rgb = vec3(0.86,0.79,0.64)*(0.9+0.1*hsh(floor(vec2(q.x+floor(q.y)*0.5,q.y))))*(0.9+0.1*step(0.06,fract(q.y)));
          float wb = fract(u/6.0);
          if (wb>0.42 && wb<0.58 && v>4. && v<H-3. && length(vec2((wb-0.5)*6.0, max(0.,v-(H-4.))))<0.5) fWin=1.;
        } else if (v < ground) {
          // planta baja
          if (kind==1. || kind==6. || kind==0.) {
            float d = fract(u/7.0);
            if (d>0.15 && d<0.32 && v<2.2) { diffuseColor.rgb = mix(vec3(0.35,0.22,0.14), vec3(0.2,0.3,0.25), seed); }
            else if (bu>0.3 && bu<0.7 && v>0.9 && v<2.1) fWin=1.;
          } else {
            float sh = fract(u/5.5); float shopR = hsh(vec2(floor(u/5.5), seed*7.));
            if (sh>0.06 && sh<0.94 && v<3.0) {
              if (shopR < 0.35 && uNight < 0.5) { // persiana metálica bajada
                diffuseColor.rgb = vec3(0.6,0.61,0.6)*(0.8+0.2*step(0.5,fract(v*8.0))*hf); fMetal=0.6;
              } else {
                fWin = 1.; fGlass = 1.;
                // escaparate: estanterías y género, más luz arriba
                float shelf = step(0.5, fract(v*2.2)) * step(0.25, fract(u*1.3 + shopR));
                vec3 sl = mix(vec3(1.0,0.86,0.66), vec3(0.9,0.95,1.0), step(0.6, shopR));
                fEmit = sl*(0.3 + 0.35*smoothstep(0.3, 2.6, v) + shelf*0.25)*step(0.3,shopR)*(0.35+0.65*uNight);
              }
              if (v>3.05 && v<3.6 && shopR>0.15) { // rótulo del comercio
                vec3 sc = 0.5 + 0.5*cos(6.2831*(shopR*3.7 + vec3(0.0,0.33,0.67)));
                float letters = step(0.45, hsh(vec2(floor(u*3.2), floor(v*6.0)) + shopR))*step(0.22, fract(u/5.5))*step(fract(u/5.5), 0.78)*step(3.17, v)*step(v, 3.48);
                diffuseColor.rgb = mix(sc*0.85, vec3(0.97), letters); fWin = 0.; fGlass = 0.;
                fEmit += mix(sc, vec3(1.0), letters) * 0.9 * uNight * step(0.4, shopR);
              }
              if (v>2.6 && v<3.05 && shopR>0.5) { // toldo
                vec3 aw = shopR>0.8 ? vec3(0.1,0.35,0.25) : (shopR>0.65 ? vec3(0.55,0.1,0.1) : vec3(0.85,0.8,0.7));
                diffuseColor.rgb = aw*(0.85+0.15*step(0.5,fract(u*1.5))); fWin = 0.; fGlass=0.;
              }
            } else diffuseColor.rgb *= 0.75;
          }
        } else if (v < H-0.6) {
          if (kind==10. || kind==8.) {
            // torres de La Manga: terrazas corridas
            float bal = smoothstep(0.0,0.05,fv)*(1.0-smoothstep(0.30,0.36,fv));
            if (fv < 0.32) { diffuseColor.rgb = mix(wall, vec3(0.95), 0.6)*(0.8+0.2*step(0.5,fract(u*6.0))*hf); }
            else if (bu>0.08 && bu<0.92) fWin = 1.;
          } else {
            float ww = kind==1. ? 0.36 : 0.44;
            if (abs(bu-0.5)<ww*0.5 && fv>0.22 && fv<0.8) fWin = 1.;
            // balcón con barandilla
            if ((kind==2.||kind==0.) && r>0.45 && abs(bu-0.5)<0.42 && fv<0.36 && fv>0.02) {
              diffuseColor.rgb *= mix(0.78, 0.55 + 0.45*step(0.5, fract(u*7.0)), hf);
              if (fv<0.06) diffuseColor.rgb = vec3(0.85);
            }
            // recercado de ventana y alféizar
            if (fWin<0.5 && abs(bu-0.5)<ww*0.5+0.04 && fv>0.18 && fv<0.84) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93,0.91,0.86), 0.7);
            if (abs(bu-0.5)<ww*0.5+0.07 && fv>0.17 && fv<0.215) { diffuseColor.rgb = vec3(0.86,0.85,0.82); fWin = 0.; }
            if (abs(bu-0.5)<ww*0.5+0.07 && fv>0.14 && fv<0.17) diffuseColor.rgb *= 0.62; // sombra del alféizar
            // aparato de aire acondicionado colgado junto a algunas ventanas
            float acr = hsh(vec2(bi*1.3, flo*2.1) + seed*5.0);
            if (kind!=1. && acr > 0.78 && bu > 0.08 && bu < 0.08 + 0.85/bay && fv > 0.05 && fv < 0.05 + 0.6/fh) {
              vec2 aq = vec2((bu-0.08)*bay/0.85, (fv-0.05)*fh/0.6);
              diffuseColor.rgb = vec3(0.84,0.85,0.86)*(0.9+0.1*aq.y); fWin = 0.;
              if (length((aq-vec2(0.35,0.5))*vec2(1.0,0.7)) < 0.22) diffuseColor.rgb *= 0.35 + 0.15*step(0.5, fract(length(aq-vec2(0.35,0.5))*30.));
              if (aq.y < 0.08) diffuseColor.rgb *= 0.5;
            }
          }
        } else if (v < H) {
          // cornisa: moldura clara con su sombra debajo
          diffuseColor.rgb = mix(wall, vec3(0.9,0.88,0.84), 0.55);
          diffuseColor.rgb *= 0.55 + 0.45*smoothstep(H-0.62, H-0.5, v);
        } else {
          // peto de la azotea, con churretes bajo la albardilla
          diffuseColor.rgb = wall*(0.93 - 0.08*smoothstep(0.6,1.0,vnoise(vec2(u*1.7, 3.0)))*smoothstep(H+0.6, H, v));
        }
        if (fWin > 0.5) {
          float rr = hsh(vec2(bi, flo)*1.7 + seed*13.1);
          float pers = (kind==3.||kind==5.) ? 0. : step(0.25, rr) * (rr*0.9);
          float local = (v<ground) ? 0.5 : (fv-0.22)/0.58;
          if (kind==10.||kind==8.) local = (fv-0.32)/0.68;
          if (local > 1.0 - pers && v>=ground) {
            // persiana enrollable
            diffuseColor.rgb = mix(vec3(0.78,0.72,0.6), vec3(0.88,0.86,0.82), seed)*(0.85+0.15*step(0.5,fract(v*9.0))*hf);
            fWin = 0.;
          } else {
            vec3 inside = mix(vec3(0.08,0.1,0.12), vec3(0.18,0.16,0.14), rr);
            // cortinas y visillos en algunas
            if (rr > 0.6) inside = mix(inside, vec3(0.72,0.68,0.6), 0.55*step(0.5, fract(bu*9.0 + rr)));
            diffuseColor.rgb = inside * (0.65 + 0.35*smoothstep(1.0, 0.75, local));
            fGlass = 1.;
            float lr = hsh(vec2(bi*3.1, flo*7.3)+seed);
            float lit = step(0.55, lr) * uNight;
            float tone = hsh(vec2(bi,flo)+2.0);
            vec3 lc = tone > 0.85 ? vec3(0.62,0.75,1.0) : (tone > 0.6 ? vec3(1.0,0.88,0.7) : vec3(1.0,0.72,0.42));
            // interior: más luz arriba (lámpara de techo), muebles oscuros abajo, intensidad distinta en cada casa
            float lv = clamp(local, 0.0, 1.0);
            float interior = (0.45 + 0.55*smoothstep(0.0, 0.85, lv)) * (1.0 - 0.55*step(lv, 0.32)*step(0.25, fract(bu*3.0 + rr*5.0)));
            float tv = step(0.93, tone) * (0.75 + 0.25*sin(uTime*7.0 + rr*40.0));
            fEmit += mix(lc, vec3(0.45,0.6,1.0), tv) * lit * interior * (0.55 + 0.9*lr);
          }
        }
        // a distancia el patrón de ventanas se sustituye por su color medio (evita el muaré)
        float lod = smoothstep(0.12, 0.45, fw);
        vec3 avg = (kind==3.||kind==7.) ? diffuseColor.rgb : mix(wall, vec3(0.16,0.17,0.18), kind==10.||kind==8. ? 0.4 : 0.28);
        diffuseColor.rgb = mix(diffuseColor.rgb, avg, lod);
        fGlass *= 1.0 - lod; 
        fEmit = mix(fEmit, vec3(1.0,0.8,0.55)*0.5*uNight*step(0.5, float(kind!=3.&&kind!=7.)), lod);
        // de noche las farolas bañan las plantas bajas con luz cálida, en manchas cada ~25 m
        float pool = 0.35 + 0.65*pow(0.5 + 0.5*cos(u*0.2513 + seed*6.28), 2.0);
        fEmit += diffuseColor.rgb * vec3(1.0,0.72,0.45) * 0.55 * uNight * (1.0 - smoothstep(1.5, 9.0, v)) * pool * (1.0 - fGlass*0.6);
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(0.88, 0.06, fGlass); roughnessFactor = mix(roughnessFactor, 0.4, fMetal);
      roughnessFactor = mix(roughnessFactor, roughnessFactor*0.4, uWet*float(vWN.y>0.5));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = max(fGlass*0.45, fMetal);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += fEmit;`);
  };
  m.customProgramCacheKey = () => 'bld3';
  return m;
}

// ---------------------------------------------------------------- agua
export function waterMaterial(sdTex, terrain) {
  return new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uSd: { value: sdTex }, uOrigin: { value: new THREE.Vector2(terrain.ex0, terrain.ez0) },
      uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 },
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
      uniform sampler2D uSd, uRefl; uniform vec2 uOrigin, uSize; uniform mat4 uReflMat; uniform float uReflOn;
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
        float shoreRef = (1.0 - uReflOn) * max(quay, rocky*0.6) * (1.0 - smoothstep(0.02, 0.3, ry)) * smoothstep(-60.0, -15.0, -abs(sd));
        sky = mix(sky, mix(uHorizon, vec3(0.3,0.29,0.26), 0.7) * 0.45, shoreRef*0.9);
        fres = min(fres, mix(1.0, 0.6, quay));
        // reflejo real (cámara espejo a baja resolución), deformado por las olas
        if (uReflOn > 0.01) {
          vec4 rc = uReflMat * vec4(vW.x, 0.0, vW.z, 1.0);
          vec2 ruv = rc.xy / rc.w + N.xz * 0.05 * (1.0 - smoothstep(200.0, 900.0, dist));
          // agua de dársena casi en calma: un rizo fino mínimo para que el reflejo no parezca un espejo
          ruv += vec2(sin(vW.x * 1.7 + uTime * 1.3 + sin(vW.z * 0.9)), cos(vW.z * 1.9 - uTime * 1.1 + sin(vW.x * 0.7))) * 0.0025 * (1.0 - smoothstep(60.0, 250.0, dist));
          // cuatro muestras en rejilla girada: suaviza la escalera de un reflejo dibujado a 1/4 de resolución
          vec2 rt = 0.6 / vec2(textureSize(uRefl, 0)); vec2 rc0 = clamp(ruv, vec2(0.002), vec2(0.998));
          vec4 rf = 0.25 * (texture2D(uRefl, rc0 + vec2(rt.x, rt.y * 0.4)) + texture2D(uRefl, rc0 + vec2(-rt.x * 0.4, rt.y))
                          + texture2D(uRefl, rc0 - vec2(rt.x, rt.y * 0.4)) + texture2D(uRefl, rc0 - vec2(-rt.x * 0.4, rt.y)));
          float inside = step(0.0, ruv.x) * step(ruv.x, 1.0) * step(0.0, ruv.y) * step(ruv.y, 1.0);
          sky = mix(sky, rf.rgb + uSunColor * pow(max(dot(R, uSunDir),0.), 12.0) * 0.15 * (1.0-uNight), uReflOn * inside * rf.a);
          fres = mix(fres, max(fres, 0.2), uReflOn * quay);
        }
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
