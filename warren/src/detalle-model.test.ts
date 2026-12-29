import assert from "node:assert/strict";
import test from "node:test";
import { addDays, analysisAge, analysisColor, cagrTone, cierreHasta, compareCartera, compareListado, compareResumen, estrellasOrden, etiquetaOroMixto1a, etiquetaPerActual, fechaAnalisis, fechaHorizonte, fechaInformeResultados, fechasResultado, isInformeSemanal, marcaMixto30, mediaEquiponderada, mtdReturn, mtdTone, oroOrden, pasaCagr, pctEnteroCompacto, perActual, perBajo, perForward, potencialMixto1a, previousMonthEnd, referenciaSeguimiento, rentabilidadSobreCoste, resultadoDe, storedReports, trackedCompanies, type CarteraSortRow, type ResumenSortRow, type SortableListRow } from "./detalle-model.ts";
import type { Company, RadarItem } from "./types.ts";

function company(ticker: string, extra: Partial<Company> = {}): Company {
  return { id: ticker, owner_id: "owner", ticker, name: extra.name ?? ticker, exchange: null, currency: "USD", in_portfolio: extra.in_portfolio ?? false, classification: null, quality_stars: null, verdict: null, notes: null, sort: 0, ...extra };
}

function radar(ticker: string, extra: Partial<RadarItem> = {}): RadarItem {
  return { id: "r-" + ticker, owner_id: "owner", company_id: extra.company_id ?? null, ticker, name: extra.name ?? ticker, status: "vigilar", thesis: "", as_of: null, note: null, sort: 0 };
}

test("listado keeps cartera, seguimiento and radar-only tickers", () => {
  const rows = trackedCompanies(
    [company("META", { name: "Meta", in_portfolio: true }), company("DUOL", { name: "Duolingo" })],
    [radar("DUOL", { company_id: "DUOL" }), radar("JD", { name: "JD.com" })],
  );
  assert.deepEqual(rows.map((row) => [row.ticker, row.where, Boolean(row.company)]), [
    ["DUOL", "Seguimiento", true],
    ["JD", "Radar", false],
    ["META", "Cartera", true],
  ]);
});

test("earnings date is the stored next one, or the last known results date plus 90 days", () => {
  assert.deepEqual(resultadoDe({ today: "2026-11-28", nextDate: "2026-12-09" }), { kind: "known", iso: "2026-12-09" });
  assert.deepEqual(resultadoDe({ today: "2026-11-28", nextDate: "2026-11-17" }), { kind: "estimated", iso: "2027-02-15" });
  assert.equal(addDays("2026-11-19", 90), "2027-02-17");
  assert.equal(resultadoDe({ today: "2026-11-28" }), null);
  assert.deepEqual(resultadoDe({
    today: "2026-11-28",
    pastDates: fechasResultado([
      { published_on: "2026-10-30", title: "AMZN · 10-Q" },
      { published_on: "2026-10-29", title: "AMZN · 8-K · items 2.02,9.01" },
    ]),
  }), { kind: "estimated", iso: "2027-01-27" });
  assert.equal(resultadoDe({ today: "2026-11-28", pastDates: [] }), null);
  assert.equal(fechaInformeResultados({ raw: { report: "2026-11-17" } }), "2026-11-17");
  assert.equal(fechaInformeResultados({ raw: null }), null);
});

