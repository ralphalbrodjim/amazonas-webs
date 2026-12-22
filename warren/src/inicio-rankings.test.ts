import assert from "node:assert/strict";
import test from "node:test";
import { bottomCagrInicio, rankingOroInicio, resultadoDe, topCagrInicio } from "./detalle-model.ts";
import { fechaResultadoCorta, pct, precioObjetivo } from "./format.ts";
import { cagr3, carteraFuenteTargets, priceReturn, type CarteraFuente } from "./math.ts";

test("el top 5 de CAGR a 3 años deja fuera los huecos y ordena de mayor a menor", () => {
  const rows = [
    { ticker: "AAA", name: "Alfa", cagr3: 0.12, cagr1: 0.4, company: { ticker: "AAA" } },
    { ticker: "BBB", name: "Beta", cagr3: 0.31, cagr1: 0.1, company: { ticker: "BBB" } },
    { ticker: "CCC", name: "Gamma", cagr3: null, cagr1: 0.5, company: { ticker: "CCC" } },
    { ticker: "DDD", name: "Delta", cagr3: 0.22, cagr1: 0.2, company: { ticker: "DDD" } },
    { ticker: "EEE", name: "Épsilon", cagr3: 0.18, cagr1: 0.05, company: { ticker: "EEE" } },
    { ticker: "FFF", name: "Zeta", cagr3: 0.27, cagr1: 0.3, company: { ticker: "FFF" } },
    { ticker: "GGG", name: "Eta", cagr3: 0.09, cagr1: 0.02, company: { ticker: "GGG" } },
  ];
  assert.deepEqual(topCagrInicio(rows, "cagr3").map((row) => [row.ticker, row.value]), [
    ["BBB", 0.31],
    ["FFF", 0.27],
    ["DDD", 0.22],
    ["EEE", 0.18],
    ["AAA", 0.12],
  ]);
  assert.equal(pct(0.245), "+24,5 %");
});

test("el top 5 de CAGR a 1 año usa el mismo recorte y el desempate por ticker", () => {
  const rows = [
    { ticker: "ZZZ", name: "Zeta", cagr3: 0.1, cagr1: 0.2, company: { ticker: "ZZZ" } },
    { ticker: "AAA", name: "Alfa", cagr3: 0.1, cagr1: 0.2, company: { ticker: "AAA" } },
    { ticker: "MMM", name: "Mu", cagr3: 0.1, cagr1: 0.41, company: { ticker: "MMM" } },
    { ticker: "BBB", name: "Beta", cagr3: 0.1, cagr1: null, company: { ticker: "BBB" } },
  ];
  assert.deepEqual(topCagrInicio(rows, "cagr1").map((row) => row.ticker), ["MMM", "AAA", "ZZZ"]);
});

test("el ranking dorado guarda solo Mixto 1A ≥ 30 % y ordena el potencial de mayor a menor", () => {
  const rows = [
    { ticker: "LOW", name: "Bajo", objetivoMixto1a: 129.9, precio: 100, company: { ticker: "LOW" } },
    { ticker: "MID", name: "Medio", objetivoMixto1a: 134, precio: 100, company: { ticker: "MID" } },
    { ticker: "HIGH", name: "Alto", objetivoMixto1a: 160, precio: 100, company: { ticker: "HIGH" } },
    { ticker: "EDGE", name: "Borde", objetivoMixto1a: 130, precio: 100, company: { ticker: "EDGE" } },
    { ticker: "NONE", name: "Hueco", objetivoMixto1a: null, precio: 100, company: { ticker: "NONE" } },
  ];
  assert.deepEqual(rankingOroInicio(rows).map((row) => [row.ticker, row.etiqueta, row.potencial]), [
    ["HIGH", "+60%", 0.6],
    ["MID", "+34%", 0.34],
    ["EDGE", "+30%", 0.3],
  ]);
  assert.deepEqual(rankingOroInicio([{ ticker: "LOW", name: "Bajo", objetivoMixto1a: 120, precio: 100 }]), []);
});

