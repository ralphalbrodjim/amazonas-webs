import assert from "node:assert/strict";
import test from "node:test";
import { totalesFuente } from "./math.ts";
import { anclaPrevia, arranqueObjetivo, capitalConfigurado, capitalRegistrado, construirFoto, desvioDeFila, desvioObjetivo, filasParaHistorico, objetivoEnFecha, objetivosIguales, rentabilidadSobreCapital, variacionRespectoObjetivo } from "./objetivo.ts";

test("targets match the cartera euro sums and capital falls back to 95.000", () => {
  assert.equal(capitalRegistrado([]), 95000);
  assert.equal(capitalRegistrado([1000, null]), 1000);
  const rows = [{
    valueEur: 100, price: 10, shares: 10, avg: 8, currency: "EUR", units: null,
    warren1: 12, tikr1: 11, warren3: 15, tikr3: 16,
  }];
  const warren = totalesFuente(rows, "warren");
  assert.equal(warren.v0, 100);
  assert.equal(warren.v1, 120);
  assert.equal(warren.v3, 150);
  assert.ok(warren.v2 !== null && warren.v2 > 120 && warren.v2 < 150);
  assert.equal(totalesFuente(rows, "tikr").v1, 110);
  assert.equal(rentabilidadSobreCapital(120, 100), 0.2);
  assert.equal(objetivoEnFecha("2026-11-29", 100, "2026-11-29", [{ iso: "2027-11-29", value: 120 }]), 100);
  const halfway = objetivoEnFecha("2026-01-01", 100, "2026-07-02", [{ iso: "2027-01-01", value: 200 }]);
  assert.ok(halfway > 140 && halfway < 160);
});

test("a history row stores each method and the path starts from the previous close", () => {
  const foto = construirFoto("2026-12-05", 85000, 100000,
    { v1: 110000, v2: 120000, v3: 130000 },
    { v1: null, v2: null, v3: null },
    { v1: 90000, v2: 95000, v3: 99000 });
  assert.equal(foto.as_of, "2026-12-05");
  assert.equal(foto.mixto_3y, 130000);
  assert.equal(foto.mixto_1y_on, "2027-12-05");
  assert.equal(foto.tikr_1y_on, null);
  assert.equal(foto.warren_2y, 95000);
  assert.equal(anclaPrevia([
    { as_of: "2026-12-05", valor_actual: 100000 },
    { as_of: "2026-12-04", valor_actual: 99000 },
  ], "2026-12-05")?.valor, 99000);
  assert.equal(anclaPrevia([{ as_of: "2026-12-05", valor_actual: 100000 }], "2026-12-05"), null);
});

test("configured capital stays at 95.000 until Ralph stores another amount", () => {
  assert.equal(capitalConfigurado(undefined), 95000);
  assert.equal(capitalConfigurado(null), 95000);
  assert.equal(capitalConfigurado(0), 95000);
  assert.equal(capitalConfigurado("no"), 95000);
  assert.equal(capitalConfigurado("95000"), 95000);
  assert.equal(capitalConfigurado("85000"), 85000);
  assert.equal(capitalConfigurado(90000), 90000);
});

test("history keeps the baseline, target changes and the newest row", () => {
  const base = construirFoto("2026-11-30", 85000, 100000, { v1: 110000, v2: 120000, v3: 130000 }, { v1: 110000, v2: 120000, v3: 140000 }, { v1: 110000, v2: 120000, v3: 150000 });
  const same = construirFoto("2026-12-01", 85000, 101000, { v1: 110000, v2: 120000, v3: 130000 }, { v1: 110000, v2: 120000, v3: 140000 }, { v1: 110000, v2: 120000, v3: 150000 });
  const changed = construirFoto("2026-12-02", 85000, 102000, { v1: 110000, v2: 120000, v3: 131000 }, { v1: 110000, v2: 120000, v3: 140000 }, { v1: 110000, v2: 120000, v3: 150000 });
  const newest = construirFoto("2026-12-05", 85000, 104000, { v1: 110000, v2: 120000, v3: 131000 }, { v1: 110000, v2: 120000, v3: 140000 }, { v1: 110000, v2: 120000, v3: 150000 });
  assert.equal(objetivosIguales(base, same), true);
  assert.equal(objetivosIguales(base, changed), false);
  assert.deepEqual(filasParaHistorico([newest, same, base, changed]).map((row) => row.as_of), ["2026-11-30", "2026-12-02", "2026-12-05"]);
  assert.equal(desvioDeFila(base, base, "mixto"), 0);
  const later = desvioDeFila(base, newest, "mixto");
  assert.ok(later !== null && later > 0);
});