test("cagr chips and warren date use stored figures only", () => {
  assert.equal(cagrTone(0.19), "gold");
  assert.equal(cagrTone(0.15), "gold");
  assert.equal(cagrTone(0.149), "neutral");
  assert.equal(cagrTone(0), "neutral");
  assert.equal(cagrTone(-0.02), "red");
  assert.equal(fechaHorizonte("2026-11-14", 1, "2026-11-29"), "1a · nov 2027");
  assert.equal(fechaHorizonte("2026-11-14", 2, "2026-11-29"), "2a · nov 2028");
  assert.equal(fechaHorizonte("2026-11-14", 3, "2026-11-29"), "3a · nov 2029");
  assert.equal(fechaHorizonte(null, 1, "2026-11-29"), "1a · nov 2027");
  assert.equal(fechaHorizonte("2024-02-29", 1, "2026-11-29"), "1a · feb 2025");
  assert.equal(fechaAnalisis({ report_json: { fecha: "2026-11-14" }, report_sent_on: "2026-11-10", report_md: "informe" }), "2026-11-14");
  assert.equal(fechaAnalisis({ report_md: "informe", report_sent_on: "2026-11-10" }), "2026-11-10");
  assert.equal(fechaAnalisis({ report_sent_on: "2026-11-20" }), null);
  assert.equal(analysisAge("2026-01-01", ["2026-01-01", "2026-07-01"]), 0);
  assert.equal(analysisAge("2026-07-01", ["2026-01-01", "2026-07-01"]), 1);
});

