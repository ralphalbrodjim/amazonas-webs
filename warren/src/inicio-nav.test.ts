import assert from "node:assert/strict";
import test from "node:test";
import { destinoDeInicio } from "./inicio-nav.ts";

test("each home button opens its real screen", () => {
  assert.deepEqual(destinoDeInicio("detalle"), { screen: "detalle", pane: "listado" });
  assert.deepEqual(destinoDeInicio("resumen"), { screen: "resumen" });
  assert.deepEqual(destinoDeInicio("cartera"), { screen: "cartera" });
  assert.deepEqual(destinoDeInicio("objetivo"), { screen: "objetivo" });
  assert.deepEqual(destinoDeInicio("realizadas"), { screen: "realizados" });
  assert.deepEqual(destinoDeInicio("informes"), { screen: "detalle", pane: "informes" });
  assert.equal(destinoDeInicio("ficha"), null);
});
