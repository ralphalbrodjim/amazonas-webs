import assert from "node:assert/strict";
import test from "node:test";
import { resumenEstructurado, resumenFinal } from "./resumen.ts";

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

test("structured resumen_final is read from the report, its data or its payload", () => {
  const bloque = { precio_actual: 10, moneda: "EUR", fcf_normalizado_m: 20, crecimiento_fcf_pct: 4, proyeccion: [{ anio: 2026, fcf_m: 20, fcf_accion: 1 }] };
  assert.equal(resumenEstructurado({ resumen_final: bloque })?.precio_actual, 10);
  assert.equal(resumenEstructurado({ data: { resumen_final: bloque } })?.moneda, "EUR");
  assert.equal(resumenEstructurado({ payload: { resumen_final: JSON.stringify(bloque) } })?.fcf_normalizado_m, 20);
  assert.equal(resumenEstructurado({ resumen_final: "solo texto" }), null);
  assert.equal(resumenEstructurado({ resumen_final: {} }), null);
  assert.equal(resumenFinal({ resumen_final: "solo texto", dashboard: { veredicto: { texto: "No este." } } }, null), "solo texto");
});
