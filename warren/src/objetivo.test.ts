import assert from "node:assert/strict";
import test from "node:test";
import { totalesFuente } from "./math.ts";
import { arranqueObjetivo, capitalConfigurado, capitalRegistrado, construirFoto, desvioDeFila, desvioObjetivo, filasParaHistorico, gananciaObjetivo, objetivoEnFecha, objetivosIguales, pctTotalObjetivo, aportacionPatrimonioMes, ahorroPatrimonioAcumulado, LIQUIDO_TEORICO_PATRIMONIO, LIQUIDO_PATRIMONIO, LIQUIDO_BANCO, LIQUIDO_IBKR, BOLSA_TEORICA_DIC_2026, TEORICO_DIC_2026, objetivoPatrimonioMensual, objetivoPatrimonioProrrateado, rentabilidadSobreCapital, variacionPatrimonioHoy, tramosObjetivo, variacionRespectoObjetivo } from "./objetivo.ts";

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

test("a history row stores each method with target dates counted from its day", () => {
  const foto = construirFoto("2026-12-05", 85000, 100000,
    { v1: 110000, v2: 120000, v3: 130000 },
    { v1: null, v2: null, v3: null },
    { v1: 90000, v2: 95000, v3: 99000 });
  assert.equal(foto.as_of, "2026-12-05");
  assert.equal(foto.mixto_3y, 130000);
  assert.equal(foto.mixto_1y_on, "2027-12-05");
  assert.equal(foto.tikr_1y_on, null);
  assert.equal(foto.warren_2y, 95000);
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
});

test("a 10.000 € cash deposit does not inflate the gap versus the objective", () => {
  const cierre = 124834.33;
  const hoy = 135910;
  const nudos = { v1: 160000, v2: 190000, v3: 220000 };
  const vacio = { v1: null, v2: null, v3: null };
  const legacy = construirFoto("2026-12-05", 113648.95, 113648.95, vacio, vacio, vacio);
  // El punto cero es fijo (23/12/2026 · 144.641 € con 95.000 € aportados):
  // solo lo mueve el dinero neto añadido o retirado desde entonces.
  const partida = arranqueObjetivo(95000);
  assert.deepEqual(partida, { fecha: "2026-12-23", valor: 144641 });
  assert.deepEqual(arranqueObjetivo(), partida);
  assert.equal(arranqueObjetivo(105000).valor, 144641 + 10000);
  assert.equal(arranqueObjetivo(85000).valor, 144641 - 10000);

  const conDeposito = variacionRespectoObjetivo(144641 + 10000, arranqueObjetivo(105000), "2026-12-23", nudos);
  const soloMercado = variacionRespectoObjetivo(144641, partida, "2026-12-23", nudos);
  const inflada = variacionRespectoObjetivo(144641 + 10000, partida, "2026-12-23", nudos);
  assert.ok(conDeposito.euros !== null && soloMercado.euros !== null && inflada.euros !== null);
  assert.equal(inflada.euros, 10000);
  assert.equal(conDeposito.euros, 0);
  assert.equal(soloMercado.euros, 0);
  assert.equal(conDeposito.desvio, 0);
  assert.ok(inflada.desvio !== null && inflada.desvio > 0.06);

  const fila = construirFoto("2026-12-12", 95000, hoy, nudos, nudos, nudos);
  const mercado = construirFoto("2026-12-12", 85000, hoy - 10000, nudos, nudos, nudos);
  const desvio = desvioDeFila(fila, "mixto");
  const desvioMercado = desvioDeFila(mercado, "mixto");
  assert.ok(desvio !== null && desvioMercado !== null && Math.abs(desvio - desvioMercado) < 0.01);

  // El capital legacy con céntimos no mueve el punto cero del histórico.
  const despues = construirFoto("2026-12-09", 95000, cierre, nudos, nudos, nudos);
  assert.equal(desvioDeFila({ ...despues, capital_aportado: legacy.capital_aportado }, "mixto"), desvioDeFila(despues, "mixto"));
});

test("objetivo hoy shows the percent gap versus the plan", () => {
  assert.equal(Math.round((desvioObjetivo(102.3, 100) ?? 0) * 1000), 23);
  assert.equal(Math.round((desvioObjetivo(98.5, 100) ?? 0) * 1000), -15);
  assert.equal(desvioObjetivo(100, 100), 0);
  assert.equal(desvioObjetivo(100, 0), null);
  assert.equal(desvioObjetivo(null, 100), null);
});