function rgbOf(value: string): [number, number, number] {
  const match = value.match(/rgba?\((\d+), (\d+), (\d+)/);
  assert.ok(match, value);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function saturacion([r, g, b]: [number, number, number]): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  return max === 0 ? 0 : (max - min) / max;
}

test("analysis chips stay on a green scale from vivid to pastel", () => {
  const dates = ["2026-01-01", "2026-04-01", "2026-07-01"];
  const old = rgbOf(analysisColor("2026-01-01", dates).color);
  const mid = rgbOf(analysisColor("2026-04-01", dates).color);
  const fresh = rgbOf(analysisColor("2026-07-01", dates).color);
  const alone = rgbOf(analysisColor("2026-07-01", ["2026-07-01"]).color);
  for (const rgb of [old, mid, fresh, alone]) {
    assert.ok(rgb[1] > rgb[0] && rgb[1] > rgb[2], rgb.join(","));
    assert.ok(rgb[0] < 180, rgb.join(","));
  }
  assert.ok(saturacion(fresh) > saturacion(mid) && saturacion(mid) > saturacion(old));
  assert.deepEqual(fresh, alone);
  assert.equal(analysisColor("2026-07-01", dates).background.startsWith("rgba("), true);
});

test("column sort toggles high to low and keeps blanks last", () => {
  const rows: SortableListRow[] = [
    { ticker: "AAA", cartera: false, estrellas: 3, oro: 0.32, cagr3: 0.1, cagr1: null, mtd: 0.02, per: 12.4, per1: null, resultados: "2026-12-01", warren: null },
    { ticker: "MMM", cartera: true, estrellas: 5, oro: 0.55, cagr3: 0.4, cagr1: -0.1, mtd: null, per: 30, per1: 22.5, resultados: null, warren: "2026-11-14" },
    { ticker: "ZZZ", cartera: false, estrellas: null, oro: null, cagr3: null, cagr1: 0.2, mtd: -0.04, per: null, per1: 18, resultados: "2027-02-17", warren: "2026-11-20" },
  ];
  const order = (key: "empresa" | "cagr3" | "resultados" | "cartera" | "estrellas" | "oro", dir: "desc" | "asc") =>
    rows.slice().sort((a, b) => compareListado(a, b, key, dir)).map((row) => row.ticker);
  assert.deepEqual(order("cagr3", "desc"), ["MMM", "AAA", "ZZZ"]);
  assert.deepEqual(order("cagr3", "asc"), ["AAA", "MMM", "ZZZ"]);
  assert.deepEqual(order("resultados", "desc"), ["ZZZ", "AAA", "MMM"]);
  assert.deepEqual(order("empresa", "desc"), ["ZZZ", "MMM", "AAA"]);
  assert.deepEqual(order("empresa", "asc"), ["AAA", "MMM", "ZZZ"]);
  assert.deepEqual(order("cartera", "desc"), ["MMM", "AAA", "ZZZ"]);
  assert.deepEqual(order("cartera", "asc"), ["AAA", "ZZZ", "MMM"]);
  assert.deepEqual(order("estrellas", "desc"), ["MMM", "AAA", "ZZZ"]);
  assert.deepEqual(order("estrellas", "asc"), ["AAA", "MMM", "ZZZ"]);
  assert.deepEqual(order("oro", "desc"), ["MMM", "AAA", "ZZZ"]);
  assert.deepEqual(order("oro", "asc"), ["AAA", "MMM", "ZZZ"]);
});

test("MTD uses the last close of the previous month and the latest price", () => {
  assert.equal(previousMonthEnd("2026-11-22"), "2026-10-31");
  assert.equal(previousMonthEnd("2024-03-01"), "2024-02-29");
  const quotes = [
    { price: 100, price_date: "2026-10-30" },
    { price: 110, price_date: "2026-11-20" },
  ];
  assert.ok(Math.abs(mtdReturn(quotes, "2026-11-22")! - 0.1) < 1e-12);
  assert.equal(mtdReturn([{ price: 110, price_date: "2026-11-20" }], "2026-11-22"), null);
  assert.equal(mtdReturn([{ price: 100, price_date: "2026-10-30" }], "2026-11-22"), null);
  assert.equal(mtdTone(0.1), "up");
  assert.equal(mtdTone(-0.02), "red");
  assert.equal(mtdTone(0), "neutral");
});

test("a weekly report is not a company, but it stays in informes", () => {
  const weekly = company("SEMANAL 05/12", { classification: "informe_semanal", report_md: "semana", report_sent_on: "2026-12-05" });
  const meta = company("META", { name: "Meta", in_portfolio: true, report_md: "meta", report_sent_on: "2026-11-01" });
  assert.equal(isInformeSemanal(weekly), true);
  assert.equal(isInformeSemanal(meta), false);
  assert.deepEqual(trackedCompanies([weekly, meta], []).map((row) => row.ticker), ["META"]);
  assert.deepEqual(storedReports([weekly, meta]).map((row) => row.ticker), ["SEMANAL 05/12", "META"]);
});

test("informes lists only stored reports, newest date first", () => {
  const rows = storedReports([
    company("OLD", { report_md: "texto", report_sent_on: "2026-01-02" }),
    company("NONE"),
    company("NEW", { report_json: { fecha: "2026-11-01" }, report_sent_on: "2026-11-01" }),
    company("BLANK", { report_md: "   " }),
  ]);
  assert.deepEqual(rows.map((row) => row.ticker), ["NEW", "OLD"]);
});

test("seguimiento reference uses the analysis close, or the previous close, or 27/11/2026", () => {
  const quotes = [
    { price: 160.21, price_date: "2026-11-11", fetched_at: "2026-11-11T20:00:00Z" },
    { price: 159.58, price_date: "2026-11-13", fetched_at: "2026-11-13T20:00:00Z" },
    { price: 0, price_date: "2026-11-14", fetched_at: "2026-11-14T20:00:00Z" },
    { price: 155.34, price_date: "2026-11-27", fetched_at: "2026-11-27T20:00:00Z" },
  ];
  const analysed = referenciaSeguimiento({ report_json: { fecha: "2026-11-14" }, report_md: "informe", report_sent_on: "2026-11-10" }, quotes);
  assert.equal(analysed.wanted, "2026-11-14");
  assert.equal(analysed.date, "2026-11-13");
  assert.equal(analysed.price, 159.58);
  const bare = referenciaSeguimiento({ report_md: null, report_json: null, report_sent_on: null }, quotes);
  assert.equal(bare.wanted, "2026-11-27");
  assert.equal(bare.date, "2026-11-27");
  assert.equal(bare.price, 155.34);
  assert.equal(cierreHasta([{ price: null, price_date: "2026-11-27" }], "2026-11-27"), null);
});

test("block returns are cost-weighted for the portfolio and equal-weighted for seguimiento", () => {
  assert.ok(Math.abs(rentabilidadSobreCoste([{ pnl: 9900, cost: 112452 }, { pnl: null, cost: 10 }])! - 9900 / 112452) < 1e-12);
  assert.equal(rentabilidadSobreCoste([{ pnl: 1, cost: 0 }]), null);
  assert.ok(Math.abs(mediaEquiponderada([0.1, null, -0.04])! - 0.03) < 1e-12);
  assert.equal(mediaEquiponderada([null]), null);
});

test("trailing PER uses four recent quarters and forward PER uses the next open TIKR year", () => {
  const quarters = [1, 2, 3, 4].map((quarter) => ({
    fiscal_label: "2026Q" + quarter, kind: "historico", bpa: 1, as_of: "2026-11-01", source: "SEC", period_end: "2026-0" + quarter + "-28",
  }));
  const stale = quarters.map((row, index) => ({ ...row, period_end: "2024-0" + (index + 1) + "-28" }));
  const forward = { fiscal_label: "2027", kind: "estimado", bpa: 2, as_of: "2026-11-14", source: "TIKR", period_end: "2027-12-31" };
  assert.equal(perActual(20, "2026-11-27", quarters, "2026-11-28").value, 5);
  assert.equal(perActual(20, "2026-11-27", quarters, "2026-11-28").note, "BPA ttm SEC");
  assert.equal(perActual(20, "2026-11-27", quarters.slice(0, 3), "2026-11-28").value, null);
  assert.equal(perActual(20, "2026-11-27", stale, "2026-11-28").value, null);
  const ltm = { fiscal_label: "LTM", kind: "real", data_type: "actual", bpa: 4, as_of: "2026-11-14", source: "TIKR", period_end: "2026-09-30" };
  const fy = { fiscal_label: "FY2025", kind: "real", data_type: "actual", bpa: 5, as_of: "2026-02-01", source: "TIKR", period_end: "2025-12-31" };
  assert.equal(perActual(20, "2026-11-27", [...quarters, ltm], "2026-11-28").note, "BPA LTM TIKR");
  assert.equal(perActual(20, "2026-11-27", [...quarters, fy], "2026-11-28").value, 5);
  assert.equal(perActual(20, "2026-11-27", [...quarters, fy], "2026-11-28").note, "BPA ttm SEC");
  assert.equal(perActual(20, "2026-11-27", [fy], "2026-11-28").note, "BPA FY2025 TIKR");
  assert.equal(perForward(20, "2026-11-27", [forward], "2026-11-28").value, 10);
  assert.equal(perForward(20, "2026-11-27", [{ ...forward, period_end: "2026-06-30" }], "2026-11-28").value, null);
  assert.equal(perActual(20, "2026-11-27", quarters, "2026-11-28").negativeEps, false);
  assert.equal(perActual(20, "2026-11-27", quarters.slice(0, 3), "2026-11-28").negativeEps, false);
  assert.equal(perBajo(14.9), true);
  assert.equal(perBajo(15), false);
  assert.equal(perBajo(0), false);
  assert.equal(perBajo(null), false);
});

test("negative EPS is a PER reading and a missing EPS row stays empty", () => {
  const ltm = { fiscal_label: "LTM", kind: "real", data_type: "actual", bpa: -0.42, as_of: "2026-11-14", source: "TIKR", period_end: "2026-09-30" };
  const loss = perActual(20, "2026-11-27", [ltm], "2026-11-28");
  assert.equal(loss.value, null);
  assert.equal(loss.negativeEps, true);
  assert.equal(loss.note, "BPA LTM TIKR");
  assert.equal(perActual(20, "2026-11-27", [{ ...ltm, bpa: 0 }], "2026-11-28").negativeEps, true);
  assert.equal(perActual(null, null, [ltm], "2026-11-28").negativeEps, false);
  const fy = { fiscal_label: "FY2025", kind: "real", data_type: "actual", bpa: 5, as_of: "2026-02-01", source: "TIKR", period_end: "2025-12-31" };
  assert.equal(perActual(20, "2026-11-27", [ltm, fy], "2026-11-28").negativeEps, true);
  assert.equal(perActual(20, "2026-11-27", [ltm, fy], "2026-11-28").note, "BPA LTM TIKR");
  assert.equal(perActual(20, "2026-11-27", [{ ...fy, bpa: -2 }], "2026-11-28").negativeEps, true);
  const yahoo = { ...ltm, bpa: 2, source: "Yahoo" };
  const yahooPer = perActual(20, "2026-11-27", [ltm, yahoo], "2026-11-28");
  assert.equal(yahooPer.negativeEps, true);
  assert.equal(yahooPer.note, "BPA LTM TIKR");
  const yahooLoss = perActual(20, "2026-11-27", [{ ...yahoo, bpa: -1 }], "2026-11-28");
  assert.equal(yahooLoss.negativeEps, true);
  assert.equal(yahooLoss.note, "BPA LTM Yahoo");
  const quarters = [1, 2, 3, 4].map((quarter) => ({
    fiscal_label: "2026Q" + quarter, kind: "historico", bpa: quarter === 4 ? -10 : 1, as_of: "2026-11-01", source: "SEC", period_end: "2026-0" + quarter + "-28",
  }));
  const ttm = perActual(20, "2026-11-27", quarters, "2026-11-28");
  assert.equal(ttm.value, null);
  assert.equal(ttm.negativeEps, true);
  assert.equal(ttm.note, "BPA ttm SEC");
  const stale = quarters.map((row, index) => ({ ...row, period_end: "2024-0" + (index + 1) + "-28" }));
  assert.equal(perActual(20, "2026-11-27", stale, "2026-11-28").negativeEps, false);
  const forward = { fiscal_label: "2027", kind: "estimado", bpa: -1.2, as_of: "2026-11-14", source: "TIKR", period_end: "2027-12-31" };
  const next = perForward(20, "2026-11-27", [forward], "2026-11-28");
  assert.equal(next.value, null);
  assert.equal(next.negativeEps, true);
  assert.equal(next.note, "BPA 2027 TIKR consenso");
  assert.equal(perForward(20, "2026-11-27", [], "2026-11-28").negativeEps, false);
  assert.equal(perForward(20, "2026-11-27", [{ ...forward, period_end: "2026-06-30" }], "2026-11-28").negativeEps, false);
  const later = { ...forward, fiscal_label: "2028", bpa: 2, period_end: "2028-12-31" };
  assert.equal(perForward(20, "2026-11-27", [forward, later], "2026-11-28").value, 10);
  const yahooForward = { ...forward, source: "Yahoo", bpa: 4 };
  const mixed = perForward(20, "2026-11-27", [forward, yahooForward], "2026-11-28");
  assert.equal(mixed.value, 5);
  assert.equal(mixed.note, "BPA 2027 Yahoo consenso");
  const onlyYahoo = perForward(20, "2026-11-27", [{ ...yahooForward, bpa: -0.5 }], "2026-11-28");
  assert.equal(onlyYahoo.negativeEps, true);
  assert.equal(onlyYahoo.note, "BPA 2027 Yahoo consenso");
});

test("current PER is GAAP and forward PER is normalized estimated EPS", () => {
  const fy = { fiscal_label: "2025", kind: "historico", data_type: "actual", bpa: 1.931, as_of: "2026-12-26", source: "TIKR", period_end: "2025-12-31", currency: "CNY", note: "BPA por ADS convertido de CNY a USD · GAAP diluido" };
  const forward = { fiscal_label: "2026", kind: "estimado", data_type: "consensus", bpa: 3.0746, as_of: "2026-12-26", source: "TIKR", period_end: "2026-12-31", currency: "CNY", note: "BPA normalizado · convertido de CNY a USD" };
  const actual = perActual(27.32, "2026-12-24", [fy, forward], "2026-12-27", "USD");
  const next = perForward(27.32, "2026-12-24", [fy, forward], "2026-12-27", "USD");
  assert.equal(actual.base, "gaap");
  assert.equal(next.base, "normalizado");
  assert.ok(Math.abs((actual.value ?? 0) - 27.32 / 1.931) < 1e-12);
  assert.ok(Math.abs((next.value ?? 0) - 27.32 / 3.0746) < 1e-12);
});

test("JD current PER uses TIKR LTM EPS per ADS and labels the period end date", () => {
  const fy = { fiscal_label: "2025", kind: "historico", bpa: 1.9310, as_of: "2026-12-26", source: "TIKR", period_end: "2025-12-31", currency: "CNY", note: "BPA por ADS convertido de CNY a USD · GAAP diluido" };
  const sec = { fiscal_label: "2025", kind: "historico", bpa: 0.92, as_of: "2026-04-16", source: "SEC", period_end: "2025-12-31", currency: "USD", note: "SEC 20-F · real" };
  const yahoo = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: 1.63, as_of: "2026-12-11", source: "Yahoo", period_end: "2026-09-30", currency: "USD", note: "Yahoo Finance trailingEps · ojo: Yahoo lo da por ADS; JD reporta en CNY" };
  const tikr = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: 1.642068, as_of: "2026-12-27", source: "TIKR", period_end: "2026-09-30", currency: "CNY", note: "BPA por ADS convertido de CNY a USD · GAAP diluido" };
  const lectura = perActual(27.32, "2026-12-24", [fy, sec, yahoo, tikr], "2026-12-27", "USD");
  assert.ok(Math.abs((lectura.value ?? 0) - 27.32 / 1.642068) < 1e-12);
  assert.equal(lectura.source, "TIKR");
  assert.equal(lectura.period, "LTM");
  assert.equal(lectura.periodEnd, "2026-09-30");
  assert.equal(etiquetaPerActual(lectura), "LTM 30/09/2026 · TIKR · BPA GAAP");
  assert.notEqual(lectura.value, 27.32 / 0.92);
});

