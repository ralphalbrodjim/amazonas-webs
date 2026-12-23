import assert from "node:assert/strict";
import test from "node:test";
import { aniosVisibles, cagr, cagrDe, centimos, euroCentimos, nombreEmpresa, ordenPorFecha, parsePctInput, pctPuntos, pesoTexto, porEmpresa, porEmpresaDeAnio, rentabilidadTotal, sumaTipo, tipoDe, tituloCagr, type Realizado, type RentabilidadAnual } from "./realizados.ts";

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

test("selecting a year only returns that year's companies and amounts", () => {
  const rows = filas();
  const empresas2025 = porEmpresaDeAnio(rows, 2025);
  assert.equal(empresas2025.some((row) => row.nombre === "Zegona"), false);
  assert.equal(empresas2025.find((row) => row.nombre === "Broadcom")?.total, 365.25);
  assert.equal(Math.round(empresas2025.reduce((sum, row) => sum + row.total, 0) * 100), 1047428);

  const empresas2026 = porEmpresaDeAnio(rows, 2026);
  assert.deepEqual(empresas2026.map((row) => row.nombre), ["Zegona", "Duolingo", "UNH", "GNLG"]);
  assert.equal(Math.round((empresas2026[0]?.total ?? 0) * 100), 1269895);
  assert.equal(porEmpresaDeAnio(rows, null).length, porEmpresa(rows).length);
  assert.deepEqual(porEmpresaDeAnio(rows, 2027), []);
});

const semilla: RentabilidadAnual[] = [
  { year: 2024, ibkrPct: 11, sp500Pct: 25.02, nasdaqPct: 29.07, closed: true },
  { year: 2025, ibkrPct: 27, sp500Pct: 17.88, nasdaqPct: 20.89, closed: true },
  { year: 2026, ibkrPct: null, sp500Pct: null, nasdaqPct: null, closed: false },
];

test("CAGR compounds and is not the arithmetic mean", () => {
  const rates = [10, 50];
  const compound = cagr(rates);
  const arithmetic = (rates[0] + rates[1]) / 2;
  assert.ok(compound !== null);
  assert.ok(Math.abs(compound - ((Math.sqrt(1.1 * 1.5) - 1) * 100)) < 1e-9);
  assert.ok(compound < arithmetic - 1);
  const mixed = cagr([-10, 10]);
  assert.ok(mixed !== null && mixed < 0);
  assert.ok(Math.abs((cagr([100, 0]) ?? 0) - ((Math.sqrt(2) - 1) * 100)) < 1e-9);
});

test("CAGR skips open years and nulls, and never treats a missing rate as zero", () => {
  const ibkr = cagrDe(semilla, "ibkrPct");
  const sp = cagrDe(semilla, "sp500Pct");
  const nasdaq = cagrDe(semilla, "nasdaqPct");
  assert.ok(ibkr !== null && Math.abs(ibkr - ((Math.sqrt(1.11 * 1.27) - 1) * 100)) < 1e-9);
  assert.ok(sp !== null && Math.abs(sp - ((Math.sqrt(1.2502 * 1.1788) - 1) * 100)) < 1e-9);
  assert.ok(nasdaq !== null && Math.abs(nasdaq - ((Math.sqrt(1.2907 * 1.2089) - 1) * 100)) < 1e-9);
  const conCifraAbierta = semilla.map((row) => row.year === 2026 ? { ...row, ibkrPct: 99, sp500Pct: 99, nasdaqPct: 99 } : row);
  assert.equal(cagrDe(conCifraAbierta, "ibkrPct"), ibkr);
  const nuloCerrado = [
    { year: 2024, ibkrPct: 10, sp500Pct: null, nasdaqPct: 5, closed: true },
    { year: 2025, ibkrPct: null, sp500Pct: null, nasdaqPct: null, closed: true },
  ];
  assert.equal(cagrDe(nuloCerrado, "ibkrPct"), 10);
  assert.equal(cagrDe(nuloCerrado, "sp500Pct"), null);
  assert.equal(cagr([]), null);
  assert.equal(cagrDe([{ year: 2026, ibkrPct: 4, sp500Pct: 4, nasdaqPct: 4, closed: false }], "ibkrPct"), null);
  assert.equal(cagr([-50, -50]), -50);
  assert.equal(cagr([-200, 10]), null);
});

test("the CAGR title follows the closed years and grows when a year is closed", () => {
  assert.equal(tituloCagr(semilla), "CAGR (2024\u20132025)");
  const cerrado = semilla.map((row) => row.year === 2026 ? { ...row, closed: true, ibkrPct: 8, sp500Pct: 9, nasdaqPct: 10 } : row);
  assert.equal(tituloCagr(cerrado), "CAGR (2024\u20132026)");
  const ibkr = cagrDe(cerrado, "ibkrPct");
  assert.ok(ibkr !== null && Math.abs(ibkr - ((Math.pow(1.11 * 1.27 * 1.08, 1 / 3) - 1) * 100)) < 1e-9);
  assert.equal(tituloCagr([{ year: 2024, ibkrPct: 11, sp500Pct: null, nasdaqPct: null, closed: true }]), "CAGR (2024)");
  assert.equal(tituloCagr([{ year: 2026, ibkrPct: null, sp500Pct: null, nasdaqPct: null, closed: false }]), "CAGR");
  assert.equal(tituloCagr([]), "CAGR");
});

test("missing returns render as an em dash and the table picks up new years", () => {
  assert.equal(pctPuntos(null), "\u2014");
  assert.equal(pctPuntos(undefined), "\u2014");
  assert.notEqual(pctPuntos(null), "0,0 %");
  assert.notEqual(pctPuntos(null), "0 %");
  assert.equal(pctPuntos(0), "0,0 %");
  assert.equal(pctPuntos(11), "+11,0 %");
  assert.equal(pctPuntos(17.88), "+17,9 %");
  assert.equal(pctPuntos(-3.24), "-3,2 %");
  assert.equal(rentabilidadTotal(24512.97, 60000), (24512.97 / 60000) * 100);
  assert.equal(rentabilidadTotal(100, 0), null);
  assert.equal(rentabilidadTotal(-50, 100), -50);
  assert.deepEqual(aniosVisibles([2026, 2024], [2025, 2024, 2027]), [2024, 2025, 2026, 2027]);
  assert.deepEqual(parsePctInput(""), { ok: true, value: null });
  assert.deepEqual(parsePctInput("11,5"), { ok: true, value: 11.5 });
  assert.deepEqual(parsePctInput("0"), { ok: true, value: 0 });
  assert.deepEqual(parsePctInput("-"), { ok: false });
  assert.deepEqual(parsePctInput("abc"), { ok: false });
});
