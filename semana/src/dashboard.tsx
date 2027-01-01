import { useEffect, useState } from "react";
import { useSync } from "./cloud";
import { formatDay, madridToday, shiftDay } from "./dates";
import { mondayOfIsoWeek, weekStorageKey } from "./agendaGrid";
import { ACTIVIDADES, INICIO, actividadDe, celdaDe, desplazar, fechasDelMes, fechasEntre, formatoCantidad, hechoNumero, lunesDe, objetivoAnio, objetivoDe, ponerHecho, puntosDe, ratio, tienePlan, type ActividadId } from "./planSemana";
import { leerPeso, pesoValido, registrarPeso } from "./resumenModelo";
import { PuntosPorMes } from "./puntosMes";
import { PesoEvolucion } from "./pesoEvolucion";
import { RockyPlan } from "./rockyPlan";
import { RunVs2026 } from "./runVs2026";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

type Vista = "semana" | "mes" | "ano";

type SemanaCargada = { monday: string; value: unknown };

function semanasDe(weeks: Record<string, unknown>): SemanaCargada[] {
  return Object.entries(weeks).flatMap(([key, value]) => {
    const id = key.startsWith("agenda-semana-") ? key.slice("agenda-semana-".length) : "";
    const monday = mondayOfIsoWeek(id);
    return monday ? [{ monday, value }] : [];
  });
}

function mondaysHasta(hoy: string): string[] {
  const start = lunesDe(INICIO);
  const end = lunesDe(hoy);
  const list: string[] = [];
  for (let day = start; day <= end; day = desplazar(day, 7)) list.push(day);
  return list;
}

function mesesHasta(hoy: string): string[] {
  const list: string[] = [];
  let cursor = INICIO.slice(0, 7);
  const last = hoy.slice(0, 7);
  while (cursor <= last) {
    list.push(cursor);
    const [year, month] = cursor.split("-").map(Number);
    const next = new Date(Date.UTC(year, month, 1));
    cursor = next.toISOString().slice(0, 7);
  }
  return list;
}

function aniosHasta(hoy: string): number[] {
  const list: number[] = [];
  for (let year = 2026; year <= Number(hoy.slice(0, 4)); year += 1) list.push(year);
  return list;
}

function diasAnio(year: number): string[] {
  const from = year === 2026 ? INICIO : year + "-01-01";
  const to = year + "-12-31";
  return fechasEntre(from, to);
}

function etiquetaSemana(monday: string, hoy: string): string {
  const sunday = desplazar(monday, 6);
  const actual = lunesDe(hoy) === monday ? " (Actual)" : "";
  return monday.slice(8) + "–" + sunday.slice(8) + " " + MESES[Number(sunday.slice(5, 7)) - 1].slice(0, 3) + actual;
}

