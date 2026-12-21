// Cabecera de la ficha segun el formato aprobado:
// precio primero, estrellas grandes dorado limpio sin halo,
// 4 cuadritos dorados entrada/objetivo/CAGR/rentabilidad con
// fechas, ventas con % de variacion, PER medio de 3 anos y
// escenarios visibles.
import type { CompanyView } from "./view";

const DORADO = "#f5c542";

function numero(v: number | null | undefined, dec = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return v.toLocaleString("es-ES", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

function pct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const signo = v > 0 ? "+" : "";
  return signo + numero(v, 1) + " %";
}

function fecha(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function EstrellasGrandes(props: { score: number | null }) {
  const llenas = Math.max(0, Math.min(5, Math.round(props.score ?? 0)));
  return (
    <div
      aria-label={"Puntuacion " + llenas + " de 5"}
      style={{
        fontSize: 34,
        lineHeight: 1,
        letterSpacing: 4,
        color: DORADO,
        textShadow: "none",
      }}
    >
      {"★".repeat(llenas)}
      <span style={{ color: "rgba(245,197,66,0.25)" }}>
        {"★".repeat(5 - llenas)}
      </span>
    </div>
  );
}

function Cuadrito(props: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div
      style={{
        flex: "1 1 140px",
        border: "1px solid " + DORADO,
        borderRadius: 12,
        padding: "10px 12px",
        background: "rgba(245,197,66,0.08)",
      }}
    >
      <div style={{ fontSize: 12, textTransform: "uppercase", color: DORADO }}>
        {props.titulo}
      </div>
      <div style={{ fontSize: 22, fontWeight: 800 }}>{props.valor}</div>
      {props.detalle ? (
        <div style={{ fontSize: 12, opacity: 0.8 }}>{props.detalle}</div>
      ) : null}
    </div>
  );
}

export function FichaCabecera(props: { view: CompanyView; score: number | null }) {
  const v = props.view;
  const moneda = v.currency ?? "";
  const anos = [...v.years].sort((a, b) => a.year - b.year);
  const ultimo = anos[anos.length - 1];
  const anterior = anos[anos.length - 2];
  const variacionVentas =
    ultimo?.sales != null && anterior?.sales
      ? ((ultimo.sales - anterior.sales) / anterior.sales) * 100
      : ultimo?.growth ?? null;
  const pers = anos
    .slice(-3)
    .map((y) => y.per)
    .filter((p): p is number => p !== null && Number.isFinite(p));
  const perMedio = pers.length
    ? pers.reduce((a, b) => a + b, 0) / pers.length
    : null;
  const escenarios = [
    { nombre: "Pesimista", valor: v.target1, rent: v.rent1 },
    { nombre: "Base", valor: v.target3, rent: v.rent3 },
    { nombre: "Máximo", valor: v.maxPrice, rent: null },
  ];
  return (
    <div style={{ display: "grid", gap: 12, margin: "8px 0 14px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 16,
        }}
      >
        <div>
          <div style={{ fontSize: 12, textTransform: "uppercase", opacity: 0.75 }}>
            Precio{fecha(v.priceDate) ? " · " + fecha(v.priceDate) : ""}
          </div>
          <div style={{ fontSize: 40, fontWeight: 900, lineHeight: 1.05 }}>
            {numero(v.price)} {moneda}
          </div>
        </div>
        <EstrellasGrandes score={props.score} />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <Cuadrito
          titulo="Entrada"
          valor={numero(v.avg) + " " + moneda}
          detalle={fecha(v.priceDate)}
        />
        <Cuadrito
          titulo="Objetivo"
          valor={numero(v.target1) + " " + moneda}
          detalle={fecha(v.target1Date)}
        />
        <Cuadrito titulo="CAGR" valor={pct(v.cagr)} detalle={fecha(v.target3Date)} />
        <Cuadrito
          titulo="Rentabilidad"
          valor={pct(v.rent1)}
          detalle={fecha(v.target1Date)}
        />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
        <span>
          Ventas{ultimo ? " " + ultimo.year : ""}:{" "}
          <strong>{ultimo?.sales != null ? numero(ultimo.sales, 0) : "—"}</strong>{" "}
          ({pct(variacionVentas)})
        </span>
        <span>
          PER medio 3 años: <strong>{numero(perMedio, 1)}</strong>
        </span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {escenarios.map((e) => (
          <div
            key={e.nombre}
            style={{
              flex: "1 1 140px",
              border: "1px solid rgba(255,255,255,0.18)",
              borderRadius: 12,
              padding: "10px 12px",
            }}
          >
            <div style={{ fontSize: 12, textTransform: "uppercase", opacity: 0.75 }}>
              Escenario {e.nombre}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              {numero(e.valor)} {moneda}
            </div>
            {e.rent !== null ? <div>{pct(e.rent)}</div> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
