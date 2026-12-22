/** Lo que el comprador personaliza. Lo comparten el navegador y el servidor. */
export const ESCENAS = ["jengibre", "noche", "pesebre", "santacruz"] as const;
export const COLORES = ["lacre", "pino", "medianoche", "uva", "kraft", "nieve"] as const;
export const PATRONES = ["copos", "rayas", "acebo", "estrellas", "liso"] as const;
export const LETRAS = ["caligrafia", "clasica", "cuento", "manuscrita"] as const;
export const MARCOS = ["dorado", "polaroid", "caramelo"] as const;
export const MUSICAS = ["noche-de-paz", "cascabeles", "feliz-navidad", "ninguna"] as const;
export const MAX_FOTOS = 3;

/** Qué parte de la foto se ve: el punto que queda al centro (0 a 1) y el zoom (1 = llena el marco, menos = se ve entera). */
export interface Encuadre { x: number; y: number; z: number }
export const ZOOM = { min: 0.1, max: 4 } as const;

export interface Datos {
  escena: (typeof ESCENAS)[number];
  color: (typeof COLORES)[number];
  patron: (typeof PATRONES)[number];
  letra: (typeof LETRAS)[number];
  marco: (typeof MARCOS)[number];
  musica: (typeof MUSICAS)[number];
  para: string;
  titulo: string;
  carta: string;
  firma: string;
  sorpresa: string;
  /** Uno por foto; null = encuadre automático. */
  encuadres: (Encuadre | null)[];
}

export const LIMITES = { para: 30, titulo: 26, carta: 900, firma: 40, sorpresa: 160 } as const;

export const INICIAL: Datos = {
  escena: "jengibre", color: "lacre", patron: "copos", letra: "caligrafia", marco: "dorado", musica: "noche-de-paz",
  para: "", titulo: "Feliz Navidad", carta: "", firma: "", sorpresa: "", encuadres: [null, null, null],
};

const opciones = { escena: ESCENAS, color: COLORES, patron: PATRONES, letra: LETRAS, marco: MARCOS, musica: MUSICAS } as const;

const entre = (n: unknown, a: number, b: number): n is number => typeof n === "number" && n >= a && n <= b;
/** Las tarjetas guardadas antes de esta herramienta no traen encuadres: quedan en automático. */
function validarEncuadres(x: unknown): Datos["encuadres"] | null {
  if (x === undefined) return Array.from({ length: MAX_FOTOS }, () => null);
  if (!Array.isArray(x) || x.length !== MAX_FOTOS) return null;
  const r: Datos["encuadres"] = [];
  for (const v of x as unknown[]) {
    if (v === null) { r.push(null); continue; }
    const e = v as Record<string, unknown>;
    if (typeof v !== "object" || !entre(e.x, 0, 1) || !entre(e.y, 0, 1) || !entre(e.z, ZOOM.min, ZOOM.max)) return null;
    r.push({ x: e.x, y: e.y, z: e.z });
  }
  return r;
}

/** Valida lo que llega de fuera. Devuelve null si algo no corresponde. */
export function validar(x: unknown): Datos | null {
  if (typeof x !== "object" || x === null) return null;
  const e = x as Record<string, unknown>;
  const r: Record<string, string> = {};
  for (const [k, lista] of Object.entries(opciones)) {
    if (!(lista as readonly unknown[]).includes(e[k])) return null;
    r[k] = e[k] as string;
  }
  for (const [k, max] of Object.entries(LIMITES)) {
    const v = e[k];
    if (typeof v !== "string" || v.length > max) return null;
    r[k] = v;
  }
  const encuadres = validarEncuadres(e.encuadres); if (!encuadres) return null;
  return { ...r, encuadres } as unknown as Datos;
}
