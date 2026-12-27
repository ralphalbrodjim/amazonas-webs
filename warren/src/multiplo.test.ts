import assert from "node:assert/strict";
import test from "node:test";
import { multiploNota, multiploValoracion, multiplosDe, textoMultiplo } from "./multiplo.ts";

const adbe = {
  base: null,
  today: "2026-11-29",
  warren1: 293,
  tikr1: 266.91,
  warren3: 348,
  tikr3: 303,
  y2warren: Math.sqrt(293 * 348),
  y2tikr: Math.sqrt(266.91 * 303),
  reportJson: null,
  warrenEstimates: [
    { horizon_years: 1, per: null, note: "método BPA (PER 15x sobre BPA GAAP (SBC incluida) · software" },
    { horizon_years: 3, per: null, note: "método BPA (PER 15x sobre BPA GAAP (SBC incluida) · software" },
  ],
  tikrYears: [
    { fiscal_label: "2026", period_end: "2026-11-30", bpa: 24.48 },
    { fiscal_label: "2027", period_end: "2027-11-30", bpa: 27.41 },
    { fiscal_label: "2028", period_end: "2028-11-30", bpa: 31 },
  ],
};

test("Adobe uses the stored PER 15x and leaves the TIKR year without EPS empty", () => {
  const got = multiplosDe(adbe);
  assert.equal(textoMultiplo(got.warren.y1), "PER 15x");
  assert.equal(textoMultiplo(got.warren.y3), "PER 15x");
  assert.equal(textoMultiplo(got.warren.y2), "PER 15x");
  assert.equal(got.tikr.y1 && Math.round(got.tikr.y1.valor * 10) / 10, 9.7);
  assert.equal(got.tikr.y1?.implicito, true);
  assert.equal(got.tikr.y3, null);
  assert.equal(got.mixto.y3, null);
  assert.ok(got.mixto.y1 && got.mixto.y1.valor > 12 && got.mixto.y1.valor < 13);
});

test("a valuation block wins over the estimate note, and a missing side stays empty", () => {
  assert.deepEqual(multiploValoracion({
    valoracion: { crecimiento: { columnas: ["Escenario", "Múltiplo", "Tipo"], filas: [["Base", 15, "P/(FCF−SBC)"]] } },
  }), { tipo: "P/(FCF−SBC)", valor: 15 });
  const parsed = multiploNota("método FCF (P/FCFE 9x (11 % de rentabilidad");
  assert.equal(parsed?.tipo, "P/FCFE");
  assert.equal(parsed?.valor, 9);
  const got = multiplosDe({ ...adbe, warren1: null, y2warren: null, reportJson: { valoracion: { crecimiento: { columnas: ["Escenario", "Múltiplo", "Tipo", "Precio 1A"], filas: [["Base", 15, "P/(FCF−SBC)", 192]] } } } });
  assert.equal(got.warren.y1, null);
  assert.equal(textoMultiplo(got.warren.y3), "P/(FCF−SBC) 15x");
  assert.equal(got.warren.y2, null);
});

test("CSU implied PER ignores USD historical EPS when the listing is CAD", () => {
  const got = multiplosDe({
    ...adbe,
    listingCurrency: "CAD",
    tikr1: 3000,
    tikrYears: [
      { fiscal_label: "2025", period_end: "2025-12-31", bpa: 34.65, currency: "USD", note: "TIKR Financials historicals", kind: "historico" },
      { fiscal_label: "2027", period_end: "2027-12-31", bpa: 196.52, currency: "USD", note: "BPA convertido de USD a CAD", kind: "estimado" },
    ],
    base: "2026-12-19",
    today: "2026-12-27",
  });
  assert.equal(got.tikr.y1 && Math.round(got.tikr.y1.valor * 10) / 10, 15.3);
});
