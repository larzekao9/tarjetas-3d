import { serve } from "@hono/node-server";
import { crearValidador } from "@plataforma/sdk";
import { join } from "node:path";
import { crearApp } from "./app.ts";
import { abrirBase } from "./base.ts";

const e = process.env, raiz = join(import.meta.dirname, ".."), produccion = e.NODE_ENV === "production", libre = !produccion && e.SIN_ACCESO === "1";
const falta = ["VALIDADOR_URL", "VALIDADOR_ISSUER", "PRODUCTO_SLUG", "URL_PUBLICA"].filter((k) => !e[k]);
if (falta.length && !libre) { console.error(`Faltan variables de entorno: ${falta.join(", ")} (ver .env.example)`); process.exit(1); }

if (!e.PRODUCTO_API_KEY && !libre) console.warn("Sin PRODUCTO_API_KEY: la portada y las muestras funcionan, pero todavía no se puede entrar con PIN.");

const puerto = Number(e.PORT ?? 3200), base = abrirBase(e.DATOS_DIR ?? join(raiz, "datos"));
const acceso = crearValidador({ validadorUrl: e.VALIDADOR_URL ?? "http://127.0.0.1:3001", issuer: e.VALIDADOR_ISSUER ?? "http://localhost:3001", audience: e.PRODUCTO_SLUG ?? "tarjetas-navidenas", apiKey: e.PRODUCTO_API_KEY });
const { app, renovarSesiones } = crearApp({ base, acceso, dist: join(raiz, "dist"), urlPublica: (e.URL_PUBLICA ?? `http://localhost:${puerto}`).replace(/\/+$/, ""), libre, whatsapp: e.WHATSAPP_VENTAS || "59165035771" });

const reloj = setInterval(() => { renovarSesiones().catch((x) => console.error("renovar", x)); }, 60_000);
const servidor = serve({ fetch: app.fetch, port: puerto, hostname: e.HOST ?? "127.0.0.1" }, (i) => console.log(`tarjetas en http://localhost:${i.port}${libre ? "  (editor de prueba: /entrar-local)" : ""}`));
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => { clearInterval(reloj); servidor.close(() => { base.cerrar(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); });
