import assert from "node:assert/strict";
import { test } from "node:test";
import { pinDe } from "./pin.ts";

test("saca el PIN de lo que se pega", () => {
  const mensaje = "🎁 *Tarjeta de Navidad 3D* (1 de 2)\n\n🔗 *Su enlace:*\nhttps://tarjetas.kaxor.online/acceso/a8842117x90\n\n🔐 PIN: *042917*\n\n_El PIN es personal. Guarde este mensaje._";
  for (const [pegado, pin] of [["042917", "042917"], [" 042 917 ", "042917"], ["PIN: *042917*", "042917"], [mensaje, "042917"], ["04-29-17", "042917"], ["1", "1"], ["12a", "12"], ["hola", ""], ["0429171", "042917"]] as const) assert.equal(pinDe(pegado), pin, pegado);
});
