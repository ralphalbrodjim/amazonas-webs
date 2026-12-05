import assert from "node:assert/strict";
import test from "node:test";
import { centimos, euroCentimos, nombreEmpresa, ordenPorFecha, pesoTexto, porEmpresa, sumaTipo, tipoDe, type Realizado } from "./realizados.ts";

const csv = `2024,4T,Broadcom,720.08
2025,1T,Sap,88.53
2025,1T,Fortinet,257.74
2025,1T,Monclair,96.24
2025,1T,Walmart,42.21
2025,2T,Broadcom,365.25
2025,2T,Nike,56.46
2025,2T,AXP,182.58
2025,3T,Mastercard,71.78
2025,3T,Baba,201.71
2025,4T,TMO,235.95
2025,4T,Qualcomm,164.08
2025,4T,Fortinet,236
2025,4T,Asml,6143.82
2025,4T,Google,2331.93
2026,1T,UNH,61.17
2026,2T,GNLG,23.09
2026,2T,Zegona,5018.65
2026,2T,Duolingo,103.53
2026,2T,Zegona,3960.3
2026,2T,Duolingo,431.87
2026,1T,Zegona Div.,3720`;

function filas(): Realizado[] {
  return csv.split("\n").map((line, index) => {
    const [anio, trimestre, empresa, beneficio] = line.split(",");
    return { id: String(index), anio: Number(anio), trimestre, empresa, beneficioEur: Number(beneficio), tipo: tipoDe(empresa) };
  });
}

test("the attached book is 22 rows and 24.512,97 euros", () => {
  const rows = filas();
  assert.equal(rows.length, 22);
  assert.equal(centimos(rows), 2451297);
  assert.equal(euroCentimos(centimos(rows) / 100), "24.512,97 €");
  assert.equal(rows.filter((row) => row.tipo === "dividendo").map((row) => row.empresa).join(), "Zegona Div.");
  assert.equal(sumaTipo(rows, "dividendo"), 3720);
  const zegona = porEmpresa(rows).find((row) => row.nombre === "Zegona");
  assert.equal(Math.round((zegona?.venta ?? 0) * 100), 897895);
  assert.equal(Math.round((zegona?.dividendo ?? 0) * 100), 372000);
  assert.equal(nombreEmpresa("Zegona Div."), "Zegona");
  assert.equal(ordenPorFecha(rows)[0].empresa, "Duolingo");
  assert.equal(ordenPorFecha(rows)[0].anio, 2026);
  assert.equal(pesoTexto(zegona?.total ?? 0, centimos(rows) / 100), "51,8 %");
  assert.equal(pesoTexto(0, 0), "—");
});