test("punto cero fijo hoy y objetivo hoy desde ese inicio hasta 3 años", () => {
  // Cifras de la captura del 23/12/2026: punto cero ese día, 144.641 €.
  const inicio = arranqueObjetivo(95000);
  const totales = {
    mixto: { v1: 162290, v2: 183752, v3: 208440 },
    tikr: { v1: 182941, v2: 205726, v3: 232221 },
    warren: { v1: 141639, v2: 161652, v3: 184660 },
  };
  const mixto = tramosObjetivo(inicio, "2026-12-23", totales.mixto);
  assert.deepEqual(mixto.map((tramo) => [tramo.label, tramo.iso]), [
    ["Punto cero", "2026-12-23"],
    ["Objetivo hoy", "2026-12-23"],
    ["Año 1", "2027-12-23"],
    ["Año 2", "2028-12-23"],
    ["Año 3", "2029-12-23"],
  ]);
  // En el punto cero, objetivo hoy es la partida en los tres métodos.
  for (const metodo of ["mixto", "tikr", "warren"] as const) {
    assert.equal(tramosObjetivo(inicio, "2026-12-23", totales[metodo])[1].value, 144641);
  }
  assert.deepEqual(mixto.slice(2).map((tramo) => tramo.value), [162290, 183752, 208440]);
  // Al día siguiente ya no se reancla: cada método suma su deriva desde el
  // punto cero (Warren baja hacia su tramo de 1 año, TIKR sube más).
  const manana = (metodo: keyof typeof totales) => tramosObjetivo(inicio, "2026-12-24", totales[metodo])[1].value ?? 0;
  assert.equal(Math.round(manana("mixto")), 144689);
  assert.equal(Math.round(manana("tikr")), 144746);
  assert.equal(Math.round(manana("warren")), 144633);
  // Y al año, objetivo hoy es el tramo de 1 año de cada método: el desvío
  // se acumula desde el punto cero en vez de volver a cero cada mañana.
  for (const metodo of ["mixto", "tikr", "warren"] as const) {
    assert.equal(tramosObjetivo(inicio, "2027-12-23", totales[metodo])[1].value, totales[metodo].v1);
    assert.equal(tramosObjetivo(inicio, "2029-12-23", totales[metodo])[1].value, totales[metodo].v3);
  }
  const alAno = variacionRespectoObjetivo(150000, inicio, "2027-12-23", totales.mixto);
  assert.equal(alAno.objetivoHoy, 162290);
  assert.ok(alAno.desvio !== null && alAno.desvio < -0.07);
  // Resumen de arriba: % total a 3 años desde el punto cero, por categoría.
  const total = (metodo: keyof typeof totales) => Math.round((pctTotalObjetivo(inicio.valor, totales[metodo].v3) ?? 0) * 1000) / 10;
  assert.equal(total("mixto"), 44.1);
  assert.equal(total("tikr"), 60.5);
  assert.equal(total("warren"), 27.7);
  assert.equal(pctTotalObjetivo(0, 208440), null);
  assert.equal(pctTotalObjetivo(144641, null), null);
  // Resumen: dinero a ganar para el presupuesto del año siguiente (Año 1)
  // desde el punto cero, en € y %. Warren sale negativo: su Año 1
  // (141.639 €) está por debajo del punto cero (144.641 €).
  const ano1 = (metodo: keyof typeof totales) => gananciaObjetivo(inicio.valor, totales[metodo].v1);
  assert.equal(ano1("mixto").euros, 17649);
  assert.equal(Math.round((ano1("mixto").pct ?? 0) * 1000) / 10, 12.2);
  assert.equal(ano1("tikr").euros, 38300);
  assert.equal(Math.round((ano1("tikr").pct ?? 0) * 1000) / 10, 26.5);
  assert.equal(ano1("warren").euros, -3002);
  assert.equal(Math.round((ano1("warren").pct ?? 0) * 1000) / 10, -2.1);
  assert.deepEqual(gananciaObjetivo(0, 162290), { euros: null, pct: null });
  assert.deepEqual(gananciaObjetivo(144641, null), { euros: null, pct: null });
});