test("CSU current PER uses TIKR LTM CAD and labels the period end date", () => {
  const fy = { fiscal_label: "2025", kind: "historico", bpa: 34.649213, as_of: "2026-12-26", source: "TIKR", period_end: "2025-12-31", currency: "USD", note: "BPA convertido de USD a CAD · BPA GAAP diluido" };
  const yahoo = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: 90.5041, as_of: "2026-12-11", source: "Yahoo", period_end: "2026-09-30", currency: "CAD", note: "convertido de 63.08 USD a CAD" };
  const tikr = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: 65.195040, as_of: "2026-12-27", source: "TIKR", period_end: "2026-09-30", currency: "USD", note: "BPA convertido de USD a CAD · BPA GAAP diluido" };
  const lectura = perActual(2818.18, "2026-12-24", [fy, yahoo, tikr], "2026-12-27", "CAD");
  assert.ok(Math.abs((lectura.value ?? 0) - 2818.18 / 65.195040) < 1e-9);
  assert.equal(Math.round((lectura.value ?? 0) * 10) / 10, 43.2);
  assert.equal(etiquetaPerActual(lectura), "LTM 30/09/2026 · TIKR · BPA GAAP");
});

test("TIKR wins when it has the same latest twelve-month period as Yahoo", () => {
  const tikr = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: 4, as_of: "2026-12-20", source: "TIKR", period_end: "2026-09-30" };
  const yahoo = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: 2, as_of: "2026-12-11", source: "Yahoo", period_end: "2026-09-30" };
  const lectura = perActual(20, "2026-11-27", [tikr, yahoo], "2026-12-27");
  assert.equal(lectura.value, 5);
  assert.equal(lectura.source, "TIKR");
  assert.equal(lectura.period, "LTM");
  assert.equal(etiquetaPerActual(lectura), "LTM 30/09/2026 · TIKR · BPA GAAP");
});

