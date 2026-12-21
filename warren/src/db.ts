import { createClient, type Session } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../../shared/supabase.config";
import { num } from "./format";
import { autorCola, type AutorCola } from "./cola";
import { CAPITAL_BASE_EUR, capitalConfigurado, type FotoObjetivo } from "./objetivo";
import { tipoDe, type Realizado, type RentabilidadAnual, type TipoRealizado } from "./realizados";
import type { BenchmarkLevel, Bundle, Company, EarningsRow, Estimate, FxRate, NewsItem, OpsDashboard, OpsHealth, Phase2, Position, Quote, RadarItem, SyncRun, VirtualEntry, YearRow } from "./types";
import type { IbkrRow } from "./ibkr";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export function redirectTo(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).href;
}

export function migrationMissing(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const text = `${error.code ?? ""} ${error.message ?? ""}`;
  return /PGRST205|42P01|does not exist|schema cache|Could not find the table/i.test(text);
}

function rowNum<T>(row: T, keys: (keyof T)[]): T {
  const copy = { ...row };
  for (const key of keys) (copy as Record<string, unknown>)[key as string] = num((row as Record<string, unknown>)[key as string]);
  return copy;
}

export async function probeSchema(): Promise<"missing" | "ready" | "error"> {
  const { error } = await supabase.from("warren_companies").select("id").limit(1);
  if (!error) return "ready";
  if (migrationMissing(error)) return "missing";
  return "error";
}

export async function loadIsOwner(): Promise<boolean> {
  const { data: session } = await supabase.auth.getSession();
  const id = session.session?.user.id;
  if (!id) return false;
  const { data } = await supabase.from("warren_profile").select("role").eq("user_id", id).maybeSingle();
  return data?.role === "owner";
}

export async function loadSyncRuns(): Promise<SyncRun[]> {
  const { data, error } = await supabase.from("warren_sync_runs").select("id,started_at,finished_at,trigger,status,prices_ok,prices_fail,fx_ok,kind,tokens_in,tokens_out,cost_eur,next_hint,error,detail").order("started_at", { ascending: false }).limit(20);
  if (error || !data) return [];
  return (data as SyncRun[]).map((row) => rowNum(row, ["prices_ok", "prices_fail", "tokens_in", "tokens_out", "cost_eur"]));
}

export async function loadOpsDashboard(): Promise<{ ops: OpsDashboard | null; error: string | null }> {
  const { data, error } = await supabase.rpc("warren_ops_dashboard");
  if (error) return { ops: null, error: error.message };
  return { ops: (data ?? null) as OpsDashboard | null, error: null };
}

export async function runHealthCheck(): Promise<{ health: OpsHealth | null; error: string | null }> {
  const { data, error } = await supabase.rpc("warren_run_health_check");
  if (error) return { health: null, error: error.message };
  return { health: (data ?? null) as OpsHealth | null, error: null };
}

export async function runRadarSync(): Promise<string | null> {
  const { error } = await supabase.rpc("warren_run_radar_sync", { p_trigger: "manual" });
  return error ? error.message : null;
}

export async function runNewsDetect(): Promise<string | null> {
  const { error } = await supabase.rpc("warren_run_news_detect", { p_trigger: "manual" });
  return error ? error.message : null;
}

export async function runSecFundamentals(): Promise<string | null> {
  const { error } = await supabase.functions.invoke("warren-sync-fundamentals");
  return error ? error.message : null;
}

