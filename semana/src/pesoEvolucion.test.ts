import assert from "node:assert/strict";
import test from "node:test";
import { filasPeso } from "./resumenModelo.ts";

test("filasPeso ordena de más reciente a más antiguo con Var % frente al registro anterior", () => {
  const filas = filasPeso([
    { fecha: "2026-12-15", kg: 86.6 },
    { fecha: "2026-12-16", kg: 86.26 },
    { fecha: "2026-12-21", kg: 87.5 },
  ]);
  assert.deepEqual(filas.map((fila) => fila.fecha), ["2026-12-21", "2026-12-16", "2026-12-15"]);
  assert.equal(filas[2].varPct, null);
  assert.ok(Math.abs((filas[1].varPct ?? 0) - -0.3926) < 0.001);
  assert.ok(Math.abs((filas[0].varPct ?? 0) - 1.4374) < 0.001);
});
