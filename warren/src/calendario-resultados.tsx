// Calendario de resultados del panel principal: próximos 30 días y,
// tras presentar, la empresa se queda 10 días más con «Pendiente» rojo
// y botoncito ✓; al marcarlo pasa a «✓ Actualizada · fecha» verde
// durante un mes, bajando al final de la lista, y luego desaparece.
import { useState } from "react";
import { compararEntradasCalendario, estadoResultadoCalendario, fechaCalendarioConfirmada, type Resultado } from "./detalle-model";

export type FilaCalendario = {
  ticker: string;
  name: string;
  resultado: Resultado | null;
  presento?: string | null;
  nextDate?: string | null;
  certainty?: string | null;
};

const CLAVE_ACTUALIZADOS = "warren-resultados-actualizados";

function leerActualizados(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CLAVE_ACTUALIZADOS);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      );
    }
  } catch { /* private mode */ }
  return {};
}

function sumarDias(iso: string, dias: number): string {
  const fecha = new Date(iso + "T00:00:00Z");
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function fechaCorta(iso: string): string {
  const fecha = new Date(iso + "T00:00:00Z");
  return fecha.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function IconoFecha(props: { confirmada: boolean }) {
  const label = props.confirmada ? "Fecha confirmada" : "Fecha estimada";
  return (
    <span className={"home-cal-ico " + (props.confirmada ? "ok" : "est")} role="img" aria-label={label} title={label}>
      {props.confirmada ? (
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.1 8.15 7.05 10.1 10.95 5.9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 4.7 V8.15 L10.35 9.7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

type Entrada = {
  key: string;
  ticker: string;
  name: string;
  iso: string;
  confirmada: boolean;
  estado: "pendiente" | "actualizado" | null;
  marcado: string | null;
};

export function CalendarioResultados(props: {
  rows: FilaCalendario[];
  today: string;
  onOpenEmpresa?: (ticker: string) => void;
}) {
  const [actualizados, setActualizados] = useState<Record<string, string>>(leerActualizados);
  const limite = sumarDias(props.today, 30);
  const entradas: Entrada[] = [];
  for (const row of props.rows) {
    const presento = row.presento ?? (row.resultado?.kind === "estimated" ? sumarDias(row.resultado.iso, -90) : null);
    const marcado = presento ? actualizados[row.ticker + "|" + presento] ?? null : null;
    const estado = estadoResultadoCalendario({
      today: props.today,
      presento,
      marcado,
    });
    if (presento && estado) {
      entradas.push({
        key: row.ticker + "-presento-" + presento,
        ticker: row.ticker,
        name: row.name,
        iso: presento,
        confirmada: true,
        estado,
        marcado: estado === "actualizado" ? marcado : null,
      });
    }
    if (
      row.resultado !== null &&
      row.resultado.iso >= props.today &&
      row.resultado.iso <= limite &&
      row.resultado.iso !== presento
    ) {
      entradas.push({
        key: row.ticker + "-" + row.resultado.iso,
        ticker: row.ticker,
        name: row.name,
        iso: row.resultado.iso,
        confirmada: fechaCalendarioConfirmada({ resultado: row.resultado, nextDate: row.nextDate, certainty: row.certainty }),
        estado: null,
        marcado: null,
      });
    }
  }
  entradas.sort(compararEntradasCalendario);

  function marcar(entrada: Entrada) {
    const next = { ...actualizados, [entrada.ticker + "|" + entrada.iso]: props.today };
    setActualizados(next);
    try { localStorage.setItem(CLAVE_ACTUALIZADOS, JSON.stringify(next)); } catch { /* private mode */ }
  }

  return (
    <section className="home-rank home-rank-cal" aria-label="Proximos resultados">
      <header className="home-rank-head">
        <h2>Próximos resultados</h2>
        <p className="home-cal-leyenda">
          <span><IconoFecha confirmada={true} /> Confirmada</span>
          <span><IconoFecha confirmada={false} /> Estimada</span>
          <span className="home-cal-pendiente">Pendiente</span>
          <span className="home-cal-actualizado">✓ Actualizada</span>
        </p>
      </header>
      {entradas.length === 0 ? (
        <p className="home-rank-empty">Sin resultados en los próximos 30 días</p>
      ) : (
        <ol className="home-cal-list">
          {entradas.map((entrada) => {
            const body = (
              <>
                <span className="home-cal-fecha">
                  {fechaCorta(entrada.iso)}
                  <IconoFecha confirmada={entrada.confirmada} />
                </span>
                <span className="home-cal-who">
                  <span className="home-cal-name">{entrada.name}</span>
                  <span className="home-cal-ticker">{entrada.ticker}</span>
                </span>
              </>
            );
            return (
              <li key={entrada.key}>
                <div className="home-cal-row">
                  {props.onOpenEmpresa ? (
                    <button type="button" className="home-cal-open" onClick={() => props.onOpenEmpresa?.(entrada.ticker)}>
                      {body}
                    </button>
                  ) : (
                    <span className="home-cal-open">{body}</span>
                  )}
                  {entrada.estado === "pendiente" ? (
                    <span className="home-cal-estado">
                      <span className="home-cal-pendiente">Pendiente</span>
                      <button
                        type="button"
                        className="home-cal-check"
                        aria-label={"Marcar " + entrada.name + " como actualizado"}
                        title="Marcar como actualizado"
                        onClick={() => marcar(entrada)}
                      >
                        ✓
                      </button>
                    </span>
                  ) : entrada.estado === "actualizado" ? (
                    <span className="home-cal-estado">
                      <span className="home-cal-actualizado">✓ Actualizada{entrada.marcado ? " · " + fechaCorta(entrada.marcado) : ""}</span>
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
