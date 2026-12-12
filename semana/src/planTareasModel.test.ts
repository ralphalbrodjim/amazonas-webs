import assert from "node:assert/strict";
import test from "node:test";
import {
  cambiosInstancia,
  estadoVisible,
  filasFlexibles,
  filasSemana,
  formatActualizacion,
  horaLimite,
  madridMonday,
  nuevaFlexible,
  type Instancia,
  type Plantilla,
} from "./planTareasModel.ts";

function plantilla(partial: Partial<Plantilla> & Pick<Plantilla, "id" | "day_of_week" | "sort_order">): Plantilla {
  return {
    owner_id: "owner",
    assistant_id: "don_ateneo",
    assistant_name: "Don Ateneo",
    task_description: "Subir el resumen diario a la web.",
    deadline_time: partial.day_of_week ? "08:00:00" : null,
    is_flexible: partial.day_of_week === null,
    is_active: true,
    ...partial,
  };
}

function instancia(partial: Partial<Instancia> & Pick<Instancia, "id" | "template_id">): Instancia {
  return {
    week_start: "2026-12-07",
    deadline_at: "2026-12-07T07:00:00.000Z",
    custom_title: null,
    status: "pendiente",
    started_at: null,
    completed_at: null,
    updated_at: null,
    result_url: null,
    comments: "",
    created_at: "2026-12-07T00:00:00.000Z",
    ...partial,
  };
}

test("the Madrid week starts on Monday, including the Sunday night boundary", () => {
  assert.equal(madridMonday(new Date("2026-12-12T16:54:00.000Z")), "2026-12-07");
  assert.equal(madridMonday(new Date("2026-12-13T22:30:00.000Z")), "2026-12-07");
  assert.equal(madridMonday(new Date("2026-12-13T23:30:00.000Z")), "2026-12-14");
});

test("deadline times render as HH:mm and updates use Madrid time", () => {
  assert.equal(horaLimite("08:00:00"), "08:00");
  assert.equal(horaLimite(null), "");
  assert.equal(formatActualizacion(null), "—");
  assert.equal(formatActualizacion("no-es-fecha"), "—");
  assert.equal(formatActualizacion("2026-12-08T07:01:00.000Z"), "08/12/2026 – 08:01");
  assert.equal(formatActualizacion("2026-12-09T23:00:00.000Z"), "10/12/2026 – 00:00");
});

test("fuera de plazo is live and only for pendiente or en curso past the deadline", () => {
  const ahora = new Date("2026-12-12T18:00:00.000Z");
  assert.equal(estadoVisible("pendiente", "2026-12-07T07:00:00.000Z", ahora), "fuera_de_plazo");
  assert.equal(estadoVisible("en_curso", "2026-12-08T21:00:00.000Z", ahora), "fuera_de_plazo");
  assert.equal(estadoVisible("completada", "2026-12-07T07:00:00.000Z", ahora), "completada");
  assert.equal(estadoVisible("no_asignada", "2026-12-07T07:00:00.000Z", ahora), "no_asignada");
  assert.equal(estadoVisible("pendiente", null, ahora), "pendiente");
  assert.equal(estadoVisible("pendiente", "2026-12-13T07:00:00.000Z", ahora), "pendiente");
  assert.equal(estadoVisible("pendiente", "2026-12-12T18:00:00.000Z", ahora), "pendiente");
});

