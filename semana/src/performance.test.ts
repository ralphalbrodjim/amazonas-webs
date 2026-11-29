import assert from "node:assert/strict";
import test from "node:test";
import { diasConHoras, horasPeriodo, nivelDe, rachaDias, xpDe } from "./agendaGrid.ts";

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
});
