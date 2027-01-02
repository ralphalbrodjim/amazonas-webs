import { ACTIVIDADES, INICIO, celdaDe, cumplimiento, desplazar, fechasDelMes, fechasEntre, hechoNumero, lunesDe, objetivoDe, puntosDe, ratio, type ActividadId } from "./planSemana.ts";

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const NOMBRES: Record<ActividadId, string> = {
  run: "running",
  gym: "gimnasio",
  ingles: "inglés",
  abdominales: "abdominales",
  cocinar: "cocinar",
};

export const CLAVE_ROCKY = "semana-rocky";

export type SemanaCargada = { monday: string; value: unknown };

export type ColumnaMes = {
  mes: string;
  etiqueta: string;
  puntos: number;
  objetivo: number;
  pct: number;
  vacio: boolean;
};

export type NotaRocky = { texto: string; actualizado: string };

export function etiquetaMes(isoMes: string): string {
  const [year, month] = isoMes.split("-");
  return MESES_CORTOS[Number(month) - 1] + "-" + year.slice(2);
}

/** Twelve months starting at the month of `hoy`, inclusive. */
export function ventanaMeses(hoy: string): string[] {
  const [year, month] = hoy.slice(0, 7).split("-").map(Number);
  const list: string[] = [];
  for (let i = 0; i < 12; i += 1) list.push(new Date(Date.UTC(year, month - 1 + i, 1)).toISOString().slice(0, 7));
  return list;
}

export function puntosPorMes(weeks: SemanaCargada[], hoy: string): ColumnaMes[] {
  const actual = hoy.slice(0, 7);
  return ventanaMeses(hoy).map((mes) => {
    const score = puntosDe(weeks, fechasDelMes(mes));
    const pct = score.objetivo > 0 ? Math.round((score.puntos / score.objetivo) * 100) : 0;
    return { mes, etiqueta: etiquetaMes(mes), puntos: score.puntos, objetivo: score.objetivo, pct, vacio: mes > actual && score.puntos <= 0 };
  });
}

export type FilaPeso = { fecha: string; kg: number; varPct: number | null };

export function filasPeso(entradas: { fecha: string; kg: number }[]): FilaPeso[] {
  return entradas
    .map((item, index) => ({
      fecha: item.fecha,
      kg: item.kg,
      varPct: index === 0 || entradas[index - 1].kg === 0 ? null : ((item.kg - entradas[index - 1].kg) / entradas[index - 1].kg) * 100,
    }))
    .reverse();
}

export function variacionPeso(entradas: { kg: number }[]): number {
  if (entradas.length < 2) return 0;
  return entradas[entradas.length - 1].kg - entradas[0].kg;
}

/** Share of the gap between the first weigh-in and the target that is already closed. */
export function progresoPeso(inicio: number, actual: number, objetivo: number): number {
  const total = inicio - objetivo;
  if (Math.abs(total) < 1e-9) return Math.abs(actual - objetivo) < 0.05 ? 100 : 0;
  return Math.round(Math.min(100, Math.max(0, ((inicio - actual) / total) * 100)));
}

export function sentidoPeso(inicio: number, actual: number, objetivo: number): "cerca" | "lejos" | "igual" {
  const antes = Math.abs(inicio - objetivo);
  const ahora = Math.abs(actual - objetivo);
  if (Math.abs(ahora - antes) < 0.05) return "igual";
  return ahora < antes ? "cerca" : "lejos";
}

function hechoPeriodo(weeks: SemanaCargada[], id: ActividadId, fechas: string[]): number {
  return weeks.reduce((sum, week) => sum + fechas.reduce((inner, fecha) => lunesDe(fecha) === week.monday ? inner + hechoNumero(celdaDe(week.value, week.monday, fecha, id)) : inner, 0), 0);
}

export function resumenPeriodo(weeks: SemanaCargada[], fechas: string[]) {
  const hechos = ACTIVIDADES.map((item) => hechoPeriodo(weeks, item.id, fechas));
  const objetivos = ACTIVIDADES.map((item) => objetivoDe(item.id, fechas));
  const puntos = puntosDe(weeks, fechas);
  return {
    planPct: Math.round(cumplimiento(hechos, objetivos) * 100),
    puntos: Math.round(puntos.puntos),
    puntosPct: puntos.objetivo > 0 ? Math.round((puntos.puntos / puntos.objetivo) * 100) : 0,
    actividades: ACTIVIDADES.map((item, index) => ({
      id: item.id,
      nombre: NOMBRES[item.id],
      pct: Math.round(Math.min(1, ratio(hechos[index], objetivos[index])) * 100),
    })),
  };
}

export function fechasSemanaActual(hoy: string): string[] {
  const lunes = lunesDe(hoy);
  return fechasEntre(lunes, desplazar(lunes, 6)).filter((day) => day >= INICIO);
}

function unir(nombres: string[]): string {
  if (nombres.length === 0) return "el plan";
  if (nombres.length === 1) return nombres[0];
  const ultimo = nombres[nombres.length - 1];
  const nexo = /^i/i.test(ultimo) ? " e " : " y ";
  return nombres.slice(0, -1).join(", ") + nexo + ultimo;
}

