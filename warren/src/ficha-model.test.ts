import assert from "node:assert/strict";
import test from "node:test";
import { cagrDeFicha, distanciaEntrada, enlaceAnalisis, enlacePlantilla, escenariosDeFicha, esPeriodoParcial, fotoActual, lineaValoracion, mesCalendario, notaSobre100, persUltimos3Anios, serieVentas } from "./ficha-model.ts";
import type { Company, Quote, YearRow } from "./types.ts";
import type { CompanyView } from "./view.ts";

function company(extra: Partial<Company> = {}): Company {
  return {
    id: "orcl", owner_id: "owner", ticker: "ORCL", name: "Oracle", exchange: null, currency: "USD",
    in_portfolio: true, classification: null, quality_stars: null, verdict: "Ni fu ni fa: a vigilar", notes: null, sort: 0,
    opportunity_stars: 3, opportunity_stars_note: "Warren 19/12/2026 tras T2 FY27 · 3★ (50/100) · CAGR 3A base 12,4 % con dividendo",
    report_sent_on: "2026-12-19", report_json: { fecha: "2026-12-19" }, ...extra,
  };
}

function year(partial: Partial<YearRow> & Pick<YearRow, "fiscal_label" | "kind" | "source">): YearRow {
  return {
    id: partial.fiscal_label + partial.source, company_id: "orcl", fiscal_year: partial.fiscal_year ?? null,
    sales: null, ebitda: null, ebit: null, net_income: null, bpa: null, shares_diluted: null, cash: null,
    gross_debt: null, net_debt: null, cfo: null, capex: null, fcf: null, currency: "USD", as_of: "2026-12-19", note: null,
    ...partial,
  };
}

test("Drive links stay empty until a real https URL is stored", () => {
  assert.equal(enlaceAnalisis(company()), null);
  assert.equal(enlacePlantilla(company()), null);
  assert.equal(enlaceAnalisis(company({ analisis_url: "javascript:alert(1)" })), null);
  assert.equal(enlaceAnalisis(company({ analisis_url: "http://drive.google.com/file/d/abc/view" })), null);
  assert.equal(enlaceAnalisis(company({ analisis_url: "no es una url" })), null);
  assert.equal(enlaceAnalisis(company({ analisis_url: "https://drive.google.com/file/d/abc/view" })), "https://drive.google.com/file/d/abc/view");
  assert.equal(enlacePlantilla(company({ report_json: { excel_url: "https://drive.google.com/file/d/xls/view" } })), "https://drive.google.com/file/d/xls/view");
});

test("Oracle note yields 50/100, December labels and the stored dividend CAGR", () => {
  const row = company();
  assert.equal(notaSobre100(row.opportunity_stars_note, row.report_json), 50);
  assert.equal(mesCalendario("2026-12-19"), "DIC 2026");
  assert.equal(mesCalendario("2027-12-19"), "DIC 2027");
  assert.match(lineaValoracion(row, "2026-12-18"), /Valorado el 19\/12\/2026/);
  assert.match(lineaValoracion(row, "2026-12-18"), /cierre 18\/12/);
  const view = { cagr: 0.11 } as CompanyView;
  assert.deepEqual(cagrDeFicha(row, view), { value: 0.124, conDividendo: true });
});

test("scenarios use stored bajista and optimista prices, never a made-up band", () => {
  const view = { price: 120.46, target3: 165 } as CompanyView;
  const rows = escenariosDeFicha(company({
    report_json: { valoracion: { escenarios: [{ nombre: "Bajista", precio: 75 }, { nombre: "Base", precio: 165 }, { nombre: "Optimista", precio: 262 }] } },
  }), view, null, []);
  assert.deepEqual(rows.map((row) => row.precio), [75, 165, 262]);
  const missing = escenariosDeFicha(company({ report_json: null }), view, null, []);
  assert.equal(missing[0].precio, null);
  assert.equal(missing[2].precio, null);
});

