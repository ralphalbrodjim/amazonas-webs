import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode } from "react";
import { loadCapitalAportado, loadIsOwner, loadObjetivoHistory, loadOpsDashboard, loadPhase2, loadSyncRuns, loadWarren, probeSchema, redirectTo, runHealthCheck, runSecFundamentals, saveEstimate, saveManualPrice, saveObjetivoHistory, savePosition, saveYearBpa, supabase, watchPhase2, watchWarren } from "./db";
import { eur, fecha, fechaDiaMes, fmt, fmtCompact, madridToday, parseInput, pct } from "./format";
import { failureReason, latestPriceUpdate, staleTickerReason } from "./stale";
import { cagr3, carteraFuenteTargets, portfolioWeightPct, positionReturn, positionValueEur, priceReturn, totalesFuente, weightOverLimit, yearTwoPrice, type CarteraFuente } from "./math";
import { readChoice, writeChoice } from "./pendientes";
import { Detalle } from "./detalle";
import { AnalysisReader } from "./markdown";
import { BenchmarkCard, Intelligence } from "./phase2";
import { EntradaMark, FuenteToggle, Horizonte, SourceCompare, Stars, Tikr3A, TikrConsenso, TIKR_3A_NOTE, ValueChip } from "./panels";
import { EMPTY, EMPTY_PHASE2, type Bundle, type Company, type Estimate, type OpsDashboard, type Phase2, type RadarItem, type SyncRun } from "./types";
import { earningsOf, ProximosResultados } from "./earnings";
import { clearRememberedOpportunity, opportunityHash, opportunityTickerFromHash, rememberedOpportunity, rememberOpportunityFromLocation } from "./opportunity";
import { companyView, type CompanyView } from "./view";
import { carteraChart, euroSigno } from "./cartera-chart";
import { compareResumen, fechaAnalisis, isInformeSemanal, mediaEquiponderada, referenciaSeguimiento, rentabilidadSobreCoste, type ResumenSortKey, type SortDir } from "./detalle-model";
import { CarteraCharts, CarteraKpi } from "./cartera-charts";
import { Inicio, InicioHeader } from "./inicio";
import { destinoDeInicio } from "./inicio-nav";
import { filasCartera, fotoDeFilas, ObjetivoPantalla } from "./objetivo-ui";
import { RealizadosPantalla } from "./realizados-ui";
import { urlExcel } from "./excel-url";
import { CAPITAL_BASE_EUR, objetivosIguales } from "./objetivo";
import { seriesYears, type PeriodFilter } from "./years";

function radarFor(rows: RadarItem[], companyId: string, ticker: string): RadarItem | null {
  return rows.find((row) => row.company_id === companyId) ?? rows.find((row) => row.ticker.toUpperCase() === ticker.toUpperCase()) ?? null;
}

function radarTarget3Of(rows: RadarItem[], companyId: string, ticker: string): number | null {
  return radarFor(rows, companyId, ticker)?.target_3a ?? null;
}

function radarTarget1Of(rows: RadarItem[], companyId: string, ticker: string): number | null {
  return radarFor(rows, companyId, ticker)?.target_1a ?? null;
}

const NAVY = "#0D1933";
const PANEL = "#2C446C";
const BLUE = "#479AFF";
const CYAN = "#56D3EC";
const INK = "#FFFFFF";
const INK3 = "#8FA6CF";
const LINE = "rgba(130,170,230,0.18)";
const GREEN = "#3DDC97";
const AMBER = "#FFB547";

const card: CSSProperties = { background: PANEL, border: "1px solid rgba(190, 210, 235, 0.4)", borderRadius: 16, padding: 16 };
const inputS: CSSProperties = { background: NAVY, color: INK, border: "1px solid " + LINE, borderRadius: 10, padding: "10px 12px", width: "100%", boxSizing: "border-box" };
const btn = (on: boolean): CSSProperties => ({ cursor: "pointer", minHeight: 44, padding: "8px 14px", borderRadius: 999, border: "1px solid " + (on ? BLUE : LINE), background: on ? BLUE : "transparent", color: on ? NAVY : INK, fontWeight: 700 });

type Screen = "inicio" | "resumen" | "cartera" | "ficha" | "intelligence" | "virtual" | "radar" | "calendario" | "detalle" | "objetivo" | "realizados";
type DetallePane = "listado" | "informes";
function BootSkeleton() {
  return (
    <div className="boot-skel" aria-busy="true" aria-label="Cargando">
      <i /><i /><i /><i /><i /><i />
    </div>
  );
}

function money(value: number | null, currency: string): string {
  if (value === null) return "N/D";
  if (currency === "EUR") return eur(value, 2);
  return fmt(value) + " " + currency;
}

function tone(value: number | null, kind: "blue" | "green" | "plain"): string {
  if (value === null) return "nd";
  if (value < 0) return "neg";
  if (kind === "blue") return "col-blue";
  if (kind === "green") return "col-green";
  return "pos";
}

function Stamp(props: { source: string | null; date: string | null; old: boolean }) {
  return <span className="stamp">{props.source ?? "Fuente"} · {fecha(props.date)}{props.old ? " · Dato antiguo" : ""}{props.date ? "" : ""}</span>;
}

function Banner(props: { children: ReactNode }) {
  return <div style={{ ...card, borderColor: AMBER, color: INK, marginBottom: 12 }}>{props.children}</div>;
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [schema, setSchema] = useState<"missing" | "ready" | "error" | "unknown">("unknown");

  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!live) return;
      setSessionEmail(data.session?.user.email ?? null);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user.email ?? null);
      setReady(true);
    });
    void probeSchema().then((state) => { if (live) setSchema(state); });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, []);

  if (!ready) return <Frame email={null}><p style={{ color: INK3 }}>Cargando…</p></Frame>;
  if (!sessionEmail) return <Login missing={schema === "missing"} />;
  return <Desk email={sessionEmail} schemaMissing={schema === "missing"} />;
}

function NavIcon(props: { id: Screen }) {
  const pen = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  if (props.id === "resumen") return <svg {...pen}><rect x="3" y="3" width="7.5" height="7.5" rx="1.6" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" /></svg>;
  if (props.id === "cartera") return <svg {...pen}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7" /><path d="M3 12h18" /></svg>;
  if (props.id === "detalle") return <svg {...pen}><rect x="4" y="3.5" width="16" height="17" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg>;
  return null;
}

function LogoMark(props: { onHome?: () => void }) {
  const style: CSSProperties = {
    width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg," + BLUE + "," + CYAN + ")",
    color: NAVY, fontWeight: 900, display: "grid", placeItems: "center", border: 0, padding: 0,
    cursor: props.onHome ? "pointer" : "default", flex: "0 0 auto", lineHeight: 1,
  };
  if (!props.onHome) return <div style={style}>W</div>;
  return <button type="button" style={style} aria-label="Inicio" onClick={props.onHome}>W</button>;
}

function Frame(props: { email: string | null; onExit?: () => void; onHome?: () => void; home?: boolean; children: ReactNode }) {
  if (props.home) {
    return (
      <div className="home-shell">
        <div className="home-wrap">{props.children}</div>
      </div>
    );
  }
  return (
    <div style={{ background: NAVY, color: INK, minHeight: "100vh", padding: "16px 14px 48px", boxSizing: "border-box", fontFamily: "Inter, -apple-system, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 18 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <LogoMark onHome={props.onHome} />
            <div>
              <div style={{ fontWeight: 900, letterSpacing: "0.14em" }}>WARREN</div>
              <div style={{ fontSize: 10, letterSpacing: "0.16em", color: INK3 }}>INVESTMENT INTELLIGENCE</div>
            </div>
          </div>
          {props.email ? <button type="button" style={btn(false)} onClick={props.onExit}>Salir</button> : null}
        </header>
        {props.children}
      </div>
    </div>
  );
}

function Login(props: { missing: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { rememberOpportunityFromLocation(); }, []);

  async function run(action: "in" | "up" | "link") {
    setBusy(true);
    setMsg("");
    const to = redirectTo();
    const result = action === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : action === "up"
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: to } })
        : await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: to } });
    setBusy(false);
    if (result.error) {
      const text = result.error.message;
      setMsg(/invalid login/i.test(text) ? "Correo o contraseña incorrectos." : text);
      return;
    }
    if (action === "link") setMsg("Si el correo está permitido, llegará un enlace de acceso.");
    else if (action === "up" && !result.data.session) setMsg("Cuenta creada. Revisa el correo para confirmarla, o entra si la confirmación está desactivada.");
  }

  return (
    <Frame email={null}>
      <h1 style={{ fontSize: 28, margin: "8px 0 4px" }}>Acceso de Alberto</h1>
      <p style={{ color: INK3, marginTop: 0 }}>Una sola cuenta. La cartera no se muestra sin sesión.</p>
      {props.missing ? <Banner>La base de datos de Warren todavía no está creada. La página de acceso funciona; las cifras aparecerán cuando se ejecute la migración. Mientras, no hay datos.</Banner> : null}
      <form style={{ ...card, display: "grid", gap: 12, maxWidth: 460 }} onSubmit={(event: FormEvent) => { event.preventDefault(); void run("in"); }}>
        <label>Correo<input style={inputS} type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Contraseña<input style={inputS} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <button type="submit" style={btn(true)} disabled={busy}>Entrar</button>
        <button type="button" style={btn(false)} disabled={busy || password.length < 6} onClick={() => void run("up")}>Crear la cuenta (solo la primera)</button>
        <button type="button" style={btn(false)} disabled={busy || !email} onClick={() => void run("link")}>Enviar enlace mágico</button>
        {msg ? <p style={{ color: CYAN, margin: 0 }}>{msg}</p> : null}
      </form>
    </Frame>
  );
}

