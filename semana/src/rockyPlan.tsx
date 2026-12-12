import { useEffect, useState } from "react";
import { useSync } from "./cloud";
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
  return (
    <svg className="rocky-ava" viewBox="0 0 80 80" role="img" aria-label="Rocky">
      <defs>
        <linearGradient id="rockyFur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7F9FB" />
          <stop offset="100%" stopColor="#C5CED6" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="38" fill="#E7F3FF" />
      <ellipse cx="18" cy="28" rx="10" ry="14" fill="#A9B6C2" transform="rotate(-20 18 28)" />
      <ellipse cx="62" cy="28" rx="10" ry="14" fill="#A9B6C2" transform="rotate(20 62 28)" />
      <ellipse cx="18" cy="30" rx="5" ry="8" fill="#F6D5DC" transform="rotate(-20 18 30)" />
      <ellipse cx="62" cy="30" rx="5" ry="8" fill="#F6D5DC" transform="rotate(20 62 30)" />
      <ellipse cx="40" cy="36" rx="22" ry="18" fill="url(#rockyFur)" />
      <path d="M24 28c3-7 9-7 12 0" fill="#8D9AA6" />
      <path d="M44 28c3-7 9-7 12 0" fill="#8D9AA6" />
      <circle cx="32" cy="38" r="3.1" fill="#1B2830" />
      <circle cx="48" cy="38" r="3.1" fill="#1B2830" />
      <circle cx="33.1" cy="36.9" r="1" fill="#fff" />
      <circle cx="49.1" cy="36.9" r="1" fill="#fff" />
      <ellipse cx="40" cy="52" rx="16" ry="11" fill="#F4F7F9" />
      <ellipse cx="40" cy="48" rx="8" ry="5.5" fill="#D7DEE5" />
      <ellipse cx="40" cy="46.5" rx="3.3" ry="2.5" fill="#1B2830" />
      <path d="M36.5 50.5q3.5 3.2 7 0" fill="none" stroke="#1B2830" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M20 58c12 8 28 8 40 0l3 8c-15 10-31 10-46 0z" fill="#0B6FE0" />
      <text x="40" y="67" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">R</text>
    </svg>
  );
}
