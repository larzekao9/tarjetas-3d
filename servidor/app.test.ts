import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { INICIAL } from "../src/datos.ts";
import { crearApp, type Acceso } from "./app.ts";
import { abrirBase } from "./base.ts";

const dir = mkdtempSync(join(tmpdir(), "tarjetas-")), dist = join(dir, "dist"); mkdirSync(dist);
for (const p of ["index", "editor", "ver", "acceso"]) writeFileSync(join(dist, `${p}.html`), `<html><head></head><body>${p}</body></html>`);
const base = abrirBase(join(dir, "datos")), exp = () => Math.floor(Date.now() / 1000) + 300;
let renueva: Awaited<ReturnType<Acceso["renovar"]>> = { renovado: true, token: "nuevo", exp: exp() + 600, versionSesion: 1 };
const ENLACE = "a".repeat(43);
const acceso: Acceso = {
  entrar: async ({ pin }) => pin === "123456" ? { ok: true, token: "ok-pia", exp: exp() } : pin === "000000" ? { ok: false, error: "bloqueado", minutos: 2 } : { ok: false, error: "credenciales" },
  verificar: async (t) => t.startsWith("ok-") ? { valido: true, sub: t.slice(3), aud: "x", iss: "x", exp: exp(), iat: 0, jti: "j", kid: "k" } : { valido: false, motivo: "firma_invalida" },
  renovar: async () => renueva,
};
const { app, renovarSesiones } = crearApp({ base, acceso, dist, urlPublica: "https://t.test" });
after(() => { base.cerrar(); rmSync(dir, { recursive: true }); });

const entrar = async (quien: string) => { const r = await app.request("/entrar", { method: "POST", body: new URLSearchParams({ access_token: quien }) }); return { r, cookie: (r.headers.get("set-cookie") ?? "").split(";")[0]! }; };
const con = (cookie: string, x: RequestInit = {}) => ({ ...x, headers: { cookie, "content-type": "application/json", ...x.headers } });
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

test("sin un token válido no se entra ni se usa la API", async () => {
  assert.equal((await entrar("falso")).r.status, 401);
  assert.equal((await app.request("/editor")).status, 401);
  assert.equal((await app.request("/api/tarjeta")).status, 401);
  assert.equal((await app.request("/entrar-local")).status, 404);
});

test("crear, guardar, subir foto, publicar y verla sin sesión", async () => {
  const { r, cookie } = await entrar("ok-ana"); assert.equal(r.status, 303); assert.match(r.headers.get("set-cookie")!, /HttpOnly.*Secure|Secure.*HttpOnly/);
  const datos = { ...INICIAL, para: "Mamá", carta: "Te quiero <b>", sorpresa: "¡Viajo el 24!" };
  assert.equal((await app.request("/api/tarjeta", con(cookie, { method: "PUT", body: JSON.stringify(datos) }))).status, 200);
  assert.equal((await app.request("/api/fotos/1", con(cookie, { method: "PUT", body: JPG }))).status, 200);
  const { enlace } = await (await app.request("/api/publicar", con(cookie, { method: "POST", body: "{}" }))).json() as { enlace: string };
  const codigo = enlace.split("/t/")[1]!;
  const html = await (await app.request(`/t/${codigo}`)).text(); assert.match(html, /og:image/); assert.doesNotMatch(html, /Mamá|Te quiero/);
  const p = await (await app.request(`/api/t/${codigo}`)).json() as { datos: typeof datos; fotos: boolean[]; sub?: string };
  assert.deepEqual(p, { datos, fotos: [false, true, false] });
  assert.equal((await app.request(`/api/t/${codigo}/fotos/1`)).headers.get("content-type"), "image/jpeg");
  assert.equal((await app.request(`/api/t/${codigo}/fotos/0`)).status, 404);
  await app.request(`/api/t/${codigo}/abierta`, { method: "POST" });
  assert.equal((await (await app.request("/api/tarjeta", con(cookie))).json() as { vistas: number }).vistas, 1);
  // Desactivar la oculta; volver a publicar conserva el mismo enlace
  await app.request("/api/publicar", con(cookie, { method: "POST", body: '{"activa":false}' })); assert.equal((await app.request(`/t/${codigo}`)).status, 404); assert.equal((await app.request(`/api/t/${codigo}/fotos/1`)).status, 404);
  assert.equal((await (await app.request("/api/publicar", con(cookie, { method: "POST", body: "{}" }))).json() as { enlace: string }).enlace, enlace);
});

test("cada comprador solo ve lo suyo", async () => {
  const { cookie } = await entrar("ok-luis"); const t = await (await app.request("/api/tarjeta", con(cookie))).json() as { datos: { para: string }; fotos: boolean[] };
  assert.equal(t.datos.para, ""); assert.deepEqual(t.fotos, [false, false, false]);
});

