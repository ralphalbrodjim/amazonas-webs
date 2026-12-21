import assert from "node:assert/strict";
import test from "node:test";
import { fechaCalendarioConfirmada } from "./detalle-model.ts";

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
