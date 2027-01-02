import assert from "node:assert/strict";
import test from "node:test";
import { fechasDelMes, ponerHecho, ponerPlan, puntosDe } from "./planSemana.ts";
import { etiquetaMes, leerNotaRocky, leerPeso, pesoValido, progresoPeso, puntosPorMes, registrarPeso, sentidoPeso, textoRocky, variacionPeso, ventanaMeses } from "./resumenModelo.ts";

test("doce meses desde diciembre de 2026 llegan a noviembre de 2027", () => {
  const meses = ventanaMeses("2026-12-12");
  assert.equal(meses.length, 12);
  assert.deepEqual(meses.slice(0, 3), ["2026-12", "2027-01", "2027-02"]);
  assert.equal(meses[11], "2027-11");
  assert.equal(etiquetaMes("2026-12"), "Dic-26");
  assert.equal(etiquetaMes("2027-01"), "Ene-27");
  assert.equal(etiquetaMes("2027-11"), "Nov-27");
});

test("un mes futuro sin hechos solo enseña la pista y el actual usa puntosDe", () => {
  const monday = "2026-12-07";
  let stored: unknown = {};
  stored = ponerPlan(stored, monday, "2026-12-07", "run", 5);
  stored = ponerHecho(stored, monday, "2026-12-07", "run", true, "2026-12-07T10:00:00Z");
  const weeks = [{ monday, value: stored }];
  const columnas = puntosPorMes(weeks, "2026-12-12");
  const diciembre = columnas[0];
  const enero = columnas[1];
  const score = puntosDe(weeks, fechasDelMes("2026-12"));
  assert.equal(diciembre.etiqueta, "Dic-26");
  assert.equal(diciembre.vacio, false);
  assert.equal(diciembre.puntos, score.puntos);
  assert.equal(diciembre.objetivo, score.objetivo);
  assert.equal(diciembre.pct, Math.round((score.puntos / score.objetivo) * 100));
  assert.equal(enero.vacio, true);
  assert.equal(enero.puntos, 0);
});

test("la variación y el anillo salen del historial real", () => {
  const entradas = [{ kg: 89.5 }, { kg: 88 }];
  assert.ok(Math.abs(variacionPeso(entradas) - (-1.5)) < 1e-9);
  assert.equal(variacionPeso([{ kg: 86 }]), 0);
  assert.equal(progresoPeso(89.5, 88, 80), 16);
  assert.equal(progresoPeso(86, 82.5, 82.5), 100);
  assert.equal(sentidoPeso(89.5, 88, 80), "cerca");
  assert.equal(sentidoPeso(88, 89, 80), "lejos");
  assert.equal(sentidoPeso(88, 88, 80), "igual");
});

test("un peso nuevo entra en el resumen con objetivo 82,5 kg y pisa el mismo día", () => {
  const primero = registrarPeso({ objetivo_kg: 80, entradas: [{ fecha: "2026-12-05", kg: 86 }] }, "2026-12-19", 85.2);
  assert.equal(primero.objetivo_kg, 82.5);
  assert.deepEqual(primero.entradas, [{ fecha: "2026-12-05", kg: 86 }, { fecha: "2026-12-19", kg: 85.2 }]);
  const mismoDia = registrarPeso(primero, "2026-12-19", 84.8);
  assert.deepEqual(mismoDia.entradas, [{ fecha: "2026-12-05", kg: 86 }, { fecha: "2026-12-19", kg: 84.8 }]);
  assert.equal(leerPeso(mismoDia).objetivoKg, 82.5);
  assert.equal(leerPeso(mismoDia).entradas.at(-1)?.kg, 84.8);
  assert.equal(pesoValido(85.2), true);
  assert.equal(pesoValido(12), false);
});

test("sin nube, el peso actual es el último registrado: 87,1 kg el 2027-01-01", () => {
  for (const value of [null, "", { objetivo_kg: 82.5, entradas: [] }]) {
    const peso = leerPeso(value);
    assert.equal(peso.objetivoKg, 82.5);
    assert.deepEqual(peso.entradas.at(-1), { fecha: "2027-01-01", kg: 87.1 });
  }
});

test("Rocky escribe el análisis con los números del periodo y no inventa un texto fijo", () => {
  const texto = textoRocky([], { objetivoKg: 82.5, entradas: [{ kg: 86 }, { kg: 84 }] }, "2026-12-12");
  assert.match(texto, /0% del plan/);
  assert.match(texto, /0 pts en el mes, 0% del objetivo mensual/);
  assert.match(texto, /57% del objetivo de peso/);
  assert.match(texto, /prioriza running y gimnasio/);
  const nota = leerNotaRocky({ comentario: "  Texto de Rocky  ", at: "2026-12-12T10:00:00Z" });
  assert.equal(nota?.texto, "Texto de Rocky");
  assert.equal(nota?.actualizado, "2026-12-12T10:00:00Z");
  assert.equal(leerNotaRocky({ texto: "   " }), null);
  assert.equal(leerNotaRocky(null), null);
});
