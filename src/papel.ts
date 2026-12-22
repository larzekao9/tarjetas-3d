import type { Datos, Encuadre } from "./datos.ts";

/** Todo lo que se "imprime" en papel: portada con lámina dorada, cielos, marcos, letrero y sobre. */
export const FUENTES: Record<Datos["letra"], { css: string; escala: number }> = {
  caligrafia: { css: '"Great Vibes"', escala: 1.12 },
  clasica: { css: '"Playfair Display"', escala: 0.8 },
  cuento: { css: '700 X "Mountains of Christmas"', escala: 0.98 },
  manuscrita: { css: '700 X "Caveat"', escala: 1.05 },
};
export const fuente = (l: Datos["letra"], px: number): string => {
  const f = FUENTES[l].css, t = `${Math.round(px * FUENTES[l].escala)}px`;
  return f.includes("X") ? f.replace("X", t) : `${t} ${f}`;
};
export const cargarFuentes = () =>
  Promise.all([...(Object.keys(FUENTES) as Datos["letra"][]).map((l) => document.fonts.load(fuente(l, 40), "Áñ Feliz")), document.fonts.load('400 40px "Caveat"', "Áñ")]);

export const TINTAS: Record<Datos["color"], { papel: string; lamina: string; oscuro: boolean }> = {
  lacre: { papel: "#8f1a28", lamina: "#e9c070", oscuro: true },
  pino: { papel: "#15463a", lamina: "#e6c57c", oscuro: true },
  medianoche: { papel: "#1b2d5c", lamina: "#e3d3a0", oscuro: true },
  uva: { papel: "#57203f", lamina: "#efbf9a", oscuro: true },
  kraft: { papel: "#c4965e", lamina: "#7a1a22", oscuro: false },
  nieve: { papel: "#f1ede6", lamina: "#b98a35", oscuro: false },
};

type Ctx = CanvasRenderingContext2D;
export function lienzo(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  return [c, c.getContext("2d")!];
}
/** Azar repetible: el mismo dibujo en cada pantalla. */
export function azar(semilla: number) {
  let s = semilla;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

let grano: HTMLCanvasElement | null = null;
export function fibra(x: Ctx, fuerza = 0.09) {
  if (!grano) {
    const [c, g] = lienzo(256, 256), d = g.createImageData(256, 256), r = azar(7);
    for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); grano = c;
  }
  x.save(); x.globalAlpha = fuerza; x.globalCompositeOperation = "overlay"; x.fillStyle = x.createPattern(grano, "repeat")!;
  x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.restore();
}

