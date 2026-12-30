// Materiales: suelo pintado por trozos, fachadas procedurales, agua del Mar Menor y del Mediterráneo.
import * as THREE from 'three';
import { G } from './sky.js';
import { uDet, uDetC, DETAIL_GLSL, DETAIL_COLOR_GLSL } from './detail.js';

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
    sh.uniforms.uDet = uDet; sh.uniforms.uDetC = uDetC; sh.uniforms.uMask = m.userData.mask; sh.uniforms.uWet = G.uWet; sh.uniforms.uNight = G.uNight; sh.uniforms.uTime = G.uTime;
    sh.uniforms.uCoast = G.uCoast; sh.uniforms.uCoastO = G.uCoastO; sh.uniforms.uCoastS = G.uCoastS;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos; uniform sampler2D uMask, uCoast; uniform vec2 uCoastO, uCoastS; uniform float uWet,uNight,uTime; ${NOISE} ${DETAIL_GLSL} ${DETAIL_COLOR_GLSL}
      float gAsph; float gWetMix; float gPud; vec2 gRel; float gRo;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 mk = texture2D(uMask, vMapUv).rgb;
      gAsph = mk.r;
      float dn = fbm3(vWPos.xz*0.9);
      float dn2 = vnoise(vWPos.xz*7.0);
      gRel = vec2(0.0); gRo = 0.95;
      diffuseColor.rgb *= 0.92 + dn*0.12;
      // asfalto: árido con relieve, rodadas algo más claras, parches y manchas de aceite
      if (gAsph > 0.02) {
        vec3 as = det2(vWPos.xz/2.5, 0.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.21)));
        // tramos viejos con grietas y bacheo, como en las calles de barrio
        float viejo = smoothstep(0.52, 0.66, vnoise(vWPos.xz*0.037 + 11.0)*0.75 + vnoise(vWPos.xz*0.21)*0.25);
        if (viejo > 0.01) { vec3 a2 = det(vWPos.xz/3.0, 8.0); as = mix(as, vec3(a2.xy*1.2, a2.z*0.96), viejo); }
        vec4 ax = detC(vWPos.xz/2.5, 0.0); gRo = mix(0.95, ax.a, 0.7);
        float patchy = smoothstep(0.6, 0.64, vnoise(floor(vWPos.xz*vec2(0.11, 0.16)) + 4.0)*0.6 + vnoise(vWPos.xz*0.05)*0.5);
        vec3 ac = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333)))*vec3(1.05,1.0,0.93), 0.8)*1.8;   // claridad medida en fotos de la zona
        ac *= mix(1.0, as.z, 0.9) * ax.rgb * (0.93 + 0.14*vnoise(vWPos.xz*0.13 + 9.0)) * (1.0 - patchy*0.1);
        { float gf = 1.0 - smoothstep(0.006, 0.03, length(fwidth(vWPos.xz))); ac *= 1.0 + (vnoise(vWPos.xz*71.0) - 0.5)*0.34*gf + step(0.93, hsh(floor(vWPos.xz*58.0)))*0.55*gf; }   // árido: chinas claras sueltas
        diffuseColor.rgb = mix(diffuseColor.rgb, ac, gAsph); gRel += as.xy*0.8*gAsph;
      }
      // acera: baldosa de 40 cm con juntas (se desvanece a distancia)
      float side = smoothstep(0.3,0.42,mk.b)*(1.0-smoothstep(0.6,0.72,mk.b))*(1.0-gAsph);
      // copas de los árboles y sus sombras: en la ortofoto manchan el suelo de negro; a ras de suelo hay tierra y pasto
      { float lu = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722)), copa = smoothstep(0.085, 0.03, lu)*(1.0 - gAsph)*(1.0 - side)*(1.0 - smoothstep(0.72, 0.8, mk.b))*step(0.4, vWPos.y)*(1.0 - smoothstep(0.4, 1.6, length(fwidth(vWPos.xz))));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.2,0.162,0.105), vec3(0.105,0.122,0.05), smoothstep(0.38, 0.62, fbm3(vWPos.xz*0.12 + 3.0)))*(0.82 + 0.36*dn), copa*0.92); }
      if (side > 0.01) {
        // tres pavimentos: damero claro y tostado de 60 cm (ayuntamiento de San Pedro), losa gris azulada y ocre a rompejunta (plaza de la iglesia) y adoquín rojizo (cine y paseos); en el resto, por barrios
        vec2 gp = vWPos.xz; float zona = hsh(floor(gp/170.0) + 2.0), pav = zona < 0.45 ? 1.0 : zona < 0.75 ? 0.0 : 2.0; vec2 ej = vec2(0.8290, 0.5592);
        if (distance(gp, vec2(5592.0, -14478.0)) < 48.0) pav = 0.0; else if (distance(gp, vec2(5610.0, -14372.0)) < 62.0) pav = 1.0; else if (distance(gp, vec2(5592.0, -14836.0)) < 75.0) { pav = 2.0; ej = vec2(0.927, 0.375); }
        gp -= vec2(5600.0, -14500.0); vec2 r = vec2(dot(gp, ej), dot(gp, vec2(-ej.y, ej.x)));
        vec2 tm = pav < 0.5 ? vec2(0.6) : pav < 1.5 ? vec2(0.6, 0.4) : vec2(0.2, 0.1), b = r/tm; b.x += pav > 0.5 ? 0.5*mod(floor(b.y), 2.0) : 0.0;
        vec2 id = floor(b), f = (fract(b) - 0.5)*tm; float hw = length(fwidth(r)), h = hsh(id + 0.5), h2 = hsh(id.yx + 31.7), lejos = smoothstep(0.2*tm.x, 0.9*tm.x, hw);
        vec2 bor = tm*0.5 - abs(f); float d = min(bor.x, bor.y), jun = (1.0 - smoothstep(0.0015, 0.004 + hw*0.7, d))*(1.0 - lejos);
        vec3 losa, med;
        if (pav < 0.5) { losa = mix(vec3(0.335,0.29,0.25), vec3(0.17,0.128,0.1), mod(id.x + id.y, 2.0)); med = vec3(0.25,0.208,0.174); }
        else if (pav < 1.5) { losa = h < 0.62 ? vec3(0.178,0.186,0.19) : h < 0.82 ? vec3(0.25,0.247,0.235) : vec3(0.262,0.205,0.142); med = vec3(0.206,0.202,0.19); }
        else { losa = mix(vec3(0.255,0.125,0.084), vec3(0.225,0.1,0.07), h); med = vec3(0.24,0.113,0.077); }
        losa = mix(losa*(0.88 + 0.24*h2), med, lejos); vec3 gt = det(r*0.7, 12.0);
        losa *= mix(1.0, gt.z, 0.75)*(0.86 + 0.24*fbm3(vWPos.xz*0.22))*(1.0 - 0.16*smoothstep(0.52, 0.8, fbm3(vWPos.xz*0.9 + 40.0)));   // suciedad y desgaste
        losa = mix(losa, vec3(0.07,0.062,0.053), jun*0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, losa, side*0.94); gRo = mix(gRo, pav < 1.5 ? 0.74 : 0.88, side);
        vec2 bis = -sign(f)*vec2(step(bor.x, bor.y), step(bor.y, bor.x))*(1.0 - smoothstep(0.002, 0.008, d))*(1.0 - lejos)*0.25; bis = ej*bis.x + vec2(-ej.y, ej.x)*bis.y;
        gRel += (gt.xy*0.4 - bis + (vec2(h, h2) - 0.5)*0.02*(1.0 - lejos))*side; }
      // sombras azuladas y suelos grises de la ortofoto: a ras de suelo es tierra apisonada y polvo, no una lámina de agua
      { float lu = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722)), az = smoothstep(-0.02, 0.012, diffuseColor.b - diffuseColor.r*0.93)*(1.0 - gAsph)*(1.0 - side)*(1.0 - smoothstep(0.72, 0.8, mk.b))*step(0.4, vWPos.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(lu), vec3(0.185), 0.45)*mix(vec3(1.2,1.0,0.76), vec3(1.09,1.0,0.87), smoothstep(0.4, 0.62, fbm3(vWPos.xz*0.09 + 21.0))), az); }
      // detalle de suelo sin asfaltar: matas de monte bajo y piedras sobre la ortofoto (que a ras de suelo es borrosa)
      float soil = (1.0 - gAsph) * (1.0 - side) * smoothstep(0.02, 0.1, diffuseColor.r - diffuseColor.b) * step(0.4, vWPos.y);
      if (soil > 0.01) {
        vec2 sq = vWPos.xz; float sfw = length(fwidth(sq));
        float near = 1.0 - smoothstep(0.08, 0.5, sfw);
        vec3 td = det2(sq/3.0, 4.0, smoothstep(0.35, 0.65, vnoise(sq*0.17)));
        // tierra seca con piedras y corros de pasto agostado (materiales escaneados)
        float pasto = smoothstep(0.42, 0.62, fbm3(sq*0.16 + 5.0)); vec3 t2 = det2(sq/2.0, 13.0, smoothstep(0.35, 0.65, vnoise(sq*0.23))); vec4 c1 = detC(sq/3.0, 4.0), c2 = detC(sq/2.0, 13.0);
        td = mix(td, t2, pasto); gRo = mix(c1.a*0.4 + 0.55, c2.a, pasto);
        diffuseColor.rgb *= mix(vec3(1.0), td.z*mix(c1.rgb, c2.rgb, pasto), soil*0.9); gRel += td.xy*0.9*soil;
        float scrub = smoothstep(0.55, 0.72, vnoise(sq*0.55)*0.7 + dn*0.3) * smoothstep(0.35, 0.6, dn2);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.55,0.62,0.45), scrub*soil*0.75);
        if (near > 0.01) {
          diffuseColor.rgb *= 1.0 + (vnoise(sq*2.1) - 0.5)*0.22*soil*near;
        }
      }
      // playa: arena clara con ondas y pisadas
      float arena = smoothstep(0.75, 0.9, mk.b)*(1.0 - gAsph);
      if (arena > 0.01) { vec3 sd = det2(vWPos.xz/1.8, 10.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.3))); float l0 = dot(diffuseColor.rgb, vec3(0.3,0.6,0.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(0.62,0.51,0.36)*(0.75 + l0*0.6), 0.7)*(0.9 + 0.2*vnoise(vWPos.xz*1.7))*sd.z*detC(vWPos.xz/1.8, 10.0).rgb, arena); gRo = mix(gRo, 0.98, arena);
        gRel = mix(gRel, sd.xy*1.3 + (vec2(vnoise(vWPos.xz*3.1), vnoise(vWPos.xz*3.1 + 40.)) - 0.5)*0.35, arena); }
      // césped y matorral verde: tono real, briznas y calvas
      float verde = smoothstep(0.012, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b))*(1.0 - gAsph)*(1.0 - side);
      if (verde > 0.01) { vec3 vd = det2(vWPos.xz/2.2, 11.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.31))); float l1 = dot(diffuseColor.rgb, vec3(0.3,0.6,0.1));
        float br = vnoise(vWPos.xz*vec2(23., 61.))*0.5 + vnoise(vWPos.zx*vec2(29., 71.))*0.5; br = mix(0.5, br, 1.0 - smoothstep(0.01, 0.06, length(fwidth(vWPos.xz))));
        vec3 gc = mix(vec3(0.075,0.088,0.036), vec3(0.17,0.145,0.075), smoothstep(0.35, 0.7, fbm3(vWPos.xz*0.23)))*(0.6 + 1.1*br)*(0.65 + min(l1, 0.5)*1.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, gc*vd.z*mix(vec3(1.0), detC(vWPos.xz/2.2, 11.0).rgb, 0.6), verde); gRel += vd.xy*0.8*verde; }
      float gris = (1.0 - verde)*(1.0 - gAsph)*(1.0 - side)*(1.0 - soil)*(1.0 - arena)*step(0.4, vWPos.y);
      if (gris > 0.01) { vec3 hd = det2(vWPos.xz*0.25, 2.0, smoothstep(0.35, 0.65, vnoise(vWPos.xz*0.19))), g2 = det(vWPos.xz/2.5, 0.0);
        diffuseColor.rgb *= mix(1.0, mix(1.0, hd.z, 0.45)*mix(1.0, g2.z, 0.6), gris); gRel += (hd.xy*0.7 + g2.xy*0.4)*gris; }
      // la ortofoto quema los descampados claros: ningún suelo seco refleja más de un tercio de la luz
      { float lu = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722)), cl = (1.0 - gAsph)*(1.0 - arena); diffuseColor.rgb *= mix(1.0, min(1.0, (0.2 + 0.13*(1.0 - exp(-max(lu - 0.2, 0.0)*4.0)))/max(lu, 0.001)), cl*step(0.2, lu)); }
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
      roughnessFactor = gRo;
      roughnessFactor = mix(roughnessFactor, 0.6, smoothstep(0.4, -0.1, vWPos.y)); // orilla mojada
      roughnessFactor = mix(roughnessFactor, mix(0.5, 0.08, gAsph*smoothstep(0.5,0.72,fbm3(vWPos.xz*0.12+3.))), gWetMix);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0,0.66,0.34)*mk.g*mk.g*uNight*1.5;`);
  };
  m.customProgramCacheKey = () => 'ground15';
  return m;
}

// ---------------------------------------------------------------- edificios: gramática de fachadas y tejados en fachadas.js
export { buildingMaterial } from './fachadas.js';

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
