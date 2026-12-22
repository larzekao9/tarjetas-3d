import type { Datos } from "./datos.ts";

export type Gesto = "quieto" | "vaiven" | "salto" | "flota" | "vuelo" | "pulso";
export interface Pieza {
  img: string; x: number; /** distancia al pliegue: 0 = fondo, 3.9 = borde de adelante */ z: number; /** alto */ h: number;
  /** altura sobre el suelo, para lo que cuelga o vuela */ y?: number; giro?: number; gesto?: Gesto; /** se enciende de noche */ brillo?: number;
}
export interface Escenario {
  nombre: string; frase: string; emblema: string;
  fondo: [string, string]; luz: string; nieve: string;
  piezas: Pieza[];
  regalo: Pieza; carta: { x: number; z: number };
  fotos: { x: number; z: number; h: number; /** cuelga a esta altura */ y?: number; /** parada, pero levantada para que el letrero no la tape */ alza?: number; giro?: number }[];
  focos: { x: number; y: number; z: number }[];
}

export const ESCENARIOS: Record<Datos["escena"], Escenario> = {
  jengibre: {
    nombre: "Casita de jengibre", frase: "Dulce, cálida y muy de familia", emblema: "galleta",
    fondo: ["#f3c3b4", "#a8303c"], luz: "#ffd9a8", nieve: "#ffffff",
    piezas: [
      { img: "pino-menta", x: -1.2, z: 0.55, h: 1.75, gesto: "vaiven" },
      { img: "pino", x: 1.2, z: 0.6, h: 2.05, gesto: "vaiven", brillo: 0.25 },
      { img: "casa", x: 0, z: 1.05, h: 1.72, brillo: 0.85 },
      { img: "farol-dulce", x: -1.32, z: 1.55, h: 1.25, brillo: 0.9 },
      { img: "paletas", x: 1.32, z: 1.6, h: 0.98, gesto: "vaiven" },
      { img: "galleta", x: -0.62, z: 2.0, h: 0.92, gesto: "salto" },
      { img: "galleta-mono", x: 0.52, z: 2.05, h: 0.9, gesto: "salto" },
      { img: "bastones", x: -1.3, z: 2.5, h: 0.62, giro: 0.2 },
      { img: "taza", x: 0.2, z: 2.6, h: 0.54, gesto: "vaiven" },
    ],
    regalo: { img: "regalos", x: 1.12, z: 2.65, h: 0.68, gesto: "salto" }, carta: { x: -0.55, z: 2.7 },
    fotos: [{ x: -1.06, z: 0.1, y: 2.3, h: 1.02, giro: 0.05 }, { x: 0, z: 0.1, y: 2.2, h: 1.02, giro: -0.03 }, { x: 1.06, z: 0.1, y: 2.3, h: 1.02, giro: -0.06 }],
    focos: [{ x: 0, y: 0.75, z: 1.75 }, { x: -1.32, y: 1.0, z: 1.8 }],
  },
  noche: {
    nombre: "Noche de Papá Noel", frase: "El trineo pasa sobre el pueblo", emblema: "muneco",
    fondo: ["#5f86c4", "#0e1a3f"], luz: "#ffd08a", nieve: "#ffffff",
    piezas: [
      { img: "capilla", x: 1.0, z: 0.5, h: 1.6, brillo: 0.8 },
      { img: "pino-luces", x: -1.28, z: 0.55, h: 1.7, gesto: "vaiven", brillo: 0.7 },
      { img: "pueblo", x: -0.3, z: 0.95, h: 1.06, brillo: 0.9 },
      { img: "trineo", x: 0, z: 1.35, y: 1.95, h: 0.86, gesto: "vuelo", brillo: 0.2 },
      { img: "farol", x: 1.34, z: 1.5, h: 1.35, brillo: 0.9 },
      { img: "muneco", x: 0.68, z: 1.75, h: 0.98, gesto: "salto" },
      { img: "chimenea", x: -1.22, z: 1.7, h: 0.86 },
    ],
    regalo: { img: "regalos", x: 0.1, z: 1.95, h: 0.62, gesto: "salto" }, carta: { x: -0.55, z: 1.95 },
    fotos: [{ x: -1.2, z: 3.0, h: 0.78, giro: 0.25 }, { x: 1.2, z: 3.0, h: 0.78, giro: -0.25 }, { x: 0, z: 2.85, h: 0.72, alza: 0.09 }],
    focos: [{ x: -0.3, y: 0.6, z: 1.6 }, { x: 1.34, y: 1.1, z: 1.75 }],
  },
  santacruz: {
    nombre: "Navidad en Santa Cruz", frase: "La catedral, las palmeras y calorcito", emblema: "perezoso",
    fondo: ["#e9a06f", "#1d2a5e"], luz: "#ffcf7a", nieve: "#ffe07a",
    piezas: [
      { img: "catedral", x: 0, z: 0.75, h: 2.7, brillo: 0.6 },
      { img: "palmera", x: -1.32, z: 1.15, h: 2.0, gesto: "vaiven", brillo: 0.3 },
      { img: "palmera", x: 1.32, z: 1.15, h: 2.0, gesto: "vaiven", brillo: 0.3 },
      { img: "farol", x: 1.3, z: 2.0, h: 1.2, brillo: 0.9 },
      { img: "perezoso", x: -0.92, z: 2.0, h: 0.98, gesto: "vaiven" },
    ],
    regalo: { img: "regalos", x: 0.72, z: 2.05, h: 0.6, gesto: "salto" }, carta: { x: 0.02, z: 1.12 },
    fotos: [{ x: -1.2, z: 3.05, h: 0.78, giro: 0.25 }, { x: 1.2, z: 3.05, h: 0.78, giro: -0.25 }, { x: 0, z: 2.85, h: 0.72, alza: 0.09 }],
    focos: [{ x: 0, y: 0.8, z: 1.6 }, { x: 1.3, y: 1.0, z: 2.2 }],
  },
  pesebre: {
    nombre: "Pesebre", frase: "La estrella sobre Belén", emblema: "estrella",
    fondo: ["#e79a5f", "#241d55"], luz: "#ffcf7a", nieve: "#ffe6a6",
    piezas: [
      { img: "estrella", x: 0.12, z: 0.35, y: 2.5, h: 1.1, gesto: "pulso", brillo: 1 },
      { img: "angel", x: -1.12, z: 0.6, y: 1.85, h: 1.05, gesto: "flota", brillo: 0.35 },
      { img: "establo", x: 0.05, z: 0.85, h: 1.78, brillo: 0.25 },
      { img: "buey-burro", x: 0.12, z: 1.0, h: 0.56 },
      { img: "maria", x: -0.46, z: 1.3, h: 0.82 },
      { img: "jose", x: 0.6, z: 1.3, h: 1.08 },
      { img: "nino", x: 0.06, z: 1.6, h: 0.5, gesto: "pulso", brillo: 0.4 },
      { img: "reyes", x: 1.16, z: 1.75, h: 0.98 },
      { img: "llama", x: -1.18, z: 1.75, h: 0.9, gesto: "vaiven" },
    ],
    regalo: { img: "regalos", x: 0.5, z: 2.1, h: 0.48, gesto: "salto" }, carta: { x: -0.4, z: 2.1 },
    fotos: [{ x: -1.22, z: 3.05, h: 0.74, giro: 0.25 }, { x: 1.22, z: 3.05, h: 0.74, giro: -0.25 }, { x: 0, z: 2.85, h: 0.68, alza: 0.09 }],
    focos: [{ x: 0.06, y: 0.8, z: 1.75 }, { x: 0.1, y: 3.0, z: 0.8 }],
  },
};