test("historico va acorde al punto cero, no a la primera fila guardada", () => {
  // Captura del 23/12/2026: el histórico anclaba a la primera fila
  // (05/12 · 123.082 €) y ponía el 22/12 en +15,9 % Mixto, mientras el
  // Dashboard, desde el punto cero fijo, lo tenía en línea (0,0 %).
  const totales = {
    mixto: { v1: 162290, v2: 183752, v3: 208440 },
    tikr: { v1: 182941, v2: 205726, v3: 232221 },
    warren: { v1: 141639, v2: 161652, v3: 184660 },
  };
  const fila = (asOf: string, valor: number) =>
    construirFoto(asOf, 95000, valor, totales.mixto, totales.tikr, totales.warren);
  // 22/12, con el valor del punto cero: en línea en los tres métodos.
  for (const metodo of ["mixto", "tikr", "warren"] as const) {
    assert.equal(desvioDeFila(fila("2026-12-22", 144641), metodo), 0);
    assert.equal(desvioDeFila(fila("2026-12-23", 144641), metodo), 0);
  }
  // Antes del punto cero es distancia a ese punto: 21/12, -0,8 % aprox.
  const antes = desvioDeFila(fila("2026-12-21", 143413), "mixto");
  assert.ok(antes !== null && Math.abs(antes - (143413 / 144641 - 1)) < 1e-9);
  // Desde el punto cero cada método suma su deriva, igual que el
  // Dashboard: al día siguiente, con el mismo valor, Mixto y TIKR van
  // por detrás de su objetivo de ese día y Warren por delante.
  assert.ok((desvioDeFila(fila("2026-12-24", 144641), "mixto") ?? 0) < 0);
  assert.ok((desvioDeFila(fila("2026-12-24", 144641), "tikr") ?? 0) < 0);
  assert.ok((desvioDeFila(fila("2026-12-24", 144641), "warren") ?? 0) > 0);
  // Y coincide con variacionRespectoObjetivo, el cálculo del Dashboard.
  const inicio = arranqueObjetivo(95000);
  assert.equal(
    desvioDeFila(fila("2027-06-23", 155000), "mixto"),
    variacionRespectoObjetivo(155000, inicio, "2027-06-23", totales.mixto).desvio,
  );
});

test("patrimonio: 700 al mes + 4.000 en marzo + 1.500 en julio y diciembre", () => {
  assert.equal(aportacionPatrimonioMes(1), 700);
  assert.equal(aportacionPatrimonioMes(3), 4700);
  assert.equal(aportacionPatrimonioMes(7), 2200);
  assert.equal(aportacionPatrimonioMes(12), 2200);
  assert.equal(ahorroPatrimonioAcumulado("2026-12-23"), 0);
  assert.equal(ahorroPatrimonioAcumulado("2027-01-23"), 700);
  assert.equal(ahorroPatrimonioAcumulado("2027-03-23"), 6100);
  assert.equal(ahorroPatrimonioAcumulado("2027-07-23"), 10400);
  assert.equal(ahorroPatrimonioAcumulado("2027-12-23"), 15400);
  assert.equal(ahorroPatrimonioAcumulado("2029-12-23"), 46200);
});

test("patrimonio: líquido de 6.200 € en el real, banco + IBKR", () => {
  assert.equal(LIQUIDO_BANCO, 6000);
  assert.equal(LIQUIDO_IBKR, 200);
  assert.equal(LIQUIDO_PATRIMONIO, LIQUIDO_BANCO + LIQUIDO_IBKR);
  assert.equal(LIQUIDO_PATRIMONIO, 6200);
});

test("patrimonio: teórico de dic 2026 = bolsa 146.000 + líquido 6.000", () => {
  assert.equal(BOLSA_TEORICA_DIC_2026, 146000);
  assert.equal(LIQUIDO_TEORICO_PATRIMONIO, 6000);
  assert.equal(TEORICO_DIC_2026, 152000);
});

test("patrimonio: solo 2027, objetivo = bolsa mixta + ahorro, realidad en cero", () => {
  const inicio = arranqueObjetivo(95000);
  const mixto = { v1: 162290, v2: 183752, v3: 208440 };
  const meses = objetivoPatrimonioMensual(inicio, mixto);
  assert.equal(meses.length, 12);
  assert.equal(meses[0].iso, "2027-01-23");
  assert.equal(meses[0].aportacion, 700);
  // Diciembre de 2027: bolsa mixta Año 1 (162.290) + un año de ahorro
  // (15.400) + líquido teórico (6.000).
  const dic27 = meses[11];
  assert.equal(dic27.iso, "2027-12-23");
  assert.equal(Math.round(dic27.bolsaMixta ?? 0), 162290);
  assert.equal(dic27.liquidoTeorico, 6000);
  assert.equal(LIQUIDO_TEORICO_PATRIMONIO, 6000);
  assert.equal(Math.round(dic27.objetivo ?? 0), 162290 + 15400 + 6000);
  // Solo 2027: el último mes es diciembre de 2027, sin 2028 ni 2029.
  assert.equal(meses[meses.length - 1].iso, "2027-12-23");
  // Realidad aún sin dictar: real sin poner, aportaciones y variaciones a cero.
  for (const mes of meses) {
    assert.equal(mes.realBolsa, null);
    assert.equal(mes.aportacionReal, 0);
    assert.equal(mes.aportacionRealAcumulada, 0);
    // Sin real dictado tampoco hay patrimonio real; el líquido es 6.200 € (banco 6.000 + IBKR 200).
    assert.equal(mes.liquido, 6200);
    assert.equal(mes.liquidoBanco, 6000);
    assert.equal(mes.liquidoIbkr, 200);
    assert.equal(mes.patrimonioReal, null);
    assert.equal(mes.variacion, 0);
    // Sin real dictado no hay diferencia contra el teórico.
    assert.equal(mes.diferencia, null);
    assert.equal(mes.diferenciaPct, null);
    // Columnas teóricas: teórico = bolsa + ahorro acum. (+ líquido teórico).
    assert.equal(Math.round(mes.objetivo ?? 0), Math.round((mes.bolsaMixta ?? 0) + mes.ahorroAcumulado + mes.liquidoTeorico));
    assert.equal(mes.liquidoTeorico, 6000);
  }
  // Sin totales mixtos no se inventa objetivo, pero el ahorro sigue.
  const sinBolsa = objetivoPatrimonioMensual(inicio, { v1: null, v2: null, v3: null });
  assert.equal(sinBolsa[0].objetivo, null);
  assert.equal(sinBolsa[0].ahorroAcumulado, 700);
});

