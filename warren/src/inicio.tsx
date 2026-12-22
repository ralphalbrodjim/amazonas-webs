import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { euroSigno } from "./cartera-chart"; import { CalendarioResultados } from "./calendario-resultados";
import { loadObjetivoHistory } from "./db";
import { bottomCagrInicio, cagrTone, earningsOf, rankingOroInicio, topCagrInicio, type FilaCagrInicio, type FilaOroInicio, type Resultado } from "./detalle-model";
import { fechaActualizado, fechaResultadoCorta, pct, precioObjetivo } from "./format";
import { cifrasDeListado, resultadoDeListado, ultimoResultadoDeListado } from "./listado-metricas";
import { priceReturn, totalesFuente, type CarteraFuente } from "./math";
import { arranqueObjetivo, rentabilidadSobreCapital, variacionRespectoObjetivo, type FotoObjetivo } from "./objetivo";
import { filasCartera, valorActual } from "./objetivo-ui";
import { latestPriceUpdate } from "./stale";
import type { Bundle, NewsItem, RadarItem, SyncRun } from "./types";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function Glyph(props: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {props.children}
    </svg>
  );
}

function IconDetalle() {
  return <Glyph><circle {...stroke} cx="10.5" cy="10.5" r="5.4" /><path {...stroke} d="M14.8 14.8 L20 20" /></Glyph>;
}

function IconResumen() {
  return <Glyph><rect {...stroke} x="5" y="3.2" width="14" height="17.6" rx="2" /><path {...stroke} d="M8.2 8.2h7.6M8.2 12h7.6M8.2 15.8h4.8" /></Glyph>;
}

function IconCartera() {
  return <Glyph><rect x="3.4" y="13.2" width="4.2" height="6.6" rx="1" fill="currentColor" /><rect x="9.9" y="8.2" width="4.2" height="11.6" rx="1" fill="currentColor" /><rect x="16.4" y="4.2" width="4.2" height="15.6" rx="1" fill="currentColor" /></Glyph>;
}

function IconObjetivo() {
  return <Glyph><circle {...stroke} cx="11" cy="13" r="6" /><circle {...stroke} cx="11" cy="13" r="2.3" /><path {...stroke} d="M14.6 9.4 L20.2 3.8M16.6 3.8h3.6V7.4" /></Glyph>;
}

function IconRealizadas() {
  return <Glyph><rect {...stroke} x="4.2" y="3.2" width="15.6" height="17.6" rx="2" /><path {...stroke} d="M7.6 9.1l1.5 1.5 2.6-2.7M7.6 14.6l1.5 1.5 2.6-2.7M13.6 9.2h3.4M13.6 14.8h3.4" /></Glyph>;
}

function IconInformes() {
  return <Glyph><rect x="3.2" y="12" width="3.5" height="7.6" rx="0.8" fill="currentColor" /><rect x="8.6" y="7.2" width="3.5" height="12.4" rx="0.8" fill="currentColor" /><rect x="14" y="9.4" width="3.5" height="10.2" rx="0.8" fill="currentColor" /><rect x="19.2" y="4.4" width="1.6" height="15.2" rx="0.6" fill="currentColor" /></Glyph>;
}

function IconCapas() {
  return <Glyph><path {...stroke} d="M12 4.2 L20 8.2 L12 12.2 L4 8.2 Z" /><path {...stroke} d="M4 12 L12 16 L20 12" /><path {...stroke} d="M4 15.4 L12 19.4 L20 15.4" /></Glyph>;
}

function IconBarras() {
  return <Glyph><path {...stroke} d="M5 16.5 V10M10 16.5 V7M15 16.5 V12M19 16.5 V5" /></Glyph>;
}

function tono(value: number | null, euros = false): string {
  if (value === null) return "flat";
  if (Math.abs(value) < (euros ? 0.5 : 0.0005)) return "flat";
  return value > 0 ? "up" : "down";
}

function mostrado(value: number | null, euros = false): number | null {
  if (value === null) return null;
  return tono(value, euros) === "flat" ? 0 : value;
}

