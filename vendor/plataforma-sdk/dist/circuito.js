// Circuit breaker para llamadas al validador (fetch del JWKS).
// Estados: cerrado (normal) → abierto (fallando, se rechaza rápido) → medio_abierto (prueba una sola vez).
export function crearCircuito(opts = {}) {
    const umbral = opts.umbralFallos ?? 5;
    const tiempoAbiertoMs = (opts.tiempoAbiertoSegundos ?? 30) * 1000;
    const ahora = opts.ahora ?? (() => new Date());
    let estado = "cerrado";
    let fallosConsecutivos = 0;
    let abiertoHasta = 0;
    let medioAbiertoUsado = false;
    return {
        /** Estado actual del circuito. */
        leer() {
            const t = ahora().getTime();
            if (estado === "abierto" && t >= abiertoHasta) {
                estado = "medio_abierto";
                medioAbiertoUsado = false;
            }
            return estado;
        },
        /** ¿Se permite intentar una llamada ahora? */
        puedeEjecutar() {
            const s = this.leer();
            if (s === "cerrado")
                return true;
            if (s === "medio_abierto" && !medioAbiertoUsado)
                return true;
            return false;
        },
        /** Registra una llamada exitosa: cierra el circuito y resetea contadores. */
        registrarExito() {
            estado = "cerrado";
            fallosConsecutivos = 0;
            medioAbiertoUsado = false;
        },
        /** Registra un fallo: cuenta fallos y abre el circuito si se supera el umbral. */
        registrarFallo() {
            fallosConsecutivos++;
            if (estado === "medio_abierto" || fallosConsecutivos >= umbral) {
                estado = "abierto";
                abiertoHasta = ahora().getTime() + tiempoAbiertoMs;
                medioAbiertoUsado = false;
            }
        },
        /** Marca que el intento de medio_abierto ya se consumió (evita reintentos dentro del mismo intervalo). */
        consumirIntentoMedioAbierto() {
            medioAbiertoUsado = true;
        },
    };
}