test("sales series keeps year-on-year change, including forecast years", () => {
  const serie = serieVentas([
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "SEC", sales: 53_000_000_000 }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "SEC", sales: 57_400_000_000 }),
    year({ fiscal_label: "2026", fiscal_year: 2026, kind: "historico", source: "SEC", sales: 64_800_000_000 }),
    year({ fiscal_label: "2027", fiscal_year: 2027, kind: "estimado", source: "TIKR", sales: 74_000_000_000 }),
  ]);
  assert.equal(serie.currency, "USD");
  assert.deepEqual(serie.puntos.map((row) => row.etiqueta), ["2024", "2025", "2026", "2027F"]);
  assert.equal(serie.puntos[0].yoy, null);
  assert.ok(Math.abs((serie.puntos[3].yoy ?? 0) - ((74 - 64.8) / 64.8)) < 1e-9);
});

test("missing EBITDA stays missing and does not invent a leverage ratio", () => {
  const foto = fotoActual([
    year({ fiscal_label: "2026", fiscal_year: 2026, kind: "historico", source: "SEC 10-K FY26", sales: 67_357_000_000, fcf: -23_686_000_000, net_debt: 105_410_000_000 }),
  ]);
  assert.equal(foto.ebitda, null);
  assert.equal(foto.deudaEbitda, null);
  assert.equal(foto.fcf, -23_686_000_000);
});

test("JD fotoActual keeps TIKR CNY metrics together and does not mix SEC USD sales", () => {
  const foto = fotoActual([
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "SEC", currency: "USD", sales: 158_758_000_000, fcf: null, period_end: "2024-12-31" }),
    year({
      fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "TIKR", currency: "CNY",
      sales: 1_158_819_000_000, ebitda: 48_474_000_000, fcf: 40_586_000_000, net_debt: -203_597_000_000, period_end: "2024-12-31",
    }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "SEC", currency: "USD", sales: 187_197_000_000, period_end: "2025-12-31" }),
    year({
      fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "TIKR", currency: "CNY",
      sales: 1_309_085_000_000, ebitda: 13_437_000_000, fcf: 1_597_000_000, net_debt: -157_967_000_000, period_end: "2025-12-31",
    }),
  ]);
  assert.equal(foto.etiqueta, "2025");
  assert.equal(foto.currency, "CNY");
  assert.equal(foto.ventas, 1_309_085_000_000);
  assert.equal(foto.ebitda, 13_437_000_000);
  assert.equal(foto.fcf, 1_597_000_000);
  assert.equal(foto.deudaNeta, -157_967_000_000);
  assert.ok(Math.abs((foto.margenEbitda ?? 0) - (13_437_000_000 / 1_309_085_000_000)) < 1e-12);
  assert.ok(Math.abs((foto.deudaEbitda ?? 0) - (-157_967_000_000 / 13_437_000_000)) < 1e-12);
  assert.ok(Math.abs((foto.ventasYoy ?? 0) - ((1_309_085_000_000 - 1_158_819_000_000) / 1_158_819_000_000)) < 1e-12);
  assert.notEqual(foto.ventas, 187_197_000_000);
});

test("partial-year labels and period fields are not treated as full fiscal years", () => {
  assert.equal(esPeriodoParcial({ fiscal_label: "2026 9M" }), true);
  assert.equal(esPeriodoParcial({ fiscal_label: "2026", period_label: "9M" }), true);
  assert.equal(esPeriodoParcial({ fiscal_label: "2026", period_type: "interim" }), true);
  assert.equal(esPeriodoParcial({ fiscal_label: "2026H1" }), true);
  assert.equal(esPeriodoParcial({ fiscal_label: "2026Q3" }), true);
  assert.equal(esPeriodoParcial({ fiscal_label: "2026", form: "10-Q" }), true);
  assert.equal(esPeriodoParcial({ fiscal_label: "2025" }), false);
  assert.equal(esPeriodoParcial({ fiscal_label: "LTM" }), false);
  assert.equal(esPeriodoParcial({ fiscal_label: "FY25" }), false);
});