export function copo(x: Ctx, cx: number, cy: number, r: number, giro = 0) {
  x.save(); x.translate(cx, cy); x.rotate(giro); x.lineWidth = Math.max(1.5, r * 0.08); x.lineCap = "round"; x.beginPath();
  for (let i = 0; i < 6; i++) {
    x.moveTo(0, 0); x.lineTo(0, -r);
    for (const [d, l] of [[0.45, 0.24], [0.72, 0.2]] as const) { x.moveTo(-r * l, -r * (d + l * 0.8)); x.lineTo(0, -r * d); x.lineTo(r * l, -r * (d + l * 0.8)); }
    x.rotate(Math.PI / 3);
  }
  x.stroke(); x.restore();
}
export function estrella(x: Ctx, cx: number, cy: number, r: number, puntas = 4, hueco = 0.28) {
  x.beginPath();
  for (let i = 0; i < puntas * 2; i++) { const a = (i * Math.PI) / puntas - Math.PI / 2, q = i % 2 ? r * hueco : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
  x.closePath(); x.fill();
}
function acebo(x: Ctx, cx: number, cy: number, r: number, giro: number) {
  x.save(); x.translate(cx, cy); x.rotate(giro);
  for (const s of [-1, 1]) {
    x.save(); x.rotate(s * 0.95); x.beginPath(); x.moveTo(0, 0);
    x.quadraticCurveTo(r * 0.42, -r * 0.28, r * 0.2, -r * 0.42); x.quadraticCurveTo(r * 0.46, -r * 0.62, r * 0.16, -r * 0.74); x.quadraticCurveTo(r * 0.14, -r * 0.9, 0, -r);
    x.quadraticCurveTo(-r * 0.14, -r * 0.9, -r * 0.16, -r * 0.74); x.quadraticCurveTo(-r * 0.46, -r * 0.62, -r * 0.2, -r * 0.42); x.quadraticCurveTo(-r * 0.42, -r * 0.28, 0, 0);
    x.stroke(); x.beginPath(); x.moveTo(0, -r * 0.1); x.lineTo(0, -r * 0.85); x.stroke(); x.restore();
  }
  for (const [a, b] of [[-0.12, 0.08], [0.12, 0.08], [0, -0.1]] as const) { x.beginPath(); x.arc(a * r, b * r, r * 0.12, 0, 7); x.fill(); }
  x.restore();
}

/** Parte el texto en renglones que quepan y baja el tamaño si hace falta. */
export function ajustar(x: Ctx, texto: string, letra: Datos["letra"], px: number, ancho: number, maxLineas: number): { lineas: string[]; px: number } {
  for (let p = px; ; p *= 0.92) {
    x.font = fuente(letra, p);
    const lineas: string[] = []; let l = "";
    for (const w of texto.trim().split(/\s+/)) { const t = l ? `${l} ${w}` : w; if (l && x.measureText(t).width > ancho) { lineas.push(l); l = w; } else l = t; }
    if (l) lineas.push(l);
    if (p < 18 || (lineas.length <= maxLineas && lineas.every((s) => x.measureText(s).width <= ancho))) return { lineas, px: p };
  }
}

export const W_PORTADA = 1024, H_PORTADA = 1176;
/** Portada. Devuelve el color y el mapa de lámina: donde es dorada, el 3D la trata como metal y refleja la luz. */
export function portada(d: Datos, emblema: CanvasImageSource & { width: number; height: number }): { color: HTMLCanvasElement; metal: HTMLCanvasElement } {
  const t = TINTAS[d.color];
  const pintar = (metal: boolean) => {
    const [c, x] = lienzo(W_PORTADA, H_PORTADA), W = W_PORTADA, H = H_PORTADA;
    const foil = metal ? "rgb(0,70,255)" : t.lamina;
    x.fillStyle = metal ? "rgb(0,225,0)" : t.papel; x.fillRect(0, 0, W, H);
    if (!metal) fibra(x, 0.22);
    x.strokeStyle = x.fillStyle = foil;

    // Patrón: vive en los bordes para dejar respirar el título
    const r = azar(21), libre = (px: number, py: number) => Math.hypot((px - W / 2) / 390, (py - H * 0.5) / 470) > 1;
    x.save(); x.beginPath(); x.rect(58, 58, W - 116, H - 116); x.clip();
    if (d.patron === "rayas") {
      x.lineWidth = 3; for (let i = 58; i < W; i += 33) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
      x.fillStyle = metal ? "rgb(0,225,0)" : t.papel; x.beginPath(); x.ellipse(W / 2, H / 2, 400, 480, 0, 0, 7); x.fill();
      x.fillStyle = foil; x.lineWidth = 5; x.beginPath(); x.ellipse(W / 2, H / 2, 385, 465, 0, 0, 7); x.stroke();
    } else if (d.patron !== "liso") {
      for (let fy = 0; fy < 10; fy++) for (let fx = 0; fx < 8; fx++) {
        const px = 90 + fx * 122 + (fy % 2) * 60 + (r() - 0.5) * 26, py = 96 + fy * 112 + (r() - 0.5) * 26, q = 24 + r() * 24, g = r() * 6;
        if (!libre(px, py)) continue;
        x.lineWidth = 3;
        if (d.patron === "copos") copo(x, px, py, q, g);
        else if (d.patron === "acebo") acebo(x, px, py, q * 1.15, g);
        else estrella(x, px, py, q * 0.72, r() > 0.5 ? 4 : 5, r() > 0.5 ? 0.28 : 0.45);
      }
    }
    x.restore();

    x.lineWidth = 7; x.strokeRect(36, 36, W - 72, H - 72); x.lineWidth = 2.5; x.strokeRect(52, 52, W - 104, H - 104);

    const { lineas, px } = ajustar(x, d.titulo || "Feliz Navidad", d.letra, 172, 660, 3);
    x.font = fuente(d.letra, px); x.textAlign = "center"; x.textBaseline = "middle";
    const alto = px * 1.02, y0 = H * 0.36 - ((lineas.length - 1) * alto) / 2;
    lineas.forEach((l, i) => x.fillText(l, W / 2, y0 + i * alto));

    const k = Math.min(400 / emblema.width, 290 / emblema.height), ew = emblema.width * k, eh = emblema.height * k;
    if (metal) { x.fillStyle = "rgb(0,225,0)"; x.fillRect(W / 2 - ew / 2, H * 0.69 - eh / 2, ew, eh); }
    else { x.save(); x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 22; x.shadowOffsetY = 10; x.drawImage(emblema, W / 2 - ew / 2, H * 0.69 - eh / 2, ew, eh); x.restore(); }
    return c;
  };
  return { color: pintar(false), metal: pintar(true) };
}

function colina(x: Ctx, base: number, amp: number, color: string, semilla: number, borde = "rgba(255,255,255,.55)") {
  const r = azar(semilla), W = x.canvas.width, H = x.canvas.height, a = r() * 6, b = r() * 6;
  const f = (i: number) => base + Math.sin(i / 190 + a) * amp + Math.sin(i / 83 + b) * amp * 0.35;
  x.save(); x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 26; x.shadowOffsetY = -6; x.fillStyle = color;
  x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, f(i)); x.lineTo(W, H); x.fill(); x.restore();
  x.strokeStyle = borde; x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= W; i += 8) x.lineTo(i, f(i)); x.stroke();
}

