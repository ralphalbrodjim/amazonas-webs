export const EXAMEN = "2026-12-06";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function sumarDias(iso, dias) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + dias)).toISOString().slice(0, 10);
}

export function fechaLarga(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return day + " " + MESES[month - 1] + " " + year;
}

export function fechaCorta(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return day + " " + MESES[month - 1].slice(0, 3) + ". " + year;
}

export function rango(desde, hasta) {
  const [yearA, monthA, dayA] = desde.split("-").map(Number);
  const [yearB, monthB, dayB] = hasta.split("-").map(Number);
  if (yearA === yearB && monthA === monthB) return dayA + "–" + dayB + " " + MESES[monthA - 1] + " " + yearA;
  return fechaLarga(desde) + " – " + fechaLarga(hasta);
}

const ENSAYO = "Some people believe that working remotely increases productivity, while others think it damages collaboration. Discuss both views and give your opinion.";
const HABLAR = "Tell me about a difficult decision you made at work. What alternatives did you consider, and what did you learn?";

export const BLOQUES = [
  {
    id: "b0",
    numero: 0,
    titulo: "Examen inicial",
    kicker: "BLOQUE 0",
    desde: EXAMEN,
    hasta: EXAMEN,
    actividades: [
      { id: "b0-reading", titulo: "Reading", fecha: EXAMEN, kind: "exercises", codes: ["plc-3", "plc-5"] },
      { id: "b0-uoe", titulo: "Use of English", fecha: EXAMEN, kind: "exercises", codes: ["plc-1", "plc-2", "plc-4", "plc-6"] },
      { id: "b0-listening", titulo: "Listening", fecha: EXAMEN, kind: "exercises", codes: ["lis-1", "lis-2"] },
      { id: "b0-writing", titulo: "Writing", fecha: EXAMEN, kind: "writing", promptCode: "b0-writing", prompt: ENSAYO },
      { id: "b0-speaking", titulo: "Speaking", fecha: EXAMEN, kind: "speaking", prompt: HABLAR },
    ],
  },
  {
    id: "b1",
    numero: 1,
    titulo: "Semana 1 (Consolidación B2)",
    kicker: "BLOQUE 1",
    desde: sumarDias(EXAMEN, 1),
    hasta: sumarDias(EXAMEN, 7),
    actividades: [
      { id: "b1-p1", titulo: "Use of English · Part 1", fecha: sumarDias(EXAMEN, 1), kind: "exercises", codes: ["p1-a", "p1-b"] },
      { id: "b1-p2", titulo: "Use of English · Part 2", fecha: sumarDias(EXAMEN, 2), kind: "exercises", codes: ["p2-a", "p2-b"] },
      { id: "b1-p3", titulo: "Use of English · Part 3", fecha: sumarDias(EXAMEN, 3), kind: "exercises", codes: ["p3-a", "p3-b"] },
      { id: "b1-p4", titulo: "Use of English · Part 4", fecha: sumarDias(EXAMEN, 4), kind: "exercises", codes: ["p4-a", "p4-b"] },
      { id: "b1-r56", titulo: "Reading · Part 5 y 6", fecha: sumarDias(EXAMEN, 5), kind: "exercises", codes: ["p5-a", "p5-b", "p6-a", "p6-b"] },
      { id: "b1-r78", titulo: "Reading · Part 7 y 8", fecha: sumarDias(EXAMEN, 6), kind: "exercises", codes: ["p7-a", "p7-b", "p8-a", "p8-b"] },
      { id: "b1-voc", titulo: "Vocabulary y Listening", fecha: sumarDias(EXAMEN, 7), kind: "exercises", codes: ["voc-1", "voc-2", "lis-3", "lis-4"] },
    ],
  },
];

export const BLOQUES_CERRADOS = [2, 3, 4].map((numero) => {
  const desde = sumarDias(EXAMEN, 1 + (numero - 1) * 7);
  return { id: "b" + numero, numero, titulo: "Bloque " + numero, kicker: "BLOQUE " + numero, desde, hasta: sumarDias(desde, 6) };
});

export function ejercicioHecho(registro) {
  return !!(registro && registro.status && registro.status !== "empty" && registro.counts !== false);
}

export function actividadHecha(actividad, progreso) {
  const datos = progreso || {};
  if (actividad.kind === "writing") return (datos.writings || []).some((row) => row && row.prompt_code === actividad.promptCode && String(row.body || "").trim());
  if (actividad.kind === "speaking") return (datos.speakings || []).some((row) => Array.isArray(row && row.turns) && row.turns.some((turn) => turn && turn.activity === actividad.id && String(turn.text || "").trim()));
  return (actividad.codes || []).length > 0 && actividad.codes.every((code) => ejercicioHecho((datos.attempts || {})[code]));
}

export function estadoActividad(actividad, progreso) {
  if (actividadHecha(actividad, progreso)) return "completado";
  if (actividad.kind === "exercises") {
    const hechos = (actividad.codes || []).filter((code) => ejercicioHecho((progreso && progreso.attempts || {})[code])).length;
    if (hechos > 0) return "a-medias";
  }
  return "pendiente";
}

