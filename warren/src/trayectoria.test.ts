import assert from "node:assert/strict";
import test from "node:test";
import { trayectoria, yearTwoStored } from "./math.ts";

test("year 2 is the geometric midpoint only when both targets exist", () => {
  assert.equal(yearTwoStored(100, 121), 110);
  assert.equal(yearTwoStored(100, null), null);
  assert.equal(yearTwoStored(null, 121), null);
});

test("mixto stays empty where one source is missing and the spot never fills a year", () => {
  const warren = trayectoria("warren", 120, null, 180, null, 100);
  const tikr = trayectoria("tikr", 120, null, 180, null, 100);
  const mixto = trayectoria("mixto", 120, null, 180, null, 100);
  assert.equal(warren.y1, 120);
  assert.equal(warren.y2, Math.sqrt(120 * 180));
  assert.equal(warren.hoy, 100);
  assert.equal(tikr.y1, null);
  assert.equal(tikr.y3, null);
  assert.equal(tikr.r1, null);
  assert.equal(mixto.y1, null);
  assert.equal(mixto.y3, null);
  assert.equal(mixto.y2, null);
  const both = trayectoria("mixto", 100, 140, 160, 200, 80);
  assert.equal(both.y1, 120);
  assert.equal(both.y3, 180);
  assert.equal(both.y2, Math.sqrt(120 * 180));
  const noSpot = trayectoria("warren", 120, 140, null, 200, null);
  assert.equal(noSpot.hoy, null);
  assert.equal(noSpot.y2, null);
  assert.equal(noSpot.r1, null);
});