export async function loadWarren(): Promise<{ bundle: Bundle | null; missing: boolean; error: string | null }> {
  const [companies, quotes, years, estimates, positions, fx, earnings] = await Promise.all([
    supabase.from("warren_companies").select("*").order("sort"),
    supabase.from("warren_quotes").select("*"),
    supabase.from("warren_financial_years").select("*"),
    supabase.from("warren_estimates").select("*"),
    supabase.from("warren_positions").select("*"),
    supabase.from("warren_fx_rates").select("*"),
    supabase.from("warren_earnings").select("*"),
  ]);
  const failed = [companies, quotes, years, estimates, positions, fx].find((result) => result.error);
  if (failed?.error) {
    if (migrationMissing(failed.error)) return { bundle: null, missing: true, error: null };
    return { bundle: null, missing: false, error: failed.error.message };
  }
  const bundle: Bundle = {
    companies: ((companies.data ?? []) as Company[]).map((row) => ({ ...row, opportunity_stars: num(row.opportunity_stars), entry_price_15: num(row.entry_price_15), report_json: row.report_json ?? null })),
    quotes: ((quotes.data ?? []) as Quote[]).map((row) => rowNum(row, ["price"])),
    years: ((years.data ?? []) as YearRow[]).map((row) => rowNum(row, ["sales", "ebitda", "ebit", "net_income", "bpa", "shares_diluted", "cash", "gross_debt", "net_debt", "cfo", "capex", "fcf"])),
    estimates: ((estimates.data ?? []) as Estimate[]).map((row) => rowNum(row, ["bpa", "bpa_base", "growth", "per", "ev_fcf", "ev_ebitda", "ev_ebit", "fcf", "ebitda", "ebit", "net_debt", "equity_adjustments", "diluted_shares", "target_price"])),
    positions: ((positions.data ?? []) as Position[]).map((row) => rowNum(row, ["shares", "avg_price", "reported_weight_pct"])),
    fx: ((fx.data ?? []) as FxRate[]).map((row) => rowNum(row, ["units_per_eur"])),
    earnings: earnings.error ? [] : ((earnings.data ?? []) as EarningsRow[]).map((row) => ({ ...row, estimate_eps: num(row.estimate_eps) })),
  };
  if (earnings.error && !migrationMissing(earnings.error)) {
    return { bundle: null, missing: false, error: earnings.error.message };
  }
  return { bundle, missing: false, error: null };
}

export async function saveManualPrice(companyId: string, price: number, currency: string, priceDate: string): Promise<string | null> {
  const { error } = await supabase.from("warren_quotes").upsert({
    company_id: companyId,
    price,
    currency,
    price_date: priceDate,
    source: "Manual",
    manual: true,
    note: "Precio escrito a mano",
  }, { onConflict: "company_id,price_date,source" });
  return error ? error.message : null;
}

export async function savePosition(companyId: string, shares: number | null, avgPrice: number | null, currency: string): Promise<string | null> {
  const { error } = await supabase.from("warren_positions").upsert({
    company_id: companyId,
    shares,
    avg_price: avgPrice,
    currency,
  }, { onConflict: "company_id" });
  return error ? error.message : null;
}

export async function saveEstimate(row: Pick<Estimate, "company_id" | "source" | "horizon_years" | "fiscal_label"> & Partial<Estimate>): Promise<string | null> {
  const { error } = await supabase.from("warren_estimates").upsert(row, { onConflict: "company_id,source,horizon_years,fiscal_label" });
  return error ? error.message : null;
}

export async function saveYearBpa(id: string, bpa: number | null): Promise<string | null> {
  const { error } = await supabase.from("warren_financial_years").update({ bpa }).eq("id", id);
  return error ? error.message : null;
}

export async function saveCompanyDriveUrls(companyId: string, analisisUrl: string | null, plantillaUrl: string | null): Promise<string | null> {
  const { error } = await supabase.from("warren_companies").update({
    analisis_url: analisisUrl,
    plantilla_url: plantillaUrl,
  }).eq("id", companyId);
  return error ? error.message : null;
}

