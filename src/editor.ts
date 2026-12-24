import { $, cargarFoto, dialogos, sinWebgl } from "./comun.ts";
import { conEnlace, mensaje } from "./compartir.ts";
import { COLORES, ESCENAS, LETRAS, LIMITES, MARCOS, MAX_FOTOS, MUSICAS, PATRONES, type Datos } from "./datos.ts";
import { ESCENARIOS } from "./escenarios.ts";
import { CajaMusical } from "./musica.ts";
import { pedirEncuadre } from "./encuadre.ts";
import { cargarFuentes, enmarcar, FUENTES, TINTAS } from "./papel.ts";
import { Tarjeta, type Foto } from "./tarjeta.ts";

type Resumen = { datos: Datos; fotos: boolean[]; enlace: string | null; vistas: number };
const panel = $<HTMLFormElement>("panel"), estado = $("estado"), musica = new CajaMusical();
let d: Datos, fotos: Foto[] = [null, null, null], tarjeta: Tarjeta | null = null, dentro = true;

async function api<T>(ruta: string, x?: RequestInit): Promise<T> {
  const r = await fetch(ruta, x).catch(() => { throw new Error("Sin conexión. Tus cambios se guardarán cuando vuelva."); });
  if (r.status === 401) { estado.textContent = "Tu sesión terminó. Abre otra vez tu enlace y tu PIN."; throw new Error("Tu sesión terminó. Abre otra vez tu enlace y tu PIN."); }
  const j = await r.json().catch(() => ({})) as T & { error?: string }; if (!r.ok) throw new Error(j.error ?? "No se pudo guardar. Intenta de nuevo."); return j;
}
const avisar = (t: string, mal = false) => { estado.textContent = t; estado.classList.toggle("mal", mal); };

let reloj = 0, pendiente: Promise<unknown> = Promise.resolve();
const guardarYa = () => { window.clearTimeout(reloj); reloj = 0; const copia = JSON.stringify(d); pendiente = pendiente.catch(() => {}).then(() => api("/api/tarjeta", { method: "PUT", headers: { "content-type": "application/json" }, body: copia })).then(() => avisar("Guardado")); return pendiente; };
const guardar = () => { avisar("Guardando…"); window.clearTimeout(reloj); reloj = window.setTimeout(() => guardarYa().catch((e: Error) => { avisar(e.message, true); reloj = window.setTimeout(guardar, 6000); }), 700); };
addEventListener("beforeunload", (e) => { if (reloj) e.preventDefault(); });

const lado = (adentro: boolean) => { if (dentro === adentro) return; dentro = adentro; tarjeta?.mostrar(adentro); $("b-lado").textContent = adentro ? "Ver la portada" : "Ver por dentro"; };
let dibujo = 0;
const redibujar = (espera = 0) => { window.clearTimeout(dibujo); dibujo = window.setTimeout(() => void tarjeta?.actualizar(d, fotos, true), espera); };

function opciones<K extends "escena" | "color" | "patron" | "letra" | "marco" | "musica">(clave: K, lista: readonly Datos[K][], pintar: (v: Datos[K], b: HTMLElement) => void, alElegir: () => void) {
  const caja = $(`o-${clave}`);
  for (const v of lista) {
    const l = document.createElement("label"), i = document.createElement("input"), b = document.createElement("span"); i.type = "radio"; i.name = `op-${clave}`; i.checked = d[clave] === v; pintar(v, b); l.append(i, b); caja.append(l);
    i.onchange = () => { d[clave] = v; alElegir(); redibujar(); guardar(); };
  }
}

const NOMBRES: Record<string, string> = {
  copos: "Copos", rayas: "Rayas", acebo: "Acebo", estrellas: "Estrellas", liso: "Sin dibujo", caligrafia: "Caligrafía", clasica: "Clásica", cuento: "De cuento", manuscrita: "A mano",
  dorado: "Dorado", polaroid: "Instantánea", caramelo: "Caramelo", "noche-de-paz": "Noche de paz", cascabeles: "Cascabeles", "feliz-navidad": "Feliz Navidad", ninguna: "Sin música",
  lacre: "Rojo lacre", pino: "Verde pino", medianoche: "Azul medianoche", uva: "Vino", kraft: "Kraft", nieve: "Blanco nieve",
};

