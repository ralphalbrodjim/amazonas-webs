import assert from "node:assert/strict";
import test from "node:test";
import { rankingOroInicio, topCagrInicio } from "./detalle-model.ts";
import { pct } from "./format.ts";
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
  rows: { ticker: string; name: string; price: number; warren1: number | null; tikr1: number | null; warren3: number | null; tikr3: number | null }[],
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
