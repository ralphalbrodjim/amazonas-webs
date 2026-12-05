import type { FilaEscenario, FilaRentabilidad, ResumenEstructurado } from "./resumen";

const COLOR: Record<string, string> = { bajista: "#FF5A4F", central: "#F5A623", optimista: "#3DDC97" };
const PUNTO: Record<string, string> = { bajista: "🔴", central: "🟡", optimista: "🟢" };

function simbolo(moneda: string | null): string {
  const code = (moneda || "").trim().toUpperCase();
  if (code === "USD" || code === "$" || code === "US$") return "$";
  if (code === "EUR" || code === "€") return "€";
  if (code === "GBP" || code === "£") return "£";
  return code ? code + " " : "";
}

function cantidad(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const digits = Number.isInteger(value) ? 0 : 2;
  return value.toLocaleString("es-ES", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function dinero(value: number | null, moneda: string | null, signed = false): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = signed && value > 0 ? "+" : "";
  return sign + simbolo(moneda) + cantidad(value);
}

function porcentaje(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const digits = Number.isInteger(value) ? 0 : 1;
  const sign = value > 0 ? "+" : "";
  return sign + value.toLocaleString("es-ES", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + " %";
}

function titulo(nombre: string): string {
  if (!nombre) return "—";
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

function tono(nombre: string): string | undefined {
  return COLOR[nombre.toLowerCase()];
}

export function ResumenFinalBloque(props: { datos: ResumenEstructurado }) {
  const datos = props.datos;
  const moneda = datos.moneda;
  const anos = datos.proyeccion.map((row) => row.anio);
  const rango = anos.length > 0 ? anos[0] + (anos.length > 1 ? "–" + anos[anos.length - 1] : "") : "";
  return (
    <section className="rf" aria-label="Resumen final">
      <h3 className="rf-titulo">{rango ? "Valoración (" + rango + ")" : "Valoración"}</h3>
      <div className="rf-kpis">
        <div><span>Precio actual</span><b>{dinero(datos.precio_actual, moneda)}</b></div>
        <div><span>FCF normalizado</span><b className="rf-green">{datos.fcf_normalizado_m === null ? "—" : cantidad(datos.fcf_normalizado_m) + " M"}</b></div>
        <div><span>FCF / acción</span><b className="rf-sm">{dinero(datos.fcf_accion, moneda)}</b></div>
        <div><span>Crecimiento FCF anual</span><b className="rf-sm">{datos.crecimiento_fcf_pct === null ? "—" : cantidad(datos.crecimiento_fcf_pct) + " %"}</b></div>
      </div>
      <h3>1. Proyección de generación de caja</h3>
      <table>
        <thead>
          <tr><th>Indicador</th>{anos.map((anio) => <th key={anio}>{anio}</th>)}</tr>
        </thead>
        <tbody>
          <tr><td>FCF ({simbolo(moneda)}M)</td>{datos.proyeccion.map((row) => <td key={row.anio}>{cantidad(row.fcf_m)}</td>)}</tr>
          <tr><td>FCF/acción</td>{datos.proyeccion.map((row) => <td key={row.anio}>{cantidad(row.fcf_accion)}</td>)}</tr>
        </tbody>
      </table>
      <h3>2. Valoración por múltiplos FCF</h3>
      <table>
        <thead>
          <tr><th>Escenario</th><th>Múltiplo</th><th>Hoy</th><th>2027</th><th>2028</th><th>2029</th></tr>
        </thead>
        <tbody>
          {datos.escenarios.map((row: FilaEscenario) => (
            <tr key={row.nombre}>
              <td style={{ color: tono(row.nombre) }}>{titulo(row.nombre)}</td>
              <td>{row.multiplo === null ? "—" : cantidad(row.multiplo) + "x"}</td>
              <td>{dinero(row.hoy, moneda)}</td>
              <td>{dinero(row.p2027, moneda)}</td>
              <td>{dinero(row.p2028, moneda)}</td>
              <td>{dinero(row.p2029, moneda)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>3. Rentabilidad desde el precio actual</h3>
      <p className="rf-ref">Precio de referencia: {dinero(datos.precio_actual, moneda)}</p>
      <table>
        <thead>
          <tr><th>Escenario</th><th>Precio 2029</th><th>Ganancia / acción</th><th>Rentabilidad</th></tr>
        </thead>
        <tbody>
          {datos.rentabilidad.map((row: FilaRentabilidad) => (
            <tr key={row.escenario}>
              <td>{PUNTO[row.escenario.toLowerCase()] ?? ""} {titulo(row.escenario)}</td>
              <td>{dinero(row.precio_2029, moneda)}</td>
              <td>{dinero(row.ganancia_accion, moneda, true)}</td>
              <td>{porcentaje(row.rentabilidad_pct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>4. Hipótesis de valoración</h3>
      {datos.hipotesis.length === 0 ? <p className="rf-ref">—</p> : <ul>{datos.hipotesis.map((item) => <li key={item}>{item}</li>)}</ul>}
    </section>
  );
}