function Desk(props: { email: string; schemaMissing: boolean }) {
  const [bundle, setBundle] = useState<Bundle>(EMPTY);
  const [phase2, setPhase2] = useState<Phase2>(EMPTY_PHASE2);
  const [missing, setMissing] = useState(props.schemaMissing);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [owner, setOwner] = useState(false);
  const [runs, setRuns] = useState<SyncRun[]>([]);
  const [screen, setScreen] = useState<Screen>("inicio");
  const [detallePane, setDetallePane] = useState<DetallePane>("listado");
  const [ticker, setTicker] = useState<string | null>(null);
  const [tab, setTab] = useState<"evo" | "val" | "rent">("rent");
  const [capitalAportado, setCapitalAportado] = useState(CAPITAL_BASE_EUR);
  const today = madridToday();

  async function reload() {
    try {
      const loaded = await loadWarren();
      if (loaded.missing) { setMissing(true); setBundle(EMPTY); setPhase2(EMPTY_PHASE2); setError(null); return; }
      if (loaded.error) { setError(loaded.error); return; }
      setMissing(false);
      setBundle(loaded.bundle ?? EMPTY);
      const extra = await loadPhase2();
      setPhase2(extra.phase2);
      setError(extra.error);
      setOwner(await loadIsOwner());
      setRuns(await loadSyncRuns());
    } finally {
      setBooting(false);
    }
  }

  useEffect(() => { void reload(); return watchWarren(() => { void reload(); }); }, []);
  useEffect(() => {
    function openLinkedReport() {
      if (opportunityTickerFromHash(window.location.hash)) {
        clearRememberedOpportunity();
        return;
      }
      const saved = rememberedOpportunity();
      if (!saved) return;
      clearRememberedOpportunity();
      window.location.hash = opportunityHash(saved);
    }
    openLinkedReport();
    window.addEventListener("hashchange", openLinkedReport);
    return () => window.removeEventListener("hashchange", openLinkedReport);
  }, []);

  function leaveHash() {
    clearRememberedOpportunity();
    if (opportunityTickerFromHash(window.location.hash)) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }
  function go(next: Screen) {
    leaveHash();
    if (next === "detalle" && screen !== "detalle") setDetallePane("listado");
    setScreen(next);
  }
  function openDetalle(pane: DetallePane) {
    leaveHash();
    setDetallePane(pane);
    setScreen("detalle");
  }
  useEffect(() => { if (missing || phase2.missing) return; return watchPhase2(() => { void reload(); }); }, [missing, phase2.missing]);
  useEffect(() => {
    if (booting || missing || bundle.companies.every(isInformeSemanal)) return;
    let cancel = false;
    const foto = fotoDeFilas(today, filasCartera(bundle, phase2.radar, today), capitalAportado);
    void loadObjetivoHistory().then((loaded) => {
      if (cancel || loaded.missing || loaded.error) return;
      const last = loaded.rows[0];
      if (last && objetivosIguales(last, foto)) return;
      void saveObjetivoHistory(foto);
    });
    return () => { cancel = true; };
  }, [booting, missing, bundle, phase2.radar, today, capitalAportado]);
  useEffect(() => { void loadCapitalAportado().then(setCapitalAportado); }, []);
  useEffect(() => {
    if (screen !== "inicio") return;
    document.body.classList.add("home-body");
    const meta = document.querySelector('meta[name="theme-color"]');
    const previous = meta?.getAttribute("content");
    if (meta) meta.setAttribute("content", "#0B1428");
    return () => {
      document.body.classList.remove("home-body");
      if (meta && previous) meta.setAttribute("content", previous);
    };
  }, [screen]);

  const company = bundle.companies.find((row) => row.ticker === ticker && !isInformeSemanal(row)) ?? null;
  const view = company ? companyView(bundle, company.id, "warren", today, radarTarget3Of(phase2.radar, company.id, company.ticker), radarTarget1Of(phase2.radar, company.id, company.ticker)) : null;

  const [sheetFrom, setSheetFrom] = useState<Screen>("detalle");

  function open(next: string, origin: Screen = "resumen") {
    setTicker(next);
    setTab("rent");
    setSheetFrom(origin);
    setScreen("ficha");
  }

  const nav: { id: Screen; label: string }[] = [
    { id: "detalle", label: "Detalle" },
    { id: "resumen", label: "Resumen" },
    { id: "cartera", label: "Mi cartera" },
  ];

  const enInicio = screen === "inicio";
  const tapa = screen === "objetivo" || screen === "realizados";
  return (
    <Frame home={enInicio} email={props.email} onExit={() => void supabase.auth.signOut()} onHome={enInicio ? undefined : () => go("inicio")}>
      {enInicio ? <InicioHeader onExit={() => void supabase.auth.signOut()} /> : null}
      {!enInicio && !tapa ? (
        <nav className="w-nav" aria-label="Secciones">
          {nav.map((item) => (
            <button key={item.id} type="button" data-tab={item.id} className={screen === item.id ? "on" : undefined} aria-label={item.label} title={item.label} onClick={() => go(item.id)}>
              <NavIcon id={item.id} />
            </button>
          ))}
        </nav>
      ) : null}
      {missing ? <Banner>Migración pendiente. No hay tablas de Warren todavía, así que todo sale en N/D y no se guarda nada. Ejecuta <b>supabase/warren_phase1.sql</b>.</Banner> : null}
      {error ? <Banner>No se han podido leer los datos: {error}</Banner> : null}
      {booting && !enInicio ? <BootSkeleton /> : null}
      {enInicio ? <Inicio bundle={bundle} radar={phase2.radar} today={today} capital={capitalAportado} runs={runs} booting={booting} onReload={reload} onOpen={(id) => {
        const destino = destinoDeInicio(id);
        if (!destino) return;
        if (destino.screen === "detalle") openDetalle(destino.pane);
        else go(destino.screen);
      }} /> : null}
      {!booting && screen === "resumen" ? <Resumen bundle={bundle} phase2={phase2} today={today} onOpen={open} owner={owner} runs={runs} /> : null}
      {!booting && screen === "cartera" ? <Cartera bundle={bundle} radar={phase2.radar} today={today} missing={missing || phase2.missing} runs={runs} capital={capitalAportado} onOpen={open} onSaved={() => void reload()} /> : null}
      {screen === "ficha" && company && view ? <Ficha company={company} companyName={company.name} ticker={company.ticker} currency={company.currency} notes={company.notes} verdict={company.verdict} view={view} bundle={bundle} companyId={company.id} radar={phase2.radar.find((row) => row.company_id === company.id) ?? phase2.radar.find((row) => row.ticker.toUpperCase() === company.ticker.toUpperCase()) ?? null} tab={tab} setTab={setTab} today={today} missing={missing} owner={owner} backLabel={sheetFrom === "radar" ? "← Radar" : sheetFrom === "calendario" ? "← Calendario" : sheetFrom === "virtual" ? "← Cartera virtual" : sheetFrom === "detalle" ? "← Detalle" : sheetFrom === "inicio" ? "← Inicio" : "← Resumen"} onBack={() => setScreen(sheetFrom)} onSaved={() => void reload()} /> : null}
      {screen === "ficha" && !company ? <p style={{ color: INK3 }}>Elige una empresa en Detalle.</p> : null}
      {screen === "intelligence" ? <Intelligence phase2={phase2} owner={owner} onSaved={() => void reload()} /> : null}
      {!booting && screen === "detalle" ? <Detalle key={detallePane} initialPane={detallePane} bundle={bundle} radar={phase2.radar} news={phase2.news} today={today} onOpen={(ticker) => open(ticker, "detalle")} /> : null}
      {!booting && screen === "objetivo" ? <ObjetivoPantalla bundle={bundle} radar={phase2.radar} today={today} actualizado={precioMasReciente(bundle, today)} capital={capitalAportado} onClose={() => go("inicio")} /> : null}
      {!booting && screen === "realizados" ? <RealizadosPantalla capital={capitalAportado} onClose={() => go("inicio")} /> : null}
      {enInicio ? null : <p style={{ color: INK3, fontSize: 12, marginTop: 22 }}>Cierres diarios, sin dividendos. En Resumen y en Mi cartera el objetivo sigue el selector. En el resto, el de 1 año es el de Warren y el de 3 años es el de Warren.</p>}
      {enInicio ? null : <button type="button" style={{ ...btn(false), marginTop: 8 }} onClick={() => download(bundle)}>Exportar copia JSON</button>}
    </Frame>
  );
}

