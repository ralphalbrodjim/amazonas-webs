import { Fragment, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { moverCola } from "./cola";
import { addAnalysisQueue, loadAnalysisQueue, removeAnalysisQueue, saveAnalysisOrder, type AnalysisQueueRow } from "./db";
import { fecha, fmt, pct } from "./format";
import { trayectoria } from "./math";
import { multiplosDe } from "./multiplo";
import { AnalysisReader } from "./markdown";
import { readHighlightLink } from "../../shared/highlights/deeplink";
import { getHighlight } from "../../shared/highlights/api";
import { MissingDocumentNotice } from "../../shared/Highlightable";
import { FuenteToggle, Horizonte, Stars, ValueChip } from "./panels";
import { enCartera, readChoice, writeChoice } from "./pendientes";
import { analysisColor, cagrTone, compareListado, estrellasOrden, etiquetaBaseBpa, etiquetaPerActual, fechaAnalisis, mtdReturn, mtdTone, pasaCagr, perActual, perBajo, perForward, storedReports, trackedCompanies, type ListSortKey, type Listed, type PerLectura, type Resultado, type SortDir } from "./detalle-model";
import { cifrasDeListado, precioDeListado, radarDeListado, resultadoDeListado, type ListadoFuente } from "./listado-metricas";
import { polvoronAvatar } from "./polvoronAvatar";
import type { MuseDato } from "./muse-datos";
import type { Bundle, Company, NewsItem, RadarItem } from "./types";
import { GraficaEmpresa, objetivosDe } from "./grafica";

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
  const [fuente, setFuente] = useState<ListadoFuente>(() => readChoice("warren.detalle.fuente", ["tikr", "warren", "mixto", "muse"] as const, "warren"));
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
      {pane === "listado" ? <FuenteToggle conMuse value={fuente} onChange={(id) => { setFuente(id); writeChoice("warren.detalle.fuente", id); }} /> : null}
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
  { id: "per", label: "PER", title: "PER actual · último periodo de 12 meses" },
  { id: "per1", label: "PER 1a", title: "PER forward · BPA normalizado estimado" },
  { id: "mtd", label: "MTD", title: "Rentabilidad MTD" },
  { id: "resultados", label: "Result.", title: "Fecha resultados" },
  { id: "warren", label: "Act. W.", title: "Fecha del análisis de Warren" },
];

type ListLine = Listed & { currency: string | null; cagr3: number | null; cagr1: number | null; per: PerLectura; per1: PerLectura; mtd: number | null; resultado: Resultado | null; warren: string | null; oro: string | null; oroPct: number | null; muse: MuseDato | null; musePotencial: number | null };

function listLines(bundle: Bundle, radar: RadarItem[], news: NewsItem[], today: string, fuente: ListadoFuente): ListLine[] {
  return cifrasDeListado(bundle, radar, today, fuente).map((row) => {
    const years = row.company ? bundle.years.filter((year) => year.company_id === row.company!.id) : [];
    const quotes = row.company ? bundle.quotes.filter((quote) => quote.company_id === row.company!.id) : [];
    return {
      ...row,
      per: perActual(row.price, row.priceDate, years, today, row.currency),
      per1: perForward(row.price, row.priceDate, years, today, row.currency),
      mtd: mtdReturn(quotes, today),
      resultado: resultadoDeListado(bundle, news, row.company, row.ticker, today),
      warren: fechaAnalisis(row.company),
    };
  });
}

const MUSE_HEADS: { id: ListSortKey; label: string; title: string }[] = [
  { id: "cagr3", label: "CAGR 3a", title: "CAGR 3 años hasta mi objetivo base dic-2029" },
  { id: "cagr1", label: "CAGR 1a", title: "Ritmo anual implícito hasta mi objetivo base dic-2029" },
  { id: "per", label: "Entrada", title: "Mi precio de entrada al 15 % anual" },
  { id: "per1", label: "Conserv.", title: "Mi escenario conservador dic-2029" },
  { id: "mtd", label: "Base", title: "Mi objetivo base dic-2029" },
  { id: "resultados", label: "Optimista", title: "Mi escenario optimista dic-2029" },
  { id: "warren", label: "Informe", title: "Fecha de mi informe" },
];

function precioMuse(value: number, moneda: string): string {
  return fmt(value, value < 10 ? 2 : value < 100 ? 1 : 0) + " " + moneda;
}

