import { baseBpaDe, bpaUsableEnPer, exigeBpaPorAds, fechaAnalisis, monedaNormalizada, perActual, perForward, type BaseBpa, type PerYear } from "./detalle-model.ts";
import { asReport } from "./report.ts";
import { STAR_LEGEND } from "./pendientes.ts";
import type { Company, Estimate, Quote, RadarItem, YearRow } from "./types.ts";
import type { CompanyView } from "./view.ts";

const MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];

export type TonoDato = "bueno" | "malo" | "neutro" | "warren";

export type EscenarioFicha = {
  clave: "pesimista" | "base" | "optimista";
  nombre: string;
  precio: number | null;
  rent: number | null;
};

export type PuntoVenta = {
  etiqueta: string;
  ventas: number | null;
  yoy: number | null;
  forecast: boolean;
};

export type SerieVentas = {
  currency: string | null;
  puntos: PuntoVenta[];
};

export type PerAnual = { year: string; per: number };

export type LecturaCagr = { value: number | null; conDividendo: boolean | null };

function finito(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function texto(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function urlHttps(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function jsonRecord(value: unknown): Record<string, unknown> | null {
  let parsed = value;
  if (typeof parsed === "string") {
    const raw = parsed.trim();
    if (!raw) return null;
    try { parsed = JSON.parse(raw) as unknown; } catch { return null; }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return parsed as Record<string, unknown>;
}

function urlEnJson(value: unknown, keys: string[]): string | null {
  const bag = jsonRecord(value);
  if (!bag) return null;
  for (const key of keys) {
    const url = urlHttps(bag[key]);
    if (url) return url;
  }
  for (const nest of ["data", "payload"]) {
    const nested = urlEnJson(bag[nest], keys);
    if (nested) return nested;
  }
  return null;
}

/** PDF de Análisis: columna analisis_url, o report_json.analisis_url / pdf_url. */
export function enlaceAnalisis(company: Pick<Company, "analisis_url" | "report_json"> | null | undefined): string | null {
  if (!company) return null;
  return urlHttps(company.analisis_url) ?? urlEnJson(company.report_json, ["analisis_url", "pdf_url"]);
}

/** Excel de Plantilla: columna plantilla_url, o excel_url ya leído del informe. */
export function enlacePlantilla(company: Pick<Company, "plantilla_url" | "report_json"> | null | undefined): string | null {
  if (!company) return null;
  return urlHttps(company.plantilla_url) ?? urlEnJson(company.report_json, ["plantilla_url", "excel_url"]);
}

export function etiquetaEstado(stars: number | null | undefined): string | null {
  const value = typeof stars === "number" && stars >= 1 && stars <= 5 ? Math.round(stars) : null;
  return value === null ? null : STAR_LEGEND[value - 1][1];
}

export function notaSobre100(note: string | null | undefined, reportJson: unknown): number | null {
  const fromNote = /(\d{1,3})\s*\/\s*100/.exec(note ?? "");
  if (fromNote) {
    const value = Number(fromNote[1]);
    if (value >= 0 && value <= 100) return value;
  }
  const report = asReport(reportJson);
  for (const kpi of report?.dashboard?.kpis ?? []) {
    const blob = `${kpi.etiqueta ?? ""} ${kpi.valor ?? ""}`;
    const match = /(\d{1,3})\s*\/\s*100/.exec(blob);
    if (match) {
      const value = Number(match[1]);
      if (value >= 0 && value <= 100) return value;
    }
  }
  return null;
}

export function fechaCortaDia(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  return `${match[3]}/${match[2]}`;
}

export function mesCalendario(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})/.exec(iso);
  if (!match) return null;
  const month = MESES[Number(match[2]) - 1];
  return month ? `${month} ${match[1]}` : null;
}

export function sumarAnios(iso: string, years: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  return `${Number(match[1]) + years}-${match[2]}-${match[3]}`;
}

export function baseCalendario(company: Company, today: string): string {
  return fechaAnalisis(company) ?? company.opportunity_stars_at?.slice(0, 10) ?? today;
}

export function lineaValoracion(company: Company, priceDate: string | null): string {
  const valued = fechaAnalisis(company) ?? company.report_sent_on?.slice(0, 10) ?? company.opportunity_stars_at?.slice(0, 10) ?? null;
  const valuedText = valued ? valued.split("-").reverse().join("/") : null;
  const note = company.opportunity_stars_note ?? "";
  const tras = /tras\s+([^·]+)/i.exec(note);
  const contexto = tras ? "tras " + tras[1].trim() : null;
  const cierre = fechaCortaDia(priceDate);
  return [
    valuedText ? "Valorado el " + valuedText : null,
    contexto,
    cierre ? "cierre " + cierre : null,
  ].filter(Boolean).join(" · ") || "—";
}

function parsePct(raw: string): number | null {
  const match = /([+-]?\d+(?:[.,]\d+)?)\s*%/.exec(raw.replace(/\s/g, ""));
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  return Number.isFinite(value) ? value / 100 : null;
}

export function cagrDeFicha(company: Company, view: CompanyView): LecturaCagr {
  const report = asReport(company.report_json);
  const base = report?.valoracion?.escenarios?.find((row) => /base|central/i.test(row.nombre ?? ""));
  if (base?.cagr_3a) {
    const value = parsePct(base.cagr_3a);
    if (value !== null) {
      const conDividendo = /con dividendo/i.test(base.cagr_3a) ? true : /sin dividendo|sin div/i.test(base.cagr_3a) ? false : null;
      return { value, conDividendo };
    }
  }
  for (const kpi of report?.dashboard?.kpis ?? []) {
    const label = `${kpi.etiqueta ?? ""} ${kpi.valor ?? ""}`;
    if (!/cagr|tir|rentabilidad base/i.test(label)) continue;
    const value = parsePct(kpi.valor ?? "");
    if (value !== null) {
      const conDividendo = /con dividendo|c\/div/i.test(label) ? true : /sin dividendo|sin div/i.test(label) ? false : null;
      return { value, conDividendo };
    }
  }
  const note = company.opportunity_stars_note ?? "";
  if (/cagr/i.test(note)) {
    const value = parsePct(note);
    if (value !== null) {
      const conDividendo = /con dividendo/i.test(note) ? true : /sin dividendo/i.test(note) ? false : null;
      return { value, conDividendo };
    }
  }
  return { value: view.cagr, conDividendo: view.cagr === null ? null : false };
}

export function escenariosDeFicha(company: Company, view: CompanyView, radar: RadarItem | null, estimates: Estimate[]): EscenarioFicha[] {
  const report = asReport(company.report_json);
  const named = (rows: { nombre?: string | null; precio?: number | null }[] | null | undefined, clave: EscenarioFicha["clave"]) => {
    const pattern = clave === "pesimista" ? /pesim|bajist|conserv/i : clave === "optimista" ? /optim|alcist/i : /base|central/i;
    const found = rows?.find((row) => pattern.test(row.nombre ?? ""));
    return finito(found?.precio ?? null);
  };
  const warrenBajista = estimates.find((row) => row.source === "excel_bajista" && row.horizon_years === 3)?.target_price ?? null;
  const warrenOptimista = estimates.find((row) => row.source === "excel_optimista" && row.horizon_years === 3)?.target_price ?? null;
  const precio = {
    pesimista: named(report?.valoracion?.escenarios, "pesimista") ?? named(report?.dashboard?.escenarios, "pesimista") ?? finito(radar?.target_bajista) ?? finito(warrenBajista),
    base: named(report?.valoracion?.escenarios, "base") ?? named(report?.dashboard?.escenarios, "base") ?? view.target3,
    optimista: named(report?.valoracion?.escenarios, "optimista") ?? named(report?.dashboard?.escenarios, "optimista") ?? finito(radar?.target_optimista) ?? finito(warrenOptimista),
  };
  const rent = (target: number | null) => (target !== null && view.price !== null && view.price > 0 ? target / view.price - 1 : null);
  return [
    { clave: "pesimista", nombre: "Pesimista", precio: precio.pesimista, rent: rent(precio.pesimista) },
    { clave: "base", nombre: "★ Base", precio: precio.base, rent: rent(precio.base) },
    { clave: "optimista", nombre: "Optimista", precio: precio.optimista, rent: rent(precio.optimista) },
  ];
}

function esTrimestre(label: string): boolean {
  return /Q\d/i.test(label);
}

function esLtm(label: string): boolean {
  return /^(LTM|TTM)\b/i.test(label.trim());
}

const TIPO_ANUAL = /^(?:annual|anual|fy|year|yearly|full[-_ ]?year)$/i;
const TIPO_PARCIAL = /^(?:quarter|trimestre|interim|ytd|9m|6m|3m|h1|h2|q[1-4]|[1-4]t|partial|parcial)$/i;
const ETIQUETA_PARCIAL = /(?:^|[^A-Z0-9])(?:[1-9]M|H[12]|[12]H|YTD|[1-4]T|T[1-4]|9\s*MESES|6\s*MESES|3\s*MESES)(?:$|[^A-Z0-9])/i;
const ETIQUETA_PARCIAL_PEGADA = /(?:20\d{2}|FY\d{2,4})(?:[1-9]M|H[12]|[12]H)$/i;

type PeriodoFila = Pick<YearRow, "fiscal_label"> & {
  period_label?: string | null;
  period_type?: string | null;
  form?: string | null;
};

/** Interim / partial-year rows such as 9M, H1 or Q3. LTM stays out of this bucket. */
export function esPeriodoParcial(row: PeriodoFila): boolean {
  const tipo = (row.period_type ?? "").trim();
  if (tipo && TIPO_ANUAL.test(tipo)) return false;
  if (tipo && TIPO_PARCIAL.test(tipo)) return true;
  if (/^10-Q/i.test((row.form ?? "").trim())) return true;
  for (const label of [row.fiscal_label, row.period_label ?? ""]) {
    if (!label.trim()) continue;
    if (esLtm(label)) continue;
    if (esTrimestre(label) || ETIQUETA_PARCIAL.test(label) || ETIQUETA_PARCIAL_PEGADA.test(label.trim())) return true;
  }
  return false;
}

function esAnualCompleto(row: YearRow): boolean {
  return !esLtm(row.fiscal_label) && !esPeriodoParcial(row);
}

function anioDe(label: string, fiscalYear: number | null): number | null {
  if (fiscalYear && Number.isFinite(fiscalYear)) return fiscalYear;
  const match = /(20\d{2})/.exec(label);
  return match ? Number(match[1]) : null;
}

function rangoFuente(source: string, kind: string): number {
  const text = source.toUpperCase();
  if (text === "TIKR" || text.includes("TIKR")) return 0;
  if (kind === "historico") {
    if (text.includes("SEC")) return 1;
    if (text.includes("WARREN")) return 2;
    if (text.includes("EXCEL")) return 3;
    return 4;
  }
  if (text.includes("WARREN")) return 1;
  if (text.includes("S&P") || text.includes("CONSENSO") || text.includes("STREET")) return 2;
  if (text.includes("EXCEL")) return 3;
  return 4;
}

function mejorFila(rows: YearRow[], metric: keyof YearRow): YearRow | null {
  const known = rows.filter((row) => typeof row[metric] === "number" && Number.isFinite(row[metric] as number));
  if (known.length === 0) return null;
  return known.slice().sort((a, b) => {
    const gap = rangoFuente(a.source, a.kind) - rangoFuente(b.source, b.kind);
    if (gap !== 0) return gap;
    return (b.as_of ?? "").localeCompare(a.as_of ?? "");
  })[0];
}

const METRICAS_FOTO = ["sales", "ebitda", "fcf", "net_debt"] as const;
type MetricaFoto = (typeof METRICAS_FOTO)[number];

function monedaDe(row: YearRow): string {
  return monedaNormalizada(row.currency);
}

function esTikr(row: YearRow): boolean {
  return row.source.toUpperCase() === "TIKR" || row.source.toUpperCase().includes("TIKR");
}

function tieneMetrica(row: YearRow, metric: MetricaFoto): boolean {
  return typeof row[metric] === "number" && Number.isFinite(row[metric] as number);
}

function cobertura(rows: YearRow[]): number {
  return METRICAS_FOTO.filter((metric) => rows.some((row) => tieneMetrica(row, metric))).length;
}

function grupoCompleto(rows: YearRow[]): boolean {
  return cobertura(rows) === METRICAS_FOTO.length;
}

function claveGrupo(row: YearRow): string {
  return `${row.source.toUpperCase()}|${monedaDe(row)}`;
}

type SnapshotFoto = {
  etiqueta: string;
  currency: string | null;
  ventas: number | null;
  ebitda: number | null;
  fcf: number | null;
  deudaNeta: number | null;
  usaLtm: boolean;
};

function snapshotDe(rows: YearRow[], etiqueta: string, usaLtm: boolean): SnapshotFoto | null {
  if (rows.length === 0) return null;
  const tikr = rows.filter(esTikr);
  let elegidas: YearRow[];
  if (grupoCompleto(tikr)) {
    elegidas = tikr;
  } else {
    const grupos = new Map<string, YearRow[]>();
    for (const row of rows) {
      const key = claveGrupo(row);
      const current = grupos.get(key) ?? [];
      current.push(row);
      grupos.set(key, current);
    }
    const ranked = [...grupos.values()].sort((a, b) => {
      const cover = cobertura(b) - cobertura(a);
      if (cover !== 0) return cover;
      const gap = rangoFuente(a[0].source, a[0].kind) - rangoFuente(b[0].source, b[0].kind);
      if (gap !== 0) return gap;
      return (b[0].as_of ?? "").localeCompare(a[0].as_of ?? "");
    });
    elegidas = ranked[0] ?? [];
  }
  if (elegidas.length === 0) return null;
  const currency = monedaDe(elegidas[0]) || null;
  const mismaMoneda = currency ? rows.filter((row) => monedaDe(row) === currency) : rows;
  const pick = (metric: MetricaFoto) => mejorFila(elegidas, metric) ?? mejorFila(mismaMoneda, metric);
  const ventasRow = pick("sales");
  const ebitdaRow = pick("ebitda");
  const fcfRow = pick("fcf");
  const deudaRow = pick("net_debt");
  if (!ventasRow && !ebitdaRow && !fcfRow && !deudaRow) return null;
  return {
    etiqueta: usaLtm ? (ventasRow ?? ebitdaRow ?? fcfRow ?? deudaRow)!.fiscal_label : etiqueta,
    currency: monedaDe((ventasRow ?? ebitdaRow ?? fcfRow ?? deudaRow)!) || currency,
    ventas: ventasRow?.sales ?? null,
    ebitda: ebitdaRow?.ebitda ?? null,
    fcf: fcfRow?.fcf ?? null,
    deudaNeta: deudaRow?.net_debt ?? null,
    usaLtm,
  };
}

function snapshotUtil(snapshot: SnapshotFoto | null): snapshot is SnapshotFoto {
  return Boolean(snapshot && snapshot.ventas !== null && snapshot.ebitda !== null);
}

function monedaSerie(rows: YearRow[]): string | null {
  const tikr = rows.filter((row) => esTikr(row) && monedaDe(row));
  if (tikr.length) {
    const counts = new Map<string, number>();
    for (const row of tikr) counts.set(monedaDe(row), (counts.get(monedaDe(row)) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  }
  const counts = new Map<string, number>();
  for (const row of rows) {
    const currency = monedaDe(row);
    if (!currency) continue;
    counts.set(currency, (counts.get(currency) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

export function serieVentas(years: YearRow[]): SerieVentas {
  const anuales = years.filter((row) => esAnualCompleto(row));
  const yearsNums = [...new Set(anuales.map((row) => anioDe(row.fiscal_label, row.fiscal_year)).filter((year): year is number => year !== null))].sort((a, b) => a - b);
  const elegidas: { year: number; row: YearRow }[] = [];
  for (const year of yearsNums) {
    const rows = anuales.filter((row) => anioDe(row.fiscal_label, row.fiscal_year) === year);
    const picked = mejorFila(rows, "sales");
    if (picked?.sales !== null && picked?.sales !== undefined) elegidas.push({ year, row: picked });
  }
  const currency = monedaSerie(elegidas.map((item) => item.row));
  const puntos: PuntoVenta[] = elegidas
    .filter((item) => !currency || !monedaDe(item.row) || monedaDe(item.row) === currency)
    .map((item) => ({
      etiqueta: String(item.year) + (item.row.kind === "estimado" ? "F" : ""),
      ventas: item.row.sales,
      yoy: null,
      forecast: item.row.kind === "estimado",
    }));
  return {
    currency,
    puntos: puntos.map((punto, index) => {
      const prev = puntos[index - 1];
      const year = anioDe(punto.etiqueta, null);
      const prevYear = prev ? anioDe(prev.etiqueta, null) : null;
      const consecutive = year !== null && prevYear !== null && year === prevYear + 1;
      const yoy = consecutive && punto.ventas !== null && prev?.ventas ? (punto.ventas - prev.ventas) / prev.ventas : null;
      return { ...punto, yoy };
    }),
  };
}

export type FotoActual = {
  etiqueta: string;
  currency: string | null;
  ventas: number | null;
  ventasYoy: number | null;
  ebitda: number | null;
  ebitdaYoy: number | null;
  margenEbitda: number | null;
  fcf: number | null;
  deudaNeta: number | null;
  deudaEbitda: number | null;
};

export function fotoActual(years: YearRow[]): FotoActual {
  const ltm = years.filter((row) => esLtm(row.fiscal_label) || esLtm(row.period_label ?? ""));
  const anuales = years.filter((row) => esAnualCompleto(row) && row.kind === "historico");
  const lastYear = [...new Set(anuales.map((row) => anioDe(row.fiscal_label, row.fiscal_year)).filter((year): year is number => year !== null))].sort((a, b) => b - a)[0] ?? null;
  const prevYear = lastYear === null ? null : lastYear - 1;
  const lastRows = lastYear === null ? [] : anuales.filter((row) => anioDe(row.fiscal_label, row.fiscal_year) === lastYear);
  const prevRows = prevYear === null ? [] : anuales.filter((row) => anioDe(row.fiscal_label, row.fiscal_year) === prevYear);
  const ltmSnap = snapshotDe(ltm, "LTM", true);
  const anualSnap = lastYear === null ? null : snapshotDe(lastRows, String(lastYear), false);
  const actual = snapshotUtil(ltmSnap) ? ltmSnap : anualSnap;
  const prev = prevYear === null ? null : snapshotDe(prevRows, String(prevYear), false);
  const yoy = (now: number | null, before: number | null, sameCurrency: boolean) => (
    sameCurrency && now !== null && before ? (now - before) / before : null
  );
  const samePrev = Boolean(actual && prev && actual.currency && prev.currency && actual.currency === prev.currency);
  const ventas = actual?.ventas ?? null;
  const ebitda = actual?.ebitda ?? null;
  const deudaNeta = actual?.deudaNeta ?? null;
  return {
    etiqueta: actual?.etiqueta ?? "—",
    currency: actual?.currency ?? null,
    ventas,
    ventasYoy: actual?.usaLtm ? null : yoy(ventas, prev?.ventas ?? null, samePrev),
    ebitda,
    ebitdaYoy: actual?.usaLtm ? null : yoy(ebitda, prev?.ebitda ?? null, samePrev),
    margenEbitda: ebitda !== null && ventas ? ebitda / ventas : null,
    fcf: actual?.fcf ?? null,
    deudaNeta,
    deudaEbitda: deudaNeta !== null && ebitda ? deudaNeta / ebitda : null,
  };
}

function cierreHasta(quotes: Quote[], day: string): number | null {
  const rows = quotes.filter((row) => row.price !== null && row.price > 0 && row.price_date.slice(0, 10) <= day);
  rows.sort((a, b) => (a.price_date < b.price_date ? 1 : a.price_date > b.price_date ? -1 : 0));
  return rows[0]?.price ?? null;
}

export function persUltimos3Anios(years: YearRow[], quotes: Quote[], listingCurrency?: string | null): { medio: number | null; anos: PerAnual[]; base: BaseBpa | null } {
  const listing = listingCurrency ?? quotes.find((row) => row.currency)?.currency ?? null;
  const adsRequired = exigeBpaPorAds(years);
  const anuales = years.filter((row) => (
    row.kind === "historico"
    && esAnualCompleto(row)
    && row.bpa !== null
    && row.bpa > 0
    && bpaUsableEnPer(row, listing, adsRequired)
  ));
  const byYear = new Map<number, YearRow>();
  for (const row of anuales) {
    const year = anioDe(row.fiscal_label, row.fiscal_year);
    if (year === null) continue;
    const current = byYear.get(year);
    if (!current || rangoFuente(row.source, row.kind) < rangoFuente(current.source, current.kind)) byYear.set(year, row);
  }
  const last = [...byYear.keys()].sort((a, b) => b - a).slice(0, 3).reverse();
  const anos: PerAnual[] = [];
  const bases: BaseBpa[] = [];
  for (const year of last) {
    const row = byYear.get(year);
    if (!row?.bpa) continue;
    const day = row.period_end?.slice(0, 10) ?? `${year}-12-31`;
    const close = cierreHasta(quotes, day);
    if (close === null) continue;
    anos.push({ year: String(year), per: close / row.bpa });
    bases.push(baseBpaDe(row));
  }
  const base = bases.length === 0 ? null : bases.every((item) => item === bases[0]) ? bases[0] : null;
  if (anos.length < 3) return { medio: null, anos, base };
  return { medio: anos.reduce((sum, row) => sum + row.per, 0) / anos.length, anos, base };
}

export function perActualFicha(price: number | null, priceDate: string | null, years: YearRow[], today: string, listingCurrency?: string | null) {
  return perActual(price, priceDate, years as PerYear[], today, listingCurrency);
}

export function perForwardFicha(price: number | null, priceDate: string | null, years: YearRow[], today: string, listingCurrency?: string | null) {
  return perForward(price, priceDate, years as PerYear[], today, listingCurrency);
}

export function distanciaEntrada(price: number | null, entrada: number | null): number | null {
  if (price === null || entrada === null || !(entrada > 0) || !(price > 0)) return null;
  return price / entrada - 1;
}

export function posicionBarra(price: number | null, entrada: number | null, objetivo: number | null): number | null {
  if (price === null || objetivo === null || !(objetivo > 0)) return null;
  const left = entrada !== null && entrada > 0 ? Math.min(entrada, price) : Math.min(price, objetivo);
  const right = Math.max(objetivo, price, entrada ?? objetivo);
  if (!(right > left)) return 0;
  return Math.max(0, Math.min(100, ((price - left) / (right - left)) * 100));
}

export function tonoRentabilidad(value: number | null): TonoDato {
  if (value === null) return "neutro";
  if (value > 0) return "bueno";
  if (value < 0) return "malo";
  return "neutro";
}

export function tonoCagr(value: number | null): TonoDato {
  if (value === null) return "warren";
  if (value >= 0.15) return "bueno";
  if (value < 0) return "malo";
  return "warren";
}

export function bpaForecast(view: CompanyView): { bpa: number | null; per: number | null; year: string | null; producto: number | null } {
  const row = view.warren3.row;
  const bpa = finito(row?.bpa) ?? finito(row?.bpa_base);
  const per = finito(row?.per);
  const year = texto(row?.fiscal_label);
  const producto = bpa !== null && per !== null ? bpa * per : null;
  return { bpa, per, year, producto };
}