test("IDR fotoActual and 3-year PER skip the 2026 9M interim row", () => {
  const years = [
    year({ fiscal_label: "2023", fiscal_year: 2023, kind: "historico", source: "TIKR", currency: "EUR", bpa: 1.1, period_end: "2023-12-31" }),
    year({
      fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "Indra IR", currency: "EUR",
      sales: 4_843_000_000, ebitda: 545_000_000, fcf: 328_000_000, net_debt: -86_000_000, bpa: 1.58, period_end: "2024-12-31",
    }),
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "TIKR", currency: "EUR", bpa: 1.58, period_end: "2024-12-31" }),
    year({
      fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "Indra IR", currency: "EUR",
      sales: 5_457_000_000, ebitda: 636_000_000, fcf: 364_000_000, net_debt: 583_000_000, bpa: 2.48, period_end: "2025-12-31",
    }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "TIKR", currency: "EUR", bpa: 2.48, period_end: "2025-12-31" }),
    year({
      fiscal_label: "2026 9M", fiscal_year: 2026, kind: "historico", source: "Indra IR", currency: "EUR",
      sales: 4_645_000_000, ebitda: 657_000_000, fcf: 1_692_000_000, net_debt: -1_192_000_000, bpa: 2.02, period_end: "2026-09-30",
    }),
    year({
      fiscal_label: "LTM", fiscal_year: 2026, kind: "historico", source: "Warren calc", currency: "EUR",
      ebitda: 888_000_000, bpa: 2.84, period_end: "2026-09-30",
    }),
  ];
  const foto = fotoActual(years);
  assert.equal(foto.etiqueta, "2025");
  assert.equal(foto.currency, "EUR");
  assert.equal(foto.ventas, 5_457_000_000);
  assert.equal(foto.ebitda, 636_000_000);
  assert.equal(foto.fcf, 364_000_000);
  assert.equal(foto.deudaNeta, 583_000_000);
  assert.ok(Math.abs((foto.margenEbitda ?? 0) - (636_000_000 / 5_457_000_000)) < 1e-12);
  assert.ok(Math.abs((foto.deudaEbitda ?? 0) - (583_000_000 / 636_000_000)) < 1e-12);
  assert.notEqual(foto.ventas, 4_645_000_000);
  assert.notEqual(foto.ebitda, 888_000_000);

  const quotes: Quote[] = [
    { id: "q23", company_id: "idr", price: 14, currency: "EUR", price_date: "2023-12-31", fetched_at: "2023-12-31", source: "TIKR", manual: false, note: null },
    { id: "q24", company_id: "idr", price: 17.08, currency: "EUR", price_date: "2024-12-31", fetched_at: "2024-12-31", source: "TIKR", manual: false, note: null },
    { id: "q25", company_id: "idr", price: 48.54, currency: "EUR", price_date: "2025-12-31", fetched_at: "2025-12-31", source: "TIKR", manual: false, note: null },
    { id: "q26", company_id: "idr", price: 50, currency: "EUR", price_date: "2026-09-30", fetched_at: "2026-09-30", source: "TIKR", manual: false, note: null },
  ];
  const pers = persUltimos3Anios(years, quotes);
  assert.deepEqual(pers.anos.map((row) => row.year), ["2023", "2024", "2025"]);
  assert.ok(Math.abs(pers.anos[0].per - 14 / 1.1) < 1e-12);
  assert.ok(Math.abs(pers.anos[1].per - 17.08 / 1.58) < 1e-12);
  assert.ok(Math.abs(pers.anos[2].per - 48.54 / 2.48) < 1e-12);
  assert.ok(pers.medio !== null && Math.abs(pers.medio - ((14 / 1.1) + (17.08 / 1.58) + (48.54 / 2.48)) / 3) < 1e-12);
  assert.equal(pers.anos.some((row) => row.year === "2026"), false);
});

