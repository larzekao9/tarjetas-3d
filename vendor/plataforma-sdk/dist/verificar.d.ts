import { type JSONWebKeySet } from "jose";
import type { ResultadoVerificacion } from "./tipos.ts";
export interface VerificarEntrada {
    readonly token: string;
    readonly jwks: JSONWebKeySet;
    readonly issuer: string;
    readonly audience: string;
    readonly ahora: Date;
}
export declare function verificarToken(entrada: VerificarEntrada): Promise<ResultadoVerificacion>;