export function Dashboard(props: { hoy?: string }) {
  const hoy = props.hoy ?? madridToday();
  const sync = useSync();
  const [weeks, setWeeks] = useState<Record<string, unknown>>({});
  const [peso, setPeso] = useState<unknown>(null);
  const [pesoListo, setPesoListo] = useState(false);
  const [vista, setVista] = useState<Vista>("semana");
  const [historicoAbierto, setHistoricoAbierto] = useState(false);
  const [actividad, setActividad] = useState<ActividadId>("run");
  const [pesoKg, setPesoKg] = useState("");
  const [pesoFecha, setPesoFecha] = useState(hoy);
  const [pesoMsg, setPesoMsg] = useState("");
  useEffect(() => sync.onPrefix("agenda-semana-", (key, value) => {
    setWeeks((current) => current[key] === value ? current : { ...current, [key]: value });
  }), [sync]);
  useEffect(() => sync.onKey("semana-peso", (value) => { setPeso(value); setPesoListo(true); }), [sync]);
  const cargadas = semanasDe(weeks);
  const spec = actividadDe(actividad);
  const manana = shiftDay(hoy, 1);

  function fechasVista(): string[] {
    if (vista === "semana") return fechasEntre(lunesDe(hoy), desplazar(lunesDe(hoy), 6)).filter((day) => day >= INICIO);
    if (vista === "mes") return fechasDelMes(hoy.slice(0, 7));
    return diasAnio(Number(hoy.slice(0, 4)));
  }
  const periodo = fechasVista();
  const hecho = cargadas.reduce((sum, week) => sum + periodo.reduce((inner, fecha) => lunesDe(fecha) === week.monday ? inner + hechoNumero(celdaDe(week.value, week.monday, fecha, actividad)) : inner, 0), 0);
  const objetivo = vista === "ano" ? objetivoAnio(actividad, Number(hoy.slice(0, 4))) : objetivoDe(actividad, periodo);
  const pct = Math.round(Math.min(1, ratio(hecho, objetivo)) * 100);
  const puntos = puntosDe(cargadas, periodo);

  function porcentajeActividad(id: ActividadId): number {
    const hechoId = cargadas.reduce((sum, week) => sum + periodo.reduce((inner, fecha) => lunesDe(fecha) === week.monday ? inner + hechoNumero(celdaDe(week.value, week.monday, fecha, id)) : inner, 0), 0);
    const objetivoId = vista === "ano" ? objetivoAnio(id, Number(hoy.slice(0, 4))) : objetivoDe(id, periodo);
    return Math.round(Math.min(1, ratio(hechoId, objetivoId)) * 100);
  }

  const filas = filasDe(vista, hoy, actividad, cargadas);
  const lunesActual = lunesDe(hoy);
  const filasVisibles = vista === "semana"
    ? filas.filter((fila, indice) => fila.id === lunesActual || (historicoAbierto && indice >= 1 && indice <= 3))
    : filas;
  const hayHistorico = vista === "semana" && filas.length > 1;

  function marcar(fecha: string, id: ActividadId) {
    const monday = lunesDe(fecha);
    const key = weekStorageKey(monday);
    const raw = weeks[key];
    const celda = celdaDe(raw, monday, fecha, id);
    const next = ponerHecho(raw, monday, fecha, id, !celda.realizada, new Date().toISOString());
    sync.push(key, next);
    setWeeks((current) => ({ ...current, [key]: next }));
  }

  const pesoLeido = leerPeso(peso);

  function guardarPeso() {
    const kg = Number(String(pesoKg).replace(",", "."));
    if (!pesoValido(kg)) { setPesoMsg("Escribe un peso entre 40 y 200 kg."); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pesoFecha)) { setPesoMsg("Elige una fecha."); return; }
    const next = registrarPeso(peso, pesoFecha, Math.round(kg * 10) / 10);
    sync.push("semana-peso", next);
    setPeso(next);
    setPesoKg("");
    setPesoMsg("Peso guardado.");
  }

  const icono: Record<ActividadId, string> = { run: "👟", gym: "🏋️", ingles: "🇬🇧", abdominales: "💪", cocinar: "👨‍🍳" };
  return (
    <section className="dash">
      <header className="dash-head">
        <h2><span className="cal" aria-hidden="true">📅</span> Mi Semana<small>Resumen de progreso</small></h2>
        <div className="dash-pills">
          {ACTIVIDADES.map((item) => {
            const avance = porcentajeActividad(item.id);
            return (
              <div key={item.id} className="act-slot">
                <button type="button" data-act={item.id} className={item.id === actividad ? "on" : ""} aria-label={item.nombre + " (" + item.unidad + ")"} title={item.nombre + " (" + item.unidad + ")"} onClick={() => setActividad(item.id)}><span className="act-ico" aria-hidden="true">{icono[item.id]}</span></button>
                <span className="act-meter" data-act={item.id}>
                  <span className="act-track" aria-hidden="true"><i style={{ width: avance + "%" }} /></span>
                  <span className="act-pct"><span className="sr">{item.nombre}: </span>{avance}%</span>
                </span>
              </div>
            );
          })}
        </div>
      </header>
      <div className="dash-body">
        <div className="dash-switch" role="tablist">
          {([["semana", "Semana"], ["mes", "Mes"], ["ano", "Año"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={vista === id} className={vista === id ? "on" : ""} onClick={() => { setVista(id); setHistoricoAbierto(false); }}>{label}</button>
          ))}
        </div>
        <div className="dash-main">
          <p className="dash-kicker">Progreso {vista === "semana" ? "semanal" : vista === "mes" ? "mensual" : "anual"} · {spec.nombre} ({spec.unidad})</p>
          <div className="dash-progress">
            <div className={"dash-bar" + (pct >= 28 ? " lleno" : "")}>
              <i style={{ width: pct + "%" }} />
              <b>{formatoCantidad(actividad, hecho)} {spec.unidad}<em>{pct}%</em></b>
            </div>
            <div className="dash-obj"><span>Objetivo</span><b>{formatoCantidad(actividad, objetivo)} {spec.unidad}</b></div>
          </div>
          {actividad === "run" && vista === "ano" ? <RunVs2026 weeks={cargadas} hoy={hoy} /> : null}
          <div className="dash-scroll">
            <table className="dash-table">
              <thead>
                <tr><th>{vista === "mes" ? "Mes" : vista === "ano" ? "Año" : "Semana"}</th><th>Real</th><th>Objetivo</th><th>%</th><th>Acumulado</th></tr>
              </thead>
              <tbody>
                {filasVisibles.map((fila) => (
                  <tr key={fila.id} className={vista === "semana" && fila.id === lunesActual ? "dash-fila-actual" : undefined}>
                    <td>{fila.label}</td>
                    <td>{formatoCantidad(actividad, fila.real)}</td>
                    <td>{formatoCantidad(actividad, fila.objetivo)}</td>
                    <td><span className="dash-ring" style={{ background: "conic-gradient(#22C55E " + fila.pct + "%, #D5E6DA 0)" }}><span>{fila.pct}%</span></span></td>
                    <td className="dash-acum"><span className="dash-acc"><i style={{ width: fila.acumulado + "%" }} /></span><small>{formatoCantidad(actividad, fila.suma)} / {formatoCantidad(actividad, fila.sumaObjetivo)}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hayHistorico ? (
            <button type="button" className="dash-historico-btn" aria-expanded={historicoAbierto} onClick={() => setHistoricoAbierto((abierto) => !abierto)}>
              {historicoAbierto ? "Ocultar histórico" : "Ver histórico"}
            </button>
          ) : null}
        </div>
      </div>
      <div className="dash-low">
        <article className="dash-puntos">
          <span className="trofeo" aria-hidden="true">🏆</span>
          <div>
            <span>Puntos acumulados</span>
            <b>{Math.round(puntos.puntos).toLocaleString("es-ES")} pts</b>
            <small>Objetivo: {Math.round(puntos.objetivo).toLocaleString("es-ES")} pts</small>
            <div className="dash-puntos-bar">
              <span className="dash-acc"><i style={{ width: (puntos.objetivo > 0 ? Math.min(100, Math.round((puntos.puntos / puntos.objetivo) * 100)) : 0) + "%" }} /></span>
              <strong>{puntos.objetivo > 0 ? Math.round((puntos.puntos / puntos.objetivo) * 100) : 0}%</strong>
            </div>
          </div>
        </article>
        <article className="dash-plan">
          <h3>Plan de hoy y mañana</h3>
          <div className="dash-dias">
            {[hoy, manana].map((fecha) => {
              const planes = ACTIVIDADES.filter((item) => tienePlan(celdaDe(weeks[weekStorageKey(lunesDe(fecha))], lunesDe(fecha), fecha, item.id)));
              return (
                <div key={fecha} className={fecha === hoy ? "dash-dia hoy" : "dash-dia"}>
                  <b>{fecha === hoy ? <em className="hoy-badge">HOY</em> : "Mañana"} · {formatDay(fecha).replace(",", "").replace(/^./, (letra) => letra.toLowerCase())}</b>
                  {planes.length === 0 ? <p>Sin plan</p> : planes.map((item) => {
                    const celda = celdaDe(weeks[weekStorageKey(lunesDe(fecha))], lunesDe(fecha), fecha, item.id);
                    const valor = typeof celda.valor_planificado === "number" ? celda.valor_planificado : 0;
                    return (
                      <p key={item.id}>
                        <span aria-hidden="true">{icono[item.id]}</span>
                        <span>{item.nombre}: {formatoCantidad(item.id, valor)} {item.unidad}</span>
                        <button type="button" onClick={() => marcar(fecha, item.id)}>{celda.realizada ? "✓ Hecho" : "✓ Marcar hecho"}</button>
                      </p>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </article>
        <PuntosPorMes weeks={cargadas} hoy={hoy} />
        <article className="dash-peso">
          <h3>Peso – Evolución</h3>
          <PesoEvolucion objetivo={pesoLeido.objetivoKg} entradas={pesoLeido.entradas} />
          <form className="peso-alta" onSubmit={(event) => { event.preventDefault(); guardarPeso(); }}>
            <label>Fecha
              <input type="date" value={pesoFecha} onChange={(event) => setPesoFecha(event.target.value)} />
            </label>
            <label>Peso (kg)
              <input inputMode="decimal" value={pesoKg} placeholder="85,2" onChange={(event) => setPesoKg(event.target.value)} />
            </label>
            <button type="submit" disabled={!pesoListo}>Registrar</button>
          </form>
          {pesoMsg ? <p className="peso-alta-msg">{pesoMsg}</p> : null}
        </article>
        <RockyPlan weeks={cargadas} peso={peso} hoy={hoy} />
      </div>
    </section>
  );
}

function filasDe(vista: Vista, hoy: string, id: ActividadId, weeks: SemanaCargada[]) {
  const rows = vista === "semana"
    ? mondaysHasta(hoy).map((monday) => ({ id: monday, label: etiquetaSemana(monday, hoy), fechas: fechasEntre(monday, desplazar(monday, 6)).filter((day) => day >= INICIO) }))
    : vista === "mes"
      ? mesesHasta(hoy).map((mes) => ({ id: mes, label: MESES[Number(mes.slice(5, 7)) - 1], fechas: fechasDelMes(mes) }))
      : aniosHasta(hoy).map((year) => ({ id: String(year), label: String(year), fechas: diasAnio(year) }));
  let suma = 0;
  let sumaObjetivo = 0;
  return rows.map((row) => {
    const real = weeks.reduce((total, week) => total + row.fechas.reduce((inner, fecha) => lunesDe(fecha) === week.monday ? inner + hechoNumero(celdaDe(week.value, week.monday, fecha, id)) : inner, 0), 0);
    const objetivo = vista === "ano" ? objetivoAnio(id, Number(row.id)) : objetivoDe(id, row.fechas);
    suma += real;
    sumaObjetivo += objetivo;
    return { ...row, real, objetivo, pct: Math.round(Math.min(1, ratio(real, objetivo)) * 100), suma, sumaObjetivo, acumulado: sumaObjetivo > 0 ? Math.round(Math.min(1, suma / sumaObjetivo) * 100) : 0 };
  }).reverse();
}

export { leerPeso } from "./resumenModelo";