function precioMasReciente(bundle: Bundle, today: string): string | null {
  const dates = bundle.companies.filter((company) => company.in_portfolio && !isInformeSemanal(company)).map((company) => companyView(bundle, company.id, "warren", today).priceDate);
  return dates.filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
}

function download(bundle: Bundle) {
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "warren-backup.json";
  link.click();
  URL.revokeObjectURL(link.href);
}

function horaMadrid(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "N/D";
  return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(date);
}

function updatedLabel(runs: SyncRun[], quotes: Bundle["quotes"]): string {
  return fechaDiaMes(latestPriceUpdate(runs, quotes)) ?? "N/D";
}

function TickerName(props: { company: Company; priceDate: string | null; runs: SyncRun[]; name?: string }) {
  const reason = staleTickerReason(props.company, props.priceDate, props.runs[0] ?? null, new Date());
  return (
    <>
      <b className={reason ? "neg" : undefined} title={reason ?? undefined}>{props.company.ticker}</b>
      {props.name ? <div style={{ color: INK3, fontWeight: 500 }}>{props.name}</div> : null}
    </>
  );
}

function euros(value: number | null | undefined): string {
  return eur(value);
}

function shortOpsError(error: string | null | undefined): string | null {
  if (!error) return null;
  if (/api key|apikey|token|secret|bearer/i.test(error)) return "Error del proveedor";
  return error.length > 140 ? error.slice(0, 140) + "…" : error;
}

