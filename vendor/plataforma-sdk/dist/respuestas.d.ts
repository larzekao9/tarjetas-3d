import type { MotivoNoValido } from "./tipos.ts";
export type RespuestaValidar = {
    valido: true;
    sub: string;
    exp: number;
    version_sesion: number;
} | {
    valido: false;
    motivo: MotivoNoValido;
};
export type RespuestaRenovar = {
    renovado: true;
    token: string;
    exp: number;
    version_sesion: number;
} | {
    renovado: false;
    motivo: MotivoNoValido;
};
export declare function leerValidar(v: unknown): RespuestaValidar | null;
export declare function leerRenovar(v: unknown): RespuestaRenovar | null;
export type RespuestaEntrar = {
    ok: true;
    token: string;
    exp: number;
} | {
    ok: false;
    error: "credenciales" | "suspendido" | "revocado" | "vencido";
} | {
    ok: false;
    error: "bloqueado";
    minutos: number;
};
export declare function leerEntrar(v: unknown): RespuestaEntrar | null;
