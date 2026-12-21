// Calendario de empresas que presentan resultados en los
// proximos 30 dias, en orden de fecha, en tabla en el panel
// principal. Sustituye al bloque "Potencial >= 30 %" duplicado.
import type { Resultado } from "./detalle-model";

export type FilaCalendario = {
  ticker: string;
  name: string;
  resultado: Resultado | null;
};

function sumarDias(iso: string, dias: number): string {
  const fecha = new Date(iso + "T00:00:00Z");
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function fechaCorta(iso: string): string {
  const fecha = new Date(iso + "T00:00:00Z");
  return fecha.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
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
    <section className="home-rank" aria-label="Proximos resultados">
      <header className="home-rank-head">
        <h2>Próximos resultados</h2>
      </header>
      {proximos.length === 0 ? (
        <p className="home-rank-empty">Sin resultados en los próximos 30 días</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "6px 4px" }}>Fecha</th>
              <th style={{ textAlign: "left", padding: "6px 4px" }}>Empresa</th>
            </tr>
          </thead>
          <tbody>
            {proximos.map((row) => (
              <tr key={row.ticker + row.resultado.iso}>
                <td style={{ padding: "8px 4px", whiteSpace: "nowrap" }}>
                  {fechaCorta(row.resultado.iso)}
                  {row.resultado.kind === "estimated" ? " (est.)" : ""}
                </td>
                <td style={{ padding: "8px 4px" }}>
                  <button
                    type="button"
                    onClick={() => props.onOpenEmpresa?.(row.ticker)}
                    style={{
                      background: "transparent",
                      border: 0,
                      color: "inherit",
                      font: "inherit",
                      textAlign: "left",
                      padding: 0,
                      cursor: props.onOpenEmpresa ? "pointer" : "default",
                    }}
                  >
                    <strong>{row.name}</strong> {row.ticker}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
