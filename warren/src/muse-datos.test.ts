import assert from "node:assert/strict";
import test from "node:test";
import { MUSE_DATOS, museCifras, museDato } from "./muse-datos.ts";
import { carteraFuenteTargets } from "./math.ts";

test("muse data covers the 31 reported companies with ordered scenarios", () => {
  assert.equal(MUSE_DATOS.length, 31);
  for (const row of MUSE_DATOS) {
    assert.ok(row.conservador <= row.base && row.base <= row.optimista, row.ticker);
    assert.ok(row.veredicto.length > 0, row.ticker);
  }
  assert.equal(museDato("GOOG")?.ticker, "GOOGL");
  assert.equal(museDato("NOVO")?.ticker, "NOVO.B");
  assert.equal(museDato("MAPFRE")?.ticker, "MAP");
  assert.equal(museDato("XXXX"), null);
});

test("muse CAGR 1a comes from its real 1a target, 3a from base", () => {
  const google = museDato("GOOGL")!;
  const cifras = museCifras(google, 282.49);
  assert.equal(cifras.target3, 483);
  assert.ok(Math.abs(cifras.cagr3! - ((483 / 282.49) ** (1 / 3) - 1)) < 1e-12);
  assert.equal(cifras.target1, 344.7);
  assert.ok(Math.abs(cifras.cagr1! - (344.7 / 282.49 - 1)) < 1e-12);
  assert.notEqual(cifras.cagr1, cifras.cagr3);
  assert.ok(Math.abs(cifras.potencial! - (483 / 282.49 - 1)) < 1e-12);
  assert.equal(museCifras(google, null).cagr3, null);
});

test("mixto stays the Warren/TIKR average, untouched by Muse", () => {
  assert.deepEqual(carteraFuenteTargets("mixto", 266, 400.37, 322.99, 280), {
    target1: (266 + 400.37) / 2,
    target3: (322.99 + 280) / 2,
  });
  assert.equal(carteraFuenteTargets("mixto", 192, null, 232, null).target1, 192);
});
