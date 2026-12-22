export type EstadoCircuito = "cerrado" | "abierto" | "medio_abierto";
interface OpcionesCircuito {
    /** Fallos consecutivos antes de abrir el circuito. */
    readonly umbralFallos?: number;
    /** Segundos que el circuito permanece abierto antes de pasar a medio_abierto. */
    readonly tiempoAbiertoSegundos?: number;
    readonly ahora?: () => Date;
}
export declare function crearCircuito(opts?: OpcionesCircuito): {
    /** Estado actual del circuito. */
    leer(): EstadoCircuito;
    /** ¿Se permite intentar una llamada ahora? */
    puedeEjecutar(): boolean;
    /** Registra una llamada exitosa: cierra el circuito y resetea contadores. */
    registrarExito(): void;
    /** Registra un fallo: cuenta fallos y abre el circuito si se supera el umbral. */
    registrarFallo(): void;
    /** Marca que el intento de medio_abierto ya se consumió (evita reintentos dentro del mismo intervalo). */
    consumirIntentoMedioAbierto(): void;
};
export type Circuito = ReturnType<typeof crearCircuito>;
export {};
