/** Lo que el comprador personaliza. Lo comparten el navegador y el servidor. */
export const ESCENAS = ["jengibre", "noche", "pesebre", "santacruz"] as const;
export const COLORES = ["lacre", "pino", "medianoche", "uva", "kraft", "nieve"] as const;
export const PATRONES = ["copos", "rayas", "acebo", "estrellas", "liso"] as const;
export const LETRAS = ["caligrafia", "clasica", "cuento", "manuscrita"] as const;
export const MARCOS = ["dorado", "polaroid", "caramelo"] as const;
export const MUSICAS = ["noche-de-paz", "cascabeles", "feliz-navidad", "ninguna"] as const;
export const MAX_FOTOS = 3;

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
}

export const LIMITES = { para: 30, titulo: 26, carta: 900, firma: 40, sorpresa: 160 } as const;

export const INICIAL: Datos = {
  escena: "jengibre", color: "lacre", patron: "copos", letra: "caligrafia", marco: "dorado", musica: "noche-de-paz",
  para: "", titulo: "Feliz Navidad", carta: "", firma: "", sorpresa: "",
};

const opciones = { escena: ESCENAS, color: COLORES, patron: PATRONES, letra: LETRAS, marco: MARCOS, musica: MUSICAS } as const;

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
  return r as unknown as Datos;
}
