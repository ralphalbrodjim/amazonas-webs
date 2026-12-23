import assert from "node:assert/strict";
import test from "node:test";
import { compararEntradasCalendario, estadoResultadoCalendario, fechaCalendarioConfirmada, ultimoResultadoDe } from "./detalle-model.ts";

test("la fecha del calendario es confirmada solo con certainty confirmed sobre next_date", () => {
  assert.equal(fechaCalendarioConfirmada({
    resultado: { kind: "known", iso: "2027-02-02" },
    nextDate: "2027-02-02",
    certainty: "confirmed",
  }), true);
  assert.equal(fechaCalendarioConfirmada({
    resultado: { kind: "known", iso: "2027-01-10" },
    nextDate: "2027-01-10",
    certainty: "estimated",
  }), false);
  assert.equal(fechaCalendarioConfirmada({
    resultado: { kind: "known", iso: "2027-01-27" },
    nextDate: "2027-01-27",
    certainty: null,
  }), false);
  assert.equal(fechaCalendarioConfirmada({
    resultado: { kind: "estimated", iso: "2027-02-15" },
    nextDate: "2026-11-17",
    certainty: "confirmed",
  }), false);
});

test("tras presentar se queda 10 días Pendiente y luego desaparece", () => {
  assert.equal(estadoResultadoCalendario({ today: "2026-12-23", presento: "2026-12-22", marcado: null }), "pendiente");
  assert.equal(estadoResultadoCalendario({ today: "2027-01-01", presento: "2026-12-22", marcado: null }), "pendiente");
  assert.equal(estadoResultadoCalendario({ today: "2027-01-02", presento: "2026-12-22", marcado: null }), null);
  assert.equal(estadoResultadoCalendario({ today: "2026-12-22", presento: "2026-12-23", marcado: null }), null);
});

test("al marcar ✓ pasa a Actualizada en verde durante un mes y luego desaparece", () => {
  assert.equal(estadoResultadoCalendario({ today: "2026-12-24", presento: "2026-12-22", marcado: "2026-12-24" }), "actualizado");
  assert.equal(estadoResultadoCalendario({ today: "2027-01-22", presento: "2026-12-22", marcado: "2026-12-24" }), "actualizado");
  assert.equal(estadoResultadoCalendario({ today: "2027-01-23", presento: "2026-12-22", marcado: "2026-12-24" }), null);
});

test("las Actualizadas bajan al final: Pendiente, próximos y actualizadas de nueva a vieja", () => {
  const entradas = [
    { estado: "actualizado" as const, iso: "2026-12-10", marcado: "2026-12-12", name: "Vieja" },
    { estado: null, iso: "2027-01-10", marcado: null, name: "LVMH" },
    { estado: "actualizado" as const, iso: "2026-12-20", marcado: "2026-12-22", name: "Nueva" },
    { estado: "pendiente" as const, iso: "2026-12-21", marcado: null, name: "Pendiente SA" },
    { estado: null, iso: "2027-01-05", marcado: null, name: "Próxima" },
  ];
  entradas.sort(compararEntradasCalendario);
  assert.deepEqual(entradas.map((e) => e.name), ["Pendiente SA", "Próxima", "LVMH", "Nueva", "Vieja"]);
});

test("la última presentación sale de next_date pasada, informe o avisos", () => {
  assert.equal(ultimoResultadoDe({ today: "2026-12-23", nextDate: "2026-12-22" }), "2026-12-22");
  assert.equal(ultimoResultadoDe({ today: "2026-12-23", nextDate: "2027-02-02", reportDate: "2026-11-10", pastDates: ["2026-12-20"] }), "2026-12-20");
  assert.equal(ultimoResultadoDe({ today: "2026-12-23", nextDate: "2027-02-02" }), null);
});