test("weekday rows follow deadline then sort order and keep every day", () => {
  const ahora = new Date("2026-12-09T10:00:00.000Z");
  const grupos = filasSemana([
    plantilla({ id: "vie", day_of_week: 5, sort_order: 50, deadline_time: "08:00:00" }),
    plantilla({ id: "w22", day_of_week: 3, sort_order: 36, assistant_id: "warren", assistant_name: "Warren", deadline_time: "22:00:00", task_description: "Revista" }),
    plantilla({ id: "w09", day_of_week: 3, sort_order: 32, assistant_id: "warren", assistant_name: "Warren", deadline_time: "09:00:00", task_description: "Fijar" }),
    plantilla({ id: "at", day_of_week: 3, sort_order: 30, deadline_time: "08:00:00" }),
    plantilla({ id: "ma", day_of_week: 3, sort_order: 31, assistant_id: "martinez", assistant_name: "Martínez", deadline_time: "08:00:00", task_description: "Email" }),
    plantilla({ id: "off", day_of_week: 3, sort_order: 1, is_active: false }),
    plantilla({ id: "flex", day_of_week: null, sort_order: 100, is_flexible: true, deadline_time: null }),
  ], [
    instancia({ id: "i-at", template_id: "at", updated_at: "2026-12-09T07:02:00.000Z", status: "completada", result_url: "https://ejemplo.test/resumen" }),
    instancia({ id: "i-w", template_id: "w09", deadline_at: "2026-12-09T08:00:00.000Z", status: "pendiente" }),
  ], "2026-12-07", ahora);
  assert.deepEqual(grupos.map((dia) => dia.label), ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]);
  assert.equal(grupos[0].filas[0].vacia, true);
  assert.deepEqual(grupos[2].filas.map((fila) => fila.titulo), ["Subir el resumen diario a la web.", "Email", "Fijar", "Revista"]);
  assert.equal(grupos[2].filas[0].visible, "completada");
  assert.equal(grupos[2].filas[0].actualizacion, "09/12/2026 – 08:02");
  assert.equal(grupos[2].filas[0].resultHref, "https://ejemplo.test/resumen");
  assert.equal(grupos[2].filas[1].visible, "pendiente");
  assert.equal(grupos[2].filas[2].visible, "fuera_de_plazo");
  assert.equal(grupos[2].filas[1].actualizacion, "—");
  assert.equal(grupos[4].filas[0].hora, "08:00");
});

test("flexible templates without instances stay unassigned, and each request is its own row", () => {
  const ahora = new Date("2026-12-12T18:00:00.000Z");
  const chef = plantilla({ id: "chef", day_of_week: null, sort_order: 100, is_flexible: true, assistant_id: "chef", assistant_name: "Chef", deadline_time: null, task_description: "Preparar las recetas." });
  const warren = plantilla({ id: "war", day_of_week: null, sort_order: 110, is_flexible: true, assistant_id: "warren", assistant_name: "Warren", deadline_time: null, task_description: "Analizar los temas." });
  const vacias = filasFlexibles([warren, chef], [], ahora);
  assert.deepEqual(vacias.map((fila) => [fila.assistantName, fila.visible, fila.actualizacion]), [
    ["Chef", "no_asignada", "—"],
    ["Warren", "no_asignada", "—"],
  ]);
  const conFilas = filasFlexibles([chef], [
    instancia({ id: "b", template_id: "chef", week_start: null, deadline_at: null, custom_title: "Torrijas", status: "en_curso", created_at: "2026-12-12T12:00:00.000Z", updated_at: "2026-12-12T12:05:00.000Z" }),
    instancia({ id: "a", template_id: "chef", week_start: null, deadline_at: null, custom_title: "  ", status: "pendiente", created_at: "2026-12-11T12:00:00.000Z", updated_at: null }),
  ], ahora);
  assert.equal(conFilas.length, 2);
  assert.equal(conFilas[0].titulo, "Preparar las recetas.");
  assert.equal(conFilas[1].titulo, "Torrijas");
  assert.equal(conFilas[1].visible, "en_curso");
  assert.equal(conFilas[1].actualizacion, "12/12/2026 – 13:05");
});

test("saving sets updated_at and only stamps the status being entered", () => {
  const ahora = "2026-12-12T18:00:00.000Z";
  const curso = cambiosInstancia("pendiente", { status: "en_curso", comments: "  voy  ", resultUrl: "" }, ahora);
  assert.equal(curso.error, null);
  assert.equal(curso.cambios.updated_at, ahora);
  assert.equal(curso.cambios.started_at, ahora);
  assert.equal(curso.cambios.completed_at, undefined);
  assert.equal(curso.cambios.comments, "voy");
  const sigue = cambiosInstancia("en_curso", { status: "en_curso", comments: "", resultUrl: "javascript:alert(1)" }, ahora);
  assert.equal(sigue.error, "El enlace tiene que empezar por http:// o https://.");
  const hecha = cambiosInstancia("en_curso", { status: "completada", comments: "", resultUrl: "https://ejemplo.test/a" }, ahora);
  assert.equal(hecha.cambios.completed_at, ahora);
  assert.equal(hecha.cambios.started_at, undefined);
  assert.equal(hecha.cambios.result_url, "https://ejemplo.test/a");
  const nueva = nuevaFlexible("tpl", "  Receta de caldo  ", "en_curso", ahora);
  assert.equal(nueva.error, null);
  assert.equal(nueva.fila.custom_title, "Receta de caldo");
  assert.equal(nueva.fila.week_start, null);
  assert.equal(nueva.fila.started_at, ahora);
  assert.equal(nuevaFlexible("tpl", "   ", "pendiente", ahora).error, "Escribe la descripción de la tarea.");
});