test("ZEG current PER stays not meaningful and still labels the LTM end date", () => {
  const fy = { fiscal_label: "2026", kind: "historico", bpa: -0.2505, as_of: "2026-12-26", source: "TIKR", period_end: "2026-03-31", currency: "EUR", note: "BPA convertido de EUR a GBP" };
  const yahoo = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: -0.64, as_of: "2026-12-11", source: "Yahoo", period_end: "2026-09-30", currency: "EUR", note: "Yahoo trailingEps" };
  const tikr = { fiscal_label: "LTM", kind: "historico", data_type: "actual", bpa: -0.601236, as_of: "2026-12-27", source: "TIKR", period_end: "2026-09-30", currency: "EUR", note: "BPA convertido de EUR a GBP · GAAP diluido" };
  const lectura = perActual(21.45, "2026-12-24", [fy, yahoo, tikr], "2026-12-27", "GBP");
  assert.equal(lectura.negativeEps, true);
  assert.equal(lectura.period, "LTM");
  assert.equal(lectura.source, "TIKR");
  assert.equal(lectura.periodEnd, "2026-09-30");
  assert.equal(etiquetaPerActual(lectura), "LTM 30/09/2026 · TIKR · BPA GAAP");
});

test("star sort uses the rounded opportunity rating and keeps blanks last", () => {
  assert.equal(estrellasOrden(4.6), 5);
  assert.equal(estrellasOrden(null), null);
  assert.equal(estrellasOrden(0), null);
});

