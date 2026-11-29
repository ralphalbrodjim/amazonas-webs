import assert from "node:assert/strict";
import test from "node:test";
import { capitalAportado, crecimientoFuente, objetivoCapital, pctDelObjetivo, rentabilidadSobreCapital } from "./objetivo.ts";

test("extra capital scales every target and is not counted as return", () => {
  assert.equal(capitalAportado(null), 85000);
  assert.equal(capitalAportado(10000), 95000);
  const rows = [{ ahora: 100, warren1: 120, tikr1: 110, warren3: 150, tikr3: null }];
  const warren = crecimientoFuente(rows, "warren", 1);
  assert.equal(objetivoCapital(warren.ratio, 85000), 102000);
  assert.equal(objetivoCapital(warren.ratio, 95000), 114000);
  assert.equal(rentabilidadSobreCapital(100000, 95000), (100000 - 95000) / 95000);
  assert.equal(crecimientoFuente(rows, "mixto", 3).ratio, null);
  assert.equal(pctDelObjetivo(100000, 114000), 100000 / 114000);
});
