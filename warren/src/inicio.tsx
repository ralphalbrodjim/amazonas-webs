import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { euroSigno } from "./cartera-chart"; import { CalendarioResultados } from "./calendario-resultados";
import { bottomCagrInicio, cagrTone, earningsOf, isInformeSemanal, rankingOroInicio, topCagrInicio, variacionDia, type FilaCagrInicio, type FilaOroInicio, type Resultado } from "./detalle-model";
import { fechaActualizado, fechaResultadoCorta, pct, precioObjetivo } from "./format";
import { cifrasDeListado, resultadoDeListado, ultimoResultadoDeListado } from "./listado-metricas";
import { priceReturn, totalesFuente, type CarteraFuente } from "./math";
import { arranqueObjetivo, BOLSA_TEORICA_DIC_2026, LIQUIDO_BANCO, LIQUIDO_IBKR, LIQUIDO_PATRIMONIO, LIQUIDO_TEORICO_PATRIMONIO, TEORICO_DIC_2026, objetivoPatrimonioMensual, rentabilidadSobreCapital, variacionPatrimonioHoy, variacionRespectoObjetivo, type FotoObjetivo, type MesPatrimonio } from "./objetivo";
import { filasCartera, valorActual } from "./objetivo-ui";
import { latestPriceUpdate } from "./stale";
import { isEconomyNews, newsDay, newsOriginLabel, revistaNews } from "./news";
import { companyView } from "./view";
import { polvoronAvatar } from "./polvoronAvatar";
import { logoEmpresa, podiumPolvoron, type FilaPodium } from "./podium";
import { lineaDelDia } from "./linea-dia";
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

