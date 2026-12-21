import assert from "node:assert/strict";
import test from "node:test";
import { cagrDeFicha, distanciaEntrada, enlaceAnalisis, enlacePlantilla, escenariosDeFicha, fotoActual, lineaValoracion, mesCalendario, notaSobre100, persUltimos3Anios, serieVentas } from "./ficha-model.ts";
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
  assert.deepEqual(serie.map((row) => row.etiqueta), ["2024", "2025", "2026", "2027F"]);
  assert.equal(serie[0].yoy, null);
  assert.ok(Math.abs((serie[3].yoy ?? 0) - ((74 - 64.8) / 64.8)) < 1e-9);
});

test("missing EBITDA stays missing and does not invent a leverage ratio", () => {
  const foto = fotoActual([
    year({ fiscal_label: "2026", fiscal_year: 2026, kind: "historico", source: "SEC 10-K FY26", sales: 67_357_000_000, fcf: -23_686_000_000, net_debt: 105_410_000_000 }),
  ]);
  assert.equal(foto.ebitda, null);
  assert.equal(foto.deudaEbitda, null);
  assert.equal(foto.fcf, -23_686_000_000);
});

test("three-year PER stays empty without year-end closes", () => {
  const years = [
    year({ fiscal_label: "2023", fiscal_year: 2023, kind: "historico", source: "SEC", bpa: 10, period_end: "2023-12-31" }),
    year({ fiscal_label: "2024", fiscal_year: 2024, kind: "historico", source: "SEC", bpa: 11, period_end: "2024-12-31" }),
    year({ fiscal_label: "2025", fiscal_year: 2025, kind: "historico", source: "SEC", bpa: 12, period_end: "2025-12-31" }),
  ];
  const quotes: Quote[] = [];
  assert.deepEqual(persUltimos3Anios(years, quotes), { medio: null, anos: [] });
  assert.equal(distanciaEntrada(120.46, 112)?.toFixed(3), "0.076");
});