/** Achica la foto en el teléfono antes de subirla (y de paso borra la ubicación guardada en ella). */
async function preparar(f: File): Promise<Blob> {
  const url = URL.createObjectURL(f), img = await cargarFoto(url); URL.revokeObjectURL(url); if (!img) throw new Error("No pudimos leer esa foto. Prueba con una JPG o PNG.");
  const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((si, no) => c.toBlob((b) => (b ? si(b) : no(new Error("No pudimos leer esa foto."))), "image/jpeg", 0.86));
}
async function ajustar(n: number) {
  const f = fotos[n]; if (!f) return;
  const e = await pedirEncuadre(f as HTMLImageElement, d.marco, d.encuadres[n] ?? null); if (!e) return;
  d.encuadres[n] = e; ranuras(); lado(true); redibujar(); guardar();
}
function ranuras() {
  const caja = $("fotos"); caja.replaceChildren();
  for (let n = 0; n < MAX_FOTOS; n++) {
    const div = document.createElement("div"), l = document.createElement("label"), i = document.createElement("input"), f = fotos[n] ?? null; i.type = "file"; i.accept = "image/*"; i.setAttribute("aria-label", `${f ? "Cambiar" : "Agregar"} foto ${n + 1}`); l.append(i);
    if (f) {
      l.append(enmarcar(f, d.marco, n + 1, d.encuadres[n])); div.append(l);
      const boton = (texto: string, dice: string, alTocar: () => void) => { const b = document.createElement("button"); b.type = "button"; b.textContent = texto; b.setAttribute("aria-label", `${dice} foto ${n + 1}`); b.onclick = alTocar; div.append(b); };
      boton("Encuadrar", "Encuadrar", () => void ajustar(n));
      boton("Quitar", "Quitar", async () => { try { await api(`/api/fotos/${n}`, { method: "DELETE" }); fotos[n] = null; d.encuadres[n] = null; ranuras(); redibujar(); guardar(); } catch (e) { avisar((e as Error).message, true); } });
    } else { l.append(`Foto ${n + 1}`); div.append(l); }
    i.onchange = async () => {
      const a = i.files?.[0]; if (!a) return; avisar("Subiendo la foto…"); l.classList.add("subiendo"); let subida = false;
      try { const b = await preparar(a); await api(`/api/fotos/${n}`, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: b }); fotos[n] = await cargarFoto(URL.createObjectURL(b)); d.encuadres[n] = null; lado(true); redibujar(); guardar(); subida = true; } catch (e) { avisar((e as Error).message, true); }
      ranuras(); if (subida) await ajustar(n);
    };
    caja.append(div);
  }
}

let enlace = "";
const textoEnvio = () => conEnlace($<HTMLTextAreaElement>("mensaje").value, enlace);
const ponerWhatsapp = () => { $<HTMLAnchorElement>("b-whatsapp").href = `https://wa.me/?text=${encodeURIComponent(textoEnvio())}`; };
/** Copia y lo confirma en el mismo botón. */
async function copiar(b: HTMLElement, texto: string) {
  const antes = (b.dataset.texto ??= b.textContent!); let bien = true;
  try { await navigator.clipboard.writeText(texto); } catch {
    const c = document.createElement("textarea"); c.value = texto; c.style.cssText = "position:fixed;opacity:0"; b.parentElement!.append(c); c.select(); bien = document.execCommand("copy"); c.remove();
  }
  b.textContent = bien ? "Copiado" : "No se pudo copiar"; window.setTimeout(() => (b.textContent = antes), 2200);
}
function mostrarEnlace(r: Resumen) {
  enlace = r.enlace ?? ""; $<HTMLTextAreaElement>("mensaje").value = mensaje(d, enlace); ponerWhatsapp();
  $("vistas").textContent = r.vistas === 0 ? "Todavía nadie la abrió." : r.vistas === 1 ? "Ya la abrieron una vez." : `Ya la abrieron ${r.vistas} veces.`;
}

