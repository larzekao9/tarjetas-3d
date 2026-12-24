/** Saca el PIN de lo que se pegó: solo los 6 dígitos, o el mensaje entero de WhatsApp («🔐 PIN: *123456*»). */
export function pinDe(texto: string): string {
  const m = /\bpin\b\D{0,12}(\d{6})(?!\d)/i.exec(texto) ?? /(?<!\d)(\d{6})(?!\d)/.exec(texto);
  return m ? m[1]! : texto.replace(/\D/g, "").slice(0, 6);
}
