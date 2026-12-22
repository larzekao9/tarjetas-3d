import { gsap } from "gsap";
import { $, cargarFoto, dialogos, fotosMuestra, MUESTRAS, sinWebgl } from "./comun.ts";
import { ESCENAS, MAX_FOTOS, type Datos } from "./datos.ts";
import { CajaMusical } from "./musica.ts";
import { cargarFuentes, enmarcar } from "./papel.ts";
import { Tarjeta, type Foto } from "./tarjeta.ts";

const ruta = location.pathname, codigo = /^\/t\/([\w-]+)$/.exec(ruta)?.[1], muestra = ESCENAS.find((e) => ruta === `/muestra/${e}`);
const pista = $("pista"), tocar = $<HTMLButtonElement>("tocar"), controles = $("controles"), musica = new CajaMusical(), quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

async function traer(): Promise<{ datos: Datos; fotos: Foto[] }> {
  if (muestra) return { datos: MUESTRAS[muestra], fotos: await fotosMuestra() };
  const api = codigo ? `/api/t/${codigo}` : "/api/tarjeta", r = await fetch(api); if (!r.ok) throw new Error(String(r.status));
  const x = await r.json() as { datos: Datos; fotos: boolean[] };
  return { datos: x.datos, fotos: await Promise.all(Array.from({ length: MAX_FOTOS }, (_, i) => (x.fotos[i] ? cargarFoto(`${codigo ? api : "/api"}/fotos/${i}`) : null))) };
}

/** La carta se escribe palabra por palabra, como tinta que se asienta. */
function escribir(d: Datos) {
  $("c-para").textContent = d.para ? `${d.para}:` : ""; $("c-firma").textContent = d.firma; const caja = $("c-texto"); caja.replaceChildren();
  for (const parrafo of (d.carta.trim() || "Feliz Navidad.").split(/\n+/)) { const p = document.createElement("p"); for (const w of parrafo.split(/\s+/)) { const s = document.createElement("span"); s.textContent = w; p.append(s, " "); } caja.append(p); }
}

async function empezar() {
  dialogos();
  let t: Tarjeta; try { t = new Tarjeta($("escena")); } catch { sinWebgl($("escena")); pista.hidden = true; return; }
  const [{ datos, fotos }] = await Promise.all([traer(), cargarFuentes()]);
  await t.actualizar(datos, fotos); t.mostrar(false); t.ponerSobre(datos.para); escribir(datos);

  const espera = (texto: string, boton: string) => new Promise<void>((si) => {
    pista.textContent = texto; pista.hidden = false; tocar.setAttribute("aria-label", boton); tocar.hidden = false; tocar.onclick = () => { tocar.hidden = true; pista.hidden = true; si(); };
  });
  const cartaAbrir = () => {
    musica.papel(0.5); $<HTMLDialogElement>("d-carta").showModal(); $("d-carta").scrollTop = 0; if (quieto) return; const w = $("c-texto").querySelectorAll("span");
    gsap.fromTo(".hoja", { y: "70vh", rotate: -5 }, { y: 0, rotate: 0, duration: 0.9, ease: "back.out(1.1)" });
    gsap.fromTo(w, { opacity: 0, filter: "blur(4px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.45, stagger: Math.min(0.075, 6 / w.length), delay: 0.6 });
    gsap.fromTo("#c-firma", { opacity: 0 }, { opacity: 1, duration: 0.8, delay: 0.9 + Math.min(w.length * 0.075, 6) });
  };
  const regaloAbrir = () => { musica.brillo(); t.confeti(); $("r-texto").textContent = datos.sorpresa; window.setTimeout(() => { $<HTMLDialogElement>("d-regalo").showModal(); if (!quieto) gsap.fromTo("#d-regalo article", { scale: 0.4, rotate: -8 }, { scale: 1, rotate: 0, duration: 0.7, ease: "back.out(2)" }); }, quieto ? 0 : 750); };
  if (muestra) Object.assign(window, { tarjeta: t });
  let golpe = 0;
  t.onToque = (q) => {
    if (q.tipo === "carta") cartaAbrir(); else if (q.tipo === "regalo") regaloAbrir();
    else if (q.tipo === "foto") { const c = enmarcar(fotos[q.n] ?? null, datos.marco, q.n + 1, datos.encuadres[q.n]); $("f-marco").replaceChildren(c); musica.campana(q.n); $<HTMLDialogElement>("d-foto").showModal(); if (!quieto) gsap.fromTo(c, { scale: 0.5, rotate: -6 }, { scale: 1, rotate: 0, duration: 0.55, ease: "back.out(1.6)" }); }
    else musica.campana(golpe++);
  };
  $("b-carta").onclick = cartaAbrir; $("b-regalo").onclick = regaloAbrir; $("b-regalo").hidden = !datos.sorpresa.trim();
  let oscuro = false; $("b-noche").onclick = (e) => { oscuro = !oscuro; t.noche(oscuro); musica.campana(oscuro ? 0 : 2); const b = e.currentTarget as HTMLElement; b.setAttribute("aria-pressed", String(oscuro)); b.textContent = oscuro ? "Encender la luz" : "Apagar la luz"; };
  $("b-nieve").onclick = () => { t.agitar(); musica.brillo(); };
  const bm = $("b-musica"); bm.hidden = datos.musica === "ninguna"; bm.onclick = () => { if (musica.sonando) musica.parar(); else musica.tocar(datos.musica); bm.setAttribute("aria-pressed", String(musica.sonando)); bm.textContent = musica.sonando ? "Silenciar" : "Poner música"; }; bm.textContent = "Silenciar";
  document.addEventListener("visibilitychange", () => musica.pausarPorVisibilidad(document.hidden));

  await espera("Toca el sello para abrirlo", "Romper el sello y abrir el sobre");
  musica.despertar(); if (codigo) void fetch(`/api/t/${codigo}/abierta`, { method: "POST" }).catch(() => {});
  await t.abrirSobre(musica);
  for (let primera = true; ; primera = false) {
    await espera(primera ? "Ahora ábrela" : "Tócala para abrirla otra vez", "Abrir la tarjeta");
    if (!musica.sonando && bm.getAttribute("aria-pressed") === "true") musica.tocar(datos.musica);
    await t.abrir(() => musica.papel(1.1), () => musica.brillo());
    controles.hidden = false; if (!quieto) gsap.from(controles, { y: 80, opacity: 0, duration: 0.6, ease: "power3.out", clearProps: "all" });
    if (primera) { pista.textContent = "Gírala y toca las figuras"; pista.hidden = false; window.setTimeout(() => (pista.hidden = true), 4500); }
    await new Promise<void>((si) => { $("b-cerrar").onclick = () => si(); });
    controles.hidden = true; pista.hidden = true; await t.cerrar(() => musica.papel(0.9));
  }
}
empezar().catch(() => { pista.textContent = "No pudimos cargar la tarjeta. Revisa tu conexión y vuelve a abrir el enlace."; });
