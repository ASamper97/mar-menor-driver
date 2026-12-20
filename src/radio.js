// Radio del coche: tres emisoras inventadas cuya música se compone y se sintetiza en tiempo real
// con Web Audio (ni grabaciones ni canciones de nadie). Cada «canción» sale de una semilla:
// progresión, motivo de melodía y variaciones cambian cada 32 compases.
const NAMES = ['Brisa', 'Salitre', 'Calima', 'Faro', 'Encañizada', 'Levante', 'Salinas', 'La Manga', 'Isla Grosa', 'Medusa', 'Atardecer', 'Pescador', 'Arena', 'Ola'];
const ADJ = ['de noche', 'en verano', 'lenta', 'del sur', 'azul', 'sin prisa', 'de agosto', 'en la orilla', 'que vuelve', 'eléctrica'];
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s ^= s >>> 16) >>> 0) / 4294967296); }

export const STATIONS = [
  { name: 'Calima FM', style: 'house', bpm: 114, root: 57, prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], scale: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'Onda Salinera', style: 'rumba', bpm: 104, root: 57, prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]], scale: [0, 1, 3, 4, 5, 7, 8, 10] },
  { name: 'Faro 88', style: 'synth', bpm: 96, root: 52, prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], scale: [0, 2, 3, 5, 7, 8, 10] },
];