export function bloqueCompleto(bloque, progreso) {
  return bloque.actividades.every((actividad) => actividadHecha(actividad, progreso));
}

export function bloqueAbierto(indice, progreso) {
  if (indice <= 0) return true;
  return BLOQUES.slice(0, indice).every((bloque) => bloqueCompleto(bloque, progreso));
}

export function resumen(progreso) {
  const abiertos = BLOQUES.filter((_, indice) => bloqueAbierto(indice, progreso));
  const actividades = abiertos.flatMap((bloque) => bloque.actividades);
  const hechas = actividades.filter((actividad) => actividadHecha(actividad, progreso)).length;
  const total = actividades.length;
  const pct = total ? Math.round((hechas / total) * 100) : 0;
  const actual = BLOQUES.findIndex((bloque, indice) => bloqueAbierto(indice, progreso) && !bloqueCompleto(bloque, progreso));
  const indice = actual === -1 ? BLOQUES.length - 1 : actual;
  const bloque = BLOQUES[indice];
  const siguiente = (bloque.actividades || []).find((actividad) => !actividadHecha(actividad, progreso)) || null;
  const retrasado = abiertos.some((item) => item.actividades.some((actividad) => !actividadHecha(actividad, progreso) && actividad.fecha < (progreso && progreso.hoy || "")));
  return { hechas, total, pct, bloque, siguiente, retrasado, abiertos };
}

export function buscarActividad(id) {
  for (const bloque of BLOQUES) {
    const actividad = bloque.actividades.find((item) => item.id === id);
    if (actividad) return { bloque, actividad };
  }
  return null;
}

export const TIMELINE_INICIO = EXAMEN;
export const TIMELINE_FIN = "2027-12-31";
const CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function instante(iso) {
  return Date.parse(iso + "T00:00:00Z");
}

export function posicionTiempo(iso) {
  const inicio = instante(TIMELINE_INICIO);
  const fin = instante(TIMELINE_FIN);
  const marca = instante(iso);
  if (!(fin > inicio)) return 0;
  return Math.min(1, Math.max(0, (marca - inicio) / (fin - inicio)));
}

export function mesesDelCamino() {
  const meses = [];
  let cursor = "2026-12-01";
  while (cursor <= "2027-12-01") {
    const [year, month] = cursor.split("-").map(Number);
    const iso = cursor < TIMELINE_INICIO ? TIMELINE_INICIO : cursor;
    const nombre = CORTOS[month - 1];
    meses.push({ iso, etiqueta: year === 2027 && month === 12 ? nombre + " 2027" : nombre });
    cursor = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  }
  return meses;
}

export function fechaAvance(progreso) {
  const actividades = BLOQUES.flatMap((bloque) => bloque.actividades).slice().sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  let ultima = null;
  let grupo = null;
  let grupoHecho = true;
  for (const actividad of actividades) {
    if (grupo !== null && actividad.fecha !== grupo) {
      if (!grupoHecho) break;
      ultima = grupo;
      grupoHecho = true;
    }
    grupo = actividad.fecha;
    if (!actividadHecha(actividad, progreso)) grupoHecho = false;
  }
  if (grupo !== null && grupoHecho) ultima = grupo;
  return ultima;
}

export function fraccionAvance(progreso) {
  const fecha = fechaAvance(progreso);
  return fecha ? posicionTiempo(sumarDias(fecha, 1)) : 0;
}

function diasEntre(desde, hasta) {
  return Math.round((instante(hasta) - instante(desde)) / 86400000);
}

function clampFecha(iso) {
  if (!iso || iso < TIMELINE_INICIO) return TIMELINE_INICIO;
  if (iso > TIMELINE_FIN) return TIMELINE_FIN;
  return iso;
}

/** Where the calendar says Alberto should be, where his sessions actually are, and the day gap. */
export function desfaseCurso(progreso) {
  const hoy = clampFecha((progreso && progreso.hoy) || TIMELINE_INICIO);
  const real = fechaAvance(progreso);
  const planFecha = hoy;
  const realFecha = real || sumarDias(TIMELINE_INICIO, -1);
  let dias = 0;
  let estado = "al-dia";
  if (hoy < TIMELINE_INICIO) {
    dias = 0;
    estado = "al-dia";
  } else if (real && real > hoy) {
    dias = diasEntre(hoy, real);
    estado = "adelantado";
  } else if (!real || real < sumarDias(hoy, -1)) {
    const debido = sumarDias(hoy, -1);
    dias = debido < TIMELINE_INICIO ? 0 : diasEntre(realFecha, debido);
    estado = dias > 0 ? "retraso" : "al-dia";
  }
  return {
    planFecha,
    realFecha: real,
    planPct: posicionTiempo(planFecha),
    realPct: real ? posicionTiempo(sumarDias(real, 1)) : 0,
    dias,
    estado,
  };
}
