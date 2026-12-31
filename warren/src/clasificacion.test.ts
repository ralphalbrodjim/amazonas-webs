import assert from "node:assert/strict";
import test from "node:test";
import { serieTikrDe } from "./clasificacion-serie.ts";
import type { YearRow } from "./types.ts";

function year(partial: Partial<YearRow>): YearRow {
  return {
    id: "x", company_id: "googl", fiscal_label: "2027", fiscal_year: 2027,
    kind: "estimado", sales: null, ebitda: null, ebit: null, net_income: null,
    bpa: null, shares_diluted: null, cash: null, gross_debt: null,
    net_debt: null, cfo: null, capex: null, fcf: null, currency: "USD",
    source: "TIKR", as_of: "2026-12-30", note: null, period_end: "2027-12-31",
    ...partial,
  };
}

test("serie TIKR: el ejercicio en curso no es el año 1 (Alphabet 31-12-2026)", () => {
  const years = [
    year({ fiscal_label: "2026", fiscal_year: 2026, period_end: "2026-12-31", fcf: -19_000_000_000, bpa: 12.9 }),
    year({ fiscal_label: "2027", fiscal_year: 2027, period_end: "2027-12-31", fcf: -55_700_000_000, bpa: 15.5 }),
    year({ fiscal_label: "2028", fiscal_year: 2028, period_end: "2028-12-31", fcf: -3_900_000_000, bpa: 18.9 }),
    year({ fiscal_label: "2029", fiscal_year: 2029, period_end: "2029-12-31", fcf: 40_000_000_000, bpa: 22.0 }),
  ];
  const serie = serieTikrDe(years, "2026-12-31");
  assert.deepEqual(serie.fcf, [-55_700_000_000, -3_900_000_000, 40_000_000_000]);
  assert.deepEqual(serie.bpa, [15.5, 18.9, 22.0]);
});

test("serie TIKR: sin 2029 cargado, el año 3 queda vacío y no se inventa", () => {
  const years = [
    year({ fiscal_label: "2026", fiscal_year: 2026, period_end: "2026-12-31", fcf: -19_000_000_000, bpa: 12.9 }),
    year({ fiscal_label: "2027", fiscal_year: 2027, period_end: "2027-12-31", fcf: -55_700_000_000, bpa: 15.5 }),
    year({ fiscal_label: "2028", fiscal_year: 2028, period_end: "2028-12-31", fcf: -3_900_000_000, bpa: 18.9 }),
  ];
  const serie = serieTikrDe(years, "2026-12-31");
  assert.deepEqual(serie.fcf, [-55_700_000_000, -3_900_000_000, null]);
  assert.deepEqual(serie.bpa, [15.5, 18.9, null]);
});

import { serieWarrenDe } from "./clasificacion-serie.ts";
import type { Estimate } from "./types.ts";

function estimate(partial: Partial<Estimate>): Estimate {
  return {
    id: "e", company_id: "googl", source: "warren", horizon_years: 3,
    fiscal_label: "2029", bpa: null, bpa_base: null, growth: null, per: null,
    ev_fcf: null, ev_ebitda: null, ev_ebit: null, fcf: null, ebitda: null,
    ebit: null, net_debt: null, equity_adjustments: null,
    diluted_shares: null, target_price: null, target_currency: "USD",
    as_of: "2026-12-30", note: null, ...partial,
  };
}

test("serie Warren: FCF de la proyección de su informe si la estimación no lo trae", () => {
  const report = { resumen_final: { proyeccion: [
    { anio: "2027", fcf_m: -40000 }, { anio: "2028", fcf_m: -10000 }, { anio: "2029", fcf_m: 30000 },
  ] } };
  const serie = serieWarrenDe([estimate({ horizon_years: 3, bpa: 16.0 })], report, "2026-12-31");
  assert.deepEqual(serie.fcf, [-40_000_000_000, -10_000_000_000, 30_000_000_000]);
  assert.deepEqual(serie.bpa, [null, null, 16.0]);
});

test("serie Warren: estimación en millones se pasa a absoluto", () => {
  const serie = serieWarrenDe([estimate({ horizon_years: 1, fcf: 12345, bpa: 13.0 })], null, "2026-12-31");
  assert.deepEqual(serie.fcf, [12_345_000_000, null, null]);
  assert.deepEqual(serie.bpa, [13.0, null, null]);
});

test("serie Warren: FCF despejado de su EV/FCF y objetivo", () => {
  // objetivo = (FCF x 15 - 50 + 0) / 10 = 115 -> FCF = 80 M
  const serie = serieWarrenDe([estimate({ horizon_years: 3, ev_fcf: 15, target_price: 115, diluted_shares: 10, net_debt: 50, equity_adjustments: 0 })], null, "2026-12-31");
  assert.deepEqual(serie.fcf, [null, null, 80_000_000]);
});

test("serie Warren: proyección solo con FCF/acción usa sus acciones", () => {
  const report = { resumen_final: { proyeccion: [
    { anio: "FY27", fcf_accion: 2 }, { "año": 2028, fcf: 30_000_000_000 }, { ejercicio: "2029E", fcf_mm: 40000 },
  ] } };
  const serie = serieWarrenDe([estimate({ horizon_years: 3, diluted_shares: 5000 })], report, "2026-12-31");
  assert.deepEqual(serie.fcf, [10_000_000_000, 30_000_000_000, 40_000_000_000]);
});

test("serie Warren: caja envuelta en data, años FY27 y unidad $M", () => {
  const report = { data: { caja: { anios: ["FY26", "FY27", "FY28", "FY29"], fcf_reportado: [1, -2000, 3000, 4000], unidad: "$M" } } };
  const serie = serieWarrenDe([], report, "2026-12-31");
  assert.deepEqual(serie.fcf, [-2_000_000_000, 3_000_000_000, 4_000_000_000]);
});

test("serie Warren: tabla de caja con fila FCF y columnas de años", () => {
  const report = { caja: { unidad: "M USD", tablas: [{ titulo: "Caja", columnas: ["", "2027E", "2028E", "2029E"], filas: [["FCF", "-1.500", "2.500", "3.500"], ["FCF/acción", "1", "2", "3"]] }] } };
  const serie = serieWarrenDe([], report, "2026-12-31");
  assert.deepEqual(serie.fcf, [-1_500_000_000, 2_500_000_000, 3_500_000_000]);
});

test("serie Warren: años estimados propios no TIKR completan huecos", () => {
  const years = [
    year({ source: "Warren", fiscal_label: "2027", fiscal_year: 2027, period_end: "2027-12-31", fcf: 5_000_000_000, bpa: 10 }),
    year({ source: "TIKR", fiscal_label: "2028", fiscal_year: 2028, period_end: "2028-12-31", fcf: 9_000_000_000, bpa: 12 }),
  ];
  const serie = serieWarrenDe([], null, "2026-12-31", years);
  assert.deepEqual(serie.fcf, [5_000_000_000, null, null]);
  assert.deepEqual(serie.bpa, [10, null, null]);
});