export async function loadPhase2(): Promise<{ phase2: Phase2; error: string | null }> {
  const [radar, news, virtuals, benchmarks] = await Promise.all([
    supabase.from("warren_radar").select("*").order("sort"),
    supabase.from("warren_news").select("*").order("published_on", { ascending: false }),
    supabase.from("warren_virtual_entries").select("*").order("entered_on", { ascending: false }),
    supabase.from("warren_benchmark_levels").select("*").order("price_date"),
  ]);
  const failed = [radar, news, virtuals, benchmarks].find((result) => result.error);
  if (failed?.error) {
    if (migrationMissing(failed.error)) return { phase2: { radar: [], news: [], virtuals: [], benchmarks: [], missing: true }, error: null };
    return { phase2: { radar: [], news: [], virtuals: [], benchmarks: [], missing: false }, error: failed.error.message };
  }
  const phase2: Phase2 = {
    radar: ((radar.data ?? []) as RadarItem[]).map((row) => rowNum(row, ["price", "target_1a", "target_3a", "target_1a_tikr", "target_1a_warren", "target_3a_tikr", "target_3a_warren", "potencial_1a", "rent_3a", "cagr_3a", "max_price_15", "target_bajista", "target_optimista", "sort"])),
    news: (news.data ?? []) as NewsItem[],
    virtuals: ((virtuals.data ?? []) as VirtualEntry[]).map((row) => rowNum(row, ["entry_price"])),
    benchmarks: ((benchmarks.data ?? []) as BenchmarkLevel[]).map((row) => rowNum(row, ["level"])),
    missing: false,
  };
  return { phase2, error: null };
}

async function ownerId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function importIbkr(rows: IbkrRow[]): Promise<string | null> {
  const owner = await ownerId();
  if (!owner) return "Sin sesión";
  const { data: companies, error: readError } = await supabase.from("warren_companies").select("id,ticker,currency");
  if (readError) return readError.message;
  const byTicker = new Map((companies ?? []).map((row) => [String(row.ticker).toUpperCase(), row as { id: string; ticker: string; currency: string }]));
  for (const row of rows) {
    if (row.shares === null) continue;
    let company = byTicker.get(row.ticker);
    if (!company) {
      if (!row.currency) return row.ticker + " no tiene divisa, no se crea la empresa.";
      const { data, error } = await supabase.from("warren_companies").insert({ owner_id: owner, ticker: row.ticker, name: row.ticker, currency: row.currency, in_portfolio: true }).select("id,ticker,currency").single();
      if (error || !data) return error?.message ?? "No se pudo crear " + row.ticker;
      company = data as { id: string; ticker: string; currency: string };
      byTicker.set(row.ticker, company);
    }
    const position: { company_id: string; shares: number; currency: string; avg_price?: number } = { company_id: company.id, shares: row.shares, currency: row.currency ?? company.currency };
    if (row.avgPrice !== null) position.avg_price = row.avgPrice;
    const { error } = await supabase.from("warren_positions").upsert(position, { onConflict: "company_id" });
    if (error) return error.message;
    if (row.markPrice !== null && row.priceDate) {
      const { error: quoteError } = await supabase.from("warren_quotes").upsert({
        company_id: company.id, price: row.markPrice, currency: row.currency ?? company.currency, price_date: row.priceDate, source: "IBKR", manual: false, note: "CSV de IBKR",
      }, { onConflict: "company_id,price_date,source" });
      if (quoteError) return quoteError.message;
    }
  }
  return null;
}

export async function loadCompanyNotes(): Promise<{ notes: Record<string, string>; missing: boolean; error: string | null }> {
  const { data, error } = await supabase.from("warren_company_notes").select("company_id,body");
  if (error) {
    if (migrationMissing(error)) return { notes: {}, missing: true, error: null };
    return { notes: {}, missing: false, error: error.message };
  }
  const notes: Record<string, string> = {};
  for (const row of data ?? []) notes[String(row.company_id)] = typeof row.body === "string" ? row.body : "";
  return { notes, missing: false, error: null };
}

export async function saveCompanyNote(companyId: string, body: string): Promise<string | null> {
  const { error } = await supabase.from("warren_company_notes").upsert({ company_id: companyId, body }, { onConflict: "company_id" });
  return error ? error.message : null;
}

export type AnalysisQueueRow = { id: string; ticker: string; sort: number; added_by: AutorCola };

export async function loadAnalysisQueue(): Promise<{ rows: AnalysisQueueRow[]; missing: boolean; error: string | null }> {
  const { data, error } = await supabase.from("warren_analysis_queue").select("id,ticker,sort,added_by").order("sort").order("created_at");
  if (error) {
    if (migrationMissing(error)) return { rows: [], missing: true, error: null };
    return { rows: [], missing: false, error: error.message };
  }
  return {
    rows: (data ?? []).map((row) => ({ id: String(row.id), ticker: String(row.ticker).toUpperCase(), sort: Number(row.sort) || 0, added_by: autorCola(row.added_by) })),
    missing: false,
    error: null,
  };
}