test("patrimonio: objetivo de hoy prorrateado por días entre hitos", () => {
  const inicio = arranqueObjetivo(95000);
  const mixto = { v1: 162290, v2: 183752, v3: 208440 };
  const meses = objetivoPatrimonioMensual(inicio, mixto);
  // En el punto cero, la prorata es la bolsa de partida + líquido teórico.
  assert.equal(objetivoPatrimonioProrrateado(inicio, meses, "2026-12-23")?.objetivo, 144641 + 6000);
  // 26/12/2026: 3 de los 31 días entre el punto cero y ene 2027.
  const dic26 = objetivoPatrimonioProrrateado(inicio, meses, "2026-12-26");
  assert.equal(dic26?.desdeIso, "2026-12-23");
  assert.equal(dic26?.hastaIso, "2027-01-23");
  assert.ok(Math.abs((dic26?.fraccion ?? 0) - 3 / 31) < 1e-9);
  const esperadoDic26 = 150641 + ((meses[0].objetivo ?? 0) - 150641) * (3 / 31);
  assert.ok(Math.abs((dic26?.objetivo ?? 0) - esperadoDic26) < 1e-6);
  // En el hito del mes coincide con el objetivo de la tabla.
  assert.equal(objetivoPatrimonioProrrateado(inicio, meses, "2027-01-23")?.objetivo, meses[0].objetivo);
  // A mitad de camino entre ene y feb, mitad de la subida del mes.
  const mitad = objetivoPatrimonioProrrateado(inicio, meses, "2027-02-07");
  assert.ok(Math.abs((mitad?.fraccion ?? 0) - 15 / 31) < 1e-9);
  // Después del último hito se queda en el objetivo de dic 2027.
  assert.equal(objetivoPatrimonioProrrateado(inicio, meses, "2028-01-15")?.objetivo, meses[11].objetivo);
  // Sin objetivo de bolsa no se inventa prorata.
  const sinBolsa = objetivoPatrimonioMensual(inicio, { v1: null, v2: null, v3: null });
  assert.equal(objetivoPatrimonioProrrateado(inicio, sinBolsa, "2027-06-01"), null);
});

test("patrimonio: variación de hoy frente a prorata, la del % de la casita", () => {
  const inicio = arranqueObjetivo(95000);
  const meses = objetivoPatrimonioMensual(inicio, { v1: 162290, v2: 183752, v3: 208440 });
  // Bolsa 146.770 € + líquido real 6.200 € (banco 6.000 + IBKR 200) = 152.970 € el 29/12/2026.
  const hoy = variacionPatrimonioHoy(146770, inicio, meses, "2026-12-29");
  assert.equal(hoy.realHoy, 152970);
  assert.equal(hoy.prorataHoy?.objetivo, objetivoPatrimonioProrrateado(inicio, meses, "2026-12-29")?.objetivo);
  assert.ok(Math.abs((hoy.variacionHoy ?? 0) - (152970 - (hoy.prorataHoy?.objetivo ?? 0))) < 1e-9);
  assert.ok(Math.abs((hoy.variacionHoyPct ?? 0) - ((hoy.variacionHoy ?? 0) / (hoy.prorataHoy?.objetivo ?? 1)) * 100) < 1e-9);
  // Sin bolsa no se inventa variación.
  const sin = variacionPatrimonioHoy(null, inicio, meses, "2026-12-29");
  assert.equal(sin.realHoy, null);
  assert.equal(sin.variacionHoy, null);
  assert.equal(sin.variacionHoyPct, null);
});
