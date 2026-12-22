import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/great-vibes";
import "@fontsource/playfair-display/600.css";
import "@fontsource/mountains-of-christmas/700.css";
import "@fontsource/caveat/400.css";
import "@fontsource/caveat/700.css";
import "./estilos.css";
import type { Foto } from "./tarjeta.ts";
import { INICIAL, type Datos } from "./datos.ts";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const cargarFoto = (src: string): Promise<Foto> => new Promise((si) => { const i = new Image(); i.onload = () => si(i); i.onerror = () => si(null); i.src = src; });
/** Cierra los diálogos con su botón o tocando fuera. */
export function dialogos() {
  for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (e) => { if (e.target === d || (e.target as HTMLElement).closest("[data-cerrar]")) d.close(); });
}
export const sinWebgl = (caja: HTMLElement) => { caja.innerHTML = '<p class="sin3d">Tu navegador no puede mostrar la tarjeta en 3D. Prueba abriendo el enlace en Chrome o Safari actualizados.</p>'; };

const base = { ...INICIAL, para: "Mamá", firma: "Con todo mi amor, Ana", sorpresa: "¡Llego el 24 a las 6 de la tarde! Guárdame un plato." };
export const MUESTRAS: Record<Datos["escena"], Datos> = {
  jengibre: { ...base, carta: "Este año no estuve en la cocina para robarte la masa de las galletas, pero me acordé de ti cada vez que olí canela.\n\nGracias por enseñarme que la Navidad no está en la mesa, sino en quién se sienta alrededor. Te extraño mucho." },
  noche: { ...base, escena: "noche", color: "medianoche", patron: "estrellas", letra: "cuento", marco: "polaroid", musica: "cascabeles", para: "Mateo y Sofi", titulo: "¡Ya viene Papá Noel!", firma: "Su tía favorita", carta: "Miren bien por la ventana esta noche. Si ven una luz que se mueve despacito sobre los techos, no hagan ruido: es él.\n\nPórtense bien hasta el 24. Bueno, o al menos inténtenlo.", sorpresa: "Hay un paquete para cada uno debajo del árbol de la abuela." },
  santacruz: { ...base, escena: "santacruz", color: "medianoche", patron: "estrellas", letra: "cuento", marco: "polaroid", titulo: "Navidad en Santa Cruz", carta: "Aquí hace un calor bárbaro y la plaza está llena de luces. Pasé por la catedral y me acordé de cuando íbamos todos juntos.\n\nEste año te toca lejos, pero te guardamos tu silla. Vuelve pronto." },
  pesebre: { ...base, escena: "pesebre", color: "uva", patron: "copos", letra: "clasica", para: "Familia Rojas", titulo: "Noche de paz", firma: "La familia Méndez", carta: "Que el Niño que nace esta noche llene su casa de paz, de salud y de pan compartido.\n\nGracias por ser nuestros vecinos y nuestra familia de este lado de la calle.", sorpresa: "Los esperamos el 25 a la hora del almuerzo. Hay picana para todos." },
};
export const fotosMuestra = () => Promise.all([1, 2, 3].map((n) => cargarFoto(`/arte/muestra-${n}.webp`)));