function pts(value: number): string {
  return Math.round(value).toLocaleString("es-ES");
}

export function textoRocky(weeks: SemanaCargada[], peso: { objetivoKg: number; entradas: { kg: number }[] }, hoy: string): string {
  const semana = resumenPeriodo(weeks, fechasSemanaActual(hoy));
  const mes = resumenPeriodo(weeks, fechasDelMes(hoy.slice(0, 7)));
  const saludo = semana.planPct >= 70 ? "¡Vas muy bien!" : semana.planPct >= 40 ? "Buen avance." : "Aún hay margen esta semana.";
  const tendencia = semana.planPct > mes.planPct + 8 ? "La tendencia es positiva" : semana.planPct + 8 < mes.planPct ? "Esta semana va por detrás del mes" : "La tendencia se mantiene";
  const inicio = peso.entradas[0]?.kg ?? peso.objetivoKg;
  const actual = peso.entradas[peso.entradas.length - 1]?.kg ?? peso.objetivoKg;
  const avance = progresoPeso(inicio, actual, peso.objetivoKg);
  const pesoFrase = avance >= 100 ? "y ya estás en el objetivo de peso" : "y estás en el " + avance + "% del objetivo de peso";
  const flojas = [...semana.actividades].sort((a, b) => a.pct - b.pct).filter((item) => item.pct < 80).slice(0, 2);
  const reco = flojas.length === 0
    ? "Mantén el ritmo: el plan de la semana está cubierto."
    : flojas.some((item) => item.pct < 50)
      ? "En los próximos días prioriza " + unir(flojas.map((item) => item.nombre)) + "."
      : "Mantén el ritmo en " + unir(flojas.map((item) => item.nombre)) + ".";
  return saludo + " Esta semana llevas " + semana.planPct + "% del plan y " + pts(semana.puntos) + " pts (" + pts(mes.puntos) + " pts en el mes, " + mes.puntosPct + "% del objetivo mensual). " + tendencia + " " + pesoFrase + ". " + reco;
}

export function leerNotaRocky(value: unknown): NotaRocky | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const bag = value as Record<string, unknown>;
  const texto = [bag.texto, bag.comentario, bag.analisis].find((item) => typeof item === "string" && item.trim()) as string | undefined;
  if (!texto) return null;
  const marca = [bag.actualizado, bag.at, bag.timestamp].find((item) => typeof item === "string" && item) as string | undefined;
  return { texto: texto.trim(), actualizado: marca ?? "" };
}

export function notaRockyVacia(value: unknown): boolean {
  return leerNotaRocky(value) === null;
}

export const OBJETIVO_PESO_KG = 82.5;

export const CLAVE_PESO = "semana-peso";

/** Last synced weigh-ins, so every screen shows the same current weight before the cloud answers. */
const ENTRADAS_PESO = [
  { fecha: "2026-12-05", kg: 86 },
  { fecha: "2026-12-15", kg: 86.6 },
  { fecha: "2026-12-16", kg: 86.3 },
  { fecha: "2026-12-21", kg: 87.5 },
  { fecha: "2026-12-29", kg: 86.8 },
  { fecha: "2026-12-30", kg: 86.35 },
  { fecha: "2026-12-31", kg: 86.05 },
  { fecha: "2027-01-01", kg: 87.1 },
];

export function pesoLocal(): unknown {
  try {
    const raw = localStorage.getItem(CLAVE_PESO);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function leerPeso(value: unknown): { objetivoKg: number; entradas: { fecha: string; kg: number }[] } {
  const semilla = { objetivoKg: OBJETIVO_PESO_KG, entradas: ENTRADAS_PESO };
  if (!value || typeof value !== "object" || Array.isArray(value)) return semilla;
  const bag = value as { objetivo_kg?: unknown; entradas?: unknown };
  const objetivo = typeof bag.objetivo_kg === "number" ? bag.objetivo_kg : semilla.objetivoKg;
  const entradas = Array.isArray(bag.entradas) ? bag.entradas.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as { fecha?: unknown; kg?: unknown };
    return typeof item.fecha === "string" && typeof item.kg === "number" ? [{ fecha: item.fecha, kg: item.kg }] : [];
  }).sort((a, b) => a.fecha.localeCompare(b.fecha)) : [];
  return { objetivoKg: objetivo, entradas: entradas.length ? entradas : semilla.entradas };
}

/** Adds or replaces the weigh-in for that day. The summary always reads 82.5 kg as the target. */
export function registrarPeso(value: unknown, fecha: string, kg: number): { objetivo_kg: number; entradas: { fecha: string; kg: number }[] } {
  const actual = leerPeso(value);
  const entradas = actual.entradas.filter((item) => item.fecha !== fecha).concat([{ fecha, kg }]).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { objetivo_kg: OBJETIVO_PESO_KG, entradas };
}

export function pesoValido(kg: number): boolean {
  return Number.isFinite(kg) && kg >= 40 && kg <= 200;
}

export function notaRockyLocal(): NotaRocky | null {
  try {
    const raw = localStorage.getItem(CLAVE_ROCKY);
    if (!raw) return null;
    return leerNotaRocky(JSON.parse(raw));
  } catch {
    return null;
  }
}
