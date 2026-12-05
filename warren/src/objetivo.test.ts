import assert from "node:assert/strict";
import test from "node:test";
import { totalesFuente } from "./math.ts";
import { capitalRegistrado, objetivoEnFecha, rentabilidadSobreCapital } from "./objetivo.ts";

test("targets match the cartera euro sums and capital falls back to 85.000", () => {
  assert.equal(capitalRegistrado([]), 85000);
  assert.equal(capitalRegistrado([1000, null]), 1000);
  const rows = [{
    valueEur: 100, price: 10, shares: 10, avg: 8, currency: "EUR", units: null,
    warren1: 12, tikr1: 11, warren3: 15, tikr3: 16,
  }];
  const warren = totalesFuente(rows, "warren");
  assert.equal(warren.v0, 100);
  assert.equal(warren.v1, 120);
  assert.equal(warren.v3, 150);
  assert.ok(warren.v2 !== null && warren.v2 > 120 && warren.v2 < 150);
  assert.equal(totalesFuente(rows, "tikr").v1, 110);
  assert.equal(rentabilidadSobreCapital(120, 100), 0.2);
  assert.equal(objetivoEnFecha("2026-11-29", 100, "2026-11-29", [{ iso: "2027-11-29", value: 120 }]), 100);
  const halfway = objetivoEnFecha("2026-01-01", 100, "2026-07-02", [{ iso: "2027-01-01", value: 200 }]);
  assert.ok(halfway > 140 && halfway < 160);
});
