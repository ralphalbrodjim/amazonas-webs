import { useState } from "react";
import { formatoCantidad } from "./planSemana";
import { KM_2026, TOTAL_2026, anioComparado, kmPorMes } from "./runVs2026Model";

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MESES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function pct2(parte: number, total: number): string {
  if (!(total > 0)) return "0,00%";
  return ((parte / total) * 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
}

export function RunVs2026(props: { weeks: { monday: string; value: unknown }[]; hoy: string }) {
  const [abierto, setAbierto] = useState(false);
  const anio = anioComparado(props.hoy);
  const esteAnio = kmPorMes(props.weeks, props.hoy);
  const totalEsteAnio = esteAnio.reduce<number>((sum, km) => sum + (km ?? 0), 0);
  const max = Math.max(...KM_2026, ...esteAnio.map((km) => km ?? 0));
  const mesActual = Number(props.hoy.slice(5, 7)) - 1;
  const enAnioComparado = Number(props.hoy.slice(0, 4)) === anio;
  const kmMesActual = enAnioComparado ? esteAnio[mesActual] : null;

  if (!abierto) {
    return (
      <div className="run-vs-fila">
        <button type="button" className="run-vs-boton" onClick={() => setAbierto(true)}>👟 Vs año pasado · 2026</button>
      </div>
    );
  }

  return (
    <article className="run-vs" aria-label={"Run " + anio + " contra 2026"}>
      <div className="run-vs-cabecera">
        <h3>👟 Run · {anio} vs 2026</h3>
        <button type="button" className="run-vs-cerrar" onClick={() => setAbierto(false)}>← Volver</button>
      </div>

      <div className="run-vs-totales">
        <div>
          <span>2026 · Adidas</span>
          <b>{formatoCantidad("run", TOTAL_2026)} km</b>
          <small>65 actividades · 39 h 01 min</small>
        </div>
        <div>
          <span>{anio} · Mi Semana</span>
          <b>{formatoCantidad("run", totalEsteAnio)} km</b>
          <small>{pct2(totalEsteAnio, TOTAL_2026)} de 2026</small>
        </div>
        <div>
          <span>{MESES_LARGO[mesActual]}</span>
          <b>{formatoCantidad("run", KM_2026[mesActual])} km <em>2026</em></b>
          <small>{kmMesActual === null ? anio + " empieza en enero" : formatoCantidad("run", kmMesActual) + " km en " + anio + " · " + pct2(kmMesActual, KM_2026[mesActual])}</small>
        </div>
      </div>

      <p className="run-vs-leyenda">
        <span><i className="run-vs-punto azul" /> 2026</span>
        <span><i className="run-vs-punto verde" /> {anio}</span>
        {!enAnioComparado ? <span>· {anio} empieza en enero</span> : null}
      </p>

      <div className="run-vs-grafica" role="img" aria-label={"Barras por mes: 2026 frente a " + anio}>
        {MESES.map((mes, index) => {
          const km = esteAnio[index];
          return (
            <div key={mes} className={"run-vs-mes" + (enAnioComparado && index === mesActual ? " actual" : "")}>
              <div className="run-vs-valores">
                <span className="azul">{KM_2026[index]}</span>
                <span className="verde">{km === null ? "—" : formatoCantidad("run", km)}</span>
              </div>
              <div className="run-vs-barras">
                <i className="azul" style={{ height: Math.max(3, (KM_2026[index] / max) * 100) + "%" }} />
                <i className="verde" style={{ height: km === null || km === 0 ? "0%" : Math.max(3, (km / max) * 100) + "%" }} />
              </div>
              <span className="run-vs-etiqueta">{mes}</span>
            </div>
          );
        })}
      </div>
    </article>
  );
}