function Listado(props: { fuente: ListadoFuente; bundle: Bundle; radar: RadarItem[]; news: NewsItem[]; today: string; onOpen: (ticker: string) => void }) {
  const [sort, setSort] = useState<ListSortKey>("empresa");
  const [dir, setDir] = useState<SortDir>("asc");
  const [filtro3, setFiltro3] = useState(false);
  const [filtro1, setFiltro1] = useState(false);
  const [grafica, setGrafica] = useState<ListLine | null>(null);
  const esMuse = props.fuente === "muse";
  const lines = useMemo(() => {
    const rows = listLines(props.bundle, props.radar, props.news, props.today, props.fuente).filter((row) => pasaCagr(row, { cagr3: filtro3, cagr1: filtro1 }));
    return rows.slice().sort((a, b) => compareListado(
      { ticker: a.ticker, cartera: enCartera(a.company), estrellas: esMuse ? a.muse?.estrellas ?? null : estrellasOrden(a.company?.opportunity_stars), oro: esMuse ? a.musePotencial : a.oroPct, cagr3: a.cagr3, cagr1: a.cagr1, mtd: a.mtd, per: a.per.value, per1: a.per1.value, resultados: a.resultado?.iso ?? null, warren: a.warren },
      { ticker: b.ticker, cartera: enCartera(b.company), estrellas: esMuse ? b.muse?.estrellas ?? null : estrellasOrden(b.company?.opportunity_stars), oro: esMuse ? b.musePotencial : b.oroPct, cagr3: b.cagr3, cagr1: b.cagr1, mtd: b.mtd, per: b.per.value, per1: b.per1.value, resultados: b.resultado?.iso ?? null, warren: b.warren },
      sort,
      dir,
    ));
  }, [props.bundle, props.radar, props.news, props.today, props.fuente, filtro3, filtro1, sort, dir]);
  const total = useMemo(() => listLines(props.bundle, props.radar, props.news, props.today, props.fuente).length, [props.bundle, props.radar, props.news, props.today, props.fuente]);
  const analisis = lines.map((row) => row.warren).filter((iso): iso is string => Boolean(iso));
  function tap(key: ListSortKey) {
    if (sort === key) setDir(dir === "desc" ? "asc" : "desc");
    else { setSort(key); setDir("desc"); }
  }
  return (
    <>
    {esMuse ? <p className="muse-nota"><img src={polvoronAvatar} alt="" aria-hidden="true" /> <span><b>Muse · mi versión:</b> estrellas, veredicto, entrada y escenarios salen de mis informes; CAGR 1a/3a, del ritmo hasta mi objetivo base dic-2029. Sin Warren ni TIKR, y el Mixto no cambia. Empresa sin informe mío, sin dato.</span></p> : null}
    <div className="cagr-filtros" role="group" aria-label="Filtro de CAGR">
      <button type="button" className={filtro3 ? "cagr-chip on" : "cagr-chip"} aria-pressed={filtro3} onClick={() => setFiltro3((value) => !value)}>CAGR 3a ≥ 15 %</button>
      <button type="button" className={filtro1 ? "cagr-chip on" : "cagr-chip"} aria-pressed={filtro1} onClick={() => setFiltro1((value) => !value)}>CAGR 1a ≥ 15 %</button>
      <span className="cagr-cuenta" title="Empresas visibles">{lines.length}{filtro3 || filtro1 ? " de " + total : ""}</span>
    </div>
    {lines.length === 0 ? <p style={{ color: INK3 }}>{total === 0 ? "No hay empresas en cartera ni en seguimiento." : "Ninguna empresa coincide con el filtro."}</p> : <>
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
          <th className="col-oro" scope="col" aria-sort={sort === "oro" ? (dir === "desc" ? "descending" : "ascending") : "none"}>
            <button type="button" className={sort === "oro" ? "col-oro-sort on" : "col-oro-sort"} title={esMuse ? "Potencial hasta mi objetivo base" : "Mixto 1 año ≥ 30 %"} aria-label={esMuse ? "Ordenar por potencial hasta mi objetivo base" : "Ordenar por porcentaje dorado"} aria-pressed={sort === "oro"} onClick={() => tap("oro")}>
              %{sort === "oro" ? <span className="col-cartera-dir" aria-hidden="true">{dir === "desc" ? "↓" : "↑"}</span> : null}
            </button>
          </th>
          {(esMuse ? MUSE_HEADS : HEADS.filter((head) => head.id !== "empresa")).map((head) => {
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
                  {esMuse
                    ? row.muse
                      ? <span className="muse-meta">{row.muse.estrellas === null ? "" : <b className="muse-estrellas">{fmt(row.muse.estrellas, row.muse.estrellas % 1 ? 1 : 0)}★</b>}{row.muse.nota === null ? "" : <span> {row.muse.nota}/100</span>}<span className="muse-veredicto">{row.muse.veredicto}</span></span>
                      : <span className="muse-sin">sin informe mío</span>
                    : <Stars compact stars={row.company?.opportunity_stars} note={row.company?.opportunity_stars_note} at={row.company?.opportunity_stars_at} />}
                </span>
              </span>
            </td>
            <td className="col-oro">{esMuse ? (row.musePotencial === null ? null : <span className="marca-oro" title="Potencial hasta mi objetivo base">{pct(row.musePotencial)}</span>) : row.oro ? <MarcaOro pct={row.oro} /> : null}</td>
            <td className="cagr-cell" style={{ textAlign: "right" }}>{row.cagr3 === null ? "—" : <ValueChip tone={cagrTone(row.cagr3)}>{pct(row.cagr3)}</ValueChip>}<Horizonte base={esMuse ? row.muse?.fecha ?? null : row.warren} years={3} today={props.today} /></td>
            <td className="cagr-cell" style={{ textAlign: "right" }}>{row.cagr1 === null ? "—" : <ValueChip tone={cagrTone(row.cagr1)}>{pct(row.cagr1)}</ValueChip>}<Horizonte base={esMuse ? row.muse?.fecha ?? null : row.warren} years={1} today={props.today} /></td>
            {esMuse ? <>
              <td style={{ textAlign: "right" }}>{row.muse?.entrada == null ? "—" : <span title="Mi precio de entrada al 15 % anual">{precioMuse(row.muse.entrada, row.muse.moneda)}</span>}</td>
              <td style={{ textAlign: "right" }}>{row.muse ? precioMuse(row.muse.conservador, row.muse.moneda) : "—"}</td>
              <td style={{ textAlign: "right" }}>{row.muse ? <b title="Mi objetivo base dic-2029">{precioMuse(row.muse.base, row.muse.moneda)}</b> : "—"}</td>
              <td style={{ textAlign: "right" }}>{row.muse ? precioMuse(row.muse.optimista, row.muse.moneda) : "—"}</td>
              <td style={{ textAlign: "right" }}>{row.muse ? <span className="chip chip-analisis" title={"Mi informe del " + fecha(row.muse.fecha)}>{fechaLista(row.muse.fecha)}</span> : "—"}</td>
            </> : <>
              <td style={{ textAlign: "right" }}><PerCell lectura={row.per} actual /></td>
              <td style={{ textAlign: "right" }}><PerCell lectura={row.per1} /></td>
              <td style={{ textAlign: "right" }}>{row.mtd === null ? "—" : <ValueChip tone={mtdTone(row.mtd)}>{pct(row.mtd)}</ValueChip>}</td>
              <td style={{ textAlign: "right" }}><ResultadoCell value={row.resultado} /></td>
              <td style={{ textAlign: "right" }}><AnalisisChip iso={row.warren} dates={analisis} /></td>
            </>}
          </tr>
          );
        })}
      </tbody>
    </table>
    </div>
    {esMuse
      ? <p className="detalle-leyenda"><span className="muse-leyenda">Entrada al 15 % anual y escenarios dic-2029 de mis informes · % = potencial hasta mi base</span></p>
      : <p className="detalle-leyenda">
          <span className="chip chip-fecha-ok">confirmada</span>
          <span className="chip chip-fecha-est">estimada +90 días</span>
        </p>}
    </>}
    {grafica ? <GraficaAbierta row={grafica} radar={props.radar} bundle={props.bundle} today={props.today} onClose={() => setGrafica(null)} /> : null}
    </>
  );
}