/** Página de atrás: el cielo de cada escenario, en capas de papel. */
export function cielo(escena: Datos["escena"]): HTMLCanvasElement {
  const [c, x] = lienzo(1024, 1176), r = azar(escena.length * 31), W = 1024, H = 1176;
  const g = x.createLinearGradient(0, 0, 0, H);
  const paradas = { jengibre: ["#b8323f", "#e58d84", "#f7d6c4"], noche: ["#101c46", "#27428a", "#6f8fc9"], pesebre: ["#1c1a4b", "#6a3a72", "#f0a75f"], santacruz: ["#13214f", "#4b3f86", "#f2925c"] }[escena];
  paradas.forEach((p, i) => g.addColorStop(i / 2, p)); x.fillStyle = g; x.fillRect(0, 0, W, H);

  if (escena === "jengibre") {
    x.strokeStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 34; i++) copo(x, r() * W, 130 + r() * 800, 14 + r() * 34, r() * 6);
    // Glaseado que chorrea desde arriba
    x.save(); x.shadowColor = "rgba(90,10,20,.4)"; x.shadowBlur = 20; x.shadowOffsetY = 9; x.fillStyle = "#fffaf4"; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 70);
    for (let i = 0; i < 9; i++) { const a = (i * W) / 9, b = ((i + 1) * W) / 9, l = 105 + r() * 85; x.bezierCurveTo(a + 8, l * 1.25, b - 8, l * 1.25, b, 70); }
    x.lineTo(W, 0); x.fill(); x.restore();
    const dulces = ["#d8313f", "#2f8f5b", "#f0b43c", "#4aa3b8"];
    for (let i = 0; i < 18; i++) { x.fillStyle = dulces[i % 4]!; x.beginPath(); x.ellipse(28 + i * 57, 34 + (i % 2) * 22, 13, 10, i, 0, 7); x.fill(); }
    colina(x, 860, 40, "#f6c9bb", 3); colina(x, 980, 30, "#fdeee6", 9);
  } else if (escena === "noche") {
    const halo = x.createRadialGradient(700, 330, 90, 700, 330, 420); halo.addColorStop(0, "rgba(255,240,190,.75)"); halo.addColorStop(1, "rgba(255,240,190,0)");
    x.fillStyle = halo; x.fillRect(0, 0, W, H);
    x.save(); x.shadowColor = "rgba(0,0,20,.5)"; x.shadowBlur = 24; x.fillStyle = "#fdf0c8"; x.beginPath(); x.arc(700, 330, 165, 0, 7); x.fill(); x.restore();
    x.fillStyle = "rgba(214,186,120,.35)"; for (const [a, b, q] of [[650, 290, 32], [745, 365, 44], [720, 255, 18], [640, 390, 20]] as const) { x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); }
    x.fillStyle = "#fff6d8"; for (let i = 0; i < 90; i++) { const a = r() * W, b = r() * 820; if (Math.hypot(a - 700, b - 330) > 200) estrella(x, a, b, 3 + r() * 13, 4, 0.22); }
    colina(x, 800, 60, "#3f63a8", 4); colina(x, 910, 42, "#86a8da", 12); colina(x, 1010, 26, "#dce8f8", 5);
  } else if (escena === "santacruz") {
    x.fillStyle = "#ffe9b0"; for (let i = 0; i < 110; i++) estrella(x, r() * W, r() * 620, 2 + r() * 10, 4, 0.2);
    colina(x, 850, 26, "#2f5a4a", 6); colina(x, 930, 22, "#3f7a58", 3); colina(x, 1020, 18, "#74a869", 8);
  } else {
    x.fillStyle = "#ffe9b0"; for (let i = 0; i < 120; i++) estrella(x, r() * W, r() * 760, 2 + r() * 11, 4, 0.2);
    const haz = x.createLinearGradient(0, 180, 0, 1000); haz.addColorStop(0, "rgba(255,226,140,.6)"); haz.addColorStop(1, "rgba(255,226,140,0)");
    x.fillStyle = haz; x.beginPath(); x.moveTo(480, 200); x.lineTo(544, 200); x.lineTo(760, 1040); x.lineTo(264, 1040); x.fill();
    colina(x, 800, 46, "#a4574f", 6, "rgba(255,220,170,.5)");
    x.fillStyle = "#7d3f45"; for (const [a, b, w, h] of [[60, 845, 90, 130], [140, 815, 70, 160], [205, 860, 110, 110], [780, 850, 90, 120], [860, 810, 64, 160], [915, 855, 90, 110]] as const) {
      x.fillRect(a, b, w, h); x.beginPath(); x.arc(a + w / 2, b, w * 0.34, Math.PI, 0); x.fill(); x.fillStyle = "#ffd27a"; x.fillRect(a + w / 2 - 8, b + 34, 16, 24); x.fillStyle = "#7d3f45";
    }
    colina(x, 950, 34, "#d3935c", 2, "rgba(255,235,200,.6)"); colina(x, 1040, 20, "#ecc489", 8, "rgba(255,245,220,.7)");
  }
  fibra(x, 0.2);
  return c;
}

