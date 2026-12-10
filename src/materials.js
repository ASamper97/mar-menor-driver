// Materiales: suelo pintado por trozos, fachadas procedurales, agua del Mar Menor y del Mediterráneo.
import * as THREE from 'three';
import { SHOP_GLSL, shopAtlas } from './shopnames.js';
import { G } from './sky.js';
import { KIT_GLSL, SHUTTER_GLSL } from './facades.js';
import { PBR, PBR_GLSL } from './pbr.js';
import { TERRITORY_GLSL } from './territory.js';

export const NOISE = /* glsl */`
float hsh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float hsh3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+1.),f.x),f.y); }
float fbm3(vec2 p){ return vnoise(p)*.55+vnoise(p*2.13+7.)*.3+vnoise(p*4.7+3.)*.15; }
// onda cuadrada filtrada (fase 3): valor medio de [fract(x) < d] en la huella del píxel; sustituye a step(d, fract(x))
// en persianas, escaparates, celosías y barandillas, que de lejos hacían dientes de sierra y muaré
float pulseI(float x, float d){ return floor(x)*d + min(fract(x), d); }
float aaPulse(float x, float d){ float w = max(fwidth(x), 1e-4); return (pulseI(x + 0.5*w, d) - pulseI(x - 0.5*w, d)) / w; }
float aaStepF(float d, float x){ return 1.0 - aaPulse(x, d); }
`;

