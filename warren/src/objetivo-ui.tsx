import { Fragment, useEffect, useState } from "react";
import { euroSigno } from "./cartera-chart";
import { loadObjetivoHistory } from "./db";
import { isInformeSemanal } from "./detalle-model";
import { euroKSigno, fecha, fechaCorta, pct, pct2, pctEntero } from "./format";
import { totalesFuente, type FilaValor, type TotalesHorizonte } from "./math";
import { arranqueObjetivo, construirFoto, desvioDeFila, desvioObjetivo, filasParaHistorico, gananciaObjetivo, objetivoEnFecha, pctDelObjetivo, pctTotalObjetivo, rentabilidadSobreCapital, tramosObjetivo, variacionRespectoObjetivo, type FotoObjetivo, type FuenteId } from "./objetivo";
import type { Bundle, RadarItem } from "./types";
import { companyView } from "./view";

const FUENTES: { id: FuenteId; label: string; color: string; soft: string; wash: string }[] = [
  { id: "mixto", label: "Mixto", color: "#FFE14A", soft: "rgba(255,225,74,0.22)", wash: "rgba(255,225,74,0.28)" },
  { id: "tikr", label: "TIKR", color: "#56D3EC", soft: "rgba(86,211,236,0.22)", wash: "rgba(86,211,236,0.28)" },
  { id: "warren", label: "Warren", color: "#C084FC", soft: "rgba(192,132,252,0.22)", wash: "rgba(192,132,252,0.30)" },
];

export function filasCartera(bundle: Bundle, radar: RadarItem[], today: string): FilaValor[] {
  return bundle.companies.filter((company) => company.in_portfolio && !isInformeSemanal(company)).map((company) => {
    const view = companyView(bundle, company.id, "warren", today);
    const item = radar.find((row) => row.company_id === company.id) ?? radar.find((row) => row.ticker.toUpperCase() === company.ticker.toUpperCase());
    const units = view.priceCurrency === "EUR" ? null : view.fx?.units_per_eur ?? null;
    return {
      valueEur: view.valueEur,
      price: view.price,
      shares: view.shares,
      avg: view.avg,
      currency: view.priceCurrency,
      units,
      warren1: item?.target_1a ?? null,
      tikr1: item?.target_1a_tikr ?? null,
      warren3: item?.target_3a ?? null,
      tikr3: item?.target_3a_tikr ?? null,
    };
  });
}

export function valorActual(rows: FilaValor[]): number | null {
  const known = rows.map((row) => row.valueEur).filter((value): value is number => value !== null);
  return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0);
}

export function fotoDeFilas(today: string, rows: FilaValor[], capital: number): FotoObjetivo {
  return construirFoto(today, capital, valorActual(rows), totalesFuente(rows, "mixto"), totalesFuente(rows, "tikr"), totalesFuente(rows, "warren"));
}

function plusYears(iso: string, years: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]) + years, Number(match[2]) - 1, Number(match[3])));
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return date.getUTCFullYear() + "-" + month + "-" + day;
}