export function suelo(escena: Datos["escena"]): HTMLCanvasElement {
  const [c, x] = lienzo(1024, 1176), r = azar(50);
  const [a, b] = { jengibre: ["#fff6ee", "#f7d9cb"], noche: ["#eaf2ff", "#b9cff0"], pesebre: ["#f0cd96", "#cf935a"], santacruz: ["#f3dcbc", "#d3a27c"] }[escena] as [string, string];
  const g = x.createRadialGradient(512, 588, 100, 512, 588, 820); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 1024, 1176);
  if (escena === "pesebre") { x.strokeStyle = "rgba(255,240,190,.5)"; x.lineWidth = 3; for (let i = 0; i < 240; i++) { const p = r() * 1024, q = r() * 1176, t = r() * 3; x.beginPath(); x.moveTo(p, q); x.lineTo(p + Math.cos(t) * 30, q + Math.sin(t) * 14); x.stroke(); } }
  else { x.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 260; i++) { x.beginPath(); x.arc(r() * 1024, r() * 1176, 1 + r() * 4, 0, 7); x.fill(); } }
  x.strokeStyle = "rgba(120,60,40,.18)"; x.lineWidth = 3; x.setLineDash([16, 12]); x.strokeRect(40, 40, 944, 1096);
  fibra(x, 0.18);
  return c;
}