function IconClasificacion() {
  return <Glyph><path {...stroke} d="M7 4h10v4a5 5 0 0 1-10 0Z" /><path {...stroke} d="M7 5H4.5a2.5 2.5 0 0 0 2.6 4.4M17 5h2.5a2.5 2.5 0 0 1-2.6 4.4M12 13v3M8.5 20h7M10 16h4l.7 4H9.3Z" /></Glyph>;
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

function PolvoronDia(props: { kind: string }) {
  const feliz = props.kind === "up";
  const triste = props.kind === "down";
  const titulo = feliz ? "Polvorón feliz tirando dinero" : triste ? "Polvorón triste perdiendo dinero" : "Polvorón esperando";
  return (
    <span className={"polv-dia " + props.kind} role="img" aria-label={titulo} title={titulo}>
      <img className="polv-avatar" src={polvoronAvatar} alt="" aria-hidden="true" />
      <svg className="polv-overlay" viewBox="0 0 76 58" aria-hidden="true" focusable="false">
        {feliz ? (
          <>
            <g className="polv-billete b1"><rect x="2" y="8" width="17" height="10" rx="2" fill="#22C55E" stroke="#0d1933" strokeWidth="1.2" transform="rotate(-18 10 13)" /><text x="10.5" y="16.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#ecfdf5">€</text></g>
            <g className="polv-billete b2"><rect x="57" y="6" width="17" height="10" rx="2" fill="#16A34A" stroke="#0d1933" strokeWidth="1.2" transform="rotate(16 65 11)" /><text x="65.5" y="14.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#ecfdf5">€</text></g>
            <g className="polv-billete b3"><circle cx="15" cy="26" r="5.5" fill="#FACC15" stroke="#0d1933" strokeWidth="1.2" /><text x="15" y="29.5" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#713f12">€</text></g>
            <g className="polv-billete b4"><circle cx="62" cy="25" r="5.5" fill="#FDE047" stroke="#0d1933" strokeWidth="1.2" /><text x="62" y="28.5" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#713f12">€</text></g>
          </>
        ) : null}
        {triste ? (
          <>
            <g className="polv-cae c1"><rect x="3" y="30" width="16" height="9.5" rx="2" fill="#65A30D" stroke="#0d1933" strokeWidth="1.2" transform="rotate(24 11 35)" opacity="0.85" /><text x="11" y="38" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#ecfccb">€</text></g>
            <g className="polv-cae c2"><circle cx="64" cy="34" r="5.2" fill="#EAB308" stroke="#0d1933" strokeWidth="1.2" opacity="0.85" /><text x="64" y="37.5" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#713f12">€</text></g>
            <path className="polv-flecha" d="M66 14 v10 M61.5 20 L66 25 L70.5 20" fill="none" stroke="#FF5570" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <path className="polv-lagrima" d="M29 30 q-2.6 4 0 5.6 q2.6 -1.6 0 -5.6" fill="#38BDF8" stroke="#0369A1" strokeWidth="0.8" />
          </>
        ) : null}
      </svg>
    </span>
  );
}


const FRASES: { texto: string; autor: string }[] = [
  { texto: "El precio es lo que pagas; el valor es lo que obtienes.", autor: "Warren Buffett" },
  { texto: "Sé temeroso cuando otros son codiciosos y codicioso cuando otros son temerosos.", autor: "Warren Buffett" },
  { texto: "El mercado transfiere dinero del impaciente al paciente.", autor: "Warren Buffett" },
  { texto: "Invierte en ti mismo: es la inversión con mejor interés.", autor: "Warren Buffett" },
  { texto: "Todo lo que quiero saber es dónde voy a morir, para no ir nunca allí.", autor: "Charlie Munger" },
  { texto: "La gran lección de la vida es saber qué evitar.", autor: "Charlie Munger" },
  { texto: "Compra empresas maravillosas a precios justos, no empresas justas a precios maravillosos.", autor: "Warren Buffett" },
  { texto: "El riesgo viene de no saber lo que estás haciendo.", autor: "Warren Buffett" },
  { texto: "La paciencia es la virtud del inversor.", autor: "Peter Lynch" },
  { texto: "Conoce lo que tienes y por qué lo tienes.", autor: "Peter Lynch" },
];

function useRevista(news: NewsItem[] | undefined, today: string) {
  // Empresas + economía de periódicos/internet, intercaladas.
  const items = revistaNews(news ?? [], 10, today);
  const ultimaId = items[0] ? String(items[0].id) : null;
  const [vistaId, setVistaId] = useState<string | null>(() => {
    try { return localStorage.getItem("warren-revista-vista"); } catch { return null; }
  });
  const [abierta, setAbierta] = useState(false);
  useEffect(() => {
    try { setVistaId(localStorage.getItem("warren-revista-vista")); } catch { /* sin almacenamiento */ }
  }, []);
  const hayNuevas = ultimaId !== null && vistaId !== ultimaId;
  const marcarVistas = () => {
    if (!ultimaId) return;
    try { localStorage.setItem("warren-revista-vista", ultimaId); } catch { /* sin almacenamiento */ }
    setVistaId(ultimaId);
  };
  const dia = Math.floor(new Date(today + "T12:00:00").getTime() / 86400000);
  const frase = FRASES[((dia % FRASES.length) + FRASES.length) % FRASES.length];
  return { items, hayNuevas, marcarVistas, frase, abierta, setAbierta };
}

type RevistaState = ReturnType<typeof useRevista>;

function PortadaRevista(props: { revista: RevistaState }) {
  const { hayNuevas, items, abierta, setAbierta } = props.revista;
  return (
    <button
      type="button"
      className={"home-revista-portada" + (hayNuevas ? " nueva" : "")}
      aria-expanded={abierta}
      aria-label={hayNuevas ? "Revista con noticias nuevas de tus empresas y economía, tocar para leer" : "Revista de tus empresas y economía, tocar para leer"}
      onClick={() => setAbierta(true)}
    >
      <span className="home-revista-portada-cab">REVISTA</span>
      <span className="home-revista-portada-ico" aria-hidden="true">🗞️</span>
      <span className="home-revista-portada-pie">{hayNuevas ? "¡Noticias!" : items.length ? "Al día" : "Sin noticias"}</span>
      {hayNuevas ? <span className="home-revista-portada-badge" aria-hidden="true">●</span> : null}
    </button>
  );
}

function PanelRevista(props: { revista: RevistaState }) {
  const { items, hayNuevas, marcarVistas, frase, abierta, setAbierta } = props.revista;
  if (!abierta) return null;
  return (
    <section className={"home-revista home-revista-pagina" + (hayNuevas ? " nueva" : "")} aria-label="Noticias de tus empresas y economía">
      <button type="button" className="home-revista-volver" onClick={() => setAbierta(false)}>← Volver</button>
      <header className="home-revista-head">
        <h2>🗞️ Noticias · empresas, economía y periódicos</h2>
        {hayNuevas ? <span className="home-revista-badge">● Sin leer</span> : <span className="home-revista-badge calma">Al día</span>}
      </header>
      <p className="home-revista-sub">Solo últimos 7 días: tus empresas y la economía de periódicos e internet, mezcladas.</p>
      {items.length === 0 ? (
        <p className="home-revista-vacia">No hay noticias de los últimos 7 días. En cuanto entre una de tus empresas o de economía de periódicos/internet, la revista junto a Polvorón se encenderá un poco.</p>
      ) : (
        <ul className="home-revista-list">
          {items.map((item) => (
            <li key={item.id}>
              <a href={item.url} target="_blank" rel="noopener noreferrer">
                <span className={"home-revista-ticker" + (isEconomyNews(item) ? " economia" : "")}>{isEconomyNews(item) ? "🌍 Economía" : item.ticker}</span>
                <span className="home-revista-titulo">{item.title}</span>
                {item.summary && item.summary.trim() && item.summary.trim() !== item.title.trim() ? <span className="home-revista-resumen">{item.summary}</span> : null}
                <span className="home-revista-meta">{item.source} · {newsOriginLabel(item)} · {newsDay(item).split("-").reverse().join("/")}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="home-revista-internet">
        <a href="https://news.google.com/search?q=econom%C3%ADa%20bolsa%20mercados&hl=es&gl=ES&ceid=ES:es" target="_blank" rel="noopener noreferrer">🌍 Economía en internet ↗</a>
        <a href={"https://news.google.com/search?q=" + encodeURIComponent([...new Set(items.filter((item) => !isEconomyNews(item) && item.ticker).map((item) => item.ticker as string))].slice(0, 8).join(" OR ") || "bolsa empresas") + "&hl=es&gl=ES&ceid=ES:es"} target="_blank" rel="noopener noreferrer">🏢 Mis empresas en internet ↗</a>
      </div>
      {hayNuevas ? <button type="button" className="home-revista-vistas" onClick={marcarVistas}>Ya las he visto ✓</button> : null}
      <blockquote className="home-revista-frase">
        «{frase.texto}» <cite>— {frase.autor}</cite>
      </blockquote>
      <button type="button" className="home-revista-volver abajo" onClick={() => setAbierta(false)}>← Volver</button>
    </section>
  );
}

function pctDia(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "día N/D";
  const flecha = Math.abs(value) < 0.0005 ? "■" : value > 0 ? "▲" : "▼";
  return flecha + " " + pctFino(mostrado(value)).replace(" %", "%") + " día";
}

function TickerEmpresas(props: { rows: { ticker: string; rent: number | null; dia: number | null }[] }) {
  if (props.rows.length === 0) return null;
  const cinta = [...props.rows, ...props.rows];
  return (
    <div className="home-ticker" aria-label="Rentabilidad acumulada y variación del día por empresa">
      <div className="home-ticker-track">
        {cinta.map((row, i) => (
          <span key={row.ticker + "-" + i} className={"home-ticker-item " + tono(row.dia)} style={{ animationDelay: (i % props.rows.length) * 0.18 + "s" }} aria-hidden={i >= props.rows.length}>
            <span className="home-ticker-rank">{(i % props.rows.length) + 1}º</span>
            <b>{row.ticker}</b>
            <span className={"home-ticker-pct " + tono(row.rent)}>{row.rent === null ? "N/D" : pctFino(mostrado(row.rent)).replace(" %", "%")}</span>
            <span className={"home-ticker-dia " + tono(row.dia)}>{pctDia(row.dia)}</span>
          </span>
        ))}
      </div>
    </div>
  );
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
            {rows.map((row, i) => (
              <li key={row.ticker}>
                <RankRow
                  name={row.name}
                  ticker={row.ticker}
                  objetivo={row.objetivo}
                  currency={row.currency}
                  resultado={row.resultado}
                  companyTicker={row.companyTicker}
                  onOpenEmpresa={props.onOpenEmpresa}
                  value={<span className={"home-rank-pct " + cagrTone(row.value) + (direccion === "mejores" && i < 3 ? " top3" : "")}>{pct(row.value)}</span>}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}


function LogoEmpresa(props: { ticker: string }) {
  const [fallo, setFallo] = useState(false);
  const logo = logoEmpresa(props.ticker);
  if (!logo || fallo) return <span className="home-podium-logo letras" aria-hidden="true">{props.ticker.slice(0, 2)}</span>;
  return (
    <span className="home-podium-logo" aria-hidden="true">
      <img src={logo} alt="" loading="lazy" onError={() => setFallo(true)} />
    </span>
  );
}

const MEDALLAS = ["🥇", "🥈", "🥉"];
const ORDEN_PODIUM = [1, 0, 2]; // en pantalla: 2º · 1º · 3º

function PodiumPolvoron(props: { rows: FilaPodium[]; fuente: CarteraFuente; onOpenEmpresa?: (ticker: string) => void }) {
  const [elegida, setElegida] = useState<string | null>(null);
  if (props.rows.length === 0) return null;
  const detalle = elegida ? props.rows.find((row) => row.ticker === elegida) ?? null : null;
  return (
    <section className="home-podium mini" aria-label="Pódium según los puntos de Polvorón">
      <header className="home-podium-head">
        <h2>🏆 Pódium</h2>
      </header>
      <div className="home-podium-escena">
        {ORDEN_PODIUM.map((pos) => {
          const row = props.rows[pos];
          if (!row) return <span key={pos} aria-hidden="true" />;
          const activa = detalle?.ticker === row.ticker;
          return (
            <button
              key={row.ticker}
              type="button"
              className={"home-podium-puesto p" + (pos + 1) + (activa ? " on" : "")}
              aria-pressed={activa}
              aria-label={"Puesto " + (pos + 1) + ": " + row.name + ", " + row.puntos + " puntos. Pinchar para ver nombre y CAGR"}
              onClick={() => setElegida(activa ? null : row.ticker)}
            >
              <span className="home-podium-medalla" aria-hidden="true">{MEDALLAS[pos]}</span>
              <LogoEmpresa ticker={row.ticker} />
              <b className="home-podium-ticker">{row.ticker}</b>
              <span className="home-podium-puntos">{row.puntos} pts</span>
              <span className="home-podium-base" aria-hidden="true">{pos + 1}</span>
            </button>
          );
        })}
      </div>
      {detalle ? (
        <div className="home-podium-detalle" aria-live="polite">
          <span className="home-podium-nombre">{detalle.name}</span>
          <span className="home-podium-cagr">CAGR 3 años <b className={tono(detalle.cagr3)}>{pct(detalle.cagr3)}</b></span>
          <span className="home-podium-cagr">CAGR 1 año <b className={tono(detalle.cagr1)}>{pct(detalle.cagr1)}</b></span>
          <span className="home-podium-fuente">{fuenteNombre(props.fuente)}</span>
          {detalle.companyTicker && props.onOpenEmpresa ? (
            <button type="button" className="home-podium-ficha" onClick={() => props.onOpenEmpresa?.(detalle.companyTicker!)}>Ficha →</button>
          ) : null}
        </div>
      ) : null}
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


const MESES_PATRIMONIO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function mesPatrimonioLabel(iso: string): string {
  const mes = Number(iso.slice(5, 7));
  return (MESES_PATRIMONIO[mes - 1] ?? "") + " " + iso.slice(0, 4);
}

/** Fecha de hoy en bonito: «sábado 26 dic 2026». */
function fechaHoyLabel(iso: string): string {
  const fecha = new Date(iso.slice(0, 10) + "T12:00:00Z");
  if (!Number.isFinite(fecha.getTime())) return iso.slice(0, 10);
  const texto = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", weekday: "long", day: "numeric", month: "short", year: "numeric" }).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Cerdo hucha que sustituye al título «Mi patrimonio». */
function CerdoHucha() {
  return (
    <svg className="home-patrimonio-cerdo-svg" viewBox="0 0 124 88" role="img" aria-label="Cerdo hucha">
      <defs>
        <linearGradient id="cerdo-cuerpo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FBCFE8" />
          <stop offset="55%" stopColor="#F9A8D4" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id="cerdo-moneda" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path d="M24 46c-8-2-11-10-6-15 4-4 10-1 9 4" fill="none" stroke="#DB2777" strokeWidth="4" strokeLinecap="round" />
      <rect x="40" y="68" width="10" height="13" rx="4" fill="#DB2777" />
      <rect x="76" y="68" width="10" height="13" rx="4" fill="#DB2777" />
      <ellipse cx="62" cy="52" rx="40" ry="25" fill="url(#cerdo-cuerpo)" stroke="#BE185D" strokeWidth="2.5" />
      <ellipse cx="50" cy="60" rx="22" ry="12" fill="#FCE7F3" opacity=".55" />
      <path d="M78 30l4-11 10 8c-4 4-9 5-14 3z" fill="#F472B6" stroke="#BE185D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M82 29l2-6 5 4c-2 2-4 3-7 2z" fill="#FBCFE8" />
      <ellipse cx="98" cy="54" rx="11" ry="9" fill="#FBCFE8" stroke="#BE185D" strokeWidth="2.5" />
      <circle cx="94.5" cy="54" r="1.8" fill="#9D174D" />
      <circle cx="101.5" cy="54" r="1.8" fill="#9D174D" />
      <circle cx="84" cy="45" r="3.2" fill="#500724" />
      <circle cx="85.2" cy="43.8" r="1.1" fill="#FFFFFF" />
      <ellipse cx="88" cy="58" rx="6" ry="3.6" fill="#F472B6" opacity=".65" />
      <rect x="46" y="27" width="26" height="5" rx="2.5" fill="#9D174D" transform="rotate(-4 59 29)" />
      <g className="home-patrimonio-moneda">
        <circle cx="59" cy="15" r="12" fill="url(#cerdo-moneda)" stroke="#B45309" strokeWidth="2.5" />
        <circle cx="59" cy="15" r="8.6" fill="none" stroke="#FDE68A" strokeWidth="1.6" />
        <text x="59" y="20" textAnchor="middle" fontSize="13" fontWeight="900" fill="#92400E">€</text>
      </g>
    </svg>
  );
}

function PanelPatrimonio(props: {
  abierto: boolean;
  onCerrar: () => void;
  actual: number | null;
  capital: number;
  beneficio: number | null;
  meses: MesPatrimonio[];
  today: string;
  inicio: { fecha: string; valor: number };
}) {
  const [teoricoVisible, setTeoricoVisible] = useState(false);
  const [realVisible, setRealVisible] = useState(false);
  if (!props.abierto) return null;
  const mesActual = props.meses.find((row) => row.iso.slice(0, 7) >= props.today.slice(0, 7)) ?? props.meses[props.meses.length - 1];
  const { realHoy, prorataHoy, variacionHoy, variacionHoyPct } = variacionPatrimonioHoy(props.actual, props.inicio, props.meses, props.today);
  const variacionClase = variacionHoy === null ? "" : variacionHoy > 0 ? " pos" : variacionHoy < 0 ? " neg" : "";
  // Variación por concepto: actual menos budget en bolsa y en líquido.
  const variacionBolsa = props.actual === null || prorataHoy === null ? null : props.actual - (prorataHoy.objetivo - LIQUIDO_TEORICO_PATRIMONIO);
  const variacionLiquido = LIQUIDO_PATRIMONIO - LIQUIDO_TEORICO_PATRIMONIO;
  const claseConcepto = (v: number | null) => v === null || v === 0 ? "" : v > 0 ? " concepto-pos" : " concepto-neg";
  const variacionBarra = realHoy === null || prorataHoy === null || prorataHoy.objetivo === 0 ? 0 : Math.max(0, Math.min(100, (realHoy / prorataHoy.objetivo) * 100));
  const antesDe2027 = props.meses.length > 0 && props.today.slice(0, 7) < props.meses[0].iso.slice(0, 7);
  // Diciembre de 2026 metido como fila de partida: bolsa de hoy (congelada en
  // 146.770 € al pasar a 2027) + 6.000 € líquidos en el real.
  const dic26Bolsa = antesDe2027 ? props.actual : 146770;
  const dic26Real = dic26Bolsa === null ? null : dic26Bolsa + LIQUIDO_PATRIMONIO;
  // Teórico de dic 2026 dictado por Alberto: bolsa 146.000 € + líquido 6.000 €.
  const dic26Dif = dic26Real === null ? null : dic26Real - TEORICO_DIC_2026;
  const dic26DifPct = dic26Dif === null ? null : (dic26Dif / TEORICO_DIC_2026) * 100;
  const dic26DifClase = dic26Dif === null ? "" : dic26Dif > 0 ? " pos" : dic26Dif < 0 ? " neg" : "";
  return (
    <section className="home-patrimonio home-patrimonio-pagina" aria-label="Mi patrimonio">
      <button type="button" className="home-revista-volver patrimonio-volver" onClick={props.onCerrar}>← Volver</button>
      <div className="home-patrimonio-top">
      <header className="home-patrimonio-head">
        <h2 className="home-patrimonio-cerdo"><CerdoHucha /><span className="home-sr-only">Mi patrimonio</span></h2>
        <span className="home-patrimonio-hoy">📅 Hoy · {fechaHoyLabel(props.today)}</span>
      </header>
      <div className={"home-patrimonio-variacion" + variacionClase} aria-label="Variación de hoy frente al objetivo prorrateado">
        <span className="home-patrimonio-variacion-label">Variación hoy</span>
        <b className="home-patrimonio-variacion-importe">{variacionHoy === null ? "—" : (variacionHoy > 0 ? "▲ " : variacionHoy < 0 ? "▼ " : "") + euroSigno(variacionHoy, true)}</b>
        <span className="home-patrimonio-variacion-pct">{variacionHoyPct === null ? "—" : pctFino(variacionHoyPct / 100)}</span>
        <span className="home-patrimonio-variacion-barra" aria-hidden="true"><i style={{ width: variacionBarra + "%" }} /></span>
        <small>{variacionHoy === null ? "Sin datos de hoy" : variacionHoy > 0 ? "Por delante del prorata 🎉" : variacionHoy < 0 ? "Por detrás del prorata" : "Justo en el prorata"}</small>
      </div>
      <small className="home-patrimonio-liquidez" aria-label={"Real: bolsa " + euroSigno(props.actual) + " más líquido " + euroSigno(LIQUIDO_PATRIMONIO) + " igual a total " + euroSigno(realHoy)}><span aria-hidden="true"><span className="home-patrimonio-linea-icono actual">📍</span> 📈 Bolsa <b>{euroSigno(props.actual)}</b> + 💧 Líquido <b>{euroSigno(LIQUIDO_PATRIMONIO)}</b> = Total <b>{euroSigno(realHoy)}</b></span></small>
      <small className="home-patrimonio-liquidez presupuesto" aria-label={"Presupuesto de hoy: bolsa " + euroSigno(prorataHoy === null ? null : prorataHoy.objetivo - LIQUIDO_TEORICO_PATRIMONIO) + " más líquido " + euroSigno(LIQUIDO_TEORICO_PATRIMONIO) + " igual a total " + euroSigno(prorataHoy?.objetivo ?? null)}><span aria-hidden="true"><span className="home-patrimonio-linea-icono budget">🎯</span> 📈 Bolsa <b>{euroSigno(prorataHoy === null ? null : prorataHoy.objetivo - LIQUIDO_TEORICO_PATRIMONIO)}</b> + 💧 Líquido <b>{euroSigno(LIQUIDO_TEORICO_PATRIMONIO)}</b> = Total <b>{euroSigno(prorataHoy?.objetivo ?? null)}</b></span></small>
      <small className={"home-patrimonio-liquidez variacion-linea" + variacionClase} aria-label={"Variación por concepto frente al presupuesto: bolsa " + (variacionBolsa === null ? "sin datos" : euroSigno(variacionBolsa, true)) + ", líquido " + euroSigno(variacionLiquido, true) + ", total " + (variacionHoy === null ? "sin datos" : euroSigno(variacionHoy, true))}><span aria-hidden="true"><span className="home-patrimonio-linea-icono variacion">📊</span> 📈 Bolsa <b className={claseConcepto(variacionBolsa).trim()}>{variacionBolsa === null ? "—" : euroSigno(variacionBolsa, true)}</b> + 💧 Líquido <b className={claseConcepto(variacionLiquido).trim()}>{euroSigno(variacionLiquido, true)}</b> = Total <b>{variacionHoy === null ? "—" : (variacionHoy > 0 ? "▲ " : variacionHoy < 0 ? "▼ " : "") + euroSigno(variacionHoy, true)}</b></span></small>
      </div>
      <div className="home-patrimonio-toolbar">
        <button type="button" className="home-patrimonio-toggle" onClick={() => setTeoricoVisible((v) => !v)} aria-expanded={teoricoVisible} aria-controls="patrimonio-tabla" title={teoricoVisible ? "Ocultar Bolsa y líquido teórico" : "Mostrar Bolsa y líquido teórico"}>
          <span aria-hidden="true">{teoricoVisible ? "−" : "+"}</span> Bolsa / Líq. teórica
        </button>
        <button type="button" className="home-patrimonio-toggle real" onClick={() => setRealVisible((v) => !v)} aria-expanded={realVisible} aria-controls="patrimonio-tabla" title={realVisible ? "Ocultar Bolsa, líquido banco e IBKR real" : "Mostrar Bolsa, líquido banco e IBKR real"}>
          <span aria-hidden="true">{realVisible ? "−" : "+"}</span> Bolsa / 💧 Banco / 💵 IBKR real
        </button>
      </div>
      <div className="home-patrimonio-scroll">
      <div id="patrimonio-tabla" className={"home-patrimonio-tabla" + (teoricoVisible ? "" : " teorico-oculto") + (realVisible ? "" : " real-oculto")} role="table" aria-label="Patrimonio 2027 mes a mes: teórico, real y diferencia">
        <div className="home-patrimonio-fila grupo" role="row">
          <span></span><span className="teorico">Teórico</span><span className="real">Real</span><span className="dif">Diferencia</span>
        </div>
        <div className="home-patrimonio-fila cab" role="row">
          <span>Mes</span>{teoricoVisible ? <><span>Bolsa</span><span>Líq.</span></> : null}<span>Teórico</span>{realVisible ? <><span>Bolsa</span><span>💧 Banco</span><span>💵 IBKR</span></> : null}<span>Real</span><span>Dif.</span><span>Dif. %</span>
        </div>
        <div role="row" className={"home-patrimonio-fila diciembre" + (antesDe2027 ? " actual" : "")}>
          <span>dic 2026</span>
          {teoricoVisible ? <><span>{euroSigno(BOLSA_TEORICA_DIC_2026)}</span><span>{euroSigno(LIQUIDO_TEORICO_PATRIMONIO)}</span></> : null}
          <b>{euroSigno(TEORICO_DIC_2026)}</b>
          {realVisible ? <><span>{euroSigno(dic26Bolsa)}</span><span>{euroSigno(LIQUIDO_BANCO)}</span><span>{euroSigno(LIQUIDO_IBKR)}</span></> : null}
          <b className="home-patrimonio-real">{euroSigno(dic26Real)}</b>
          <span className={"home-patrimonio-dif" + dic26DifClase}>{dic26Dif === null ? "—" : euroSigno(dic26Dif, true)}</span>
          <span className={"home-patrimonio-dif" + dic26DifClase}>{dic26DifPct === null ? "—" : pctFino(dic26DifPct / 100)}</span>
        </div>
        {props.meses.map((row) => {
          // Real en todos los meses: la realidad dictada manda; sin dictar, la cifra de hoy.
          const real = row.realBolsa ?? props.actual;
          const patrimonioReal = real === null ? null : real + row.liquido + row.aportacionRealAcumulada;
          const diferencia = patrimonioReal === null || row.objetivo === null ? row.diferencia : patrimonioReal - row.objetivo;
          const diferenciaPct = diferencia === null || row.objetivo === null || row.objetivo === 0 ? row.diferenciaPct : (diferencia / row.objetivo) * 100;
          const difClase = diferencia === null ? "" : diferencia > 0 ? " pos" : diferencia < 0 ? " neg" : "";
          return (
            <div key={row.iso} role="row" className={"home-patrimonio-fila" + (row.iso === mesActual?.iso && !antesDe2027 ? " actual" : "") + (row.iso.slice(5, 7) === "12" ? " diciembre" : "")}>
              <span>{mesPatrimonioLabel(row.iso)}</span>
              {teoricoVisible ? <><span>{euroSigno(row.bolsaMixta)}</span><span>{euroSigno(row.liquidoTeorico)}</span></> : null}
              <b>{euroSigno(row.objetivo)}</b>
              {realVisible ? <><span>{real === null ? "—" : euroSigno(real)}</span><span>{euroSigno(row.liquidoBanco)}</span><span>{euroSigno(row.liquidoIbkr)}</span></> : null}
              <b className="home-patrimonio-real">{patrimonioReal === null ? "—" : euroSigno(patrimonioReal)}</b>
              <span className={"home-patrimonio-dif" + difClase}>{diferencia === null ? "—" : euroSigno(diferencia, true)}</span>
              <span className={"home-patrimonio-dif" + difClase}>{diferenciaPct === null ? "—" : pctFino(diferenciaPct / 100)}</span>
            </div>
          );
        })}
      </div>
      </div>
      <p className="home-patrimonio-nota">La bolsa mixta sigue el plan desde el punto cero (23/12/2026 · 144.641 €) hasta su objetivo de Año 1. El ahorro previsto se suma tal cual entraría, sin revalorizarlo. El teórico de dic 2026 es bolsa 146.000 € + líquido 6.000 € = 152.000 €, y el teórico de cada mes suma esos 6.000 € líquidos. El real suma la bolsa + el líquido (banco + IBKR, hoy 6.200 € en total). Arriba, el objetivo de hoy va prorrateado por días entre el hito anterior y el siguiente (día 23 de cada mes), así que sube un poquito cada día. Cuando me digas la realidad de un mes —real de la bolsa, aportación y variación— te la meto en su fila.</p>
      <button type="button" className="home-revista-volver abajo patrimonio-volver" onClick={props.onCerrar}>← Volver</button>
    </section>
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
  { id: "clasificacion", label: "Clasificación", icon: IconClasificacion },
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
  const [refreshing, setRefreshing] = useState(false);
  const [patrimonioAbierto, setPatrimonioAbierto] = useState(false);
  const revista = useRevista(props.news, props.today);

  const filas = filasCartera(props.bundle, props.radar, props.today);
  const actual = valorActual(filas);
  const totales = totalesFuente(filas, fuente);
  const ancla = arranqueObjetivo(props.capital);
  const variacion = variacionRespectoObjetivo(actual, ancla, props.today, totales);
  const mesesPatrimonio = useMemo(() => objetivoPatrimonioMensual(ancla, totalesFuente(filas, "mixto")), [ancla.fecha, ancla.valor, filas]);
  // % junto a la casita: el del patrimonio (real frente a prorata de hoy),
  // la misma cifra que la banda «Variación hoy» dentro de Patrimonio.
  const patrimonioPct = variacionPatrimonioHoy(actual, ancla, mesesPatrimonio, props.today).variacionHoyPct;
  const patrimonioPctFrac = patrimonioPct === null ? null : patrimonioPct / 100;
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
  const podium = useMemo(() => podiumPolvoron(cifras), [cifras]);
  const tickerRows = useMemo(() => props.bundle.companies
    .filter((company) => company.in_portfolio && !isInformeSemanal(company))
    .map((company) => ({ ticker: company.ticker, name: company.name, rent: companyView(props.bundle, company.id, "warren", props.today).rentHoy, dia: variacionDia(props.bundle.quotes.filter((quote) => quote.company_id === company.id), props.today) }))
    .sort((a, b) => (b.rent ?? -Infinity) - (a.rent ?? -Infinity)), [props.bundle, props.today]);
  const proximoResultado = useMemo(() => calendario
    .filter((row) => row.resultado !== null && row.resultado.iso >= props.today)
    .sort((a, b) => (a.resultado?.iso ?? "").localeCompare(b.resultado?.iso ?? ""))
    .map((row) => ({ ticker: row.ticker, iso: row.resultado?.iso ?? props.today }))[0] ?? null,
  [calendario, props.today]);
  const lineaHoy = lineaDelDia({
    rows: tickerRows,
    hayNoticiasSinLeer: revista.hayNuevas,
    proximoResultado,
    vsPlan: patrimonioPctFrac,
    today: props.today,
  });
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
      <div className={"home-group" + (items.length > 3 ? " cuatro" : "")}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" className={"home-btn " + item.id} aria-label={item.label} title={item.label} onClick={() => props.onOpen(item.id)}>
              <Icon />
              <span>{item.id === "clasificacion" ? "Clasif." : item.label}</span>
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
        <p className="home-linea-dia" aria-label="Lo importante de hoy en una línea">{lineaHoy}</p>
        <section className="home-card" aria-label="Cartera">
          <div className="home-card-inner">
            <div className="home-b1">
              <div className="home-ring-col">
                <button type="button" className="home-patrimonio-btn" onClick={() => setPatrimonioAbierto(true)} aria-label={"Ver mi patrimonio, variación " + pctFino(mostrado(patrimonioPctFrac))}>
                  <svg className="home-patrimonio-casa" viewBox="0 0 64 56" aria-hidden="true" focusable="false">
                    <defs>
                      <linearGradient id="casa-tejado" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FDE68A" /><stop offset=".55" stopColor="#F59E0B" /><stop offset="1" stopColor="#B45309" /></linearGradient>
                      <linearGradient id="casa-pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF7E0" /><stop offset="1" stopColor="#F3D9A4" /></linearGradient>
                      <linearGradient id="casa-cristal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#BAE6FD" /><stop offset=".5" stopColor="#38BDF8" /><stop offset="1" stopColor="#0369A1" /></linearGradient>
                      <linearGradient id="casa-puerta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#92400E" /><stop offset="1" stopColor="#451A03" /></linearGradient>
                    </defs>
                    <ellipse cx="32" cy="51" rx="24" ry="3.4" fill="rgba(0,0,0,.45)" />
                    <path d="M14 27v20a3 3 0 0 0 3 3h30a3 3 0 0 0 3-3V27L32 15Z" fill="url(#casa-pared)" />
                    <path d="M32 4 58 27a2.6 2.6 0 0 1-1.7 4.6H51L32 15 13 31.6H7.7A2.6 2.6 0 0 1 6 27Z" fill="url(#casa-tejado)" />
                    <path d="M32 4 58 27a2.6 2.6 0 0 1-1.7 4.6H51L32 15Z" fill="rgba(255,255,255,.22)" />
                    <rect x="43" y="10" width="6" height="11" rx="1.6" fill="#B45309" />
                    <rect x="42" y="8" width="8" height="3.4" rx="1.7" fill="#92400E" />
                    <circle cx="32" cy="24" r="4.6" fill="url(#casa-cristal)" stroke="#FFF7E0" strokeWidth="1.8" />
                    <path d="M29.6 21.4a3.4 3.4 0 0 1 2-1.6" fill="none" stroke="#E0F2FE" strokeWidth="1.4" strokeLinecap="round" />
                    <rect x="17.5" y="33" width="9" height="10" rx="2" fill="url(#casa-cristal)" stroke="#FFF7E0" strokeWidth="1.6" />
                    <path d="M22 33v10M17.5 38h9" stroke="#E0F2FE" strokeWidth="1.1" />
                    <path d="M38 50V37a4.5 4.5 0 0 1 9 0v13Z" fill="url(#casa-puerta)" stroke="#FFF7E0" strokeWidth="1.6" />
                    <circle cx="44.6" cy="43.6" r="1.25" fill="#FDE68A" />
                    <path d="M8 50h48" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" opacity=".85" />
                    <path d="M11 47.5c1.6-2.4 3.4-2.4 5 0M48 47.5c1.6-2.4 3.4-2.4 5 0" fill="none" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  <span className={"home-patrimonio-pct " + tono(patrimonioPctFrac)} aria-hidden="true">{pctFino(mostrado(patrimonioPctFrac))}</span>
                </button>
                <Ring value={variacion.desvio} />
              </div>
              <div className={"home-var " + tono(variacion.euros, true)}><span className="home-var-num">{euroSigno(mostrado(variacion.euros, true), true)}</span><div className="home-polv-revista"><PolvoronDia kind={tono(variacion.euros, true)} /><PortadaRevista revista={revista} /></div></div>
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
              <PodiumPolvoron rows={podium} fuente={fuente} onOpenEmpresa={props.onOpenEmpresa} />
              </div>
            </div>
            <TickerEmpresas rows={tickerRows} />
            <PanelRevista revista={revista} />
            <PanelPatrimonio abierto={patrimonioAbierto} onCerrar={() => setPatrimonioAbierto(false)} actual={actual} capital={props.capital} beneficio={beneficio} meses={mesesPatrimonio} today={props.today} inicio={ancla} />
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
