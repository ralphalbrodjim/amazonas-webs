import assert from "node:assert/strict";
import test from "node:test";
import { isEconomyNews, newsDay, newsGroups, newsOriginLabel, newsVisible, revistaNews } from "./news.ts";

test("a late UTC post falls on the next Madrid day, and filings lead the day", () => {
  assert.equal(newsDay({ published_on: "2026-11-09", published_at: "2026-11-09T23:30:00Z" }), "2026-11-10");
  const groups = newsGroups([
    { ticker: "MSFT", kind: "x_post", published_on: "2026-11-09", published_at: "2026-11-09T19:00:00Z" },
    { ticker: "MSFT", kind: "filing", published_on: "2026-11-09", published_at: "2026-11-09T12:00:00Z" },
    { ticker: "GOOGL", kind: "press", published_on: "2026-11-09", published_at: "2026-11-09T15:00:00Z" },
    { ticker: "MSFT", kind: "filing", published_on: "2026-11-08", published_at: "2026-11-08T12:00:00Z" },
  ], "", "todos");
  assert.deepEqual(groups.map((group) => group.day), ["2026-11-09", "2026-11-08"]);
  assert.deepEqual(groups[0].items.map((item) => item.kind), ["filing", "press", "x_post"]);
  assert.deepEqual(newsGroups(groups.flatMap((group) => group.items), "MSFT", "todos").flatMap((group) => group.items).map((item) => item.ticker), ["MSFT", "MSFT", "MSFT"]);
  assert.deepEqual(newsGroups(groups.flatMap((group) => group.items), "MSFT", "filing").flatMap((group) => group.items).map((item) => item.kind), ["filing", "filing"]);
  const shown = newsVisible([
    { ticker: "MSFT", kind: "filing", published_on: "2026-11-09", active: true, hidden: false },
    { ticker: "JD", kind: "filing", published_on: "2026-11-09", active: false },
    { ticker: "AMZN", kind: "x_post", published_on: "2026-11-09", hidden: true },
  ]);
  assert.deepEqual(shown.map((item) => item.ticker), ["MSFT"]);
});


test("la revista mezcla empresas con economía de periódicos e internet", () => {
  const rows = [
    { id: "e1", ticker: "MSFT", kind: "press", published_on: "2026-12-23", published_at: "2026-12-23T20:00:00Z" },
    { id: "e2", ticker: "NVDA", kind: "noticia", published_on: "2026-12-23", published_at: "2026-12-23T19:00:00Z" },
    { id: "e3", ticker: "META", kind: "filing", published_on: "2026-12-23", published_at: "2026-12-23T18:00:00Z" },
    { id: "m1", ticker: "", kind: "noticia", published_on: "2026-12-23", published_at: "2026-12-23T17:00:00Z" },
    { id: "m2", ticker: "MACRO", kind: "press", published_on: "2026-12-23", published_at: "2026-12-23T16:00:00Z" },
    { id: "c1", ticker: "MSFT", kind: "comentario", published_on: "2026-12-23", published_at: "2026-12-23T21:00:00Z" },
  ];
  assert.deepEqual(revistaNews(rows, 4).map((item) => item.id), ["e1", "m1", "e2", "m2"]);
  assert.equal(isEconomyNews(rows[3]), true);
  assert.equal(isEconomyNews(rows[0]), false);
  assert.equal(newsOriginLabel(rows[3]), "Periódico / internet");
  assert.equal(newsOriginLabel(rows[2]), "Empresa");
});

test("la revista solo muestra noticias de los últimos 7 días", () => {
  const rows = [
    { id: "hoy", ticker: "MSFT", kind: "press", published_on: "2026-12-24" },
    { id: "semana", ticker: "NVDA", kind: "press", published_on: "2026-12-18" },
    { id: "vieja", ticker: "META", kind: "press", published_on: "2026-12-17" },
    { id: "mes", ticker: "AMZN", kind: "press", published_on: "2026-11-24" },
  ];
  assert.deepEqual(revistaNews(rows, 10, "2026-12-24").map((item) => item.id), ["hoy", "semana"]);
});
