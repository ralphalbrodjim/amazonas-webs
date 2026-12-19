import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { moverCola } from "./cola";
import { addAnalysisQueue, loadAnalysisQueue, removeAnalysisQueue, saveAnalysisOrder, type AnalysisQueueRow } from "./db";
import { earningsOf } from "./earnings";
import { fecha, fmt, pct } from "./format";
import { cagr3, carteraFuenteTargets, priceReturn, trayectoria, type CarteraFuente } from "./math";
import { multiplosDe } from "./multiplo";
import { AnalysisReader } from "./markdown";
import { FuenteToggle, Horizonte, Stars, ValueChip } from "./panels";
import { enCartera, readChoice, writeChoice } from "./pendientes";
import { analysisColor, cagrTone, compareListado, estrellasOrden, fechaAnalisis, fechasResultado, marcaMixto30, mtdReturn, mtdTone, pasaCagr, pasaEstrellas, perActual, perBajo, perForward, resultadoDe, storedReports, trackedCompanies, type EstrellasFiltro, type ListSortKey, type Listed, type PerLectura, type Resultado, type SortDir } from "./detalle-model";
import type { Bundle, Company, NewsItem, RadarItem } from "./types";
import { GraficaEmpresa, objetivosDe } from "./grafica";
import { companyView } from "./view";

const NAVY = "#0D1933";
const PANEL = "#2C446C";
const BLUE = "#479AFF";
const INK = "#FFFFFF";
const LINE = "rgba(130,170,230,0.18)";
const INK3 = "#8FA6CF";
const btn = (on: boolean): CSSProperties => ({ cursor: "pointer", minHeight: 44, padding: "8px 12px", borderRadius: 999, border: "1px solid " + (on ? BLUE : LINE), background: on ? BLUE : "transparent", color: on ? NAVY : INK, fontWeight: 700, flex: "1 1 0" });

type Pane = "listado" | "notas" | "informes";

export function Detalle(props: { bundle: Bundle; radar: RadarItem[]; news: NewsItem[]; today: string; onOpen: (ticker: string) => void; initialPane?: Pane }) {
  const [pane, setPane] = useState<Pane>(props.initialPane ?? "listado");
  const [fuente, setFuente] = useState<CarteraFuente>(() => readChoice("warren.detalle.fuente", ["tikr", "warren", "mixto"] as const, "warren"));
  const rows = useMemo(() => trackedCompanies(props.bundle.companies, props.radar), [props.bundle.companies, props.radar]);
  const reports = useMemo(() => storedReports(props.bundle.companies), [props.bundle.companies]);
  const panes: { id: Pane; label: string }[] = [
    { id: "listado", label: "Listado" },
    { id: "notas", label: "Notas" },
    { id: "informes", label: "Informes" },
  ];
  return (
    <section>
      <div className="detalle-tabs" role="tablist" aria-label="Detalle" style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {panes.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={pane === item.id} style={btn(pane === item.id)} onClick={() => setPane(item.id)}>{item.label}</button>
        ))}
      </div>
      {pane === "listado" ? <FuenteToggle value={fuente} onChange={(id) => { setFuente(id); writeChoice("warren.detalle.fuente", id); }} /> : null}
      {pane === "listado" ? <Listado fuente={fuente} bundle={props.bundle} radar={props.radar} news={props.news} today={props.today} onOpen={props.onOpen} /> : null}
      {pane === "notas" ? <Notas rows={rows} /> : null}
      {pane === "informes" ? <Informes reports={reports} /> : null}
    </section>
  );
}

const HEADS: { id: ListSortKey; label: string; title: string }[] = [
  { id: "empresa", label: "Empresa", title: "Empresa" },
  { id: "cagr3", label: "CAGR 3a", title: "CAGR 3 años" },
  { id: "cagr1", label: "CAGR 1a", title: "CAGR 1 año" },
  { id: "per", label: "PER", title: "PER actual, últimos 4 trimestres" },
  { id: "per1", label: "PER 1a", title: "PER forward a 1 año" },
  { id: "mtd", label: "MTD", title: "Rentabilidad MTD" },
  { id: "resultados", label: "Result.", title: "Fecha resultados" },
  { id: "warren", label: "Act. W.", title: "Fecha del análisis de Warren" },
];

