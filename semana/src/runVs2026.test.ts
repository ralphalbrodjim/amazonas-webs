import { test } from "node:test";
import assert from "node:assert/strict";
import { KM_2026, TOTAL_2026, anioComparado, kmPorMes } from "./runVs2026Model.ts";

test("2026: diciembre cerrado en 45 km, total 240,5 km", () => {
  assert.equal(TOTAL_2026, 240.5);
  assert.deepEqual(KM_2026, [6, 23, 12, 15, 17, 15, 8, 14, 30, 36, 17, 45]);
  assert.equal(KM_2026[11], 45);
});

test("en diciembre de 2026 se compara 2027, todo sin datos", () => {
  assert.equal(anioComparado("2026-12-29"), 2027);
  assert.deepEqual(kmPorMes([], "2026-12-29"), Array(12).fill(null));
});

test("en 2027 los meses futuros salen sin datos", () => {
  const meses = kmPorMes([], "2027-02-10");
  assert.equal(meses[0], 0);
  assert.equal(meses[1], 0);
  assert.equal(meses[2], null);
});