export async function addAnalysisQueue(ticker: string, addedBy: AutorCola = "alberto"): Promise<string | null> {
  const { data: session } = await supabase.auth.getSession();
  const owner = session.session?.user.id;
  if (!owner) return "Hay que entrar para guardar la cola.";
  const { data: top } = await supabase.from("warren_analysis_queue").select("sort").eq("owner_id", owner).order("sort", { ascending: false }).limit(1);
  const sort = (Number(top?.[0]?.sort) || 0) + 1;
  const { error } = await supabase.from("warren_analysis_queue").insert({ owner_id: owner, ticker: ticker.trim().toUpperCase(), sort, added_by: addedBy });
  return error ? error.message : null;
}

export async function saveAnalysisOrder(rows: { id: string }[]): Promise<string | null> {
  for (let index = 0; index < rows.length; index += 1) {
    const { error } = await supabase.from("warren_analysis_queue").update({ sort: index + 1 }).eq("id", rows[index].id);
    if (error) return error.message;
  }
  return null;
}

export async function removeAnalysisQueue(id: string): Promise<string | null> {
  const { error } = await supabase.from("warren_analysis_queue").delete().eq("id", id);
  return error ? error.message : null;
}

const HISTORY_SELECT = "as_of,capital_aportado,valor_actual,mixto_1y,mixto_2y,mixto_3y,mixto_1y_on,mixto_2y_on,mixto_3y_on,tikr_1y,tikr_2y,tikr_3y,tikr_1y_on,tikr_2y_on,tikr_3y_on,warren_1y,warren_2y,warren_3y,warren_1y_on,warren_2y_on,warren_3y_on";

