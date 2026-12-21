// Calendario de empresas que presentan resultados en los
// proximos 30 dias, en orden de fecha, en tabla en el panel
// principal. Sustituye al bloque "Potencial >= 30 %" duplicado.
import { fechaCalendarioConfirmada, type Resultado } from "./detalle-model";

export type FilaCalendario = {
  ticker: string;
  name: string;
  resultado: Resultado | null;
  nextDate?: string | null;
  certainty?: string | null;
};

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

export function CalendarioResultados(props: {
  rows: FilaCalendario[];
  today: string;
  onOpenEmpresa?: (ticker: string) => void;
}) {
  const limite = sumarDias(props.today, 30);
  const proximos = props.rows
    .filter(
      (row): row is FilaCalendario & { resultado: Resultado } =>
        row.resultado !== null &&
        row.resultado.iso >= props.today &&
        row.resultado.iso <= limite,
    )
    .sort(
      (a, b) =>
        a.resultado.iso.localeCompare(b.resultado.iso) ||
        a.name.localeCompare(b.name, "es"),
    );
  return (
    <section className="home-rank home-rank-cal" aria-label="Proximos resultados">
      <header className="home-rank-head">
        <h2>Próximos resultados</h2>
        <p className="home-cal-leyenda">
          <span><IconoFecha confirmada={true} /> Confirmada</span>
          <span><IconoFecha confirmada={false} /> Estimada</span>
        </p>
      </header>
      {proximos.length === 0 ? (
        <p className="home-rank-empty">Sin resultados en los próximos 30 días</p>
      ) : (
        <ol className="home-cal-list">
          {proximos.map((row) => {
            const confirmada = fechaCalendarioConfirmada(row);
            const body = (
              <>
                <span className="home-cal-fecha">
                  {fechaCorta(row.resultado.iso)}
                  <IconoFecha confirmada={confirmada} />
                </span>
                <span className="home-cal-who">
                  <span className="home-cal-name">{row.name}</span>
                  <span className="home-cal-ticker">{row.ticker}</span>
                </span>
              </>
            );
            return (
              <li key={row.ticker + row.resultado.iso}>
                {props.onOpenEmpresa ? (
                  <button type="button" className="home-cal-row" onClick={() => props.onOpenEmpresa?.(row.ticker)}>
                    {body}
                  </button>
                ) : (
                  <div className="home-cal-row">{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