function cifrasFuente(
  fuente: CarteraFuente,
  rows: { ticker: string; name: string; price: number; warren1: number | null; tikr1: number | null; warren3: number | null; tikr3: number | null; currency?: string }[],
) {
  return rows.map((row) => {
    const picked = carteraFuenteTargets(fuente, row.warren1, row.tikr1, row.warren3, row.tikr3);
    const mixto = carteraFuenteTargets("mixto", row.warren1, row.tikr1, row.warren3, row.tikr3);
    return {
      ticker: row.ticker,
      name: row.name,
      price: row.price,
      cagr3: cagr3(picked.target3, row.price),
      cagr1: priceReturn(picked.target1, row.price),
      mixto1: mixto.target1,
      company: { ticker: row.ticker },
    };
  });
}

test("las cifras del inicio coinciden con el Listado y siguen el selector Mixto | Warren | TIKR", () => {
  const base = [
    { ticker: "AAA", name: "Alfa", price: 100, warren1: 110, tikr1: 150, warren3: 140, tikr3: 200 },
    { ticker: "BBB", name: "Beta", price: 50, warren1: 80, tikr1: 70, warren3: 90, tikr3: 60 },
    { ticker: "CCC", name: "Gamma", price: 80, warren1: 120, tikr1: null, warren3: 160, tikr3: null },
  ];

  const mixto = cifrasFuente("mixto", base);
  const warren = cifrasFuente("warren", base);
  const tikr = cifrasFuente("tikr", base);

  assert.equal(mixto[0].cagr3, cagr3((140 + 200) / 2, 100));
  assert.equal(warren[0].cagr1, priceReturn(110, 100));
  assert.equal(tikr[0].cagr1, priceReturn(150, 100));
  assert.equal(tikr[2].cagr3, null);
  assert.equal(mixto[2].mixto1, 120);

  assert.deepEqual(topCagrInicio(warren, "cagr3").map((row) => row.ticker), ["CCC", "BBB", "AAA"]);
  assert.deepEqual(topCagrInicio(tikr, "cagr3").map((row) => row.ticker), ["AAA", "BBB"]);
  assert.notDeepEqual(topCagrInicio(mixto, "cagr1").map((row) => row.value), topCagrInicio(warren, "cagr1").map((row) => row.value));

  const oroMixto = rankingOroInicio(mixto.map((row) => ({ ticker: row.ticker, name: row.name, objetivoMixto1a: row.mixto1, precio: row.price, company: row.company })));
  const oroWarren = rankingOroInicio(warren.map((row) => ({ ticker: row.ticker, name: row.name, objetivoMixto1a: row.mixto1, precio: row.price, company: row.company })));
  assert.deepEqual(oroMixto.map((row) => row.ticker), oroWarren.map((row) => row.ticker));
  assert.deepEqual(oroMixto.map((row) => [row.ticker, row.etiqueta]), [
    ["BBB", "+50%"],
    ["CCC", "+50%"],
    ["AAA", "+30%"],
  ]);
});

test("cada fila del ranking lleva el precio objetivo de referencia y la fecha de resultados", () => {
  const resultado = { kind: "known" as const, iso: "2026-01-28" };
  const rows = [
    { ticker: "AAA", name: "Alfa", cagr3: 0.2, cagr1: 0.1, target3: 245, target1: 120, currency: "USD", resultado, company: { ticker: "AAA" } },
    { ticker: "BBB", name: "Beta", cagr3: 0.31, cagr1: 0.4, target3: 82.5, target1: 70, currency: "EUR", resultado: { kind: "estimated" as const, iso: "2026-02-08" }, company: { ticker: "BBB" } },
  ];
  assert.deepEqual(topCagrInicio(rows, "cagr3").map((row) => [row.ticker, row.objetivo, precioObjetivo(row.objetivo, row.currency), fechaResultadoCorta(row.resultado?.iso)]), [
    ["BBB", 82.5, "82,5 €", "8 feb"],
    ["AAA", 245, "245 $", "28 ene"],
  ]);
  assert.deepEqual(topCagrInicio(rows, "cagr1").map((row) => [row.ticker, row.objetivo]), [
    ["BBB", 70],
    ["AAA", 120],
  ]);
  const oro = rankingOroInicio([
    { ticker: "BBB", name: "Beta", objetivoMixto1a: 82.5, precio: 50, currency: "EUR", resultado, company: { ticker: "BBB" } },
  ]);
  assert.equal(oro[0]?.objetivo, 82.5);
  assert.equal(precioObjetivo(oro[0]?.objetivo ?? null, oro[0]?.currency), "82,5 €");
  assert.equal(oro[0]?.resultado?.iso, "2026-01-28");
});

