import { type Circuito } from "./circuito.ts";
import type { ConfigValidador, ResultadoEnLinea, ResultadoEntrada, ResultadoRenovacion } from "./tipos.ts";
export declare function crearClienteEnLinea(config: ConfigValidador, circuito?: Circuito): {
    /** ¿Este token vale AHORA? Consulta el estado actual: la suspensión o revocación se nota al instante. */
    validarEnLinea(token: string): Promise<ResultadoEnLinea>;
    /**
     * El cliente escribió su PIN en la pantalla DEL PRODUCTO: se lo pasamos al validador, que verifica el PIN, aplica el bloqueo
     * progresivo y decide el estado. Devuelve el token de acceso si acertó. Pasa la IP real del cliente (`ip`) para el límite por IP.
     * Solo se pueden canjear enlaces de ESTE producto. El enlace y el PIN no se registran en ningún sitio.
     */
    entrar(entrada: {
        enlace: string;
        pin: string;
        ip?: string;
    }): Promise<ResultadoEntrada>;
    /** Pide un token nuevo (sin PIN) antes de que venza el actual. Falla si la credencial ya no está vigente. */
    renovar(token: string): Promise<ResultadoRenovacion>;
};
