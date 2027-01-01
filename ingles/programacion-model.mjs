/** Plan diario de Programación. Las filas vienen de public.ch_programacion. */

export const PROFESORES = ["Emma", "James", "Sarah", "Oliver", "Richard", "Sir Edward"];
export const ESTADOS = ["pendiente", "en_curso", "hecha", "omitida"];

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function partesFecha(iso) {
  const [year, month, day] = String(iso || "").split("-").map(Number);
  if (!year || !month || !day) return null;
  return { year, month, day, date: new Date(Date.UTC(year, month - 1, day)) };
}

export function diaCorto(iso) {
  const partes = partesFecha(iso);
  if (!partes) return String(iso || "");
  return DIAS_CORTOS[partes.date.getUTCDay()] + " " + partes.day + " " + MESES[partes.month - 1].slice(0, 3) + ". " + partes.year;
}

export function diaLargo(iso) {
  const partes = partesFecha(iso);
  if (!partes) return String(iso || "");
  return DIAS[partes.date.getUTCDay()] + " " + partes.day + " " + MESES[partes.month - 1] + " " + partes.year;
}

export function estadoEtiqueta(estado) {
  if (estado === "hecha") return "Hecha";
  if (estado === "en_curso") return "En curso";
  if (estado === "omitida") return "Omitida";
  return "Pendiente";
}

export function estadoChip(estado) {
  if (estado === "hecha") return "hecho";
  if (estado === "en_curso") return "curso";
  if (estado === "omitida") return "cerrado";
  return "pendiente";
}

export function urlSegura(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {
    return "";
  }
  return "";
}

export function tareaHecha(tarea) {
  return !!(tarea && tarea.estado === "hecha");
}

export function ordenarTareas(tareas) {
  return (tareas || []).slice().sort((a, b) => {
    const orden = (Number(a.orden) || 0) - (Number(b.orden) || 0);
    if (orden) return orden;
    const franja = String(a.franja || "").localeCompare(String(b.franja || ""), "es");
    if (franja) return franja;
    return String(a.titulo || "").localeCompare(String(b.titulo || ""), "es");
  });
}

export function agruparProgramacion(rows, hoy) {
  const porFecha = new Map();
  for (const row of rows || []) {
    const fecha = String(row && row.fecha || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) continue;
    if (!porFecha.has(fecha)) porFecha.set(fecha, []);
    porFecha.get(fecha).push(row);
  }
  const fechas = [...porFecha.keys()].sort();
  const hoyTareas = ordenarTareas(porFecha.get(hoy) || []);
  const proximos = fechas.filter((fecha) => fecha > hoy).map((fecha) => ({ fecha, tareas: ordenarTareas(porFecha.get(fecha)) }));
  const pasados = fechas.filter((fecha) => fecha < hoy).map((fecha) => ({ fecha, tareas: ordenarTareas(porFecha.get(fecha)) }));
  const total = (rows || []).length;
  return {
    hoy,
    hoyTareas,
    proximos,
    pasados,
    vacio: total === 0,
    hayPlan: total > 0,
  };
}

export function resumenDia(tareas) {
  const lista = tareas || [];
  const hechas = lista.filter(tareaHecha).length;
  return { hechas, total: lista.length };
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char]));
}

export function instruccionesHtml(texto) {
  const escaped = escapeHtml(texto || "");
  if (!escaped) return "<p>Sin instrucciones todavía.</p>";
  const conEnlaces = escaped.replace(/(https?:\/\/[^\s<]+)/g, (url) => {
    const limpia = url.replace(/[),.;]+$/, "");
    const cola = url.slice(limpia.length);
    const segura = urlSegura(limpia.replace(/&amp;/g, "&"));
    if (!segura) return url;
    return '<a href="' + escapeHtml(segura) + '" target="_blank" rel="noopener noreferrer">' + limpia + "</a>" + cola;
  });
  return "<p>" + conEnlaces.replace(/\n/g, "<br>") + "</p>";
}