export class Radio {
  constructor(audio) { this.audio = audio; this.st = -1; this.timer = 0; this.song = 0; this.out = 1; }
  get station() { return this.st >= 0 ? STATIONS[this.st] : null; }
  // N: apaga / siguiente emisora. Devuelve el texto para el aviso.
  next() {
    this.st = this.st + 1 >= STATIONS.length ? -1 : this.st + 1;
    if (this.st < 0) { this.stop(); return 'Radio apagada'; }
    this.start(); return `📻 ${STATIONS[this.st].name} — «${this.title()}»`;
  }
  title() { const r = rng(this.seed() * 7 + 3); return NAMES[(r() * NAMES.length) | 0] + ' ' + ADJ[(r() * ADJ.length) | 0]; }
  seed() { return (this.st + 1) * 1009 + this.song * 31; }
  build() {
    const c = this.audio.ctx; if (!c || this.bus) return !!c;
    this.bus = c.createGain(); this.bus.gain.value = 0;
    this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 16000;
    this.bus.connect(this.tone).connect(this.audio.master);
    // eco para melodía y caja
    this.dl = c.createDelay(1); this.fb = c.createGain(); this.fb.gain.value = 0.32; this.wet = c.createGain(); this.wet.gain.value = 0.3;
    this.dl.connect(this.fb).connect(this.dl); this.dl.connect(this.wet).connect(this.bus);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nb = nb; return true;
  }
  start() {
    if (!this.build()) return;
    const S = STATIONS[this.st], c = this.audio.ctx;
    this.dl.delayTime.value = 60 / S.bpm * 0.75;
    this.newSong(); this.step = 0; this.t0 = c.currentTime + 0.08;
    this.bus.gain.setTargetAtTime(0.32, c.currentTime, 0.2);
    clearInterval(this.timer); this.timer = setInterval(() => this.pump(), 30);
  }
  stop() { clearInterval(this.timer); this.timer = 0; if (this.bus) this.bus.gain.setTargetAtTime(0, this.audio.ctx.currentTime, 0.08); }
  newSong() {
    const S = STATIONS[this.st], r = rng(this.seed());
    // orden de acordes y motivo de 2 compases (16 semicorcheas): índice de escala o silencio
    const p = S.prog.slice(); if (r() < 0.5) p.push(p.shift()); if (r() < 0.35) [p[1], p[2]] = [p[2], p[1]];
    this.prog = p;
    this.motif = Array.from({ length: 32 }, (_, i) => (r() < (i % 4 === 0 ? 0.75 : i % 2 ? 0.28 : 0.45)) ? (r() * 7 | 0) - 1 : null);
    this.var = Array.from({ length: 4 }, () => (r() * 3 | 0) - 1);
    this.fill = r();
  }
  // altavoces: al bajar del coche suena lejos y apagada
  update(inCar, away) {
    if (!this.bus || this.st < 0) return;
    const t = this.audio.ctx.currentTime;
    this.bus.gain.setTargetAtTime(0.32 * (inCar ? 1 : Math.max(0, away) * 0.7), t, 0.15);
    this.tone.frequency.setTargetAtTime(inCar ? 16000 : 900, t, 0.15);
  }
  pump() {
    const c = this.audio.ctx; if (!c || this.st < 0) return;
    const S = STATIONS[this.st], sx = 60 / S.bpm / 4;
    while (this.t0 < c.currentTime + 0.15) {
      if (this.t0 < c.currentTime - 0.3) { this.t0 = c.currentTime + 0.05; }   // pestaña dormida: no recuperar notas atrasadas
      this.play(S, this.step, this.t0, sx);
      this.t0 += sx; this.step++;
      if (this.step % (16 * 32) === 0) { this.song++; this.newSong(); this.onSong?.(`📻 ${S.name} — «${this.title()}»`); }
    }
  }
  play(S, n, t, sx) {
    const b16 = n % 16, bar = (n >> 4), sec = (bar >> 3) % 4, chord = this.prog[bar % 4], R = S.root;
    const intro = (bar % 32) < 2, breakdown = sec === 2 && S.style !== 'rumba';
    const swing = S.style === 'rumba' && n % 2 ? sx * 0.12 : 0; t += swing;
    if (S.style === 'house') {
      if (b16 % 4 === 0 && !breakdown) this.kick(t, 1);
      if (b16 % 4 === 2 && !intro) this.hat(t, 0.5, 0.06);
      if (b16 % 2 === 1 && !intro) this.hat(t, 0.12, 0.025);
      if ((b16 === 4 || b16 === 12) && !intro && !breakdown) this.clap(t, 0.5);
      if (b16 % 16 === 0) this.pad(t, chord.map((k) => R + 12 + k), sx * 16, 'sawtooth', 0.05, breakdown ? 2400 : 1200);
      if (!intro && !breakdown && [0, 3, 6, 10, 14].includes(b16)) this.bass(t, R - 12 + chord[0] + (b16 === 10 ? 12 : 0), sx * 1.6);
      if (!intro && b16 % 2 === 0) this.pluck(t, R + 24 + chord[(n >> 1) % 3], 0.05, sx * 1.5, 'square', 2600);
      this.lead(S, n, t, sx, 24, 'triangle', sec >= 1);
    } else if (S.style === 'rumba') {
      if (b16 === 0 || b16 === 8) this.kick(t, 0.8);
      if (!intro && [0, 3, 6, 8, 11, 14].includes(b16)) this.clap(t, b16 % 8 === 0 ? 0.25 : 0.42);
      if (b16 % 2 === 0 && !intro) this.hat(t, 0.08, 0.03);
      // guitarra a ventilador: rasgueo abajo-arriba con acento en el tresillo de la rumba
      if ([0, 3, 4, 6, 8, 11, 12, 14].includes(b16)) this.strum(t, chord.map((k) => R + k).concat([R + 12 + chord[0]]), [0, 6, 8, 14].includes(b16) ? 0.13 : 0.08, b16 % 4 === 3);
      if ([0, 6, 8, 14].includes(b16) && !intro) this.bass(t, R - 12 + chord[b16 === 6 || b16 === 14 ? 2 : 0], sx * 2);
      if (sec !== 0) this.lead(S, n, t, sx, 12, 'sawtooth', true, 1800);
    } else {
      if ((b16 === 0 || b16 === 8 || (b16 === 10 && this.fill > 0.5)) && !breakdown) this.kick(t, 0.9);
      if ((b16 === 4 || b16 === 12) && !intro) this.snare(t, 0.55);
      if (b16 % 2 === 0 && !intro) this.hat(t, 0.1, 0.04);
      if (b16 % 16 === 0) this.pad(t, chord.map((k) => R + 12 + k).concat([R + 24 + chord[1]]), sx * 16, 'sawtooth', 0.045, 1600);
      if (!breakdown && b16 % 2 === 0) this.bass(t, R - 12 + chord[0] + (b16 % 4 === 2 ? 12 : 0), sx * 1.4);
      this.lead(S, n, t, sx, 24, 'square', sec !== 0, 2200);
    }
  }
  lead(S, n, t, sx, oct, type, on, cut = 3000) {
    if (!on) return;
    const i = n % 32, bar = n >> 4, k = this.motif[i]; if (k == null) return;
    const sc = S.scale, deg = k + this.var[(bar >> 1) % 4] + 7;
    const m = S.root + oct + sc[((deg % sc.length) + sc.length) % sc.length] + 12 * (Math.floor(deg / sc.length) - 1);
    this.pluck(t, m, 0.07, sx * (this.motif[(i + 1) % 32] == null ? 2.2 : 1.1), type, cut, true);
  }
  // —— instrumentos ——
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  kick(t, v) { const c = this.audio.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); this.env(g, t, 0.004, 0.9 * v, 0.3); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.36); }
  noise(t, dur, type, f, q, v, dest = this.bus) { const c = this.audio.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; fl.type = type; fl.frequency.value = f; fl.Q.value = q; this.env(g, t, 0.002, v, dur); s.connect(fl).connect(g).connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); return g; }
  hat(t, v, d) { this.noise(t, d, 'highpass', 7500, 0.7, v * 0.5); }
  clap(t, v) { for (let k = 0; k < 3; k++) this.noise(t + k * 0.011, 0.05 + (k === 2 ? 0.08 : 0), 'bandpass', 1400, 1.2, v * 0.6); }
  snare(t, v) { this.noise(t, 0.18, 'bandpass', 1900, 0.8, v * 0.7).connect(this.dl); const c = this.audio.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 185; this.env(g, t, 0.002, v * 0.4, 0.09); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.15); }
  bass(t, m, d) { const c = this.audio.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(m); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + d); this.env(g, t, 0.008, 0.22, d); o.connect(f).connect(g).connect(this.bus); o.start(t); o.stop(t + d + 0.05); }
  pluck(t, m, v, d, type, cut, echo) { const c = this.audio.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = mtof(m); f.type = 'lowpass'; f.frequency.value = cut; this.env(g, t, 0.006, v, d); o.connect(f).connect(g).connect(this.bus); if (echo) g.connect(this.dl); o.start(t); o.stop(t + d + 0.05); }
  pad(t, ms, d, type, v, cut) {
    const c = this.audio.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + d); f.connect(g).connect(this.bus);
    for (const m of ms) for (const det of [-7, 7]) { const o = c.createOscillator(); o.type = type; o.frequency.value = mtof(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + 0.05); }
  }
  strum(t, ms, v, up) {
    const order = up ? ms.slice().reverse() : ms;
    order.forEach((m, i) => this.pluck(t + i * 0.012, m + 12, v * (up ? 0.6 : 1), 0.32, 'triangle', 2400));
  }
}
