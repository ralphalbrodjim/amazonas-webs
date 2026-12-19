import { useEffect } from "react";
import { fechaHorizonte } from "./detalle-model";
import { fmt, pct } from "./format";
import { trayectoria } from "./math";
import { textoMultiplo, type MultiplosFuente } from "./multiplo";

const COLORES = [
  { id: "warren" as const, label: "Warren", color: "#3DDC97" },
  { id: "tikr" as const, label: "TIKR", color: "#56D3EC" },
  { id: "mixto" as const, label: "Mixto", color: "#FFE14A" },
];

function mes(base: string | null, years: number, today: string): string {
  const text = fechaHorizonte(base, years, today);
  return text ? text.split(" · ")[1] ?? "" : "";
}

function precio(value: number | null): string {
  if (value === null) return "";
  return fmt(value, Math.abs(value) >= 100 ? 0 : 2);
}

function Celda(props: { price: number | null; rate: number | null; multiple: string }) {
  if (props.price === null && props.rate === null && !props.multiple) return <td />;
  return (
    <td>
      {props.price === null ? null : <span className="serif">{precio(props.price)}</span>}
      {props.rate === null ? null : <span className="tasa">{pct(props.rate)}</span>}
      {props.multiple ? <span className="mult">{props.multiple}</span> : null}
    </td>
  );
}

function escala(values: number[]): (value: number) => number {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.abs(max) || 1;
  const top = 18;
  const bottom = 132;
  return (value) => bottom - ((value - min) / span) * (bottom - top);
}

export function GraficaEmpresa(props: {
  name: string;
  ticker: string;
  base: string | null;
  today: string;
  warren1: number | null;
  tikr1: number | null;
  warren3: number | null;
  tikr3: number | null;
  spot: number | null;
  multiplos: { warren: MultiplosFuente; tikr: MultiplosFuente; mixto: MultiplosFuente };
  nota: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") props.onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props.onClose]);
  const series = COLORES.map((item) => ({
    ...item,
    path: trayectoria(item.id, props.warren1, props.tikr1, props.warren3, props.tikr3, props.spot),
  }));
  const known = series.flatMap((item) => [item.path.hoy, item.path.y1, item.path.y2, item.path.y3]).filter((value): value is number => value !== null);
  const yOf = known.length ? escala(known) : null;
  const xs = [28, 112, 196, 280];
  const fechas = [1, 2, 3].map((year) => mes(props.base, year, props.today));
  return (
    <div className="grafica-modal" role="dialog" aria-modal="true" aria-label={"Gráfica de " + props.name}>
      <div className="grafica-sheet">
      <div className="grafica-top">
        <h2>{props.name}</h2>
        <button type="button" className="grafica-cerrar" onClick={props.onClose}>Cerrar</button>
      </div>
      <p className="stamp">{props.ticker} · precio de hoy y objetivo por año</p>
      <div className="grafica-leyenda">
        {COLORES.map((item) => <span key={item.id}><i style={{ background: item.color }} />{item.label}</span>)}
      </div>
      {yOf === null ? <p>Sin precio ni objetivo guardado.</p> : (
        <svg className="grafica-plot" viewBox="0 0 320 188" role="img" aria-label={"Warren, TIKR y Mixto de " + props.ticker}>
          {[0, 1, 2, 3].map((index) => <line key={index} x1={xs[index]} x2={xs[index]} y1="18" y2="132" stroke="rgba(201,214,240,0.18)" />)}
          {series.map((item) => {
            const points = [item.path.hoy, item.path.y1, item.path.y2, item.path.y3];
            const pieces: string[] = [];
            let drawing = "";
            points.forEach((value, index) => {
              if (value === null) {
                if (drawing) pieces.push(drawing);
                drawing = "";
                return;
              }
              drawing += (drawing ? "L" : "M") + xs[index] + "," + yOf(value);
            });
            if (drawing) pieces.push(drawing);
            return (
              <g key={item.id}>
                {pieces.map((d) => <path key={d} d={d} fill="none" stroke={item.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />)}
                {points.map((value, index) => value === null ? null : <circle key={index} cx={xs[index]} cy={yOf(value)} r="3.5" fill={item.color} />)}
              </g>
            );
          })}
          {["Hoy", "Año 1", "Año 2", "Año 3"].map((label, index) => (
            <g key={label}>
              <text x={xs[index]} y="156" textAnchor="middle" fill="#C9D6F0" fontSize="11" fontWeight="700">{label}</text>
              {index > 0 ? <text x={xs[index]} y="170" textAnchor="middle" fill="#8FA6CF" fontSize="9">{fechas[index - 1]}</text> : null}
            </g>
          ))}
        </svg>
      )}
      <table className="grafica-tabla">
        <thead>
          <tr>
            <th>Fuente</th>
            <th>Hoy</th>
            <th>1a<span className="hzn">{fechas[0]}</span></th>
            <th>2a<span className="hzn">{fechas[1]}</span></th>
            <th>3a<span className="hzn">{fechas[2]}</span></th>
          </tr>
        </thead>
        <tbody>
          {series.map((item) => (
            <tr key={item.id}>
              <th><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 99, background: item.color, marginRight: 5 }} />{item.label}</th>
              <td>{item.path.hoy === null ? null : <span className="serif">{precio(item.path.hoy)}</span>}</td>
              <Celda price={item.path.y1} rate={item.path.r1} multiple={textoMultiplo(props.multiplos[item.id].y1)} />
              <Celda price={item.path.y2} rate={item.path.r2} multiple={textoMultiplo(props.multiplos[item.id].y2)} />
              <Celda price={item.path.y3} rate={item.path.r3} multiple={textoMultiplo(props.multiplos[item.id].y3)} />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="stamp">El año 2 es el punto medio entre el objetivo a 1 año y el de 3 años. Si falta uno, el hueco se queda vacío.</p>
      {props.nota ? <p className="stamp">{props.nota}</p> : null}
      </div>
    </div>
  );
}

export function objetivosDe(item: { target_1a?: number | null; target_1a_warren?: number | null; target_1a_tikr?: number | null; target_3a?: number | null; target_3a_warren?: number | null; target_3a_tikr?: number | null } | null): { warren1: number | null; tikr1: number | null; warren3: number | null; tikr3: number | null } {
  return {
    warren1: item?.target_1a_warren ?? item?.target_1a ?? null,
    tikr1: item?.target_1a_tikr ?? null,
    warren3: item?.target_3a_warren ?? item?.target_3a ?? null,
    tikr3: item?.target_3a_tikr ?? null,
  };
}