test("gold mark needs Mixto 1A at least 30 percent above the current price", () => {
  assert.equal(marcaMixto30(130, 100), true);
  assert.equal(marcaMixto30(129.9, 100), false);
  assert.equal(marcaMixto30(130, 0), false);
  assert.equal(marcaMixto30(null, 100), false);
  assert.equal(marcaMixto30(130, null), false);
  assert.equal(potencialMixto1a(134, 100), 0.34);
  assert.equal(potencialMixto1a(null, 100), null);
  assert.equal(potencialMixto1a(134, 0), null);
  assert.equal(pctEnteroCompacto(0.344), "+34%");
  assert.equal(pctEnteroCompacto(0.3), "+30%");
  assert.equal(pctEnteroCompacto(1.004), "+100%");
  assert.equal(etiquetaOroMixto1a(134, 100), "+34%");
  assert.equal(etiquetaOroMixto1a(130, 100), "+30%");
  assert.equal(etiquetaOroMixto1a(129.9, 100), null);
  assert.equal(etiquetaOroMixto1a(null, 100), null);
  assert.equal(etiquetaOroMixto1a(134, null), null);
  assert.equal(oroOrden(155, 100), 0.55);
  assert.equal(oroOrden(130, 100), 0.3);
  assert.equal(oroOrden(129.9, 100), null);
  assert.equal(oroOrden(null, 100), null);
});