test("rechaza datos y archivos que no corresponden", async () => {
  const { cookie } = await entrar("ok-eva"), poner = (d: unknown) => app.request("/api/tarjeta", con(cookie, { method: "PUT", body: JSON.stringify(d) }));
  assert.equal((await poner({ ...INICIAL, escena: "../../etc" })).status, 400); assert.equal((await poner({ ...INICIAL, titulo: "x".repeat(200) })).status, 400); assert.equal((await poner(null)).status, 400);
  assert.equal((await app.request("/api/fotos/0", con(cookie, { method: "PUT", body: "<svg onload=alert(1)>" }))).status, 400);
  assert.equal((await app.request("/api/fotos/9", con(cookie, { method: "PUT", body: JPG }))).status, 400);
  assert.equal((await app.request("/api/fotos/0", con(cookie, { method: "PUT", body: new Uint8Array(4e6) }))).status, 413);
});

test("renueva el acceso y cierra la sesión si fue revocado", async () => {
  const { cookie } = await entrar("ok-rev"); await renovarSesiones(); assert.equal((await app.request("/api/tarjeta", con(cookie))).status, 200);
  const otra = (await entrar("ok-rev2")).cookie; renueva = { renovado: false, motivo: "validador_no_disponible" }; await renovarSesiones(); assert.equal((await app.request("/api/tarjeta", con(otra))).status, 200);
  renueva = { renovado: false, motivo: "revocado" }; await renovarSesiones(); assert.equal((await app.request("/api/tarjeta", con(otra))).status, 401);
});

test("el PIN se pide en la tarjeta y solo el correcto abre sesión", async () => {
  assert.equal((await app.request(`/acceso/${ENLACE}`)).status, 200);
  assert.equal((await app.request("/acceso/corto")).status, 404);
  const probar = (pin: unknown) => app.request(`/api/acceso/${ENLACE}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin }) });
  assert.equal((await probar("12")).status, 400);
  const mal = await probar("111111"); assert.deepEqual(await mal.json(), { ok: false, error: "credenciales" }); assert.equal(mal.headers.get("set-cookie"), null);
  assert.deepEqual(await (await probar("000000")).json(), { ok: false, error: "bloqueado", minutos: 2 });
  const bien = await probar("123456"); assert.deepEqual(await bien.json(), { ok: true });
  assert.equal((await app.request("/api/tarjeta", con(bien.headers.get("set-cookie")!.split(";")[0]!))).status, 200);
});

test("la demo vende y el regalo no", async () => {
  writeFileSync(join(dist, "ver.html"), `<html><head><title>x</title></head><body><main id="escena"></main></body></html>`);
  const venta = crearApp({ base, acceso, dist, urlPublica: "https://t.test", whatsapp: "59170000000" }).app;
  const inicio = await venta.request("/"); assert.equal(inicio.status, 302); assert.equal(inicio.headers.get("location"), "/muestra/jengibre");
  const demo = await (await venta.request("/muestra/jengibre")).text(); assert.match(demo, /wa\.me\/59170000000\?text=/); assert.match(demo, /Cerquita/);
  const { cookie } = await entrar("ok-regalo"), { enlace } = await (await venta.request("/api/publicar", con(cookie, { method: "POST", body: "{}" }))).json() as { enlace: string };
  const regalo = await (await venta.request(`/t/${enlace.split("/t/")[1]}`)).text(); assert.doesNotMatch(regalo, /wa\.me|Cerquita/);
  assert.doesNotMatch(await (await app.request("/muestra/jengibre")).text(), /wa\.me/);
});

test("guarda el encuadre de cada foto y acepta tarjetas de antes", async () => {
  const { cookie } = await entrar("ok-sol"), poner = async (d: unknown) => (await app.request("/api/tarjeta", con(cookie, { method: "PUT", body: JSON.stringify(d) }))).status;
  const leer = async () => (await (await app.request("/api/tarjeta", con(cookie))).json() as { datos: typeof INICIAL }).datos.encuadres;
  const e = [null, { x: 0.2, y: 0.8, z: 1.5 }, null];
  assert.equal(await poner({ ...INICIAL, encuadres: e }), 200); assert.deepEqual(await leer(), e);
  const { encuadres: _, ...antigua } = INICIAL;
  assert.equal(await poner(antigua), 200); assert.deepEqual(await leer(), [null, null, null]);
  for (const mal of [[null], "x", [null, null, { x: 2, y: 0, z: 1 }], [null, null, { x: 0, y: 0, z: 99 }], [null, null, { x: "0", y: 0, z: 1 }]]) assert.equal(await poner({ ...INICIAL, encuadres: mal }), 400);
});
