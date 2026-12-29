import { useState } from "react";
import { kg, signedKg } from "./dates";
import { etiquetaMes, filasPeso, progresoPeso, sentidoPeso, variacionPeso } from "./resumenModelo";

function fechaCorta(iso: string): string {
  const fecha = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(fecha.getTime())) return iso;
  return fecha.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace(/\./g, "");
}

function varPctTexto(varPct: number | null): string {
  if (varPct === null) return "—";
  const signo = varPct > 0 ? "+" : varPct < 0 ? "−" : "";
  return signo + Math.abs(varPct).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " %";
}

function ticksKg(min: number, max: number): number[] {
  const span = max - min;
  const step = span > 12 ? 4 : span > 6 ? 2 : 1;
  const list: number[] = [];
  for (let value = Math.ceil(min / step) * step; value <= max + 1e-9; value += step) list.push(Math.round(value));
  return list;
}

export function PesoEvolucion(props: { objetivo: number; entradas: { fecha: string; kg: number }[] }) {
  const [tablaAbierta, setTablaAbierta] = useState(false);
  const entradas = props.entradas;
  const inicio = entradas[0]?.kg ?? props.objetivo;
  const actual = entradas[entradas.length - 1]?.kg ?? props.objetivo;
  const variacion = variacionPeso(entradas);
  const progreso = progresoPeso(inicio, actual, props.objetivo);
  const sentido = sentidoPeso(inicio, actual, props.objetivo);
  const width = 320;
  const height = 168;
  const left = 28;
  const right = 8;
  const top = 14;
  const bottom = 22;
  const plotBottom = height - bottom;
  const plotH = plotBottom - top;
  const plotW = width - left - right;
  const values = entradas.map((item) => item.kg).concat(props.objetivo);
  const min = Math.min(...values) - 1;
  const max = Math.max(...values) + 1;
  const span = max - min || 1;
  const x = (index: number) => entradas.length <= 1 ? left + plotW / 2 : left + (index / (entradas.length - 1)) * plotW;
  const y = (value: number) => plotBottom - ((value - min) / span) * plotH;
  const line = entradas.map((item, index) => (index === 0 ? "M" : "L") + x(index).toFixed(1) + " " + y(item.kg).toFixed(1)).join(" ");
  const area = entradas.length >= 2 ? line + " L" + x(entradas.length - 1).toFixed(1) + " " + plotBottom + " L" + x(0).toFixed(1) + " " + plotBottom + " Z" : "";
  const lastX = x(Math.max(0, entradas.length - 1));
  const lastY = y(actual);
  const badge = kg(actual) + " kg";
  const badgeW = Math.max(46, badge.length * 5.4 + 12);
  let badgeX = lastX - badgeW / 2;
  let badgeY = lastY - 22;
  if (badgeY < top) badgeY = lastY + 8;
  if (badgeX < left) badgeX = left;
  if (badgeX + badgeW > width - 2) badgeX = width - 2 - badgeW;
  let labelX = -999;
  const labels = entradas.map((item, index) => {
    const px = x(index);
    const text = etiquetaMes(item.fecha.slice(0, 7));
    if (px - labelX < 34 && index !== entradas.length - 1) return null;
    labelX = px;
    return { key: item.fecha + index, x: px, text };
  }).filter((item): item is { key: string; x: number; text: string } => item !== null);
  return (
    <div className="peso-evo-wrap">
    <div className="peso-evo">
      <div className="peso-lado">
        <div>
          <span>Peso actual</span>
          <b>{kg(actual)} kg</b>
          <em className={"peso-var " + sentido}>{signedKg(variacion)}</em>
        </div>
        <div className="peso-meta">
          <div>
            <span>Objetivo</span>
            <b>{kg(props.objetivo)} kg</b>
          </div>
          <svg className="peso-ring" viewBox="0 0 72 72" role="img" aria-label={progreso + "% del objetivo de peso"}>
            <defs>
              <linearGradient id="pesoRingGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#7AF3E6" />
                <stop offset="100%" stopColor="#00C9B7" />
              </linearGradient>
            </defs>
            <circle cx="36" cy="36" r="28" fill="none" stroke="#D7F6F2" strokeWidth="7" />
            {progreso > 0 ? <circle cx="36" cy="36" r="28" fill="none" stroke="url(#pesoRingGrad)" strokeWidth="7" strokeLinecap="round" strokeDasharray={progreso + " " + (100 - progreso)} pathLength="100" transform="rotate(-90 36 36)" /> : null}
            <text x="36" y="40" textAnchor="middle" fontSize="14" fontWeight="800" fill="#17324D">{progreso}%</text>
          </svg>
        </div>
      </div>
      <div className="peso-graf">
        <p className="peso-leyenda">
          <span><i className="peso-ley-linea" /> Peso (kg)</span>
          <span><i className="peso-ley-obj" /> Objetivo ({kg(props.objetivo)} kg)</span>
        </p>
        <svg viewBox={"0 0 " + width + " " + height} role="img" aria-label="Evolución del peso frente al objetivo">
          <defs>
            <linearGradient id="pesoAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#91C9FF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#91C9FF" stopOpacity="0.05" />
            </linearGradient>
            <clipPath id="pesoPlot">
              <rect x={left} y={top} width={plotW} height={plotH} />
            </clipPath>
          </defs>
          {ticksKg(min, max).map((tick) => (
            <g key={tick}>
              <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} stroke="#E6EEF8" />
              <text x="2" y={y(tick) + 3} fontSize="8" fill="#5C7290">{tick}</text>
            </g>
          ))}
          <line x1={left} x2={width - right} y1={y(props.objetivo)} y2={y(props.objetivo)} stroke="#FF3030" strokeDasharray="4 3" strokeWidth="1.4" />
          <g clipPath="url(#pesoPlot)">
            {area ? <path d={area} fill="url(#pesoAreaGrad)" /> : null}
            {entradas.length >= 2 ? <path d={line} fill="none" stroke="#0065FF" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" /> : null}
          </g>
          {entradas.map((item, index) => <circle key={item.fecha + index} cx={x(index)} cy={y(item.kg)} r="3.4" fill="#fff" stroke="#0065FF" strokeWidth="2" />)}
          <g>
            <rect x={badgeX} y={badgeY} width={badgeW} height="16" rx="8" fill="#0065FF" />
            <text x={badgeX + badgeW / 2} y={badgeY + 11.5} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">{badge}</text>
          </g>
          {labels.map((item) => <text key={item.key} x={item.x} y={height - 6} textAnchor="middle" fontSize="8" fontWeight="700" fill="#16356B">{item.text}</text>)}
        </svg>
      </div>
    </div>
    <button type="button" className="peso-tabla-btn" aria-expanded={tablaAbierta} onClick={() => setTablaAbierta((abierta) => !abierta)}>
      {tablaAbierta ? "Ocultar tabla" : "Ver tabla"}
    </button>
    {tablaAbierta ? (
      entradas.length ? (
        <table className="peso-tabla">
          <thead>
            <tr><th>Fecha</th><th>Peso</th><th>Var %</th></tr>
          </thead>
          <tbody>
            {filasPeso(entradas).map((fila, index) => (
              <tr key={fila.fecha + index}>
                <td>{fechaCorta(fila.fecha)}</td>
                <td>{kg(fila.kg)} kg</td>
                <td className={fila.varPct === null || fila.varPct === 0 ? "peso-tabla-igual" : fila.varPct < 0 ? "peso-tabla-baja" : "peso-tabla-sube"}>{varPctTexto(fila.varPct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="peso-tabla-vacia">Aún no hay registros de peso.</p>
    ) : null}
    </div>
  );
}
