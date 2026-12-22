import { type JSONWebKeySet } from "jose";
import { type Circuito } from "./circuito.ts";
import type { ConfigValidador } from "./tipos.ts";
export interface ProveedorJwks {
    /** Claves públicas actuales (ACTIVA + RETIRANDO). Lanza si no hay nada usable. `forzar` salta la caché (con límite de frecuencia). */
    obtener(opciones?: {
        forzar?: boolean;
    }): Promise<JSONWebKeySet>;
}
export declare function crearProveedorJwks(config: ConfigValidador, circuito?: Circuito): ProveedorJwks;
export type { Circuito };