test("three-year PER stays empty without year-end closes", () => {
  const years = [
    year({ fiscal_label: "2023", fiscal_year: 2023, kind: "historico", source: "SEC", bpa: 10, period_end: "2023-12-31" }),
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "SEC", bpa: 11, period_end: "2024-12-31" }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "SEC", bpa: 12, period_end: "2025-12-31" }),
  ];
  const quotes: Quote[] = [];
  assert.deepEqual(persUltimos3Anios(years, quotes), { medio: null, anos: [], base: null });
  assert.equal(distanciaEntrada(120.46, 112)?.toFixed(3), "0.076");
});

function jdYears(): YearRow[] {
  const salesTikr: [number, number, number][] = [
    [2021, 951_592_000_000, -0.3428],
    [2022, 1_046_236_000_000, 0.9610],
    [2023, 1_084_662_000_000, 2.2797],
    [2024, 1_158_819_000_000, 4.0206],
    [2025, 1_309_085_000_000, 1.9310],
    [2026, 1_361_325_880_000, 3.0746],
    [2027, 1_560_744_920_000, 4.2137],
    [2028, 1_627_651_660_000, 5.1732],
  ];
  const salesSec: [number, number, number][] = [
    [2021, 149_326_000_000, -0.18],
    [2022, 151_690_000_000, 0.47],
    [2023, 152_771_000_000, 1.07],
    [2024, 158_758_000_000, 1.84],
    [2025, 187_197_000_000, 0.92],
  ];
  return [
    ...salesSec.map(([year, sales, bpa]) => yearRowJd({
      fiscal_label: String(year), fiscal_year: year, kind: "historico", source: "SEC", currency: "USD",
      sales, bpa, period_end: year + "-12-31", note: "SEC 20-F · real",
    })),
    ...salesTikr.map(([year, sales, bpa]) => yearRowJd({
      fiscal_label: String(year), fiscal_year: year, kind: year >= 2026 ? "estimado" : "historico", source: "TIKR", currency: "CNY",
      sales, bpa, period_end: year + "-12-31",
      data_type: year >= 2026 ? "consensus" : null,
      note: year >= 2026
        ? "TIKR consenso · BPA normalizado · BPA por ADS convertido de CNY a USD"
        : "TIKR Financials historicals · BPA = Diluted EPS Excl Extra Items (GAAP diluido) por ADS · BPA por ADS convertido de CNY a USD",
    })),
    yearRowJd({
      fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "Excel", currency: "RMB",
      bpa: 26.86, note: "Excel · RMB por ADS. No convierte a USD.",
    }),
  ];
}

function yearRowJd(partial: Partial<YearRow> & Pick<YearRow, "fiscal_label" | "kind" | "source">): YearRow {
  return {
    id: partial.fiscal_label + partial.source, company_id: "jd", fiscal_year: partial.fiscal_year ?? null,
    sales: null, ebitda: null, ebit: null, net_income: null, bpa: null, shares_diluted: null, cash: null,
    gross_debt: null, net_debt: null, cfo: null, capex: null, fcf: null, currency: "CNY", as_of: "2026-12-27", note: null,
    ...partial,
  };
}

