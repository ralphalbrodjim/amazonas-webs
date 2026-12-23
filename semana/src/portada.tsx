import { useEffect, useState } from "react";
import { useSync } from "./cloud";
import { formatDay } from "./dates";
import { mondayOfIsoWeek } from "./agendaGrid";
import { ACTIVIDADES, fechasDelMes, formatoCantidad, sumaHecha, type ActividadId } from "./planSemana";
import { fechasSemanaActual, leerPeso, resumenPeriodo, type SemanaCargada } from "./resumenModelo";
import { polvoronAvatar } from "./polvoronAvatar";

const ICONO: Record<ActividadId, string> = { run: "👟", gym: "🏋️", ingles: "🇬🇧", abdominales: "💪", cocinar: "👨‍🍳" };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function Polvoron() {
  return <img className="rev-polvoron" src={polvoronAvatar} alt="Polvorón" />;
}

export function Portada(props: { hoy: string; onOpen: (tab: "dashboard" | "agenda" | "cultura") => void }) {
  const sync = useSync();
  const [weeks, setWeeks] = useState<Record<string, unknown>>({});
  const [peso, setPeso] = useState<unknown>(null);
  useEffect(() => sync.onPrefix("agenda-semana-", (key, value) => {
    setWeeks((current) => current[key] === value ? current : { ...current, [key]: value });
  }), [sync]);
  useEffect(() => sync.onKey("semana-peso", setPeso), [sync]);

  const cargadas: SemanaCargada[] = Object.entries(weeks).flatMap(([key, value]) => {
    const monday = mondayOfIsoWeek(key.startsWith("agenda-semana-") ? key.slice("agenda-semana-".length) : "");
    return monday ? [{ monday, value }] : [];
  });
  const semana = resumenPeriodo(cargadas, fechasSemanaActual(props.hoy));
  const fechasMes = fechasDelMes(props.hoy.slice(0, 7));
  const mes = resumenPeriodo(cargadas, fechasMes);
  const restantes = ACTIVIDADES.map((item) => {
    const hecho = sumaHecha(cargadas, item.id, new Set(fechasMes));
    const falta = Math.max(0, item.metaMes - hecho);
    return { ...item, hecho, falta, pct: Math.round(Math.min(1, hecho / item.metaMes) * 100) };
  }).sort((a, b) => b.falta / b.metaMes - a.falta / a.metaMes);
  const titular = restantes[0];
  const ingles = restantes.find((item) => item.id === "ingles")!;
  const pesoLeido = leerPeso(peso);
  const pesoActual = pesoLeido.entradas[pesoLeido.entradas.length - 1]?.kg;
  const faltanKg = pesoActual !== undefined ? Math.max(0, pesoActual - pesoLeido.objetivoKg) : null;
  const mesNombre = MESES[Number(props.hoy.slice(5, 7)) - 1];
  const kg = (valor: number) => valor.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ticker = [
    "🗞️ SEMANA " + semana.planPct + "%",
    "🎯 " + titular.nombre.toUpperCase() + ": FALTAN " + formatoCantidad(titular.id, titular.falta) + " " + titular.unidad.toUpperCase(),
    "🇬🇧 INGLÉS " + ingles.pct + "%",
    pesoActual !== undefined ? "⚖️ " + kg(pesoActual) + " KG" : "⚖️ PESO POR REGISTRAR",
  ].join("　✦　");

  return (
    <section className="revista" aria-label="Portada de Mi Semana">
      <div className="rev-ticker" aria-hidden="true"><span>{ticker}　✦　{ticker}</span></div>

      <div className="rev-hero">
        <div className="rev-masthead">
          <h2>MI SEMANA</h2>
          <p className="rev-fecha">{formatDay(props.hoy)}</p>
        </div>
        <div className="rev-polvoron-wrap">
          <Polvoron />
          <p className="rev-bocadillo">Esta semana: <b>{semana.planPct}%</b>{semana.planPct >= 70 ? " 🚀" : semana.planPct >= 40 ? " 💪" : " 🔥"}</p>
        </div>
      </div>

      <div className="rev-titulares">
        <article className="rev-titular">
          <p>🎯 Lo que más te queda de {mesNombre}</p>
          <h3>{ICONO[titular.id]} {titular.nombre}: faltan {formatoCantidad(titular.id, titular.falta)} {titular.unidad}</h3>
          <div className="rev-barra"><i style={{ width: titular.pct + "%" }} /></div>
        </article>

        <a className="rev-linea" href="../ingles/">
          <span>🇬🇧 Inglés</span>
          <b>{ingles.pct}%</b>
          <small>faltan {formatoCantidad("ingles", ingles.falta)} min →</small>
        </a>

        <button type="button" className="rev-linea" onClick={() => props.onOpen("dashboard")}>
          <span>⚖️ Peso</span>
          <b>{pesoActual !== undefined ? kg(pesoActual) + " kg" : "—"}</b>
          <small>{faltanKg !== null ? "faltan " + kg(faltanKg) + " kg" : "por registrar"}</small>
        </button>

        <button type="button" className="rev-linea" onClick={() => props.onOpen("dashboard")}>
          <span>🔥 {mesNombre}</span>
          <b>{mes.planPct}%</b>
          <small>{mes.puntos.toLocaleString("es-ES")} pts</small>
        </button>
      </div>

      <nav className="rev-menu" aria-label="Menú principal">
        <button type="button" onClick={() => props.onOpen("agenda")}>📅 Agenda</button>
        <button type="button" onClick={() => props.onOpen("dashboard")}>📊 Progreso</button>
        <a href="../gym/">🏋️ Mi Gym</a>
        <button type="button" onClick={() => props.onOpen("cultura")}>🎭 Cultura</button>
      </nav>
    </section>
  );
}