/** Una foto montada en su marco. Sin foto, el editor muestra el hueco. */
type Imagen = CanvasImageSource & { width: number; height: number };
/** Medidas del marco y del hueco donde va la foto. */
export function hueco(marco: Datos["marco"]) {
  const pol = marco === "polaroid", W = 480, H = pol ? 580 : 540, m = pol ? 34 : 56;
  return { W, H, m, fw: W - m * 2, fh: pol ? 418 : H - m * 2 };
}
/** Tamaño y lugar de la foto dentro del hueco. Nunca deja un borde vacío si la foto alcanza para taparlo. */
export function encuadrar(foto: { width: number; height: number }, marco: Datos["marco"], e: Encuadre | null) {
  const { fw, fh } = hueco(marco), llena = Math.max(fw / foto.width, fh / foto.height), k = llena * (e?.z ?? 1), w = foto.width * k, h = foto.height * k;
  const eje = (hueco: number, largo: number, centro: number) => (largo <= hueco ? (hueco - largo) / 2 : Math.min(0, Math.max(hueco - largo, hueco / 2 - centro * largo)));
  // En automático se prefiere la parte de arriba, donde suelen estar las caras.
  return { x: eje(fw, w, e?.x ?? 0.5), y: e ? eje(fh, h, e.y) : (fh - h) * 0.35, w, h, entera: Math.min(fw / foto.width, fh / foto.height) / llena };
}
export function pintarFoto(x: CanvasRenderingContext2D, foto: Imagen, marco: Datos["marco"], e: Encuadre | null) {
  const { m, fw, fh } = hueco(marco), p = encuadrar(foto, marco, e);
  x.save(); x.beginPath(); x.rect(m, m, fw, fh); x.clip(); x.fillStyle = "#fffaf0"; x.fillRect(m, m, fw, fh); x.drawImage(foto, m + p.x, m + p.y, p.w, p.h);
  const s = x.createLinearGradient(0, m, 0, m + 30); s.addColorStop(0, "rgba(0,0,0,.35)"); s.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = s; x.fillRect(m, m, fw, 30); x.restore();
}
export function enmarcar(foto: Imagen | null, marco: Datos["marco"], n: number, encuadre: Encuadre | null = null): HTMLCanvasElement {
  const pol = marco === "polaroid", { W, H, m, fw, fh } = hueco(marco), [c, x] = lienzo(W, H);
  if (pol) { x.fillStyle = "#fffdf8"; x.fillRect(0, 0, W, H); fibra(x, 0.12); }
  else if (marco === "dorado") {
    const g = x.createLinearGradient(0, 0, W, H); ["#8a5a17", "#f3d58a", "#b27c26", "#fbe7ad", "#8f5d18"].forEach((p, i) => g.addColorStop(i / 4, p));
    x.fillStyle = g; x.beginPath(); x.roundRect(0, 0, W, H, 18); x.fill();
    x.strokeStyle = "rgba(90,50,5,.55)"; x.lineWidth = 4; x.strokeRect(16, 16, W - 32, H - 32); x.strokeStyle = "rgba(255,245,205,.9)"; x.lineWidth = 3; x.strokeRect(22, 22, W - 44, H - 44);
    x.fillStyle = "#fff0bf"; for (const [a, b] of [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]] as const) estrella(x, a, b, 24, 8, 0.5);
    x.fillStyle = "#fffaf0"; x.fillRect(m - 12, m - 12, fw + 24, fh + 24);
  } else {
    x.save(); x.beginPath(); x.roundRect(0, 0, W, H, 34); x.clip(); x.fillStyle = "#fffaf6"; x.fillRect(0, 0, W, H); x.fillStyle = "#cf2335";
    for (let i = -H; i < W + H; i += 62) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 31, 0); x.lineTo(i + 31 - H, H); x.lineTo(i - H, H); x.fill(); }
    x.fillStyle = "#fffaf6"; x.fillRect(m - 12, m - 12, fw + 24, fh + 24); x.restore();
  }
  if (foto) { pintarFoto(x, foto, marco, encuadre); return c; }
  x.fillStyle = "#d9e3dd"; x.fillRect(m, m, fw, fh); x.fillStyle = "#4d6a60"; x.font = '600 38px "Bricolage Grotesque Variable", sans-serif'; x.textAlign = "center"; x.fillText(`Tu foto ${n}`, W / 2, m + fh / 2);
  const s = x.createLinearGradient(0, m, 0, m + 30); s.addColorStop(0, "rgba(0,0,0,.35)"); s.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = s; x.fillRect(m, m, fw, 30);
  return c;
}

