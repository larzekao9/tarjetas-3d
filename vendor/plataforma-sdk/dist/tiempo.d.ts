/** Corta una espera a los `ms` aunque la implementación de `fetch` ignore la señal de aborto (un validador colgado no cuelga al producto). */
export declare function conTiempo<T>(promesa: Promise<T>, ms: number, abortar?: AbortController): Promise<T>;
