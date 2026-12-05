import assert from "node:assert/strict";
import test from "node:test";
import { autorCola, moverCola } from "./cola.ts";

test("only an explicit warren mark is Warren", () => {
  assert.equal(autorCola("warren"), "warren");
  assert.equal(autorCola("alberto"), "alberto");
  assert.equal(autorCola(null), "alberto");
  assert.equal(autorCola("otro"), "alberto");
});

test("arrows and drags reorder without dropping a company", () => {
  assert.deepEqual(moverCola(["AVGO", "ADBE", "ORCL"], 2, 0), ["ORCL", "AVGO", "ADBE"]);
  assert.deepEqual(moverCola(["AVGO", "ADBE", "ORCL"], 0, 1), ["ADBE", "AVGO", "ORCL"]);
  assert.equal(moverCola(["AVGO"], 0, 0), null);
  assert.equal(moverCola(["AVGO"], 0, 2), null);
});
