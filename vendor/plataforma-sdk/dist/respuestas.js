const MOTIVOS = new Set(["vencido", "suspendido", "revocado", "invalido"]);
const esObjeto = (v) => typeof v === "object" && v !== null;
const esEntero = (v) => typeof v === "number" && Number.isInteger(v);
export function leerValidar(v) {
    if (!esObjeto(v))
        return null;
    if (v.valido === true && typeof v.sub === "string" && esEntero(v.exp) && esEntero(v.version_sesion))
        return { valido: true, sub: v.sub, exp: v.exp, version_sesion: v.version_sesion };
    if (v.valido === false && typeof v.motivo === "string" && MOTIVOS.has(v.motivo))
        return { valido: false, motivo: v.motivo };
    return null;
}
export function leerRenovar(v) {
    if (!esObjeto(v))
        return null;
    if (v.renovado === true && typeof v.token === "string" && v.token.length >= 20 && esEntero(v.exp) && esEntero(v.version_sesion))
        return { renovado: true, token: v.token, exp: v.exp, version_sesion: v.version_sesion };
    if (v.renovado === false && typeof v.motivo === "string" && MOTIVOS.has(v.motivo))
        return { renovado: false, motivo: v.motivo };
    return null;
}
const ERRORES_ENTRAR = new Set(["credenciales", "bloqueado", "suspendido", "revocado", "vencido"]);
export function leerEntrar(v) {
    if (!esObjeto(v))
        return null;
    if (v.ok === true && typeof v.token === "string" && v.token.length >= 20 && esEntero(v.exp))
        return { ok: true, token: v.token, exp: v.exp };
    if (v.ok === false && typeof v.error === "string" && ERRORES_ENTRAR.has(v.error)) {
        if (v.error === "bloqueado")
            return { ok: false, error: "bloqueado", minutos: esEntero(v.minutos) && v.minutos > 0 ? v.minutos : 1 };
        return { ok: false, error: v.error };
    }
    return null;
}
