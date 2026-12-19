import assert from "node:assert/strict";
import test from "node:test";
import { BLOQUES, BLOQUES_CERRADOS, actividadHecha, bloqueAbierto, desfaseCurso, fechaAvance, fraccionAvance, mesesDelCamino, posicionTiempo, resumen, sumarDias } from "./curso-model.mjs";

test("la semana 1 son los siete días posteriores al 6 de diciembre de 2026", () => {
  assert.equal(BLOQUES_CERRADOS[0].desde, "2026-12-14");
  assert.equal(BLOQUES_CERRADOS[0].hasta, "2026-12-20");
  assert.equal(BLOQUES[1].desde, "2026-12-07");
  assert.equal(BLOQUES[1].hasta, "2026-12-13");
  assert.equal(sumarDias("2026-12-06", 7), "2026-12-13");
});

test("sin intentos el progreso es cero y el bloque 1 sigue cerrado", () => {
  const hoy = "2026-12-05";
  const vista = resumen({ hoy, attempts: {}, writings: [], speakings: [] });
  assert.equal(vista.hechas, 0);
  assert.equal(vista.total, 5);
  assert.equal(vista.pct, 0);
  assert.equal(vista.bloque.id, "b0");
  assert.equal(vista.retrasado, false);
  assert.equal(bloqueAbierto(1, { attempts: {} }), false);
});

test("el bloque 1 se abre solo cuando las cinco partes del examen están hechas", () => {
  const attempts = {};
  for (const actividad of BLOQUES[0].actividades) {
    if (actividad.codes) actividad.codes.forEach((code) => { attempts[code] = { status: "correct", counts: true }; });
  }
  const aMedias = { attempts, writings: [], speakings: [] };
  assert.equal(bloqueAbierto(1, aMedias), false);
  const completo = {
    attempts,
    writings: [{ prompt_code: "b0-writing", body: "It is often argued that remote work changes both output and contact." }],
    speakings: [{ turns: [{ activity: "b0-speaking", text: "I chose to change teams." }] }],
  };
  assert.equal(actividadHecha(BLOQUES[0].actividades[3], completo), true);
  assert.equal(bloqueAbierto(1, completo), true);
  assert.equal(resumen({ ...completo, hoy: "2026-12-07" }).total, 12);
});

test("un listening sin audio real no cuenta como hecho", () => {
  const listening = BLOQUES[0].actividades.find((item) => item.id === "b0-listening");
  const attempts = {};
  listening.codes.forEach((code) => { attempts[code] = { status: "correct", counts: false }; });
  assert.equal(actividadHecha(listening, { attempts }), false);
});

test("la línea de tiempo va de diciembre de 2026 a diciembre de 2027 y solo avanza con lo hecho", () => {
  const meses = mesesDelCamino();
  assert.equal(meses[0].etiqueta, "dic");
  assert.equal(meses.at(-1).etiqueta, "dic 2027");
  assert.equal(meses.length, 13);
  assert.equal(posicionTiempo("2026-12-06"), 0);
  assert.equal(fraccionAvance({ attempts: {}, writings: [], speakings: [] }), 0);
  const attempts = {};
  for (const actividad of BLOQUES[0].actividades) {
    if (actividad.codes) actividad.codes.forEach((code) => { attempts[code] = { status: "correct", counts: true }; });
  }
  const parcial = { attempts, writings: [], speakings: [] };
  assert.equal(fechaAvance(parcial), null);
  const completo = {
    attempts,
    writings: [{ prompt_code: "b0-writing", body: "Texto real del examen." }],
    speakings: [{ turns: [{ activity: "b0-speaking", text: "Una respuesta." }] }],
  };
  assert.equal(fechaAvance(completo), "2026-12-06");
  assert.ok(fraccionAvance(completo) > 0);
  assert.ok(fraccionAvance(completo) < 0.02);
});

test("pasar la fecha del examen sin hacerlo es retraso", () => {
  const vista = resumen({ hoy: "2026-12-07", attempts: {}, writings: [], speakings: [] });
  assert.equal(vista.retrasado, true);
});

test("la línea temporal marca el plan de hoy, el avance real y los días de diferencia", () => {
  const vacio = desfaseCurso({ hoy: "2026-12-06", attempts: {}, writings: [], speakings: [] });
  assert.equal(vacio.estado, "al-dia");
  assert.equal(vacio.dias, 0);
  assert.equal(vacio.planFecha, "2026-12-06");
  const tarde = desfaseCurso({ hoy: "2026-12-19", attempts: {}, writings: [], speakings: [] });
  assert.equal(tarde.estado, "retraso");
  assert.equal(tarde.dias, 13);
  const attempts = {};
  for (const actividad of BLOQUES[0].actividades) {
    if (actividad.codes) actividad.codes.forEach((code) => { attempts[code] = { status: "correct", counts: true }; });
  }
  const examen = {
    hoy: "2026-12-07",
    attempts,
    writings: [{ prompt_code: "b0-writing", body: "Texto real del examen." }],
    speakings: [{ turns: [{ activity: "b0-speaking", text: "Una respuesta." }] }],
  };
  const alDia = desfaseCurso(examen);
  assert.equal(alDia.estado, "al-dia");
  assert.equal(alDia.realFecha, "2026-12-06");
  const adelantado = desfaseCurso({ ...examen, hoy: "2026-12-06" });
  assert.equal(adelantado.estado, "al-dia");
});
