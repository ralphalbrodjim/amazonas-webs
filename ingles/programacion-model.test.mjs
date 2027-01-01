import assert from "node:assert/strict";
import test from "node:test";
import { agruparProgramacion, diaCorto, diaLargo, estadoEtiqueta, instruccionesHtml, ordenarTareas, resumenDia, urlSegura } from "./programacion-model.mjs";

const filas = [
  { id: "a", fecha: "2027-01-04", franja: "metro 18:00", orden: 2, titulo: "Repaso", estado: "hecha" },
  { id: "b", fecha: "2027-01-05", franja: "clase 19:00–19:45", orden: 3, titulo: "Speaking", estado: "pendiente" },
  { id: "c", fecha: "2027-01-05", franja: "metro 08:00", orden: 1, titulo: "Use of English", estado: "pendiente" },
  { id: "d", fecha: "2027-01-05", franja: "metro 18:00", orden: 2, titulo: "Listening", estado: "hecha" },
  { id: "e", fecha: "2027-01-06", franja: "metro 08:00", orden: 1, titulo: "Reading", estado: "pendiente" },
  { id: "f", fecha: "2027-01-03", franja: "", orden: 1, titulo: "Balance", estado: "omitida" },
];

test("el martes 5 de enero de 2027 se lee en español", () => {
  assert.equal(diaCorto("2027-01-05"), "mar 5 ene. 2027");
  assert.equal(diaLargo("2027-01-05"), "martes 5 enero 2027");
});

test("hoy va primero, luego los días siguientes, y el pasado queda aparte", () => {
  const vista = agruparProgramacion(filas, "2027-01-05");
  assert.equal(vista.vacio, false);
  assert.deepEqual(vista.hoyTareas.map((item) => item.id), ["c", "d", "b"]);
  assert.deepEqual(vista.proximos.map((dia) => dia.fecha), ["2027-01-06"]);
  assert.deepEqual(vista.pasados.map((dia) => dia.fecha), ["2027-01-03", "2027-01-04"]);
  assert.deepEqual(resumenDia(vista.hoyTareas), { hechas: 1, total: 3 });
});

test("sin filas el plan está vacío y no inventa fechas", () => {
  const vista = agruparProgramacion([], "2027-01-05");
  assert.equal(vista.vacio, true);
  assert.equal(vista.hoyTareas.length, 0);
  assert.equal(vista.proximos.length, 0);
  assert.equal(vista.pasados.length, 0);
});

test("si hoy no tiene tareas el hueco queda visible y el resto sigue ordenado", () => {
  const vista = agruparProgramacion(filas.filter((item) => item.fecha !== "2027-01-05"), "2027-01-05");
  assert.equal(vista.hayPlan, true);
  assert.equal(vista.hoyTareas.length, 0);
  assert.equal(vista.proximos[0].fecha, "2027-01-06");
});

test("las tareas del mismo día se ordenan por orden, franja y título", () => {
  const orden = ordenarTareas([
    { orden: 2, franja: "metro 18:00", titulo: "B" },
    { orden: 1, franja: "metro 08:00", titulo: "A" },
    { orden: 2, franja: "clase 19:00", titulo: "C" },
  ]);
  assert.deepEqual(orden.map((item) => item.titulo), ["A", "C", "B"]);
});

test("solo se aceptan enlaces http o https", () => {
  assert.equal(urlSegura("https://learnenglish.britishcouncil.org/"), "https://learnenglish.britishcouncil.org/");
  assert.equal(urlSegura("javascript:alert(1)"), "");
  assert.equal(urlSegura(""), "");
});

test("las instrucciones escapan HTML y convierten saltos y enlaces", () => {
  const html = instruccionesHtml("Haz esto.\nAbre https://example.com/audio.");
  assert.match(html, /Haz esto\.<br>/);
  assert.match(html, /href="https:\/\/example.com\/audio"/);
  assert.equal(instruccionesHtml("<script>x</script>").includes("<script>"), false);
  assert.equal(estadoEtiqueta("hecha"), "Hecha");
});