// ---------------------------------------------------------------- suelo
// map: color pintado en canvas. maskMap: R asfalto, G charco de luz de farola, B arena/tierra suelta.
export function groundMaterial(map, maskMap) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
  m.userData.mask = { value: maskMap };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMask = m.userData.mask; sh.uniforms.uWet = G.uWet; sh.uniforms.uNight = G.uNight; sh.uniforms.uTime = G.uTime;
    sh.uniforms.uCoast = G.uCoast; sh.uniforms.uCoastO = G.uCoastO; sh.uniforms.uCoastS = G.uCoastS;
    Object.assign(sh.uniforms, { uPbrHiA: PBR.uPbrHiA, uPbrHiN: PBR.uPbrHiN, uPbrLoA: PBR.uPbrLoA, uPbrLoN: PBR.uPbrLoN, uPbrOn: PBR.uPbrOn });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; uniform sampler2D uMask, uCoast; uniform vec2 uCoastO, uCoastS; uniform float uWet,uNight,uTime; ${NOISE}
      ${PBR_GLSL}
      float gAsph; float gWetMix; vec3 gPN; float gPW, gPR, gPRW;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 mk = texture2D(uMask, vMapUv).rgb;
      // borde del asfalto irregular (desconchado) y arcén de grava y polvo donde la calzada da a la tierra
      float swM = smoothstep(0.3,0.42,mk.b)*(1.0-smoothstep(0.6,0.72,mk.b));
      gAsph = mk.r;
      if (mk.r > 0.004 && mk.r < 0.996) { // solo en la franja del borde
        // ruido suave en dos escalas (el hash por celdas de 20 cm dibujaba un damero en el borde de la calzada)
        float aEdgeN = vnoise(vWPos.xz*1.7)*0.65 + vnoise(vWPos.xz*6.3 + 11.0)*0.35;
        gAsph = mix(smoothstep(0.14, 0.46, mk.r + (aEdgeN - 0.5)*0.45), mk.r, swM); // la calzada llega hasta el bordillo
      }
      float shoulder = smoothstep(0.02, 0.35, mk.r) * (1.0 - gAsph) * (1.0 - swM);
      // ---- fase 3: materiales fotográficos a escala real a menos de ~100 m. La ortofoto queda como color de gran
      // escala y como dato geográfico; de cerca la calzada es asfalto de verdad (Poly Haven, CC0) con relieve y brillo
      gPN = vec3(0.0); gPW = 0.0; gPR = 0.9; gPRW = 0.0;
      float pFade = uPbrOn * (1.0 - smoothstep(45.0, 110.0, length(vWPos - cameraPosition)));
      float pOL = pbrLum(diffuseColor.rgb);
      if (pFade > 0.01 && gAsph > 0.01) {
        vec2 wp = vWPos.xz;
        float lay = step(0.72, hsh(floor(wp/45.0) + 3.0)); // tramos de firme renovado
        // contra la repetición: dos muestras con escala y giro distintos mezcladas con ruido de baja frecuencia
        float rb = smoothstep(0.3, 0.7, vnoise(wp*0.11 + 5.0)) * 0.6;
        vec2 u1 = wp / 2.0, u2 = mat2(0.8, -0.6, 0.6, 0.8) * wp / 2.7 + 13.7;
        vec4 a = mix(pbrHiA(u1, lay), pbrHiA(u2, lay), rb), n = mix(pbrHiN(u1, lay), pbrHiN(u2, lay), rb);
        // albedo de asfalto envejecido ~0,075 lineal; la ortofoto modula ±25 % (parches, manchas de gran escala)
        // casi gris: la foto del asfalto tira a pardo y, multiplicada, daba un tono morado bajo el cielo azul
        vec3 det = mix(vec3(pbrLum(a.rgb)), a.rgb, 0.2) * vec3(0.98, 1.0, 1.03) * (0.075 / mix(0.0137, 0.0578, lay)) * clamp(0.75 + 0.5*pOL/0.09, 0.75, 1.25);
        float w = gAsph * pFade;
        diffuseColor.rgb = mix(diffuseColor.rgb, det, w);
        vec2 d = n.rg*2.0 - 1.0; gPN += vec3(d.x, 0.0, d.y) * w; gPW = max(gPW, w); gPR = mix(gPR, n.b, w); gPRW = max(gPRW, w);
      }
      float dn = fbm3(vWPos.xz*0.9);
      float dn2 = vnoise(vWPos.xz*7.0);
      diffuseColor.rgb *= 0.86 + dn*0.22 + (dn2-0.5)*0.08*(1.0-gAsph*0.5);
      // grietas y manchas de aceite en el asfalto
      diffuseColor.rgb *= 1.0 - gAsph*smoothstep(0.62,0.7,vnoise(vWPos.xz*0.35))*0.18;
      if (gAsph > 0.5) {
        vec2 ap = vWPos.xz; float afw = length(fwidth(ap)); float anear = 1.0 - smoothstep(0.05, 0.4, afw);
        // árido: grano fino del aglomerado, solo de cerca
        diffuseColor.rgb *= 1.0 + (hsh(floor(ap*22.0)) - 0.5)*0.12*anear*(1.0 - pFade);
        // parches de reparación: rectángulos de asfalto más nuevo (oscuros) o más viejo (claros)
        vec2 pc = floor(ap/7.0); float pr = hsh(pc + 17.0);
        if (pr > 0.86) { vec2 pf = fract(ap/7.0); vec2 pb = vec2(0.15 + hsh(pc)*0.3, 0.2 + hsh(pc+3.0)*0.3);
          float inP = step(pb.x, pf.x)*step(pf.x, pb.x + 0.35 + hsh(pc+5.0)*0.25)*step(pb.y, pf.y)*step(pf.y, pb.y + 0.3);
          diffuseColor.rgb *= mix(1.0, pr > 0.93 ? 0.78 : 1.12, inP*gAsph); }
        // red de grietas finas
        float cr = abs(vnoise(ap*0.9) - 0.5) + abs(vnoise(ap*2.3 + 7.0) - 0.5)*0.5;
        diffuseColor.rgb *= 1.0 - smoothstep(0.035, 0.0, cr)*0.35*anear*smoothstep(0.55, 0.7, vnoise(ap*0.08 + 3.0))*(1.0 - pFade*0.7);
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
      if (shoulder > 0.01) {
        vec2 gq = vWPos.xz * 9.0;
        vec3 grav = vec3(0.6, 0.56, 0.49) * (0.8 + 0.4*hsh(floor(gq))) * (0.9 + 0.2*vnoise(vWPos.xz*0.8));
        diffuseColor.rgb = mix(diffuseColor.rgb, grav, shoulder*0.85);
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
      // ---- fase 3: acera pintada en el suelo (donde no hay losa 3D): la misma baldosa que las aceras
      float swW = swM * (1.0 - gAsph) * pFade;
      if (swW > 0.01) {
        vec2 us = vWPos.xz / 1.85; vec4 a = pbrHiA(us, 2.0), n = pbrHiN(us, 2.0);
        vec3 det = vec3(pbrLum(a.rgb)) * (0.3 / 0.0955) * vec3(1.0, 0.98, 0.94);
        diffuseColor.rgb = mix(diffuseColor.rgb, det, swW);
        vec2 d = n.rg*2.0 - 1.0; gPN += vec3(d.x, 0.0, d.y) * swW; gPW = max(gPW, swW); gPR = mix(gPR, n.b, swW); gPRW = max(gPRW, swW);
      }
      // ---- fase 3: tierra con grava y arena de playa: se conserva el color de la ortofoto y se añade grano y relieve real
      float natW = (1.0 - gAsph) * (1.0 - swM) * pFade * step(-0.3, vWPos.y);
      if (natW > 0.01) {
        float isSand = step(0.8, mk.b);
        // escala física: «Gravel Road» mide 2 m; «Coast Sand 05» mide 25 m (antes se repetía cada 3,5 m y sus cantos
        // parecían adoquines). La arena va a 12 m y con poco contraste; la tierra conserva su grano.
        vec2 un = vWPos.xz / mix(2.0, 12.0, isSand) + 7.3;
        vec4 a = pbrLoA(un, isSand), n = pbrLoN(un, isSand);
        float l = pbrLum(a.rgb) / mix(0.1124, 0.039, isSand);
        vec3 det = mix(vec3(l), a.rgb / mix(0.1124, 0.039, isSand), 0.25);
        diffuseColor.rgb *= mix(vec3(1.0), clamp(det, 0.35, 2.2), natW * mix(0.8, 0.3, isSand));
        vec2 d = n.rg*2.0 - 1.0; gPN += vec3(d.x, 0.0, d.y) * natW * mix(0.9, 0.35, isSand); gPW = max(gPW, natW); gPR = mix(gPR, n.b, natW*0.6); gPRW = max(gPRW, natW*0.6);
      }
      // tipo de orilla (muelle / roca) y pendiente del terreno
      vec4 cst = texture2D(uCoast, (vWPos.xz - uCoastO)/uCoastS);
      float csd = (cst.r*255.0 - 128.0)*0.5;
      vec3 fN = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
      float slope = 1.0 - abs(fN.y);
      float wy = vWPos.y;
      // roca: costa rocosa de Cabo de Palos y Calblanque y laderas empinadas (no en calles)
      // en las playas (máscara de arena) la marca de roca/canto de la costa significa canto rodado, no roca
      float rockM = max(cst.a*smoothstep(26.0, 6.0, csd)*(1.0 - step(0.8, mk.b)), smoothstep(0.09, 0.22, slope)) * (1.0 - gAsph);
      // borde irregular entre roca, tierra y arena (antes era una transición lisa y uniforme)
      rockM = clamp(rockM + (vnoise(vWPos.xz*0.6) - 0.5) * 0.7 * rockM * (1.0 - rockM) * 4.0, 0.0, 1.0);
      if (rockM > 0.01) {
        float rn = fbm3(vWPos.xz*0.35 + vWPos.y*0.2), rc = vnoise(vWPos.xz*2.3 + vWPos.y*1.7);
        // roca del cabo (referencias fotográficas, ver docs/REFERENCIAS_CABO_DE_PALOS.md): gris oscuro volcánico a ocre rojizo,
        // con manchas de liquen naranja en las caras altas y secas
        vec3 rockCol = mix(vec3(0.17,0.15,0.13), vec3(0.42,0.29,0.19), smoothstep(0.25, 0.8, rn)) * (0.8 + rc*0.35);
        rockCol = mix(rockCol, vec3(0.52,0.28,0.09), smoothstep(0.6, 0.85, vnoise(vWPos.xz*2.6 + 3.1) * 0.6 + rc * 0.4) * smoothstep(0.3, 1.2, wy) * 0.45);
        rockCol *= 1.0 - smoothstep(0.62, 0.72, vnoise(vWPos.xz*0.9 + vWPos.y))*0.35; // grietas
        if (pFade > 0.01) { // fase 3: roca fotográfica (proyección en planta y en alzado según la pendiente)
          vec2 ur = mix(vWPos.xz, vec2(vWPos.x + vWPos.z, vWPos.y), smoothstep(0.3, 0.7, slope)) / 2.0;
          vec4 a = pbrLoA(ur, 2.0), n = pbrLoN(ur, 2.0);
          rockCol *= mix(1.0, clamp(mix(pbrLum(a.rgb) / 0.0915, 1.0, 0.25), 0.45, 1.6), pFade); // la foto aporta grano y grietas; el color es el local
          vec2 d = n.rg*2.0 - 1.0; gPN += vec3(d.x, 0.0, d.y) * rockM * pFade; gPW = max(gPW, rockM*pFade); gPR = mix(gPR, n.b, rockM*pFade); gPRW = max(gPRW, rockM*pFade);
        }
        rockCol = mix(rockCol, vec3(0.16,0.2,0.14), smoothstep(0.4, -0.2, wy)*0.7); // algas bajo el agua
        diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, rockM);
      }
      // calas de canto rodado (Cala Túnez, Cala Roja…): solo en la franja de la orilla (los últimos ~9 m), sobre arena gruesa.
      // Cantos de tamaño y posición irregulares en dos escalas, sin rejilla visible (antes parecía un empedrado gris).
      float peb = cst.a * step(0.8, mk.b) * step(-0.4, wy) * (1.0 - gAsph) * smoothstep(10.0, 3.0, csd + (vnoise(vWPos.xz*0.15)-0.5)*6.0);
      if (peb > 0.01) {
        vec3 pcol = vec3(0.5,0.46,0.4) * (0.85 + 0.3*vnoise(vWPos.xz*1.7));        // arena gruesa
        float pfw = length(fwidth(vWPos.xz));
        for (int k = 0; k < 2; k++) {
          float sc = k == 0 ? 2.3 : 5.1; vec2 pq = vWPos.xz * sc + float(k) * 17.0; vec2 pc = floor(pq);
          vec2 o = vec2(hsh(pc + 3.1), hsh(pc + 7.7)); float pr = hsh(pc + 1.3), has = step(0.45, hsh(pc + 9.9));
          vec2 dv = (fract(pq) - o) * vec2(1.0, 1.0 + 0.6*hsh(pc + 5.5));                 // cantos alargados
          float rad = mix(0.18, 0.38, hsh(pc + 2.2)), dd = length(dv);
          float stone = has * (1.0 - smoothstep(rad - 0.06 - pfw*sc, rad + pfw*sc, dd));
          vec3 sc3 = mix(vec3(0.42,0.39,0.35), vec3(0.66,0.58,0.48), pr) * (0.9 + 0.2*(1.0 - dd/rad));
          pcol = mix(pcol * (1.0 - 0.25*has*smoothstep(rad + 0.08, rad, dd)), sc3, stone);  // sombra de contacto
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, pcol, peb * 0.85 * (1.0 - smoothstep(0.5, 2.0, pfw*5.0)));
      }
      // muelle: losa de hormigón con juntas hasta el borde del agua
      float quayM = cst.b*smoothstep(14.0, 6.0, csd)*step(0.3, wy)*(1.0 - gAsph*0.6);
      if (quayM > 0.01) {
        vec2 qq = vWPos.xz/3.0; float qj = max(step(0.96, fract(qq.x)), step(0.96, fract(qq.y)));
        vec3 conc = vec3(0.6,0.58,0.54)*(0.88 + hsh(floor(qq))*0.14 + (fbm3(vWPos.xz*0.5)-0.5)*0.12)*(1.0 - qj*0.18);
        if (pFade > 0.01) { vec2 uq = vWPos.xz / 2.7; vec4 a = pbrLoA(uq, 4.0), n = pbrLoN(uq, 4.0);
          conc = mix(conc, a.rgb * (0.42 / 0.224) * (1.0 - qj*0.25), pFade*0.8);
          vec2 d = n.rg*2.0 - 1.0; gPN += vec3(d.x, 0.0, d.y) * quayM * pFade; gPW = max(gPW, quayM*pFade); gPR = mix(gPR, n.b, quayM*pFade); gPRW = max(gPRW, quayM*pFade); }
        // uso del muelle (fase 3): losas reparadas más claras, manchas de aceite y óxido, franja de salitre y humedad
        // junto al borde; antes era una losa uniforme
        float qs = hsh(floor(qq) + 7.3), oil = smoothstep(0.62, 0.78, fbm3(vWPos.xz*0.35 + 3.1)) * smoothstep(0.55, 0.75, vnoise(vWPos.xz*1.7));
        conc *= mix(1.0, 1.12, step(0.9, qs)) * (1.0 - oil*0.45);
        conc = mix(conc, vec3(0.36,0.25,0.16), smoothstep(0.82, 0.9, fbm3(vWPos.xz*0.8 + 9.0))*0.35);
        float edgeB = smoothstep(9.5, 7.0, csd);
        conc = mix(conc, conc*vec3(0.82,0.84,0.86) + vec3(0.06)*smoothstep(0.5, 0.8, vnoise(vWPos.xz*2.3)), edgeB*0.7);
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
      roughnessFactor = mix(roughnessFactor, clamp(gPR, 0.35, 1.0), gPRW);
      roughnessFactor = mix(roughnessFactor, 0.6, smoothstep(0.4, -0.1, vWPos.y)); // orilla mojada
      roughnessFactor = mix(roughnessFactor, mix(0.5, 0.08, gAsph*smoothstep(0.5,0.72,fbm3(vWPos.xz*0.12+3.))), gWetMix);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // fase 3: con el tono neutro las manchas de las farolas perdían fuerza respecto a la fase 2 (ACES); se compensan
      // luz de farola: ilumina el color del suelo (el asfalto oscuro devuelve poco y el bordillo claro más), con
      // saturación suave cuando se solapan charcos, en lugar de sumar un amarillo plano
      { float Lp = 1.0 - exp(-2.4*mk.g*mk.g); totalEmissiveRadiance += (diffuseColor.rgb*2.2 + 0.03)*vec3(1.0,0.74,0.48)*Lp*uNight; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // relieve de los materiales de detalle: perturbación en espacio de mundo sobre la normal del terreno
      if (gPW > 0.01) { vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz + gPN * 0.85); normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'ground7-pbr';
  return m;
}

// ---------------------------------------------------------------- edificios
// Atributos por vértice: uv = (metros a lo largo de la fachada, metros de altura), aB = (semilla, tipo, altura total, cubierta[0/1])
export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = G.uNight; sh.uniforms.uWet = G.uWet; sh.uniforms.uTime = G.uTime; sh.uniforms.uKitR = G.uKitR; sh.uniforms.uShopAtlas = { value: shopAtlas };
    Object.assign(sh.uniforms, { uPbrHiA: PBR.uPbrHiA, uPbrHiN: PBR.uPbrHiN, uPbrLoA: PBR.uPbrLoA, uPbrLoN: PBR.uPbrLoN, uPbrOn: PBR.uPbrOn });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aB; attribute vec2 aUv; attribute vec2 aE; flat varying vec4 vB; flat varying vec2 vE; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vB = aB; vE = aE; vF = aUv; vWPos = (modelMatrix*vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      flat varying vec4 vB; flat varying vec2 vE; varying vec2 vF; varying vec3 vWPos; varying vec3 vWN; uniform float uNight,uWet,uTime,uKitR; ${NOISE}
      ${KIT_GLSL}
      ${SHUTTER_GLSL}
      ${TERRITORY_GLSL}
      ${SHOP_GLSL}
      ${PBR_GLSL}
      float fWin; float fGlass; float fMetal; vec3 fEmit; float wLocal; float wU; float fDoor; vec3 bPN; float bPW, bPR;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      fWin = 0.; fGlass = 0.; fMetal = 0.; fEmit = vec3(0.); wLocal = -1.; wU = -1.; fDoor = 0.; bPN = vec3(0.); bPW = 0.; bPR = 0.85; float fSign = 0.;
      float bF = uPbrOn * (1.0 - smoothstep(35.0, 95.0, length(vWPos - cameraPosition)));
      float sdI = floor(vB.x*4096.+0.5);
      float seed = sdI/4096.; float kind = floor(vB.y+0.5); float famC = floor(kind/16.0 + 0.001); kind -= famC*16.0; float H = vB.z;
      // lugares emblemáticos (landmarks.js): familia 6 = histórico con su número de plantas real (hasta 15); 7 = ídem de ladrillo visto
      float lmF = 0., lmBrick = 0.; if (famC > 5.5) { lmF = kind; lmBrick = step(6.5, famC); kind = 2.; famC = 1.; } float rw = floor(vB.w+0.5); float roofTop = mod(rw, 2.0); bool realRoof = rw >= 2.0;
      vec3 wall = diffuseColor.rgb;
      bool isRoof = vWN.y > 0.5;
      if (isRoof && kind == 7.) {
        // cubierta de invernadero multicapilla: naves de 8 m con caballete y canalón, brillo del plástico
        vec2 q = vWPos.xz; float sp = fract(dot(q, vec2(0.7071, 0.7071))/8.0 + seed);
        float arch = sin(sp*3.14159);
        diffuseColor.rgb = mix(vec3(0.62,0.64,0.6), vec3(0.9,0.91,0.88), 0.35 + 0.65*arch) * (0.92 + 0.08*vnoise(q*0.2 + seed*3.0));
        diffuseColor.rgb *= 1.0 - 0.35*(1.0 - smoothstep(0.0, 0.04, min(sp, 1.0 - sp)));
        fGlass = 0.35;
      } else if (isRoof) {
        if (realRoof) {
          // color real de la cubierta (ortofoto PNOA) con algo de textura
          vec2 q = vWPos.xz;
          float fw2 = length(fwidth(q));
          if (roofTop > 0.5) {
            vec2 t = q*vec2(4.0,1.6); float row = fract(t.y + step(0.5,fract(t.x*0.5))*0.5);
            diffuseColor.rgb = wall*mix(0.78+0.22*smoothstep(0.0,0.35,row), 0.9, smoothstep(0.05,0.2,fw2))*(0.92+0.16*hsh(floor(t)));
          } else {
            diffuseColor.rgb = wall*(0.9 + 0.12*fbm3(q*0.35+seed*9.));
            if (bF > 0.01) { vec2 ur = q / 2.7 + seed*11.0; vec4 a = pbrLoA(ur, 4.0), n = pbrLoN(ur, 4.0);
              diffuseColor.rgb *= mix(1.0, clamp(pbrLum(a.rgb)/0.224, 0.5, 1.6), bF*0.8);
              vec2 d = n.rg*2.0-1.0; bPN = vec3(d.x, 0.0, d.y); bPW = bF; bPR = n.b; }
          }
        } else if (roofTop > 0.5) {
          // teja árabe
          vec2 q = vWPos.xz*vec2(4.0,1.6);
          float row = fract(q.y + step(0.5,fract(q.x*0.5))*0.5);
          diffuseColor.rgb = mix(vec3(0.62,0.28,0.17), vec3(0.74,0.38,0.24), hsh(floor(q)))*(0.78+0.22*smoothstep(0.0,0.35,row));
          if (bF > 0.01) { vec2 ur = vWPos.xz / 4.0; vec4 a = pbrLoA(ur, 7.0), n = pbrLoN(ur, 7.0); // teja fotográfica (Poly Haven «Clay Roof Tiles»)
            diffuseColor.rgb = mix(diffuseColor.rgb, a.rgb * (0.12 / 0.049), bF*0.85);
            vec2 d = n.rg*2.0-1.0; bPN = vec3(d.x, 0.0, d.y); bPW = bF; bPR = n.b; }
        } else {
          // azotea: hormigón claro, manchas, juntas
          vec2 q = vWPos.xz;
          float tile = step(0.04, fract(q.x*0.5))*step(0.04, fract(q.y*0.5));
          diffuseColor.rgb = mix(vec3(0.62,0.6,0.56), vec3(0.78,0.75,0.7), fbm3(q*0.3+seed*9.))*(0.92+0.08*tile);
          if (bF > 0.01) { vec2 ur = q / 2.7 + seed*11.0; vec4 a = pbrLoA(ur, 4.0), n = pbrLoN(ur, 4.0);
            diffuseColor.rgb *= mix(1.0, clamp(pbrLum(a.rgb)/0.224, 0.5, 1.6), bF*0.8);
            vec2 d = n.rg*2.0-1.0; bPN = vec3(d.x, 0.0, d.y); bPW = bF; bPR = n.b; }
        }
      } else {
        float u = vF.x, v = vF.y;
        float fw = length(fwidth(vF));
        float hf = 1.0 - smoothstep(0.03, 0.1, fw);
        float ground = lmF > 0.5 ? H/lmF : (kind==2.||kind==4.||kind==10.||kind==8.) ? 3.8 : 3.0;
        float fh = lmF > 0.5 ? H/lmF : 3.1;
        float bay = lmF > 0.5 ? 3.6 : kind==10. ? 3.4 : (kind==1. ? 4.2 : 3.3) + floor(seed*3.)*0.3;
        float bi = floor(u/bay), bu = fract(u/bay);
        float flo = floor((v-ground)/fh); float fv = fract((v-ground)/fh);
        float r = hsh(vec2(bi, flo) + seed*31.7);
        // suciedad en la base y bajantes
        diffuseColor.rgb *= 0.82 + 0.18*smoothstep(0.,2.5,v);
        diffuseColor.rgb *= 0.94 + 0.06*vnoise(vec2(u*0.7, v*0.15)+seed*10.);
        // acabado y desgaste: enfoscado rugoso en unos, desconchones en los más viejos, sol en las plantas altas
        // (solo de cerca: de lejos no se ve y cuesta en las fachadas grandes)
        if (hf > 0.02) {
          float age = kr(0.,0.,sdI,9.);
          diffuseColor.rgb *= 1.0 + (0.035 + 0.05*step(0.5, kr(0.,0.,sdI,15.))) * (vnoise(vec2(u, v)*7.0+seed*3.0)-0.5) * hf;
          // fachadas deterioradas (~12 %): desconchones pequeños y de borde suave en la zona baja y bajo la cornisa,
          // no manchas por todo el muro (antes parecían camuflaje)
          if (age > 0.88 && kind != 3. && kind != 7.) {
            float pe = fbm3(vec2(u*2.2, v*2.6) + seed*20.0);
            float zone = max(1.0 - smoothstep(0.8, 2.2, v), smoothstep(H - 2.0, H - 0.6, v));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.88,0.85,0.8), smoothstep(0.6, 0.7, pe)*zone*hf);
          }
        }
        // fase 3: revoco fotográfico a escala real (Poly Haven «White Stucco 02» y, en los edificios viejos, «Worn Plaster Wall»):
        // se conserva el color de la pintura y se añaden grano, manchas y relieve
        if (bF > 0.01 && kind != 7.) {
          // tres estados (antes, uno de cada cinco muros entero con «Worn Plaster» se veía manchado):
          //  nueva (60 %): revoco liso; antigua (28 %): mismo revoco, pintura algo amarillenta y apagada por el sol;
          //  deteriorada (12 %): el revoco desgastado solo en el zócalo húmedo (hasta 1-1,8 m, borde irregular)
          float age = kr(0.,0.,sdI,9.), isOld = step(0.6, age), isBad = step(0.88, age);
          vec2 uw = vec2(u, v) / 1.8 + seed*17.0;
          vec4 a = pbrHiA(uw, 3.0), n = pbrHiN(uw, 3.0);
          float l = pbrLum(a.rgb) / 0.3758;
          diffuseColor.rgb *= mix(1.0, clamp(mix(l, 1.0, 0.6), 0.85, 1.15), bF);
          diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.33)) * vec3(1.02, 0.99, 0.9) * 0.97, isOld * 0.22 * bF);
          float damp = isBad * (1.0 - smoothstep(1.0, 1.8, v + (vnoise(vec2(u*1.3, 3.0) + seed*9.0) - 0.5)*0.9));
          if (damp > 0.01) {
            vec4 aw = pbrLoA(uw, 6.0), nw = pbrLoN(uw, 6.0);
            diffuseColor.rgb *= mix(1.0, clamp(mix(pbrLum(aw.rgb) / 0.1546, 1.0, 0.45), 0.7, 1.2) * 0.94, damp * bF);
            n = mix(n, nw, damp);
          }
          vec3 bT = normalize(vec3(-vWN.z, 0.0, vWN.x)); vec2 d = n.rg*2.0-1.0;
          bPN = bT*d.x + vec3(0.0, d.y, 0.0); bPW = bF * 0.85; bPR = n.b;
        }
        diffuseColor.rgb *= 1.0 + 0.04*smoothstep(4.0, 12.0, v);
        // línea de forjado
        if (kind!=3. && kind!=7. && v>ground) diffuseColor.rgb *= 1.0 - 0.12*(1.0-smoothstep(0.0,0.06,fv))*step(v, H-0.3);
        // ---- identidad territorial (territory.js): tratamiento de fachada por familia; los huecos se pintan después
        if (famC > 0.5 && kind != 3. && kind != 5. && kind != 7. && fSign < 0.5) { // (los rótulos y toldos no se repintan)
          float cr = kr(0.,0.,sdI,19.), eL = u - vE.x, eR = vE.y - u, eC = min(eL, eR);
          bool hasE = vE.y > vE.x + 0.5;
          if (famC < 1.5) {
            // casco histórico y modernista: planta baja de sillería almohadillada, imposta clara en cada forjado,
            // pilastras entre huecos y esquinas de piedra
            vec3 stone = vec3(0.74,0.68,0.57)*(0.92 + 0.1*cr);
            if (v < ground && kind != 1. && kind != 6.) {
              vec2 sq = vec2(u/1.1 + step(0.5, fract(v/0.45*0.5))*0.5, v/0.45); vec2 sf = fract(sq);
              float jn = min(min(sf.x, 1.0 - sf.x)*1.1, min(sf.y, 1.0 - sf.y)*0.45)/0.045;
              diffuseColor.rgb = stone*(0.9 + 0.12*hsh(floor(sq) + seed*13.0))*mix(0.72, 1.0, smoothstep(0.0, 1.0, jn*mix(0.4, 1.0, hf)));
            } else if (v < 0.9) diffuseColor.rgb = stone*0.9;
            if (lmBrick > 0.5 && v > ground) {
              // ladrillo rojo visto a soga, con llaga clara (Gran Hotel, Palacio de Aguirre, Casa del Piñón)
              float row = floor(v/0.075); vec2 bq = vec2((u + mod(row, 2.0)*0.13)/0.27, v/0.075); vec2 bf = fract(bq);
              float mort = (1.0 - step(0.05, bf.x)*step(0.13, bf.y))*hf;
              diffuseColor.rgb = mix(wall*(0.84 + 0.24*hsh(floor(bq) + seed*7.0)), vec3(0.78,0.74,0.66), mort*0.75);
            }
            if (v > ground && v < H - 0.6) {
              float imp = 1.0 - smoothstep(0.08, 0.2, fv*fh);
              diffuseColor.rgb = mix(diffuseColor.rgb, stone*1.06, imp*0.85);
              diffuseColor.rgb *= 1.0 - 0.18*(smoothstep(0.2, 0.24, fv*fh) - smoothstep(0.24, 0.3, fv*fh));
              if (kind == 2. || kind == 4. || kind == 0.) { float pil = 1.0 - smoothstep(0.16, 0.2, min(bu, 1.0 - bu)*bay); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.07 + 0.02, pil*0.8); }
            }
            if (hasE && eC < 0.55) { float cq = step(0.5, fract(v/0.42)); if (eC < mix(0.32, 0.55, cq)) diffuseColor.rgb = stone*(0.93 + 0.08*cq)*(1.0 - 0.25*(1.0 - smoothstep(0.0, 0.03, abs(fract(v/0.42) - 0.5) - 0.47))); }
          } else if (famC < 2.5) {
            // barrio urbano: ladrillo visto en parte de los bloques (los de los años setenta y ochenta), con cantos de forjado vistos
            if ((kind == 2. || kind == 10. || kind == 8.) && cr < 0.45 && v > ground) {
              float row = floor(v/0.085); vec2 bq = vec2((u + mod(row, 2.0)*0.12)/0.245, v/0.085); vec2 bf = fract(bq);
              vec3 bc = cr < 0.2 ? vec3(0.52,0.27,0.18) : cr < 0.33 ? vec3(0.7,0.5,0.32) : vec3(0.6,0.38,0.26);
              float mort = (1.0 - step(0.06, bf.x)*step(0.12, bf.y))*hf;
              diffuseColor.rgb = mix(bc*(0.86 + 0.22*hsh(floor(bq) + seed*7.0)), vec3(0.62,0.6,0.56), mort*0.8);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.79,0.75), 1.0 - smoothstep(0.18, 0.22, fv*fh));
            }
          } else if (famC < 3.5) {
            // urbanización turística: cantos de terraza blancos en cada planta y franja de color de la promoción
            if ((kind == 2. || kind == 4. || kind == 0.) && v > ground && v < H - 0.6) {
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95,0.94,0.91), 1.0 - smoothstep(0.22, 0.28, fv*fh));
              vec3 acc = cr < 0.3 ? vec3(0.2,0.45,0.62) : cr < 0.55 ? vec3(0.85,0.55,0.32) : cr < 0.75 ? vec3(0.32,0.6,0.52) : vec3(0.9,0.85,0.7);
              if (cr < 0.85) diffuseColor.rgb = mix(diffuseColor.rgb, acc, (smoothstep(0.28, 0.3, fv*fh) - smoothstep(0.46, 0.48, fv*fh))*0.55);
            }
          } else {
            // pueblo del campo y minero: zócalo pintado hasta ~1 m y, en los mineros, esquinas de sillar
            float zt = 0.85 + 0.25*cr;
            if (v < zt) diffuseColor.rgb = famZocalo(famC, kr(0.,0.,sdI,20.))*(0.92 + 0.08*vnoise(vec2(u*2.0, v*3.0) + seed*5.0))*mix(1.0, 0.85, 1.0 - smoothstep(0.0, 0.05, zt - v));
            if (famC > 4.5 && hasE && eC < 0.5 && v > zt) { float cq = step(0.5, fract(v/0.38)); if (eC < mix(0.28, 0.48, cq)) diffuseColor.rgb = vec3(0.72,0.62,0.48)*(0.9 + 0.1*cq); }
          }
        }
        if (kind==3.) {
          // nave industrial: chapa grecada
          diffuseColor.rgb = mix(vec3(0.68,0.7,0.72), vec3(0.85,0.86,0.86), seed) * (0.85 + 0.15*aaStepF(0.5, u*2.0));
          fMetal = 0.5;
          if (v > H-2.2 && v < H-1.2 && bu > 0.1 && bu < 0.9) { fWin = 1.; }
        } else if (kind==7.) {
          // invernadero (fase 3): plástico translúcido lechoso con montantes cada 2 m, tirantes y polvo abajo
          float rib = 1.0 - step(0.06, min(fract(u/2.0), 1.0 - fract(u/2.0))*2.0), tie = 1.0 - step(0.04, abs(fract(v/1.6) - 0.5)*1.6 - 0.76);
          diffuseColor.rgb = mix(vec3(0.86,0.88,0.84), vec3(0.74,0.76,0.7), vnoise(vec2(u*0.4, v*0.8) + seed*7.0)) * (1.0 - 0.18*smoothstep(1.4, 0.0, v));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55,0.57,0.58), max(rib, tie)*hf*0.8); fGlass = 0.25;
        } else if (kind==5.) {
          // iglesia: sillería y ventanas altas
          vec2 q = vec2(u*1.6, v*2.8);
          diffuseColor.rgb = vec3(0.86,0.79,0.64)*(0.9+0.1*hsh(floor(vec2(q.x+floor(q.y)*0.5,q.y))))*(0.9+0.1*aaStepF(0.06, q.y));
          float wb = fract(u/6.0);
          if (wb>0.42 && wb<0.58 && v>4. && v<H-3. && length(vec2((wb-0.5)*6.0, max(0.,v-(H-4.))))<0.5) fWin=1.;
        } else if (v < ground) {
          // planta baja
          if (kind==1. || kind==6. || kind==0. || rw > 7.5) {   // rw 8: lado sin escaparate (tools/shopfronts.py)
            // misma regla que el kit 3D: puerta cada 7 m y ventanas que no la pisen, solo si caben en la pared
            float d = fract(u/7.0), dk = floor(u/7.0), dc = (dk+0.235)*7.0, dw = 0.17*7.0;
            bool dfit = dc-dw*0.5-0.15 >= vE.x && dc+dw*0.5+0.15 <= vE.y && 2.2 <= H-0.2;
            float gx0 = (bi+0.3)*bay, gx1 = (bi+0.7)*bay;
            float o0 = (floor(gx0/7.0)+0.15)*7.0, o1 = (floor(gx0/7.0)+0.32)*7.0, o2 = (floor(gx1/7.0)+0.15)*7.0, o3 = (floor(gx1/7.0)+0.32)*7.0;
            bool gfit = gx0-0.2 >= vE.x && gx1+0.2 <= vE.y && !((gx1>o0 && gx0<o1) || (gx1>o2 && gx0<o3)) && ground <= H-0.6;
            if (d>0.15 && d<0.32 && v<2.2 && dfit) {
              // puerta de calle (fase 3): hoja metida 14 cm en el hueco (paralaje como en las ventanas) y tres modelos
              // según la casa: de cuarterones de dos hojas, de una hoja con montante acristalado y reja, o de tablas
              vec3 dcol = kitShutCol(floor(kr(0.,0.,sdI,8.)*6.)), Vv = normalize(cameraPosition - vWPos), tn = vec3(-vWN.z, 0.0, vWN.x);
              float vn = max(dot(Vv, vWN), 0.12); vec2 g = vec2(u, v) - vec2(dot(Vv, tn), Vv.y) * (0.14 / vn) * hf;
              float du = (g.x - (dc - dw*0.5)) / dw, dv = g.y / 2.2, dm = kr(0.,0.,sdI,15.);
              fDoor = 1.;
              if (du < 0.0 || du > 1.0 || dv > 1.0) diffuseColor.rgb = wall * (du < 0.0 || du > 1.0 ? 0.62 : 0.5); // derrame del hueco
              else {
                vec3 c = dcol * (0.86 + 0.1*vnoise(vec2(du*3.0, dv*12.0) + seed*9.0));
                if (dm < 0.45) { // dos hojas con cuarterones en relieve
                  float lu = fract(du*2.0), lf = abs(du - 0.5);
                  vec2 pq = vec2(lu, dv); float row = dv < 0.4 ? 0.0 : dv < 0.72 ? 1.0 : 2.0;
                  vec2 lo = vec2(0.17, row == 0.0 ? 0.07 : row == 1.0 ? 0.46 : 0.78), hi = vec2(0.83, row == 0.0 ? 0.37 : row == 1.0 ? 0.69 : 0.94);
                  vec2 e = min(pq - lo, hi - pq) * vec2(dw*0.5, 2.2); float ed = min(e.x, e.y);
                  if (ed > 0.0) c *= ed < 0.035 ? ((pq.x - lo.x < hi.x - pq.x) == (pq.y - lo.y > hi.y - pq.y) ? 0.78 : 1.12) : 1.04; // bisel del cuarterón
                  c *= 1.0 - 0.5*(1.0 - smoothstep(0.0, 0.012, lf*dw)); // junta entre hojas
                } else if (dm < 0.75) { // una hoja con montante de vidrio y reja
                  if (dv > 0.7 && dv < 0.95 && du > 0.12 && du < 0.88) {
                    float bars = aaPulse(du*7.0, 0.14);
                    c = mix(vec3(0.07,0.09,0.1), vec3(0.12), bars); fGlass = 1.0 - bars; fDoor = 0.6;
                  } else {
                    vec2 pq = vec2(du, dv); vec2 e = min(pq - vec2(0.12, 0.08), vec2(0.88, 0.62) - pq) * vec2(dw, 2.2);
                    if (e.x > 0.0 && e.y > 0.0) c *= min(e.x, e.y) < 0.03 ? 0.82 : 1.05;
                  }
                } else c *= 0.85 + 0.15*aaStepF(0.1, du*dw/0.14); // tablas verticales
                c *= 0.75 + 0.25*smoothstep(0.0, 0.12, dv); // roce y salpicaduras abajo
                if (length((vec2(du, dv) - vec2(dm < 0.45 ? 0.43 : 0.84, 0.47))*vec2(dw, 2.2)) < 0.03) c = vec3(0.55,0.47,0.3), fMetal = 0.8; // pomo
                diffuseColor.rgb = c;
              }
            }
            else if (bu>0.3 && bu<0.7 && v>0.9 && v<2.1 && gfit) fWin=1.;
          } else {
            float sh = fract(u/5.5); float shopR = hsh(vec2(floor(u/5.5), seed*7.));
            if (sh>0.06 && sh<0.94 && v<3.6) {
              // (antes todo el bloque estaba bajo v < 3,0 y el rótulo, de 3,05 a 3,6 m, nunca llegaba a pintarse)
              if (v >= 3.0) { }
              else if (shopR < (uNight < 0.5 ? 0.1 : 0.3)) { // persiana metálica bajada (de día pocas; de noche cierran más)
                diffuseColor.rgb = vec3(0.6,0.61,0.6)*(0.8+0.2*aaStepF(0.5, v*8.0)*hf); fMetal=0.6;
              } else {
                fWin = 1.; fGlass = 1.;
                // escaparate (fase 3): carpintería de aluminio con montantes cada ~1,3 m, travesaño a 2,4 m, zócalo de
                // chapa y puerta acristalada en medio; de día el interior apenas se ve (antes la emisión de las
                // estanterías dibujaba una cuadrícula clara que parecía una textura pixelada)
                float sw = 5.5*0.88, sx = (sh - 0.06)*5.5, nP = max(2.0, floor(sw/1.3)), pu = fract(sx/sw*nP), pi0 = floor(sx/sw*nP);
                float dC = floor(nP*0.5), isDoor = step(abs(pi0 - dC), 0.1);
                vec3 alu = shopR < 0.55 ? vec3(0.78,0.79,0.8) : shopR < 0.8 ? vec3(0.16,0.17,0.18) : vec3(0.42,0.3,0.2);
                float mull = 1.0 - step(0.035, min(pu, 1.0 - pu)*sw/nP);
                float tra = 1.0 - step(0.035, abs(v - 2.4)), kick = step(v, 0.35)*(1.0 - isDoor), edge = 1.0 - step(0.05, min(sh - 0.06, 0.94 - sh)*5.5);
                float frame = max(max(mull, tra), max(kick, edge));
                if (frame > 0.5) { diffuseColor.rgb = alu*(0.85 + 0.15*step(0.5, fract(v*20.0))*hf); fWin = 0.; fGlass = 0.; fMetal = 0.6; }
                else if (isDoor > 0.5 && abs(pu - 0.5) > 0.38 && v > 0.9 && v < 1.15) { diffuseColor.rgb = vec3(0.75); fWin = 0.; fGlass = 0.; fMetal = 0.9; } // tirador
                // interior iluminado también de día (antes el cristal se veía negro): pared del fondo clara, baldas con
                // género de colores y mostrador; varía con cada comercio
                vec3 sl = mix(vec3(1.0,0.86,0.66), vec3(0.9,0.95,1.0), step(0.6, shopR));
                // género por balda con anchos distintos en cada balda y menos contraste (antes, celdas iguales de 15 cm
                // en toda la tienda: se leía como una cuadrícula de colores)
                float rowI = floor(v*2.2), rowF = fract(v*2.2), kw = 3.0 + 5.0*hsh(vec2(rowI, shopR*9.0));
                float gh = hsh(floor(vec2(u*kw + rowI*0.37, rowI)) + shopR*17.0);
                vec3 back = mix(vec3(0.8,0.75,0.66), vec3(0.74,0.77,0.8), step(0.6, shopR));
                vec3 goods = mix(back, 0.55 + 0.18*cos(6.2831*(gh*0.35 + shopR + vec3(0.0,0.33,0.67))), 0.4) * (0.82 + 0.18*hsh(vec2(floor(u*kw*3.1), rowI)));
                vec3 inner = mix(back, goods, step(0.25, gh)*step(rowF, 0.7)*step(0.45, v)*step(v, 2.25)*hf);
                inner *= 0.7 + 0.3*smoothstep(2.6, 1.6, v);                                          // techo en penumbra
                inner = mix(inner, back*0.45, step(rowF, 0.08)*step(0.45, v)*step(v, 2.3)); // baldas
                inner = mix(inner, vec3(0.42,0.33,0.26), step(v, 1.0)*step(0.55, hsh(vec2(floor(u/2.3), shopR))));    // mostrador
                fEmit = inner*sl*(0.75 + 0.25*smoothstep(0.3, 2.6, v))*mix(0.2, 1.0, uNight)*step(0.08, shopR)*(1.0 - frame);
              }
              if (v>3.05 && v<3.6 && shopR>0.15) { // rótulo del comercio
                // fondos de rótulo habituales (azul marino, granate, verde, blanco, negro, madera, crema, teja) y nombre de
                // comercio inventado del atlas (shopnames.js), en lugar de bloques de color con letras de relleno
                float sp = fract(shopR*7.31);
                vec3 sc = sp<0.16 ? vec3(0.07,0.14,0.32) : sp<0.3 ? vec3(0.4,0.07,0.08) : sp<0.44 ? vec3(0.09,0.28,0.19) : sp<0.58 ? vec3(0.93,0.92,0.88)
                        : sp<0.68 ? vec3(0.1,0.1,0.1) : sp<0.8 ? vec3(0.38,0.24,0.14) : sp<0.9 ? vec3(0.88,0.82,0.68) : vec3(0.72,0.33,0.12);
                vec3 fg = dot(sc, vec3(0.33)) > 0.5 ? vec3(0.1,0.12,0.16) : vec3(0.97,0.95,0.9);
                float bayI = floor(u/5.5), sid = mod(floor(seed*32.0) + bayI*7.0, 32.0);   // vecinos siempre distintos
                // el rótulo no dobla esquinas: si el local cruza el final del tramo de pared, rótulo liso
                float fitsE = (vE.y > vE.x + 0.5) ? step(vE.x - 0.3, bayI*5.5)*step((bayI + 1.0)*5.5, vE.y + 0.3) : 1.0;
                vec2 su = vec2(0.5 - ((sh - 0.06)/0.88 - 0.5)*0.55, (v - 3.05)/0.55); // u crece hacia la izquierda de quien mira la fachada
                float letters = shopLetters(sid, su) * step(0.08, sh - 0.06) * step(0.08, 0.94 - sh) * fitsE;
                diffuseColor.rgb = mix(sc, fg, letters); fWin = 0.; fGlass = 0.; fSign = 1.;
                fEmit += mix(sc*0.5, fg, letters) * 0.9 * uNight * step(0.4, shopR);
              }
              if (v>2.6 && v<3.05 && shopR>0.5) { // toldo
                vec3 aw = shopR>0.8 ? vec3(0.1,0.35,0.25) : (shopR>0.65 ? vec3(0.55,0.1,0.1) : vec3(0.85,0.8,0.7));
                diffuseColor.rgb = aw*(0.85+0.15*aaStepF(0.5, u*1.5)); fWin = 0.; fGlass=0.; fSign = 1.;
              }
            } else diffuseColor.rgb *= 0.75;
          }
        } else if (v < H-0.6) {
          if (kind==10. || kind==8.) {
            // torres de La Manga: terrazas corridas
            float bal = smoothstep(0.0,0.05,fv)*(1.0-smoothstep(0.30,0.36,fv));
            if (fv < 0.32) { diffuseColor.rgb = mix(wall, vec3(0.95), 0.6)*(0.8+0.2*aaStepF(0.5, u*6.0)*hf); }
            else if (bu>0.08 && bu<0.92) fWin = 1.;
          } else {
            // ventanas con las mismas reglas que el kit 3D (facades.js): solo donde caben en la pared,
            // balconeras hasta el suelo, contraventanas y aparatos de aire acondicionado decididos por hash entero
            float ww = kind==1. ? 0.36 : 0.44;
            float hw = ww*0.5*bay, uc = (bi+0.5)*bay;
            float yb = ground + flo*fh, wy1 = yb + 0.8*fh;
            bool kitNear = distance(vWPos.xz, cameraPosition.xz) < uKitR - 14.0;
            bool fits = uc-hw-0.2 >= vE.x && uc+hw+0.2 <= vE.y && wy1 <= H-0.6;
            bool bal = fits && kr(bi,flo,sdI,1.) < kitBalP(kind) && uc-hw-0.5 >= vE.x && uc+hw+0.5 <= vE.y;
            bool shutOn = kr(0.,0.,sdI,7.) < kitShutP(kind);
            bool shut = fits && !bal && shutOn && kr(bi,flo,sdI,3.) < 0.85;
            float acx = uc - hw - (shutOn && !bal ? hw + 0.65 : 0.7);
            bool ac = fits && kind != 1. && kr(bi,flo,sdI,2.) < 0.16 && acx - 0.45 >= vE.x;
            float wy0 = bal ? yb + 0.02*fh : yb + 0.22*fh;
            vec3 trimC = vec3(0.93,0.91,0.86);
            if (fits) {
              // recercado y alféizar pintados (de cerca los tapa el kit)
              if (abs(u-uc)<hw+0.12 && v>wy0-0.04 && v<wy1+0.14) diffuseColor.rgb = mix(diffuseColor.rgb, trimC, 0.7);
              if (!bal && abs(u-uc)<hw+0.15 && v>wy0-0.07 && v<wy0) diffuseColor.rgb = vec3(0.86,0.85,0.82);
              // sombra de contacto bajo el alféizar o la losa del balcón y churretes de suciedad
              if (hf > 0.02 && !bal && abs(u-uc)<hw+0.1 && v<wy0-0.07 && v>wy0-1.5) {
                float st = (1.0 - smoothstep(0.0, 1.4, wy0-0.07-v)) * (0.5 + 0.5*vnoise(vec2(u*9.0, v*0.6)+seed*7.0));
                diffuseColor.rgb *= 1.0 - 0.13*st*hf - 0.25*(1.0-smoothstep(0.0,0.12,wy0-0.07-v));
              }
              if (bal && abs(u-uc)<hw+0.48 && v<yb-0.1 && v>yb-0.9) diffuseColor.rgb *= 1.0 - 0.32*smoothstep(yb-0.9, yb-0.12, v);
              // ventana con profundidad: el vidrio está 16 cm por detrás; el resto es el derrame del hueco
              if (abs(u-uc)<hw && v>wy0 && v<wy1) {
                vec3 Vv = normalize(cameraPosition - vWPos); vec3 tn = vec3(-vWN.z, 0.0, vWN.x);
                float vn = max(dot(Vv, vWN), 0.12);
                vec2 g = vec2(u, v) - vec2(dot(Vv, tn), Vv.y) * (0.16 / vn) * hf;
                if (abs(g.x-uc) > hw || g.y < wy0 || g.y > wy1) {
                  float side = abs(g.x-uc) > hw ? 0.62 : (g.y > wy1 ? 0.5 : 0.8);
                  diffuseColor.rgb = wall * side; fWin = 0.;
                } else { fWin = 1.; wLocal = (g.y-wy0)/(wy1-wy0); wU = (g.x-uc+hw)/(2.0*hw); }
              }
              if (!kitNear) {
                // de lejos, las piezas del kit pintadas en la pared
                if (bal && abs(u-uc)<hw+0.45 && v>yb-0.1 && v<yb+1.05) {
                  float bars = aaStepF(0.5, u*9.0);
                  diffuseColor.rgb = (v<yb+0.05) ? vec3(0.85) : mix(diffuseColor.rgb, vec3(0.18), 0.55*mix(0.6, bars, hf)*step(fv,0.6)); fWin = (v>yb+0.05 && abs(u-uc)<hw && v>wy0) ? fWin : 0.;
                }
                if (shut && v>yb+0.22*fh && v<wy1 && ((u>uc-2.0*hw-0.12 && u<uc-hw-0.12) || (u>uc+hw+0.12 && u<uc+2.0*hw+0.12))) {
                  diffuseColor.rgb = kitShutCol(floor(kr(0.,0.,sdI,8.)*6.))*(0.75+0.25*mix(0.6, aaStepF(0.4, v/0.045), hf)); fWin = 0.;
                }
                if (ac && abs(u-acx)<0.4 && v>yb+0.22*fh+0.15 && v<yb+0.22*fh+0.7) {
                  vec2 aq = vec2((u-acx+0.4)/0.8, (v-yb-0.22*fh-0.15)/0.55);
                  diffuseColor.rgb = vec3(0.84,0.85,0.86)*(0.9+0.1*aq.y); fWin = 0.;
                  if (length((aq-vec2(0.35,0.5))*vec2(1.0,0.7)) < 0.22) diffuseColor.rgb *= 0.4;
                }
              }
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
        // zócalo: sillería, azulejo o banda pintada según el edificio (típico de la costa murciana)
        if (v < 0.85 && fWin < 0.5 && fGlass < 0.5 && fMetal < 0.1 && fDoor < 0.5 && kind != 3. && kind != 7. && kind != 5. && !isRoof) {
          float zs = kr(0.,0.,sdI,14.);
          if (zs < 0.22) {
            vec2 q = vec2(u/0.6 + step(0.5, fract(v/0.28))*0.5, v/0.28);
            diffuseColor.rgb = vec3(0.74,0.69,0.6)*(0.85+0.15*hsh(floor(q)))*mix(1.0, 0.7 + 0.3*aaStepF(0.05, q.x)*aaStepF(0.07, q.y), hf);
            if (bF > 0.01) { vec2 uz = vec2(u, v) / 2.0 + seed*5.0; vec4 a = pbrLoA(uz, 3.0), n = pbrLoN(uz, 3.0); // piedra (Poly Haven «Coral Stone Wall»)
              diffuseColor.rgb = mix(diffuseColor.rgb, a.rgb * (0.38 / 0.2189), bF*0.8);
              vec3 bT = normalize(vec3(-vWN.z, 0.0, vWN.x)); vec2 d = n.rg*2.0-1.0; bPN = bT*d.x + vec3(0.0, d.y, 0.0); bPW = bF; bPR = n.b; }
          } else if (zs < 0.4) {
            vec2 q = vec2(u, v)/0.15; vec2 f = fract(q);
            float mo = step(0.5, fract((floor(q.x)+floor(q.y))*0.5));
            vec3 az = mix(vec3(0.93,0.92,0.88), vec3(0.18,0.36,0.62), mo*(0.6+0.4*step(0.3, length(f-0.5))));
            diffuseColor.rgb = mix(diffuseColor.rgb*0.8, mix(vec3(0.75), az, step(0.06,f.x)*step(0.06,f.y)), mix(0.6, 1.0, hf));
            fGlass = 0.25;
          } else if (zs < 0.7) {
            diffuseColor.rgb *= vec3(0.78, 0.76, 0.74);
          }
          diffuseColor.rgb *= 1.0 - 0.25*(1.0-smoothstep(0.0, 0.05, 0.85-v))*step(zs, 0.7); // remate del zócalo
        }
        if (fWin > 0.5) {
          float rr = hsh(vec2(bi, flo)*1.7 + seed*13.1);
          float pers = (kind==3.||kind==5.) ? 0. : step(0.25, rr) * (rr*0.9);
          float local = (v<ground) ? 0.5 : (fv-0.22)/0.58;
          if (kind==10.||kind==8.) local = (fv-0.32)/0.68;
          if (wLocal >= 0.0) local = wLocal;
          if (local > 1.0 - pers && v>=ground) {
            // persiana enrollable
            diffuseColor.rgb = mix(vec3(0.78,0.72,0.6), vec3(0.88,0.86,0.82), seed)*(0.85+0.15*aaStepF(0.5, v*9.0)*hf);
            fWin = 0.;
          } else {
            vec3 inside = mix(vec3(0.08,0.1,0.12), vec3(0.18,0.16,0.14), rr);
            float frm = 0.0, frMet = 0.0; vec3 frC = vec3(0.0);
            // carpintería (fase 3): marco perimetral y montante central de dos hojas; aluminio blanco, lacado o madera según la casa
            if (wU >= 0.0 && hf > 0.01) {
              float W = 2.0*(kind==1. ? 0.36 : 0.44)*0.5*bay, Hh = 0.58*fh, fwM = 0.055, cm = kr(0.,0.,sdI,16.);
              float ex = min(wU, 1.0 - wU)*W, ey = min(local, 1.0 - local)*Hh, em = abs(wU - 0.5)*W;
              float fr = max(max(1.0 - smoothstep(fwM - 0.01, fwM, ex), 1.0 - smoothstep(fwM - 0.01, fwM, ey)), 1.0 - smoothstep(0.03, 0.04, em)) * hf;
              vec3 fc = cm < 0.5 ? vec3(0.9,0.9,0.88) : cm < 0.75 ? vec3(0.33,0.24,0.16) : vec3(0.22,0.23,0.24);
              frm = fr; frC = fc*(0.88 + 0.12*smoothstep(0.0, fwM, ex)); frMet = cm < 0.5 || cm >= 0.75 ? 0.3 : 0.0;
            }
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
            if (frm > 0.5) { diffuseColor.rgb = frC; fGlass = 0.; fMetal = frMet; fEmit = vec3(0.); }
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
        fEmit += diffuseColor.rgb * vec3(1.0,0.72,0.45) * 0.95 * uNight * (1.0 - smoothstep(1.5, 10.0, v)) * pool * (1.0 - fGlass*0.6);
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(mix(0.88, clamp(bPR, 0.45, 1.0), bPW), 0.06, fGlass); roughnessFactor = mix(roughnessFactor, 0.4, fMetal);
      roughnessFactor = mix(roughnessFactor, roughnessFactor*0.4, uWet*float(vWN.y>0.5));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = max(fGlass*0.45, fMetal);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += fEmit;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float k = bPW * (1.0 - fGlass) * (1.0 - fMetal*0.7) * (1.0 - fDoor*0.5);
        if (k > 0.01) { vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz + bPN * 0.7 * k); normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); } }`);
  };
  m.customProgramCacheKey = () => 'bld4-pbr';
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
        // rizado fino (fase 3): siete ondas cortas en direcciones repartidas (ángulo áureo) con la fase deformada por
        // ruido y amplitud que cambia por rachas; sustituye al ruido de valor como pendiente, que dibujaba cuadrículas
        float wq = vnoise(p*0.07 + 5.3)*6.0 + vnoise(p*0.23 - t*0.03)*2.0, gust = 0.45 + 1.1*vnoise(p*0.025 + vec2(t*0.04, -t*0.03));
        vec2 nn = vec2(0.0);
        for (int i = 0; i < 7; i++) { float fi = float(i), a = fi*2.39996 + 0.4; vec2 d = vec2(cos(a), sin(a)); float f = 0.9*pow(1.42, fi);
          float ph = dot(p, d)*f + t*sqrt(9.8*f)*0.85 + wq*(1.0 + 0.37*fi);
          nn += d*cos(ph)*0.055*(i < 4 ? fc : fd); }
        nn *= gust;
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
          // rompiente: series de olas de altura variable a lo largo de la orilla (envolvente lenta), cresta deformada y
          // espuma en encaje de dos escalas que se deshace hacia la orilla; antes era una banda senoidal uniforme
          float grp = smoothstep(0.15, 0.85, 0.5 + 0.5*sin(t*0.29 + dot(p, vec2(0.011, 0.017)) + vnoise(p*0.02)*5.0));
          float crest = 0.5 + 0.5*sin(t*1.6 - sd*1.3 + vnoise(p*0.3)*4.0 + vnoise(p*0.045)*6.0);
          // coordenadas giradas en cada escala: el ruido de valor umbralizado sobre la rejilla del mundo hacía manchas cuadradas
          vec2 pr1 = mat2(0.8, -0.6, 0.6, 0.8)*p, pr2 = mat2(0.39, 0.92, -0.92, 0.39)*p;
          float lace = vnoise(pr1*1.8 + vec2(t*0.4, 0.) + vnoise(pr2*0.5)*1.5)*0.62 + vnoise(pr2*5.1 - vec2(0., t*0.6) + 3.7)*0.38;
          fo = smoothstep(-5.0, -0.5, sd) * mix(0.35, 1.0, grp) * crest;
          fo *= smoothstep(0.62 - crest*0.3, 0.9 - crest*0.25, lace);
          fo *= 1.0 - smoothstep(0.05, 0.35, quay); // en las dársenas no rompe la ola
          // en la roca la ola rompe: espuma más ancha e irregular; junto al muelle solo un chapoteo fino
          if (rocky > 0.01) fo = mix(fo, smoothstep(-7.0, -0.8, sd) * mix(0.3, 1.0, grp) * smoothstep(0.45, 0.8, vnoise(pr1*0.9 + vec2(t*0.6, -t*0.3) + vnoise(pr2*0.31)*2.0)*0.7 + vnoise(pr2*3.3 + t*0.4)*0.3) * (0.6 + 0.4*sin(t*1.1 - sd*0.8 + vnoise(p*0.05)*5.0)), rocky);
          if (quay > 0.01) fo = mix(fo, smoothstep(-1.2, -0.3, sd) * smoothstep(0.55, 0.85, vnoise(pr1*2.4 + vec2(t*0.5, 0.) + vnoise(pr2*0.7)*2.0)*0.65 + vnoise(pr2*6.1 - t*0.3)*0.35) * 0.25, quay);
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
