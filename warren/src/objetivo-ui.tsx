import { euroSigno } from "./cartera-chart";
import { fechaHorizonte } from "./detalle-model";
import { fecha, pct } from "./format";
import { totalesFuente, type FilaValor, type TotalesHorizonte } from "./math";
import { CAPITAL_BASE_EUR, capitalRegistrado, objetivoEnFecha, pctDelObjetivo, rentabilidadSobreCapital, valorEnPrecio, type FuenteId } from "./objetivo";
import type { Bundle, RadarItem } from "./types";
import { companyView } from "./view";

const FUENTES: { id: FuenteId; label: string; color: string; soft: string }[] = [
  { id: "mixto", label: "Mixto", color: "#FFE14A", soft: "rgba(255,225,74,0.22)" },
  { id: "tikr", label: "TIKR", color: "#56D3EC", soft: "rgba(86,211,236,0.22)" },
  { id: "warren", label: "Warren", color: "#C084FC", soft: "rgba(192,132,252,0.22)" },
];

export function filasCartera(bundle: Bundle, radar: RadarItem[], today: string): FilaValor[] {
  return bundle.companies.filter((company) => company.in_portfolio).map((company) => {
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

export function costes(rows: FilaValor[]): (number | null)[] {
  return rows.map((row) => valorEnPrecio(row.shares, row.avg, row.currency, row.units));
}

function mes(base: string, years: number): string {
  return fechaHorizonte(base, years, base)?.split(" · ")[1]?.replace(" ", ". ") ?? "";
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
  onClose: () => void;
  onHistory?: () => void;
  inicio?: { fecha: string; valor: number } | null;
}) {
  const filas = filasCartera(props.bundle, props.radar, props.today);
  const actual = valorActual(filas);
  const capital = capitalRegistrado(costes(filas));
  const gain = actual === null ? null : actual - capital;
  const rent = rentabilidadSobreCapital(actual, capital);
  const inicio = props.inicio ?? { fecha: props.today, valor: actual ?? 0 };
  const fechas = [1, 2, 3].map((year) => plusYears(inicio.fecha, year));
  const fallback = capital === CAPITAL_BASE_EUR && costes(filas).every((cost) => cost === null || !(cost > 0));
  return (
    <div className="obj-modal" role="dialog" aria-modal="true" aria-label="Objetivos de patrimonio">
      <div className="obj-top">
        <button type="button" className="grafica-cerrar" onClick={props.onClose} aria-label="Cerrar">×</button>
        {props.onHistory ? <button type="button" className="obj-hist" onClick={props.onHistory}>Histórico</button> : null}
      </div>
      <header className="obj-head">
        <div>
          <h2>Objetivos de patrimonio</h2>
          <p>Actualizado {fecha(props.actualizado ?? props.today)}</p>
          <p>Base aportada: <b>{euroSigno(capital)}</b> · Rentabilidad: <b className={rent !== null && rent < 0 ? "down" : "up"}>{rent === null ? "—" : pct(rent)}</b></p>
        </div>
        <div className="obj-pill">
          <span>Capital actual</span>
          <b>{actual === null ? "—" : euroSigno(actual)}</b>
        </div>
      </header>
      <p className="stamp">{fallback ? "Sin coste registrado: se usa la base de 85.000 €." : "El capital aportado es el coste de las posiciones."}</p>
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
        const delta = actual !== null && hoyPlan !== null ? actual - hoyPlan : null;
        return (
          <article key={fuente.id} className={"obj-block " + fuente.id} style={{ borderColor: fuente.color, boxShadow: "0 0 18px " + fuente.soft }}>
            <div className="obj-name" style={{ color: fuente.color }}>{fuente.label}</div>
            <div className="obj-years">
              {[totales.v1, totales.v2, totales.v3].map((value, index) => (
                <div key={index}>
                  <span className="obj-y">{fechas[index].slice(0, 4)}</span>
                  <strong>{value === null ? "—" : euroSigno(value)}</strong>
                  <span>({mes(inicio.fecha, index + 1)})</span>
                </div>
              ))}
            </div>
            <div className="obj-barline">
              <div className="obj-track" aria-label={fuente.label + " frente a su objetivo a 3 años"}>
                <i style={{ width: width + "%", background: "linear-gradient(90deg, transparent, " + fuente.color + ")" }} />
                <em style={{ left: width + "%" }} />
                <span className="obj-bubble" style={{ left: Math.max(12, Math.min(88, width)) + "%", color: fuente.color }}>{hecho === null ? "—" : pct(hecho)}</span>
              </div>
              <b>{totales.v3 === null ? "—" : euroSigno(totales.v3)}</b>
            </div>
            <p className="obj-hoy" style={{ color: fuente.color }}>Objetivo hoy: {hoyPlan === null ? "—" : euroSigno(hoyPlan)}{delta === null ? "" : Math.abs(delta) < 0.5 ? " · en línea" : delta > 0 ? " · por delante" : " · por detrás"}</p>
          </article>
        );
      })}
      <div className="obj-sum">
        <div><span>Capital aportado</span><b>{euroSigno(capital)}</b></div>
        <div><span>Valor actual</span><b>{actual === null ? "—" : euroSigno(actual)}</b></div>
        <div><span>Ganancia acumulada</span><b className={gain !== null && gain < 0 ? "down" : "up"}>{gain === null ? "—" : euroSigno(gain, true)}</b></div>
        <div><span>Rentabilidad</span><b className={rent !== null && rent < 0 ? "down" : "up"}>{rent === null ? "—" : pct(rent)}</b></div>
      </div>
      <p className="obj-msg">{mensaje(filas, inicio, props.today, actual)}</p>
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
  if (estados.every((item) => item === "línea")) return "Estás en el punto de partida del objetivo temporal.";
  if (estados.every((item) => item === "delante" || item === "línea")) return "Vas por delante del objetivo temporal en los tres bloques.";
  if (estados.every((item) => item === "detrás" || item === "línea")) return "Vas por detrás del objetivo temporal en los tres bloques.";
  return "Vas por delante en unos bloques y por detrás en otros.";
}
