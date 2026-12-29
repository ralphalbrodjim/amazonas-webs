import type { Company, EarningsRow, RadarItem } from "./types";

export function earningsOf(rows: EarningsRow[] | undefined, companyId: string | null | undefined): EarningsRow | null {
  if (!companyId || !rows?.length) return null;
  const found = rows.filter((row) => row.company_id === companyId);
  if (found.length === 0) return null;
  return [...found].sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""))[0];
}

function hasStoredReport(company: Company): boolean {
  if (company.report_md?.trim()) return true;
  let value: unknown = company.report_json;
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return false;
    try { value = JSON.parse(text) as unknown; } catch { return false; }
  }
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export type Listed = { ticker: string; name: string; where: "Cartera" | "Seguimiento" | "Radar"; company: Company | null };

export function isInformeSemanal(company: { classification?: string | null }): boolean {
  return company.classification === "informe_semanal";
}

export function trackedCompanies(companies: Company[], radar: RadarItem[]): Listed[] {
  const listed = companies.filter((company) => !isInformeSemanal(company));
  const byTicker = new Set(listed.map((company) => company.ticker.toUpperCase()));
  const byId = new Set(listed.map((company) => company.id));
  const rows: Listed[] = listed.map((company) => ({
    ticker: company.ticker,
    name: company.name,
    where: company.in_portfolio ? "Cartera" : "Seguimiento",
    company,
  }));
  const weeklyIds = new Set(companies.filter((company) => isInformeSemanal(company)).map((company) => company.id));
  for (const item of radar) {
    if (byTicker.has(item.ticker.toUpperCase())) continue;
    if (item.company_id && byId.has(item.company_id)) continue;
    if (item.company_id && weeklyIds.has(item.company_id)) continue;
    rows.push({ ticker: item.ticker, name: item.name, where: "Radar", company: null });
  }
  rows.sort((a, b) => a.ticker.localeCompare(b.ticker));
  return rows;
}

/** Same hurdle as the Resumen filter «CAGR · 15 %». */
export const CAGR_FUERTE = 0.15;

/** True when the row clears every active 15 % hurdle. A missing figure fails an active filter. */
export function pasaCagr(row: { cagr3: number | null; cagr1: number | null }, filtros: { cagr3: boolean; cagr1: boolean }, hurdle = CAGR_FUERTE): boolean {
  const clears = (value: number | null) => value !== null && value + 1e-12 >= hurdle;
  if (filtros.cagr3 && !clears(row.cagr3)) return false;
  if (filtros.cagr1 && !clears(row.cagr1)) return false;
  return true;
}

export const UMBRAL_MIXTO_1A = 0.3;

/** Compact integer percent for the gold column, e.g. +34%. */
export function pctEnteroCompacto(value: number): string {
  const rounded = Math.round(value * 100);
  return (rounded > 0 ? "+" : "") + String(rounded) + "%";
}

/** Mixto 1A upside versus the current price. Missing figures stay null. */
export function potencialMixto1a(objetivoMixto1a: number | null, precio: number | null): number | null {
  if (objetivoMixto1a === null || precio === null || !(precio > 0) || !Number.isFinite(objetivoMixto1a) || !Number.isFinite(precio)) return null;
  return (objetivoMixto1a - precio) / precio;
}

/** Gold mark when Mixto 1A is at least 30 % above the current price. Missing figures stay unmarked. */
export function marcaMixto30(objetivoMixto1a: number | null, precio: number | null): boolean {
  const potencial = potencialMixto1a(objetivoMixto1a, precio);
  return potencial !== null && potencial + 1e-12 >= UMBRAL_MIXTO_1A;
}

/** Gold-column label. Only when Mixto 1A is at least 30 % above the current price. */
export function etiquetaOroMixto1a(objetivoMixto1a: number | null, precio: number | null): string | null {
  if (!marcaMixto30(objetivoMixto1a, precio)) return null;
  const potencial = potencialMixto1a(objetivoMixto1a, precio);
  return potencial === null ? null : pctEnteroCompacto(potencial);
}

/** Mixto 1A upside used to sort the gold column. Rows without the gold mark stay blank. */
export function oroOrden(objetivoMixto1a: number | null, precio: number | null): number | null {
  return marcaMixto30(objetivoMixto1a, precio) ? potencialMixto1a(objetivoMixto1a, precio) : null;
}

export const TOP_INICIO = 5;

export type FilaCagrInicio = {
  ticker: string;
  name: string;
  value: number;
  companyTicker: string | null;
  objetivo: number | null;
  currency: string | null;
  resultado: Resultado | null;
};

export type FilaOroInicio = {
  ticker: string;
  name: string;
  potencial: number;
  etiqueta: string;
  companyTicker: string | null;
  objetivo: number | null;
  currency: string | null;
  resultado: Resultado | null;
};

type FilaRankingBase = {
  ticker: string;
  name: string;
  companyTicker?: string | null;
  company?: { ticker: string } | null;
  currency?: string | null;
  resultado?: Resultado | null;
};

function tickerEmpresa(row: FilaRankingBase): string | null {
  if (row.companyTicker) return row.companyTicker;
  return row.company?.ticker ?? null;
}