function radarOf(rows: RadarItem[], companyId: string | null, ticker: string): RadarItem | null {
  return (companyId ? rows.find((row) => row.company_id === companyId) : undefined) ?? rows.find((row) => row.ticker.toUpperCase() === ticker.toUpperCase()) ?? null;
}

type ListLine = Listed & { cagr3: number | null; cagr1: number | null; per: PerLectura; per1: PerLectura; mtd: number | null; resultado: Resultado | null; warren: string | null; oro: boolean };

function fechaInforme(row: { raw?: unknown } | null): string | null {
  const raw = row?.raw;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const report = (raw as { report?: unknown }).report;
  return typeof report === "string" ? report : null;
}

function listLines(bundle: Bundle, radar: RadarItem[], news: NewsItem[], today: string, fuente: CarteraFuente): ListLine[] {
  return trackedCompanies(bundle.companies, radar).map((row) => {
    const item = radarOf(radar, row.company?.id ?? null, row.ticker);
    const picked = carteraFuenteTargets(fuente, item?.target_1a ?? null, item?.target_1a_tikr ?? null, item?.target_3a ?? null, item?.target_3a_tikr ?? null);
    const mixto = carteraFuenteTargets("mixto", item?.target_1a ?? null, item?.target_1a_tikr ?? null, item?.target_3a ?? null, item?.target_3a_tikr ?? null);
    const view = row.company ? companyView(bundle, row.company.id, "warren", today) : null;
    const price = view ? view.price : (typeof item?.price === "number" ? item.price : null);
    const priceDate = view?.priceDate ?? null;
    const cagr3y = cagr3(picked.target3, price);
    const cagr1y = priceReturn(picked.target1, price);
    const years = row.company ? bundle.years.filter((year) => year.company_id === row.company!.id) : [];
    const earned = row.company ? earningsOf(bundle.earnings, row.company.id) : null;
    const avisos = news.filter((item) => (item.ticker ?? "").toUpperCase() === row.ticker.toUpperCase());
    const quotes = row.company ? bundle.quotes.filter((quote) => quote.company_id === row.company!.id) : [];
    return {
      ...row,
      cagr3: cagr3y,
      cagr1: cagr1y,
      per: perActual(price, priceDate, years, today),
      per1: perForward(price, priceDate, years, today),
      mtd: mtdReturn(quotes, today),
      resultado: resultadoDe({ today, nextDate: earned?.next_date, reportDate: fechaInforme(earned), pastDates: fechasResultado(avisos) }),
      warren: fechaAnalisis(row.company),
      oro: marcaMixto30(mixto.target1, price),
    };
  });
}

