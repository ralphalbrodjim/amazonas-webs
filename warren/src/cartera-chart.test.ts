import assert from "node:assert/strict";
import test from "node:test";
import { carteraChart, euroSigno } from "./cartera-chart.ts";

test("euro signs group thousands and keep a plus only on a gain", () => {
  assert.equal(euroSigno(122352), "122.352 €");
  assert.equal(euroSigno(9900, true), "+9.900 €");
  assert.equal(euroSigno(-1200, true), "-1.200 €");
  assert.equal(euroSigno(0, true), "0 €");
  assert.equal(euroSigno(null), "N/D");
});

test("cartera charts reuse the yearly gains and accumulate value and plusvalía", () => {
  const model = carteraChart({
    actual: 9900,
    y1: 5050,
    y2: 17681,
    y3: 20227,
    cost: 112452,
    v0: 122352,
    v1: 127402,
    v2: 145083,
  });
  assert.deepEqual(model.bars.map((bar) => bar.label), ["Actual", "Año 1", "Año 2", "Año 3"]);
  assert.deepEqual(model.bars.map((bar) => bar.euros), [9900, 5050, 17681, 20227]);
  assert.ok(Math.abs((model.bars[0].ratio ?? 0) - 9900 / 112452) < 1e-12);
  assert.ok(Math.abs((model.bars[1].ratio ?? 0) - 5050 / 122352) < 1e-12);
  assert.ok(Math.abs((model.bars[2].ratio ?? 0) - 17681 / 127402) < 1e-12);
  assert.equal(model.bars[2].hint, "Año 2 interpolado entre 1A y 3A");
  assert.deepEqual(model.value.map((point) => point.euros), [122352, 127402, 145083, 165310]);
  assert.deepEqual(model.pnl.map((point) => point.euros), [9900, 14950, 32631, 52858]);
  assert.ok(Math.abs((model.pnl[0].ratio ?? 0) - 9900 / 112452) < 1e-12);
  assert.ok(Math.abs((model.pnl[3].ratio ?? 0) - 52858 / 112452) < 1e-12);
});

test("a missing step stays empty instead of inventing a total", () => {
  const model = carteraChart({ actual: null, y1: 100, y2: null, y3: 50, cost: 0, v0: 1000, v1: 1100, v2: 1100 });
  assert.equal(model.bars[0].euros, null);
  assert.equal(model.bars[0].ratio, null);
  assert.equal(model.bars[2].euros, null);
  assert.equal(model.value[3].euros, 1150);
  assert.equal(model.pnl[0].euros, null);
  assert.equal(model.pnl[0].ratio, null);
  assert.equal(model.pnl[3].euros, null);
});
