import assert from "node:assert/strict";
import test from "node:test";
import { buildAnchor, locateAnchor, normalizeQuote } from "./highlights/anchor.ts";
import { formatHighlightDate, matchesHighlightQuery } from "./highlights/format.ts";
import { readHighlightLink } from "./highlights/deeplink.ts";
import type { GlobalHighlight } from "./highlights/types.ts";

test("locateAnchor finds a quote with prefix and suffix", () => {
  const text = "Alpha remote working offers several advantages. Omega";
  const start = text.indexOf("remote working offers several advantages.");
  const anchor = buildAnchor(text, start, start + "remote working offers several advantages.".length);
  assert.deepEqual(locateAnchor(text, anchor, anchor.quote), { start, end: start + anchor.quote.length });
});

test("locateAnchor falls back to the stored quote", () => {
  const text = "The third conditional is used to talk about unreal situations.";
  const found = locateAnchor(text, { quote: "third conditional" }, "third conditional");
  assert.ok(found);
  assert.equal(text.slice(found!.start, found!.end), "third conditional");
});

test("normalizeQuote collapses spaces", () => {
  assert.equal(normalizeQuote("  hola   mundo "), "hola mundo");
});

test("search matches text, document, app and comment", () => {
  const row = {
    highlighted_text: "Oracle plans to expand",
    document_name: "Resultados Oracle Q3.pdf",
    app_name: "Warren",
    personal_comment: "Ver impacto en FCF",
  } as GlobalHighlight;
  assert.equal(matchesHighlightQuery(row, "oracle"), true);
  assert.equal(matchesHighlightQuery(row, "warren"), true);
  assert.equal(matchesHighlightQuery(row, "fcf"), true);
  assert.equal(matchesHighlightQuery(row, "chef"), false);
});

test("Spanish date uses day month year", () => {
  assert.match(formatHighlightDate("2026-12-09T10:00:00Z"), /9/);
  assert.match(formatHighlightDate("2026-12-09T10:00:00Z"), /2026/);
});

test("deep link reads highlight from query or hash", () => {
  assert.equal(readHighlightLink("?highlight=abc&doc=informe:ORCL", "").highlightId, "abc");
  assert.equal(readHighlightLink("", "#highlight=xyz").highlightId, "xyz");
});
