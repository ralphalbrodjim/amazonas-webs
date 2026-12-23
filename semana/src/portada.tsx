import { useEffect, useState } from "react";
import { useSync } from "./cloud";
import { formatDay, shiftDay } from "./dates";
import { mondayOfIsoWeek, weekStorageKey } from "./agendaGrid";
import { ACTIVIDADES, celdaDe, fechasDelMes, formatoCantidad, lunesDe, sumaHecha, tienePlan, type ActividadId } from "./planSemana";
import { fechasSemanaActual, leerPeso, resumenPeriodo, type SemanaCargada } from "./resumenModelo";

const ICONO: Record<ActividadId, string> = { run: "👟", gym: "🏋️", ingles: "🇬🇧", abdominales: "💪", cocinar: "👨‍🍳" };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function Polvoron() {
  return (
    <svg className="rev-polvoron" viewBox="0 0 120 120" role="img" aria-label="Polvorón">
      <circle cx="60" cy="52" r="38" fill="#FFF7E8" stroke="#17324D" strokeWidth="4" />
      <circle cx="46" cy="48" r="5" fill="#17324D" />
      <circle cx="74" cy="48" r="5" fill="#17324D" />
      <circle cx="48" cy="46" r="1.8" fill="#fff" />
      <circle cx="76" cy="46" r="1.8" fill="#fff" />
      <ellipse cx="38" cy="62" rx="7" ry="4.5" fill="#FF9DB1" />
      <ellipse cx="82" cy="62" rx="7" ry="4.5" fill="#FF9DB1" />
      <path d="M48 64q12 10 24 0" fill="none" stroke="#17324D" strokeWidth="4" strokeLinecap="round" />
      <circle className="rev-bola" cx="60" cy="102" r="13" fill="#2F7DFF" stroke="#17324D" strokeWidth="4" />
      <circle cx="55" cy="97" r="3.5" fill="#BFE0FF" />
    </svg>
  );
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
  const manana = shiftDay(props.hoy, 1);
  const planDe = (fecha: string) => ACTIVIDADES.filter((item) => tienePlan(celdaDe(weeks[weekStorageKey(lunesDe(fecha))], lunesDe(fecha), fecha, item.id)))
    .map((item) => {
      const celda = celdaDe(weeks[weekStorageKey(lunesDe(fecha))], lunesDe(fecha), fecha, item.id);
      const valor = typeof celda.valor_planificado === "number" ? celda.valor_planificado : 0;
      return ICONO[item.id] + " " + item.nombre + " " + formatoCantidad(item.id, valor) + " " + item.unidad + (celda.realizada ? " ✓" : "");
    });
  const hoyPlan = planDe(props.hoy);
  const mananaPlan = planDe(manana);
  const mesNombre = MESES[Number(props.hoy.slice(5, 7)) - 1];
  const ticker = [
    "🗞️ ESTA SEMANA " + semana.planPct + "% DEL PLAN",
    "🎯 LO QUE MÁS QUEDA DEL MES: " + titular.nombre.toUpperCase() + " " + formatoCantidad(titular.id, titular.falta) + " " + titular.unidad.toUpperCase(),
    "🇬🇧 INGLÉS " + ingles.pct + "%",
    pesoActual !== undefined ? "⚖️ PESO " + pesoActual.toLocaleString("es-ES", { minimumFractionDigits: 1 }) + " KG" : "⚖️ PESO POR REGISTRAR",
    "🔥 " + mes.puntos.toLocaleString("es-ES") + " PTS EN " + mesNombre.toUpperCase(),
  ].join("　✦　");

  return (
    <section className="revista" aria-label="Portada de Mi Semana">
      <div className="rev-ticker" aria-hidden="true"><span>{ticker}　✦　{ticker}</span></div>
      <div className="rev-hero">
        <div className="rev-masthead">
          <p className="rev-kicker">Amazonas presenta</p>
          <h2>MI SEMANA</h2>
          <p className="rev-fecha">{formatDay(props.hoy)} · Edición en directo</p>
        </div>
        <div className="rev-polvoron-wrap">
          <Polvoron />
          <p className="rev-bocadillo">¡Alberto! Esta semana llevas el <b>{semana.planPct}%</b> del plan. {semana.planPct >= 70 ? "¡Vas lanzado! 🚀" : semana.planPct >= 40 ? "Buen ritmo, a seguir. 💪" : "Aún hay margen, ¡a por ello! 🔥"}</p>
        </div>
      </div>

      <article className="rev-titular">
        <p>🎯 Lo más importante que te queda de {mesNombre}</p>
        <h3>{ICONO[titular.id]} {titular.nombre}: te faltan {formatoCantidad(titular.id, titular.falta)} {titular.unidad}</h3>
        <div className="rev-barra"><i style={{ width: titular.pct + "%" }} /></div>
        <small>{titular.pct}% hecho · {formatoCantidad(titular.id, titular.hecho)} de {formatoCantidad(titular.id, titular.metaMes)} {titular.unidad} · Mes al {mes.planPct}%</small>
      </article>

      <div className="rev-grid">
        <article className="rev-card rev-semana">
          <h3>📅 Esta semana · {semana.planPct}%</h3>
          <div className="rev-chips">
            {semana.actividades.map((item) => <span key={item.id}>{ICONO[item.id]} {item.nombre} <b>{item.pct}%</b></span>)}
          </div>
          <p><b>Hoy:</b> {hoyPlan.length ? hoyPlan.join(" · ") : "sin plan"}</p>
          <p><b>Mañana:</b> {mananaPlan.length ? mananaPlan.join(" · ") : "sin plan"}</p>
        </article>
        <article className="rev-card rev-peso">
          <h3>⚖️ Peso</h3>
          <p className="rev-num">{pesoActual !== undefined ? pesoActual.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " kg" : "—"}</p>
          <p>Objetivo {pesoLeido.objetivoKg.toLocaleString("es-ES", { minimumFractionDigits: 1 })} kg{faltanKg !== null ? " · faltan " + faltanKg.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " kg" : ""}</p>
        </article>
        <article className="rev-card rev-ingles">
          <h3>🇬🇧 Inglés · {ingles.pct}%</h3>
          <div className="rev-barra"><i style={{ width: ingles.pct + "%" }} /></div>
          <p>{formatoCantidad("ingles", ingles.hecho)} de {formatoCantidad("ingles", ingles.metaMes)} min en {mesNombre} · faltan {formatoCantidad("ingles", ingles.falta)} min</p>
          <a href="../ingles/">Abrir The Cambridge House →</a>
        </article>
        <article className="rev-card rev-resto">
          <h3>🗂️ Resto del mes</h3>
          <ul>
            {restantes.slice(1).map((item) => <li key={item.id}>{ICONO[item.id]} {item.nombre}: <b>{formatoCantidad(item.id, item.falta)} {item.unidad}</b> · {item.pct}%</li>)}
          </ul>
        </article>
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
