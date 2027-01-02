import assert from "node:assert/strict";
import test from "node:test";
import { lineaDelDia } from "./linea-dia.ts";

test("la línea del día canta amplitud, quién tira, noticias y próximo resultado", () => {
  const texto = lineaDelDia({
    rows: [
      { ticker: "GOOGL", name: "Alphabet", dia: 0.0231 },
      { ticker: "META", name: "Meta", dia: 0.01 },
      { ticker: "JD", name: "JD", dia: -0.012 },
    ],
    hayNoticiasSinLeer: true,
    proximoResultado: { ticker: "MSFT", iso: "2027-01-27" },
    vsPlan: 0.0123,
    today: "2027-01-20",
  });
  assert.equal(
    texto,
    "☀️ Hoy: 2 de 3 en verde · 1 en rojo · tira Alphabet +2,31 % · 🗞️ noticias sin leer · 📅 MSFT presenta el 27 ene",
  );
});

test("la caída solo se canta si es notable y sin resultado cerca sale el vs plan", () => {
  const texto = lineaDelDia({
    rows: [
      { ticker: "META", name: "Meta", dia: 0.01 },
      { ticker: "LULU", name: "Lululemon", dia: -0.045 },
    ],
    hayNoticiasSinLeer: false,
    proximoResultado: { ticker: "MSFT", iso: "2027-03-01" },
    vsPlan: -0.005,
    today: "2027-01-02",
  });
  assert.equal(
    texto,
    "☀️ Hoy: 1 de 2 en verde · 1 en rojo · tira Meta +1,00 % · ojo Lululemon -4,50 % · vs plan -0,50 %",
  );
});

test("sin cotizaciones del día no inventa cifras", () => {
  const texto = lineaDelDia({
    rows: [{ ticker: "META", name: "Meta", dia: null }],
    hayNoticiasSinLeer: false,
    proximoResultado: null,
    vsPlan: null,
    today: "2027-01-02",
  });
  assert.equal(texto, "☀️ Hoy: sin cotizaciones del día");
});
