import assert from "node:assert/strict";
import test from "node:test";
import { resumenFinal } from "./resumen.ts";

test("the final summary repeats the report and adds no figures", () => {
  const doc = {
    resumen_final: "Es un negocio claro. El precio de entrada sigue en el informe.",
    dashboard: { veredicto: { texto: "No uses este texto." } },
  };
  assert.equal(resumenFinal(doc, "Conclusión: otro texto."), doc.resumen_final);
  const verdict = { dashboard: { veredicto: { texto: "Negocio de alta calidad, con una caída del 24 %." } } };
  assert.equal(resumenFinal(verdict, null), "Negocio de alta calidad, con una caída del 24 %.");
  const letter = "Te propongo Ejemplo.\n\nConclusión: es un negocio sencillo.\n\nMás tablas 99.";
  assert.equal(resumenFinal(null, letter), "es un negocio sencillo.");
  assert.equal(resumenFinal({}, "Sin cierre escrito."), null);
  assert.equal(resumenFinal(null, null), null);
});
