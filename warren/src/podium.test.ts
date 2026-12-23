import assert from "node:assert/strict";
import test from "node:test";
import { logoEmpresa, podiumPolvoron } from "./podium.ts";

test("el pódium sale de los puntos de Polvorón, de mayor a menor, con desempate por ticker", () => {
  const rows = [
    { ticker: "NVDA", name: "NVIDIA", cagr3: 0.2, cagr1: 0.38, company: { ticker: "NVDA" } },
    { ticker: "MSFT", name: "Microsoft", cagr3: 0.18, cagr1: 0.3, company: { ticker: "MSFT" } },
    { ticker: "INTU", name: "Intuit", cagr3: 0.19, cagr1: 0.38, company: { ticker: "INTU" } },
    { ticker: "GOOGL", name: "Alphabet", cagr3: 0.17, cagr1: 0.35, company: { ticker: "GOOGL" } },
    { ticker: "ASML", name: "ASML", cagr3: 0.1, cagr1: 0.05, company: null },
    { ticker: "ZZZZ", name: "Sin puntos", cagr3: 0.5, cagr1: 0.5, company: null },
  ];
  assert.deepEqual(podiumPolvoron(rows).map((row) => [row.ticker, row.puntos]), [
    ["MSFT", 86],
    ["ASML", 84],
    ["GOOGL", 82],
  ]);
  assert.equal(podiumPolvoron(rows)[0].cagr3, 0.18);
  assert.equal(podiumPolvoron([]).length, 0);
});

test("el logo usa el dominio oficial y sin dominio no inventa imagen", () => {
  assert.equal(logoEmpresa("MSFT"), "https://www.google.com/s2/favicons?domain=microsoft.com&sz=128");
  assert.equal(logoEmpresa("novo.b"), "https://www.google.com/s2/favicons?domain=novonordisk.com&sz=128");
  assert.equal(logoEmpresa("ZZZZ"), null);
});