function pctFino(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/D";
  const text = (value * 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (value > 0 ? "+" : "") + text + " %";
}

function Pill(props: { value: number | null }) {
  const kind = tono(props.value);
  return <span className={"home-pill " + kind}>{pct(mostrado(props.value))}</span>;
}

function fuenteNombre(fuente: CarteraFuente): string {
  return fuente === "tikr" ? "TIKR" : fuente === "warren" ? "Warren" : "Mixto";
}

function RankCols() {
  return (
    <div className="home-rank-cols" aria-hidden="true">
      <span>Empresa</span>
      <span>Obj.</span>
      <span>Res.</span>
      <span>%</span>
    </div>
  );
}

function ResultadoMini(props: { value: Resultado | null }) {
  const text = fechaResultadoCorta(props.value?.iso ?? null);
  if (!props.value) return <span className="home-rank-res nd">{text}</span>;
  const kind = props.value.kind === "known" ? "ok" : "est";
  const title = props.value.kind === "known" ? "Fecha confirmada" : "Estimada: última fecha de resultados más 90 días";
  return <span className={"home-rank-res " + kind} title={title}>{text}</span>;
}

function RankRow(props: {
  name: string;
  ticker: string;
  objetivo: number | null;
  currency: string | null;
  resultado: Resultado | null;
  value: ReactNode;
  companyTicker: string | null;
  onOpenEmpresa?: (ticker: string) => void;
}) {
  const objetivo = precioObjetivo(props.objetivo, props.currency);
  const body = (
    <>
      <span className="home-rank-who">
        <span className="home-rank-name" title={props.ticker}>{props.name}</span>
        <span className="home-rank-sub">
          <span className="home-rank-obj-inline">{objetivo}</span>
          <span aria-hidden="true"> · </span>
          <ResultadoMini value={props.resultado} />
        </span>
      </span>
      <span className="home-rank-obj">{objetivo}</span>
      <ResultadoMini value={props.resultado} />
      {props.value}
    </>
  );
  if (props.companyTicker && props.onOpenEmpresa) {
    return (
      <button type="button" className="home-rank-row" onClick={() => props.onOpenEmpresa?.(props.companyTicker!)}>
        {body}
      </button>
    );
  }
  return <div className="home-rank-row">{body}</div>;
}

function RankCagr(props: {
  title: string;
  tone: "cagr3" | "cagr1";
  fuente: CarteraFuente;
  mejores: FilaCagrInicio[];
  peores: FilaCagrInicio[];
  direccion: "mejores" | "peores";
  onOpenEmpresa?: (ticker: string) => void;
}) {
  const direccion = props.direccion;
  const rows = direccion === "mejores" ? props.mejores : props.peores;
  return (
    <section className={"home-rank home-rank-" + props.tone} aria-label={props.title}>
      <header className="home-rank-head">
        <h2>{props.title}</h2>
        <span className="home-rank-src">{fuenteNombre(props.fuente)}</span>
      </header>
      <p className="home-rank-direccion">{direccion === "mejores" ? "▲ 5 mejores" : "▼ 5 peores"}</p>
      {rows.length === 0 ? <p className="home-rank-empty">Ninguna ahora mismo</p> : (
        <>
          <RankCols />
          <ol className="home-rank-list">
            {rows.map((row) => (
              <li key={row.ticker}>
                <RankRow
                  name={row.name}
                  ticker={row.ticker}
                  objetivo={row.objetivo}
                  currency={row.currency}
                  resultado={row.resultado}
                  companyTicker={row.companyTicker}
                  onOpenEmpresa={props.onOpenEmpresa}
                  value={<span className={"home-rank-pct " + cagrTone(row.value)}>{pct(row.value)}</span>}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function RankOro(props: { rows: FilaOroInicio[]; onOpenEmpresa?: (ticker: string) => void }) {
  return (
    <section className="home-rank home-rank-oro" aria-label="Potencial ≥ 30 % (Mixto 1A)">
      <header className="home-rank-head">
        <h2>Potencial ≥ 30 % (Mixto 1A)</h2>
      </header>
      {props.rows.length === 0 ? <p className="home-rank-empty">Ninguna ahora mismo</p> : (
        <>
          <RankCols />
          <ol className="home-rank-list">
            {props.rows.map((row) => (
              <li key={row.ticker}>
                <RankRow
                  name={row.name}
                  ticker={row.ticker}
                  objetivo={row.objetivo}
                  currency={row.currency}
                  resultado={row.resultado}
                  companyTicker={row.companyTicker}
                  onOpenEmpresa={props.onOpenEmpresa}
                  value={<span className="marca-oro" title={"Mixto a 1 año " + row.etiqueta + " sobre el precio"}>{row.etiqueta}</span>}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function Ring(props: { value: number | null }) {
  const kind = props.value === null ? "nd" : tono(props.value);
  const text = pctFino(mostrado(props.value));
  const r = 40;
  const c = 2 * Math.PI * r;
  const gap = c * 0.1;
  const neg = kind === "down";
  const hue = neg ? ["#FF5570", "#FF8AA0", "#FFD0D8"] : kind === "nd" ? ["#607D9F", "#8FB0D4", "#A4BBDD"] : ["#00A876", "#3DDC97", "#C8FFD8"];
  return (
    <div className={"home-ring " + kind} role="img" aria-label={"Variación respecto al objetivo " + text}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="home-ring-stroke" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={hue[0]} />
            <stop offset="58%" stopColor={hue[1]} />
            <stop offset="100%" stopColor={hue[2]} />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="36.8" fill="#071525" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="url(#home-ring-stroke)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${c - gap} ${gap}`} strokeDashoffset={c * 0.18} />
      </svg>
      <b>{text}</b>
    </div>
  );
}

export function InicioHeader(props: { onExit: () => void }) {
  return (
    <header className="home-top">
      <div className="home-brand">
        <div className="home-logo" aria-hidden="true">W</div>
        <span className="home-word">Investment Intelligence</span>
      </div>
      <button type="button" className="home-salir" onClick={props.onExit}>Salir</button>
    </header>
  );
}

const MENU: { id: string; label: string; icon: () => ReactNode }[] = [
  { id: "detalle", label: "Detalle", icon: IconDetalle },
  { id: "resumen", label: "Resumen", icon: IconResumen },
  { id: "cartera", label: "Mi Cartera", icon: IconCartera },
  { id: "objetivo", label: "Objetivo", icon: IconObjetivo },
  { id: "realizadas", label: "Realizadas", icon: IconRealizadas },
  { id: "informes", label: "Informes", icon: IconInformes },
];

export function Inicio(props: {
  bundle: Bundle;
  radar: RadarItem[];
  news?: NewsItem[];
  today: string;
  capital: number;
  runs: SyncRun[];
  booting: boolean;
  history?: FotoObjetivo[];
  onReload: () => Promise<void>;
  onOpen: (id: string) => void;
  onOpenEmpresa?: (ticker: string) => void;
}) {
  const [fuente, setFuente] = useState<CarteraFuente>("mixto");
  const [direccion, setDireccion] = useState<"mejores" | "peores">("mejores");
  const [historial, setHistorial] = useState<FotoObjetivo[] | null>(props.history ?? null);
  const [refreshing, setRefreshing] = useState(false);
  const controlado = props.history !== undefined;

  useEffect(() => {
    if (controlado) {
      setHistorial(props.history ?? []);
      return;
    }
    let stop = false;
    void loadObjetivoHistory().then((loaded) => {
      if (!stop) setHistorial(loaded.rows);
    });
    return () => { stop = true; };
  }, [controlado, props.history, props.bundle, props.radar, props.today]);

  const filas = filasCartera(props.bundle, props.radar, props.today);
  const actual = valorActual(filas);
  const totales = totalesFuente(filas, fuente);
  const ancla = historial === null ? null : arranqueObjetivo(historial, props.today, actual, props.capital);
  const variacion = ancla === null
    ? { desvio: null, euros: null, objetivoHoy: null }
    : variacionRespectoObjetivo(actual, ancla, props.today, totales);
  const upside = priceReturn(totales.v3, actual);
  const brecha = actual !== null && totales.v3 !== null ? totales.v3 - actual : null;
  const beneficio = actual === null ? null : actual - props.capital;
  const rent = rentabilidadSobreCapital(actual, props.capital);
  const stamp = fechaActualizado(latestPriceUpdate(props.runs, props.bundle.quotes)) ?? "N/D";
  const cifras = useMemo(() => cifrasDeListado(props.bundle, props.radar, props.today, fuente).map((row) => ({
    ...row,
    resultado: resultadoDeListado(props.bundle, props.news ?? [], row.company, row.ticker, props.today),
  })), [props.bundle, props.radar, props.today, fuente, props.news]);
  const calendario = useMemo(() => cifras.map((row) => {
    const earned = row.company ? earningsOf(props.bundle.earnings, row.company.id) : null;
    return {
      ticker: row.ticker,
      name: row.name,
      resultado: row.resultado,
      presento: ultimoResultadoDeListado(props.bundle, props.news ?? [], row.company, row.ticker, props.today),
      nextDate: earned?.next_date ?? null,
      certainty: earned?.certainty ?? null,
    };
  }), [cifras, props.bundle, props.news, props.today]);
  const top3 = useMemo(() => topCagrInicio(cifras, "cagr3"), [cifras]);
  const bottom3 = useMemo(() => bottomCagrInicio(cifras, "cagr3"), [cifras]);
  const top1 = useMemo(() => topCagrInicio(cifras, "cagr1"), [cifras]);
  const bottom1 = useMemo(() => bottomCagrInicio(cifras, "cagr1"), [cifras]);
  const oro = useMemo(() => rankingOroInicio(cifras.map((row) => ({
    ticker: row.ticker,
    name: row.name,
    objetivoMixto1a: row.mixto1,
    precio: row.price,
    company: row.company,
    currency: row.currency,
    resultado: row.resultado,
  }))), [cifras]);
  const left = MENU.slice(0, 3);
  const right = MENU.slice(3);

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try { await props.onReload(); }
    finally { setRefreshing(false); }
  }

  function grupo(items: typeof MENU) {
    return (
      <div className="home-group">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" className={"home-btn " + item.id} onClick={() => props.onOpen(item.id)}>
              <Icon />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const fuentes: { id: CarteraFuente; label: string; icon: ReactNode }[] = [
    { id: "mixto", label: "Mixto", icon: <IconCapas /> },
    { id: "warren", label: "Warren", icon: <span className="home-src-w">W</span> },
    { id: "tikr", label: "TIKR", icon: <IconBarras /> },
  ];

  return (
    <>
      <div className="home-slot">
        <nav className="home-menu" aria-label="Secciones">
          {grupo(left)}
          <span className="home-sep" aria-hidden="true" />
          {grupo(right)}
        </nav>
      </div>
      {props.booting ? <div className="boot-skel" aria-busy="true" aria-label="Cargando"><i /><i /><i /><i /><i /><i /></div> : (
        <div className="home-main">
        <section className="home-card" aria-label="Cartera">
          <div className="home-card-inner">
            <div className="home-b1">
              <Ring value={variacion.desvio} />
              <div className={"home-var " + tono(variacion.euros, true)}><span className="home-var-num">{euroSigno(mostrado(variacion.euros, true), true)}</span></div>
              <div className="home-sources-col">
              <div className="home-sources" role="group" aria-label="Fuente de valoración">
                {fuentes.map((item) => (
                  <button key={item.id} type="button" className={fuente === item.id ? "home-src on" : "home-src"} aria-pressed={fuente === item.id} onClick={() => setFuente(item.id)}>
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <div className="home-flechas-top" role="group" aria-label="5 mejores o 5 peores en CAGR 3 años y 1 año">
                <button type="button" className={direccion === "mejores" ? "home-rank-flecha arriba on" : "home-rank-flecha arriba"} aria-pressed={direccion === "mejores"} aria-label="5 mejores" title="5 mejores" onClick={() => setDireccion("mejores")}>▲</button>
                <button type="button" className={direccion === "peores" ? "home-rank-flecha abajo on" : "home-rank-flecha abajo"} aria-pressed={direccion === "peores"} aria-label="5 peores" title="5 peores" onClick={() => setDireccion("peores")}>▼</button>
              </div>
              </div>
            </div>
            <hr className="home-rule" />
            <div className="home-b2">
              <div>
                <div className="home-label">Valor actual</div>
                <div className="home-amt">{euroSigno(actual)}</div>
              </div>
              <div className={"home-mid " + tono(upside)}>
                <span className="home-arrow" aria-hidden="true">→</span>
                <span className="home-mid-stack">
                  <Pill value={upside} />
                  <span className={"home-gap " + tono(brecha, true)}>{euroSigno(brecha, true)}</span>
                </span>
              </div>
              <div className="home-right">
                <div className="home-label">Objetivo (3 años)</div>
                <div className="home-amt">{euroSigno(totales.v3)}</div>
              </div>
            </div>
            <hr className="home-rule" />
            <div className="home-b3">
              <div>
                <div className="home-label">Capital invertido</div>
                <div className="home-amt">{euroSigno(props.capital)}</div>
              </div>
              <span className="home-vdiv" aria-hidden="true" />
              <div>
                <div className="home-label">Beneficio</div>
                <div className="home-benefit">
                  <b className={"home-amt " + tono(beneficio, true)}>{euroSigno(mostrado(beneficio, true), true)}</b>
                  <Pill value={rent} />
                </div>
              </div>
            </div>
            <hr className="home-rule" />
            <div className="home-foot">
              <button type="button" className={refreshing ? "home-refresh spin" : "home-refresh"} aria-busy={refreshing} onClick={() => void refresh()}>
                <svg className="home-refresh-ico" viewBox="0 0 24 24" aria-hidden="true">
                  <path {...stroke} d="M20 12a8 8 0 1 1-2.2-5.5" />
                  <path {...stroke} d="M20 4.5V9h-4.5" />
                </svg>
                <span>Actualizado: {stamp}</span>
              </button>
            </div>
          </div>
        </section>
        <div className="home-ranks">
          <RankCagr title="Top 5 · CAGR 3 años" tone="cagr3" fuente={fuente} mejores={top3} peores={bottom3} direccion={direccion} onOpenEmpresa={props.onOpenEmpresa} />
          <RankCagr title="Top 5 · CAGR 1 año" tone="cagr1" fuente={fuente} mejores={top1} peores={bottom1} direccion={direccion} onOpenEmpresa={props.onOpenEmpresa} />
          <CalendarioResultados rows={calendario} today={props.today} onOpenEmpresa={props.onOpenEmpresa} />
        </div>
        </div>
      )}
    </>
  );
}
