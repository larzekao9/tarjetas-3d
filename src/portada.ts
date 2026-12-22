import { $, fotosMuestra, MUESTRAS, sinWebgl } from "./comun.ts";
import { ESCENAS } from "./datos.ts";
import { ESCENARIOS } from "./escenarios.ts";
import { cargarFuentes } from "./papel.ts";
import { Tarjeta } from "./tarjeta.ts";

const tel = document.body.dataset.whatsapp ?? "";
if (/^\d{8,15}$/.test(tel)) { const b = $<HTMLAnchorElement>("b-comprar"); b.href = `https://wa.me/${tel}?text=${encodeURIComponent("Hola, quiero una tarjeta de Navidad en 3D.")}`; b.hidden = false; }

async function empezar() {
  let t: Tarjeta; try { t = new Tarjeta($("escena")); } catch { sinWebgl($("escena")); return; }
  t.enPagina();
  const [fotos] = await Promise.all([fotosMuestra(), cargarFuentes()]); let turno = 0;
  const ver = async (e: (typeof ESCENAS)[number]) => {
    const yo = ++turno; $<HTMLAnchorElement>("b-muestra").href = `/muestra/${e}`; for (const b of $("elegir").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.e === e));
    if (t.abierta) await t.cerrar(); if (yo !== turno) return; await t.actualizar(MUESTRAS[e], fotos); if (yo !== turno) return; await new Promise((s) => setTimeout(s, 900)); if (yo === turno) await t.abrir();
  };
  for (const e of ESCENAS) { const b = document.createElement("button"); b.textContent = ESCENARIOS[e].nombre; b.dataset.e = e; b.onclick = () => void ver(e); $("elegir").append(b); }
  await ver("jengibre");
}
void empezar();