function money(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function day(value: unknown): string | null {
  return typeof value === "string" && value.length >= 10 ? value.slice(0, 10) : null;
}

function historyRow(row: Record<string, unknown>): FotoObjetivo {
  return {
    as_of: day(row.as_of) ?? "",
    capital_aportado: money(row.capital_aportado) ?? 0,
    valor_actual: money(row.valor_actual),
    mixto_1y: money(row.mixto_1y), mixto_2y: money(row.mixto_2y), mixto_3y: money(row.mixto_3y),
    mixto_1y_on: day(row.mixto_1y_on), mixto_2y_on: day(row.mixto_2y_on), mixto_3y_on: day(row.mixto_3y_on),
    tikr_1y: money(row.tikr_1y), tikr_2y: money(row.tikr_2y), tikr_3y: money(row.tikr_3y),
    tikr_1y_on: day(row.tikr_1y_on), tikr_2y_on: day(row.tikr_2y_on), tikr_3y_on: day(row.tikr_3y_on),
    warren_1y: money(row.warren_1y), warren_2y: money(row.warren_2y), warren_3y: money(row.warren_3y),
    warren_1y_on: day(row.warren_1y_on), warren_2y_on: day(row.warren_2y_on), warren_3y_on: day(row.warren_3y_on),
  };
}

export async function loadObjetivoHistory(): Promise<{ rows: FotoObjetivo[]; missing: boolean; error: string | null }> {
  const { data, error } = await supabase.from("warren_objetivo_history").select(HISTORY_SELECT).order("as_of", { ascending: false });
  if (error) {
    if (migrationMissing(error)) return { rows: [], missing: true, error: null };
    return { rows: [], missing: false, error: error.message };
  }
  return { rows: (data ?? []).map((row) => historyRow(row as Record<string, unknown>)), missing: false, error: null };
}

export async function loadRealizados(): Promise<{ rows: Realizado[]; missing: boolean; error: string | null }> {
  const { data, error } = await supabase.from("warren_realizados").select("id,anio,trimestre,empresa,beneficio_eur,tipo").order("anio").order("trimestre");
  if (error) {
    if (migrationMissing(error)) return { rows: [], missing: true, error: null };
    return { rows: [], missing: false, error: error.message };
  }
  return {
    rows: (data ?? []).map((row) => {
      const tipo: TipoRealizado = row.tipo === "dividendo" || row.tipo === "venta" ? row.tipo : tipoDe(String(row.empresa ?? ""));
      const beneficio = typeof row.beneficio_eur === "number" ? row.beneficio_eur : Number(row.beneficio_eur);
      return {
        id: String(row.id),
        anio: Number(row.anio),
        trimestre: String(row.trimestre),
        empresa: String(row.empresa),
        beneficioEur: Number.isFinite(beneficio) ? beneficio : 0,
        tipo,
      };
    }),
    missing: false,
    error: null,
  };
}

function pctCampo(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function loadAnnualReturns(): Promise<{ rows: RentabilidadAnual[]; missing: boolean; error: string | null }> {
  const { data, error } = await supabase.from("warren_annual_returns").select("year,ibkr_pct,sp500_pct,nasdaq_pct,closed").order("year");
  if (error) {
    if (migrationMissing(error)) return { rows: [], missing: true, error: null };
    return { rows: [], missing: false, error: error.message };
  }
  return {
    rows: (data ?? []).flatMap((row) => {
      const year = Number(row.year);
      if (!Number.isInteger(year)) return [];
      return [{
        year,
        ibkrPct: pctCampo(row.ibkr_pct),
        sp500Pct: pctCampo(row.sp500_pct),
        nasdaqPct: pctCampo(row.nasdaq_pct),
        closed: row.closed === true,
      }];
    }),
    missing: false,
    error: null,
  };
}

export async function saveAnnualReturn(row: RentabilidadAnual): Promise<string | null> {
  if (!Number.isInteger(row.year) || row.year < 2000 || row.year > 2100) return "El año tiene que estar entre 2000 y 2100.";
  if (!await loadIsOwner()) return "Solo el propietario puede guardar las rentabilidades.";
  const owner = await ownerId();
  if (!owner) return "Sin sesión";
  const { error } = await supabase.from("warren_annual_returns").upsert({
    owner_id: owner,
    year: row.year,
    ibkr_pct: row.ibkrPct,
    sp500_pct: row.sp500Pct,
    nasdaq_pct: row.nasdaqPct,
    closed: row.closed,
    updated_at: new Date().toISOString(),
  }, { onConflict: "owner_id,year" });
  return error ? error.message : null;
}

export async function loadCapitalAportado(): Promise<number> {
  const { data, error } = await supabase.from("app_state").select("value").eq("site", "warren").eq("key", "warren-capital-aportado").maybeSingle();
  if (error || !data) return CAPITAL_BASE_EUR;
  return capitalConfigurado(data.value);
}

export async function saveObjetivoHistory(foto: FotoObjetivo): Promise<string | null> {
  const { data: session } = await supabase.auth.getSession();
  const owner = session.session?.user.id;
  if (!owner) return null;
  const { error } = await supabase.from("warren_objetivo_history").upsert({ ...foto, owner_id: owner, updated_at: new Date().toISOString() }, { onConflict: "owner_id,as_of" });
  return error ? error.message : null;
}

export function watchCompanyNotes(onChange: () => void): () => void {
  const channel = supabase.channel("warren-notes");
  channel.on("postgres_changes", { event: "*", schema: "public", table: "warren_company_notes" }, () => onChange());
  channel.subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export function watchWarren(onChange: () => void): () => void {
  const channel = supabase.channel("warren-phase1");
  for (const table of ["warren_companies", "warren_quotes", "warren_fx_rates", "warren_financial_years", "warren_estimates", "warren_positions", "warren_earnings"]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, () => onChange());
  }
  channel.subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export function watchPhase2(onChange: () => void): () => void {
  const channel = supabase.channel("warren-phase2");
  for (const table of ["warren_radar", "warren_news", "warren_virtual_entries", "warren_benchmark_levels"]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, () => onChange());
  }
  channel.subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export type { Session };
