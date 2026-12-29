// Sonido sintetizado en tiempo real: motor, neumáticos, viento, olas, choques, claxon y sirena.
export class Audio {
  constructor() { this.ctx = null; this.enabled = true; this.vol = 0.7; }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.vol; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.connect(this.master);
    // motor: dos osciladores con armónicos + ruido de admisión, distorsión suave y filtro
    this.eng = c.createGain(); this.eng.gain.value = 0;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = 2;
    const shaper = c.createWaveShaper(); const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 2.5); }
    shaper.curve = curve;
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = c.createOscillator(); this.o2.type = 'square';
    this.o3 = c.createOscillator(); this.o3.type = 'triangle';
    const g1 = c.createGain(); g1.gain.value = 0.5; const g2 = c.createGain(); g2.gain.value = 0.22; const g3 = c.createGain(); g3.gain.value = 0.35;
    this.o1.connect(g1).connect(shaper); this.o2.connect(g2).connect(shaper); this.o3.connect(g3).connect(shaper);
    shaper.connect(this.lp).connect(this.eng).connect(comp);
    for (const o of [this.o1, this.o2, this.o3]) o.start();
    // ruido blanco compartido
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };
    this.noiseBuf = nb;
    // neumáticos
    this.tire = c.createGain(); this.tire.gain.value = 0;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 6; this.tireBp = bp;
    noise().connect(bp).connect(this.tire).connect(comp);
    // viento y rodadura
    this.wind = c.createGain(); this.wind.gain.value = 0;
    const wl = c.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 600;
    noise().connect(wl).connect(this.wind).connect(comp);
    // olas: ruido marrón modulado
    this.waves = c.createGain(); this.waves.gain.value = 0;
    const wlp = c.createBiquadFilter(); wlp.type = 'lowpass'; wlp.frequency.value = 450;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.12; const lfoG = c.createGain(); lfoG.gain.value = 0.5;
    const wmod = c.createGain(); wmod.gain.value = 0.5; lfo.connect(lfoG).connect(wmod.gain); lfo.start();
    noise().connect(wlp).connect(wmod).connect(this.waves).connect(comp);
    // lluvia
    this.rain = c.createGain(); this.rain.gain.value = 0;
    const rh = c.createBiquadFilter(); rh.type = 'highpass'; rh.frequency.value = 2500;
    noise().connect(rh).connect(this.rain).connect(comp);
    // sirena
    this.siren = c.createGain(); this.siren.gain.value = 0;
    this.so = c.createOscillator(); this.so.type = 'square'; const sl = c.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = 1800;
    this.so.connect(sl).connect(this.siren).connect(comp); this.so.start();
    // camión: hidráulico del brazo y aviso de marcha atrás
    this.hyd = c.createGain(); this.hyd.gain.value = 0; const ho = c.createOscillator(); ho.type = 'sawtooth'; ho.frequency.value = 118; const hl = c.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 520;
    ho.connect(hl).connect(this.hyd).connect(comp); ho.start();
    this.bip = c.createGain(); this.bip.gain.value = 0; const bo = c.createOscillator(); bo.type = 'square'; bo.frequency.value = 1180; const bl = c.createBiquadFilter(); bl.type = 'lowpass'; bl.frequency.value = 2200;
    bo.connect(bl).connect(this.bip).connect(comp); bo.start();
    this.comp = comp;
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  update(car, ctx) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k);
    const truck = car.spec.style === 'truck', rpm = car.rpm, f = rpm / 60 * (truck ? 1.1 : car.spec.style === 'coupe' || car.spec.style === 'cabrio' ? 4 : 2);
    s(this.o1.frequency, f); s(this.o2.frequency, f * 0.5); s(this.o3.frequency, f * 2.01);
    s(this.lp.frequency, 380 + car.throttle * 2200 + rpm * 0.25);
    s(this.eng.gain, (0.11 + car.throttle * 0.16) * (car.inWater ? 0.2 : 1));
    s(this.tire.gain, Math.min(0.35, car.slip * 0.4) * (car.surface === 'asphalt' ? 1 : 0.25));
    s(this.tireBp.frequency, car.surface === 'asphalt' ? 1300 + car.speed * 8 : 500);
    s(this.wind.gain, Math.min(0.25, (car.speed / 50) ** 2 * 0.25) + (car.surface !== 'asphalt' ? Math.min(0.15, car.speed / 80) : 0));
    s(this.hyd.gain, (ctx.hydro || 0) * 0.09, 0.08);
    s(this.bip.gain, truck && car.gear === -1 && t % 1 < 0.5 ? 0.035 : 0, 0.008);
    s(this.waves.gain, ctx.coast * 0.35, 0.5);
    s(this.rain.gain, ctx.rain * 0.12, 0.5);
    if (ctx.siren) { s(this.siren.gain, ctx.siren * 0.06); this.so.frequency.setValueAtTime(Math.sin(t * 5) > 0 ? 960 : 720, t); } else s(this.siren.gain, 0);
  }
  thump(k) {
    if (!this.ctx || k < 0.05) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300 + k * 600;
    const g = c.createGain(); g.gain.setValueAtTime(Math.min(1, k * 1.4), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    s.connect(lp).connect(g).connect(this.comp); s.start(t); s.stop(t + 0.4);
  }
  horn(on) {
    if (!this.ctx) return;
    if (on && !this.hornO) {
      const c = this.ctx; this.hornO = [c.createOscillator(), c.createOscillator()]; this.hornG = c.createGain(); this.hornG.gain.value = 0.12;
      this.hornO[0].frequency.value = 392; this.hornO[1].frequency.value = 494;
      for (const o of this.hornO) { o.type = 'square'; o.connect(this.hornG); o.start(); }
      this.hornG.connect(this.comp);
    } else if (!on && this.hornO) { for (const o of this.hornO) o.stop(); this.hornG.disconnect(); this.hornO = null; }
  }
  chime() {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    [660, 880, 1320].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(0.2, t + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.5);
      o.connect(g).connect(this.comp); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.6); });
  }
}
