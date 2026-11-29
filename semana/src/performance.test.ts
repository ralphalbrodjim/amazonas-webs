import assert from "node:assert/strict";
import test from "node:test";
import { barrasSemana, diasConHoras, horasPeriodo, mensajeSemana, nivelDe, rachaDias, rachaRecord, xpDe } from "./agendaGrid.ts";

test("xp, level and streak use only logged hours", () => {
  const days = diasConHoras([
    { key: "agenda-semana-2026-W47", value: { horas: { deporte: { lunes: 1, martes: 1 } } } },
  ]);
  assert.equal(days.length, 2);
  assert.equal(xpDe(2), 40);
  assert.deepEqual(nivelDe(40), { nivel: 1, dentro: 40, falta: 60 });
  assert.equal(rachaDias(days.map((day) => day.fecha), "2026-11-29"), 0);
  assert.equal(horasPeriodo(days, "2026-11-17", "semana").deporte, 2);
  assert.equal(horasPeriodo(days, "2026-11-29", "semana").cocina, 0);
  assert.equal(mensajeSemana({ deporte: 5, ingles: 2.5, cocina: 3 }), "¡Te faltan 1,5 h de inglés para cerrar la semana!");
  assert.equal(mensajeSemana({ deporte: 5, ingles: 4, cocina: 3 }), "¡Semana perfecta! Los tres objetivos están cerrados.");
  assert.equal(rachaRecord(["2026-11-16", "2026-11-17", "2026-11-19"]), 2);
  assert.equal(barrasSemana(days, "2026-11-17").length, 7);
});
