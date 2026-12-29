// Cielo, sol, luna, estrellas, nubes, niebla, lluvia y ciclo de día y noche.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const G = {            // uniformes compartidos por todos los materiales del juego
  uTime: { value: 0 },
  uNight: { value: 0 },       // 0 de día, 1 de noche cerrada: enciende farolas y ventanas
  uWet: { value: 0 },         // 0 seco, 1 empapado
  uRain: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uZenith: { value: new THREE.Color(0.2, 0.4, 0.8) },
  uHorizon: { value: new THREE.Color(0.7, 0.8, 0.9) },
  uCamPos: { value: new THREE.Vector3() },
  uCoast: { value: null }, uCoastO: { value: new THREE.Vector2() }, uCoastS: { value: new THREE.Vector2(1, 1) }, // costa (ver World.buildWater)
};

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = x => Math.min(1, Math.max(0, x));

export class SkySystem {
  constructor(renderer, scene) {
    this.renderer = renderer; this.scene = scene;
    this.hour = 18.6; this.weather = 'clear'; this.timeSpeed = 0; // horas de juego por segundo real
    this.cloudCover = 0.25; this.targetCover = 0.25; this.rainTarget = 0;

    this.sky = new Sky(); this.sky.geometry.dispose(); this.sky.geometry = new THREE.SphereGeometry(0.5, 32, 20); // en cubo, sus caras enormes se interpolaban mal al mirar hacia arriba
    this.sky.scale.setScalar(20000); this.sky.frustumCulled = false; this.sky.renderOrder = -3;
    const u = this.sky.material.uniforms;
    // ganancia del cielo: el modelo de Preetham sale muy brillante para la exposición del resto de la escena
    u.skyGain = { value: 0.6 };
    this.sky.material.fragmentShader = this.sky.material.fragmentShader
      .replace('uniform float mieDirectionalG;', 'uniform float mieDirectionalG;\nuniform float skyGain;')
      .replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( max(mix(vec3(dot(retColor, vec3(0.2126,0.7152,0.0722))), retColor, 1.35), 0.0) * skyGain, 1.0 );');
    u.turbidity.value = 4; u.rayleigh.value = 1.4; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.86;
    scene.add(this.sky);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -120; sc.right = 120; sc.top = 120; sc.bottom = -120; sc.near = 1; sc.far = 900;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6b5a40, 0.9); scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0xc8d6e0, 0.00028);

    // calima del horizonte: funde el cielo con la niebla del suelo y del mar
    this.haze = new THREE.Mesh(new THREE.SphereGeometry(13000, 48, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { uCol: { value: new THREE.Color() }, uAmt: { value: 1 } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vD; uniform vec3 uCol; uniform float uAmt; void main(){ float a = 1.0 - smoothstep(-0.02, 0.16*uAmt+0.04, vD.y); gl_FragColor = vec4(uCol, a); }`,
    }));
    this.haze.frustumCulled = false; this.haze.renderOrder = -2; scene.add(this.haze);
    // estrellas
    const sg = new THREE.BufferGeometry(); const sp = [];
    const rnd = mulberry(11);
    for (let i = 0; i < 2500; i++) {
      const t = rnd() * Math.PI * 2, y = rnd() * 0.95 + 0.05, r = Math.sqrt(1 - y * y);
      sp.push(Math.cos(t) * r * 15000, y * 15000, Math.sin(t) * r * 15000);
    }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false; scene.add(this.stars);
    // luna
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1e6, fog: false }));
    scene.add(this.moon);

    // capa de nubes procedural
    this.clouds = new THREE.Mesh(new THREE.SphereGeometry(16000, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { uTime: G.uTime, uCover: { value: 0.3 }, uSunDir: G.uSunDir, uSunColor: G.uSunColor, uNight: G.uNight, uDark: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `
        varying vec3 vDir; uniform float uTime,uCover,uNight,uDark; uniform vec3 uSunDir,uSunColor;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
        float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }
        void main(){
          if(vDir.y<0.01) discard;
          vec2 p = vDir.xz/(vDir.y+0.08)*1.6 + vec2(uTime*0.004, uTime*0.0015);
          float f = fbm(p);
          float c = smoothstep(mix(0.66,0.02,uCover), mix(0.82,0.3,uCover), f);
          float fade = smoothstep(0.01,0.18,vDir.y);
          float lit = clamp(dot(normalize(vDir), uSunDir)*0.5+0.5,0.,1.);
          vec3 base = mix(vec3(1.0), vec3(0.42,0.45,0.5), uDark);
          vec3 col = base*mix(vec3(0.75,0.78,0.85), uSunColor*1.1+0.15, lit*(1.-uDark*0.7));
          col = mix(col, vec3(0.016,0.02,0.032), uNight);
          col *= 1.0 - (f-0.5)*0.35*(1.-uDark);
          gl_FragColor = vec4(col, c*fade*0.95);
        }`,
    }));
    this.clouds.frustumCulled = false; this.clouds.renderOrder = -1; scene.add(this.clouds);

    // lluvia
    const N = 14000, rg = new THREE.BufferGeometry(), rp = new Float32Array(N * 2 * 3), rs = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = rnd() * 80 - 40, y = rnd() * 40, z = rnd() * 80 - 40;
      rp.set([x, y, z, x, y, z], i * 6); rs[i * 2] = 0; rs[i * 2 + 1] = 1;
    }
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('aEnd', new THREE.BufferAttribute(rs, 1));
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: G.uTime, uRain: G.uRain, uCenter: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() } },
      vertexShader: `attribute float aEnd; uniform float uTime,uRain; uniform vec3 uCenter,uVel; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y - uTime*22.0, 40.0);
          vec3 w = vec3(mod(p.x - uCenter.x + 40.0, 80.0) - 40.0, p.y - 8.0, mod(p.z - uCenter.z + 40.0, 80.0) - 40.0) + vec3(uCenter.x, uCenter.y, uCenter.z);
          w += aEnd * (vec3(0.0,-0.55,0.0) - uVel*0.025);
          vA = step(fract(position.x*13.1), uRain);
          gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float vA; void main(){ if(vA<0.5) discard; gl_FragColor = vec4(0.72,0.76,0.82,0.22); }`,
    }));
    this.rain.frustumCulled = false; scene.add(this.rain);

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    // cielo simplificado para la iluminación ambiental (sin el disco solar, que saturaría los reflejos)
    this.envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uZ: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uG: { value: new THREE.Color() }, uS: { value: new THREE.Color() }, uD: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vD; uniform vec3 uZ,uH,uG,uS,uD;
        void main(){ vec3 d = normalize(vD);
          vec3 c = d.y > 0. ? mix(uH, uZ, pow(d.y, 0.55)) : mix(uH*0.6, uG, smoothstep(0.,0.25,-d.y));
          c += uS * (pow(max(dot(d,uD),0.), 48.)*1.4 + pow(max(dot(d,uD),0.), 4.)*0.25);
          gl_FragColor = vec4(c,1.); }`,
    });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), this.envMat));
    this.lastEnv = -99; this.envRT = null;
  }

  setWeather(w) {
    this.weather = w;
    this.targetCover = { clear: 0.22, cloudy: 0.72, rain: 0.95 }[w];
    this.rainTarget = w === 'rain' ? 1 : 0;
  }

  update(dt, camPos, carVel) {
    this.hour = (this.hour + dt * this.timeSpeed) % 24;
    G.uTime.value += dt;
    this.cloudCover = lerp(this.cloudCover, this.targetCover, clamp01(dt * 0.3));
    G.uRain.value = lerp(G.uRain.value, this.rainTarget, clamp01(dt * 0.25));
    G.uWet.value = clamp01(G.uWet.value + (this.rainTarget > 0 ? dt * 0.05 : -dt * 0.008));
    const dark = clamp01((this.cloudCover - 0.45) / 0.5);

    // posición del sol (latitud ~37,7º N, solsticio de verano aproximado)
    const ha = (this.hour - 12.8) / 24 * Math.PI * 2;
    const lat = 37.7 * Math.PI / 180, decl = 15 * Math.PI / 180;
    const alt = Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha));
    const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
    const sd = new THREE.Vector3(-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt)); // x este, z sur (acimut desde el sur, positivo al oeste)
    G.uSunDir.value.copy(sd);
    const elev = sd.y;
    const night = clamp01((-elev + 0.02) / 0.16);
    G.uNight.value = night;

    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(sd).multiplyScalar(1000);
    u.turbidity.value = lerp(2.4, 12, dark); u.rayleigh.value = lerp(2.2, 0.6, dark) * (1 - night * 0.6);
    this.sky.material.uniforms.mieCoefficient.value = lerp(0.004, 0.02, dark);
    this.sky.visible = night < 0.999;
    this.clouds.material.uniforms.uCover.value = this.cloudCover;
    this.clouds.material.uniforms.uDark.value = dark;

    const warm = clamp01(1 - elev / 0.35);
    const sunCol = new THREE.Color().setRGB(1, lerp(0.97, 0.62, warm), lerp(0.92, 0.38, warm));
    G.uSunColor.value.copy(sunCol);
    const day = clamp01(elev / 0.12 + 0.15);
    this.sun.color.copy(sunCol);
    this.sun.intensity = day * lerp(3.9, 0.3, dark);
    const moonUp = night > 0;
    const md = new THREE.Vector3(-sd.x * 0.8 + 0.2, Math.abs(sd.y) * 0.9 + 0.25, -sd.z).normalize();
    this.moon.position.copy(camPos).addScaledVector(md, 12000);
    this.moon.visible = night > 0.1;
    const ldir = elev > -0.03 ? sd : md;
    this.sun.position.copy(camPos).addScaledVector(ldir, 400);
    this.sun.target.position.copy(camPos);
    if (elev <= -0.03) { this.sun.color.setRGB(0.74, 0.8, 0.95); this.sun.intensity = 0.55 * (1 - dark * 0.7); }

    const sky = new THREE.Color().setRGB(lerp(0.88, 0.1, night), lerp(0.93, 0.098, night), lerp(1.0, 0.11, night));
    const ground = new THREE.Color().setRGB(lerp(0.56, 0.06, night), lerp(0.5, 0.055, night), lerp(0.42, 0.06, night));
    this.hemi.color.copy(sky).lerp(new THREE.Color(0.6, 0.63, 0.68), dark * (1 - night));
    this.hemi.groundColor.copy(ground);
    this.hemi.intensity = lerp(1.35, 0.95, night) * lerp(1, 1.25, dark);

    const hz = new THREE.Color().setRGB(lerp(0.78, 0.05, night), lerp(0.84, 0.07, night), lerp(0.92, 0.13, night));
    hz.lerp(new THREE.Color(0.98, 0.62, 0.42), warm * (1 - night) * 0.55 * (1 - dark));
    hz.lerp(new THREE.Color(0.62, 0.66, 0.7).multiplyScalar(1 - night * 0.85), dark);
    this.scene.fog.color.copy(hz);
    this.scene.fog.density = lerp(0.00042, 0.0011, dark * 0.6 + G.uRain.value * 0.4) * (1 - night * 0.3);
    G.uHorizon.value.copy(hz);
    G.uZenith.value.setRGB(lerp(0.18, 0.01, night), lerp(0.38, 0.02, night), lerp(0.78, 0.06, night)).lerp(new THREE.Color(0.45, 0.48, 0.52).multiplyScalar(1 - night * 0.85), dark);
    this.renderer.toneMappingExposure = lerp(0.87, 1.35, night) * lerp(1, 1.12, dark * (1 - night));

    this.haze.material.uniforms.uCol.value.copy(hz); this.haze.material.uniforms.uAmt.value = 0.5 + dark + G.uRain.value; this.haze.position.copy(camPos);
    this.stars.material.opacity = night * (1 - dark);
    this.stars.position.copy(camPos);
    this.clouds.position.set(camPos.x, 0, camPos.z);
    this.sky.position.copy(camPos);
    this.rain.visible = G.uRain.value > 0.02;
    this.rain.material.uniforms.uCenter.value.copy(camPos);
    if (carVel) this.rain.material.uniforms.uVel.value.copy(carVel);
    G.uCamPos.value.copy(camPos);

    // entorno para reflejos: se regenera cuando cambia la luz de forma apreciable
    const sig = Math.round(this.hour * 12) + Math.round(this.cloudCover * 10) * 1000;
    if (sig !== this.lastEnv) {
      this.lastEnv = sig;
      const eu = this.envMat.uniforms;
      eu.uZ.value.copy(G.uZenith.value).lerp(new THREE.Color(0.66, 0.74, 0.86), 0.7 * (1 - night) * (1 - dark)); eu.uH.value.copy(G.uHorizon.value);
      if (night > 0) { eu.uZ.value.lerp(new THREE.Color(0.035, 0.04, 0.055), night); eu.uH.value.lerp(new THREE.Color(0.1, 0.09, 0.085), night); }
      eu.uG.value.setRGB(0.42, 0.38, 0.32).multiplyScalar(day * 0.8 + 0.04);
      eu.uS.value.copy(sunCol).multiplyScalar(day * (1 - dark * 0.8)); eu.uD.value.copy(sd);
      const old = this.envRT;
      this.envRT = this.pmrem.fromScene(this.envScene, 0.02);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = lerp(0.5, 0.5, night) * lerp(1, 1.4, dark);
      old?.dispose();
    }
    return { night, dark, elev };
  }
}

export function mulberry(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