test("el objetivo del ranking sigue la fuente activa y el bloque dorado usa Mixto 1A", () => {
  const base = [
    { ticker: "AAA", name: "Alfa", price: 100, warren1: 110, tikr1: 150, warren3: 140, tikr3: 200, currency: "USD" },
    { ticker: "BBB", name: "Beta", price: 50, warren1: 80, tikr1: 70, warren3: 90, tikr3: 60, currency: "EUR" },
  ];
  const mixto = cifrasFuente("mixto", base).map((row, index) => ({ ...row, target1: carteraFuenteTargets("mixto", base[index].warren1, base[index].tikr1, base[index].warren3, base[index].tikr3).target1, target3: carteraFuenteTargets("mixto", base[index].warren1, base[index].tikr1, base[index].warren3, base[index].tikr3).target3, currency: base[index].currency }));
  const warren = cifrasFuente("warren", base).map((row, index) => ({ ...row, target1: base[index].warren1, target3: base[index].warren3, currency: base[index].currency }));
  const tikr = cifrasFuente("tikr", base).map((row, index) => ({ ...row, target1: base[index].tikr1, target3: base[index].tikr3, currency: base[index].currency }));

  assert.equal(topCagrInicio(mixto, "cagr3").find((row) => row.ticker === "AAA")?.objetivo, 170);
  assert.equal(topCagrInicio(warren, "cagr3").find((row) => row.ticker === "AAA")?.objetivo, 140);
  assert.equal(topCagrInicio(tikr, "cagr1").find((row) => row.ticker === "AAA")?.objetivo, 150);
  assert.equal(precioObjetivo(140, "USD"), "140 $");
  assert.equal(precioObjetivo(75, "EUR"), "75 €");

  const oroWarren = rankingOroInicio(warren.map((row) => ({ ticker: row.ticker, name: row.name, objetivoMixto1a: row.mixto1, precio: row.price, company: row.company, currency: row.currency })));
  assert.equal(oroWarren.find((row) => row.ticker === "BBB")?.objetivo, 75);
  assert.deepEqual(resultadoDe({ today: "2026-12-20", nextDate: "2027-01-28" }), { kind: "known", iso: "2027-01-28" });
  assert.deepEqual(resultadoDe({ today: "2026-12-20", nextDate: "2026-11-17" }), { kind: "estimated", iso: "2027-02-15" });
});

test("las flechitas ▼ dan las 5 peores de CAGR 1 y 3 años, sin huecos", () => {
  const rows = [
    { ticker: "AAA", name: "Alfa", cagr3: 0.12, cagr1: 0.4, company: { ticker: "AAA" } },
    { ticker: "BBB", name: "Beta", cagr3: -0.05, cagr1: -0.2, company: { ticker: "BBB" } },
    { ticker: "CCC", name: "Gamma", cagr3: null, cagr1: null, company: { ticker: "CCC" } },
    { ticker: "DDD", name: "Delta", cagr3: 0.02, cagr1: 0.01, company: { ticker: "DDD" } },
  ];
  assert.deepEqual(bottomCagrInicio(rows, "cagr1").map((row) => row.ticker), ["BBB", "DDD", "AAA"]);
  assert.deepEqual(bottomCagrInicio(rows, "cagr3").map((row) => row.ticker), ["BBB", "DDD", "AAA"]);
});
