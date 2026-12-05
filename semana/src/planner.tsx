import { useEffect, useRef, useState } from "react";
import { CabeceraFija } from "./cabeceraFija";
import { useSync } from "./cloud";
import { shiftDay, shortDay, weekStart } from "./dates";
import { ACTIVIDADES, DIAS, actividadDe, celdaDe, cumplimiento, etiqueta, formatoCantidad, hechoNumero, objetivoDe, opciones, ponerHecho, ponerPlan, tienePlan, type ActividadId, type CeldaPlan, type ColumnaId } from "./planSemana";
import { weekStorageKey } from "./agendaGrid";

const COLUMNAS: { id: ColumnaId; titulo: string; icono: string }[] = [
  { id: "run", titulo: "Run (km)", icono: "👟" },
  { id: "gym", titulo: "Gym (min)", icono: "🏋️" },
  { id: "ingles", titulo: "Inglés (min)", icono: "🇬🇧" },
  { id: "abdominales", titulo: "Abdominales", icono: "💪" },
  { id: "cocinar", titulo: "Cocinar (min)", icono: "👨‍🍳" },
  { id: "otros", titulo: "Otros", icono: "⭐" },
];

function estado(celda: CeldaPlan): "vacia" | "pendiente" | "hecha" {
  if (celda.realizada) return "hecha";
  return tienePlan(celda) ? "pendiente" : "vacia";
}

export function Planner(props: { hoy: string }) {
  const sync = useSync();
  const [anchor, setAnchor] = useState(props.hoy);
  const monday = weekStart(anchor);
  const key = weekStorageKey(monday);
  const days = DIAS.map((dia, index) => ({ ...dia, fecha: shiftDay(monday, index) }));
  const [raw, setRaw] = useState<unknown>({});
  const rawRef = useRef<unknown>({});
  const [ready, setReady] = useState(false);
  const edited = useRef(false);

  useEffect(() => {
    edited.current = false;
    setReady(false);
    setRaw({});
    rawRef.current = {};
    const offKey = sync.onKey(key, (value) => {
      if (!edited.current) {
        rawRef.current = value ?? {};
        setRaw(value ?? {});
      }
      setReady(true);
    });
    const offReady = sync.onReady(() => setReady(true));
    return () => { offKey(); offReady(); };
  }, [key, sync]);

  function publish(next: unknown) {
    rawRef.current = next;
    setRaw(next);
    sync.push(key, next);
  }

  function cambiarPlan(fecha: string, id: ColumnaId, valor: number | string | null) {
    edited.current = true;
    publish(ponerPlan(rawRef.current, monday, fecha, id, valor));
  }

  function cambiarHecho(fecha: string, id: ColumnaId) {
    edited.current = true;
    const current = celdaDe(rawRef.current, monday, fecha, id);
    publish(ponerHecho(rawRef.current, monday, fecha, id, !current.realizada, new Date().toISOString()));
  }

  const scrollRef = useRef<HTMLDivElement>(null);
  const cabecera = (
    <tr>
      <th>Día</th>
      {COLUMNAS.map((columna) => <th key={columna.id}><span aria-hidden="true">{columna.icono}</span>{columna.titulo}</th>)}
    </tr>
  );
  const hechos = ACTIVIDADES.map((item) => days.reduce((sum, day) => sum + hechoNumero(celdaDe(raw, monday, day.fecha, item.id)), 0));
  const objetivos = ACTIVIDADES.map((item) => objetivoDe(item.id, days.map((day) => day.fecha)));
  const media = Math.round(cumplimiento(hechos, objetivos) * 100);
  const sunday = shiftDay(monday, 6);

  return (
    <section className="mi-semana">
      <header className="semana-top">
        <h2><span className="cal" aria-hidden="true">📅</span> Mi Semana</h2>
        <div className="semana-rango">
          <button type="button" aria-label="Semana anterior" onClick={() => setAnchor(shiftDay(monday, -7))}>‹</button>
          <span>{shortDay(monday)} – {shortDay(sunday)}</span>
          <button type="button" aria-label="Semana siguiente" onClick={() => setAnchor(shiftDay(monday, 7))}>›</button>
        </div>
      </header>
      <CabeceraFija scrollRef={scrollRef}>
        <table className="semana-table">
          <thead>{cabecera}</thead>
        </table>
      </CabeceraFija>
      <div className="semana-scroll" ref={scrollRef}>
        <table className="semana-table">
          <thead>{cabecera}</thead>
          <tbody>
            {days.map((day) => {
              const celdas = COLUMNAS.map((columna) => celdaDe(raw, monday, day.fecha, columna.id));
              const diaHecho = celdas.some((celda) => celda.realizada);
              return (
                <tr key={day.fecha} className={day.fecha === props.hoy ? "hoy" : ""}>
                  <th scope="row">
                    <span className={diaHecho ? "dia-check on" : "dia-check"} aria-hidden="true">{diaHecho ? "✓" : ""}</span>
                    <span>
                      <b>{day.label}</b>
                      <small>{shortDay(day.fecha)}</small>
                      {day.fecha === props.hoy ? <em className="hoy-badge">HOY</em> : null}
                    </span>
                  </th>
                  {COLUMNAS.map((columna) => {
                    const id = columna.id;
                    const act: ActividadId | null = id === "otros" ? null : id;
                    const celda = celdaDe(raw, monday, day.fecha, id);
                    const modo = estado(celda);
                    const spec = act ? actividadDe(act) : null;
                    return (
                      <td key={id}>
                        <div className="semana-celda">
                          <button type="button" className={"mini-check " + modo} aria-label={(modo === "hecha" ? "Desmarcar " : "Marcar hecho ") + columna.titulo + " " + day.label} disabled={!ready} onClick={() => cambiarHecho(day.fecha, id)}>{modo === "hecha" || modo === "pendiente" ? "✓" : ""}</button>
                          {spec ? (
                            <select aria-label={columna.titulo + ", " + day.label} value={String(typeof celda.valor_planificado === "number" ? celda.valor_planificado : 0)} disabled={!ready} onChange={(event) => { if (act) cambiarPlan(day.fecha, act, Number(event.target.value) || null); }}>
                              {opciones(spec.paso, spec.max).map((opcion) => (
                                <option key={opcion} value={String(opcion)}>{opcion === 0 || !act ? "—" : formatoCantidad(act, opcion)}</option>
                              ))}
                            </select>
                          ) : (
                            <input aria-label={"Otros, " + day.label} value={typeof celda.valor_planificado === "string" ? celda.valor_planificado : ""} disabled={!ready} onChange={(event) => cambiarPlan(day.fecha, "otros", event.target.value.trim() ? event.target.value : null)} />
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <footer className="semana-resumen">
        <div>
          <b>Resumen semana</b>
          <div className="semana-totales">
            {ACTIVIDADES.map((item, index) => (
              <span className="semana-total" key={item.id}><span className="act-ico" aria-hidden="true">{COLUMNAS.find((columna) => columna.id === item.id)?.icono}</span><span><small>{item.nombre}</small><b>{formatoCantidad(item.id, hechos[index])} {item.unidad}</b></span></span>
            ))}
          </div>
        </div>
        <div className="semana-aro" style={{ background: "conic-gradient(#22C55E " + media + "%, #E4EEF8 0)" }}>
          <div><b>{media}%</b><small>Objetivo cumplimiento</small><span>{etiqueta(media)}</span></div>
        </div>
      </footer>
    </section>
  );
}
