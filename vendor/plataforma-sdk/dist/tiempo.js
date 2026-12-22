/** Corta una espera a los `ms` aunque la implementación de `fetch` ignore la señal de aborto (un validador colgado no cuelga al producto). */
export function conTiempo(promesa, ms, abortar) {
    let temporizador;
    const limite = new Promise((_, rechazar) => {
        temporizador = setTimeout(() => { abortar?.abort(); rechazar(new Error("timeout")); }, ms);
    });
    return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}