function cifraObjetivo(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function cmpDescTicker(a: { ticker: string; value: number }, b: { ticker: string; value: number }): number {
  if (b.value !== a.value) return b.value - a.value;
  return a.ticker.localeCompare(b.ticker);
}

type FilaCagrBase = FilaRankingBase & { cagr3: number | null; cagr1: number | null; target3?: number | null; target1?: number | null };

function filasCagr(rows: FilaCagrBase[], horizonte: "cagr3" | "cagr1"): FilaCagrInicio[] {
  return rows
    .filter((row) => {
      const value = row[horizonte];
      return value !== null && Number.isFinite(value);
    })
    .map((row) => ({
      ticker: row.ticker,
      name: row.name,
      value: row[horizonte] as number,
      companyTicker: tickerEmpresa(row),
      objetivo: cifraObjetivo(horizonte === "cagr3" ? row.target3 : row.target1),
      currency: row.currency ?? null,
      resultado: row.resultado ?? null,
    }));
}

/** Highest known CAGR first. Missing figures stay out. Ties keep ticker order. */
export function topCagrInicio(rows: FilaCagrBase[], horizonte: "cagr3" | "cagr1", limit = TOP_INICIO): FilaCagrInicio[] {
  return filasCagr(rows, horizonte).sort(cmpDescTicker).slice(0, Math.max(0, limit));
}

/** Lowest known CAGR first, for the ▼ flechita. Missing figures stay out. */
export function bottomCagrInicio(rows: FilaCagrBase[], horizonte: "cagr3" | "cagr1", limit = TOP_INICIO): FilaCagrInicio[] {
  return filasCagr(rows, horizonte)
    .sort((a, b) => (a.value !== b.value ? a.value - b.value : a.ticker.localeCompare(b.ticker)))
    .slice(0, Math.max(0, limit));
}

/** Every Mixto 1A gold mark, highest upside first. Uses the same 30 % rule as the Listado. */
export function rankingOroInicio(
  rows: (FilaRankingBase & { objetivoMixto1a: number | null; precio: number | null })[],
): FilaOroInicio[] {
  const ranked: FilaOroInicio[] = [];
  for (const row of rows) {
    if (!marcaMixto30(row.objetivoMixto1a, row.precio)) continue;
    const potencial = potencialMixto1a(row.objetivoMixto1a, row.precio);
    const etiqueta = etiquetaOroMixto1a(row.objetivoMixto1a, row.precio);
    if (potencial === null || etiqueta === null) continue;
    ranked.push({
      ticker: row.ticker,
      name: row.name,
      potencial,
      etiqueta,
      companyTicker: tickerEmpresa(row),
      objetivo: cifraObjetivo(row.objetivoMixto1a),
      currency: row.currency ?? null,
      resultado: row.resultado ?? null,
    });
  }
  ranked.sort((a, b) => b.potencial - a.potencial || a.ticker.localeCompare(b.ticker));
  return ranked;
}

export type CagrTone = "gold" | "red" | "neutral";

export function cagrTone(value: number): CagrTone {
  if (!Number.isFinite(value)) return "neutral";
  if (value < 0) return "red";
  if (value + 1e-12 >= CAGR_FUERTE) return "gold";
  return "neutral";
}

/** Last calendar day of the month before `today`. */
export function previousMonthEnd(today: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(today);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!month) return null;
  const end = new Date(Date.UTC(year, month - 1, 0));
  const y = end.getUTCFullYear();
  const m = String(end.getUTCMonth() + 1).padStart(2, "0");
  const d = String(end.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Price return from the last close on or before the previous month-end to the latest price after that date. */
export function mtdReturn(quotes: { price: number | null; price_date: string }[], today: string): number | null {
  const end = previousMonthEnd(today);
  const day = today.slice(0, 10);
  if (!end || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const usable = quotes.filter((row) => row.price !== null && row.price > 0 && /^\d{4}-\d{2}-\d{2}/.test(row.price_date) && row.price_date.slice(0, 10) <= day);
  if (usable.length === 0) return null;
  const latest = usable.slice().sort((a, b) => b.price_date.localeCompare(a.price_date))[0];
  const base = usable.filter((row) => row.price_date.slice(0, 10) <= end).sort((a, b) => b.price_date.localeCompare(a.price_date))[0];
  if (!latest || !base || latest.price_date.slice(0, 10) <= end) return null;
  return (latest.price as number) / (base.price as number) - 1;
}

export function mtdTone(value: number): "up" | "red" | "neutral" {
  if (!Number.isFinite(value)) return "neutral";
  if (value > 0) return "up";
  if (value < 0) return "red";
  return "neutral";
}

export function addMonths(iso: string, months: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!month || !day) return null;
  const index = month - 1 + months;
  const last = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const out = new Date(Date.UTC(year, index, Math.min(day, last)));
  const y = out.getUTCFullYear();
  const m = String(out.getUTCMonth() + 1).padStart(2, "0");
  const d = String(out.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type Resultado = { kind: "known" | "estimated"; iso: string };

function fechaIso(value: string | null | undefined): string | null {
  const iso = value?.slice(0, 10) ?? "";
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
}

export function addDays(iso: string, days: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Earnings release (8-K item 2.02) beats a later 10-Q. A 6-K counts only when there is no 2.02. */
export function fechasResultado(items: { published_on: string; title: string }[]): string[] {
  const avisos = items.filter((item) => /\b2\.02\b/i.test(item.title));
  const chosen = avisos.length > 0 ? avisos : items.filter((item) => /\b(10-Q|10-K|20-F|6-K)\b/i.test(item.title));
  return chosen.map((item) => fechaIso(item.published_on)).filter((iso): iso is string => Boolean(iso));
}

/** Report date stored on the earnings row, used when the next date is already past. */
export function fechaInformeResultados(row: { raw?: unknown } | null): string | null {
  const raw = row?.raw;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const report = (raw as { report?: unknown }).report;
  return typeof report === "string" ? report : null;
}

/** Confirmada solo cuando la fecha mostrada es next_date y certainty vale confirmed. */
export function fechaCalendarioConfirmada(row: {
  resultado: Resultado;
  nextDate?: string | null;
  certainty?: string | null;
}): boolean {
  if (row.certainty !== "confirmed") return false;
  const stored = row.nextDate?.slice(0, 10) ?? "";
  return stored !== "" && stored === row.resultado.iso;
}

/** A future stored date is confirmed. Otherwise the latest known results date plus 90 days is an estimate. */
export function resultadoDe(input: { today: string; nextDate?: string | null; reportDate?: string | null; pastDates?: string[] }): Resultado | null {
  const day = input.today.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const next = fechaIso(input.nextDate);
  if (next && next >= day) return { kind: "known", iso: next };
  const past = [next, fechaIso(input.reportDate), ...(input.pastDates ?? []).map((value) => fechaIso(value))]
    .filter((iso): iso is string => Boolean(iso && iso <= day));
  if (past.length === 0) return null;
  const last = past.sort().at(-1) as string;
  const estimated = addDays(last, 90);
  return estimated ? { kind: "estimated", iso: estimated } : null;
}

/** Most recent results date already presented, on or before today. */
export function ultimoResultadoDe(input: { today: string; nextDate?: string | null; reportDate?: string | null; pastDates?: string[] }): string | null {
  const day = input.today.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const past = [fechaIso(input.nextDate), fechaIso(input.reportDate), ...(input.pastDates ?? []).map((value) => fechaIso(value))]
    .filter((iso): iso is string => Boolean(iso && iso <= day));
  return past.length ? (past.sort().at(-1) as string) : null;
}

/**
 * Calendar state after presenting: stays 10 more days as «Pendiente»;
 * once marked, «Actualizada» in green for a month (30 days) from the
 * mark, then gone.
 */
export function estadoResultadoCalendario(input: { today: string; presento: string | null; marcado: string | null }): "pendiente" | "actualizado" | null {
  const day = input.today.slice(0, 10);
  const presento = fechaIso(input.presento);
  if (!presento || presento > day) return null;
  const marcado = fechaIso(input.marcado);
  if (marcado && marcado >= presento) {
    const fin = addDays(marcado, 30);
    return fin && day < fin ? "actualizado" : null;
  }
  const fin = addDays(presento, 11);
  return fin && day < fin ? "pendiente" : null;
}

export type EntradaCalendarioOrdenable = {
  estado: "pendiente" | "actualizado" | null;
  iso: string;
  marcado?: string | null;
  name: string;
};

/**
 * Order in «Próximos resultados»: «Pendiente» first (needs action), then
 * upcoming results by date, and «Actualizada» at the bottom sinking as
 * they age — newest update first within that bottom block, oldest last.
 */
export function compararEntradasCalendario(a: EntradaCalendarioOrdenable, b: EntradaCalendarioOrdenable): number {
  const grupo = (e: EntradaCalendarioOrdenable) => (e.estado === "pendiente" ? 0 : e.estado === "actualizado" ? 2 : 1);
  const ga = grupo(a);
  const gb = grupo(b);
  if (ga !== gb) return ga - gb;
  if (ga === 2) {
    const ma = a.marcado ?? a.iso;
    const mb = b.marcado ?? b.iso;
    return mb.localeCompare(ma) || b.iso.localeCompare(a.iso) || a.name.localeCompare(b.name, "es");
  }
  return a.iso.localeCompare(b.iso) || a.name.localeCompare(b.name, "es");
}

/** Close used when a seguimiento company has no stored Warren analysis. */
export const CIERRE_SIN_ANALISIS = "2026-11-27";

/** Latest stored close on or before `day`. A missing session falls back to the previous close. */
export function cierreHasta(
  quotes: { price: number | null; price_date: string; fetched_at?: string | null }[],
  day: string,
): { price: number; date: string } | null {
  const limit = day.slice(0, 10);
  const rows = quotes.filter((row) => row.price !== null && row.price > 0 && row.price_date.slice(0, 10) <= limit);
  rows.sort((a, b) => {
    const ad = a.price_date.slice(0, 10);
    const bd = b.price_date.slice(0, 10);
    if (ad !== bd) return ad < bd ? 1 : -1;
    const af = a.fetched_at ?? "";
    const bf = b.fetched_at ?? "";
    return af < bf ? 1 : af > bf ? -1 : 0;
  });
  const top = rows[0];
  if (!top || top.price === null) return null;
  return { price: top.price, date: top.price_date.slice(0, 10) };
}

/** Latest stored close versus the previous distinct close date, same currency. */
export function variacionDia(
  quotes: { price: number | null; price_date: string; fetched_at?: string | null; currency?: string }[],
  today: string,
): number | null {
  const rows = quotes
    .filter((row) => row.price !== null && row.price > 0 && row.price_date.slice(0, 10) <= today)
    .sort((a, b) => b.price_date.localeCompare(a.price_date) || (b.fetched_at ?? "").localeCompare(a.fetched_at ?? ""));
  const latest = rows[0];
  if (!latest || latest.price === null) return null;
  const previous = rows.find((row) => row.price_date.slice(0, 10) < latest.price_date.slice(0, 10) && row.currency === latest.currency);
  if (!previous || previous.price === null || previous.price <= 0) return null;
  return latest.price / previous.price - 1;
}

/** Reference price for a company that is not in the portfolio. Portfolio average prices are not touched. */
export function referenciaSeguimiento(
  company: { report_md?: string | null; report_json?: unknown; report_sent_on?: string | null } | null,
  quotes: { price: number | null; price_date: string; fetched_at?: string | null }[],
): { wanted: string; price: number | null; date: string | null } {
  const wanted = fechaAnalisis(company) ?? CIERRE_SIN_ANALISIS;
  const close = cierreHasta(quotes, wanted);
  return { wanted, price: close?.price ?? null, date: close?.date ?? null };
}

/** Total euro gain divided by total euro cost. Rows without both figures stay out. */
export function rentabilidadSobreCoste(rows: { pnl: number | null; cost: number | null }[]): number | null {
  let pnl = 0;
  let cost = 0;
  let count = 0;
  for (const row of rows) {
    if (row.pnl === null || row.cost === null || !Number.isFinite(row.pnl) || !(row.cost > 0)) continue;
    pnl += row.pnl;
    cost += row.cost;
    count += 1;
  }
  return count === 0 ? null : pnl / cost;
}

/** Equal-weighted mean. Missing returns stay out of the average. */
export function mediaEquiponderada(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (known.length === 0) return null;
  return known.reduce((sum, value) => sum + value, 0) / known.length;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Orientative horizon label. Analysis date plus N years, otherwise today plus N years. Month stays the calendar month. */
export function fechaHorizonte(base: string | null, years: number, today: string): string | null {
  const raw = (base && /^\d{4}-\d{2}-\d{2}/.test(base) ? base : today).slice(0, 10);
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(raw);
  if (!match || !Number.isInteger(years) || years < 1) return null;
  const month = MESES[Number(match[2]) - 1];
  const year = Number(match[1]) + years;
  if (!month || !Number.isFinite(year)) return null;
  return years + "a · " + month + " " + year;
}

/** Date printed on the stored Warren analysis. `report_json.fecha` is the analysis date; `report_sent_on` is the fallback when the report exists. */
export function fechaAnalisis(company: { report_md?: string | null; report_json?: unknown; report_sent_on?: string | null } | null): string | null {
  if (!company) return null;
  let parsed: unknown = company.report_json;
  if (typeof parsed === "string") {
    const text = parsed.trim();
    if (!text) parsed = null;
    else try { parsed = JSON.parse(text) as unknown; } catch { parsed = null; }
  }
  const fecha = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as { fecha?: unknown }).fecha : null;
  const fromJson = typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}/.test(fecha) ? fecha.slice(0, 10) : null;
  if (fromJson) return fromJson;
  const sent = company.report_sent_on?.slice(0, 10) ?? "";
  const hasBody = Boolean(company.report_md?.trim()) || Boolean(parsed && typeof parsed === "object");
  return hasBody && /^\d{4}-\d{2}-\d{2}$/.test(sent) ? sent : null;
}

/** 0 = oldest analysis in the list, 1 = newest. A single date is the newest. */
export function analysisAge(iso: string, dates: string[]): number {
  const stamp = (value: string) => Date.parse(value.slice(0, 10) + "T00:00:00Z");
  const times = dates.map(stamp).filter((value) => Number.isFinite(value));
  const current = stamp(iso);
  if (!times.length || !Number.isFinite(current)) return 1;
  const oldest = Math.min(...times);
  const newest = Math.max(...times);
  if (newest === oldest) return 1;
  return (current - oldest) / (newest - oldest);
}

type AnalisisRgb = readonly [number, number, number];

/** Oldest pastel, mid clear green, newest vivid green. All stay readable on the Listado navy. */
const ANALISIS_OLD: AnalisisRgb = [148, 214, 180];
const ANALISIS_MID: AnalisisRgb = [110, 240, 176];
const ANALISIS_NEW: AnalisisRgb = [40, 255, 132];

function mixAnalisis(from: AnalisisRgb, to: AnalisisRgb, t: number): AnalisisRgb {
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return [mix(from[0], to[0]), mix(from[1], to[1]), mix(from[2], to[2])];
}

export function analysisColor(iso: string, dates: string[]): { color: string; background: string; border: string } {
  const ratio = analysisAge(iso, dates);
  const [r, g, b] = ratio <= 0.5
    ? mixAnalisis(ANALISIS_OLD, ANALISIS_MID, ratio / 0.5)
    : mixAnalisis(ANALISIS_MID, ANALISIS_NEW, (ratio - 0.5) / 0.5);
  return { color: `rgb(${r}, ${g}, ${b})`, background: `rgba(${r}, ${g}, ${b}, 0.22)`, border: `rgba(${r}, ${g}, ${b}, 0.55)` };
}

export type PerYear = {
  fiscal_label: string;
  kind: string;
  bpa: number | null;
  as_of?: string | null;
  source?: string | null;
  data_type?: string | null;
  period_end?: string | null;
  currency?: string | null;
  note?: string | null;
};

export type BaseBpa = "gaap" | "normalizado";

export type PerLectura = {
  value: number | null;
  asOf: string | null;
  note: string | null;
  negativeEps: boolean;
  base: BaseBpa | null;
  period: string | null;
  source: string | null;
  periodEnd: string | null;
};

const EMPTY_PER: PerLectura = { value: null, asOf: null, note: null, negativeEps: false, base: null, period: null, source: null, periodEnd: null };

export function monedaNormalizada(value: string | null | undefined): string {
  const currency = (value ?? "").trim().toUpperCase();
  return currency === "RMB" ? "CNY" : currency;
}

function divisaConvertida(note: string): string | null {
  const converted = /convertido(?:\s+de\s+(?:[0-9]+(?:[.,][0-9]+)?\s+)?[A-Z]{3})?\s+a\s+([A-Z]{3})/i.exec(note)
    ?? /cotizaci[oó]n(?:\s+del\s+ADR)?\s+en\s+([A-Z]{3})/i.exec(note);
  return converted ? monedaNormalizada(converted[1]) : null;
}

/** True when stored BPA is already in the listing currency. Statement currency may differ. */
export function bpaEnDivisaCotizacion(
  row: { currency?: string | null; note?: string | null },
  listingCurrency: string | null | undefined,
): boolean {
  const listing = monedaNormalizada(listingCurrency);
  if (!listing) return true;
  const note = row.note ?? "";
  const converted = divisaConvertida(note);
  if (converted) return converted === listing;
  if (/no convierte/i.test(note)) return monedaNormalizada(row.currency) === listing;
  if (/\bpor ADS\b/i.test(note) && listing === "USD") return true;
  const rowCcy = monedaNormalizada(row.currency);
  if (!rowCcy) return true;
  return rowCcy === listing;
}

export function exigeBpaPorAds(rows: { note?: string | null }[]): boolean {
  return rows.some((row) => /\bpor ADS\b/i.test(row.note ?? ""));
}

export function bpaPorAds(row: { note?: string | null; currency?: string | null }, listingCurrency: string | null | undefined): boolean {
  const note = row.note ?? "";
  if (/\bpor ADS\b/i.test(note)) return true;
  const converted = divisaConvertida(note);
  return Boolean(converted && converted === monedaNormalizada(listingCurrency) && monedaNormalizada(listingCurrency) === "USD");
}

export function bpaUsableEnPer(
  row: { currency?: string | null; note?: string | null },
  listingCurrency: string | null | undefined,
  adsRequired: boolean,
): boolean {
  if (!bpaEnDivisaCotizacion(row, listingCurrency)) return false;
  if (adsRequired && !bpaPorAds(row, listingCurrency)) return false;
  return true;
}

export function baseBpaDe(row: { kind?: string | null; data_type?: string | null; note?: string | null }): BaseBpa {
  const kind = (row.kind ?? "").toLowerCase();
  const data = (row.data_type ?? "").toLowerCase();
  const note = row.note ?? "";
  if (kind === "estimado" || data === "consensus" || data === "guidance") return "normalizado";
  if (/normalizado|non-gaap|ajustado|consenso/i.test(note) && !/gaap diluido|bpa gaap/i.test(note)) return "normalizado";
  return "gaap";
}

export function etiquetaBaseBpa(base: BaseBpa | null | undefined): string | null {
  if (base === "normalizado") return "BPA normalizado";
  if (base === "gaap") return "BPA GAAP";
  return null;
}

function fechaPeriodoPer(iso: string | null | undefined): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : null;
}

export function etiquetaPeriodoPer(lectura: Pick<PerLectura, "period" | "source" | "periodEnd">): string | null {
  const periodo = [lectura.period, fechaPeriodoPer(lectura.periodEnd)].filter(Boolean).join(" ");
  const bits = [periodo || null, lectura.source].filter(Boolean);
  return bits.length ? bits.join(" · ") : null;
}

export function etiquetaPerActual(lectura: PerLectura): string | null {
  const bits = [etiquetaPeriodoPer(lectura), etiquetaBaseBpa(lectura.base)].filter(Boolean);
  return bits.length ? bits.join(" · ") : null;
}

const QUARTER = /Q[1-4]$/i;

function daysBetween(later: string, earlier: string): number {
  return (Date.parse(later.slice(0, 10) + "T00:00:00Z") - Date.parse(earlier.slice(0, 10) + "T00:00:00Z")) / 86400000;
}

function latestDate(dates: (string | null | undefined)[]): string | null {
  const known = dates.filter((value): value is string => Boolean(value)).map((value) => value.slice(0, 10)).sort();
  return known.at(-1) ?? null;
}

function sourceIs(year: PerYear, source: string): boolean {
  return (year.source ?? "").toUpperCase() === source.toUpperCase();
}

function isTikr(year: PerYear): boolean {
  return sourceIs(year, "TIKR");
}

function positiveEps(year: PerYear): boolean {
  return year.bpa !== null && year.bpa > 0;
}

function finiteEps(year: PerYear): boolean {
  return year.bpa !== null && Number.isFinite(year.bpa);
}

function isReportedKind(year: PerYear): boolean {
  const kind = year.kind.toLowerCase();
  const data = (year.data_type ?? "").toLowerCase();
  return kind === "real" || kind === "historico" || data === "actual";
}

function isReportedActual(year: PerYear): boolean {
  return positiveEps(year) && isReportedKind(year);
}

function isTikrActual(year: PerYear): boolean {
  return isTikr(year) && isReportedActual(year);
}

function isYahooActual(year: PerYear): boolean {
  return sourceIs(year, "YAHOO") && isReportedActual(year);
}

function fromBpa(price: number, priceDate: string | null, bpa: number, asOf: string | null | undefined, note: string, base: BaseBpa, period: string | null = null, source: string | null = null, periodEnd: string | null = null): PerLectura {
  return { value: price / bpa, asOf: latestDate([priceDate, asOf]), note, negativeEps: false, base, period, source, periodEnd };
}

function negativePer(priceDate: string | null, asOf: string | null | undefined, note: string, base: BaseBpa, period: string | null = null, source: string | null = null, periodEnd: string | null = null): PerLectura {
  return { value: null, asOf: latestDate([priceDate, asOf]), note, negativeEps: true, base, period, source, periodEnd };
}

function yearsParaPer(years: PerYear[], listingCurrency: string | null | undefined): PerYear[] {
  const adsRequired = exigeBpaPorAds(years);
  return years.filter((year) => bpaUsableEnPer(year, listingCurrency, adsRequired));
}

/** Positive PER strictly under 15. Fifteen itself stays neutral. */
export function perBajo(value: number | null): boolean {
  return value !== null && value > 0 && value < 15;
}

type CandidatoPer = {
  periodEnd: string;
  period: string;
  source: "TIKR" | "Yahoo" | "SEC";
  bpa: number;
  asOf: string | null;
  base: BaseBpa;
  note: string;
};

function fuentePerActual(year: PerYear): CandidatoPer["source"] | null {
  if (isTikr(year)) return "TIKR";
  if (sourceIs(year, "YAHOO")) return "Yahoo";
  if ((year.source ?? "SEC").toUpperCase().includes("SEC")) return "SEC";
  return null;
}

function rangoFuentePer(source: CandidatoPer["source"]): number {
  return source === "TIKR" ? 0 : source === "Yahoo" ? 1 : 2;
}

function esLtmLabel(label: string): boolean {
  return /^(LTM|TTM)$/i.test(label.trim());
}

function esAnualCerrado(year: PerYear, day: string): boolean {
  const label = year.fiscal_label.trim();
  if (!/^(FY)?\d{4}$/i.test(label)) return false;
  const end = year.period_end?.slice(0, 10) ?? "";
  return Boolean(end && end <= day);
}

function candidatosDoceMeses(years: PerYear[], day: string): CandidatoPer[] {
  const out: CandidatoPer[] = [];
  for (const year of years) {
    if (!isReportedKind(year) || !finiteEps(year) || !year.period_end) continue;
    const source = fuentePerActual(year);
    if (source !== "TIKR" && source !== "Yahoo") continue;
    const end = year.period_end.slice(0, 10);
    if (esLtmLabel(year.fiscal_label)) {
      out.push({
        periodEnd: end,
        period: "LTM",
        source,
        bpa: year.bpa!,
        asOf: year.as_of ?? null,
        base: baseBpaDe(year),
        note: "BPA LTM " + source,
      });
      continue;
    }
    if (!esAnualCerrado(year, day)) continue;
    out.push({
      periodEnd: end,
      period: year.fiscal_label.trim(),
      source,
      bpa: year.bpa!,
      asOf: year.as_of ?? null,
      base: baseBpaDe(year),
      note: "BPA " + year.fiscal_label.trim() + " " + source,
    });
  }
  const quarters = years
    .filter((year) => (year.source ?? "SEC").toUpperCase() === "SEC" && year.kind === "historico" && QUARTER.test(year.fiscal_label) && year.bpa !== null && year.period_end)
    .slice()
    .sort((a, b) => (a.period_end! < b.period_end! ? 1 : a.period_end! > b.period_end! ? -1 : 0));
  const four = quarters.slice(0, 4);
  const newest = four[0]?.period_end?.slice(0, 10) ?? null;
  const oldest = four[3]?.period_end?.slice(0, 10) ?? null;
  const fresh = Boolean(four.length >= 4 && newest && oldest && daysBetween(day, newest) <= 450 && daysBetween(newest, oldest) <= 400);
  if (fresh && newest) {
    out.push({
      periodEnd: newest,
      period: "TTM",
      source: "SEC",
      bpa: four.reduce((sum, year) => sum + (year.bpa ?? 0), 0),
      asOf: latestDate(four.map((year) => year.as_of)),
      base: "gaap",
      note: "BPA ttm SEC",
    });
  }
  return out;
}

/** Current PER uses the latest twelve-month period by period_end. TIKR wins for that period; Yahoo or SEC TTM only if TIKR lacks it. A non-positive EPS on that period is not meaningful. */
export function perActual(price: number | null, priceDate: string | null, years: PerYear[], today: string, listingCurrency?: string | null): PerLectura {
  if (price === null || !(price > 0)) return EMPTY_PER;
  const day = today.slice(0, 10);
  const candidates = candidatosDoceMeses(yearsParaPer(years, listingCurrency), day);
  if (candidates.length === 0) return EMPTY_PER;
  const latestEnd = candidates.map((row) => row.periodEnd).sort().at(-1)!;
  const chosen = candidates
    .filter((row) => row.periodEnd === latestEnd)
    .sort((a, b) => rangoFuentePer(a.source) - rangoFuentePer(b.source) || (b.asOf ?? "").localeCompare(a.asOf ?? ""))[0];
  if (!chosen) return EMPTY_PER;
  if (!(chosen.bpa > 0)) return negativePer(priceDate, chosen.asOf, chosen.note, chosen.base, chosen.period, chosen.source, chosen.periodEnd);
  return fromBpa(price, priceDate, chosen.bpa, chosen.asOf, chosen.note, chosen.base, chosen.period, chosen.source, chosen.periodEnd);
}

function nextOpenEstimate(years: PerYear[], source: string, day: string): PerYear | undefined {
  return openEstimates(years, source, day).find((year) => positiveEps(year));
}

function openEstimates(years: PerYear[], source: string, day: string): PerYear[] {
  return years
    .filter((year) => year.kind === "estimado" && sourceIs(year, source) && finiteEps(year) && year.period_end && year.period_end.slice(0, 10) >= day)
    .slice()
    .sort((a, b) => (a.period_end! < b.period_end! ? -1 : a.period_end! > b.period_end! ? 1 : 0));
}

/** Forward one-year PER = latest price / EPS of the first estimated year that has not closed yet. TIKR wins; Yahoo consensus is the fallback.
 *  A non-positive EPS on that year is a negative reading, not missing data. */
export function perForward(price: number | null, priceDate: string | null, years: PerYear[], today: string, listingCurrency?: string | null): PerLectura {
  if (price === null || !(price > 0)) return EMPTY_PER;
  const day = today.slice(0, 10);
  const usable = yearsParaPer(years, listingCurrency);
  const next = nextOpenEstimate(usable, "TIKR", day) ?? nextOpenEstimate(usable, "YAHOO", day);
  if (next && positiveEps(next)) {
    const vendor = sourceIs(next, "YAHOO") ? "Yahoo" : "TIKR";
    return fromBpa(price, priceDate, next.bpa!, next.as_of, "BPA " + next.fiscal_label + " " + vendor + " consenso", "normalizado");
  }
  const loss = openEstimates(usable, "TIKR", day).find((year) => !positiveEps(year)) ?? openEstimates(usable, "YAHOO", day).find((year) => !positiveEps(year));
  if (!loss || loss.bpa === null) return EMPTY_PER;
  const vendor = sourceIs(loss, "YAHOO") ? "Yahoo" : "TIKR";
  return negativePer(priceDate, loss.as_of, "BPA " + loss.fiscal_label + " " + vendor + " consenso", "normalizado");
}

export type ListSortKey = "cartera" | "empresa" | "estrellas" | "oro" | "cagr3" | "cagr1" | "per" | "per1" | "mtd" | "resultados" | "warren";
export type SortDir = "desc" | "asc";

export type SortableListRow = {
  ticker: string;
  cartera: boolean;
  estrellas: number | null;
  oro: number | null;
  cagr3: number | null;
  cagr1: number | null;
  mtd: number | null;
  per: number | null;
  per1: number | null;
  resultados: string | null;
  warren: string | null;
};

/** Rounded opportunity stars used for list sorting. Missing or out-of-range values stay blank. */
export function estrellasOrden(stars: number | null | undefined): number | null {
  if (typeof stars !== "number" || !Number.isFinite(stars) || stars < 1 || stars > 5) return null;
  return Math.round(stars);
}

function cmpValue(a: number | string | null, b: number | string | null, dir: SortDir): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const diff = a < b ? -1 : a > b ? 1 : 0;
  return dir === "desc" ? -diff : diff;
}

/** Missing numbers and dates stay at the bottom in both directions. */
export function compareListado(a: SortableListRow, b: SortableListRow, key: ListSortKey, dir: SortDir): number {
  const cmp = key === "cartera"
    ? cmpValue(a.cartera ? 1 : 0, b.cartera ? 1 : 0, dir)
    : key === "empresa"
    ? cmpValue(a.ticker.toUpperCase(), b.ticker.toUpperCase(), dir)
    : key === "estrellas"
    ? cmpValue(a.estrellas, b.estrellas, dir)
    : key === "oro"
    ? cmpValue(a.oro, b.oro, dir)
    : key === "cagr3"
      ? cmpValue(a.cagr3, b.cagr3, dir)
      : key === "cagr1"
        ? cmpValue(a.cagr1, b.cagr1, dir)
        : key === "mtd"
          ? cmpValue(a.mtd, b.mtd, dir)
          : key === "per"
            ? cmpValue(a.per, b.per, dir)
            : key === "per1"
              ? cmpValue(a.per1, b.per1, dir)
          : key === "resultados"
          ? cmpValue(a.resultados, b.resultados, dir)
          : cmpValue(a.warren, b.warren, dir);
  if (cmp !== 0) return cmp;
  return a.ticker.localeCompare(b.ticker);
}

export type ResumenSortKey = "empresa" | "cart" | "medio" | "precio" | "rentHoy" | "obj1" | "rent1" | "obj3" | "rent3" | "cagr" | "resultados";

export type ResumenSortRow = {
  ticker: string;
  cart: boolean;
  medio: number | null;
  precio: number | null;
  rentHoy: number | null;
  obj1: number | null;
  rent1: number | null;
  obj3: number | null;
  rent3: number | null;
  cagr: number | null;
  resultados: string | null;
};

/** Same rule as the listado: a missing figure stays last in both directions.
 *  Obj 1A/3A sort by their % upside versus today, not by the price amount. */
export function compareResumen(a: ResumenSortRow, b: ResumenSortRow, key: ResumenSortKey, dir: SortDir): number {
  const cmp = key === "empresa" ? cmpValue(a.ticker.toUpperCase(), b.ticker.toUpperCase(), dir)
    : key === "cart" ? cmpValue(a.cart ? 1 : 0, b.cart ? 1 : 0, dir)
    : key === "medio" ? cmpValue(a.medio, b.medio, dir)
    : key === "precio" ? cmpValue(a.precio, b.precio, dir)
    : key === "rentHoy" ? cmpValue(a.rentHoy, b.rentHoy, dir)
    : key === "obj1" ? cmpValue(a.rent1, b.rent1, dir)
    : key === "rent1" ? cmpValue(a.rent1, b.rent1, dir)
    : key === "obj3" ? cmpValue(a.rent3, b.rent3, dir)
    : key === "rent3" ? cmpValue(a.rent3, b.rent3, dir)
    : key === "cagr" ? cmpValue(a.cagr, b.cagr, dir)
    : cmpValue(a.resultados, b.resultados, dir);
  if (cmp !== 0) return cmp;
  return a.ticker.localeCompare(b.ticker);
}

export type CarteraSortKey = "empresa" | "precio" | "plusvHoy" | "precio1" | "plusv1" | "precio3" | "plusv3" | "cagr" | "peso" | "resultados";

export type CarteraSortRow = {
  ticker: string;
  precio: number | null;
  plusvHoy: number | null;
  precio1: number | null;
  plusv1: number | null;
  precio3: number | null;
  plusv3: number | null;
  cagr: number | null;
  peso: number | null;
  resultados: string | null;
};

/** Upside of a target price versus today's price. Missing figures stay null. */
function rentPrecio(target: number | null, precio: number | null): number | null {
  if (target === null || precio === null || !(precio > 0)) return null;
  return target / precio - 1;
}

/** Mi cartera table: same rule, a missing figure stays last in both directions.
 *  Precio 1A/3A sort by their % upside versus today, not by the price amount. */
export function compareCartera(a: CarteraSortRow, b: CarteraSortRow, key: CarteraSortKey, dir: SortDir): number {
  const cmp = key === "empresa" ? cmpValue(a.ticker.toUpperCase(), b.ticker.toUpperCase(), dir)
    : key === "precio" ? cmpValue(a.precio, b.precio, dir)
    : key === "plusvHoy" ? cmpValue(a.plusvHoy, b.plusvHoy, dir)
    : key === "precio1" ? cmpValue(rentPrecio(a.precio1, a.precio), rentPrecio(b.precio1, b.precio), dir)
    : key === "plusv1" ? cmpValue(a.plusv1, b.plusv1, dir)
    : key === "precio3" ? cmpValue(rentPrecio(a.precio3, a.precio), rentPrecio(b.precio3, b.precio), dir)
    : key === "plusv3" ? cmpValue(a.plusv3, b.plusv3, dir)
    : key === "cagr" ? cmpValue(a.cagr, b.cagr, dir)
    : key === "peso" ? cmpValue(a.peso, b.peso, dir)
    : cmpValue(a.resultados, b.resultados, dir);
  if (cmp !== 0) return cmp;
  return a.ticker.localeCompare(b.ticker);
}

export function storedReports(companies: Company[]): Company[] {
  return companies
    .filter(hasStoredReport)
    .slice()
    .sort((a, b) => {
      const left = a.report_sent_on ?? "";
      const right = b.report_sent_on ?? "";
      if (left !== right) return right.localeCompare(left);
      return a.ticker.localeCompare(b.ticker);
    });
}
