import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie } from "hono/cookie";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ResultadoEntrada, ResultadoRenovacion, ResultadoVerificacion } from "@plataforma/sdk";
import { MAX_FOTOS, validar } from "../src/datos.ts";
import type { Base } from "./base.ts";

export interface Acceso { entrar(e: { enlace: string; pin: string; ip?: string }): Promise<ResultadoEntrada>; verificar(t: string): Promise<ResultadoVerificacion>; renovar(t: string): Promise<ResultadoRenovacion> }
export interface Opciones {
  base: Base; acceso: Acceso; dist: string; urlPublica: string;
  /** Solo desarrollo: permite entrar al editor sin la plataforma de accesos. */
  libre?: boolean; whatsapp?: string;
}
const COOKIE = "tarjeta_sesion", OCHO_HORAS = 8 * 3600;

/** Tipo real de la imagen según sus primeros bytes (no se confía en lo que diga el navegador). */
function tipoImagen(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function crearApp(o: Opciones) {
  const app = new Hono(), seguro = o.urlPublica.startsWith("https:"), ahora = () => Math.floor(Date.now() / 1000);
  const pagina = (n: string) => readFileSync(join(o.dist, `${n}.html`), "utf8");
  const aviso = (titulo: string, texto: string) => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${titulo}</title><body style="margin:0;min-height:100dvh;display:grid;place-items:center;background:#15463a;color:#fff6df;font:18px/1.5 system-ui;text-align:center"><main style="max-width:26rem;padding:2rem"><h1 style="font-size:1.7rem;margin:0 0 .5rem">${titulo}</h1><p style="margin:0">${texto}</p></main></body></html>`;

  app.use("*", async (c, next) => {
    await next();
    c.header("x-content-type-options", "nosniff"); c.header("referrer-policy", "no-referrer"); c.header("x-frame-options", "SAMEORIGIN");
    c.header("content-security-policy", "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' blob: data:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
    if (!c.res.headers.has("cache-control")) c.header("cache-control", "no-store");
  });
  app.onError((e, c) => { console.error(e); return c.json({ error: "Algo falló de nuestro lado. Intenta de nuevo." }, 500); });
  app.get("/salud", (c) => c.json({ ok: true }));

  // ───────── Entrada del comprador (la plataforma entrega el token por POST) ─────────
  const abrir = (c: Context, s: { sub: string; token: string; exp: number }) => {
    iniciar(c, s);
    return c.redirect("/editor", 303);
  };
  const iniciar = (c: Context, s: { sub: string; token: string; exp: number }) => {
    o.base.tarjeta(s.sub);
    setCookie(c, COOKIE, o.base.abrirSesion({ ...s, hasta: ahora() + OCHO_HORAS }), { httpOnly: true, sameSite: "Lax", secure: seguro, path: "/", maxAge: OCHO_HORAS });
  };
  app.post("/entrar", bodyLimit({ maxSize: 16_384 }), async (c) => {
    const token = String((await c.req.parseBody().catch(() => ({} as Record<string, unknown>)))["access_token"] ?? ""), r = await o.acceso.verificar(token);
    if (!r.valido) return c.html(aviso("No pudimos abrir tu editor", "Vuelve a abrir el enlace que te dieron y escribe tu PIN."), 401);
    return abrir(c, { sub: r.sub, token, exp: r.exp });
  });
  // El PIN se pide aquí mismo, con nuestra pantalla. La plataforma sigue siendo quien lo comprueba y bloquea los intentos.
  const enlaceValido = (s: string) => /^[A-Za-z0-9_-]{43}$/.test(s);
  app.get("/acceso/:enlace", (c) => enlaceValido(c.req.param("enlace")) ? c.html(pagina("acceso")) : c.html(aviso("Este enlace no está completo", "Cópialo otra vez, entero, desde el mensaje que te enviaron."), 404));
  app.post("/api/acceso/:enlace", bodyLimit({ maxSize: 1024 }), async (c) => {
    const enlace = c.req.param("enlace"), pin = ((await c.req.json().catch(() => null)) as { pin?: unknown } | null)?.pin;
    if (!enlaceValido(enlace) || typeof pin !== "string" || !/^\d{6}$/.test(pin)) return c.json({ ok: false, error: "credenciales" }, 400);
    const r = await o.acceso.entrar({ enlace, pin, ip: c.req.header("x-real-ip") });
    if (!r.ok) return c.json(r);
    const v = await o.acceso.verificar(r.token);
    if (!v.valido) return c.json({ ok: false, error: "validador_no_disponible" });
    iniciar(c, { sub: v.sub, token: r.token, exp: v.exp });
    return c.json({ ok: true });
  });
  if (o.libre) app.get("/entrar-local", (c) => abrir(c, { sub: "local", token: "", exp: ahora() + OCHO_HORAS }));

  const sesion = (c: Context) => { const id = getCookie(c, COOKIE); return id ? o.base.sesion(id, ahora()) : null; };
  app.get("/editor", (c) => sesion(c) ? c.html(pagina("editor")) : c.html(aviso("Tu sesión terminó", "Abre otra vez el enlace que te dieron y escribe tu PIN. Tu tarjeta sigue guardada."), 401));
  app.get("/vista-previa", (c) => sesion(c) ? c.html(pagina("ver")) : c.redirect("/editor"));

  // ───────── API del editor ─────────
  const mia = async (c: Context, f: (t: ReturnType<Base["tarjeta"]>) => Promise<Response> | Response) => {
    const s = sesion(c); return s ? f(o.base.tarjeta(s.sub)) : c.json({ error: "sesion" }, 401);
  };
  const fotosDe = (carpeta: string) => Array.from({ length: MAX_FOTOS }, (_, i) => existsSync(join(carpeta, String(i))));
  const enviarFoto = async (c: Context, carpeta: string, n: string) => {
    if (!/^[0-2]$/.test(n)) return c.notFound();
    const b = await readFile(join(carpeta, n)).catch(() => null); if (!b) return c.notFound();
    return c.body(new Uint8Array(b), 200, { "content-type": tipoImagen(b) ?? "application/octet-stream", "cache-control": "private, no-cache" });
  };
  const resumen = (t: ReturnType<Base["tarjeta"]>) => ({ datos: t.datos, fotos: fotosDe(t.carpeta), enlace: t.codigo && t.activa ? `${o.urlPublica}/t/${t.codigo}` : null, vistas: t.vistas });

  app.get("/api/tarjeta", (c) => mia(c, (t) => c.json(resumen(t))));
  app.put("/api/tarjeta", bodyLimit({ maxSize: 16_384 }), (c) => mia(c, async (t) => {
    const d = validar(await c.req.json().catch(() => null)); if (!d) return c.json({ error: "Hay un dato que no pudimos guardar." }, 400);
    o.base.guardar(t.sub, d); return c.json({ ok: true });
  }));
  app.get("/api/fotos/:n", (c) => mia(c, (t) => enviarFoto(c, t.carpeta, c.req.param("n"))));
  app.put("/api/fotos/:n", bodyLimit({ maxSize: 3 * 1024 * 1024, onError: (c) => c.json({ error: "La foto pesa demasiado." }, 413) }), (c) => mia(c, async (t) => {
    const n = c.req.param("n"), b = new Uint8Array(await c.req.arrayBuffer());
    if (!/^[0-2]$/.test(n) || !tipoImagen(b)) return c.json({ error: "Ese archivo no es una foto JPG, PNG o WebP." }, 400);
    await writeFile(join(t.carpeta, n), b); return c.json({ ok: true });
  }));
  app.delete("/api/fotos/:n", (c) => mia(c, async (t) => { const n = c.req.param("n"); if (/^[0-2]$/.test(n)) await rm(join(t.carpeta, n), { force: true }); return c.json({ ok: true }); }));
  app.post("/api/publicar", bodyLimit({ maxSize: 1024 }), (c) => mia(c, async (t) => {
    const e = await c.req.json().catch(() => null) as { activa?: unknown } | null; o.base.publicar(t.sub, e?.activa !== false); return c.json(resumen(o.base.tarjeta(t.sub)));
  }));

  // ───────── Quien recibe el regalo: solo el enlace ─────────
  // Con el tamaño declarado, WhatsApp y las demás aplicaciones muestran la imagen grande desde el primer envío.
  const imagenOg = (n: string, alt: string) => `<meta property="og:image" content="${escapar(o.urlPublica)}/previa/${n}.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${alt}"><meta property="og:type" content="website"><meta property="og:locale" content="es_BO"><meta name="twitter:card" content="summary_large_image">`;
  const codigoValido = (s: string) => /^[A-Za-z0-9_-]{22}$/.test(s);
  app.get("/t/:codigo", (c) => {
    const k = c.req.param("codigo"), t = codigoValido(k) ? o.base.porCodigo(k) : null;
    if (!t) return c.html(aviso("Esta tarjeta ya no está disponible", "Revisa que copiaste el enlace completo o pídele uno nuevo a quien te la envió."), 404);
    // La vista previa de WhatsApp no revela el mensaje ni quién la manda.
    const og = `<meta name="robots" content="noindex"><meta property="og:title" content="Tienes una tarjeta de Navidad 🎁"><meta property="og:description" content="Rompe el sello y ábrela: se levanta en 3D.">${imagenOg(`regalo-${t.datos.escena}`, "Un sobre navideño cerrado con un sello rojo")}`;
    return c.html(pagina("ver").replace("</head>", `${og}</head>`));
  });
  app.get("/api/t/:codigo", (c) => {
    const k = c.req.param("codigo"), t = codigoValido(k) ? o.base.porCodigo(k) : null; if (!t) return c.json({ error: "no_encontrada" }, 404);
    return c.json({ datos: t.datos, fotos: fotosDe(t.carpeta) });
  });
  app.post("/api/t/:codigo/abierta", (c) => { const k = c.req.param("codigo"); if (codigoValido(k)) o.base.contarVista(k); return c.body(null, 204); });
  app.get("/api/t/:codigo/fotos/:n", async (c) => { const k = c.req.param("codigo"), t = codigoValido(k) ? o.base.porCodigo(k) : null; return t ? enviarFoto(c, t.carpeta, c.req.param("n")) : c.notFound(); });

  // ───────── Portada y archivos ─────────
  const telefono = /^\d{8,15}$/.test(o.whatsapp ?? "") ? o.whatsapp! : "";
  // La web abre directo en la demo. La portada anterior sigue en /portada.
  app.get("/", (c) => c.redirect("/muestra/jengibre"));
  app.get("/portada", (c) => c.html(pagina("index").replace("__WHATSAPP__", telefono)));
  // La demo usa la misma página que abre quien recibe un regalo: la marca y el botón de compra se agregan solo aquí.
  app.get("/muestra/:escena", (c) => {
    const titulo = "Cerquita: tarjetas de Navidad en 3D", texto = "Esta Navidad, felicita distinto. Una tarjeta 3D con música y una carta tuya. Bs 20.";
    const og = `<meta name="description" content="${texto}"><meta property="og:title" content="${titulo}"><meta property="og:description" content="${texto}">${imagenOg("jengibre", "Tarjeta de Navidad en 3D abierta")}`;
    const comprar = telefono ? `<a class="boton principal" id="b-comprar" target="_blank" rel="noopener" href="https://wa.me/${telefono}?text=${encodeURIComponent("Hola, quiero comprar la Tarjeta de Navidad 3D")}">Comprar por Bs 20</a>` : "";
    return c.html(pagina("ver").replace(/<title>.*?<\/title>/, `<title>${titulo}</title>`).replace("</head>", `${og}</head>`).replace("<main", `<header class="compra"><strong class="marca"><img src="/arte/frutilla.svg" alt="" width="48" height="50">Cerquita</strong>${comprar}</header>\n<main`));
  });
  app.use("/assets/*", serveStatic({ root: o.dist, onFound: (_p, c) => { c.header("cache-control", "public, max-age=31536000, immutable"); } }));
  for (const r of ["/arte/*", "/previa/*", "/icono.svg"]) app.use(r, serveStatic({ root: o.dist, onFound: (_p, c) => { c.header("cache-control", "public, max-age=86400"); } }));
  app.notFound((c) => c.req.path.startsWith("/api/") ? c.json({ error: "no_encontrado" }, 404) : c.html(aviso("Aquí no hay nada", "Revisa el enlace e intenta de nuevo."), 404));

  /**
   * Renueva los accesos antes de que venzan, aunque el comprador se quede pensando qué escribir. Si la plataforma
   * dice que el acceso ya no vale, la sesión se cierra. Si la plataforma no responde, se espera a la próxima vuelta.
   */
  const renovarSesiones = async () => {
    for (const s of o.base.sesionesVivas(ahora())) {
      if (!s.token || s.exp - ahora() > 420) continue;
      const r = await o.acceso.renovar(s.token);
      if (r.renovado) o.base.renovar(s.id, r.token, r.exp);
      else if (r.motivo !== "validador_no_disponible" || s.exp <= ahora()) o.base.cerrarSesion(s.id);
    }
  };
  return { app, renovarSesiones };
}
