// Verificación pura de un token de acceso (JWT).
// Recibe las claves públicas (JWKS) ya obtenidas y devuelve un resultado tipado.
// Nunca hace I/O de red: la hora y las claves se inyectan, así se prueba sin red ni reloj real.
import { decodeProtectedHeader, jwtVerify, createLocalJWKSet, errors } from "jose";
const ALGORITMO = "EdDSA";
const TYP = "at+jwt";
function motivoDeError(e) {
    if (e instanceof errors.JWTExpired)
        return "token_vencido";
    if (e instanceof errors.JWTClaimValidationFailed) {
        if (e.claim === "aud")
            return "aud_invalido";
        if (e.claim === "iss")
            return "iss_invalido";
        if (e.claim === "exp")
            return "token_vencido";
    }
    return "firma_invalida"; // firma mala, claim ausente, token malformado…
}
export async function verificarToken(entrada) {
    const { token, jwks, issuer, audience, ahora } = entrada;
    let header;
    try {
        header = decodeProtectedHeader(token);
    }
    catch {
        return { valido: false, motivo: "firma_invalida" };
    }
    if (header.alg !== ALGORITMO)
        return { valido: false, motivo: "alg_invalido" };
    if (header.typ !== TYP)
        return { valido: false, motivo: "typ_invalido" };
    if (!header.kid)
        return { valido: false, motivo: "clave_no_encontrada" };
    if (!jwks.keys.some((k) => k.kid === header.kid))
        return { valido: false, motivo: "clave_no_encontrada" };
    const conjunto = createLocalJWKSet(jwks);
    try {
        const { payload } = await jwtVerify(token, conjunto, {
            algorithms: [ALGORITMO],
            issuer,
            audience,
            typ: TYP,
            requiredClaims: ["sub", "exp", "jti"],
            currentDate: ahora,
        });
        const sub = (Array.isArray(payload.sub) ? payload.sub[0] : payload.sub);
        const aud = (Array.isArray(payload.aud) ? payload.aud[0] : payload.aud);
        const iss = (Array.isArray(payload.iss) ? payload.iss[0] : payload.iss);
        const jti = payload.jti;
        return {
            valido: true,
            sub,
            aud,
            iss,
            exp: payload.exp,
            iat: payload.iat,
            jti,
            kid: header.kid,
        };
    }
    catch (e) {
        return { valido: false, motivo: motivoDeError(e) };
    }
}
