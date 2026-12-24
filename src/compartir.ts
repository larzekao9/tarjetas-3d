import type { Datos } from "./datos.ts";

/** Mensaje que acompaña al enlace en cualquier aplicación. El comprador puede cambiarlo antes de enviarlo. */
export function mensaje(d: Pick<Datos, "para" | "musica">, enlace: string): string {
  const para = d.para.trim();
  return `${para ? `${para}, te` : "Te"} preparé una tarjeta de Navidad 🎄\n\nToca el enlace y rompe el sello para abrirla.${d.musica === "ninguna" ? "" : " Tiene música: sube el volumen 🎶"}\n\n${enlace}`;
}
/** Si al editar el mensaje se borró el enlace, se vuelve a poner: sin él no hay tarjeta. */
export const conEnlace = (texto: string, enlace: string): string => (texto.includes(enlace) ? texto.trim() : `${texto.trim()}\n\n${enlace}`.trim());
