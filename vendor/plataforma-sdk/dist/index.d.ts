import type { ConfigValidador, ResultadoVerificacion } from "./tipos.ts";
export declare function crearValidador(config: ConfigValidador): {
    verificar: (token: string) => Promise<ResultadoVerificacion>;
    validarEnLinea: (token: string) => Promise<import("./tipos.ts").ResultadoEnLinea>;
    renovar: (token: string) => Promise<import("./tipos.ts").ResultadoRenovacion>;
    entrar: (entrada: {
        enlace: string;
        pin: string;
        ip?: string;
    }) => Promise<import("./tipos.ts").ResultadoEntrada>;
};
export type { ConfigValidador, MotivoNoValido, MotivoRechazo, ResultadoEnLinea, ResultadoEntrada, ResultadoRenovacion, ResultadoVerificacion } from "./tipos.ts";