export function ObjetivoPantalla(props: {
  bundle: Bundle;
  radar: RadarItem[];
  today: string;
  actualizado: string | null;
  capital: number;
  onClose: () => void;
}) {
  const filas = filasCartera(props.bundle, props.radar, props.today);
  const actual = valorActual(filas);
  const capital = props.capital;
  const gain = actual === null ? null : actual - capital;
  const rent = rentabilidadSobreCapital(actual, capital);
  const [vista, setVista] = useState<"hoy" | "hist">("hoy");
  const [historial, setHistorial] = useState<FotoObjetivo[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    void loadObjetivoHistory().then((loaded) => {
      if (stop) return;
      setHistorial(loaded.rows);
      setAviso(loaded.missing ? "Falta la tabla de histórico." : loaded.error);
    });
    return () => { stop = true; };
  }, [props.today, props.bundle, props.radar]);
  const inicio = arranqueObjetivo(capital);
  const fechas = [1, 2, 3].map((year) => plusYears(inicio.fecha, year));
  if (vista === "hist") return <Historico rows={historial} aviso={aviso} capital={capital} onBack={() => setVista("hoy")} onClose={props.onClose} />;
  return (
    <div className="obj-modal" role="dialog" aria-modal="true" aria-label="Dashboard">
      <div className="obj-sheet">
      <div className="obj-top">
        <button type="button" className="grafica-cerrar" onClick={props.onClose} aria-label="Cerrar">×</button>
        <button type="button" className="obj-hist" onClick={() => setVista("hist")}>Histórico</button>
      </div>
      <header className="obj-head">
        <div>
          <h2>Dashboard</h2>
          <p>Actualizado {fecha(props.actualizado ?? props.today)}</p>
          <p>Base aportada: <b>{euroSigno(capital)}</b></p>
          <p className="obj-rent">Rentabilidad: <b className={rent !== null && rent < 0 ? "down" : "up"}>{rent === null ? "—" : pct(rent)}</b></p>
        </div>
        <div className="obj-pill">
          <span>Capital actual</span>
          <b>{actual === null ? "—" : euroSigno(actual)}</b>
        </div>
      </header>
      <section className="obj-resumen" aria-label="Resumen de las tres categorías">
        {FUENTES.map((fuente) => {
          const totales = totalesFuente(filas, fuente.id);
          const desvio = variacionRespectoObjetivo(actual, inicio, props.today, totales).desvio;
          const ano1 = gananciaObjetivo(inicio.valor, totales.v1);
          const total = pctTotalObjetivo(inicio.valor, totales.v3);
          const tono = desvio === null ? "" : Math.abs(desvio) < 0.0005 ? "flat" : desvio > 0 ? "up" : "down";
          return (
            <article key={fuente.id} style={{ borderColor: fuente.color, boxShadow: "0 0 14px " + fuente.soft }}>
              <h3 style={{ color: fuente.color }}>{fuente.label}</h3>
              <p className="obj-sub" style={{ borderColor: fuente.soft, background: fuente.soft }}><span>Hoy vs plan</span><b className={tono}>{desvio === null ? "—" : pctEntero(tono === "flat" ? 0 : desvio)}</b></p>
              <p className="obj-sub" style={{ borderColor: fuente.soft, background: fuente.soft }}><span>Año 1 · a ganar</span><b className="obj-ano1" style={{ color: fuente.color }}>{ano1.euros === null || ano1.pct === null ? "—" : euroKSigno(ano1.euros) + "·" + pctEntero(ano1.pct).replace(" %", "%")}</b></p>
              <p className="obj-sub" style={{ borderColor: fuente.soft, background: fuente.soft }}><span>Total 3 años</span><b style={{ color: fuente.color }}>{total === null ? "—" : pctEntero(total)}</b></p>
            </article>
          );
        })}
      </section>
      <div className="obj-fuentes">
      {FUENTES.map((fuente) => {
        const totales: TotalesHorizonte = totalesFuente(filas, fuente.id);
        const hecho = pctDelObjetivo(actual, totales.v3);
        const width = hecho === null ? 0 : Math.max(0, Math.min(100, hecho * 100));
        const knots = [
          totales.v1 === null ? null : { iso: fechas[0], value: totales.v1 },
          totales.v2 === null ? null : { iso: fechas[1], value: totales.v2 },
          totales.v3 === null ? null : { iso: fechas[2], value: totales.v3 },
        ].filter((point): point is { iso: string; value: number } => point !== null);
        const hoyPlan = actual === null ? null : objetivoEnFecha(inicio.fecha, inicio.valor, props.today, knots);
        const desvio = desvioObjetivo(actual, hoyPlan);
        const tono = desvio === null ? "" : Math.abs(desvio) < 0.0005 ? "flat" : desvio > 0 ? "up" : "down";
        return (
          <article key={fuente.id} className={"obj-block " + fuente.id} style={{ borderColor: fuente.color, boxShadow: "0 0 18px " + fuente.soft }}>
            <div className="obj-name" style={{ color: fuente.color }}>{fuente.label}</div>
            <div className="obj-barline">
              <div className="obj-track" aria-label={fuente.label + " frente a su objetivo a 3 años"}>
                <i style={{ width: width + "%", background: "linear-gradient(90deg, transparent, " + fuente.color + ")" }} />
                <em style={{ left: width + "%" }} />
                <span className="obj-bubble" style={{ left: Math.max(12, Math.min(88, width)) + "%", color: fuente.color }}>{hecho === null ? "—" : pct(hecho)}</span>
              </div>
              <b>{totales.v3 === null ? "—" : euroSigno(totales.v3)}</b>
            </div>
            <table className="obj-tramos">
              <thead><tr><th>Tramo</th><th>Fecha</th><th>Importe</th></tr></thead>
              <tbody>
                {tramosObjetivo(inicio, props.today, totales)
                  .map((tramo) => (
                    <tr key={tramo.kind + tramo.iso} className={tramo.kind === "hoy" ? "hoy" : ""} style={tramo.kind === "hoy" ? { background: fuente.wash } : undefined}>
                      <td>{tramo.label}</td>
                      <td>{fecha(tramo.iso)}</td>
                      <td><b>{tramo.value === null ? "—" : euroSigno(tramo.value)}</b>{tramo.kind === "hoy" && desvio !== null ? <span className={"obj-desvio " + tono}>{pct(tono === "flat" ? 0 : desvio)}</span> : null}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </article>
        );
      })}
      </div>
      <div className="obj-sum">
        <div><span>Capital aportado</span><b>{euroSigno(capital)}</b></div>
        <div><span>Valor actual</span><b>{actual === null ? "—" : euroSigno(actual)}</b></div>
        <div><span>Ganancia acumulada</span><b className={gain !== null && gain < 0 ? "down" : "up"}>{gain === null ? "—" : euroSigno(gain, true)}</b></div>
        <div><span>Rentabilidad</span><b className={rent !== null && rent < 0 ? "down" : "up"}>{rent === null ? "—" : pct(rent)}</b></div>
      </div>
      <p className="obj-msg">{mensaje(filas, inicio, props.today, actual)}</p>
      <p className="obj-partida">Punto cero fijo: {fecha(inicio.fecha)} · {euroSigno(inicio.valor)}. Desde ahí hasta el objetivo a 3 años ({fecha(fechas[2])}): «Objetivo hoy» se calcula desde ese inicio y no se reancla cada día, así que el desvío se acumula. En el punto cero coincide con la partida en los tres métodos; desde ahí, cada método suma su deriva hacia su tramo de 1 año.</p>
      </div>
    </div>
  );
}

function mensaje(filas: FilaValor[], inicio: { fecha: string; valor: number }, today: string, actual: number | null): string {
  if (actual === null) return "Aún no hay valor de cartera para comparar.";
  const estados = FUENTES.map((fuente) => {
    const totales = totalesFuente(filas, fuente.id);
    const knots = [totales.v1, totales.v2, totales.v3]
      .map((value, index) => value === null ? null : { iso: plusYears(inicio.fecha, index + 1), value })
      .filter((point): point is { iso: string; value: number } => point !== null);
    if (knots.length === 0) return null;
    const plan = objetivoEnFecha(inicio.fecha, inicio.valor, today, knots);
    if (Math.abs(actual - plan) < 0.5) return "línea" as const;
    return actual > plan ? "delante" as const : "detrás" as const;
  }).filter((item): item is "delante" | "detrás" | "línea" => item !== null);
  if (estados.length === 0) return "Faltan objetivos para decir si vas delante o detrás.";
  if (estados.every((item) => item === "línea")) return "En línea con el plan desde el punto cero; mira los tramos: ahí se separan Mixto, TIKR y Warren.";
  if (estados.every((item) => item === "delante" || item === "línea")) return "Vas por delante del objetivo temporal en los tres bloques.";
  if (estados.every((item) => item === "detrás" || item === "línea")) return "Vas por detrás del objetivo temporal en los tres bloques.";
  return "Vas por delante en unos bloques y por detrás en otros.";
}

function miles(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 1000) return sign + Math.round(abs).toString();
  const text = (abs / 1000).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return sign + text + "k";
}

function calor(desvio: number | null): string {
  if (desvio === null || Math.abs(desvio) < 0.0005) return "#12264A";
  const fuerza = Math.min(1, Math.abs(desvio) / 0.05);
  const alpha = (0.35 + fuerza * 0.6).toFixed(2);
  return desvio > 0 ? "rgba(22,163,74," + alpha + ")" : "rgba(220,38,38," + alpha + ")";
}

function flecha(actual: number | null, previo: number | null): string {
  if (actual === null || previo === null) return "";
  if (Math.round(actual) > Math.round(previo)) return "↑";
  if (Math.round(actual) < Math.round(previo)) return "↓";
  return "";
}

function Historico(props: { rows: FotoObjetivo[]; aviso: string | null; capital: number; onBack: () => void; onClose: () => void }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const inicio = arranqueObjetivo();
  const visibles = filasParaHistorico(props.rows);
  const filas = visibles.slice().reverse();
  const metodos: FuenteId[] = ["mixto", "tikr", "warren"];
  return (
    <div className="obj-modal" role="dialog" aria-modal="true" aria-label="Histórico">
      <div className="obj-sheet">
      <div className="obj-top">
        <button type="button" className="grafica-cerrar" onClick={props.onClose} aria-label="Cerrar">×</button>
        <button type="button" className="obj-hist" onClick={props.onBack}>Volver</button>
      </div>
      <h2>Histórico</h2>
      <p className="hist-sub">Desvío frente al objetivo de cada método, desde el punto cero ({fecha(inicio.fecha)} · {euroSigno(inicio.valor)})</p>
      {props.aviso ? <p className="obj-msg">{props.aviso}</p> : null}
      {props.rows.length === 0 && !props.aviso ? <p className="stamp">Todavía no hay días guardados.</p> : null}
      {filas.length > 0 ? (
        <table className="hist-heat">
          <colgroup>
            <col className="f" /><col className="v" /><col className="r" /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th>Fecha</th><th>Valor</th><th>Rent.</th>
              <th className="mixto">Mixto</th><th className="tikr">TIKR</th><th className="warren">Warren</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((row) => {
              const puesto = visibles.findIndex((item) => item.as_of === row.as_of);
              const previo = puesto > 0 ? visibles[puesto - 1] : null;
              const rent = rentabilidadSobreCapital(row.valor_actual, props.capital);
              return (
                <Fragment key={row.as_of}>
                  <tr onClick={() => setAbierta(abierta === row.as_of ? null : row.as_of)}>
                    <td>{fechaCorta(row.as_of)}</td>
                    <td>{row.valor_actual === null ? "—" : euroSigno(row.valor_actual)}</td>
                    <td className={rent === null ? "" : rent < 0 ? "down" : "up"} style={{ whiteSpace: "nowrap" }}>{rent === null ? "—" : pct2(rent)}</td>
                    {metodos.map((metodo) => {
                      const desvio = desvioDeFila(row, metodo);
                      const tono = desvio === null ? "" : Math.abs(desvio) < 0.0005 ? "flat" : desvio > 0 ? "up" : "down";
                      const objetivo = row[metodo + "_3y" as keyof FotoObjetivo] as number | null;
                      const anterior = previo ? previo[metodo + "_3y" as keyof FotoObjetivo] as number | null : null;
                      return (
                        <td key={metodo} className="hist-met" style={{ background: calor(desvio) }}>
                          <b className={tono} style={{ whiteSpace: "nowrap" }}>{desvio === null ? "—" : pct2(tono === "flat" ? 0 : desvio)}</b>
                          <span>{miles(objetivo)}{flecha(objetivo, anterior)}</span>
                          <span className="hist-fecha">{fechaCorta(row.as_of)}</span>
                        </td>
                      );
                    })}
                  </tr>
                  {abierta === row.as_of ? (
                    <tr className="hist-open">
                      <td colSpan={6}>
                        {metodos.map((metodo) => (
                          <span key={metodo}>{metodo === "mixto" ? "Mixto" : metodo === "tikr" ? "TIKR" : "Warren"} {miles(row[metodo + "_1y" as keyof FotoObjetivo] as number | null)} · {miles(row[metodo + "_2y" as keyof FotoObjetivo] as number | null)} · {miles(row[metodo + "_3y" as keyof FotoObjetivo] as number | null)} </span>
                        ))}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      ) : null}
      <p className="hist-leyenda"><span>Por detrás</span><i /><span>Por delante</span></p>
      <p className="hist-note">Mismo cálculo que el Dashboard. Antes del punto cero, el % es la distancia a ese punto cero; desde ahí, el desvío frente al objetivo de ese día. Abajo, en pequeño: objetivo a 3 años de ese día (↑↓ si cambió). Toca una fila para ver 1, 2 y 3 años.</p>
      </div>
    </div>
  );
}
