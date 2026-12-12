import assert from "node:assert/strict";
import test from "node:test";
import { priceReturn } from "./math.ts";
import { arranqueObjetivo, construirFoto, rentabilidadSobreCapital, variacionRespectoObjetivo } from "./objetivo.ts";

test("la variación de inicio es el desvío frente al objetivo hoy", () => {
  const totales = { v0: 100000, v1: 120000, v2: 140000, v3: 160000 };
  const mismoDia = variacionRespectoObjetivo(100000, { fecha: "2026-12-12", valor: 100000 }, "2026-12-12", totales);
  assert.equal(mismoDia.desvio, 0);
  assert.equal(mismoDia.euros, 0);
  assert.equal(mismoDia.objetivoHoy, 100000);

  const unAnio = variacionRespectoObjetivo(123000, { fecha: "2025-12-12", valor: 100000 }, "2026-12-12", totales);
  assert.equal(unAnio.objetivoHoy, 120000);
  assert.equal(unAnio.desvio, 123000 / 120000 - 1);
  assert.equal(unAnio.euros, 3000);

  const vacio = variacionRespectoObjetivo(null, { fecha: "2026-12-12", valor: 0 }, "2026-12-12", totales);
  assert.equal(vacio.desvio, null);
  assert.equal(vacio.euros, null);
});

test("cada fuente mueve la variación porque cambian los nudos del plan", () => {
  const ancla = { fecha: "2025-12-12", valor: 100000 };
  const mixto = variacionRespectoObjetivo(110000, ancla, "2026-12-12", { v0: 100000, v1: 120000, v2: 130000, v3: 140000 });
  const warren = variacionRespectoObjetivo(110000, ancla, "2026-12-12", { v0: 100000, v1: 150000, v2: 160000, v3: 170000 });
  assert.equal(mixto.objetivoHoy, 120000);
  assert.equal(warren.objetivoHoy, 150000);
  assert.ok(mixto.euros !== null && warren.euros !== null && mixto.euros > warren.euros);
});

test("el ancla es el cierre anterior y el potencial a 3 años sale del valor y del objetivo", () => {
  const previa = construirFoto("2026-12-11", 95000, 118000, { v1: null, v2: null, v3: null }, { v1: null, v2: null, v3: null }, { v1: null, v2: null, v3: null });
  const hoy = construirFoto("2026-12-12", 95000, 123000, { v1: null, v2: null, v3: null }, { v1: null, v2: null, v3: null }, { v1: null, v2: null, v3: null });
  assert.equal(arranqueObjetivo([hoy, previa], "2026-12-12", 123000).valor, 118000);
  assert.equal(arranqueObjetivo([], "2026-12-12", 123000).valor, 123000);
  const upside = priceReturn(185000, 123000);
  assert.ok(upside !== null && Math.abs(upside - (185000 / 123000 - 1)) < 1e-12);
  assert.equal(rentabilidadSobreCapital(123000, 95000), (123000 - 95000) / 95000);
});