/** Máscara de lo que alumbra de noche: ventanas, faroles y dorados. El resto apenas se insinúa. */
export function encendido(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const [c, x] = lienzo(img.width, img.height); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i]!, g = p[i + 1]!, b = p[i + 2]!, k = Math.max(0.05, Math.min(1, (r - 205) / 35) * Math.min(1, Math.max(0, (g - 150) / 45)) * Math.min(1, Math.max(0, (r - b - 55) / 45)));
    p[i] = r * k; p[i + 1] = g * k * 0.86; p[i + 2] = b * k * 0.6; p[i + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c;
}

/** Cinta de papel con el título, al frente de la escena. */
export function letrero(d: Datos): HTMLCanvasElement {
  const [c, x] = lienzo(1100, 270), t = TINTAS[d.color];
  const cinta = t.oscuro ? t.papel : t.lamina;
  x.fillStyle = "rgba(0,0,0,.0)"; x.clearRect(0, 0, 1100, 270);
  const cola = (s: number) => { x.save(); x.translate(550, 0); x.scale(s, 1); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(360, 74); x.lineTo(546, 74); x.lineTo(496, 162); x.lineTo(546, 252); x.lineTo(360, 252); x.fill();
    x.fillStyle = cinta; x.beginPath(); x.moveTo(360, 84); x.lineTo(526, 84); x.lineTo(480, 162); x.lineTo(526, 242); x.lineTo(360, 242); x.fill(); x.fillStyle = "rgba(0,0,0,.32)"; x.fillRect(360, 84, 82, 158); x.restore(); };
  cola(1); cola(-1);
  x.fillStyle = "#fff"; x.beginPath(); x.roundRect(92, 14, 916, 208, 14); x.fill();
  x.fillStyle = cinta; x.beginPath(); x.roundRect(103, 25, 894, 186, 9); x.fill();
  x.strokeStyle = "rgba(255,240,200,.75)"; x.lineWidth = 3; x.setLineDash([12, 9]); x.strokeRect(118, 40, 864, 156); x.setLineDash([]);
  x.fillStyle = "#fff6df"; x.textAlign = "center"; x.textBaseline = "middle";
  const { lineas, px } = ajustar(x, d.titulo || "Feliz Navidad", d.letra, 124, 800, 1); x.font = fuente(d.letra, px); x.fillText(lineas.join(" "), 550, 122);
  return c;
}

/** Frente del sobre con el nombre de quien lo recibe. */
export function sobre(para: string): HTMLCanvasElement {
  const [c, x] = lienzo(1024, 1176); x.fillStyle = "#e9dcc4"; x.fillRect(0, 0, 1024, 1176); fibra(x, 0.24);
  for (let i = 0; i < 34; i++) { x.fillStyle = ["#a81f2f", "#f6efe0", "#1d5a48", "#f6efe0"][i % 4]!; x.beginPath(); const a = i * 44 - 100; x.moveTo(a, 1176); x.lineTo(a + 44, 1176); x.lineTo(a + 72, 1140); x.lineTo(a + 28, 1140); x.fill(); }
  x.textAlign = "center"; x.fillStyle = "#5b2a22"; x.font = '400 54px "Caveat"'; x.fillText("Para", 512, 800);
  const { lineas, px } = ajustar(x, para || "ti", "caligrafia", 150, 820, 2); x.font = fuente("caligrafia", px); lineas.forEach((l, i) => x.fillText(l, 512, 930 + i * px));
  return c;
}

export function cartita(): HTMLCanvasElement {
  const [c, x] = lienzo(420, 300); x.fillStyle = "#fff"; x.beginPath(); x.roundRect(0, 0, 420, 300, 16); x.fill(); x.fillStyle = "#f3e6cc"; x.beginPath(); x.roundRect(11, 11, 398, 278, 9); x.fill();
  x.strokeStyle = "#c9a76f"; x.lineWidth = 5; x.beginPath(); x.moveTo(14, 18); x.lineTo(210, 172); x.lineTo(406, 18); x.stroke(); x.beginPath(); x.moveTo(14, 284); x.lineTo(160, 134); x.moveTo(406, 284); x.lineTo(260, 134); x.stroke();
  x.fillStyle = "#b3202f"; x.beginPath(); x.arc(210, 168, 42, 0, 7); x.fill(); x.fillStyle = "#f6d9a0"; estrella(x, 210, 168, 25, 5, 0.45);
  return c;
}