test("cagr chips keep only rows at or above 15 percent, and both filters apply together", () => {
  const rows = [
    { cagr3: 0.2, cagr1: 0.16 },
    { cagr3: 0.15, cagr1: 0.1 },
    { cagr3: null, cagr1: 0.4 },
    { cagr3: 0.149, cagr1: 0.2 },
  ];
  assert.deepEqual(rows.filter((row) => pasaCagr(row, { cagr3: true, cagr1: false })).map((row) => row.cagr3), [0.2, 0.15]);
  assert.deepEqual(rows.filter((row) => pasaCagr(row, { cagr3: false, cagr1: true })).map((row) => row.cagr1), [0.16, 0.4, 0.2]);
  assert.deepEqual(rows.filter((row) => pasaCagr(row, { cagr3: true, cagr1: true })), [{ cagr3: 0.2, cagr1: 0.16 }]);
  assert.equal(rows.filter((row) => pasaCagr(row, { cagr3: false, cagr1: false })).length, 4);
});

test("resumen header sort toggles and keeps blanks last", () => {
  const row = (ticker: string, cagr: number | null, precio: number | null): ResumenSortRow => ({
    ticker, cart: true, medio: null, precio, rentHoy: null, obj1: null, rent1: null, obj3: null, rent3: null, cagr, resultados: null,
  });
  const rows = [row("ZZZ", 0.1, 10), row("AAA", null, 30), row("MMM", 0.4, 20)];
  const order = (dir: "asc" | "desc") => rows.slice().sort((a, b) => compareResumen(a, b, "cagr", dir)).map((item) => item.ticker);
  assert.deepEqual(order("desc"), ["MMM", "ZZZ", "AAA"]);
  assert.deepEqual(order("asc"), ["ZZZ", "MMM", "AAA"]);
  assert.deepEqual(rows.slice().sort((a, b) => compareResumen(a, b, "empresa", "asc")).map((item) => item.ticker), ["AAA", "MMM", "ZZZ"]);
});

