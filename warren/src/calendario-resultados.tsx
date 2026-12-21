// Calendario de empresas que presentan resultados en los
// proximos 30 dias, en orden de fecha. Sustituye al bloque
// "Potencial >= 30 %" duplicado del panel principal.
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
        <ol className="home-rank-list">
          {proximos.map((row) => (
            <li key={row.ticker + row.resultado.iso}>
              <button
                type="button"
                onClick={() => props.onOpenEmpresa?.(row.ticker)}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  width: "100%",
                  padding: "8px 4px",
                  background: "transparent",
                  border: 0,
                  color: "inherit",
                  font: "inherit",
                  textAlign: "left",
                  cursor: props.onOpenEmpresa ? "pointer" : "default",
                }}
              >
                <span>
                  <strong>{row.name}</strong> {row.ticker}
                </span>
                <span>
                  {fechaCorta(row.resultado.iso)}
                  {row.resultado.kind === "estimated" ? " (est.)" : ""}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
