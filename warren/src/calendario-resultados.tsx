// Calendario de empresas que presentan resultados en los
// proximos 30 dias, en orden de fecha. La marca real/estimada
// sale de Resultado.kind (known = fecha guardada; estimated = +90 dias).
import type { Resultado } from "./detalle-model";
import { fechaResultadoCorta } from "./format";

export type FilaCalendario = {
  ticker: string;
  name: string;
  resultado: Resultado | null;
};

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

function sumarDias(iso: string, dias: number): string {
  const fecha = new Date(iso + "T00:00:00Z");
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function fechaCorta(iso: string): string {
  const fecha = new Date(iso + "T00:00:00Z");
  const dia = DIAS[fecha.getUTCDay()] ?? "";
  const corta = fechaResultadoCorta(iso);
  return dia && corta !== "—" ? dia + " " + corta : corta;
}

function MarcaFecha(props: { kind: Resultado["kind"] }) {
  const real = props.kind === "known";
  const title = real ? "Fecha confirmada" : "Estimada: última fecha de resultados más 90 días";
  return (
    <span className={"home-cal-mark " + (real ? "ok" : "est")} title={title} role="img" aria-label={real ? "Fecha confirmada" : "Fecha estimada"}>
      {real ? "✓" : "~"}
    </span>
  );
}

function FilaResultado(props: {
  name: string;
  ticker: string;
  resultado: Resultado;
  onOpenEmpresa?: (ticker: string) => void;
}) {
  const body = (
    <>
      <span className="home-cal-who">
        <span className="home-cal-name" title={props.name}>{props.name}</span>
        <span className="home-cal-ticker">{props.ticker}</span>
      </span>
      <span className="home-cal-when">
        <span className="home-cal-date">{fechaCorta(props.resultado.iso)}</span>
        <MarcaFecha kind={props.resultado.kind} />
      </span>
    </>
  );
  if (props.onOpenEmpresa) {
    return (
      <button type="button" className="home-cal-row" onClick={() => props.onOpenEmpresa?.(props.ticker)}>
        {body}
      </button>
    );
  }
  return <div className="home-cal-row">{body}</div>;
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
    <section className="home-rank home-cal" aria-label="Proximos resultados">
      <header className="home-rank-head">
        <h2>Próximos resultados</h2>
        <p className="home-cal-legend">
          <span className="home-cal-mark ok" title="Fecha confirmada" aria-hidden="true">✓</span>
          {" Real"}
          <span aria-hidden="true"> · </span>
          <span className="home-cal-mark est" title="Estimada: última fecha de resultados más 90 días" aria-hidden="true">~</span>
          {" Est."}
        </p>
      </header>
      {proximos.length === 0 ? (
        <p className="home-rank-empty">Sin resultados en los próximos 30 días</p>
      ) : (
        <ol className="home-cal-list">
          {proximos.map((row) => (
            <li key={row.ticker + row.resultado.iso}>
              <FilaResultado name={row.name} ticker={row.ticker} resultado={row.resultado} onOpenEmpresa={props.onOpenEmpresa} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
