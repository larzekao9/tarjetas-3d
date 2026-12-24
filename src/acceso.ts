import { gsap } from "gsap";
import { $ } from "./comun.ts";
import { pinDe } from "./pin.ts";

const enlace = location.pathname.split("/").pop()!, f = $<HTMLFormElement>("f"), pin = $<HTMLInputElement>("pin"), boton = $<HTMLButtonElement>("abrir"), mensaje = $("mensaje");
const celdas = [...document.querySelectorAll<HTMLElement>(".celdas b")], quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
const INICIO = mensaje.textContent!;

function pintar() {
  celdas.forEach((c, i) => { const d = pin.value[i] ?? ""; if (c.textContent !== d) { c.textContent = d; if (d && !quieto) gsap.fromTo(c, { scale: 1.35 }, { scale: 1, duration: 0.35, ease: "back.out(3)" }); } c.classList.toggle("aqui", i === Math.min(pin.value.length, 5) && document.activeElement === pin); });
}
// Sin `maxlength`: cortaría a 6 letras el mensaje pegado antes de poder buscar el PIN adentro.
function poner(texto: string) { pin.value = pinDe(texto); mensaje.classList.remove("mal"); mensaje.textContent = INICIO; pintar(); if (pin.value.length === 6) f.requestSubmit(); }
pin.addEventListener("input", () => poner(pin.value));
// Lo pegado reemplaza lo que hubiera, aunque el cursor esté en el medio.
pin.addEventListener("paste", (e) => { const t = e.clipboardData?.getData("text"); if (t) { e.preventDefault(); poner(t); } });
const pegar = $<HTMLButtonElement>("pegar");
pegar.hidden = !navigator.clipboard?.readText;
pegar.onclick = async () => {
  if (pin.disabled) return;
  try { const t = pinDe(await navigator.clipboard.readText()); if (t.length === 6) { poner(t); return; } mensaje.textContent = "No encontré un PIN en lo que copiaste. Cópialo del mensaje de WhatsApp."; }
  catch { mensaje.textContent = "Mantén presionadas las casillas y elige «Pegar»."; }
  pin.focus();
};
pin.addEventListener("focus", pintar); pin.addEventListener("blur", pintar);

const fallar = (texto: string) => { mensaje.textContent = texto; mensaje.classList.add("mal"); pin.value = ""; pintar(); if (!quieto) gsap.fromTo(".llave", { x: -14 }, { x: 0, duration: 0.5, ease: "elastic.out(1, 0.25)" }); };

function esperar(minutos: number) {
  let s = minutos * 60; pin.disabled = boton.disabled = true;
  const tic = () => { if (s <= 0) { pin.disabled = boton.disabled = false; mensaje.classList.remove("mal"); mensaje.textContent = INICIO; return; } mensaje.textContent = `Demasiados intentos. Vuelve a probar en ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.`; mensaje.classList.add("mal"); s--; window.setTimeout(tic, 1000); };
  pin.value = ""; pintar(); tic();
}

const MENSAJES: Record<string, string> = {
  credenciales: "Ese PIN no coincide. Revísalo e inténtalo otra vez.",
  suspendido: "Este acceso está en pausa. Escríbele a quien te lo vendió.",
  revocado: "Este acceso ya no está activo. Escríbele a quien te lo vendió.",
  vencido: "Este acceso venció. Escríbele a quien te lo vendió.",
  api_key_invalida: "El taller todavía no está activado. Avisa a quien te lo vendió.",
};

let ocupado = false;
f.onsubmit = async (e) => {
  e.preventDefault();
  if (ocupado) return;
  if (pin.value.length !== 6) { fallar("El PIN tiene 6 dígitos."); return; }
  ocupado = true; boton.disabled = true; boton.textContent = "Abriendo…";
  let r: { ok: boolean; error?: string; minutos?: number };
  try { r = await (await fetch(`/api/acceso/${enlace}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin: pin.value }) })).json(); }
  catch { r = { ok: false }; }
  if (r.ok) {
    mensaje.textContent = "¡Bienvenido! Preparando tu taller…"; boton.textContent = "¡Listo!"; document.body.classList.add("abierto"); pin.blur();
    if (!quieto) { const t = gsap.timeline(); t.to(".sello", { scale: 0.85, duration: 0.15 }).to(".sello i:first-child", { x: -150, y: 260, rotate: -140, opacity: 0, duration: 0.8, ease: "power2.in" }, ">").to(".sello i:last-child", { x: 150, y: 260, rotate: 140, opacity: 0, duration: 0.8, ease: "power2.in" }, "<").to(".villa img", { y: -36, duration: 0.3, stagger: 0.06, yoyo: true, repeat: 1, ease: "power2.out" }, "<"); await t; }
    location.href = "/editor"; return;
  }
  ocupado = false; boton.disabled = false; boton.textContent = "Abrir mi taller";
  if (r.error === "bloqueado") esperar(r.minutos ?? 1); else { fallar(MENSAJES[r.error ?? ""] ?? "No pudimos comprobar el PIN. Revisa tu conexión e intenta de nuevo."); pin.focus(); }
};

// Foquitos colgados arriba
const luces = $("luces");
for (let i = 0; i < 22; i++) { const l = document.createElement("i"); l.style.setProperty("--n", String(i)); l.style.setProperty("--c", ["#ff5a4f", "#ffd05c", "#58c98b", "#7cc4ff"][i % 4]!); l.style.top = `${6 + Math.abs(Math.sin((i / 21) * Math.PI * 3)) * 22}px`; luces.append(l); }

// Nieve
const c = $<HTMLCanvasElement>("nieve"), x = c.getContext("2d")!;
const copos = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, v: 0.03 + Math.random() * 0.07, f: Math.random() * 6 }));
let antes = performance.now();
function nevar(ahora: number) {
  const dt = Math.min((ahora - antes) / 1000, 0.05); antes = ahora;
  if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
  x.clearRect(0, 0, c.width, c.height); x.fillStyle = "#fff";
  for (const p of copos) { p.y += p.v * dt * (quieto ? 0 : 1); if (p.y > 1) p.y = -0.02; x.globalAlpha = 0.35 + p.r / 6; x.beginPath(); x.arc(p.x * c.width + Math.sin(ahora / 1400 + p.f) * 14, p.y * c.height, p.r, 0, 7); x.fill(); }
  requestAnimationFrame(nevar);
}
requestAnimationFrame(nevar);
if (!quieto) { gsap.from(".llave", { y: 60, opacity: 0, duration: 0.8, ease: "back.out(1.3)", clearProps: "all" }); gsap.from(".villa img", { scaleY: 0, transformOrigin: "bottom", duration: 0.7, stagger: 0.09, delay: 0.3, ease: "back.out(2)" }); }
pintar();