async function empezar() {
  dialogos(); const [r] = await Promise.all([api<Resumen>("/api/tarjeta"), cargarFuentes()]); d = r.datos;
  fotos = await Promise.all(r.fotos.map((h, i) => (h ? cargarFoto(`/api/fotos/${i}`) : null)));
  try { tarjeta = new Tarjeta($("escena")); await tarjeta.actualizar(d, fotos, true); tarjeta.mostrar(true); void tarjeta.calentar(); } catch { sinWebgl($("escena")); }

  opciones("escena", ESCENAS, (v, b) => { const i = document.createElement("img"); i.src = `/previa/${v}.jpg`; i.alt = ""; b.append(i, ESCENARIOS[v].nombre); }, () => lado(true));
  opciones("color", COLORES, (v, b) => { b.style.background = TINTAS[v].papel; b.style.setProperty("--lamina", TINTAS[v].lamina); b.title = NOMBRES[v]!; b.setAttribute("aria-label", NOMBRES[v]!); b.setAttribute("role", "img"); }, () => lado(false));
  opciones("patron", PATRONES, (v, b) => { b.textContent = NOMBRES[v]!; }, () => lado(false));
  opciones("letra", LETRAS, (v, b) => { b.textContent = NOMBRES[v]!; b.style.fontFamily = /"[^"]+"/.exec(FUENTES[v].css)![0]; b.dataset.letra = v; }, () => lado(false));
  opciones("marco", MARCOS, (v, b) => { b.textContent = NOMBRES[v]!; }, () => { lado(true); ranuras(); });
  opciones("musica", MUSICAS, (v, b) => { b.textContent = NOMBRES[v]!; }, () => {});
  // Con «click» y no «change»: la canción que ya está marcada también debe sonar al tocarla.
  let muestraMusica = 0;
  $("o-musica").querySelectorAll("input").forEach((i, n) => { i.onclick = () => { window.clearTimeout(muestraMusica); musica.tocar(MUSICAS[n]!); muestraMusica = window.setTimeout(() => musica.parar(), 9000); }; });
  ranuras();
  // Varios navegadores de Android no tienen selector de fotos y arman un menú sin «Galería». La página no puede agregarla: solo explicar dónde está.
  $("ayuda-android").hidden = !/Android/i.test(navigator.userAgent);

  for (const k of ["titulo", "para", "carta", "firma", "sorpresa"] as const) {
    const c = panel.elements.namedItem(k) as HTMLInputElement, cuenta = panel.querySelector(`[data-cuenta="${k}"]`), contar = () => { if (cuenta) cuenta.textContent = `${c.value.length} de ${LIMITES[k]}`; };
    c.maxLength = LIMITES[k]; c.value = d[k]; contar(); c.oninput = () => { d[k] = c.value; contar(); if (k === "titulo") { lado(false); redibujar(180); } guardar(); };
  }
  $("b-lado").onclick = () => lado(!dentro); let oscuro = false; $("b-noche").onclick = (e) => { oscuro = !oscuro; tarjeta?.noche(oscuro); const b = e.currentTarget as HTMLElement; b.textContent = oscuro ? "Encender la luz" : "Apagar la luz"; b.setAttribute("aria-pressed", String(oscuro)); };

  $("b-previa").onclick = async () => {
    try { await guardarYa(); } catch (e) { avisar((e as Error).message, true); return; }
    musica.parar(); const q = $<HTMLDialogElement>("d-previa"), f = document.createElement("iframe"); f.src = "/vista-previa"; f.title = "Así la verá quien la reciba"; f.allow = "autoplay"; q.querySelector("iframe")?.remove(); q.prepend(f); q.showModal(); tarjeta?.pausar(true); q.addEventListener("close", () => { f.remove(); tarjeta?.pausar(false); }, { once: true });
  };
  panel.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!d.carta.trim()) { avisar("Escribe tu carta antes de obtener el enlace.", true); (panel.elements.namedItem("carta") as HTMLElement).focus(); return; }
    try { await guardarYa(); mostrarEnlace(await api<Resumen>("/api/publicar", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })); $<HTMLDialogElement>("d-enlace").showModal(); } catch (e) { avisar((e as Error).message, true); }
  };
  $("mensaje").oninput = ponerWhatsapp;
  $("b-copiar").onclick = (e) => void copiar(e.currentTarget as HTMLElement, textoEnvio());
  $("b-solo-enlace").onclick = (e) => void copiar(e.currentTarget as HTMLElement, enlace);
  // El enlace va dentro del texto: si se manda aparte, varias aplicaciones descartan el mensaje.
  const compartir = $("b-compartir"); compartir.hidden = !("share" in navigator); compartir.onclick = () => { navigator.share({ text: textoEnvio() }).catch((e: Error) => { if (e.name !== "AbortError") void copiar(compartir, textoEnvio()); }); };
  $("b-desactivar").onclick = async () => { if (!confirm("Quien tenga el enlace dejará de ver la tarjeta. Puedes volver a activarlo cuando quieras.")) return; try { await api("/api/publicar", { method: "POST", headers: { "content-type": "application/json" }, body: '{"activa":false}' }); $<HTMLDialogElement>("d-enlace").close(); avisar("Enlace desactivado"); } catch (e) { avisar((e as Error).message, true); } };
  avisar(r.enlace ? "Guardado. Tu enlace está activo." : "Se guarda solo mientras editas");
}
empezar().catch((e: Error) => avisar(e.message, true));
