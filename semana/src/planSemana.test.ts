import assert from "node:assert/strict";
import test from "node:test";
import { celdaDe, cumplimiento, objetivoAnio, objetivoDe, ponerHecho, ponerPlan, puntosActividad, puntosDe } from "./planSemana.ts";

test("a week inside December prorates the monthly targets by its days", () => {
  const dias = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];
  assert.ok(Math.abs(objetivoDe("run", dias) - 7 * (40 / 31)) < 1e-9);
  assert.ok(Math.abs(objetivoDe("gym", dias) - 7 * (720 / 31)) < 1e-9);
  assert.equal(objetivoDe("run", ["2026-11-30"]), 0);
  assert.equal(objetivoAnio("run", 2026), 40);
  assert.equal(objetivoAnio("ingles", 2027), 960 * 12);
});

test("old hours become a plan and stay undone until the check", () => {
  const monday = "2026-12-07";
  const legacy = { horas: { deporte: { lunes: 1 }, ingles: { lunes: 0.5 }, cocina: { martes: 1.5 } } };
  assert.equal(celdaDe(legacy, monday, "2026-12-07", "gym").valor_planificado, 60);
  assert.equal(celdaDe(legacy, monday, "2026-12-07", "gym").realizada, false);
  assert.equal(celdaDe(legacy, monday, "2026-12-07", "ingles").valor_planificado, 30);
  assert.equal(celdaDe(legacy, monday, "2026-12-08", "cocinar").valor_planificado, 90);
  const planned = ponerPlan(legacy, monday, "2026-12-07", "run", 5);
  assert.equal(celdaDe(planned, monday, "2026-12-07", "run").valor_planificado, 5);
  assert.equal(celdaDe(planned, monday, "2026-12-07", "run").realizada, false);
  assert.equal(celdaDe(planned, monday, "2026-12-07", "gym").valor_planificado, 60);
  const done = ponerHecho(planned, monday, "2026-12-07", "run", true, "2026-12-07T10:00:00Z");
  assert.equal(celdaDe(done, monday, "2026-12-07", "run").realizada, true);
  assert.equal(celdaDe(done, monday, "2026-12-07", "run").valor_planificado, 5);
  const undone = ponerHecho(done, monday, "2026-12-07", "run", false, "2026-12-07T11:00:00Z");
  assert.equal(celdaDe(undone, monday, "2026-12-07", "run").realizada, false);
  assert.equal(celdaDe(undone, monday, "2026-12-07", "run").confirmado_at, null);
  assert.equal(celdaDe(undone, monday, "2026-12-07", "run").valor_planificado, 5);
});

test("points use only done values and cap the extra at 20 percent", () => {
  assert.equal(puntosActividad(10, 10), 160);
  assert.equal(puntosActividad(12, 10), 192);
  assert.equal(puntosActividad(20, 10), 192);
  assert.equal(cumplimiento([10, 0], [10, 10]), 0.5);
  const monday = "2026-12-07";
  let stored: unknown = {};
  for (const id of ["run", "gym", "ingles", "abdominales", "cocinar"] as const) {
    stored = ponerPlan(stored, monday, "2026-12-07", id, 1);
    stored = ponerHecho(stored, monday, "2026-12-07", id, true, "2026-12-07T10:00:00Z");
  }
  const score = puntosDe([{ monday, value: stored }], ["2026-12-07"]);
  assert.ok(score.puntos > 10);
  assert.ok(Math.abs(score.objetivo - 800 / 7) < 1e-9);
});
