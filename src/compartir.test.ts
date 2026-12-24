import assert from "node:assert/strict";
import { test } from "node:test";
import { conEnlace, mensaje } from "./compartir.ts";

const E = "https://t.test/t/abc";
test("el mensaje lleva el nombre, avisa de la música y termina con el enlace", () => {
  const m = mensaje({ para: " Mamá ", musica: "cascabeles" }, E);
  assert.match(m, /^Mamá, te preparé/); assert.match(m, /música/); assert.ok(m.endsWith(`\n${E}`));
  const s = mensaje({ para: "", musica: "ninguna" }, E); assert.match(s, /^Te preparé/); assert.doesNotMatch(s, /música/);
});
test("el enlace nunca se pierde al editar el mensaje", () => {
  assert.equal(conEnlace("Hola", E), `Hola\n\n${E}`); assert.equal(conEnlace("", E), E); assert.equal(conEnlace(`Mira ${E} ya`, E), `Mira ${E} ya`);
});