test("a 10.000 € cash deposit does not inflate the gap versus the objective", () => {
  const cierre = 124834.33;
  const hoy = 135910;
  const nudos = { v1: 160000, v2: 190000, v3: 220000 };
  const vacio = { v1: null, v2: null, v3: null };
  const ancla = construirFoto("2026-12-09", 85000, cierre, nudos, nudos, nudos);
  const legacy = construirFoto("2026-12-05", 113648.95, 113648.95, vacio, vacio, vacio);
  const partida = arranqueObjetivo([legacy, ancla], "2026-12-12", hoy, 95000);
  assert.equal(partida.fecha, "2026-12-09");
  assert.equal(partida.valor, cierre + (95000 - 85000));
  assert.equal(anclaPrevia([ancla], "2026-12-12", 95000)?.valor, cierre + 10000);
  assert.equal(anclaPrevia([ancla], "2026-12-12", 85000)?.valor, cierre);
  assert.equal(anclaPrevia([legacy], "2026-12-12", 95000)?.valor, 113648.95);
  assert.equal(arranqueObjetivo([legacy], "2026-12-12", hoy, 95000).valor, 113648.95);

  const conDeposito = variacionRespectoObjetivo(hoy, partida, "2026-12-12", nudos);
  const soloMercado = variacionRespectoObjetivo(hoy - 10000, { fecha: "2026-12-09", valor: cierre }, "2026-12-12", nudos);
  const inflada = variacionRespectoObjetivo(hoy, { fecha: "2026-12-09", valor: cierre }, "2026-12-12", nudos);
  assert.ok(conDeposito.euros !== null && soloMercado.euros !== null && inflada.euros !== null);
  assert.ok(inflada.euros > 10000);
  assert.ok(conDeposito.euros < 2500);
  assert.ok(Math.abs(conDeposito.euros - soloMercado.euros) < 400);
  assert.ok(conDeposito.desvio !== null && conDeposito.desvio < 0.02);
  assert.ok(inflada.desvio !== null && inflada.desvio > 0.07);

  const fila = construirFoto("2026-12-12", 95000, hoy, nudos, nudos, nudos);
  const mercado = construirFoto("2026-12-12", 85000, hoy - 10000, nudos, nudos, nudos);
  const desvio = desvioDeFila(ancla, fila, "mixto");
  const desvioMercado = desvioDeFila(ancla, mercado, "mixto");
  assert.ok(desvio !== null && desvioMercado !== null && Math.abs(desvio - desvioMercado) < 0.01);

  const despues = construirFoto("2026-12-09", 95000, cierre, nudos, nudos, nudos);
  assert.equal(desvioDeFila(legacy, despues, "mixto"), desvioDeFila({ ...legacy, capital_aportado: 95000 }, despues, "mixto"));
});

test("objetivo hoy shows the percent gap versus the plan", () => {
  assert.equal(Math.round((desvioObjetivo(102.3, 100) ?? 0) * 1000), 23);
  assert.equal(Math.round((desvioObjetivo(98.5, 100) ?? 0) * 1000), -15);
  assert.equal(desvioObjetivo(100, 100), 0);
  assert.equal(desvioObjetivo(100, 0), null);
  assert.equal(desvioObjetivo(null, 100), null);
});
