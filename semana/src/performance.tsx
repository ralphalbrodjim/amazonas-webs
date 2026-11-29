import { useEffect, useState } from "react";
import { useSync } from "./cloud";
import { LABORABLES, METAS, barrasSemana, diasConHoras, formatoHoras, horasPeriodo, mensajeSemana, nivelDe, rachaDias, rachaRecord, xpDe, type Periodo } from "./agendaGrid";

const PERIODOS: { id: Periodo; label: string }[] = [
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mes" },
  { id: "ano", label: "Año" },
];

const MEDALLAS = [
  { id: "hora", icono: "⏱️", nombre: "Primera hora", listo: (ctx: Ctx) => ctx.xp > 0 },
  { id: "uno", icono: "🎯", nombre: "Un objetivo", listo: (ctx: Ctx) => ctx.hechos.length >= 1 },
  { id: "perfecta", icono: "💎", nombre: "Semana perfecta", listo: (ctx: Ctx) => ctx.hechos.length === 3 },
  { id: "racha", icono: "🔥", nombre: "Racha de 3", listo: (ctx: Ctx) => ctx.record >= 3 },
  { id: "nivel", icono: "🏅", nombre: "Nivel 2", listo: (ctx: Ctx) => ctx.nivel.nivel >= 2 },
];

type Ctx = { xp: number; hechos: { nombre: string }[]; record: number; nivel: { nivel: number } };

export function Performance(props: { hoy: string; onClose: () => void }) {
  const sync = useSync();
  const [weeks, setWeeks] = useState<Record<string, unknown>>({});
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  useEffect(() => sync.onPrefix("agenda-semana-", (key, value) => {
    setWeeks((current) => current[key] === value ? current : { ...current, [key]: value });
  }), [sync]);
  const dias = diasConHoras(Object.entries(weeks).map(([key, value]) => ({ key, value })));
  const horas = horasPeriodo(dias, props.hoy, periodo);
  const semana = horasPeriodo(dias, props.hoy, "semana");
  const xp = xpDe(dias.reduce((sum, dia) => sum + dia.total, 0));
  const nivel = nivelDe(xp);
  const racha = rachaDias(dias.map((dia) => dia.fecha), props.hoy);
  const record = rachaRecord(dias.map((dia) => dia.fecha));
  const hechos = METAS.filter((meta) => semana[meta.id] + 1e-9 >= meta.horas);
  const perfecta = hechos.length === 3;
  const ctx: Ctx = { xp, hechos, record, nivel };
  const barras = barrasSemana(dias, props.hoy);
  const tope = Math.max(...barras.map((dia) => dia.deporte + dia.ingles + dia.cocina), 1);
  return (
    <section className={"perf" + (perfecta ? " perf-fiesta" : "")}>
      {perfecta ? <span className="perf-confeti" aria-hidden="true">🎉✨🏆🎉✨</span> : null}
      <button type="button" className="perf-back" onClick={props.onClose}>← Mi semana</button>
      <header className="perf-head">
        <span className="perf-trophy" aria-hidden="true">🏆</span>
        <div>
          <h2>My Performance</h2>
          <p>{mensajeSemana(semana)}</p>
        </div>
      </header>
      <div className="perf-tabs" role="tablist">
        {PERIODOS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={periodo === item.id} className={periodo === item.id ? "on" : ""} onClick={() => setPeriodo(item.id)}>{item.label}</button>
        ))}
      </div>
      <article className="perf-level">
        <span className="perf-medal" aria-hidden="true">🏅</span>
        <div className="perf-level-copy">
          <b>Nivel {String(nivel.nivel).padStart(2, "0")}</b>
          <span>{xp.toLocaleString("es-ES")} XP</span>
          <div className="perf-xpbar"><i style={{ width: (nivel.dentro / 100) * 100 + "%" }} /></div>
          <p>{nivel.falta} XP para nivel {nivel.nivel + 1} · 10 XP cada 0,5 h</p>
        </div>
        <p className="perf-racha"><span aria-hidden="true">🔥</span> {racha}<small>racha · récord {record}</small></p>
      </article>
      {perfecta ? <p className="perf-perfecta">Semana perfecta · los 3 objetivos</p> : null}
      {METAS.map((meta) => {
        const value = (periodo === "semana" ? semana : horas)[meta.id];
        const ratio = meta.horas > 0 ? value / meta.horas : 0;
        const pct = Math.round(ratio * 100);
        const done = periodo === "semana" && ratio + 1e-9 >= 1;
        return (
          <article key={meta.id} className={"perf-row " + meta.id + (done ? " done" : "")}>
            <span className="perf-ico" aria-hidden="true">{meta.icono}</span>
            <div>
              <div className="perf-label"><b>{meta.nombre}</b><span>{formatoHoras(value)} / {meta.horas} h</span><strong className={done ? "done" : ""}>{pct} %</strong></div>
              <div className="perf-bar"><i className={done ? "done" : ""} style={{ width: Math.min(100, pct) + "%", background: meta.color }} /></div>
            </div>
          </article>
        );
      })}
      <article className="perf-chart">
        <h3>Semana por día</h3>
        <div className="perf-cols">
          {barras.map((dia, index) => {
            const alto = (parte: number) => Math.round((parte / tope) * 72);
            return (
              <div key={dia.fecha} className="perf-col">
                <div className="perf-stack">
                  <i style={{ height: alto(dia.cocina), background: "#FFB020" }} />
                  <i style={{ height: alto(dia.ingles), background: "#8B7CFF" }} />
                  <i style={{ height: alto(dia.deporte), background: "#3DDC97" }} />
                </div>
                <span>{LABORABLES[index].label.slice(0, 2)}</span>
              </div>
            );
          })}
        </div>
      </article>
      <article className="perf-retos">
        <h3>Retos y recompensas</h3>
        <p>🎯 Cumple los 3 objetivos <b>{hechos.length} / 3</b></p>
        <div className="perf-bar"><i className={perfecta ? "done" : ""} style={{ width: (hechos.length / 3) * 100 + "%", background: "#8B7CFF" }} /></div>
        <p>💎 {racha > 0 ? "Mantén la racha" : "Arranca una racha"} · 🏅 {hechos.length > 0 ? "Insignia " + hechos.map((meta) => meta.nombre).join(", ") : "Insignia al cerrar un objetivo"}</p>
      </article>
      <div className="perf-medallas">
        {MEDALLAS.map((medalla) => {
          const on = medalla.listo(ctx);
          return <span key={medalla.id} className={on ? "on" : ""} title={medalla.nombre}>{medalla.icono}<small>{medalla.nombre}</small></span>;
        })}
      </div>
      {periodo !== "semana" ? <p className="perf-note">Los 5 / 4 / 3 h son el objetivo de la semana. Aquí ves las horas registradas del {periodo === "mes" ? "mes" : "año"}.</p> : null}
    </section>
  );
}