test("JD sales series stays on TIKR CNY and never mixes SEC USD with forecast CNY", () => {
  const serie = serieVentas([
    ...jdYears(),
    yearRowJd({ fiscal_label: "LTM", fiscal_year: 2026, kind: "historico", source: "Yahoo", currency: "USD", sales: 1, bpa: 1.63 }),
    yearRowJd({ fiscal_label: "2026 9M", fiscal_year: 2026, kind: "historico", source: "TIKR", currency: "CNY", sales: 900_000_000_000 }),
  ]);
  assert.equal(serie.currency, "CNY");
  assert.deepEqual(serie.puntos.map((row) => row.etiqueta), ["2021", "2022", "2023", "2024", "2025", "2026F", "2027F", "2028F"]);
  assert.deepEqual(serie.puntos.map((row) => row.ventas), [
    951_592_000_000, 1_046_236_000_000, 1_084_662_000_000, 1_158_819_000_000,
    1_309_085_000_000, 1_361_325_880_000, 1_560_744_920_000, 1_627_651_660_000,
  ]);
  const yoy = serie.puntos.map((row) => row.yoy === null ? null : Math.round(row.yoy * 1000) / 10);
  assert.deepEqual(yoy, [null, 9.9, 3.7, 6.8, 13.0, 4.0, 14.6, 4.3]);
  assert.equal(serie.puntos.some((row) => row.ventas === 187_197_000_000), false);
  assert.ok((serie.puntos[5].yoy ?? 0) < 0.1);
});

test("JD three-year PER uses TIKR EPS per ADS, not SEC EPS per ordinary share", () => {
  const quotes: Quote[] = [
    { id: "q23", company_id: "jd", price: 28.89, currency: "USD", price_date: "2023-12-31", fetched_at: "2023-12-31", source: "TIKR", manual: false, note: null },
    { id: "q24", company_id: "jd", price: 34.67, currency: "USD", price_date: "2024-12-31", fetched_at: "2024-12-31", source: "TIKR", manual: false, note: null },
    { id: "q25", company_id: "jd", price: 28.7, currency: "USD", price_date: "2025-12-31", fetched_at: "2025-12-31", source: "TIKR", manual: false, note: null },
  ];
  const pers = persUltimos3Anios(jdYears(), quotes, "USD");
  assert.deepEqual(pers.anos.map((row) => row.year), ["2023", "2024", "2025"]);
  assert.ok(Math.abs(pers.anos[0].per - 28.89 / 2.2797) < 1e-12);
  assert.ok(Math.abs(pers.anos[1].per - 34.67 / 4.0206) < 1e-12);
  assert.ok(Math.abs(pers.anos[2].per - 28.7 / 1.9310) < 1e-12);
  assert.ok(pers.medio !== null && Math.abs(pers.medio - 12.0529) < 0.01);
  assert.ok(pers.anos.every((row) => row.per < 16));
});

test("CSU three-year PER uses CAD-converted TIKR EPS against CAD closes", () => {
  const years = [
    year({ fiscal_label: "2023", fiscal_year: 2023, kind: "historico", source: "TIKR", currency: "USD", bpa: 38.250435, period_end: "2023-12-31", note: "BPA convertido de USD a CAD · BPA GAAP diluido" }),
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "TIKR", currency: "USD", bpa: 49.47018, period_end: "2024-12-31", note: "BPA convertido de USD a CAD · BPA GAAP diluido" }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "TIKR", currency: "USD", bpa: 34.649213, period_end: "2025-12-31", note: "BPA convertido de USD a CAD · BPA GAAP diluido" }),
  ];
  const quotes: Quote[] = [
    { id: "q23", company_id: "csu", price: 3557.476973, currency: "CAD", price_date: "2023-12-31", fetched_at: "2023-12-31", source: "TIKR", manual: false, note: null },
    { id: "q24", company_id: "csu", price: 4435.816575, currency: "CAD", price_date: "2024-12-31", fetched_at: "2024-12-31", source: "TIKR", manual: false, note: null },
    { id: "q25", company_id: "csu", price: 3450.961133, currency: "CAD", price_date: "2025-12-31", fetched_at: "2025-12-31", source: "TIKR", manual: false, note: null },
  ];
  const pers = persUltimos3Anios(years, quotes, "CAD");
  assert.deepEqual(pers.anos.map((row) => row.year), ["2023", "2024", "2025"]);
  assert.ok(pers.medio !== null && Math.abs(pers.medio - 94.1) < 0.05);
});

