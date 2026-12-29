import { useEffect, useState } from "react";
import { useSync } from "./cloud";
import { ROCKY_AVATAR } from "./rockyAvatar";
import { CLAVE_ROCKY, leerNotaRocky, leerPeso, notaRockyLocal, textoRocky, type NotaRocky, type SemanaCargada } from "./resumenModelo";

function formatoCuando(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("es-ES", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
}

export function RockyPlan(props: { weeks: SemanaCargada[]; peso: unknown; hoy: string }) {
  const sync = useSync();
  const [nota, setNota] = useState<NotaRocky | null>(() => notaRockyLocal());
  const [listo, setListo] = useState(false);
  useEffect(() => sync.onKey(CLAVE_ROCKY, (value) => {
    const leida = leerNotaRocky(value);
    if (leida) setNota(leida);
  }), [sync]);
  useEffect(() => sync.onReady(() => setListo(true)), [sync]);
  useEffect(() => {
    if (!listo || nota) return;
    const timer = window.setTimeout(() => {
      const creada = { texto: textoRocky(props.weeks, leerPeso(props.peso), props.hoy), actualizado: new Date().toISOString() };
      setNota(creada);
      sync.push(CLAVE_ROCKY, creada);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [listo, nota, props.weeks, props.peso, props.hoy, sync]);

  function actualizar() {
    const creada = { texto: textoRocky(props.weeks, leerPeso(props.peso), props.hoy), actualizado: new Date().toISOString() };
    setNota(creada);
    sync.push(CLAVE_ROCKY, creada);
  }

  const cuando = formatoCuando(nota?.actualizado ?? "");
  return (
    <article className="rocky">
      <RockyAvatar />
      <span className="rocky-sep" aria-hidden="true" />
      <div>
        <h3>Rocky – Tu planificación</h3>
        <p aria-live="polite">{nota?.texto || "Rocky está preparando el análisis con tus datos."}</p>
        <footer>
          <small>{cuando ? "Actualizado " + cuando : "Sin análisis guardado"}</small>
          <button type="button" onClick={actualizar}>↻ Actualizar análisis</button>
        </footer>
      </div>
    </article>
  );
}

function RockyAvatar() {
  return <img className="rocky-ava" src={ROCKY_AVATAR} alt="Rocky" />;
}
