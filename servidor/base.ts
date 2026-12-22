import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { INICIAL, validar, type Datos } from "../src/datos.ts";

export interface Sesion { id: string; sub: string; token: string; exp: number; hasta: number }
export interface Fila { sub: string; datos: Datos; codigo: string | null; activa: boolean; vistas: number }

/** Una base en un solo archivo (SQLite, incluido en Node) y las fotos al lado. */
export function abrirBase(carpeta: string) {
  mkdirSync(join(carpeta, "fotos"), { recursive: true });
  const b = new DatabaseSync(join(carpeta, "tarjetas.db"));
  b.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 4000;
    CREATE TABLE IF NOT EXISTS tarjetas (sub TEXT PRIMARY KEY, carpeta TEXT NOT NULL UNIQUE, datos TEXT NOT NULL, codigo TEXT UNIQUE, activa INTEGER NOT NULL DEFAULT 0, vistas INTEGER NOT NULL DEFAULT 0, creado TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, actualizado TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS sesiones (id TEXT PRIMARY KEY, sub TEXT NOT NULL, token TEXT NOT NULL, exp INTEGER NOT NULL, hasta INTEGER NOT NULL);`);
  const aFila = (f: Record<string, unknown> | undefined): (Fila & { carpeta: string }) | null => f ? {
    sub: f.sub as string, carpeta: join(carpeta, "fotos", f.carpeta as string), datos: validar(JSON.parse(f.datos as string)) ?? INICIAL,
    codigo: f.codigo as string | null, activa: f.activa === 1, vistas: f.vistas as number,
  } : null;
  const q = {
    crear: b.prepare("INSERT INTO tarjetas (sub, carpeta, datos) VALUES (?, ?, ?) ON CONFLICT (sub) DO NOTHING"),
    porSub: b.prepare("SELECT * FROM tarjetas WHERE sub = ?"), porCodigo: b.prepare("SELECT * FROM tarjetas WHERE codigo = ? AND activa = 1"),
    guardar: b.prepare("UPDATE tarjetas SET datos = ?, actualizado = CURRENT_TIMESTAMP WHERE sub = ?"),
    publicar: b.prepare("UPDATE tarjetas SET codigo = COALESCE(codigo, ?), activa = ? WHERE sub = ?"), vista: b.prepare("UPDATE tarjetas SET vistas = vistas + 1 WHERE codigo = ?"),
    sesion: b.prepare("SELECT * FROM sesiones WHERE id = ? AND hasta > ?"), nuevaSesion: b.prepare("INSERT INTO sesiones VALUES (?, ?, ?, ?, ?)"),
    renovar: b.prepare("UPDATE sesiones SET token = ?, exp = ? WHERE id = ?"), cerrar: b.prepare("DELETE FROM sesiones WHERE id = ?"), limpiar: b.prepare("DELETE FROM sesiones WHERE hasta <= ?"), todas: b.prepare("SELECT * FROM sesiones"),
  };
  const azar = (n: number) => randomBytes(n).toString("base64url");
  return {
    tarjeta(sub: string) { q.crear.run(sub, azar(12), JSON.stringify(INICIAL)); const f = aFila(q.porSub.get(sub))!; mkdirSync(f.carpeta, { recursive: true }); return f; },
    porCodigo: (c: string) => aFila(q.porCodigo.get(c)),
    guardar: (sub: string, d: Datos) => { q.guardar.run(JSON.stringify(d), sub); },
    publicar: (sub: string, activa: boolean) => { q.publicar.run(azar(16), activa ? 1 : 0, sub); },
    contarVista: (c: string) => { q.vista.run(c); },
    abrirSesion(s: Omit<Sesion, "id">) { const id = azar(32); q.nuevaSesion.run(id, s.sub, s.token, s.exp, s.hasta); return id; },
    sesion: (id: string, ahora: number) => (q.sesion.get(id, ahora) as unknown as Sesion | undefined) ?? null,
    renovar: (id: string, token: string, exp: number) => { q.renovar.run(token, exp, id); },
    cerrarSesion: (id: string) => { q.cerrar.run(id); },
    sesionesVivas(ahora: number) { q.limpiar.run(ahora); return q.todas.all() as unknown as Sesion[]; },
    cerrar: () => b.close(),
  };
}
export type Base = ReturnType<typeof abrirBase>;