function GraficaAbierta(props: { row: ListLine; radar: RadarItem[]; bundle: Bundle; today: string; onClose: () => void }) {
  const item = radarDeListado(props.radar, props.row.company?.id ?? null, props.row.ticker);
  const spot = precioDeListado(props.bundle, props.row.company, item, props.today).price;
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
    listingCurrency: props.row.company?.currency ?? props.row.currency,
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

function PerCell(props: { lectura: PerLectura; actual?: boolean }) {
  const meta = props.actual ? etiquetaPerActual(props.lectura) : etiquetaBaseBpa(props.lectura.base);
  if (props.lectura.negativeEps) {
    return (
      <span className="per-cell">
        <span className="per-neg" title={meta ? "BPA negativo · " + meta : "BPA negativo"} aria-label="BPA negativo">—</span>
        {props.actual && meta ? <small className="per-meta">{meta}</small> : null}
      </span>
    );
  }
  if (props.lectura.value === null) return null;
  const when = props.lectura.asOf ? " · " + fecha(props.lectura.asOf) : "";
  const low = perBajo(props.lectura.value);
  return (
    <span className="per-cell">
      <span className={low ? "per-low" : undefined} title={[props.lectura.note ?? "PER", meta, when.replace(/^ · /, "")].filter(Boolean).join(" · ")}>{fmt(props.lectura.value, 1)}</span>
      {props.actual && meta ? <small className="per-meta">{meta}</small> : null}
    </span>
  );
}

function MarcaOro(props: { pct: string }) {
  const label = "Mixto a 1 año " + props.pct + " sobre el precio";
  return (
    <span className="marca-oro" title={label} aria-label={label}>{props.pct}</span>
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

  const miercoles = (bloque: number): string => {
    const hoy = new Date();
    hoy.setHours(12, 0, 0, 0);
    const fechaBloque = new Date(hoy);
    fechaBloque.setDate(hoy.getDate() + ((3 - hoy.getDay() + 7) % 7) + bloque * 7);
    const texto = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "short", year: "numeric" }).format(fechaBloque);
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  };

  return (
    <div className="cola">
      <p className="stamp">Cada semana: 4 empresas nuevas y 2 actualizaciones de resultados. Si no hay actualizaciones, 5 empresas. 👤 Alberto · 💼 Warren.</p>
      {missing ? <p style={{ color: INK3 }}>La cola se guarda al aplicar supabase/migrations/20261205180000_warren_queue_added_by.sql.</p> : null}
      <div className="cola-add">
        <input aria-label="Ticker para analizar" value={ticker} placeholder="Ticker" onChange={(event) => setTicker(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void add(); }} />
        <button type="button" onClick={() => void add()}>Añadir</button>
      </div>
      <ol>
        {queue.map((row, index) => (
          <Fragment key={row.id}>
          {index % 4 === 0 ? <li key={"fecha-" + index} className="cola-fecha">{miercoles(index / 4)}</li> : null}
          <li
            key={row.id}
            className={index < 4 ? "proxima" : ""}
            draggable
            onDragStart={() => setDrag(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => { if (drag !== null) void reorder(drag, index); setDrag(null); }}
          >
            <span className="cola-num">{index + 1}</span>
            <span className="cola-who" title={row.added_by === "warren" ? "Añadida por Warren" : "Añadida por Alberto"} aria-label={row.added_by === "warren" ? "Añadida por Warren" : "Añadida por Alberto"}>{row.added_by === "warren" ? "💼" : "👤"}</span>
            <b className="cola-ticker">{row.ticker}</b>
            <button type="button" className="cola-move" aria-label={"Subir " + row.ticker} disabled={index === 0} onClick={() => void reorder(index, index - 1)}>↑</button>
            <button type="button" className="cola-move" aria-label={"Bajar " + row.ticker} disabled={index === queue.length - 1} onClick={() => void reorder(index, index + 1)}>↓</button>
            <button type="button" className="cola-quitar" onClick={() => void removeAnalysisQueue(row.id).then(() => pull())}>Quitar</button>
          </li>
          </Fragment>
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
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const link = readHighlightLink();
    const doc = link.doc || "";
    const ticker = doc.startsWith("informe:") ? doc.slice("informe:".length) : "";
    const found = ticker ? props.reports.find((row) => row.ticker === ticker) : null;
    if (found) setOpen(found);
    else if (link.highlightId) {
      void getHighlight(link.highlightId).then((loaded) => {
        if (!loaded.row || loaded.row.app_id !== "warren") return;
        const id = loaded.row.document_id.startsWith("informe:") ? loaded.row.document_id.slice("informe:".length) : "";
        const row = props.reports.find((item) => item.ticker === id);
        if (row) setOpen(row);
        else if (id) setMissing(true);
      });
    } else if (ticker) setMissing(true);
  }, [props.reports]);
  if (props.reports.length === 0) return <p style={{ color: INK3 }}>No hay informes guardados.</p>;
  return (
    <>
      <MissingDocumentNotice show={missing} />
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
