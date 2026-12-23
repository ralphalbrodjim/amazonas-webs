import { useEffect, useState } from "react";
import { useSync } from "./cloud";
import { addDay, formatDay } from "./dates";
import { mondayOfIsoWeek } from "./agendaGrid";
import { ACTIVIDADES, celdaDe, fechasDelMes, formatoCantidad, lunesDe, planNumero, sumaHecha, tienePlan, type ActividadId } from "./planSemana";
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
  const tareasDe = (fecha: string) => {
    const lunes = lunesDe(fecha);
    const semanaDia = cargadas.find((item) => item.monday === lunes)?.value;
    const tareas = ACTIVIDADES.flatMap((item) => {
      const celda = celdaDe(semanaDia, lunes, fecha, item.id);
      if (!tienePlan(celda)) return [];
      const cantidad = item.id === "run" ? formatoCantidad(item.id, planNumero(celda)) + " km" : formatoCantidad(item.id, planNumero(celda)) + (item.unidad === "min" ? "′" : " reps");
      return [{ id: item.id as string, texto: ICONO[item.id] + " " + cantidad, hecha: celda.realizada }];
    });
    const otros = celdaDe(semanaDia, lunes, fecha, "otros");
    if (tienePlan(otros)) tareas.push({ id: "otros", texto: "📌 " + String(otros.valor_planificado).slice(0, 18), hecha: otros.realizada });
    return tareas;
  };
  const dias = [
    { titulo: "HOY", tareas: tareasDe(props.hoy) },
    { titulo: "MAÑANA", tareas: tareasDe(addDay(props.hoy)) },
  ];
  const mesNombre = MESES[Number(props.hoy.slice(5, 7)) - 1];
  const kg = (valor: number) => valor.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ticker = [
    "🗞️ SEMANA " + semana.planPct + "%",
    "🔥 " + mesNombre.toUpperCase() + " " + mes.planPct + "% · " + mes.puntos.toLocaleString("es-ES") + " PTS",
    ...restantes.map((item) => ICONO[item.id] + " " + item.nombre.toUpperCase() + ": FALTAN " + formatoCantidad(item.id, item.falta) + " " + item.unidad.toUpperCase() + " (" + item.pct + "%)"),
    pesoActual !== undefined ? "⚖️ PESO " + kg(pesoActual) + " KG · FALTAN " + kg(faltanKg ?? 0) + " KG" : "⚖️ PESO POR REGISTRAR",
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
          <div className="rev-polvoron-col">
            <Polvoron />
            <p className="rev-bocadillo">Esta semana: <b>{semana.planPct}%</b>{semana.planPct >= 70 ? " 🚀" : semana.planPct >= 40 ? " 💪" : " 🔥"}</p>
          </div>
          <div className="rev-dias">
            {dias.map((dia) => (
              <div key={dia.titulo} className="rev-hoy" aria-label={"Tareas de " + dia.titulo.toLowerCase()}>
                <p className="rev-hoy-titulo">{dia.titulo}</p>
                {dia.tareas.length === 0
                  ? <span className="rev-chip">🌙 Sin plan</span>
                  : dia.tareas.map((tarea) => (
                    <span key={tarea.id} className={"rev-chip" + (tarea.hecha ? " hecha" : "")}>{tarea.texto}{tarea.hecha ? " ✓" : ""}</span>
                  ))}
              </div>
            ))}
          </div>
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

      <section className="rev-mes" aria-label={"Mi mes de " + mesNombre}>
        <div className="rev-mes-cabecera">
          <h3>📆 MI MES · {mesNombre}</h3>
          <b>{mes.planPct}%</b>
        </div>
        <div className="rev-mes-lista">
          {restantes.map((item) => (
            <div key={item.id} className="rev-mes-fila">
              <span>{ICONO[item.id]} {item.nombre}</span>
              <div className="rev-barra"><i style={{ width: item.pct + "%" }} /></div>
              <b>{item.pct}%</b>
              <small>faltan {formatoCantidad(item.id, item.falta)} {item.unidad}</small>
            </div>
          ))}
          <div className="rev-mes-fila">
            <span>⚖️ Peso</span>
            <div className="rev-barra"><i style={{ width: (faltanKg === 0 ? 100 : 0) + "%" }} /></div>
            <b>{pesoActual !== undefined ? kg(pesoActual) + " kg" : "—"}</b>
            <small>{faltanKg !== null ? "faltan " + kg(faltanKg) + " kg" : "por registrar"}</small>
          </div>
        </div>
      </section>

      <nav className="rev-menu" aria-label="Menú principal">
        <button type="button" onClick={() => props.onOpen("agenda")}>📅 Agenda</button>
        <button type="button" onClick={() => props.onOpen("dashboard")}>📊 Progreso</button>
        <a href="../gym/">🏋️ Mi Gym</a>
        <button type="button" onClick={() => props.onOpen("cultura")}>🎭 Cultura</button>
      </nav>
    </section>
  );
}
