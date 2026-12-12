import { useState } from "react";
import { puntosPorMes, type SemanaCargada } from "./resumenModelo";

function pts(value: number): string {
  return Math.round(value).toLocaleString("es-ES");
}

export function PuntosPorMes(props: { weeks: SemanaCargada[]; hoy: string }) {
  const columnas = puntosPorMes(props.weeks, props.hoy);
  const [abierta, setAbierta] = useState<string | null>(null);
  const activa = columnas.find((col) => col.mes === abierta) ?? null;
  return (
    <article className="dash-pmes">
      <h3>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <rect x="2" y="12" width="4" height="10" rx="1.2" fill="#91B2EE" />
          <rect x="2" y="16" width="4" height="6" rx="1.2" fill="#0075E8" />
          <rect x="10" y="6" width="4" height="16" rx="1.2" fill="#91B2EE" />
          <rect x="10" y="9" width="4" height="13" rx="1.2" fill="#40C4FF" />
          <rect x="18" y="3" width="4" height="19" rx="1.2" fill="#91B2EE" />
          <rect x="18" y="7" width="4" height="15" rx="1.2" fill="#0075E8" />
        </svg>
        Puntos por mes
      </h3>
      <div className="pmes-grid" role="list">
        {columnas.map((col) => {
          const alto = Math.min(100, Math.max(0, col.pct));
          const pequeno = !col.vacio && alto < 18;
          return (
            <button
              key={col.mes}
              type="button"
              role="listitem"
              className={abierta === col.mes ? "pmes-col on" : "pmes-col"}
              aria-pressed={abierta === col.mes}
              aria-label={col.etiqueta + (col.vacio ? ", sin actividad" : ", " + col.pct + "%")}
              onClick={() => setAbierta((current) => current === col.mes ? null : col.mes)}
            >
              <span className="pmes-track">
                {col.vacio ? null : <i className="pmes-fill" style={{ height: alto + "%" }} />}
                {col.vacio ? null : (
                  <b className={pequeno ? "pmes-pct arriba" : "pmes-pct"} style={{ bottom: pequeno ? "calc(" + alto + "% + 2px)" : "calc(" + (alto / 2) + "% - 5px)" }}>{col.pct}%</b>
                )}
              </span>
              <span className="pmes-lab">{col.etiqueta}</span>
            </button>
          );
        })}
      </div>
      {activa ? (
        <p className="pmes-det">
          <b>{activa.etiqueta}</b>
          <span>Objetivo {pts(activa.objetivo)} pts</span>
          <span>Realizados {pts(activa.puntos)} pts</span>
          <span>{activa.vacio ? "Sin actividad" : activa.pct + "%"}</span>
        </p>
      ) : null}
    </article>
  );
}
