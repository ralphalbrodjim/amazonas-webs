import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode } from "react";
import { loadCapitalAportado, loadIsOwner, loadObjetivoHistory, loadOpsDashboard, loadPhase2, loadSyncRuns, loadWarren, probeSchema, redirectTo, runHealthCheck, saveObjetivoHistory, supabase, watchPhase2, watchWarren } from "./db";
import { eur, fecha, fechaDiaMes, fmt, madridToday, pct, pct2 } from "./format";
import { failureReason, latestPriceUpdate, staleTickerReason } from "./stale";
import { cagr3, carteraFuenteTargets, portfolioWeightPct, positionReturn, positionValueEur, priceReturn, totalesFuente, weightOverLimit, yearTwoPrice, type CarteraFuente } from "./math";
import { readChoice, writeChoice } from "./pendientes";
import { Detalle } from "./detalle";
import { Clasificacion } from "./clasificacion";
import { BenchmarkCard, Intelligence } from "./phase2";
import { FuenteToggle, Horizonte, ValueChip } from "./panels";
import { EMPTY, EMPTY_PHASE2, type Bundle, type Company, type OpsDashboard, type Phase2, type RadarItem, type SyncRun } from "./types";
import { earningsOf, ProximosResultados } from "./earnings";
import { clearRememberedOpportunity, opportunityHash, opportunityTickerFromHash, rememberedOpportunity, rememberOpportunityFromLocation } from "./opportunity";
import { companyView, type CompanyView } from "./view";
import { carteraChart, euroSigno } from "./cartera-chart";
import { compareCartera, compareResumen, fechaAnalisis, isInformeSemanal, mediaEquiponderada, referenciaSeguimiento, rentabilidadSobreCoste, type CarteraSortKey, type ResumenSortKey, type SortDir } from "./detalle-model";
import { CarteraCharts, CarteraKpi } from "./cartera-charts";
import { Inicio, InicioHeader } from "./inicio";
import { destinoDeInicio } from "./inicio-nav";
import { filasCartera, fotoDeFilas, ObjetivoPantalla } from "./objetivo-ui";
import { RealizadosPantalla } from "./realizados-ui";
import { Ficha } from "./ficha";
import { CAPITAL_BASE_EUR, objetivosIguales } from "./objetivo";
import { readHighlightLink } from "../../shared/highlights/deeplink";
import { getHighlight } from "../../shared/highlights/api";
import { MissingDocumentNotice } from "../../shared/Highlightable";
import { MenuAmazonas } from "../../shared/MenuAmazonas";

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
const AMBER = "#FFB547";

const card: CSSProperties = { background: PANEL, border: "1px solid rgba(190, 210, 235, 0.4)", borderRadius: 16, padding: 16 };
const inputS: CSSProperties = { background: NAVY, color: INK, border: "1px solid " + LINE, borderRadius: 10, padding: "10px 12px", width: "100%", boxSizing: "border-box" };
const btn = (on: boolean): CSSProperties => ({ cursor: "pointer", minHeight: 44, padding: "8px 14px", borderRadius: 999, border: "1px solid " + (on ? BLUE : LINE), background: on ? BLUE : "transparent", color: on ? NAVY : INK, fontWeight: 700 });

type Screen = "inicio" | "clasificacion" | "resumen" | "cartera" | "ficha" | "intelligence" | "virtual" | "radar" | "calendario" | "detalle" | "objetivo" | "realizados";
type DetallePane = "listado" | "informes";
function BootSkeleton() {
  return (
    <div className="boot-skel" aria-busy="true" aria-label="Cargando">
      <i /><i /><i /><i /><i /><i />
    </div>
  );
}

