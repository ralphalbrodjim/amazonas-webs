import { earningsOf } from "./detalle-model";
import { fechaDiaMes } from "./format";
import type { EarningsRow } from "./types";

export { earningsOf };

export function ProximosResultados(props: { row: EarningsRow | null }) {
  const row = props.row;
  if (!row?.next_date) return <span className="nd" title={row?.pending_reason || undefined}>Pendiente</span>;
  const label = fechaDiaMes(row.next_date);
  if (!label) return <span className="nd" title={row.pending_reason || undefined}>Pendiente</span>;
  const title = [row.source, row.time_of_day].filter(Boolean).join(" · ") || undefined;
  return <span title={title} style={{ whiteSpace: "nowrap" }}>{label}{row.certainty === "estimated" ? <span className="stamp"> est.</span> : null}</span>;
}
