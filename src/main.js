// Mar Menor Driver — arranque, bucle de juego, cámara, entrada y menús.
// Código MIT. Datos © OpenStreetMap contributors (ODbL 1.0).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { loadWorld, CHUNK } from './data.js';
import { SkySystem, G } from './sky.js';
import { World, pointInPoly, segDist } from './world.js';
import { CARS, Vehicle } from './car.js';
import { collideCar } from './collide.js';
import { Walker } from './onfoot.js';
import { Wanted } from './wanted.js';
import { takeParked } from './parked.js';
import { KINDS as FK } from './fleet.js';
import { Debris } from './debris.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

// Salida final en un solo pase: [oclusión ambiental] + tonemapping y sRGB (como OutputPass) + gradación de color
// (contraste, saturación, sombras frías y luces cálidas, viñeta y algo de grano contra el bandeado)
class FinalPass extends OutputPass {
  constructor(withAO) {
    super();
    Object.assign(this.uniforms, { tAO: { value: null }, uAO: { value: 0 }, uSat: { value: 1.04 }, uCon: { value: 1.04 }, uTone: { value: 1 }, uVig: { value: 0.28 } });
    let fs = this.material.fragmentShader;
    fs = fs.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, tAO; uniform float uAO, uSat, uCon, uTone, uVig;');
    fs = fs.replace('gl_FragColor = texture2D( tDiffuse, vUv );', `gl_FragColor = texture2D( tDiffuse, vUv );
      ${withAO ? `gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 48.0); if (!(gl_FragColor.r == gl_FragColor.r && gl_FragColor.g == gl_FragColor.g && gl_FragColor.b == gl_FragColor.b)) gl_FragColor.rgb = vec3(0.0); // GLSL ES 1.0: sin isnan()
      if (uAO > 0.0) gl_FragColor.rgb *= mix(1.0, texture2D(tAO, vUv).r, uAO);` : ''}`);
    const i = fs.lastIndexOf('}');
    fs = fs.slice(0, i) + `
      { vec3 c = gl_FragColor.rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uSat);
        c = (c - 0.5) * uCon + 0.5;
        c += vec3(0.018, 0.008, -0.012) * smoothstep(0.45, 1.0, l) * uTone; // luces algo cálidas (ya no se enfrían las sombras: las volvía azules)
        vec2 d = vUv - 0.5; c *= 1.0 - uVig * dot(d, d) * 1.7;
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }
}`;
    this.material.fragmentShader = fs; this.material.needsUpdate = true;
  }
}
// GTAO con normales reconstruidas de la profundidad (sin segundo pase de geometría), a la resolución indicada
class AOPass extends GTAOPass {
  constructor(scene, camera, w, h, scale) {
    super(scene, camera, w, h);
    this.scaleF = scale; this.output = GTAOPass.OUTPUT.Off; this.needsSwap = false;
    this.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.4, thickness: 2.5, distanceFallOff: 1.0, scale: 1.15, samples: 10, screenSpaceRadius: false });
    this.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 10 });
    this._dt = null;
  }
  setSize(w, h) { super.setSize(Math.max(1, Math.round(w * this.scaleF)), Math.max(1, Math.round(h * this.scaleF))); }
  render(renderer, writeBuffer, readBuffer, dt, mask) {
    const d = readBuffer.depthTexture;
    if (d && d !== this._dt) {
      this._dt = d;
      if (this.depthTexture !== d) { this.normalTexture = undefined; this.depthTexture = d; }
      this.gtaoMaterial.defines.NORMAL_VECTOR_TYPE = 0; this.pdMaterial.defines.NORMAL_VECTOR_TYPE = 0;
      this.gtaoMaterial.defines.DEPTH_SWIZZLING = 'x'; this.pdMaterial.defines.DEPTH_SWIZZLING = 'x';
      this.gtaoMaterial.uniforms.tDepth.value = d; this.pdMaterial.uniforms.tDepth.value = d;
      this.gtaoMaterial.uniforms.tNormal.value = null; this.pdMaterial.uniforms.tNormal.value = null;
      this.gtaoMaterial.needsUpdate = true; this.pdMaterial.needsUpdate = true;
    }
    this._renderGBuffer = false;
    super.render(renderer, writeBuffer, readBuffer, dt, mask);
  }
}
import { RoadGraph, Signals, Traffic } from './traffic.js';
import { People } from './people.js';
import { Audio } from './audio.js';
import { HUD } from './hud.js';
import { missionCatalog, MissionRunner } from './missions.js';
import { loadPBR } from './pbr.js';
import { loadKit } from './kit.js';
import { loadFleetGltf } from './fleet.js';
import { loadVeg, VEG } from './vegkit.js';
import { loadSignFonts } from './signage.js';
import { WaterReflection, REFL_LAYER } from './waterrefl.js';
import { Radio } from './radio.js';

const $ = (id) => document.getElementById(id);
const QUALITY = {
  baja: { pr: 0.7, msaa: 0, shadows: 0, bloom: false, radius: 3, near: 560, mid: 1050, far: 1450, texNear: 384, traffic: 45, people: 80, parkDist: 160, ao: 0, reflect: 0, farBuildings: false, wrefl: 0, kitR: 0, scatterR: 0, pbr: 512 },
  media: { pr: 1, msaa: 2, shadows: 1024, bloom: true, radius: 4, near: 760, mid: 1500, far: 2050, texNear: 768, traffic: 90, people: 170, parkDist: 280, ao: 0.5, reflect: 128, farBuildings: true, wrefl: 0.35, wreflEvery: 1, kitR: 200, scatterR: 220, pbr: 1024 },
  equilibrada: { pr: 1, msaa: 0, shadows: 1024, bloom: false, radius: 4, near: 520, mid: 1200, far: 2050, texNear: 640, traffic: 55, people: 90, parkDist: 140, ao: 0.33, reflect: 0, shadowR: 75, roofDist: 160, farBuildings: true, wrefl: 0.25, wreflEvery: 2, shadowEvery: 2, pxBudget: 1.45e6, kitR: 100, scatterR: 130, pbr: 1024 },
  alta: { pr: 1.5, msaa: 4, shadows: 2048, bloom: true, radius: 6, near: 960, mid: 2050, far: 3000, texNear: 1024, traffic: 140, people: 260, parkDist: 450, ao: 0.75, reflect: 256, farBuildings: true, wrefl: 0.5, wreflEvery: 1, kitR: 260, scatterR: 300, pbr: 1024 },
};