function SyncLog(props: { runs: SyncRun[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [kind, setKind] = useState<"todos" | "prices" | "radar">("todos");
  const [ops, setOps] = useState<OpsDashboard | null>(null);
  const [opsError, setOpsError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const shown = props.runs.filter((run) => kind === "todos" || run.kind === kind);
  const filters: { id: typeof kind; label: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "prices", label: "Precios" },
    { id: "radar", label: "Radar" },
  ];

  async function openOps() {
    if (ops || checking) return;
    setChecking(true);
    const loaded = await loadOpsDashboard();
    setChecking(false);
    setOps(loaded.ops);
    setOpsError(loaded.error);
  }

  return (
    <details style={{ ...card, marginBottom: 12, padding: "10px 14px" }} onToggle={(event) => {
      if (event.currentTarget !== event.target) return;
      if (event.currentTarget.open) void openOps();
    }}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>Sincronización · últimas {props.runs.length}</summary>
      {ops?.cost ? <p style={{ margin: "8px 0", fontSize: 13 }}>Presupuesto {euros(ops.cost.budget_eur)} · gastado {euros(ops.cost.spent_eur)} · tokens {ops.cost.tokens ?? 0} · {fecha(ops.cost.month_start)}</p> : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        {filters.map((item) => <button key={item.id} type="button" style={{ ...btn(kind === item.id), minHeight: 36 }} onClick={() => setKind(item.id)}>{item.label}</button>)}
        <button type="button" style={{ ...btn(false), minHeight: 36 }} disabled={checking} onClick={() => void (async () => {
          setChecking(true);
          if (!ops) {
            const loaded = await loadOpsDashboard();
            setOps(loaded.ops);
            setOpsError(loaded.error);
          } else {
            const result = await runHealthCheck();
            if (result.error) setOpsError(result.error);
            else if (result.health) setOps({ ...ops, health: result.health });
          }
          setChecking(false);
        })()}>{checking ? "Comprobando…" : "Comprobar salud"}</button>
      </div>
      {opsError ? <p className="stamp">{opsError}</p> : null}
      {shown.length === 0 ? <p style={{ color: INK3 }}>Sin registros.</p> : shown.map((run) => {
        const fallos = (run.detail?.tickers ?? []).filter((item) => item.ok === false);
        const problem = shortOpsError(run.error);
        return (
          <div key={run.id} style={{ borderTop: "1px solid " + LINE, paddingTop: 8, marginTop: 8, fontSize: 13 }}>
            <div>{horaMadrid(run.started_at)} · {run.kind || "N/D"} · {run.trigger} · {run.status}</div>
            <div style={{ color: INK3 }}>ok {run.prices_ok ?? "N/D"} · fallos {run.prices_fail ?? "N/D"} · {euros(run.cost_eur)} · tokens {run.tokens_in ?? 0}/{run.tokens_out ?? 0}</div>
            {problem ? <div className="stamp">{problem}</div> : null}
            {run.next_hint ? <div style={{ color: INK3 }}>{run.next_hint}</div> : null}
            {fallos.length > 0 ? <button type="button" style={{ ...btn(false), minHeight: 32, marginTop: 6 }} onClick={() => setOpen(open === run.id ? null : run.id)}>{open === run.id ? "Ocultar" : "Ver símbolos"}</button> : null}
            {open === run.id ? <ul style={{ margin: "6px 0", paddingLeft: 18 }}>{fallos.map((item, index) => <li key={(item.ticker || item.symbol || "x") + index}>{item.ticker || item.symbol || "N/D"} · {failureReason(item)}</li>)}</ul> : null}
          </div>
        );
      })}
      {ops ? (
        <>
          <h3 style={{ fontSize: 15, margin: "14px 0 6px" }}>Próximas tareas</h3>
          {ops.next_tasks?.map((task) => <p key={task.when + task.what} style={{ margin: "4px 0", fontSize: 13 }}>{task.when} · {task.what}</p>)}
          <h3 style={{ fontSize: 15, margin: "14px 0 6px" }}>Salud · {ops.health?.pass ?? "N/D"} ok · {ops.health?.warn ?? 0} avisos · {ops.health?.fail ?? 0} fallos</h3>
          {ops.health?.checks?.map((check) => <p key={check.id} style={{ margin: "4px 0", fontSize: 13, color: check.level === "fail" ? "#FF6B6B" : check.level === "warn" ? AMBER : "#3DDC97" }}>{check.msg}</p>)}
          {ops.radar_pending?.length ? <h3 style={{ fontSize: 15, margin: "14px 0 6px" }}>Pendientes Radar</h3> : null}
          {ops.radar_pending?.map((item) => <p key={item.ticker} style={{ margin: "4px 0", fontSize: 13 }}>{item.ticker} · {item.reason}</p>)}
          <details>
            <summary style={{ cursor: "pointer", fontWeight: 700, marginTop: 10 }}>Rollback · solo lectura</summary>
            {ops.rollback_recipes?.map((recipe) => (
              <article key={recipe.id} style={{ marginTop: 8 }}>
                <div style={{ fontSize: 13 }}>{recipe.title}</div>
                <pre style={{ whiteSpace: "pre-wrap", overflow: "auto", fontSize: 12, margin: "4px 0" }}>{recipe.sql_text}</pre>
              </article>
            ))}
          </details>
        </>
      ) : null}
    </details>
  );
}

const ANCHOS_BLOQUE = [176, 58, 112, 96, 100, 100, 96, 100, 96, 100, 136];

function fechaCorta(iso: string | null): string {
  const full = fecha(iso);
  const parts = full.split("/");
  if (parts.length !== 3) return full;
  return parts[0] + "/" + parts[1] + "/" + parts[2].slice(2);
}

const RESUMEN_HEADS: { id: ResumenSortKey; label: string; title: string }[] = [
  { id: "empresa", label: "Empresa", title: "Empresa" },
  { id: "cart", label: "Cart.", title: "En cartera" },
  { id: "medio", label: "P. medio", title: "Precio medio o referencia" },
  { id: "precio", label: "P. hoy", title: "Precio de hoy" },
  { id: "rentHoy", label: "Rent. hoy", title: "Rentabilidad de hoy" },
  { id: "obj1", label: "Obj 1A", title: "Objetivo a 1 año" },
  { id: "rent1", label: "Rent 1A", title: "Rentabilidad a 1 año" },
  { id: "obj3", label: "Obj 3A", title: "Objetivo a 3 años" },
  { id: "rent3", label: "Rent 3A", title: "Rentabilidad a 3 años" },
  { id: "cagr", label: "CAGR 3A", title: "CAGR a 3 años" },
  { id: "resultados", label: "Próx. resultados", title: "Próximos resultados" },
];

function BloqueResumen(props: {
  titulo: string;
  rent: number | null;
  hint: string;
  sort: ResumenSortKey;
  dir: SortDir;
  onSort: (key: ResumenSortKey) => void;
  empresas: Company[];
  scored: (company: Company) => {
    view: CompanyView;
    picked: { target1: number | null; target3: number | null };
    ref: { wanted: string; price: number | null; date: string | null } | null;
    rentHoy: number | null;
    cagr: number | null;
    rent1: number | null;
    rent3: number | null;
  };
  runs: SyncRun[];
  quotes: Bundle["quotes"];
  earnings: Bundle["earnings"];
  onOpen: (ticker: string) => void;
  vacio: string;
  today: string;
}) {
  const tone = props.rent === null || props.rent === 0 ? "flat" : props.rent > 0 ? "up" : "down";
  return (
    <div className="bloque">
      <h2 className="bloque-titulo">
        {props.titulo}
        {props.rent === null ? null : <span className={"bloque-rent " + tone} title={props.hint}>{pct(props.rent)}</span>}
      </h2>
      <div className="w-scroll">
        <table className="w-table par-tabla">
          <colgroup>{ANCHOS_BLOQUE.map((width, index) => <col key={index} style={{ width }} />)}</colgroup>
          <thead>
            <tr>
              {RESUMEN_HEADS.map((head) => {
                const active = props.sort === head.id;
                const aria = active ? (props.dir === "desc" ? "descending" : "ascending") : "none";
                return (
                  <th key={head.id} className={head.id === "empresa" ? "sticky" : ""} scope="col" aria-sort={aria}>
                    <button type="button" title={head.title} aria-label={head.title} onClick={() => props.onSort(head.id)}>
                      <span>{head.label}{active ? (props.dir === "desc" ? " ↓" : " ↑") : ""}</span>
                      {head.id === "precio" ? <span className="stamp">{updatedLabel(props.runs, props.quotes)}</span> : null}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {props.empresas.length === 0 ? <tr><td className="sticky">{props.vacio}</td><td colSpan={10} className="nd">—</td></tr> : null}
            {props.empresas.map((company) => {
              const { view, picked, ref, rentHoy, cagr, rent1, rent3 } = props.scored(company);
              const medio = company.in_portfolio ? fmt(view.avg) : <PrecioReferencia refPrice={ref} />;
              return (
                <tr key={company.id} className="hit" onClick={() => props.onOpen(company.ticker)}>
                  <td className="sticky"><TickerName company={company} priceDate={view.priceDate} runs={props.runs} name={company.name} /></td>
                  <td>{company.in_portfolio ? "Sí" : "No"}</td>
                  <td>{medio}</td>
                  <td>{view.price === null ? <span className="nd">Pendiente</span> : fmt(view.price)}</td>
                  <td className="chip-cell">{rentHoy === null ? <span className="nd">{company.in_portfolio ? "N/D" : "—"}</span> : signedChip(rentHoy)}</td>
                  <td className="chip-cell">{picked.target1 === null ? <span className="nd">N/D</span> : <ValueChip>{fmt(picked.target1)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                  <td className="chip-cell">{signedChip(rent1)}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                  <td className="chip-cell">{picked.target3 === null ? <span className="nd">N/D</span> : <ValueChip>{fmt(picked.target3)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                  <td className="chip-cell">{signedChip(rent3)}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                  <td className="chip-cell">{cagr === null ? <span className="nd">N/D</span> : <ValueChip>{pct(cagr)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                  <td><ProximosResultados row={earningsOf(props.earnings, company.id)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PrecioReferencia(props: { refPrice: { wanted: string; price: number | null; date: string | null } | null }) {
  const ref = props.refPrice;
  if (!ref || ref.price === null || !ref.date) return <span className="nd">—</span>;
  const usada = fecha(ref.date);
  const pedida = fecha(ref.wanted);
  const title = ref.date === ref.wanted ? "Cierre del " + usada : "Sin cierre el " + pedida + ". Último cierre anterior: " + usada;
  return (
    <span className="ref-precio" title={title}>
      <span className="chip chip-ref">{fmt(ref.price)}</span>
      <span className="ref-fecha">{fechaCorta(ref.date)}</span>
    </span>
  );
}

function Resumen(props: {
  bundle: Bundle; phase2: Phase2; today: string;
  onOpen: (ticker: string) => void;
  owner: boolean; runs: SyncRun[];
}) {
  const [fuente, setFuente] = useState<CarteraFuente>(() => readChoice("warren.resumen.fuente", ["tikr", "warren", "mixto"] as const, "mixto"));
  const [sort, setSort] = useState<ResumenSortKey>("empresa");
  const [dir, setDir] = useState<SortDir>("asc");
  const scored = (company: Company) => {
    const view = companyView(props.bundle, company.id, "warren", props.today, radarTarget3Of(props.phase2.radar, company.id, company.ticker), radarTarget1Of(props.phase2.radar, company.id, company.ticker));
    const radar = radarFor(props.phase2.radar, company.id, company.ticker);
    const picked = carteraFuenteTargets(fuente, radar?.target_1a ?? null, radar?.target_1a_tikr ?? null, radar?.target_3a ?? null, radar?.target_3a_tikr ?? null);
    const quotes = props.bundle.quotes.filter((quote) => quote.company_id === company.id);
    const ref = company.in_portfolio ? null : referenciaSeguimiento(company, quotes);
    const rentHoy = company.in_portfolio ? view.rentHoy : positionReturn(view.price, ref?.price ?? null);
    return { view, picked, ref, rentHoy, cagr: cagr3(picked.target3, view.price), rent1: priceReturn(picked.target1, view.price), rent3: priceReturn(picked.target3, view.price) };
  };
  function tap(key: ResumenSortKey) {
    if (sort === key) setDir(dir === "desc" ? "asc" : "desc");
    else { setSort(key); setDir("desc"); }
  }
  const rows = useMemo(() => {
    const list = props.bundle.companies.filter((company) => !isInformeSemanal(company));
    list.sort((a, b) => {
      const left = scored(a);
      const right = scored(b);
      return compareResumen({
        ticker: a.ticker,
        cart: a.in_portfolio,
        medio: a.in_portfolio ? left.view.avg : left.ref?.price ?? null,
        precio: left.view.price,
        rentHoy: left.rentHoy,
        obj1: left.picked.target1,
        rent1: left.rent1,
        obj3: left.picked.target3,
        rent3: left.rent3,
        cagr: left.cagr,
        resultados: earningsOf(props.bundle.earnings, a.id)?.next_date ?? null,
      }, {
        ticker: b.ticker,
        cart: b.in_portfolio,
        medio: b.in_portfolio ? right.view.avg : right.ref?.price ?? null,
        precio: right.view.price,
        rentHoy: right.rentHoy,
        obj1: right.picked.target1,
        rent1: right.rent1,
        obj3: right.picked.target3,
        rent3: right.rent3,
        cagr: right.cagr,
        resultados: earningsOf(props.bundle.earnings, b.id)?.next_date ?? null,
      }, sort, dir);
    });
    return list;
  }, [props.bundle, props.phase2.radar, props.today, fuente, sort, dir]);
  const held = rows.filter((company) => company.in_portfolio);
  const watch = rows.filter((company) => !company.in_portfolio);
  return (
    <section>
      <BenchmarkCard bundle={props.bundle} levels={props.phase2.benchmarks} />
      {props.owner ? <SyncLog runs={props.runs} /> : null}
      <FuenteToggle value={fuente} onChange={(id) => { setFuente(id); writeChoice("warren.resumen.fuente", id); }} />
      <BloqueResumen titulo="En cartera" rent={rentabilidadSobreCoste(held.map((company) => {
        const { view } = scored(company);
        const units = view.priceCurrency === "EUR" ? null : view.fx?.units_per_eur ?? null;
        return { pnl: view.pnlNowEur, cost: positionValueEur(view.shares, view.avg, view.priceCurrency, units) };
      }))} hint="Plusvalía total entre el coste total" sort={sort} dir={dir} onSort={tap} empresas={held} scored={scored} runs={props.runs} quotes={props.bundle.quotes} earnings={props.bundle.earnings} onOpen={props.onOpen} vacio="Sin empresas" today={props.today} />
      <BloqueResumen titulo="Seguimiento" rent={mediaEquiponderada(watch.map((company) => scored(company).rentHoy))} hint="Media equiponderada de la rentabilidad contra el precio de referencia" sort={sort} dir={dir} onSort={tap} empresas={watch} scored={scored} runs={props.runs} quotes={props.bundle.quotes} earnings={props.bundle.earnings} onOpen={props.onOpen} vacio="Sin seguimiento" today={props.today} />
    </section>
  );
}

type Horizon = { pnl: number | null; value: number | null; kind: "target" | "hoy" | "pending" };

function ReferenciaInvertida(props: { value: number | null; capital: number }) {
  const benefit = props.value === null ? null : props.value - props.capital;
  const ratio = benefit === null ? null : benefit / props.capital;
  const tone = benefit === null || benefit === 0 ? "flat" : benefit > 0 ? "up" : "down";
  return (
    <p className="cartera-ref" title="Capital que Alberto ha aportado. Ralph lo actualiza en app_state.">
      <span>Invertido {euroSigno(props.capital)}</span>
      {benefit === null || ratio === null ? null : <b className={tone}>{euroSigno(benefit, true)} ({pct(ratio)})</b>}
      <span className="ref-mark">ref.</span>
    </p>
  );
}

function horizonOf(view: CompanyView, target: number | null): Horizon {
  const units = view.priceCurrency === "EUR" ? null : view.fx?.units_per_eur ?? null;
  if (target !== null) {
    const value = positionValueEur(view.shares, target, view.priceCurrency, units);
    if (view.valueEur === null || value === null) return { pnl: null, value: null, kind: "pending" };
    return { pnl: value - view.valueEur, value, kind: "target" };
  }
  if (view.price === null || view.valueEur === null) return { pnl: null, value: null, kind: "pending" };
  return { pnl: 0, value: view.valueEur, kind: "hoy" };
}

function Cartera(props: { bundle: Bundle; radar: RadarItem[]; today: string; missing: boolean; runs: SyncRun[]; capital: number; onOpen: (ticker: string) => void; onSaved: () => void }) {
  const [fuente, setFuente] = useState<CarteraFuente>(() => readChoice("warren.cartera.fuente", ["tikr", "warren", "mixto"] as const, "warren"));
  const [objetivo, setObjetivo] = useState(false);
  const [realizados, setRealizados] = useState(false);
  const rows = props.bundle.companies.filter((company) => company.in_portfolio && !isInformeSemanal(company));
  const views = rows.map((company) => {
    const view = companyView(props.bundle, company.id, "warren", props.today, radarTarget3Of(props.radar, company.id, company.ticker), radarTarget1Of(props.radar, company.id, company.ticker));
    const radar = radarFor(props.radar, company.id, company.ticker);
    const picked = carteraFuenteTargets(fuente, radar?.target_1a ?? null, radar?.target_1a_tikr ?? null, radar?.target_3a ?? null, radar?.target_3a_tikr ?? null);
    return { company, view, picked };
  });
  const fxDates = views.map((row) => row.view.fx?.rate_date).filter((value): value is string => Boolean(value));
  const part = (pick: (view: CompanyView) => number | null) => {
    const known = views.map((row) => pick(row.view)).filter((value): value is number => value !== null);
    return { sum: known.length === 0 ? null : known.reduce((total, value) => total + value, 0), pending: views.length - known.length };
  };
  const valueNow = part((view) => view.valueEur);
  const pnlNow = part((view) => view.pnlNowEur);
  const oneYear = views.map(({ view, picked }) => horizonOf(view, picked.target1));
  const threeYear = views.map(({ view, picked }) => horizonOf(view, picked.target3));
  const filas = filasCartera(props.bundle, props.radar, props.today);
  const bag = totalesFuente(filas, fuente);
  const capital = props.capital;
  let cost = 0;
  for (const { view, picked } of views) {
    if (view.valueEur === null || view.price === null || !(view.price > 0)) continue;
    const units = view.priceCurrency === "EUR" ? null : view.fx?.units_per_eur ?? null;
    const mid = yearTwoPrice(picked.target1, picked.target3, view.price);
    const value1 = positionValueEur(view.shares, picked.target1 ?? view.price, view.priceCurrency, units);
    const value2 = positionValueEur(view.shares, mid, view.priceCurrency, units);
    const value3 = positionValueEur(view.shares, picked.target3 ?? view.price, view.priceCurrency, units);
    if (value1 === null || value2 === null || value3 === null) continue;
    const bought = positionValueEur(view.shares, view.avg, view.priceCurrency, units);
    if (bought !== null) cost += bought;
  }
  const yearly = bag.v0 === null || bag.v1 === null || bag.v2 === null || bag.v3 === null ? null : {
    actual: pnlNow.sum,
    y1: bag.v1 - bag.v0,
    y2: bag.v2 - bag.v1,
    y3: bag.v3 - bag.v2,
    cost,
    v0: bag.v0,
    v1: bag.v1,
    v2: bag.v2,
  };
  const actualizado = views.map((row) => row.view.priceDate).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  const portfolioEur = views.reduce((sum, row) => row.view.valueEur === null ? sum : sum + row.view.valueEur, 0);
  const portfolioBase = views.some((row) => row.view.valueEur !== null) && portfolioEur > 0 ? portfolioEur : null;
  const chart = yearly ? carteraChart(yearly) : null;
  return (
    <section>
      <div className="cartera-primero">
        <h1 style={{ fontSize: 28, marginBottom: 6 }}>Mi cartera real</h1>
        <div className="cartera-acciones">
          <button type="button" className="realizados-btn" onClick={() => { setRealizados(true); setObjetivo(false); }}>€ realizados</button>
          <button type="button" className="objetivo-btn" onClick={() => { setObjetivo(true); setRealizados(false); }}>Objetivo</button>
        </div>
      </div>
      <ReferenciaInvertida value={valueNow.sum} capital={capital} />
      <CarteraKpi value={valueNow.sum} pnl={pnlNow.sum} ratio={chart?.bars[0]?.ratio ?? null} pending={valueNow.pending} />
      <p className="stamp">FX BCE: {fxDates.length ? fecha(fxDates.sort().at(-1) ?? null) : "N/D"}{views.some((row) => row.company.currency !== "EUR" && !row.view.fx) ? " · falta el cambio de alguna divisa" : ""}</p>
      <FuenteToggle value={fuente} onChange={(id) => { setFuente(id); writeChoice("warren.cartera.fuente", id); }} />
      {chart ? <CarteraCharts key={fuente} model={chart} today={props.today} /> : null}
      {objetivo ? <ObjetivoPantalla bundle={props.bundle} radar={props.radar} today={props.today} actualizado={actualizado} capital={capital} onClose={() => setObjetivo(false)} /> : null}
      {realizados ? <RealizadosPantalla capital={capital} onClose={() => setRealizados(false)} /> : null}
      <div className="w-scroll">
        <table className="w-table">
          <thead>
            <tr>{["Empresa", "P. hoy", "Plusv. hoy", "Precio 1A", "Plusv. 1A EUR", "Precio 3A", "Plusv. 3A EUR", "CAGR 3A", "Peso", "Próx. resultados"].map((label, index) => (
              <th key={label} className={index === 0 ? "sticky" : ""}>
                {label}
                {label === "P. hoy" ? <span className="stamp">{updatedLabel(props.runs, props.bundle.quotes)}</span> : null}
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {views.length === 0 ? <tr><td className="sticky">Sin posiciones</td><td colSpan={9} className="nd">N/D</td></tr> : null}
            {views.map(({ company, view, picked }, index) => {
              const one = oneYear[index];
              const three = threeYear[index];
              const oneMark = one.kind === "hoy" ? "sin objetivo" : null;
              const threeMark = three.kind === "hoy" ? "sin objetivo" : null;
              const threePrice = three.kind === "hoy" ? view.price : picked.target3;
              const threeReturn = three.kind === "pending" || view.price === null || !(view.price > 0) || threePrice === null ? null : (threePrice - view.price) / view.price;
              const cagr = cagr3(three.kind === "target" ? picked.target3 : null, view.price);
              const oneParts = one.kind === "pending" ? null : rentParts(one.kind === "hoy" ? view.price : picked.target1, view.price);
              const weight = portfolioWeightPct(view.valueEur, portfolioBase);
              const heavy = weightOverLimit(weight);
              return (
              <tr key={company.id} className="hit" onClick={() => props.onOpen(company.ticker)}>
                <td className="sticky"><TickerName company={company} priceDate={view.priceDate} runs={props.runs} /></td>
                <td>{view.price === null ? <span className="nd">Pendiente</span> : fmt(view.price)}</td>
                <td>{view.pnlNowEur === null ? <span className="nd">N/D</span> : eur(view.pnlNowEur)}</td>
                <td className={oneParts ? "col-yellow" : "nd"}>{oneParts ? <span className="precio-pill"><span className="precio-rent">{oneParts.pct}</span><span className="precio-px">{oneParts.price}</span>{oneMark ? <span className="stamp">{oneMark}</span> : null}</span> : "Pendiente"}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                <td className={one.kind === "target" ? tone(one.pnl, "blue") : one.kind === "pending" ? "nd" : undefined}>{one.kind === "pending" ? "Pendiente" : eur(one.pnl)}{oneMark ? <span className="stamp"> {oneMark}</span> : null}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                <td className={three.kind === "pending" ? "nd" : threeReturn !== null && threeReturn !== 0 ? tone(threeReturn, "plain") : undefined}>{three.kind === "pending" ? "Pendiente" : rentYPrecio(threePrice, view.price)}{threeMark ? <span className="stamp"> {threeMark}</span> : null}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                <td className={three.kind === "target" ? tone(three.pnl, "plain") : three.kind === "pending" ? "nd" : undefined}>{three.kind === "pending" ? "Pendiente" : eur(three.pnl)}{threeMark ? <span className="stamp"> {threeMark}</span> : null}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                <td className="chip-cell">{cagr === null ? <span className="nd">N/D</span> : <ValueChip>{pct(cagr)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                <td className={heavy ? "peso-hot" : undefined}>{weight === null ? "N/D" : heavy ? <span className="peso-pill">{fmt(weight, 2) + " %"}</span> : fmt(weight, 2) + " %"}</td>
                <td><ProximosResultados row={earningsOf(props.bundle.earnings, company.id)} /></td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function signedChip(value: number | null) {
  if (value === null) return <span className="nd">N/D</span>;
  const tone = value > 0 ? "up" : value < 0 ? "down" : "gold";
  return <ValueChip tone={tone}>{pct(value)}</ValueChip>;
}

function Kpi(props: { label: string; value: string; mark?: string | null; detail?: string | null; compact?: boolean; goldDetail?: boolean; chip?: ReactNode; hint?: ReactNode }) {
  return (
    <div style={{ ...card, padding: props.compact ? 12 : 16 }}>
      <div style={{ color: INK3, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase" }}>{props.label}{props.hint}</div>
      <div style={{ marginTop: props.compact ? 4 : 6, lineHeight: 1.15 }}>
        {props.chip ?? <span style={{ fontSize: props.compact ? 18 : 26, fontWeight: 800, color: CYAN, whiteSpace: props.compact ? "nowrap" : undefined }}>{props.value}</span>}
        {props.mark ? <span className="stamp"> {props.mark}</span> : null}
      </div>
      {props.detail ? <div style={{ color: props.goldDetail ? "#FFE14A" : INK3, fontWeight: props.goldDetail ? 700 : undefined, fontSize: 12, marginTop: 4 }}>{props.detail}</div> : null}
    </div>
  );
}

function rentParts(target: number | null, price: number | null): { pct: string; price: string } | null {
  if (target === null || price === null || !(price > 0)) return null;
  const rent = (target - price) / price;
  const text = (rent * 100).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return { pct: (rent > 0 ? "+" : "") + text + "%", price: fmt(target) };
}

function rentYPrecio(target: number | null, price: number | null): string {
  const parts = rentParts(target, price);
  return parts ? parts.pct + " – " + parts.price : "Pendiente";
}

function Ficha(props: {
  company: Company; companyName: string; ticker: string; currency: string; notes: string | null; verdict: string | null;
  view: CompanyView; bundle: Bundle; companyId: string; radar: RadarItem | null;
  tab: "evo" | "val" | "rent"; setTab: (tab: "evo" | "val" | "rent") => void;
  today: string; missing: boolean; owner: boolean; backLabel?: string; onBack: () => void; onSaved: () => void;
}) {
  const [report, setReport] = useState(false);
  const tabs = [{ id: "evo" as const, label: "Evolución financiera" }, { id: "val" as const, label: "Valoración" }, { id: "rent" as const, label: "Rentabilidad" }];
  const extras = props.bundle.estimates.filter((row) => row.company_id === props.companyId && (row.source === "excel_bajista" || row.source === "excel_optimista") && row.horizon_years === 3);
  const analysis = props.company.report_md?.trim() ?? "";
  const excel = urlExcel(props.company);
  const accion: CSSProperties = { ...btn(false), width: "100%", minHeight: 52, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none", boxSizing: "border-box" };
  const apagado: CSSProperties = { ...accion, opacity: 0.45, cursor: "default", color: INK3 };
  return (
    <section>
      <button type="button" style={btn(false)} onClick={props.onBack}>{props.backLabel ?? "← Resumen"}</button>
      <h1 style={{ fontSize: 28, marginBottom: 4 }}>{props.ticker} · {props.companyName}</h1>
      <p style={{ marginTop: 0 }}><Stars stars={props.company.opportunity_stars} note={props.company.opportunity_stars_note} at={props.company.opportunity_stars_at} emphasize={!props.company.in_portfolio} /></p>
      {props.company.origin === "warren_proposal" ? <p className="stamp">Propuesta Warren</p> : null}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
        {analysis ? <button type="button" style={accion} onClick={() => setReport(true)}>Ver análisis</button> : null}
        {excel ? <a href={excel} target="_blank" rel="noopener noreferrer" style={accion}>Ver Excel Warren</a> : <button type="button" disabled style={apagado}>Ver Excel Warren <span className="stamp">Pendiente</span></button>}
        <button type="button" disabled style={apagado}>Interno <span className="stamp">Próximamente</span></button>
      </div>
      <p style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <Stamp source={props.view.priceManual ? "Manual" : props.view.priceSource} date={props.view.priceDate} old={props.view.priceOld} />
        <Stamp source="Estados financieros" date={props.view.financeAsOf} old={props.view.financeOld} />
        <Stamp source={props.view.fx?.source ?? "ECB"} date={props.view.fx?.rate_date ?? null} old={props.view.fxOld} />
      </p>
      {props.verdict ? <p style={{ color: INK3 }}>{props.verdict}</p> : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {tabs.map((item) => <button key={item.id} type="button" style={btn(props.tab === item.id)} onClick={() => props.setTab(item.id)}>{item.label}</button>)}
      </div>
      {props.tab === "evo" ? <Evolucion view={props.view} missing={props.missing} owner={props.owner} onSaved={props.onSaved} /> : null}
      {props.tab === "val" ? <Valoracion view={props.view} company={props.company} companyId={props.companyId} currency={props.currency} today={props.today} missing={props.missing} radar={props.radar} onSaved={props.onSaved} /> : null}
      {props.tab === "rent" ? <Rentabilidad view={props.view} currency={props.currency} companyId={props.companyId} today={props.today} missing={props.missing} company={props.company} radar={props.radar} onSaved={props.onSaved} /> : null}
      {report ? <AnalysisReader ticker={props.ticker} name={props.companyName} sentOn={props.company.report_sent_on} source={analysis} reportJson={props.company.report_json} onClose={() => setReport(false)} /> : null}
      {props.notes ? <p style={{ color: INK3 }}>{props.notes}</p> : null}
      {extras.length > 0 ? (
        <div style={card}>
          <h2 style={{ fontSize: 16, marginTop: 0 }}>También en el Excel, fuera del selector</h2>
          {extras.map((row) => <p key={row.id} style={{ margin: "6px 0" }}>{row.source === "excel_bajista" ? "Bajista" : "Alcista"} · {money(row.target_price, row.target_currency ?? props.currency)} · {fecha(row.as_of)} · {row.note}</p>)}
        </div>
      ) : null}
    </section>
  );
}

const LINES: { key: keyof CompanyView["years"][number]; label: string }[] = [
  { key: "sales", label: "Ventas" },
  { key: "ebitda", label: "EBITDA" },
  { key: "ebit", label: "EBIT" },
  { key: "bpa", label: "BPA" },
  { key: "gross_debt", label: "Deuda bruta" },
  { key: "cash", label: "Caja" },
  { key: "net_debt", label: "Deuda neta" },
  { key: "cfo", label: "CFO" },
  { key: "capex", label: "CAPEX" },
  { key: "fcf", label: "FCF" },
];

const COMPACT = new Set<keyof CompanyView["years"][number]>(["sales", "ebitda", "ebit", "gross_debt", "cash", "net_debt", "cfo", "capex", "fcf"]);

function Evolucion(props: { view: CompanyView; missing: boolean; owner: boolean; onSaved: () => void }) {
  const [period, setPeriod] = useState<PeriodFilter>("anual");
  const [soloTikr, setSoloTikr] = useState(false);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [syncing, setSyncing] = useState(false);
  const years = seriesYears(soloTikr ? props.view.years.filter((year) => year.source.toUpperCase() === "TIKR") : props.view.years, period);
  const cuts: { id: PeriodFilter; label: string }[] = [{ id: "anual", label: "Anual" }, { id: "trimestre", label: "Trimestral" }];
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 12 }}>
        {cuts.map((item) => <button key={item.id} type="button" style={btn(period === item.id)} onClick={() => setPeriod(item.id)}>{item.label}</button>)}
        <button type="button" style={btn(soloTikr)} onClick={() => setSoloTikr((value) => !value)}>TIKR</button>
        {props.owner ? <button type="button" style={btn(true)} disabled={props.missing || syncing} onClick={() => void (async () => {
          setSyncing(true);
          setMsg("");
          const error = await runSecFundamentals();
          setSyncing(false);
          if (error) { setMsg(error); return; }
          setMsg("Fundamentales SEC actualizados.");
          props.onSaved();
        })()}>{syncing ? "Actualizando…" : "Actualizar fundamentales SEC"}</button> : null}
      </div>
      <p style={{ color: AMBER }}>Editable solo el BPA estimado (amarillo). Histórico bloqueado. Lo que no está en la fuente sigue en N/D.</p>
      {soloTikr && years.length === 0 ? <p className="stamp">TIKR: Pendiente.</p> : null}
      {years.length === 0 ? <p>Pendiente.</p> : (
      <div className="w-scroll">
        <table className="w-table">
          <thead>
            <tr>
              <th className="sticky">Concepto</th>
              {years.map((year) => <th key={year.id} className={year.kind === "estimado" ? "col-blue" : ""}>{year.fiscal_label}<span className="stamp">{year.source}</span></th>)}
            </tr>
          </thead>
          <tbody>
            {LINES.map((line) => (
              <tr key={line.key}>
                <td className="sticky">{line.label}</td>
                {years.map((year) => {
                  const value = year[line.key];
                  const number = typeof value === "number" || value === null ? value : null;
                  const editable = edit && line.key === "bpa" && year.kind === "estimado";
                  const text = number === null ? null : COMPACT.has(line.key) ? fmtCompact(number) : fmt(number);
                  return <td key={year.id}>{editable ? <input aria-label={year.fiscal_label + " BPA"} style={{ ...inputS, width: 90 }} value={draft[year.id] ?? (number === null ? "" : String(number))} onChange={(event) => setDraft({ ...draft, [year.id]: event.target.value })} /> : text === null ? <span className="nd">N/D</span> : text}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        {edit ? <button type="button" style={btn(true)} onClick={() => void (async () => {
          for (const year of years.filter((row) => row.kind === "estimado")) {
            if (!(year.id in draft)) continue;
            const next = draft[year.id].trim() === "" ? null : parseInput(draft[year.id]);
            if (draft[year.id].trim() !== "" && next === null) { setMsg("BPA no numérico en " + year.fiscal_label); return; }
            const error = await saveYearBpa(year.id, next);
            if (error) { setMsg(error); return; }
          }
          setEdit(false);
          setMsg("Guardado.");
          props.onSaved();
        })()}>Guardar</button> : <button type="button" style={btn(true)} disabled={props.missing} onClick={() => { setDraft({}); setEdit(true); }}>Modificar</button>}
        {edit ? <button type="button" style={btn(false)} onClick={() => { setEdit(false); setDraft({}); }}>Cancelar</button> : null}
      </div>
      {msg ? <p style={{ color: CYAN }}>{msg}</p> : null}
    </div>
  );
}

function Valoracion(props: { view: CompanyView; company: Company; companyId: string; currency: string; today: string; missing: boolean; radar: RadarItem | null; onSaved: () => void }) {
  const warren = props.view.warren3;
  const methods = warren.methods;
  const multiple = warren.row?.per ?? null;
  const rows: { label: string; multiple: string; y1: number | null; y2: number | null; y3: number | null }[] = [
    { label: "PER", multiple: multiple === null ? "N/D" : fmt(multiple, 1) + "x", y1: null, y2: null, y3: methods?.per ?? null },
    { label: "EV / FCF", multiple: "N/D", y1: null, y2: null, y3: methods?.evFcf ?? null },
    { label: "EV / EBITDA", multiple: "N/D", y1: null, y2: null, y3: methods?.evEbitda ?? null },
    { label: "EV / EBIT", multiple: "N/D", y1: null, y2: null, y3: methods?.evEbit ?? null },
    { label: "Promedio de métodos", multiple: "—", y1: null, y2: null, y3: methods?.average ?? null },
    { label: "Objetivo", multiple: "—", y1: props.view.target1, y2: null, y3: props.view.target3 },
  ];
  return (
    <div>
      <h2 style={{ fontSize: 18, margin: "0 0 4px" }}>TIKR y Warren</h2>
      <SourceCompare price={props.radar?.price ?? props.view.price} tikr1={props.radar?.target_1a_tikr ?? props.view.tikr1.price} warren1={props.radar?.target_1a_warren ?? null} tikr3={props.radar?.target_3a_tikr ?? null} warren3={props.view.target3} base={fechaAnalisis(props.company)} today={props.today} />
      <p style={{ color: INK3 }}>En esta ficha el objetivo es el de Warren. Resumen y Mi cartera siguen el selector.</p>
      <div className="w-scroll">
        <table className="w-table">
          <thead><tr>
            <th className="sticky">Método</th>
            <th className="col-blue">Múltiplo</th>
            {[1, 2, 3].map((year) => <th key={year}>Año {year}<Horizonte base={fechaAnalisis(props.company)} years={year} today={props.today} /></th>)}
          </tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="sticky">{row.label}</td>
                <td>{row.multiple}</td>
                <td>{fmt(row.y1)}</td>
                <td>{fmt(row.y2)}</td>
                <td>{fmt(row.y3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ color: INK3 }}>Año 2 sigue en N/D. El año 3 de esta tabla es el de Warren. <span className="stamp">{TIKR_3A_NOTE}</span></p>
      {warren.row ? <EstimateEditor row={warren.row} disabled={props.missing} onSaved={props.onSaved} /> : null}
      <TikrForm companyId={props.companyId} currency={props.currency} disabled={props.missing} onSaved={props.onSaved} />
    </div>
  );
}

function EstimateEditor(props: { row: Estimate; disabled: boolean; onSaved: () => void }) {
  const [edit, setEdit] = useState(false);
  const [per, setPer] = useState(props.row.per === null ? "" : String(props.row.per));
  const [base, setBase] = useState(props.row.bpa_base === null ? "" : String(props.row.bpa_base));
  const [growth, setGrowth] = useState(props.row.growth === null ? "" : String(props.row.growth));
  const [target, setTarget] = useState(props.row.target_price === null ? "" : String(props.row.target_price));
  const [msg, setMsg] = useState("");
  function blank(value: string): number | null | "bad" {
    if (value.trim() === "") return null;
    const parsed = parseInput(value);
    return parsed === null ? "bad" : parsed;
  }
  return (
    <div style={{ ...card, marginTop: 12 }}>
      <h2 style={{ fontSize: 16, marginTop: 0 }}>Supuestos Warren · {props.row.fiscal_label}</h2>
      {edit ? (
        <div style={{ display: "grid", gap: 8 }}>
          <label>PER<input style={inputS} value={per} onChange={(event) => setPer(event.target.value)} /></label>
          <label>BPA base<input style={inputS} value={base} onChange={(event) => setBase(event.target.value)} /></label>
          <label>Crecimiento anual (0,187 = 18,7 %)<input style={inputS} value={growth} onChange={(event) => setGrowth(event.target.value)} /></label>
          <label>Objetivo directo (vacío = se calcula)<input style={inputS} value={target} onChange={(event) => setTarget(event.target.value)} /></label>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={btn(true)} onClick={() => void (async () => {
              const fields = { per: blank(per), bpa_base: blank(base), growth: blank(growth), target_price: blank(target) };
              if (Object.values(fields).includes("bad")) { setMsg("Hay un número mal escrito."); return; }
              const error = await saveEstimate({ ...props.row, per: fields.per as number | null, bpa_base: fields.bpa_base as number | null, growth: fields.growth as number | null, target_price: fields.target_price as number | null });
              if (error) { setMsg(error); return; }
              setEdit(false);
              props.onSaved();
            })()}>Guardar</button>
            <button type="button" style={btn(false)} onClick={() => setEdit(false)}>Cancelar</button>
          </div>
        </div>
      ) : <button type="button" style={btn(true)} disabled={props.disabled} onClick={() => setEdit(true)}>Modificar</button>}
      {msg ? <p style={{ color: CYAN }}>{msg}</p> : null}
    </div>
  );
}

function TikrForm(props: { companyId: string; currency: string; disabled: boolean; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [asOf, setAsOf] = useState("");
  const [bpa, setBpa] = useState("");
  const [per, setPer] = useState("");
  const [target, setTarget] = useState("");
  const [msg, setMsg] = useState("");
  if (!open) return <button type="button" style={{ ...btn(false), marginTop: 12 }} disabled={props.disabled} onClick={() => setOpen(true)}>Cargar dato TIKR a mano</button>;
  return (
    <form style={{ ...card, marginTop: 12 }} onSubmit={(event) => {
      event.preventDefault();
      void (async () => {
        if (!label.trim() || !asOf) { setMsg("Hacen falta el ejercicio y la fecha del dato TIKR."); return; }
        const fields = [bpa, per, target].map((value) => value.trim() === "" ? null : parseInput(value));
        if (fields.includes(null) && [bpa, per, target].some((value) => value.trim() !== "" && parseInput(value) === null)) { setMsg("Hay un número mal escrito."); return; }
        const error = await saveEstimate({
          company_id: props.companyId, source: "tikr", horizon_years: 3, fiscal_label: label.trim(),
          bpa: bpa.trim() === "" ? null : parseInput(bpa), per: per.trim() === "" ? null : parseInput(per),
          target_price: target.trim() === "" ? null : parseInput(target), target_currency: props.currency, as_of: asOf,
          note: "Cargado a mano. TIKR no tiene API.",
        });
        if (error) { setMsg(error); return; }
        setMsg("TIKR guardado.");
        props.onSaved();
      })();
    }}>
      <h2 style={{ fontSize: 16, marginTop: 0 }}>Consenso TIKR · a mano</h2>
      <p style={{ color: INK3 }}>Pega solo lo que salga de una exportación que tú abras. Los campos vacíos se quedan vacíos.</p>
      <div style={{ display: "grid", gap: 8 }}>
        <label>Ejercicio del objetivo<input style={inputS} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="2029" /></label>
        <label>Fecha del dato<input style={inputS} type="date" value={asOf} onChange={(event) => setAsOf(event.target.value)} /></label>
        <label>BPA<input style={inputS} value={bpa} onChange={(event) => setBpa(event.target.value)} /></label>
        <label>PER<input style={inputS} value={per} onChange={(event) => setPer(event.target.value)} /></label>
        <label>Precio objetivo<input style={inputS} value={target} onChange={(event) => setTarget(event.target.value)} /></label>
        <button type="submit" style={btn(true)}>Guardar TIKR</button>
        {msg ? <p style={{ color: CYAN }}>{msg}</p> : null}
      </div>
    </form>
  );
}

function Rentabilidad(props: { view: CompanyView; currency: string; companyId: string; today: string; missing: boolean; company: Company; radar: RadarItem | null; onSaved: () => void }) {
  const [edit, setEdit] = useState(false);
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(props.today);
  const [msg, setMsg] = useState("");
  const base = fechaAnalisis(props.company);
  const cards: { label: string; value: string; years: number | null }[] = [
    { label: "Precio actual", value: money(props.view.price, props.view.priceCurrency), years: null },
    { label: "Objetivo 1A", value: money(props.view.target1, props.currency), years: 1 },
    { label: "Objetivo 3A", value: money(props.view.target3, props.currency), years: 3 },
    { label: "Rentabilidad 1A", value: pct(props.view.rent1), years: 1 },
    { label: "Rentabilidad 3A", value: pct(props.view.rent3), years: 3 },
    { label: "CAGR 3A", value: pct(props.view.cagr), years: 3 },
  ];
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8 }}>
        {cards.map((card) => <Kpi key={card.label} label={card.label} value={card.value} hint={card.years === null ? null : <Horizonte base={base} years={card.years} today={props.today} />} chip={card.label === "CAGR 3A" && props.view.cagr !== null ? <ValueChip>{card.value}</ValueChip> : undefined} />)}
      </div>
      <p style={{ color: INK3 }}>TIKR (analistas): <TikrConsenso value={props.radar?.target_1a_tikr} price={props.view.price} /> <Horizonte base={base} years={1} today={props.today} /> · 3A <Tikr3A value={props.radar?.target_3a_tikr} price={props.view.price} /> <Horizonte base={base} years={3} today={props.today} /></p>
      <p className="stamp" style={{ color: INK3, fontWeight: 500 }}>{TIKR_3A_NOTE}</p>
      <div style={{ ...card, marginTop: 12, background: "#1F7A5A" }}>
        <div style={{ letterSpacing: "0.06em", fontSize: 13 }}>ENTRADA 15 %</div>
        <div style={{ fontSize: 32, fontWeight: 800, marginTop: 6 }}><EntradaMark company={props.company} radar={props.radar} spot={props.radar?.price ?? props.view.price} /></div>
      </div>
      <p>Plusvalía desde el precio medio, separada del potencial: {pct(props.view.rentHoy)}. Es solo precio. Los dividendos no entran.</p>
      {edit ? (
        <div style={{ display: "grid", gap: 8, maxWidth: 360 }}>
          <label>Precio manual<input style={inputS} inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} /></label>
          <label>Fecha de ese precio<input style={inputS} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={btn(true)} onClick={() => void (async () => {
              const value = parseInput(price);
              if (value === null || !date) { setMsg("Hacen falta precio y fecha."); return; }
              const error = await saveManualPrice(props.companyId, value, props.currency, date);
              if (error) { setMsg(error); return; }
              setEdit(false);
              props.onSaved();
            })()}>Guardar</button>
            <button type="button" style={btn(false)} onClick={() => setEdit(false)}>Cancelar</button>
          </div>
        </div>
      ) : <button type="button" style={btn(true)} disabled={props.missing} onClick={() => { setPrice(""); setDate(props.today); setEdit(true); }}>Modificar precio</button>}
      {msg ? <p style={{ color: CYAN }}>{msg}</p> : null}
    </div>
  );
}
