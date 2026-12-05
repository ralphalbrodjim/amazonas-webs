import assert from "node:assert/strict";
import test from "node:test";
import { urlExcel } from "./excel-url.ts";

test("excel_url is read from the company, the report, or data/payload", () => {
  assert.equal(urlExcel({ excel_url: "https://ejemplo.test/warren.xlsx" }), "https://ejemplo.test/warren.xlsx");
  assert.equal(urlExcel({ report_json: { excel_url: "https://ejemplo.test/informe.xlsx" } }), "https://ejemplo.test/informe.xlsx");
  assert.equal(urlExcel({ report_json: { data: { excel_url: "https://ejemplo.test/datos.xlsx" } } }), "https://ejemplo.test/datos.xlsx");
  assert.equal(urlExcel({ payload: { excel_url: "https://ejemplo.test/carga.xlsx" } }), "https://ejemplo.test/carga.xlsx");
  assert.equal(urlExcel({ excel_url: "javascript:alert(1)" }), null);
  assert.equal(urlExcel({}), null);
});