class Game {
  constructor() {
    this.settings = loadSettings();
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    // calidad automática: en gráficas integradas, sin bloom ni MSAA y algo menos de gente y coches aparcados
    let qn = this.settings.quality;
    // tras pérdidas repetidas del contexto en esta sesión: un nivel menos SOLO para esta pestaña (sessionStorage); la
    // preferencia guardada del usuario no se toca
    let sessQ = null; try { sessQ = sessionStorage.getItem('mmd-sessq'); } catch { }
    if (sessQ && QUALITY[sessQ]) qn = sessQ;
    // banco de pruebas (docs/BENCHMARK.md): «?bench&q=equilibrada» fija el perfil solo para esta carga, sin guardarlo
    const UP = new URLSearchParams(location.search);
    if (UP.has('bench') && QUALITY[UP.get('q')]) qn = UP.get('q');
    if (!QUALITY[qn]) {
      let gpu = '';
      try { const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''; } catch { }
      qn = /Intel|UHD|Iris|Mali|Adreno|PowerVR|Apple GPU|SwiftShader/i.test(gpu) || matchMedia('(pointer: coarse)').matches ? 'equilibrada' : 'media';
    }
    this.q = QUALITY[qn]; this.qName = qn;
    // si la gráfica se reinicia (memoria agotada, controlador colgado) se recarga sola y se sigue donde se estaba (abajo)
    // fase 3: con la pestaña oculta (o recién vuelta a primer plano) el navegador puede retirar el contexto de una pestaña
    // en segundo plano sin que la gráfica falle: entonces no se baja la calidad. Cada pérdida queda registrada en
    // localStorage («mmd-gllog», las 10 últimas) con el estado del juego para poder diagnosticarla.
    let lastHidden = document.visibilityState === 'hidden' ? performance.now() : -1e9;
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') lastHidden = performance.now(); });
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); this._wasPlaying = this.state === 'play';
      const bg = document.visibilityState === 'hidden' || performance.now() - lastHidden < 5000;
      try {
        const log = JSON.parse(localStorage.getItem('mmd-gllog') || '[]'), mi = this.renderer.info.memory, p = this.player?.pos;
        log.push({ t: new Date().toISOString(), vis: document.visibilityState, bg, q: this.qName, state: this.state, up: Math.round(performance.now() / 1000),
          heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, tex: mi.textures, geo: mi.geometries,
          pos: p ? [Math.round(p.x), Math.round(p.z)] : null, chunks: this.world?.chunks?.size ?? null, pend: this.world?.pending ?? null });
        localStorage.setItem('mmd-gllog', JSON.stringify(log.slice(-10)));
      } catch { }
      // recuperación (fase 3, cierre): no se cambia la calidad guardada. Se guarda dónde estaba el jugador en la sesión
      // de la pestaña y se recarga sola (en primer plano al momento; en segundo plano, al volver a ella). Las texturas
      // PBR no conservan su copia en memoria tras subirlas (pbr.js), así que reconstruir el contexto en caliente
      // dejaría materiales sin textura: la recarga es lo fiable. Si en esta sesión ya hubo otra pérdida, la recarga
      // usa un nivel menos solo para esta pestaña y lo dice.
      this.state = 'paused';
      let n = 0; try { n = +(sessionStorage.getItem('mmd-glloss') || 0) + 1; sessionStorage.setItem('mmd-glloss', String(n)); } catch { }
      const order = ['alta', 'media', 'equilibrada', 'baja'], k = Math.max(0, order.indexOf(this.qName));
      // freno anti-bucle (cierre de la fase 3): pérdidas en primer plano de los últimos 5 minutos de esta pestaña. Con 3 o
      // más ya no se recarga sola: se ofrece recargar en «baja» solo para la pestaña o recargar tal cual, y el registro
      // queda en «mmd-gllog» para diagnosticar. Las pérdidas con la pestaña en segundo plano no cuentan para el freno.
      let recent = [];
      try { recent = JSON.parse(sessionStorage.getItem('mmd-glrecent') || '[]').filter((t) => Date.now() - t < 5 * 60 * 1000); if (!bg) recent.push(Date.now()); sessionStorage.setItem('mmd-glrecent', JSON.stringify(recent)); } catch { }
      const stuck = recent.length >= 3;
      try {
        const p = this.player?.pos;
        sessionStorage.setItem('mmd-resume', JSON.stringify({ t: Date.now(), x: p?.x, z: p?.z, h: this.player?.heading, hour: this.sky?.hour, play: this.state === 'play' || this._wasPlaying }));
        if (!bg && n >= 2 && k < 3) sessionStorage.setItem('mmd-sessq', order[k + 1]);
        const log = JSON.parse(localStorage.getItem('mmd-gllog') || '[]'); if (log.length) { Object.assign(log[log.length - 1], { n, recent: recent.length, action: stuck ? 'freno: sin recarga automática' : bg ? 'recarga al volver' : 'recarga' }); localStorage.setItem('mmd-gllog', JSON.stringify(log)); }
      } catch { }
      const note = document.createElement('div'); note.className = 'glnote';
      note.style.cssText = 'position:fixed;inset:auto 0 40% 0;margin:auto;max-width:540px;padding:16px 20px;background:#0d1b26ee;color:#fff;font:600 16px system-ui;border-radius:10px;text-align:center;z-index:99';
      if (stuck) {
        note.innerHTML = 'La tarjeta gráfica se ha reiniciado ' + recent.length + ' veces en pocos minutos. Para no entrar en un bucle, no recargo sola.<br><span style="font-weight:400;font-size:14px">Tu ajuste guardado no cambia. Si se repite, cierra otras pestañas o programas que usen la gráfica.</span><div style="margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"></div>';
        const bar = note.querySelector('div'), btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'font:600 15px system-ui;padding:8px 14px;border:0;border-radius:6px;background:#2d6fb0;color:#fff;cursor:pointer'; b.onclick = f; bar.appendChild(b); };
        btn('Recargar en calidad baja (solo esta pestaña)', () => { try { sessionStorage.setItem('mmd-sessq', 'baja'); sessionStorage.setItem('mmd-glrecent', '[]'); } catch { } location.reload(); });
        btn('Recargar igual', () => { try { sessionStorage.setItem('mmd-glrecent', '[]'); } catch { } location.reload(); });
        document.body.appendChild(note);
        // sin contexto no se dibuja nada: se para el bucle para no compilar sombreadores sobre un contexto perdido
        this.renderer.setAnimationLoop(null);
        return;
      }
      note.textContent = bg ? 'El navegador ha liberado la tarjeta gráfica con la pestaña en segundo plano. Al volver se recargará y seguirás donde estabas (la calidad no cambia).'
        : n >= 2 ? 'La tarjeta gráfica se ha reiniciado otra vez. Recargo con la calidad «' + order[Math.min(3, k + 1)] + '» solo en esta pestaña; tu ajuste guardado no cambia.'
        : 'La tarjeta gráfica se ha reiniciado. Recargo y sigues donde estabas (la calidad no cambia).';
      document.body.appendChild(note);
      const go = () => setTimeout(() => location.reload(), 1200);
      if (document.visibilityState === 'visible') go();
      else document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') go(); }, { once: true });
    });
    r.setPixelRatio(Math.min(devicePixelRatio, this.q.pr) * this.dynScale());
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; // fase 3: Khronos PBR Neutral (ACES saturaba y quemaba el cielo; AgX lavaba)
    r.shadowMap.enabled = this.q.shadows > 0; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    $('app').prepend(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 26000);
    this.sky = new SkySystem(r, this.scene);
    for (const o of [this.sky.sky, this.sky.haze, this.sky.clouds]) { o.layers.enable(1); o.layers.enable(REFL_LAYER); } // visibles en los reflejos del coche y del agua
    this.sky.sun.shadow.mapSize.set(this.q.shadows || 512, this.q.shadows || 512);
    { const R = this.q.shadowR || 110, sc = this.sky.sun.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.updateProjectionMatrix(); }
    this.sky.sun.castShadow = this.q.shadows > 0;
    this.sky.timeSpeed = this.settings.cycle ? 1 / 60 : 0;
    this.audio = new Audio(); this.audio.setVolume(this.settings.volume);
    this.keys = new Set(); this.input = { steer: 0, throttle: 0, brake: 0, handbrake: false };
    this.camMode = 0; this.state = 'loading';
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3(); this.shake = 0;
    this.sirenLevel = 0; this.dyn = 1; this.fpsAcc = 0; this.fpsN = 0;
    addEventListener('resize', () => this.resize());
    this.bindInput();
  }
  dynScale() { return this.dyn || 1; }

  async load() {
    const bar = $('loadbar'), lab = $('loadlabel');
    const base = new URL('.', location.href).href;
    loadSignFonts(base);
    // materiales PBR (fase 3) en paralelo con el mapa; si fallan, el juego sigue con los procedurales
    const pbrP = this.q.pbr ? loadPBR(this.q.pbr, base, this.renderer).catch(e => { console.warn('Materiales PBR no disponibles:', e?.message || e); return 0; }) : Promise.resolve(0);
    const fleetP = this.q.pbr ? loadFleetGltf(base).catch(e => console.warn('Coches glTF del tráfico no disponibles:', e?.message || e)) : Promise.resolve();
    const vegP = this.q.pbr ? loadVeg(base).catch(e => console.warn('Vegetación glTF no disponible:', e?.message || e)) : Promise.resolve();
    const kitP = this.q.pbr ? loadKit(base).catch(e => { console.warn('Mobiliario glTF no disponible:', e?.message || e); return 0; }) : Promise.resolve(0);
    this.d = await loadWorld(base, (f) => { bar.style.width = `${Math.round(f * 80)}%`; lab.textContent = `Descargando el mapa abierto de la comarca… ${Math.round(f * 100)} %`; });
    this.pbrBytes = await pbrP; this.kitBytes = await kitP; await fleetP;
    await vegP;
    await loadSignFonts(base);
    lab.textContent = 'Levantando calles y edificios…'; bar.style.width = '84%';
    await frame();
    this.world = new World(this.d, this.scene, this.renderer, this.q);
    if (VEG.ready) this.world.scatter?.useVeg(VEG);
    this.graph = new RoadGraph(this.d);
    lab.textContent = 'Encendiendo semáforos y poniendo gente en la calle…'; bar.style.width = '90%';
    await frame();
    this.signals = new Signals(this.graph, this.scene, this.world);
    this.traffic = new Traffic(this.graph, this.world, this.scene, this.signals, this.q.traffic);
    this.traffic.fleet.camera = this.camera; // descarte por vista y modelo ligero a distancia
    this.people = new People(this.world, this.graph, this.scene, this.q.people);
    this.debris = new Debris(this.scene, this.world);
    this.hud = new HUD(this);
    this.missions = new MissionRunner(this);
    // fase 4: el jugador puede bajarse del coche (E) y andar (onfoot.js)
    this.walker = new Walker(this); this.footUI(); this.leftCars = [];
    this.radio = new Radio(this.audio); this.radio.onSong = (txt) => this.hud.toast(txt, 2.6, true); this.radioUI();
    this.wanted = new Wanted(this);   // fase 5: la policía reacciona a los delitos fuera de las misiones
    this.catalog = missionCatalog(this.d);
    this.setupReflections();
    if (this.q.wrefl) {
      this.wrefl = new WaterReflection(this.renderer, this.q.wrefl);
      const wm = this.world.waterMat.uniforms; wm.uRefl.value = this.wrefl.rt.texture; this.wrefl.texU = wm.uRefl; wm.uReflMat.value = this.wrefl.texMat; wm.uReflOn = this.wrefl.on;
    }
    this.setCar(CARS.find(c => c.id === this.settings.car) || CARS[0]);
    // posición de partida para el menú: La Manga al atardecer
    const start = this.startPoints()[1];
    this.spawnAt(start.x, start.z);
    this.setupComposer();
    // precarga del entorno cercano
    for (let i = 0; i < 40; i++) { this.world.update(this.player.pos, 0, 40); if (!this.world.pending) break; lab.textContent = `Pintando el terreno… ${i * 3} %`; await frame(); }
    bar.style.width = '100%';
    this.buildMenu();
    this.resetCamera();
    $('loading').classList.add('done');
    this.state = 'menu'; $('menu').hidden = false;
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.loop());
    if (new URLSearchParams(location.search).has('bench')) import('./bench.js').then((m) => { window.__bench = new m.Bench(this); }).catch((e) => console.warn('banco de pruebas:', e));
    // vuelta tras una pérdida del contexto (ver webglcontextlost): mismo sitio, misma hora, partida en marcha
    try {
      const rs = JSON.parse(sessionStorage.getItem('mmd-resume') || 'null'); sessionStorage.removeItem('mmd-resume');
      if (rs && Date.now() - rs.t < 10 * 60 * 1000 && Number.isFinite(rs.x)) {
        if (rs.play) this.play();
        this.spawnAt(rs.x, rs.z); if (Number.isFinite(rs.h)) this.player.heading = rs.h; this.resetCamera();
        if (Number.isFinite(rs.hour)) this.sky.hour = rs.hour;
        this.hud?.toast?.('Recuperado tras el reinicio de la tarjeta gráfica');
      }
    } catch { }
  }

  setupComposer() {
    const r = this.renderer, size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: this.q.ao ? new THREE.DepthTexture(size.x, size.y) : null });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // oclusión ambiental (GTAO) a media resolución a partir de la profundidad de la escena
    if (this.q.ao) {
      this.ao = new AOPass(this.scene, this.camera, size.x, size.y, this.q.ao);
      this.composer.addPass(this.ao);
    }
    // Pases de pantalla completa: en la Iris Xe cada uno cuesta ~2,7 ms a 1920×889 (medido con consultas de tiempo de GPU),
    // así que la oclusión, la salida (tonemapping + sRGB) y la gradación de color van en un único pase. Con bloom
    // (perfiles media y alta) la oclusión se aplica antes, en su propio pase, para que el bloom la vea.
    const fused = new FinalPass(!this.q.bloom);
    if (this.q.bloom) {
      // aplica la oclusión y protege el bloom de valores infinitos o NaN (reflejos especulares extremos en media precisión)
      this.aoMix = new ShaderPass({
        uniforms: { tDiffuse: { value: null }, tAO: { value: null }, uAO: { value: this.ao ? 1 : 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform sampler2D tDiffuse, tAO; uniform float uAO; varying vec2 vUv;
          void main(){ vec4 c = texture2D(tDiffuse, vUv); c.rgb = clamp(c.rgb, 0.0, 48.0); if (any(isnan(c.rgb))) c.rgb = vec3(0.0);
            if (uAO > 0.0) { float ao = texture2D(tAO, vUv).r; c.rgb *= mix(1.0, ao, uAO); }
            gl_FragColor = c; }`,
      });
      if (this.ao) this.aoMix.uniforms.tAO.value = this.ao.pdRenderTarget.texture; // ShaderPass no copia texturas de render targets
      this.composer.addPass(this.aoMix);
      this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.28, 0.4, 1.4);
      this.composer.addPass(this.bloom);
    } else {
      fused.uniforms.uAO.value = this.ao ? 1 : 0;
      if (this.ao) fused.uniforms.tAO.value = this.ao.pdRenderTarget.texture;
      this.aoMix = fused;
    }
    this.composer.addPass(fused);
    this.grade = fused;
    // suavizado de bordes al final: SMAA en calidades altas, FXAA (más barato) en las demás
    if (this.q.msaa >= 2) { this.aa = new SMAAPass(size.x, size.y); }
    else { this.aa = new ShaderPass(FXAAShader); this.aa.uniforms.resolution.value.set(1 / size.x, 1 / size.y); this.aa.fxaa = true; }
    this.composer.addPass(this.aa);
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    // gráficas integradas: además del factor dinámico, un tope de píxeles dibujados (la Iris Xe va limitada
    // por relleno: a 1920×945 da 24 fps y a ~1,45 Mpx unos 30, medido en el puerto de Cabo de Palos)
    let pr = Math.min(devicePixelRatio, this.q.pr) * this.dyn;
    if (this.q.pxBudget) pr = Math.min(pr, Math.sqrt(this.q.pxBudget / (innerWidth * innerHeight)));
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer?.setSize(innerWidth, innerHeight); this.composer?.setPixelRatio(pr);
    if (this.aa?.fxaa) { const sz = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.aa.uniforms.resolution.value.set(1 / sz.x, 1 / sz.y); }
    if (this.hud?.bigOpen) this.hud.drawBig();
    if (this.wrefl) { const sz = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.wrefl.setSize(sz.x, sz.y); }
  }

  setCar(spec) {
    const old = this.player;
    this.player = new Vehicle(spec, this.world);
    this.scene.add(this.player.mesh);
    if (old) { this.player.place(old.pos.x, old.pos.z, old.heading); this.scene.remove(old.mesh); }
    this.applyReflections();
  }
  // reflejos reales: cubemap de baja resolución alrededor del coche, una cara por fotograma
  setupReflections() {
    if (!this.q.reflect || this.cube) return;
    const rt = new THREE.WebGLCubeRenderTarget(this.q.reflect, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cc = new THREE.CubeCamera(0.5, 450, rt);
    cc.layers.set(1); for (const c of cc.children) c.layers.set(1);
    this.cube = { cc, rt, face: 0 };
  }
  applyReflections() {
    if (!this.cube || !this.player) return;
    this.player.mesh.traverse(o => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m.isMeshStandardMaterial || m.userData.own || (m.map && !m.userData.gltfEnv)) continue;
        m.envMap = this.cube.rt.texture; m.needsUpdate = true;
      }
    });
  }
  updateReflections() {
    const C = this.cube; if (!C) return;
    const r = this.renderer, p = this.player;
    C.cc.position.set(p.pos.x, p.y + 1.1, p.pos.z); C.cc.updateMatrixWorld();
    if (C.cc.coordinateSystem !== r.coordinateSystem) { C.cc.coordinateSystem = r.coordinateSystem; C.cc.updateCoordinateSystem(); }
    const prevRT = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, fog = this.scene.fog.density;
    r.shadowMap.autoUpdate = false; p.mesh.visible = false;
    // el cielo, la bruma y las nubes son esferas enormes: se encogen para caber en el alcance de la cámara cúbica
    const S = this.sky, big = [S.sky, S.haze, S.clouds], sv = big.map(o => o.scale.x);
    for (const o of big) { o.scale.multiplyScalar(400 / (o === S.sky ? 20000 : o === S.haze ? 13000 : 16000)); o.updateMatrixWorld(); }
    const cp = S.clouds.position.clone(); S.clouds.position.set(C.cc.position.x, 0, C.cc.position.z); S.clouds.updateMatrixWorld();
    r.setRenderTarget(C.rt, C.face); r.render(this.scene, C.cc.children[C.face]);
    big.forEach((o, i) => { o.scale.setScalar(sv[i]); o.updateMatrixWorld(); }); S.clouds.position.copy(cp); S.clouds.updateMatrixWorld();
    r.setRenderTarget(prevRT); r.shadowMap.autoUpdate = auto; p.mesh.visible = true;
    if (++C.face === 6) { C.face = 0; C.rt.texture.needsPMREMUpdate = true; }
  }
  // lo que sigue la cámara, el minimapa, los peatones y la carga del mundo: el coche o el jugador a pie
  get focus() { return this.walker?.on ? this.walker : this.player; }
  footUI() {
    const b = this.footBtn = document.createElement('button'); b.type = 'button'; b.id = 'footbtn';
    b.style.cssText = 'position:absolute;right:22px;bottom:200px;display:none;align-items:center;gap:10px;padding:9px 14px;border:0;border-radius:12px;background:#0d1b26cc;color:#fff;font:800 15px system-ui;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;pointer-events:auto;box-shadow:0 4px 14px #0006';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggleFoot(); });
    $('hud').appendChild(b);
  }
  radioUI() {
    const b = this.radioBtn = document.createElement('button'); b.type = 'button'; b.id = 'radiobtn'; b.textContent = '📻'; b.title = 'Radio (N)';
    b.style.cssText = 'position:absolute;right:22px;bottom:250px;width:44px;height:40px;border:0;border-radius:12px;background:#0d1b26cc;color:#fff;font:20px system-ui;cursor:pointer;pointer-events:auto;box-shadow:0 4px 14px #0006';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.radioNext(); });
    $('hud').appendChild(b);
  }
  radioNext() { if (this.state !== 'play') return; this.audio.start(); const txt = this.radio.next(); this.hud.toast(txt, 2.6, true); this.radioBtn.style.background = this.radio.station ? '#1f6f8bcc' : '#0d1b26cc'; }
  // E: bajar del coche (casi parado) o subir si estás junto a él
  toggleFoot() {
    if (this.state !== 'play') return;
    const W = this.walker, car = this.player;
    if (!W.on) {
      if (this.missions.m && !this.missions.st?.foot) { this.hud.toast('Ahora no: en esta parte de la misión hay que seguir en el coche', 2.2, true); return; }
      if (car.speed > 1.6) { this.hud.toast('Para el coche para bajarte', 1.6, true); return; }
      if (!W.exit(car)) { this.hud.toast('No hay sitio para abrir la puerta', 1.8, true); return; }
      this.audio.thump?.(0.08); this.obsAt = null;
    } else {
      if (W.down) return;
      const c = this.carNearWalker();
      if (!c) { this.hud.toast('Acércate a un coche para subir', 1.6, true); return; }
      if (c.no) { this.hud.toast(c.no, 1.8, true); return; }
      if (c.type === 'own') { W.enter(); }
      else if (c.type === 'left') { this.leftCars.splice(this.leftCars.indexOf(c.v), 1); this.switchVehicle(c.v); }
      else {
        // coche del tráfico o aparcado: un vehículo nuevo con su tipo y su color; el anterior se queda donde estaba
        const v = new Vehicle({ ...c.spec, color: c.color }, this.world);
        this.scene.add(v.mesh); v.place(c.x, c.z, c.h);
        if (c.type === 'traffic') {
          this.traffic.remove(c.ref);
          // su conductor sale por la puerta izquierda y huye alejándose del jugador
          const f = c.ref.forward, o = (c.ref.spec?.W || 1.8) / 2 + 0.5, dx = c.x - f.y * o, dz = c.z + f.x * o;
          this.people.addDriver(dx, dz, (dx - W.pos.x) || f.y, (dz - W.pos.z) || -f.x);
          this.wanted?.crime('robo', c.x, c.z);
        } else takeParked(c.ref);
        this.switchVehicle(v);
        if (c.type === 'parked') this.hud.toast('Has cogido un coche aparcado', 2, true);
      }
      this.audio.thump?.(0.1); this.resetCamera(); this.obsAt = null;
    }
  }
  // el coche que deja el jugador se queda aparcado en el sitio (hasta tres; los lejanos se retiran)
  switchVehicle(v) {
    const old = this.player;
    if (old !== v) { old.light.intensity = 0; old.throttle = 0; old.vel.set(0, 0); this.leftCars.push(old); this.player = v; }
    this.walker.enter(); this.applyReflections();
    while (this.leftCars.length > 3) this.dropLeft(this.leftCars[0]);
  }
  // (las geometrías del modelo glTF se comparten con otros coches: solo se quita de la escena)
  dropLeft(v) { this.leftCars.splice(this.leftCars.indexOf(v), 1); this.scene.remove(v.mesh); }
  // el coche más cercano al jugador a pie: el suyo, los que ha dejado, los del tráfico y los aparcados
  carNearWalker() {
    const W = this.walker, best = { d: 1.6, c: null }, try_ = (d, c) => { if (d < best.d) { best.d = d; best.c = c; } };
    try_(W.boxDist(this.player.pos.x, this.player.pos.z, this.player.heading, this.player.spec.L, this.player.spec.W), { type: 'own' });
    for (const v of this.leftCars) try_(W.boxDist(v.pos.x, v.pos.z, v.heading, v.spec.L, v.spec.W), { type: 'left', v });
    const SPEC = (kind) => ({ mini: CARS[0], hatch: CARS[0], sedan: CARS[1], wagon: CARS[1], combi: CARS[4], van: CARS[4], suv: CARS[3] })[kind];
    for (const t of this.traffic.cars) {
      if (Math.abs(t.pos.x - W.pos.x) > 10 || Math.abs(t.pos.z - W.pos.z) > 10) continue;
      const L = t.spec?.L || 4.2, Wd = t.spec?.W || 1.8, d = W.boxDist(t.pos.x, t.pos.z, t.heading, L, Wd);
      let no = null, spec = t.kind ? SPEC(t.kind) : t.spec;
      if (t.police) no = 'Ese es un coche de policía'; else if (t.keep || t.chase || t.flee) no = 'Ese coche no se puede coger ahora';
      else if (!spec) no = t.kind === 'bus' ? 'El autobús no se puede conducir' : 'Solo se puede subir a coches';
      else if (t.speed > 4) no = 'Va demasiado rápido para subirte';
      const col = t.color?.isColor ? '#' + t.color.getHexString() : t.color || spec?.color;
      try_(d, { type: 'traffic', ref: t, spec, color: col, x: t.pos.x, z: t.pos.z, h: t.heading, no });
    }
    const d = this.d, [ci, cj] = d.chunkOf(W.pos.x, W.pos.z);
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const ch = this.world.chunks.get(d.key(i, j)); if (!ch?.parkedCars) continue;
      for (const p of ch.parkedCars) {
        if (p.taken || Math.abs(p.x - W.pos.x) > 8 || Math.abs(p.z - W.pos.z) > 8) continue;
        const K = FK[p.kind] || FK.hatch; try_(W.boxDist(p.x, p.z, p.h, K.L, K.W), { type: 'parked', ref: p, spec: SPEC(p.kind) || CARS[0], color: p.color, x: p.x, z: p.z, h: p.h });
      }
    }
    return best.c;
  }
  spawnAt(x, z) {
    if (this.walker?.on) this.walker.enter();
    const nr = this.graph.nearest(x, z, 4, e => e.road.kind !== 'track' && e.road.kind !== 'service');
    if (nr) { const p = this.graph.pointAt(nr.e, nr.s); const rw = nr.e.road.width, pk = nr.e.road.park || 0; const off = nr.e.oneway ? (pk & 1 ? -1.05 : 0) : (pk === 3 ? (rw / 2 - 2.1) / 2 : rw / 4); this.player.place(p.x - p.tz * off, p.z + p.tx * off, Math.atan2(p.tx, p.tz)); }
    else this.player.place(x, z, 0);
    this.traffic?.clear(); if (this.people) this.people.list.length = 0;
    this.resetCamera();
  }
  respawn() {
    if (this.walker?.on) { this.walker.enter(); this.obsAt = null; }
    const p = this.player, s = p.lastSafe;
    const nr = this.graph.nearest(p.pos.x, p.pos.z, 3, e => e.road.kind !== 'track');
    if (nr && nr.d < 400) { const q = this.graph.pointAt(nr.e, nr.s); const h = Math.atan2(q.tx, q.tz); const o = nr.e.oneway && (nr.e.road.park & 1) ? -1.05 : 0; p.place(q.x - q.tz * o, q.z + q.tx * o, nr.e.oneway || Math.cos(h - p.heading) >= 0 ? h : h + Math.PI); }
    else if (s) p.place(s.x, s.z, s.heading);
    this.resetCamera();
  }
  startPoints() {
    const pl = (n) => this.d.places.find(p => p.name === n);
    const list = [
      ['Cartagena', 'Puerto, muralla y calle Mayor'], ['La Manga del Mar Menor', 'Entre dos mares'], ['Cabo de Palos', 'El faro y las calas'],
      ['San Javier', 'Campo de aviación y huerta'], ['Los Alcázares', 'Paseo y balnearios'], ['San Pedro del Pinatar', 'Salinas y flamencos'],
      ['Torre-Pacheco', 'Campo de Cartagena'], ['La Unión', 'Sierra minera'], ['Los Urrutias', 'Orilla sur del Mar Menor'], ['Los Nietos', 'Tren de vía estrecha'],
    ];
    return list.map(([n, d]) => { const p = pl(n); return p ? { name: n, desc: d, x: p.x, z: p.z } : null; }).filter(Boolean);
  }
  setRoute(r, tx, tz) { this.route = r; this.routeTarget = r ? [tx, tz] : null; }
  routeOff() {
    if (!this.route) return true;
    const p = this.player.pos, r = this.route; let bd = Infinity;
    for (let i = 0; i < r.length - 2; i += 2) bd = Math.min(bd, segDist(p.x, p.z, r[i], r[i + 1], r[i + 2], r[i + 3]).d);
    return bd > 40;
  }
  roadName() {
    const p = this.focus.pos; let best = '', bd = 15;
    for (const r of this.d.roadsNear(p.x, p.z)) {
      if (!r.name) continue;
      const q = r.p; for (let i = 0; i < q.length - 2; i += 2) { const d = segDist(p.x, p.z, q[i], q[i + 1], q[i + 2], q[i + 3]).d; if (d < bd) { bd = d; best = r.name; } }
    }
    return best;
  }

  // ---------------------------------------------------------------- entrada
  bindInput() {
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      this.keys.add(e.code);
      if (this.state === 'photo') {
        e.preventDefault();
        if (e.code === 'KeyF' || e.code === 'Escape') this.photoMode(false);
        if (e.code === 'Enter') this.photoShot = true;
        if (e.code === 'KeyT' && !e.repeat) this.sky.hour = (this.sky.hour + 0.5) % 24;
        if (e.code === 'KeyY' && !e.repeat) { const w = ['clear', 'cloudy', 'rain'], i = (w.indexOf(this.sky.weather) + 1) % 3; this.sky.setWeather(w[i]); }
        return;
      }
      if (this.state !== 'play') { if (e.code === 'Escape' && this.state === 'paused') this.resume(); return; }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyC') this.camMode = (this.camMode + 1) % 4;
      if (e.code === 'KeyM') this.hud.openMap(!this.hud.bigOpen);
      if (e.code === 'KeyN') this.radioNext();
      if (e.code === 'KeyF') this.photoMode(true);
      if (e.code === 'KeyE') this.toggleFoot();
      if (e.code === 'KeyR') this.respawn();
      if (e.code === 'KeyT') { this.sky.hour = (this.sky.hour + 1) % 24; this.hud.toast(`Hora: ${Math.floor(this.sky.hour)}:00`, 1.4, true); }
      if (e.code === 'KeyY') { const w = ['clear', 'cloudy', 'rain'], i = (w.indexOf(this.sky.weather) + 1) % 3; this.sky.setWeather(w[i]); this.hud.toast({ clear: 'Despejado', cloudy: 'Nublado', rain: 'Lluvia' }[w[i]], 1.4, true); }
      if (e.code === 'KeyH') this.audio.horn(true);
      if (e.code === 'Escape' || e.code === 'KeyP') this.pause();
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyH') this.audio.horn(false); });
    addEventListener('blur', () => this.keys.clear());
    // táctil
    const tb = (id, on, off) => { const el = $(id); if (!el) return; el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); on(); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); };
    this.touch = { l: 0, r: 0, g: 0, b: 0, h: 0 };
    tb('tl', () => this.touch.l = 1, () => this.touch.l = 0); tb('tr', () => this.touch.r = 1, () => this.touch.r = 0);
    tb('tg', () => this.touch.g = 1, () => this.touch.g = 0); tb('tbk', () => this.touch.b = 1, () => this.touch.b = 0);
    tb('th', () => this.touch.h = 1, () => this.touch.h = 0);
    // ratón: arrastrar para mirar alrededor
    this.orbit = 0; let drag = null;
    addEventListener('pointerdown', (e) => { if (this.state === 'play' && e.target === this.renderer.domElement) drag = e.clientX; });
    addEventListener('pointermove', (e) => { if (drag !== null) { this.orbit += (e.clientX - drag) * 0.008; drag = e.clientX; this.orbitT = 2; } });
    addEventListener('pointerup', () => drag = null);
  }
  readInput(dt) {
    const k = this.keys, t = this.touch;
    let steer = (k.has('KeyD') || k.has('ArrowRight') || t.r ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') || t.l ? 1 : 0);
    let thr = k.has('KeyW') || k.has('ArrowUp') || t.g ? 1 : 0, brk = k.has('KeyS') || k.has('ArrowDown') || t.b ? 1 : 0;
    let hb = k.has('Space') || !!t.h;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[0] || 0; if (Math.abs(ax) > 0.12) steer = ax;
      thr = Math.max(thr, p.buttons[7]?.value || 0, p.buttons[0]?.pressed ? 1 : 0); brk = Math.max(brk, p.buttons[6]?.value || 0);
      hb = hb || p.buttons[1]?.pressed || p.buttons[2]?.pressed;
      if (p.buttons[3]?.pressed && !this._padC) { this.camMode = (this.camMode + 1) % 4; } this._padC = p.buttons[3]?.pressed;
    }
    // suavizado del volante con teclado
    const i = this.input, rate = steer === 0 ? 7 : 4.5;
    i.steer += Math.max(-rate * dt, Math.min(rate * dt, steer - i.steer));
    if (Math.sign(steer) !== Math.sign(i.steer) && steer !== 0) i.steer += Math.sign(steer) * dt * 4;
    i.throttle = thr; i.brake = brk; i.handbrake = hb;
    // a pie: W/S andar, A/D girar, Mayús (o freno de mano) correr; mando: stick izquierdo
    let fy = thr - brk, run = hb || k.has('ShiftLeft') || k.has('ShiftRight');
    for (const p of pads) { if (!p) continue; const ay = -(p.axes[1] || 0); if (Math.abs(ay) > 0.15) fy = ay; if (p.buttons[10]?.pressed || p.buttons[1]?.pressed) run = true; if (p.buttons[2]?.pressed && !this._padE) this.toggleFoot(); this._padE = p.buttons[2]?.pressed; }
    this.footIn = { fwd: Math.max(-0.6, Math.min(1, fy)), turn: steer, run };
  }

  // ---------------------------------------------------------------- cámara
  resetCamera() {
    const p = this.player, f = p.forward;
    this.camPos.set(p.pos.x - f.x * 9, p.y + 3.5, p.pos.z - f.y * 9); this.camLook.set(p.pos.x, p.y + 1, p.pos.z);
    this.camHeading = p.heading;
  }
  // modo foto: la partida se congela, se oculta el HUD y la cámara vuela libre
  photoMode(on) {
    if (on) {
      const c = this.camera, dir = new THREE.Vector3(); c.getWorldDirection(dir);
      this.photo = { yaw: Math.atan2(dir.x, dir.z), pitch: Math.asin(Math.max(-1, Math.min(1, dir.y))), fov: c.fov, prev: this.state };
      this.state = 'photo'; $('hud').hidden = true; $('touch').hidden = true;
      this.hud.toast?.('', 0);
      if (!this._photoHelp) { this._photoHelp = document.createElement('div'); this._photoHelp.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:30;font:600 13px system-ui;color:#fff;background:#0008;padding:8px 14px;border-radius:10px;pointer-events:none;transition:opacity .6s'; document.body.appendChild(this._photoHelp); }
      this._photoHelp.textContent = 'Modo foto · WASD/flechas mover · Q/E bajar/subir · ratón girar · rueda zoom · Mayús rápido · T hora · Y tiempo · Intro captura · F salir';
      this._photoHelp.style.opacity = 1; clearTimeout(this._photoT); this._photoT = setTimeout(() => { if (this._photoHelp) this._photoHelp.style.opacity = 0; }, 5000);
      if (!this._photoMouse) {
        this._photoMouse = true; let drag = null;
        const cv = this.renderer.domElement;
        cv.addEventListener('pointerdown', (e) => { if (this.state === 'photo') { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); } });
        cv.addEventListener('pointerup', () => { drag = null; });
        cv.addEventListener('pointermove', (e) => { if (!drag || this.state !== 'photo') return; this.photo.yaw -= (e.clientX - drag[0]) * 0.004; this.photo.pitch = Math.max(-1.45, Math.min(1.45, this.photo.pitch - (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; });
        cv.addEventListener('wheel', (e) => { if (this.state === 'photo') { e.preventDefault(); this.photo.fov = Math.max(15, Math.min(90, this.photo.fov + Math.sign(e.deltaY) * 3)); } }, { passive: false });
      }
    } else if (this.photo) {
      this.state = this.photo.prev === 'photo' ? 'play' : this.photo.prev; this.photo = null;
      $('hud').hidden = false; if (this._photoHelp) this._photoHelp.style.opacity = 0;
    }
  }
  updatePhotoCamera(dt) {
    const c = this.camera, P = this.photo, k = this.keys, sp = (k.has('ShiftLeft') || k.has('ShiftRight') ? 40 : 10) * dt;
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    let mx = 0, mz = 0, my = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) { mx += fx; mz += fz; }
    if (k.has('KeyS') || k.has('ArrowDown')) { mx -= fx; mz -= fz; }
    if (k.has('KeyA') || k.has('ArrowLeft')) { mx += fz; mz -= fx; }
    if (k.has('KeyD') || k.has('ArrowRight')) { mx -= fz; mz += fx; }
    if (k.has('KeyE')) my += 1; if (k.has('KeyQ')) my -= 1;
    c.position.x += mx * sp; c.position.z += mz * sp; c.position.y += my * sp;
    const g = this.world.groundAt(c.position.x, c.position.z) + 0.3; if (c.position.y < g) c.position.y = g;
    const cp = Math.cos(P.pitch);
    c.lookAt(c.position.x + Math.sin(P.yaw) * cp, c.position.y + Math.sin(P.pitch), c.position.z + Math.cos(P.yaw) * cp);
    c.fov = P.fov; c.updateProjectionMatrix();
  }

  updateCamera(dt) {
    const p = this.player, cam = this.camera;
    if (this.state === 'photo') return this.updatePhotoCamera(dt);
    if (this.state === 'menu') {
      const t = G.uTime.value * 0.06;
      cam.position.set(p.pos.x + Math.cos(t) * 11, p.y + 2.6 + Math.sin(t * 0.7) * 0.8, p.pos.z + Math.sin(t) * 11);
      cam.lookAt(p.pos.x, p.y + 1.0, p.pos.z); cam.fov = 50; cam.updateProjectionMatrix(); return;
    }
    if (this.walker?.on) return this.updateFootCamera(dt);
    // el rumbo de la cámara sigue la velocidad cuando se derrapa
    let target = p.heading;
    if (p.speed > 3) { const vh = Math.atan2(p.vel.x, p.vel.y); if (p.vLong > 0) target = lerpAngle(p.heading, vh, 0.35); }
    if (p.gear === -1 && p.speed > 1) target = p.heading;
    this.camHeading = lerpAngle(this.camHeading ?? target, target, 1 - Math.exp(-dt * 4.5));
    this.orbitT = Math.max(0, (this.orbitT || 0) - dt); if (!this.orbitT) this.orbit *= 1 - Math.min(1, dt * 2);
    const h = this.camHeading + this.orbit;
    const fx = Math.sin(h), fz = Math.cos(h);
    const modes = [[6.6, 2.05, 1.15], [11.5, 3.9, 1.4], [-0.4, 1.25, 1.2], [6, 1.4, 0.8]];
    let [dist, height, look] = modes[this.camMode];
    if (this.camMode === 2) {
      const f = p.forward; cam.position.set(p.pos.x + f.x * 0.6, p.y + height, p.pos.z + f.y * 0.6);
      cam.rotation.set(0, 0, 0); cam.rotation.order = 'YXZ'; cam.rotation.y = p.heading + Math.PI; cam.rotation.x = p.pitch * 0.8; cam.rotation.z = p.roll * 0.8;
      cam.fov = 72 + p.speed * 0.12; cam.updateProjectionMatrix(); return;
    }
    dist += p.speed * 0.035;
    // evitar que la cámara atraviese edificios
    const want = (this._camWant || (this._camWant = new THREE.Vector3())).set(p.pos.x - fx * dist, p.y + height, p.pos.z - fz * dist);
    for (let s = 0.25; s <= 1.0001; s += 0.25) {
      const x = p.pos.x - fx * dist * s, z = p.pos.z - fz * dist * s;
      let blocked = false;
      for (const b of this.d.buildingsNear(x, z)) {
        if (x < b.bbox[0] || x > b.bbox[2] || z < b.bbox[1] || z > b.bbox[3]) continue;
        if (pointInPoly(x, z, b.p)) { blocked = true; break; }
      }
      if (blocked) { const k = Math.max(0.2, s - 0.2); want.set(p.pos.x - fx * dist * k, p.y + height + (1 - k) * 2, p.pos.z - fz * dist * k); break; }
    }
    const g = this.world.groundAt(want.x, want.z) + 0.6; if (want.y < g) want.y = g;
    if (this.camMode === 3) { const t = G.uTime.value * 0.2; want.set(p.pos.x + Math.cos(t) * 9, p.y + 1.6, p.pos.z + Math.sin(t) * 9); }
    const k = 1 - Math.exp(-dt * (this.camMode === 3 ? 2 : 10));
    this.camPos.lerp(want, k);
    // anticipación de curvas: el punto de mira se adelanta hacia el lado al que gira el coche
    const dh = Math.atan2(Math.sin(p.heading - (this._lastH ?? p.heading)), Math.cos(p.heading - (this._lastH ?? p.heading)));
    this._lastH = p.heading;
    const yawRate = dt > 0 ? dh / dt : 0;
    this._lead = (this._lead || 0) + (Math.max(-2.6, Math.min(2.6, yawRate * Math.min(p.speed, 30) * 0.09)) - (this._lead || 0)) * (1 - Math.exp(-dt * 3));
    const fw = p.forward, ahead = 3 + Math.min(4, p.speed * 0.08), rx = -fw.y, rz = fw.x; // derecha del coche
    const tgt = this._camTgt || (this._camTgt = new THREE.Vector3());
    tgt.set(p.pos.x + fw.x * ahead - rx * this._lead, p.y + look, p.pos.z + fw.y * ahead - rz * this._lead);
    this.camLook.lerp(tgt, 1 - Math.exp(-dt * 14));
    cam.position.copy(this.camPos);
    if (this.shake > 0) { cam.position.x += (Math.random() - 0.5) * this.shake; cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-dt * 7); }
    cam.lookAt(this.camLook);
    // el campo de visión se abre con la velocidad, sin saltos al acelerar o frenar de golpe
    const fovT = 60 + Math.min(16, p.speed * 0.26);
    this._fov = (this._fov ?? fovT) + (fovT - (this._fov ?? fovT)) * (1 - Math.exp(-dt * 2.5));
    cam.fov = this._fov; cam.updateProjectionMatrix();
  }

  // cámara a pie: tercera persona por encima del hombro, sin atravesar fachadas
  updateFootCamera(dt) {
    const W = this.walker, cam = this.camera;
    this.camHeading = lerpAngle(this.camHeading ?? W.heading, W.heading, 1 - Math.exp(-dt * 5));
    this.orbitT = Math.max(0, (this.orbitT || 0) - dt); if (!this.orbitT) this.orbit *= 1 - Math.min(1, dt * 2);
    const h = this.camHeading + this.orbit, fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx;
    const run = W.speed > 3 && !W.down, dist0 = (this.camMode === 1 ? 6.5 : run ? 4.2 : 3.4) + (W.down ? 1.6 : 0), sh = W.down ? 0 : 0.45;
    let dist = dist0;
    for (let s = 0.2; s <= 1.0001; s += 0.2) {
      const x = W.pos.x - fx * dist0 * s + rx * sh * s, z = W.pos.z - fz * dist0 * s + rz * sh * s;
      if (!W.free(x, z)) { dist = Math.max(0.9, dist0 * (s - 0.2)); break; }
    }
    const want = (this._camWant || (this._camWant = new THREE.Vector3())).set(W.pos.x - fx * dist + rx * sh, W.y + 1.75 + (W.down ? 1.4 : 0), W.pos.z - fz * dist + rz * sh);
    const g = this.world.groundAt(want.x, want.z) + 0.5; if (want.y < g) want.y = g;
    this.camPos.lerp(want, 1 - Math.exp(-dt * 12));
    const tgt = (this._camTgt || (this._camTgt = new THREE.Vector3())).set(W.pos.x + fx * 2.2 + rx * sh * 0.6, W.y + 1.45, W.pos.z + fz * 2.2 + rz * sh * 0.6);
    this.camLook.lerp(tgt, 1 - Math.exp(-dt * 14));
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
    const fovT = run ? 66 : 60; this._fov = (this._fov ?? fovT) + (fovT - (this._fov ?? fovT)) * (1 - Math.exp(-dt * 3));
    cam.fov = this._fov; cam.updateProjectionMatrix();
  }
  // botón y aviso de bajar / subir (como el «BAJAR E» de la pantalla)
  footPrompt(dt) {
    const b = this.footBtn; if (!b) return;
    const W = this.walker, car = this.player;
    let txt = '';
    if (!W.on && car.speed < 1.6 && (!this.missions.m || this.missions.st?.foot)) txt = 'Bajar';
    else if (W.on && !W.down) { this._cnT = (this._cnT || 0) - dt; if (this._cnT <= 0) { this._cnT = 0.2; const c = this.carNearWalker(); this._cn = c && !c.no ? 'Subir' : ''; } txt = this._cn; }
    if (txt !== this._fpt) { this._fpt = txt; b.style.display = txt ? 'flex' : 'none'; b.innerHTML = txt ? `<span>${txt}</span><kbd style="font:800 13px system-ui;border:1.5px solid #fff9;border-radius:5px;padding:1px 6px">E</kbd>` : ''; }
  }

  // ---------------------------------------------------------------- bucle
  loop() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const p = this.player;
    if (this.state === 'play') {
      this.readInput(dt);
      const W = this.walker, foot = W.on;
      // a pie, el coche queda aparcado con el freno de mano
      const ci = foot ? (this._parkIn || (this._parkIn = { steer: 0, throttle: 0, brake: 1, handbrake: true })) : this.input;
      const steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
      for (let i = 0; i < steps; i++) p.step(h, ci);
      if (foot) {
        const F = W; if (!this.obsAt || Math.hypot(F.pos.x - this.obsAt[0], F.pos.z - this.obsAt[1]) > 25) this.gatherObstacles();
        const r = W.step(dt, this.footIn, this.camHeading ?? W.heading, this.obstacles);
        if (W.hitBy) { this.audio.thump(Math.min(1, W.hitBy / 10)); this.shake = Math.max(this.shake, Math.min(0.6, W.hitBy * 0.05)); this.hud.toast(W.health > 0 ? '¡Atropello!' : '¡Atropello grave!', 1.4, true); W.hitBy = null; }
        if (r === 'ko') { W.health = 100; if (!W.exit(this.player)) W.enter(); this.hud.toast('Te han atropellado: vuelves junto a tu coche', 3); this.obsAt = null; }
      }
      for (const v of [...this.leftCars]) if (Math.hypot(v.pos.x - this.focus.pos.x, v.pos.z - this.focus.pos.z) > 400) this.dropLeft(v);
      // obstáculos cercanos (árboles, farolas)
      if (!foot && (!this.obsAt || Math.hypot(p.pos.x - this.obsAt[0], p.pos.z - this.obsAt[1]) > 25)) this.gatherObstacles();
      const hit = foot ? 0 : collideCar(p, this.world, this.obstacles, this.debris);
      p.settle(dt);
      if (hit > 0.05) { this.audio.thump(hit); this.shake = Math.max(this.shake, hit * 0.5); }
      if (p.impact > 0.1) { this.audio.thump(p.impact * 0.6); this.shake = Math.max(this.shake, p.impact * 0.4); p.impact = 0; }
      if (p.inWater > 2.2) { this.hud.toast('¡Al agua! Te sacamos a la orilla.'); this.respawn(); }
      // el tráfico se genera alrededor de quien juega (coche o a pie) y frena ante el jugador a pie
      this.traffic.update(dt, p, (c, check) => { this.people.check(c, check); if (foot) check(W.pos.x, W.pos.z); for (const v of this.leftCars) check(v.pos.x, v.pos.z); }, foot ? W.pos : null);
      if (p.lastHitCar) { this.audio.thump(p.lastHitCar.lastHit || 0.2); this.shake = Math.max(this.shake, 0.3); p.lastHitCar = null; }
      this.people.update(dt, this.focus, this.traffic);
      this.wanted.update(dt);
      this.footPrompt(dt);
      this.debris.update(dt);
      this.missions.update(dt);
      this.hud.update(dt);
    } else if (this.state === 'menu') {
      p.settle(dt);
    }
    p.sync(dt);
    this.updateCamera(dt);
    const env = this.sky.update(dt, this.camera.position, new THREE.Vector3(p.vel.x, 0, p.vel.y));
    this.world.update(this.camera.position, dt, this.state === 'play' ? 6 : 12);
    this.signals.update();
    // sombras centradas en el coche
    const FO = this.focus, sun = this.sky.sun; const fwd = FO.forward, ahead = this.walker?.on ? 15 : 40;
    const c = new THREE.Vector3(FO.pos.x + fwd.x * ahead, FO.y, FO.pos.z + fwd.y * ahead);
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(G.uSunDir.value.y > -0.03 ? G.uSunDir.value : new THREE.Vector3(0.3, 0.8, 0.2).normalize(), 400);
    const ts = 2; sun.position.x = Math.round(sun.position.x / ts) * ts; sun.position.z = Math.round(sun.position.z / ts) * ts;
    // audio
    const sd = this.d.terrain.sdAt(FO.pos.x, FO.pos.z);
    // a pie, el motor del coche aparcado se oye según la distancia
    const away = this.walker?.on ? Math.max(0.05, 1 - Math.hypot(FO.pos.x - p.pos.x, FO.pos.z - p.pos.z) / 25) * 0.5 : 1;
    if (this.state === 'play') this.audio.update(p, { coast: Math.max(0, 1 - Math.abs(sd) / 120) * (env.night > 0.5 ? 0.8 : 1), rain: G.uRain.value, siren: this.sirenLevel, engine: away });
    this.radio.update(!this.walker?.on && this.state === 'play', away);
    this.renderer.info.reset();
    this.updateReflections();
    let reflDid = false;
    if (this.wrefl) {
      // solo cerca del agua y no desde muy alto
      const cp = this.camera.position, sd = this.d.terrain.sdAt(cp.x, cp.z);
      const want = (sd < 220 && cp.y < 140) ? 1 : 0;
      this.world.water.visible = false; reflDid = this.wrefl.update(this.scene, this.camera, want, this.q.wreflEvery); this.world.water.visible = true;
    }
    // «equilibrada»: el mapa de sombras (~4,2 ms de GPU en la Iris Xe) se rehace en fotogramas alternos, y nunca en el mismo
    // fotograma que el reflejo del agua, para que los dos costes no coincidan
    if (this.q.shadowEvery > 1) {
      this._sf = (this._sf || 0) + 1;
      this.renderer.shadowMap.autoUpdate = this.wrefl && this.wrefl.on.value >= 0.02 ? !reflDid : this._sf % this.q.shadowEvery === 0;
    }
    this.composer.render();
    if (this.photoShot) {
      this.photoShot = false;
      // la captura se lee en el mismo fotograma en que se ha dibujado
      this.renderer.domElement.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `mar-menor-driver-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    }
    // resolución dinámica
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 2) {
      const fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0;
      const old = this.dyn;
      // pasos pequeños y suelo en 0,8 para que la imagen no se emborrone; vuelve a subir con margen
      if (fps < 28 && this.dyn > 0.8) this.dyn = Math.max(0.8, this.dyn - 0.05);
      else if (fps > 40 && this.dyn < 1) this.dyn = Math.min(1, this.dyn + 0.05);
      if (old !== this.dyn) this.resize();
      // con la resolución ya en el suelo, se acorta el alcance del detalle de cerca (kit de fachadas y monte
      // bajo) en pasos de 15 m hasta la mitad; vuelve a su valor con margen (p. ej. con el portátil en batería)
      const W = this.world, k0 = this.q.kitR || 0, s0 = this.q.scatterR || 0;
      if (k0 && fps < 28 && this.dyn <= 0.8) { W.facades.R = Math.max(k0 * 0.5, W.facades.R - 15); W.scatter.R = Math.max(s0 * 0.5, W.scatter.R - 15); }
      else if (k0 && fps > 36 && (W.facades.R < k0 || W.scatter.R < s0)) { W.facades.R = Math.min(k0, W.facades.R + 15); W.scatter.R = Math.min(s0, W.scatter.R + 15); }
      if (k0) { G.uKitR.value = W.facades.R; W.facades.dirty = true; W.scatter.dirty = true; }
      $('fps').textContent = `${Math.round(fps)} fps`;
    }
  }
  gatherObstacles() {
    const p = this.focus, d = this.d, list = [];
    const [ci, cj] = d.chunkOf(p.pos.x, p.pos.z);
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (i < 0 || j < 0 || i >= d.nx || j >= d.nz) continue;
      const k = d.key(i, j);
      for (const t of d.treesBy[k]) if (Math.abs(t[0] - p.pos.x) < 60 && Math.abs(t[1] - p.pos.z) < 60) list.push([t[0], t[1], t[2] === 1 ? 0.35 : 0.3]);
      for (const l of d.lampsBy[k]) if (Math.abs(l[0] - p.pos.x) < 60 && Math.abs(l[1] - p.pos.z) < 60) list.push([l[0], l[1], 0.14]);
      const ch = this.world.chunks.get(k);
      if (ch) for (const arr of [ch.knock, ch.parkedObs, ch.portObs, ch.stopObs]) if (arr) for (const o of arr) if (Math.abs(o[0] - p.pos.x) < 60 && Math.abs(o[1] - p.pos.z) < 60 && (!o[3] || o[3].alive)) list.push(o);
    }
    // coches que ha dejado el jugador: tres círculos cada uno
    for (const v of this.leftCars || []) { const f = v.forward, o = v.spec.L / 2 - 0.9; for (const k of [o, 0, -o]) list.push([v.pos.x + f.x * k, v.pos.z + f.y * k, 0.9]); }
    this.obstacles = list; this.obsAt = [p.pos.x, p.pos.z];
  }

  // ---------------------------------------------------------------- menús
  buildMenu() {
    const cars = $('cars'); cars.innerHTML = '';
    for (const c of CARS) {
      const b = document.createElement('button'); b.className = 'car' + (c.id === this.settings.car ? ' sel' : ''); b.type = 'button';
      const sw = document.createElement('i'); sw.style.background = c.color;
      const n = document.createElement('b'); n.textContent = c.name; const d = document.createElement('span'); d.textContent = c.desc;
      b.append(sw, n, d);
      b.onclick = () => {
        this.setCar(c);
        // Solo una elección en el garaje cambia el favorito. Las misiones también usan setCar.
        this.settings.car = c.id; saveSettings(this.settings);
        for (const x of cars.children) x.classList.remove('sel');
        b.classList.add('sel');
      };
      cars.append(b);
    }
    const sp = $('starts'); sp.innerHTML = '';
    for (const s of this.startPoints()) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'start';
      const n = document.createElement('b'); n.textContent = s.name; const d = document.createElement('span'); d.textContent = s.desc;
      b.append(n, d);
      b.onclick = () => { this.missions.stop(true); this.spawnAt(s.x, s.z); this.play(); };
      sp.append(b);
    }
    const ml = $('mlist'); ml.innerHTML = '';
    for (const m of this.catalog) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mis';
      const z = document.createElement('small'); z.textContent = m.zone;
      const n = document.createElement('b'); n.textContent = m.title; const d = document.createElement('span'); d.textContent = m.brief;
      const best = this.missions.best[m.id]; if (best) { const r = document.createElement('em'); r.textContent = `Récord ${Math.floor(best / 60)}:${String(Math.floor(best % 60)).padStart(2, '0')}`; b.append(r); }
      b.prepend(z); b.append(n, d);
      b.onclick = () => { this.play(); this.missions.start(m); };
      ml.append(b);
    }
    // ajustes
    const q = $('quality'); q.value = this.settings.quality;
    q.onchange = () => { this.settings.quality = q.value; saveSettings(this.settings); $('reloadnote').hidden = false; };
    const hr = $('hour'); hr.value = this.sky.hour; const hrl = $('hourl');
    const showH = () => { hrl.textContent = `${String(Math.floor(hr.value)).padStart(2, '0')}:${String(Math.floor(hr.value % 1 * 60)).padStart(2, '0')}`; };
    hr.oninput = () => { this.sky.hour = +hr.value; showH(); }; showH();
    const wt = $('weather'); wt.value = this.sky.weather; wt.onchange = () => this.sky.setWeather(wt.value);
    const cy = $('cycle'); cy.checked = !!this.settings.cycle; cy.onchange = () => { this.settings.cycle = cy.checked; this.sky.timeSpeed = cy.checked ? 1 / 60 : 0; saveSettings(this.settings); };
    const vo = $('volume'); vo.value = this.settings.volume; vo.oninput = () => { this.settings.volume = +vo.value; this.audio.setVolume(+vo.value); saveSettings(this.settings); };
    $('resume').onclick = () => this.resume();
    $('tomenu').onclick = () => { this.missions.stop(true); this.toMenu(); };
    $('quit').onclick = () => { this.missions.stop(); this.resume(); };
    $('closemap').onclick = () => this.hud.openMap(false);
    $('bigcanvas').onclick = (e) => {
      const [x, z] = this.hud.bigToWorld(e);
      if (e.shiftKey || $('travel').checked) { if (this.missions.m) { this.hud.toast('No se puede viajar durante una misión'); return; } this.spawnAt(x, z); this.hud.openMap(false); return; }
      this.hud.waypoint = [x, z]; this.setRoute(this.graph.route(this.player.pos.x, this.player.pos.z, x, z), x, z); this.hud.drawBig();
    };
    for (const t of document.querySelectorAll('.tab')) t.onclick = () => {
      for (const x of document.querySelectorAll('.tab')) x.classList.toggle('on', x === t);
      for (const p of document.querySelectorAll('.pane')) p.hidden = p.id !== t.dataset.p;
    };
    $('freeplay').onclick = () => this.play();
    this.sky.hour = 19.4;
  }
  play() {
    this.audio.start();
    $('menu').hidden = true; $('pause').hidden = true; $('hud').hidden = false;
    this.state = 'play'; this.resetCamera();
    if (matchMedia('(pointer: coarse)').matches) $('touch').hidden = false;
  }
  pause() { this.state = 'paused'; $('pause').hidden = false; this.audio.ctx?.suspend(); }
  resume() { $('pause').hidden = true; this.state = 'play'; this.audio.ctx?.resume(); this.clock.getDelta(); }
  toMenu() { $('pause').hidden = true; $('hud').hidden = true; $('touch').hidden = true; this.state = 'menu'; $('menu').hidden = false; this.audio.ctx?.suspend(); this.buildMenu(); }
}

