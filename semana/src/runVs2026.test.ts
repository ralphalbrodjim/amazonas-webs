import { test } from "node:test";
import assert from "node:assert/strict";
import { KM_2026, TOTAL_2026, anioComparado, kmPorMes } from "./runVs2026Model.ts";

test("2026: meses redondeados, total Adidas 221,0 km", () => {
  assert.equal(TOTAL_2026, 221);
  assert.ok(Math.abs(KM_2026.reduce((a, b) => a + b, 0) - TOTAL_2026) <= 1);
  assert.equal(KM_2026[11], 29);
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