function tone(value: number | null, kind: "blue" | "green" | "plain"): string {
  if (value === null) return "nd";
  if (value < 0) return "neg";
  if (kind === "blue") return "col-blue";
  if (kind === "green") return "col-green";
  return "pos";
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
  if (props.id === "clasificacion") return <svg {...pen}><path d="M7 4h10v4a5 5 0 0 1-10 0Z" /><path d="M7 5H4.5a2.5 2.5 0 0 0 2.6 4.4M17 5h2.5a2.5 2.5 0 0 1-2.6 4.4M12 13v3M8.5 20h7" /></svg>;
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
        <MenuAmazonas actual="warren" />
        <div className="home-wrap">{props.children}</div>
      </div>
    );
  }
  return (
    <div className="w-frame" style={{ background: NAVY, color: INK, minHeight: "100vh", fontFamily: "Inter, -apple-system, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif" }}>
      <MenuAmazonas actual="warren" />
      <div className="w-frame-inner">
        <header className="w-top">
          <div className="w-brand">
            <LogoMark onHome={props.onHome} />
            <div>
              <div style={{ fontWeight: 900, letterSpacing: "0.14em" }}>WARREN</div>
              <div style={{ fontSize: 10, letterSpacing: "0.16em", color: INK3 }}>INVESTMENT INTELLIGENCE</div>
            </div>
          </div>
          <div className="w-top-actions">
            {props.onHome ? <button type="button" className="w-menu-btn" onClick={props.onHome}>Menú</button> : null}
            {props.email ? <button type="button" style={btn(false)} onClick={props.onExit}>Salir</button> : null}
          </div>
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
  const [missingDoc, setMissingDoc] = useState(false);
  useEffect(() => {
    if (booting) return;
    const link = readHighlightLink();
    const apply = (doc: string) => {
      if (!doc.startsWith("informe:")) return;
      const wanted = doc.slice("informe:".length);
      const row = bundle.companies.find((item) => item.ticker === wanted);
      if (!row) { setMissingDoc(true); return; }
      if (isInformeSemanal(row)) { setDetallePane("informes"); setScreen("detalle"); return; }
      setTicker(row.ticker);
      setSheetFrom("detalle");
      setScreen("ficha");
    };
    if (link.doc) apply(link.doc);
    else if (link.highlightId) {
      void getHighlight(link.highlightId).then((loaded) => {
        if (loaded.row?.app_id === "warren") apply(loaded.row.document_id);
      });
    }
  }, [booting, bundle.companies]);

  function open(next: string, origin: Screen = "resumen") {
    setTicker(next);
    setTab("evo");
    setSheetFrom(origin);
    setScreen("ficha");
  }

  const nav: { id: Screen; label: string }[] = [
    { id: "detalle", label: "Detalle" },
    { id: "resumen", label: "Resumen" },
    { id: "cartera", label: "Mi cartera" },
    { id: "clasificacion", label: "Clasificación" },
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
              <NavIcon id={item.id} /><span>{item.label}</span>
            </button>
          ))}
        </nav>
      ) : null}
      <MissingDocumentNotice show={missingDoc} />
      {missing ? <Banner>Migración pendiente. No hay tablas de Warren todavía, así que todo sale en N/D y no se guarda nada. Ejecuta <b>supabase/warren_phase1.sql</b>.</Banner> : null}
      {error ? <Banner>No se han podido leer los datos: {error}</Banner> : null}
      {booting && !enInicio ? <BootSkeleton /> : null}
      {enInicio ? <Inicio bundle={bundle} radar={phase2.radar} news={phase2.news} today={today} capital={capitalAportado} runs={runs} booting={booting} onReload={reload} onOpen={(id) => {
        const destino = destinoDeInicio(id);
        if (!destino) return;
        if (destino.screen === "detalle") openDetalle(destino.pane);
        else go(destino.screen);
      }} onOpenEmpresa={(ticker) => open(ticker, "inicio")} /> : null}
      {!booting && screen === "resumen" ? <Resumen bundle={bundle} phase2={phase2} today={today} onOpen={open} owner={owner} runs={runs} /> : null}
      {!booting && screen === "cartera" ? <Cartera bundle={bundle} radar={phase2.radar} today={today} missing={missing || phase2.missing} runs={runs} capital={capitalAportado} onOpen={open} onSaved={() => void reload()} /> : null}
      {screen === "ficha" && company && view ? <Ficha company={company} companyName={company.name} ticker={company.ticker} currency={company.currency} view={view} bundle={bundle} companyId={company.id} radar={phase2.radar.find((row) => row.company_id === company.id) ?? phase2.radar.find((row) => row.ticker.toUpperCase() === company.ticker.toUpperCase()) ?? null} tab={tab} setTab={setTab} today={today} missing={missing} owner={owner} sesion backLabel={sheetFrom === "radar" ? "← Radar" : sheetFrom === "calendario" ? "← Calendario" : sheetFrom === "virtual" ? "← Cartera virtual" : sheetFrom === "clasificacion" ? "← Clasificación" : sheetFrom === "detalle" ? "← Detalle" : sheetFrom === "inicio" ? "← Inicio" : "← Resumen"} onBack={() => setScreen(sheetFrom)} onSaved={() => void reload()} /> : null}
      {screen === "ficha" && !company ? <p style={{ color: INK3 }}>Elige una empresa en Detalle.</p> : null}
      {screen === "intelligence" ? <Intelligence phase2={phase2} owner={owner} onSaved={() => void reload()} /> : null}
      {!booting && screen === "clasificacion" ? <Clasificacion bundle={bundle} radar={phase2.radar} today={today} onOpen={(ticker) => open(ticker, "clasificacion")} /> : null}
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
  cartera?: boolean;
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
  scrollRef: (node: HTMLDivElement | null) => void;
  onScrollSync: (node: HTMLDivElement) => void;
}) {
  const tone = props.rent === null || props.rent === 0 ? "flat" : props.rent > 0 ? "up" : "down";
  return (
    <div className="bloque">
      <h2 className="bloque-titulo">
        <span className={props.cartera ? "bloque-marca en-cartera" : "bloque-marca seguimiento"} aria-hidden="true">{props.cartera ? "●" : "○"}</span>
        {props.titulo}
        {props.rent === null ? null : <span className={"bloque-rent " + tone} title={props.hint}>{pct(props.rent)}</span>}
      </h2>
      <div className="w-scroll cartera-scroll" ref={props.scrollRef} onScroll={(event) => props.onScrollSync(event.currentTarget)}>
        <table className="w-table par-tabla cartera-tabla resumen-tabla">
          <colgroup>{ANCHOS_BLOQUE.map((width, index) => <col key={index} style={{ width }} />)}</colgroup>
          <thead>
            <tr>
              {RESUMEN_HEADS.map((head) => {
                const active = props.sort === head.id;
                const aria = active ? (props.dir === "desc" ? "descending" : "ascending") : "none";
                return (
                  <th key={head.id} className={head.id === "empresa" ? "sticky" : ""} scope="col" aria-sort={aria}>
                    <button type="button" className="cartera-sort" title={"Ordenar por " + head.label} aria-label={"Ordenar por " + head.label} onClick={() => props.onSort(head.id)}>
                      <span>{head.label}{active ? (props.dir === "desc" ? " ▼" : " ▲") : ""}</span>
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
                <tr key={company.id} className={props.cartera ? "hit fila-cartera" : "hit fila-seguimiento"} onClick={() => props.onOpen(company.ticker)}>
                  <td className="sticky"><TickerName company={company} priceDate={view.priceDate} runs={props.runs} name={company.name} /></td>
                  <td>{company.in_portfolio ? "Sí" : "No"}</td>
                  <td>{medio}</td>
                  <td>{view.price === null ? <span className="nd">Pendiente</span> : fmt(view.price)}</td>
                  <td className="chip-cell">{rentHoy === null ? <span className="nd">{company.in_portfolio ? "N/D" : "—"}</span> : signedChip(rentHoy)}</td>
                  <td className="chip-cell">{picked.target1 === null ? <span className="nd">N/D</span> : <ValueChip>{fmt(picked.target1)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                  <td className="chip-cell">{signedChip(rent1)}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                  <td className="chip-cell">{picked.target3 === null ? <span className="nd">N/D</span> : <ValueChip>{fmt(picked.target3)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                  <td className="chip-cell">{signedChip(rent3)}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                  <td className="chip-cell">{cagr === null ? <span className="nd">N/D</span> : <ValueChip>{pct2(cagr)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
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
  // Desplazamiento horizontal sincronizado entre En cartera y Seguimiento:
  // al mover una tabla, la otra va al mismo punto para ver siempre las
  // mismas columnas. La guarda de diferencia evita bucles entre ambas.
  const scrollNodes = useRef<(HTMLDivElement | null)[]>([null, null]);
  const syncScroll = (from: HTMLDivElement) => {
    for (const node of scrollNodes.current) {
      if (node && node !== from && Math.abs(node.scrollLeft - from.scrollLeft) > 1) {
        node.scrollLeft = from.scrollLeft;
      }
    }
  };
  return (
    <section>
      <BenchmarkCard bundle={props.bundle} levels={props.phase2.benchmarks} />
      {props.owner ? <SyncLog runs={props.runs} /> : null}
      <FuenteToggle value={fuente} onChange={(id) => { setFuente(id); writeChoice("warren.resumen.fuente", id); }} />
      <BloqueResumen titulo="En cartera" cartera rent={rentabilidadSobreCoste(held.map((company) => {
        const { view } = scored(company);
        const units = view.priceCurrency === "EUR" ? null : view.fx?.units_per_eur ?? null;
        return { pnl: view.pnlNowEur, cost: positionValueEur(view.shares, view.avg, view.priceCurrency, units) };
      }))} hint="Plusvalía total entre el coste total" sort={sort} dir={dir} onSort={tap} empresas={held} scored={scored} runs={props.runs} quotes={props.bundle.quotes} earnings={props.bundle.earnings} onOpen={props.onOpen} vacio="Sin empresas" today={props.today} scrollRef={(node) => { scrollNodes.current[0] = node; }} onScrollSync={syncScroll} />
      <BloqueResumen titulo="Seguimiento" rent={mediaEquiponderada(watch.map((company) => scored(company).rentHoy))} hint="Media equiponderada de la rentabilidad contra el precio de referencia" sort={sort} dir={dir} onSort={tap} empresas={watch} scored={scored} runs={props.runs} quotes={props.bundle.quotes} earnings={props.bundle.earnings} onOpen={props.onOpen} vacio="Sin seguimiento" today={props.today} scrollRef={(node) => { scrollNodes.current[1] = node; }} onScrollSync={syncScroll} />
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

const CARTERA_HEADS: { id: CarteraSortKey; label: string }[] = [
  { id: "empresa", label: "Empresa" },
  { id: "precio", label: "P. hoy" },
  { id: "plusvHoy", label: "Plusv. hoy" },
  { id: "precio1", label: "Precio 1A" },
  { id: "plusv1", label: "Plusv. 1A EUR" },
  { id: "precio3", label: "Precio 3A" },
  { id: "plusv3", label: "Plusv. 3A EUR" },
  { id: "cagr", label: "CAGR 3A" },
  { id: "peso", label: "Peso" },
  { id: "resultados", label: "Próx. resultados" },
];

function Cartera(props: { bundle: Bundle; radar: RadarItem[]; today: string; missing: boolean; runs: SyncRun[]; capital: number; onOpen: (ticker: string) => void; onSaved: () => void }) {
  const [fuente, setFuente] = useState<CarteraFuente>(() => readChoice("warren.cartera.fuente", ["tikr", "warren", "mixto"] as const, "warren"));
  const [sort, setSort] = useState<CarteraSortKey | null>(null);
  const [dir, setDir] = useState<SortDir>("desc");
  function tap(key: CarteraSortKey) {
    if (sort === key) setDir(dir === "desc" ? "asc" : "desc");
    else { setSort(key); setDir("desc"); }
  }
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
  const entradas = views.map((row, index) => ({ ...row, one: oneYear[index], three: threeYear[index] }));
  const ordenadas = sort === null ? entradas : entradas.slice().sort((a, b) => compareCartera({
    ticker: a.company.ticker,
    precio: a.view.price,
    plusvHoy: a.view.pnlNowEur,
    precio1: a.one.kind === "pending" ? null : a.one.kind === "hoy" ? a.view.price : a.picked.target1,
    plusv1: a.one.kind === "pending" ? null : a.one.pnl,
    precio3: a.three.kind === "pending" ? null : a.three.kind === "hoy" ? a.view.price : a.picked.target3,
    plusv3: a.three.kind === "pending" ? null : a.three.pnl,
    cagr: cagr3(a.three.kind === "target" ? a.picked.target3 : null, a.view.price),
    peso: portfolioWeightPct(a.view.valueEur, portfolioBase),
    resultados: earningsOf(props.bundle.earnings, a.company.id)?.next_date ?? null,
  }, {
    ticker: b.company.ticker,
    precio: b.view.price,
    plusvHoy: b.view.pnlNowEur,
    precio1: b.one.kind === "pending" ? null : b.one.kind === "hoy" ? b.view.price : b.picked.target1,
    plusv1: b.one.kind === "pending" ? null : b.one.pnl,
    precio3: b.three.kind === "pending" ? null : b.three.kind === "hoy" ? b.view.price : b.picked.target3,
    plusv3: b.three.kind === "pending" ? null : b.three.pnl,
    cagr: cagr3(b.three.kind === "target" ? b.picked.target3 : null, b.view.price),
    peso: portfolioWeightPct(b.view.valueEur, portfolioBase),
    resultados: earningsOf(props.bundle.earnings, b.company.id)?.next_date ?? null,
  }, sort, dir));
  return (
    <section>
      <div className="cartera-primero">
        <h1 style={{ fontSize: 28, marginBottom: 6 }}>Mi cartera real</h1>
        <div className="cartera-acciones">
          <button type="button" className="realizados-btn" onClick={() => { setRealizados(true); setObjetivo(false); }}>€ realizados</button>
          <button type="button" className="objetivo-btn" onClick={() => { setObjetivo(true); setRealizados(false); }}>Objetivo</button>
        </div>
      </div>
      <div className="cartera-tablero">
        <div className="cartera-tablero-kpi">
          <ReferenciaInvertida value={valueNow.sum} capital={capital} />
          <CarteraKpi value={valueNow.sum} pnl={pnlNow.sum} ratio={chart?.bars[0]?.ratio ?? null} pending={valueNow.pending} />
          <p className="stamp">FX BCE: {fxDates.length ? fecha(fxDates.sort().at(-1) ?? null) : "N/D"}{views.some((row) => row.company.currency !== "EUR" && !row.view.fx) ? " · falta el cambio de alguna divisa" : ""}</p>
          <FuenteToggle value={fuente} onChange={(id) => { setFuente(id); writeChoice("warren.cartera.fuente", id); }} />
        </div>
        {chart ? <CarteraCharts key={fuente} model={chart} today={props.today} /> : null}
      </div>
      {objetivo ? <ObjetivoPantalla bundle={props.bundle} radar={props.radar} today={props.today} actualizado={actualizado} capital={capital} onClose={() => setObjetivo(false)} /> : null}
      {realizados ? <RealizadosPantalla capital={capital} onClose={() => setRealizados(false)} /> : null}
      <div className="w-scroll cartera-scroll">
        <table className="w-table cartera-tabla">
          <thead>
            <tr>{CARTERA_HEADS.map((head, index) => {
              const active = sort === head.id;
              const aria = active ? (dir === "desc" ? "descending" : "ascending") : "none";
              return (
                <th key={head.id} className={index === 0 ? "sticky" : ""} scope="col" aria-sort={aria}>
                  <button type="button" className="cartera-sort" title={"Ordenar por " + head.label} aria-label={"Ordenar por " + head.label} onClick={() => tap(head.id)}>
                    <span>{head.label}{active ? (dir === "desc" ? " ▼" : " ▲") : ""}</span>
                    {head.id === "precio" ? <span className="stamp">{updatedLabel(props.runs, props.bundle.quotes)}</span> : null}
                  </button>
                </th>
              );
            })}</tr>
          </thead>
          <tbody>
            {views.length === 0 ? <tr><td className="sticky">Sin posiciones</td><td colSpan={9} className="nd">N/D</td></tr> : null}
            {ordenadas.map(({ company, view, picked, one, three }) => {
              const oneMark = one.kind === "hoy" ? "sin objetivo" : null;
              const threeMark = three.kind === "hoy" ? "sin objetivo" : null;
              const cagr = cagr3(three.kind === "target" ? picked.target3 : null, view.price);
              const oneParts = one.kind === "pending" ? null : rentParts(one.kind === "hoy" ? view.price : picked.target1, view.price);
              const threeParts = three.kind === "pending" ? null : rentParts(three.kind === "hoy" ? view.price : picked.target3, view.price);
              const weight = portfolioWeightPct(view.valueEur, portfolioBase);
              const heavy = weightOverLimit(weight);
              return (
              <tr key={company.id} className="hit" onClick={() => props.onOpen(company.ticker)}>
                <td className="sticky"><TickerName company={company} priceDate={view.priceDate} runs={props.runs} /></td>
                <td>{view.price === null ? <span className="nd">Pendiente</span> : fmt(view.price)}</td>
                <td>{view.pnlNowEur === null ? <span className="nd">N/D</span> : eur(view.pnlNowEur)}</td>
                <td className={oneParts ? "col-yellow" : "nd"}>{oneParts ? <span className="precio-pill"><span className="precio-rent">{oneParts.pct}</span><span className="precio-px">{oneParts.price}</span>{oneMark ? <span className="stamp">{oneMark}</span> : null}</span> : "Pendiente"}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                <td className={one.kind === "target" ? tone(one.pnl, "blue") : one.kind === "pending" ? "nd" : undefined}>{one.kind === "pending" ? "Pendiente" : eur(one.pnl)}{oneMark ? <span className="stamp"> {oneMark}</span> : null}<Horizonte base={fechaAnalisis(company)} years={1} today={props.today} /></td>
                <td className={threeParts ? "col-yellow" : "nd"}>{threeParts ? <span className="precio-pill"><span className="precio-rent">{threeParts.pct}</span><span className="precio-px">{threeParts.price}</span>{threeMark ? <span className="stamp">{threeMark}</span> : null}</span> : "Pendiente"}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                <td className={three.kind === "target" ? tone(three.pnl, "plain") : three.kind === "pending" ? "nd" : undefined}>{three.kind === "pending" ? "Pendiente" : eur(three.pnl)}{threeMark ? <span className="stamp"> {threeMark}</span> : null}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
                <td className="chip-cell">{cagr === null ? <span className="nd">N/D</span> : <ValueChip>{pct2(cagr)}</ValueChip>}<Horizonte base={fechaAnalisis(company)} years={3} today={props.today} /></td>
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
  return <ValueChip tone={tone}>{pct2(value)}</ValueChip>;
}

function rentParts(target: number | null, price: number | null): { pct: string; price: string } | null {
  if (target === null || price === null || !(price > 0)) return null;
  const rent = (target - price) / price;
  const text = (rent * 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { pct: (rent > 0 ? "+" : "") + text + "%", price: fmt(target) };
}
