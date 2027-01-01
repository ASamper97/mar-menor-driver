// Ajusta la calidad al aparato mientras se juega. Mira los fotogramas de dos en dos segundos y mueve dos cosas: la nitidez
// (`dyn`, escala de píxeles) y el ahorro (0 nada, 1 sin oclusión ambiental, 2 además menos coches, gente y farolas).
// Muchos móviles limitan la página a 30 fotogramas (ahorro de batería, página dentro de otra): eso no es ir lento. Por eso se
// compara con el tope que se ve, no con una cifra fija, y si una subida sienta mal se deshace y se tarda más en volver a probar.
export class Ritmo {
  constructor({ tactil = false, min = tactil ? 0.7 : 0.6, max = 1, dyn = 1 } = {}) { Object.assign(this, { tactil, min, max, dyn, ahorro: 0, tope: 60, D: [], t: 0, bien: 0, mal: 0, espera: 10, desde: 1e9, prueba: false, fps: 0, n: 0 }); }
  // `dt` en segundos reales entre fotogramas; devuelve true cuando hay que aplicar un cambio
  paso(dt) {
    if (dt > 0.5) return false;   // pestaña escondida o carga
    this.D.push(dt); this.t += dt; if (this.t < 2) return false;
    const D = this.D.sort((a, b) => a - b), med = D[D.length >> 1], rapido = D[Math.floor(D.length * 0.1)]; this.fps = D.length / this.t; this.desde += this.t; this.D = []; this.t = 0; this.n++;
    // tope: si los fotogramas más rápidos y los corrientes duran lo mismo y es un múltiplo de la pantalla, manda el reloj y no el trabajo
    const r = 1 / med; this.tope = rapido > med * 0.86 ? [24, 30, 40, 60, 90, 120].find(v => Math.abs(v - r) < v * 0.07) || this.tope : Math.max(r, Math.min(this.tope, 60));
    const meta = Math.min(this.tope, this.tactil ? 40 : 60), lento = this.fps < Math.min(meta * 0.86, this.tope * 0.9 - 1), sobra = this.fps > meta * 0.94;
    if (this.n < 2) return false;
    if (lento) {
      this.bien = 0; if (++this.mal < (this.prueba ? 1 : 2)) return false; this.mal = 0;
      if (this.prueba) { this.prueba = false; this.espera = Math.min(300, this.espera * 3); this.desde = 0; return this.baja(); }   // la última subida no cabía
      this.desde = 0; return this.baja();
    }
    this.mal = 0; if (!sobra) { this.bien = 0; return false; }
    if (this.prueba && this.desde > 8) this.prueba = false;
    if (++this.bien < 3 || this.desde < this.espera) return false; this.bien = 0;
    if (this.ahorro > 0 && this.dyn >= 0.9) { this.ahorro--; } else if (this.dyn < this.max - 1e-3) this.dyn = Math.min(this.max, this.dyn + 0.1); else return false;
    this.prueba = true; this.desde = 0; return true;
  }
  baja() {
    if (this.dyn > 0.85 || (this.ahorro > 1 && this.dyn > this.min)) this.dyn = Math.max(this.min, this.dyn - 0.1); else if (this.ahorro < 2) this.ahorro++; else return false;
    this.dyn = Math.round(this.dyn * 100) / 100; return true;
  }
  get texto() { return `${Math.round(this.fps)} fps${this.dyn < 0.995 || this.ahorro ? ` · ${Math.round(this.dyn * 100)} %${this.ahorro ? ` · ahorro ${this.ahorro}` : ''}` : ''}`; }
}
