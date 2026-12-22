// Llamadas del producto al validador con su API key: `POST /v1/validar` y `POST /v1/renovar`.
// Cada llamada tiene tiempo máximo y pasa por un circuit breaker: si el validador falla, se responde
// `validador_no_disponible` al instante (en vez de colgar al cliente) y se vuelve a probar tras una pausa.
import { crearCircuito } from "./circuito.js";
import { leerEntrar, leerRenovar, leerValidar } from "./respuestas.js";
import { conTiempo } from "./tiempo.js";
export function crearClienteEnLinea(config, circuito) {
    const c = circuito ?? crearCircuito({ ahora: config.ahora });
    const fetchHttp = config.fetch ?? globalThis.fetch;
    const base = config.validadorUrl.replace(/\/+$/, "");
    /** Devuelve el JSON, "api_key_invalida" (401) o "no_disponible" (red, 5xx, circuito abierto, respuesta rara). */
    async function llamar(ruta, cuerpoJson) {
        if (!config.apiKey)
            throw new Error("falta la apiKey del producto en la configuración del SDK");
        if (!c.puedeEjecutar())
            return "no_disponible";
        c.consumirIntentoMedioAbierto();
        try {
            const ctl = new AbortController();
            const r = await conTiempo((async () => {
                const resp = await fetchHttp(`${base}${ruta}`, {
                    method: "POST",
                    headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
                    body: JSON.stringify(cuerpoJson),
                    signal: ctl.signal,
                });
                if (resp.status === 401)
                    return "api_key_invalida"; // el servicio responde: no es una caída
                if (!resp.ok)
                    throw new Error(`HTTP ${resp.status}`);
                return await resp.json();
            })(), config.timeoutMs ?? 3000, ctl);
            c.registrarExito();
            return r;
        }
        catch {
            c.registrarFallo();
            return "no_disponible";
        }
    }
    return {
        /** ¿Este token vale AHORA? Consulta el estado actual: la suspensión o revocación se nota al instante. */
        async validarEnLinea(token) {
            const r = await llamar("/v1/validar", { token });
            if (r === "no_disponible")
                return { valido: false, motivo: "validador_no_disponible" };
            if (r === "api_key_invalida")
                return { valido: false, motivo: "api_key_invalida" };
            const p = leerValidar(r);
            if (!p)
                return { valido: false, motivo: "validador_no_disponible" };
            return p.valido ? { valido: true, sub: p.sub, exp: p.exp, versionSesion: p.version_sesion } : { valido: false, motivo: p.motivo };
        },
        /**
         * El cliente escribió su PIN en la pantalla DEL PRODUCTO: se lo pasamos al validador, que verifica el PIN, aplica el bloqueo
         * progresivo y decide el estado. Devuelve el token de acceso si acertó. Pasa la IP real del cliente (`ip`) para el límite por IP.
         * Solo se pueden canjear enlaces de ESTE producto. El enlace y el PIN no se registran en ningún sitio.
         */
        async entrar(entrada) {
            const r = await llamar("/v1/entrar", entrada);
            if (r === "no_disponible")
                return { ok: false, error: "validador_no_disponible" };
            if (r === "api_key_invalida")
                return { ok: false, error: "api_key_invalida" };
            const p = leerEntrar(r);
            return p ?? { ok: false, error: "validador_no_disponible" };
        },
        /** Pide un token nuevo (sin PIN) antes de que venza el actual. Falla si la credencial ya no está vigente. */
        async renovar(token) {
            const r = await llamar("/v1/renovar", { token });
            if (r === "no_disponible")
                return { renovado: false, motivo: "validador_no_disponible" };
            if (r === "api_key_invalida")
                return { renovado: false, motivo: "api_key_invalida" };
            const p = leerRenovar(r);
            if (!p)
                return { renovado: false, motivo: "validador_no_disponible" };
            return p.renovado ? { renovado: true, token: p.token, exp: p.exp, versionSesion: p.version_sesion } : { renovado: false, motivo: p.motivo };
        },
    };
}