function Listado(props: { fuente: CarteraFuente; bundle: Bundle; radar: RadarItem[]; news: NewsItem[]; today: string; onOpen: (ticker: string) => void }) {
  const [sort, setSort] = useState<ListSortKey>("empresa");
  const [dir, setDir] = useState<SortDir>("asc");
  const [filtro3, setFiltro3] = useState(false);
  const [filtro1, setFiltro1] = useState(false);
  const [estrellas, setEstrellas] = useState<EstrellasFiltro>(0);
  const [grafica, setGrafica] = useState<ListLine | null>(null);
  const lines = useMemo(() => {
    const rows = listLines(props.bundle, props.radar, props.news, props.today, props.fuente).filter((row) => pasaCagr(row, { cagr3: filtro3, cagr1: filtro1 }) && pasaEstrellas(row.company?.opportunity_stars, estrellas));
    return rows.slice().sort((a, b) => compareListado(
      { ticker: a.ticker, cartera: enCartera(a.company), estrellas: estrellasOrden(a.company?.opportunity_stars), cagr3: a.cagr3, cagr1: a.cagr1, mtd: a.mtd, per: a.per.value, per1: a.per1.value, resultados: a.resultado?.iso ?? null, warren: a.warren },
      { ticker: b.ticker, cartera: enCartera(b.company), estrellas: estrellasOrden(b.company?.opportunity_stars), cagr3: b.cagr3, cagr1: b.cagr1, mtd: b.mtd, per: b.per.value, per1: b.per1.value, resultados: b.resultado?.iso ?? null, warren: b.warren },
      sort,
      dir,
    ));
  }, [props.bundle, props.radar, props.news, props.today, props.fuente, filtro3, filtro1, estrellas, sort, dir]);
  const total = useMemo(() => listLines(props.bundle, props.radar, props.news, props.today, props.fuente).length, [props.bundle, props.radar, props.news, props.today, props.fuente]);
  const analisis = lines.map((row) => row.warren).filter((iso): iso is string => Boolean(iso));
  function tap(key: ListSortKey) {
    if (sort === key) setDir(dir === "desc" ? "asc" : "desc");
    else { setSort(key); setDir("desc"); }
  }
  return (
    <>
    <div className="cagr-filtros" role="group" aria-label="Filtro de CAGR">
      <button type="button" className={filtro3 ? "cagr-chip on" : "cagr-chip"} aria-pressed={filtro3} onClick={() => setFiltro3((value) => !value)}>CAGR 3a ≥ 15 %</button>
      <button type="button" className={filtro1 ? "cagr-chip on" : "cagr-chip"} aria-pressed={filtro1} onClick={() => setFiltro1((value) => !value)}>CAGR 1a ≥ 15 %</button>
      <span className="cagr-cuenta" title="Empresas visibles">{lines.length}{filtro3 || filtro1 || estrellas ? " de " + total : ""}</span>
    </div>
    <div className="estrellas-filtros" role="group" aria-label="Filtro por estrellas">
      {([0, 5, 4, 3, 2, 1] as const).map((n) => (
        <button key={n} type="button" className={estrellas === n ? "estrella-chip on" : "estrella-chip"} aria-pressed={estrellas === n} onClick={() => setEstrellas(n)}>{n === 0 ? "Todas" : n + "★"}</button>
      ))}
    </div>
    {lines.length === 0 ? <p style={{ color: INK3 }}>{total === 0 ? "No hay empresas en cartera ni en seguimiento." : estrellas && !(filtro3 || filtro1) ? "Ninguna empresa tiene esa calificación." : "Ninguna empresa coincide con el filtro."}</p> : <>
    <div className="detalle-scroll">
    <table className="detalle-list">
      <thead>
        <tr>
          <th className="col-cartera" scope="col" aria-sort={sort === "cartera" ? (dir === "desc" ? "descending" : "ascending") : "none"}>
            <button type="button" title="En cartera" aria-label="En cartera" onClick={() => tap("cartera")}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7" /><path d="M3 12h18" /></svg>
              {sort === "cartera" ? <span className="col-cartera-dir" aria-hidden="true">{dir === "desc" ? "↓" : "↑"}</span> : null}
            </button>
          </th>
          <th className="col-empresa" scope="col" aria-sort={sort === "empresa" ? (dir === "desc" ? "descending" : "ascending") : "none"}>
            <div className="emp-head">
              <button type="button" title="Empresa" aria-label="Empresa" onClick={() => tap("empresa")}>
                Empresa{sort === "empresa" ? <span aria-hidden="true">{dir === "desc" ? " ↓" : " ↑"}</span> : null}
              </button>
              <button type="button" className={sort === "estrellas" ? "col-estrellas on" : "col-estrellas"} title="Estrellas" aria-label="Ordenar por estrellas" aria-pressed={sort === "estrellas"} onClick={() => tap("estrellas")}>
                ★{sort === "estrellas" ? <span className="col-cartera-dir" aria-hidden="true">{dir === "desc" ? "↓" : "↑"}</span> : null}
              </button>
            </div>
          </th>
          <th className="col-oro" scope="col" title="Mixto 1 año ≥ 30 %" aria-label="Mixto 1 año al menos 30 por ciento" />
          {HEADS.filter((head) => head.id !== "empresa").map((head) => {
            const active = sort === head.id;
            const aria = active ? (dir === "desc" ? "descending" : "ascending") : "none";
            return (
              <th key={head.id} scope="col" aria-sort={aria}>
                <button type="button" title={head.title} aria-label={head.title} onClick={() => tap(head.id)}>
                  {head.label}{active ? <span aria-hidden="true">{dir === "desc" ? " ↓" : " ↑"}</span> : null}
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {lines.map((row) => {
          const enCarteraAhora = enCartera(row.company);
          return (
          <tr key={row.where + row.ticker} onClick={() => { if (row.company) props.onOpen(row.company.ticker); }} style={{ cursor: row.company ? "pointer" : "default" }}>
            <td className="col-cartera"><MarcaIcono held={enCarteraAhora} /></td>
            <td className="col-empresa">
              <span className="emp" title={row.ticker}>
                <span className="emp-top">
                  <span className="emp-name">{row.name}</span>
                  <button type="button" className="emp-graf" aria-label={"Gráfica de " + row.name} title="Gráfica" onClick={(event) => { event.stopPropagation(); setGrafica(row); }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 18V6" /><path d="M4 18h16" /><path d="M7 14l4-5 3 3 5-7" /></svg>
                  </button>
                </span>
                <span className="emp-meta">
                  <Stars compact stars={row.company?.opportunity_stars} note={row.company?.opportunity_stars_note} at={row.company?.opportunity_stars_at} />
                </span>
              </span>
            </td>
            <td className="col-oro">{row.oro ? <MarcaOro /> : null}</td>
            <td className="cagr-cell" style={{ textAlign: "right" }}>{row.cagr3 === null ? "—" : <ValueChip tone={cagrTone(row.cagr3)}>{pct(row.cagr3)}</ValueChip>}<Horizonte base={row.warren} years={3} today={props.today} /></td>
            <td className="cagr-cell" style={{ textAlign: "right" }}>{row.cagr1 === null ? "—" : <ValueChip tone={cagrTone(row.cagr1)}>{pct(row.cagr1)}</ValueChip>}<Horizonte base={row.warren} years={1} today={props.today} /></td>
            <td style={{ textAlign: "right" }}><PerCell lectura={row.per} /></td>
            <td style={{ textAlign: "right" }}><PerCell lectura={row.per1} /></td>
            <td style={{ textAlign: "right" }}>{row.mtd === null ? "—" : <ValueChip tone={mtdTone(row.mtd)}>{pct(row.mtd)}</ValueChip>}</td>
            <td style={{ textAlign: "right" }}><ResultadoCell value={row.resultado} /></td>
            <td style={{ textAlign: "right" }}><AnalisisChip iso={row.warren} dates={analisis} /></td>
          </tr>
          );
        })}
      </tbody>
    </table>
    </div>
    <p className="detalle-leyenda">
      <span className="chip chip-fecha-ok">confirmada</span>
      <span className="chip chip-fecha-est">estimada +90 días</span>
    </p>
    </>}
    {grafica ? <GraficaAbierta row={grafica} radar={props.radar} bundle={props.bundle} today={props.today} onClose={() => setGrafica(null)} /> : null}
    </>
  );
}

function GraficaAbierta(props: { row: ListLine; radar: RadarItem[]; bundle: Bundle; today: string; onClose: () => void }) {
  const item = radarOf(props.radar, props.row.company?.id ?? null, props.row.ticker);
  const view = props.row.company ? companyView(props.bundle, props.row.company.id, "warren", props.today) : null;
  const spot = view ? view.price : (typeof item?.price === "number" ? item.price : null);
  const goals = objetivosDe(item);
  const pathWarren = trayectoria("warren", goals.warren1, goals.tikr1, goals.warren3, goals.tikr3, spot);
  const pathTikr = trayectoria("tikr", goals.warren1, goals.tikr1, goals.warren3, goals.tikr3, spot);
  const companyId = props.row.company?.id ?? null;
  const multiples = multiplosDe({
    base: props.row.warren,
    today: props.today,
    warren1: goals.warren1,
    tikr1: goals.tikr1,
    warren3: goals.warren3,
    tikr3: goals.tikr3,
    y2warren: pathWarren.y2,
    y2tikr: pathTikr.y2,
    reportJson: props.row.company?.report_json,
    warrenEstimates: props.bundle.estimates.filter((row) => row.company_id === companyId && row.source === "warren"),
    tikrYears: props.bundle.years.filter((row) => row.company_id === companyId && row.source.toUpperCase() === "TIKR" && row.bpa !== null),
  });
  return (
    <GraficaEmpresa
      name={props.row.name}
      ticker={props.row.ticker}
      base={props.row.warren}
      today={props.today}
      spot={spot}
      warren1={goals.warren1}
      tikr1={goals.tikr1}
      warren3={goals.warren3}
      tikr3={goals.tikr3}
      multiplos={multiples}
      nota={multiples.nota}
      onClose={props.onClose}
    />
  );
}

function PerCell(props: { lectura: PerLectura }) {
  if (props.lectura.negativeEps) return <span className="per-neg" title="BPA negativo" aria-label="BPA negativo">—</span>;
  if (props.lectura.value === null) return null;
  const when = props.lectura.asOf ? " · " + fecha(props.lectura.asOf) : "";
  const low = perBajo(props.lectura.value);
  return <span className={low ? "per-low" : undefined} title={(props.lectura.note ?? "PER") + when}>{fmt(props.lectura.value, 1)}</span>;
}

function MarcaOro() {
  return (
    <span className="marca-oro" role="img" aria-label="Mixto a 1 año al menos un 30 % por encima del precio" title="Mixto 1 año ≥ 30 %">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M7.2 3h9.6v1.4h2.1c.9 0 1.6.8 1.5 1.7-.2 2.2-1.7 4-3.8 4.6A5.7 5.7 0 0 1 13 13.6V16h2.1c.6 0 1 .4 1 1s-.4 1-1 1H8.9c-.6 0-1-.4-1-1s.4-1 1-1H11v-2.4a5.7 5.7 0 0 1-3.6-2.9C5.3 10.1 3.8 8.3 3.6 6.1 3.5 5.2 4.2 4.4 5.1 4.4H7.2V3zm0 3.1H5.5c.2 1.2 1 2.2 2.1 2.7-.3-.8-.4-1.7-.4-2.7zm9.6 0c0 1-.1 1.9-.4 2.7 1.1-.5 1.9-1.5 2.1-2.7h-1.7z" />
      </svg>
    </span>
  );
}

function MarcaIcono(props: { held: boolean }) {
  const pen = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const label = props.held ? "En cartera" : "Fuera de cartera";
  const icon = props.held
    ? <svg {...pen}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7" /><path d="M3 12h18" /></svg>
    : <svg {...pen}><path d="M2.5 12S6.5 6 12 6s9.5 6 9.5 6-4 6-9.5 6S2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.6" /></svg>;
  return <span className={props.held ? "marca-cartera" : "marca-fuera"} role="img" aria-label={label} title={label}>{icon}</span>;
}

function AnalisisChip(props: { iso: string | null; dates: string[] }) {
  if (!props.iso) return null;
  const tone = analysisColor(props.iso, props.dates);
  return <span className="chip chip-analisis" style={{ color: tone.color, background: tone.background, boxShadow: "inset 0 0 0 1px " + tone.border }} title={"Análisis del " + fecha(props.iso)}>{fechaLista(props.iso)}</span>;
}

function fechaLista(iso: string): string {
  const full = fecha(iso);
  const parts = full.split("/");
  if (parts.length !== 3) return full;
  return parts[0] + "/" + parts[1] + "/" + parts[2].slice(2);
}

function ResultadoCell(props: { value: Resultado | null }) {
  const value = props.value;
  if (!value) return <>—</>;
  const text = fechaLista(value.iso);
  const cls = value.kind === "known" ? "chip chip-fecha-ok" : "chip chip-fecha-est";
  const title = value.kind === "known" ? "Fecha confirmada" : "Estimada: última fecha de resultados más 90 días";
  return <span className={cls} title={title}>{text}</span>;
}

function ColaAnalisis(props: { rows: Listed[] }) {
  const [queue, setQueue] = useState<AnalysisQueueRow[]>([]);
  const [missing, setMissing] = useState(false);
  const [ticker, setTicker] = useState("");
  const [msg, setMsg] = useState("");
  const [drag, setDrag] = useState<number | null>(null);
  const analysed = new Set(props.rows.filter((row) => fechaAnalisis(row.company)).map((row) => row.ticker.toUpperCase()));

  async function pull() {
    const result = await loadAnalysisQueue();
    setMissing(result.missing);
    if (result.error) setMsg(result.error);
    const stale = result.rows.filter((row) => analysed.has(row.ticker));
    for (const row of stale) await removeAnalysisQueue(row.id);
    setQueue(stale.length ? result.rows.filter((row) => !analysed.has(row.ticker)) : result.rows);
  }

  useEffect(() => { void pull(); }, [props.rows]);

  async function add() {
    const next = ticker.trim().toUpperCase();
    if (!next) return;
    if (analysed.has(next)) { setMsg(next + " ya tiene análisis."); return; }
    const error = await addAnalysisQueue(next, "alberto");
    setMsg(error ?? "");
    if (!error) { setTicker(""); await pull(); }
  }

  async function reorder(from: number, to: number) {
    const next = moverCola(queue, from, to);
    if (!next) return;
    setQueue(next);
    const error = await saveAnalysisOrder(next);
    setMsg(error ?? "");
    if (error) await pull();
  }

  return (
    <div className="cola">
      <p className="stamp">Cada semana: 2 empresas nuevas y 2 actualizaciones de resultados. Si no hay actualizaciones, 3 empresas. 👤 Alberto · 💼 Warren.</p>
      {missing ? <p style={{ color: INK3 }}>La cola se guarda al aplicar supabase/migrations/20261205180000_warren_queue_added_by.sql.</p> : null}
      <div className="cola-add">
        <input aria-label="Ticker para analizar" value={ticker} placeholder="Ticker" onChange={(event) => setTicker(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void add(); }} />
        <button type="button" onClick={() => void add()}>Añadir</button>
      </div>
      <ol>
        {queue.map((row, index) => (
          <li
            key={row.id}
            className={index < 2 ? "proxima" : ""}
            draggable
            onDragStart={() => setDrag(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => { if (drag !== null) void reorder(drag, index); setDrag(null); }}
          >
            <span className="cola-who" title={row.added_by === "warren" ? "Añadida por Warren" : "Añadida por Alberto"} aria-label={row.added_by === "warren" ? "Añadida por Warren" : "Añadida por Alberto"}>{row.added_by === "warren" ? "💼" : "👤"}</span>
            <b className="cola-ticker">{row.ticker}</b>
            <button type="button" className="cola-move" aria-label={"Subir " + row.ticker} disabled={index === 0} onClick={() => void reorder(index, index - 1)}>↑</button>
            <button type="button" className="cola-move" aria-label={"Bajar " + row.ticker} disabled={index === queue.length - 1} onClick={() => void reorder(index, index + 1)}>↓</button>
            <button type="button" className="cola-quitar" onClick={() => void removeAnalysisQueue(row.id).then(() => pull())}>Quitar</button>
          </li>
        ))}
      </ol>
      {msg ? <p style={{ color: INK3 }}>{msg}</p> : null}
    </div>
  );
}

function Notas(props: { rows: Listed[] }) {
  return <ColaAnalisis rows={props.rows} />;
}

function Informes(props: { reports: Company[] }) {
  const [open, setOpen] = useState<Company | null>(null);
  if (props.reports.length === 0) return <p style={{ color: INK3 }}>No hay informes guardados.</p>;
  return (
    <>
      <ul className="informes-lista">
        {props.reports.map((company) => {
          const sent = company.report_sent_on ? fecha(company.report_sent_on.slice(0, 10)) : "";
          const dated = sent && sent !== "N/D" ? sent : "Sin fecha";
          return (
            <li key={company.id}>
              <button type="button" onClick={() => setOpen(company)} style={{ width: "100%", textAlign: "left", background: PANEL, color: INK, border: "1px solid rgba(190, 210, 235, 0.4)", borderRadius: 12, padding: "8px 10px", display: "flex", gap: 8, alignItems: "baseline" }}>
                <b style={{ minWidth: 64 }}>{company.ticker}</b>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{company.name}</span>
                <span style={{ color: INK3, fontSize: 13 }}>{dated}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open ? <AnalysisReader ticker={open.ticker} name={open.name} sentOn={open.report_sent_on} source={open.report_md ?? ""} reportJson={open.report_json} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
