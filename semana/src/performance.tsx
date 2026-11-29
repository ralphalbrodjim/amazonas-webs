import { useEffect, useState } from "react";
import { useSync } from "./cloud";
import { METAS, diasConHoras, formatoHoras, horasPeriodo, nivelDe, rachaDias, xpDe, type Periodo } from "./agendaGrid";

const PERIODOS: { id: Periodo; label: string }[] = [
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mes" },
  { id: "ano", label: "Año" },
];

export function Performance(props: { hoy: string; onClose: () => void }) {
  const sync = useSync();
  const [weeks, setWeeks] = useState<Record<string, unknown>>({});
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  useEffect(() => sync.onPrefix("agenda-semana-", (key, value) => {
    setWeeks((current) => current[key] === value ? current : { ...current, [key]: value });
  }), [sync]);
  const dias = diasConHoras(Object.entries(weeks).map(([key, value]) => ({ key, value })));
  const horas = horasPeriodo(dias, props.hoy, periodo);
  const xp = xpDe(dias.reduce((sum, dia) => sum + dia.total, 0));
  const nivel = nivelDe(xp);
  const racha = rachaDias(dias.map((dia) => dia.fecha), props.hoy);
  const hechos = METAS.filter((meta) => horas[meta.id] + 1e-9 >= meta.horas);
  return (
    <section className="perf">
      <button type="button" className="perf-back" onClick={props.onClose}>← Mi semana</button>
      <header className="perf-head">
        <span className="perf-trophy" aria-hidden="true">🏆</span>
        <div>
          <h2>My Performance</h2>
          <p>Sigue avanzando</p>
        </div>
      </header>
      <div className="perf-tabs" role="tablist">
        {PERIODOS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={periodo === item.id} className={periodo === item.id ? "on" : ""} onClick={() => setPeriodo(item.id)}>{item.label}</button>
        ))}
      </div>
      <article className="perf-level">
        <div>
          <b>Nivel {String(nivel.nivel).padStart(2, "0")}</b>
          <span>{xp.toLocaleString("es-ES")} XP</span>
        </div>
        <div className="perf-xpbar"><i style={{ width: (nivel.dentro / 100) * 100 + "%" }} /></div>
        <p>{nivel.falta} XP para nivel {nivel.nivel + 1} · 10 XP cada 0,5 h</p>
        <p className="perf-racha">🔥 {racha} {racha === 1 ? "día seguido" : "días seguidos"}</p>
      </article>
      {METAS.map((meta) => {
        const value = horas[meta.id];
        const ratio = meta.horas > 0 ? value / meta.horas : 0;
        const pct = Math.round(ratio * 100);
        const done = ratio + 1e-9 >= 1;
        return (
          <article key={meta.id} className="perf-row">
            <span aria-hidden="true">{meta.icono}</span>
            <div>
              <div className="perf-label"><b>{meta.nombre}</b><span>{formatoHoras(value)} / {meta.horas} h</span><strong className={done ? "done" : ""}>{pct} %</strong></div>
              <div className="perf-bar"><i className={done ? "done" : ""} style={{ width: Math.min(100, pct) + "%", background: done ? "#3DDC97" : meta.color }} /></div>
            </div>
          </article>
        );
      })}
      <article className="perf-retos">
        <h3>Retos</h3>
        <p>Cumple los 3 objetivos <b>{hechos.length} / 3</b></p>
        <div className="perf-bar"><i className={hechos.length === 3 ? "done" : ""} style={{ width: (hechos.length / 3) * 100 + "%" }} /></div>
        <p className="perf-badge">{hechos.length > 0 ? "Insignia · " + hechos.map((meta) => meta.nombre).join(", ") : "Aún sin insignia"}</p>
      </article>
      {periodo !== "semana" ? <p className="perf-note">Los 5 / 4 / 3 h son el objetivo de la semana. Aquí ves las horas registradas del {periodo === "mes" ? "mes" : "año"}.</p> : null}
    </section>
  );
}
