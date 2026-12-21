// Cabecera de la ficha segun el diseno aprobado (Oracle):
// fondo azul oscuro, precio primero grande con cierre y barra
// de objetivo dic 2029, estrellas grandes dorado limpio sin
// halo, 4 cuadritos dorados con fechas, ventas por ano con %
// de variacion, PER medio de 3 anos destacado y escenarios
// pesimista/base/optimista visibles. Fondos azules claritos.
import type { CompanyView } from "./view";

const DORADO = "#f5c542";
const AZUL_CLARO = "rgba(120,180,255,0.14)";

function numero(v: number | null | undefined, dec = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return v.toLocaleString("es-ES", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

function pct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return (v > 0 ? "+" : "") + numero(v, 1) + " %";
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
        fontSize: 36,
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

function Cuadrito(props: { titulo: string; valor: string; grande?: boolean }) {
  return (
    <div
      style={{
        flex: "1 1 150px",
        border: "1px solid " + DORADO,
        borderRadius: 12,
        padding: "12px 14px",
        background: AZUL_CLARO,
      }}
    >
      <div style={{ fontSize: 12, textTransform: "uppercase", color: DORADO }}>
        {props.titulo}
      </div>
      <div style={{ fontSize: props.grande ? 30 : 24, fontWeight: 900 }}>
        {props.valor}
      </div>
    </div>
  );
}

export function FichaCabecera(props: {
  view: CompanyView;
  score: number | null;
}) {
  const v = props.view;
  const moneda = v.priceCurrency;
  const anos = [...v.years].sort((a, b) =>
    a.fiscal_label.localeCompare(b.fiscal_label, "es", { numeric: true }),
  );
  const pers = anos
    .slice(-3)
    .map((y) => y.per)
    .filter((p): p is number => p !== null && Number.isFinite(p));
  const perMedio = pers.length
    ? pers.reduce((a, b) => a + b, 0) / pers.length
    : null;
  const progreso =
    v.price !== null && v.target3 && v.target3 > 0
      ? Math.max(0, Math.min(100, (v.price / v.target3) * 100))
      : 0;
  const escenarios = [
    { nombre: "Pesimista", valor: v.target1, rent: v.rent1 },
    { nombre: "Base", valor: v.target3, rent: v.rent3 },
    { nombre: "Optimista", valor: v.maxPrice, rent: null },
  ];
  return (
    <div style={{ display: "grid", gap: 12, margin: "8px 0 14px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 18,
        }}
      >
        <div style={{ minWidth: 220, flex: "1 1 260px" }}>
          <div style={{ fontSize: 12, textTransform: "uppercase", opacity: 0.75 }}>
            Precio · cierre {fecha(v.priceDate)}
          </div>
          <div style={{ fontSize: 44, fontWeight: 900, lineHeight: 1.05 }}>
            {numero(v.price)} {moneda}
          </div>
          <div
            aria-label="Barra de objetivo dic 2029"
            style={{
              height: 10,
              borderRadius: 999,
              background: "rgba(255,255,255,0.15)",
              overflow: "hidden",
              marginTop: 8,
            }}
          >
            <div
              style={{
                width: progreso + "%",
                height: "100%",
                background: DORADO,
              }}
            />
          </div>
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
            Objetivo dic 2029: {numero(v.target3)} {moneda} ({pct(v.rent3)})
          </div>
        </div>
        <EstrellasGrandes score={props.score} />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <Cuadrito titulo="Entrada · dic 2026" valor={numero(v.avg) + " " + moneda} />
        <Cuadrito titulo="Objetivo · dic 2029" valor={numero(v.target3) + " " + moneda} />
        <Cuadrito titulo="CAGR base · 2026→2029" valor={pct(v.cagr)} grande />
        <Cuadrito titulo="Rentabilidad · dic 2027" valor={pct(v.rent1)} />
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          background: AZUL_CLARO,
          borderRadius: 12,
          padding: "10px 14px",
        }}
      >
        <strong style={{ width: "100%" }}>Ventas por año</strong>
        {anos.map((y, i) => {
          const prev = anos[i - 1];
          const variacion =
            y.sales !== null && prev?.sales
              ? ((y.sales - prev.sales) / prev.sales) * 100
              : y.growth;
          return (
            <span key={y.fiscal_label} style={{ flex: "1 1 120px" }}>
              {y.fiscal_label}: <strong>{numero(y.sales, 0)}</strong> ({pct(variacion)})
            </span>
          );
        })}
        <span style={{ width: "100%", fontSize: 18 }}>
          PER medio últimos 3 años: <strong>{numero(perMedio, 1)}</strong>
        </span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {escenarios.map((e) => (
          <div
            key={e.nombre}
            style={{
              flex: "1 1 150px",
              background: AZUL_CLARO,
              border: "1px solid rgba(120,180,255,0.35)",
              borderRadius: 12,
              padding: "12px 14px",
            }}
          >
            <div style={{ fontSize: 12, textTransform: "uppercase", opacity: 0.8 }}>
              Escenario {e.nombre}
            </div>
            <div style={{ fontSize: 24, fontWeight: 900 }}>
              {numero(e.valor)} {moneda}
            </div>
            {e.rent !== null ? <div>{pct(e.rent)}</div> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
