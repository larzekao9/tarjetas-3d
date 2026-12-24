import type { Datos } from "./datos.ts";

/**
 * Cajita musical: villancicos de dominio público tocados con WebAudio. No hay archivos ni derechos que pagar.
 * Cada melodía es una lista de [nota MIDI, pulsos]; los acordes van uno por compás.
 */
type Melodia = { bpm: number; compas: number; anacrusa: number; notas: [number, number][]; acordes: string };
const M: Record<Exclude<Datos["musica"], "ninguna">, Melodia> = {
  "noche-de-paz": {
    bpm: 92, compas: 3, anacrusa: 0,
    notas: [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
      [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3],
      [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1.5], [67, .5], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]],
    acordes: "C C C C G G C C F F C C F F C C G G C C C G C C",
  },
  cascabeles: {
    bpm: 176, compas: 4, anacrusa: 0,
    notas: [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, .5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, .5], [77, 1], [76, 1], [76, 1], [76, .5], [76, .5],
      [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2], [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, .5], [76, 4],
      [77, 1], [77, 1], [77, 1.5], [77, .5], [77, 1], [76, 1], [76, 1], [76, .5], [76, .5], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4]],
    acordes: "C C C C F C D G C C C C F C G C",
  },
  "feliz-navidad": {
    bpm: 150, compas: 3, anacrusa: 1,
    notas: [[62, 1], [67, 1], [67, .5], [69, .5], [67, .5], [66, .5], [64, 1], [64, 1], [64, 1], [69, 1], [69, .5], [71, .5], [69, .5], [67, .5], [66, 1], [62, 1], [62, 1],
      [71, 1], [71, .5], [72, .5], [71, .5], [69, .5], [67, 1], [64, 1], [62, .5], [62, .5], [64, 1], [69, 1], [66, 1], [67, 2], [62, 1],
      [67, 1], [67, 1], [67, 1], [66, 2], [66, 1], [67, 1], [66, 1], [64, 1], [62, 2], [69, 1], [71, 1], [69, .5], [69, .5], [67, .5], [67, .5], [74, 1], [62, 1], [62, .5], [62, .5], [64, 1], [69, 1], [66, 1], [67, 3]],
    acordes: "G C A D G C D G G D C D G D D G",
  },
};
const ACORDES: Record<string, number[]> = { C: [48, 55, 64], G: [43, 55, 59], F: [41, 57, 60], D: [50, 57, 66], A: [45, 57, 61] };

export class CajaMusical {
  private ctx: AudioContext | null = null;
  private salida!: GainNode;
  private reloj = 0;
  private cual: Datos["musica"] = "ninguna";
  sonando = false;

  /** Crea el audio en silencio. Es lento en algunos teléfonos: mejor antes del toque que durante la animación. */
  preparar(): AudioContext {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.salida = c.createGain(); this.salida.gain.value = 0.55;
      const eco = c.createDelay(1), vuelta = c.createGain(), filtro = c.createBiquadFilter(), limite = c.createDynamicsCompressor();
      eco.delayTime.value = 0.27; vuelta.gain.value = 0.3; filtro.type = "lowpass"; filtro.frequency.value = 2600;
      this.salida.connect(limite); this.salida.connect(eco); eco.connect(filtro); filtro.connect(vuelta); vuelta.connect(eco); filtro.connect(limite); limite.connect(c.destination);
    }
    return this.ctx;
  }
  /** Debe llamarse desde un toque: los navegadores no dejan sonar nada antes. */
  despertar(): AudioContext { const c = this.preparar(); void c.resume(); return c; }

  private nota(midi: number, t: number, vol: number, dur = 1.7) {
    const c = this.ctx!, f = 440 * 2 ** ((midi - 69) / 12);
    for (const [p, v, d] of [[1, 1, 1], [2, 0.28, 0.6], [4.02, 0.16, 0.25]] as const) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * p;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * d);
      o.connect(g).connect(this.salida); o.start(t); o.stop(t + dur * d + 0.05);
    }
  }

  tocar(cual: Datos["musica"]) {
    this.parar(); this.cual = cual; if (cual === "ninguna") return;
    this.despertar(); this.sonando = true; this.vuelta(this.ctx!.currentTime + 0.25);
  }
  private vuelta(inicio: number) {
    if (!this.sonando || this.cual === "ninguna") return;
    const m = M[this.cual], pulso = 60 / m.bpm;
    // Se agenda poco a poco: así se puede cortar en cualquier momento.
    const cola: { t: number; f: (t: number) => void }[] = []; let p = 0;
    for (const [n, d] of m.notas) { cola.push({ t: inicio + p * pulso, f: (t) => this.nota(n + 12, t, 0.2) }); p += d; }
    const total = p;
    m.acordes.split(" ").forEach((a, i) => ACORDES[a]!.forEach((n, j) => {
      const q = m.anacrusa + i * m.compas + j * (m.compas === 3 ? 1 : 1.33);
      if (q < total) cola.push({ t: inicio + q * pulso, f: (t) => this.nota(n + 12, t, j ? 0.05 : 0.09, 2.2) });
    }));
    cola.sort((a, b) => a.t - b.t);
    const paso = () => {
      const c = this.ctx!.currentTime;
      while (cola.length && cola[0]!.t < c + 0.4) { const n = cola.shift()!; if (n.t > c - 0.1) n.f(Math.max(n.t, c)); }
      if (!cola.length) { window.clearInterval(this.reloj); this.reloj = window.setTimeout(() => this.vuelta(this.ctx!.currentTime + 0.2), (inicio + total * pulso - c + 1.6) * 1000); }
    };
    this.reloj = window.setInterval(paso, 120); paso();
  }
  parar() { this.sonando = false; window.clearInterval(this.reloj); window.clearTimeout(this.reloj); }
  pausarPorVisibilidad(oculta: boolean) { if (this.ctx) void (oculta ? this.ctx.suspend() : this.ctx.resume()); }

  campana(n = 0) { const c = this.despertar(); this.nota([84, 88, 91, 96][n % 4]!, c.currentTime + 0.01, 0.16, 1.2); }
  brillo() { const c = this.despertar(); [84, 88, 91, 96, 100].forEach((n, i) => this.nota(n, c.currentTime + i * 0.07, 0.12, 1.4)); }
  papel(dur = 0.5) {
    const c = this.despertar(), b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = 2300; f.Q.value = 0.6; g.gain.value = 0.16;
    s.connect(f).connect(g).connect(this.salida); s.start();
  }
  crujido() { this.papel(0.09); const c = this.ctx!; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = "triangle"; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g).connect(this.salida); o.start(); o.stop(t + 0.2); }
}