test("sales YoY stays empty across a missing fiscal year", () => {
  const serie = serieVentas([
    year({ fiscal_label: "2023", fiscal_year: 2023, kind: "historico", source: "TIKR", currency: "USD", sales: 100 }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "TIKR", currency: "USD", sales: 130 }),
    year({ fiscal_label: "2026", fiscal_year: 2026, kind: "estimado", source: "TIKR", currency: "USD", sales: 143 }),
  ]);
  assert.deepEqual(serie.puntos.map((row) => row.etiqueta), ["2023", "2025", "2026F"]);
  assert.equal(serie.puntos[1].yoy, null);
  assert.ok(Math.abs((serie.puntos[2].yoy ?? 0) - 0.1) < 1e-12);
});

test("IDR sales series skips 2026 9M and keeps EUR", () => {
  const serie = serieVentas([
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "Indra IR", currency: "EUR", sales: 4_843_000_000 }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "Indra IR", currency: "EUR", sales: 5_457_000_000 }),
    year({ fiscal_label: "2026 9M", fiscal_year: 2026, kind: "historico", source: "Indra IR", currency: "EUR", sales: 4_645_000_000 }),
    year({ fiscal_label: "2026", fiscal_year: 2026, kind: "estimado", source: "TIKR", currency: "EUR", sales: 6_951_020_000 }),
    year({ fiscal_label: "LTM", fiscal_year: 2026, kind: "historico", source: "Warren calc", currency: "EUR", sales: 6_000_000_000 }),
  ]);
  assert.equal(serie.currency, "EUR");
  assert.deepEqual(serie.puntos.map((row) => row.etiqueta), ["2024", "2025", "2026F"]);
  assert.equal(serie.puntos.some((row) => row.ventas === 4_645_000_000), false);
});

test("ZEG and CSU sales series keep statement currency", () => {
  const zeg = serieVentas([
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "TIKR", currency: "EUR", sales: 3_014_620_000 }),
    year({ fiscal_label: "2026", fiscal_year: 2026, kind: "historico", source: "TIKR", currency: "EUR", sales: 3_627_540_000 }),
    year({ fiscal_label: "2027", fiscal_year: 2027, kind: "estimado", source: "TIKR", currency: "EUR", sales: 3_693_300_000 }),
  ]);
  assert.equal(zeg.currency, "EUR");
  const csu = serieVentas([
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "TIKR", currency: "USD", sales: 11_623_000_000 }),
    year({ fiscal_label: "2026", fiscal_year: 2026, kind: "estimado", source: "TIKR", currency: "USD", sales: 13_785_740_000 }),
  ]);
  assert.equal(csu.currency, "USD");
});

test("BKNG three-year PER stays on split-adjusted TIKR EPS and closes", () => {
  const years = [
    year({ fiscal_label: "2023", fiscal_year: 2023, kind: "historico", source: "TIKR", currency: "USD", bpa: 4.7, period_end: "2023-12-31" }),
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "TIKR", currency: "USD", bpa: 6.91, period_end: "2024-12-31" }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "TIKR", currency: "USD", bpa: 6.62, period_end: "2025-12-31" }),
  ];
  const quotes: Quote[] = [
    { id: "q23", company_id: "bkng", price: 141.89, currency: "USD", price_date: "2023-12-31", fetched_at: "2023-12-31", source: "TIKR", manual: false, note: null },
    { id: "q24", company_id: "bkng", price: 198.74, currency: "USD", price_date: "2024-12-31", fetched_at: "2024-12-31", source: "TIKR", manual: false, note: null },
    { id: "q25", company_id: "bkng", price: 214.21, currency: "USD", price_date: "2025-12-31", fetched_at: "2025-12-31", source: "TIKR", manual: false, note: null },
  ];
  const pers = persUltimos3Anios(years, quotes, "USD");
  assert.ok(pers.medio !== null && pers.medio > 25 && pers.medio < 35);
  assert.ok(Math.abs(pers.anos[0].per - 141.89 / 4.7) < 1e-12);
});