function lerpAngle(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
function frame() { return new Promise(r => requestAnimationFrame(() => r())); }
function loadSettings() {
  const def = { v: 3, quality: 'auto', car: 'calima', volume: 0.6, cycle: false };
  try {
    const s = { ...def, ...JSON.parse(localStorage.getItem('mmd-settings') || '{}') };
    if (!s.v || s.v < 3) { if (s.quality === 'media') s.quality = 'auto'; s.v = 3; } // antes «media» era el valor por defecto
    return s;
  } catch { return def; }
}
function saveSettings(s) { try { localStorage.setItem('mmd-settings', JSON.stringify(s)); } catch { } }

let game;
try { game = new Game(); }
catch (e) {
  console.error(e);
  $('loadlabel').textContent = 'Este navegador no puede dibujar 3D (WebGL desactivado o la tarjeta gráfica no responde). Prueba con Chrome, Edge o Firefox actualizados y la aceleración por hardware activada.';
  // alternativa segura: un intento más en calidad baja solo para esta pestaña (no cambia el ajuste guardado)
  let tried = false; try { tried = sessionStorage.getItem('mmd-sessq') === 'baja'; } catch { }
  if (!tried) {
    const b = document.createElement('button'); b.textContent = 'Reintentar en calidad baja';
    b.style.cssText = 'margin-top:12px;font:600 15px system-ui;padding:8px 14px;border:0;border-radius:6px;background:#2d6fb0;color:#fff;cursor:pointer';
    b.onclick = () => { try { sessionStorage.setItem('mmd-sessq', 'baja'); } catch { } location.reload(); };
    $('loadlabel').after(b);
  }
}
if (game) {
  window.__game = game;
  game.load().catch((e) => { console.error(e); $('loadlabel').textContent = 'No se pudo cargar el mapa: ' + e.message; });
}