test("resumen Obj 1A/3A sort by % upside, not by price amount", () => {
  const row = (ticker: string, obj1: number, rent1: number, obj3: number, rent3: number): ResumenSortRow => ({
    ticker, cart: true, medio: null, precio: 100, rentHoy: null, obj1, rent1, obj3, rent3, cagr: null, resultados: null,
  });
  const rows = [row("CARO", 900, 0.1, 2000, 0.2), row("BARATO", 150, 0.5, 300, 0.9), row("MEDIO", 400, 0.3, 800, 0.4)];
  assert.deepEqual(rows.slice().sort((a, b) => compareResumen(a, b, "obj1", "desc")).map((item) => item.ticker), ["BARATO", "MEDIO", "CARO"]);
  assert.deepEqual(rows.slice().sort((a, b) => compareResumen(a, b, "obj3", "desc")).map((item) => item.ticker), ["BARATO", "MEDIO", "CARO"]);
  assert.deepEqual(rows.slice().sort((a, b) => compareResumen(a, b, "obj1", "asc")).map((item) => item.ticker), ["CARO", "MEDIO", "BARATO"]);
});

test("cartera header sort goes high to low, toggles and keeps blanks last", () => {
  const row = (ticker: string, plusv3: number | null, peso: number | null): CarteraSortRow => ({
    ticker, precio: null, plusvHoy: null, precio1: null, plusv1: null, precio3: null, plusv3, cagr: null, peso, resultados: null,
  });
  const rows = [row("ZZZ", 100, 5), row("AAA", null, 30), row("MMM", 400, 20)];
  const order = (key: "plusv3" | "peso", dir: "asc" | "desc") => rows.slice().sort((a, b) => compareCartera(a, b, key, dir)).map((item) => item.ticker);
  assert.deepEqual(order("plusv3", "desc"), ["MMM", "ZZZ", "AAA"]);
  assert.deepEqual(order("plusv3", "asc"), ["ZZZ", "MMM", "AAA"]);
  assert.deepEqual(order("peso", "desc"), ["AAA", "MMM", "ZZZ"]);
  assert.deepEqual(rows.slice().sort((a, b) => compareCartera(a, b, "empresa", "asc")).map((item) => item.ticker), ["AAA", "MMM", "ZZZ"]);
});

test("cartera Precio 1A/3A sort by % upside, not by price amount", () => {
  const row = (ticker: string, precio: number | null, precio1: number | null, precio3: number | null): CarteraSortRow => ({
    ticker, precio, plusvHoy: null, precio1, plusv1: null, precio3, plusv3: null, cagr: null, peso: null, resultados: null,
  });
  // CSU has the biggest price but GOOGL/MSFT beat META on %; blanks stay last.
  const rows = [
    row("CSU", 2818, 4201.55, 4658),
    row("META", 729, 850.10, 1033),
    row("MSFT", 463.6, 636.12, 886),
    row("GOOGL", 290, 400.2, 490),
    row("AAA", null, 9999, 9999),
  ];
  const order = (key: "precio1" | "precio3", dir: "asc" | "desc") => rows.slice().sort((a, b) => compareCartera(a, b, key, dir)).map((item) => item.ticker);
  assert.deepEqual(order("precio1", "desc"), ["CSU", "GOOGL", "MSFT", "META", "AAA"]);
  assert.deepEqual(order("precio1", "asc"), ["META", "MSFT", "GOOGL", "CSU", "AAA"]);
  assert.deepEqual(order("precio3", "desc"), ["MSFT", "GOOGL", "CSU", "META", "AAA"]);
});
