import { asReport } from "./report.ts";
import { resumenEstructurado } from "./resumen.ts";
import type { Estimate, YearRow } from "./types.ts";

export type Serie = { fcf: (number | null)[]; bpa: (number | null)[] };
export const serieVacia = (): Serie => ({ fcf: [null, null, null], bpa: [null, null, null] });

/**
 * Serie TIKR años 1-3 alineada con la de Muse (2027/2028/2029 en la
 * plantilla de dic-2026): el ejercicio en curso no es el «año 1». Sin
 * esto, el 31-12-2026 Alphabet enseñaba TIKR 2026/2027/2028
 * (-19,0/-55,7/-3,9 B de FCF) frente a Muse 2027/2028/2029.
 * Ojo, definiciones distintas: el FCF TIKR es el reportado (CFO menos
 * todo el capex; en Alphabet negativo por el capex de IA, consenso
 * TIKR dic-2026) y el de Muse es el de su plantilla, tras capex de
 * mantenimiento y antes del de expansión. No son la misma cifra.
 */
export function serieTikrDe(years: YearRow[], today: string): Serie {
  const out = serieVacia();
  const day = today.slice(0, 10);
  const anioActual = Number(day.slice(0, 4));
  const futuros = years
    .filter((y) => y.source.toUpperCase() === "TIKR" && y.kind === "estimado" && y.period_end && y.period_end.slice(0, 10) > day
      && (y.fiscal_year ?? Number(y.period_end.slice(0, 4))) > anioActual
      && !/^(LTM|TTM)\b/i.test(y.fiscal_label ?? "") && !/(?:^|[^A-Z0-9])(?:[1-9]M|H[12]|Q[1-4])(?:$|[^A-Z0-9])/i.test(y.fiscal_label ?? ""))
    .sort((a, b) => (a.period_end! < b.period_end! ? -1 : 1));
  const vistos = new Set<string>();
  let i = 0;
  for (const y of futuros) {
    const key = y.period_end!.slice(0, 10);
    if (vistos.has(key) || i > 2) continue;
    vistos.add(key);
    out.fcf[i] = y.fcf; out.bpa[i] = y.bpa; i++;
  }
  return out;
}



/** FCF en millones o absoluto -> absoluto, como TIKR y Muse. */
function fcfAbsoluto(v: number | null): number | null {
  if (v === null || !Number.isFinite(v)) return null;
  return Math.abs(v) < 1_000_000 ? v * 1_000_000 : v;
}

/** Año de una etiqueta: 2027, 2027E, FY2027, FY27 o 27E. */
function anioDeEtiqueta(etiqueta: unknown): number | null {
  const texto = String(etiqueta ?? "").trim();
  const largo = texto.match(/(?:19|20)\d{2}/);
  if (largo) return Number(largo[0]);
  const corto = texto.match(/(?:FY|fy)?\s*'?(\d{2})\s*[EeFf]?$/);
  return corto ? 2000 + Number(corto[1]) : null;
}

/** Factor a absoluto según la unidad escrita en el informe de Warren. */
function factorUnidad(unidad: unknown): number | null {
  const u = String(unidad ?? "").toLowerCase();
  if (/miles de millones|billion|\bbn\b|\bb\b|m\.?m\.?m/.test(u)) return 1_000_000_000;
  if (/millon|millón|\bmm\b|\bm\b|m\$|\$m|€m|m€/.test(u)) return 1_000_000;
  if (/miles|\bk\b/.test(u)) return 1_000;
  return null;
}

/** Número de una celda de tabla del informe, en formato es o en. */
function numeroCelda(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string") return null;
  const texto = valor.trim().replace(/\s/g, "").replace(/[€$£]$/g, "").replace(/^[€$£]/g, "");
  if (!texto || texto === "—" || texto === "-") return null;
  const europeo = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(texto) || /^-?\d+,\d+$/.test(texto);
  const n = europeo ? Number(texto.replace(/\./g, "").replace(",", ".")) : Number(texto.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function objeto(valor: unknown): Record<string, unknown> | null {
  let parsed = valor;
  if (typeof parsed === "string") {
    try { parsed = JSON.parse(parsed) as unknown; } catch { return null; }
  }
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? parsed as Record<string, unknown> : null;
}

/** El informe puede venir envuelto en data/payload, como el resumen_final. */
function informeDesenvuelto(reportJson: unknown): Record<string, unknown> | null {
  const raiz = objeto(reportJson);
  if (!raiz) return null;
  if (raiz.caja || raiz.valoracion) return raiz;
  for (const clave of ["data", "payload"]) {
    const dentro = informeDesenvuelto(raiz[clave]);
    if (dentro) return dentro;
  }
  return raiz;
}

/**
 * FCF que Warren usó en su valoración EV/FCF, despejado de su propio
 * objetivo: objetivo = (FCF x múltiplo - deuda neta + ajustes) / acciones
 * (la misma fórmula de methodPrices en math.ts). FCF y deuda en millones,
 * acciones en millones.
 */
function fcfDeEstimacion(est: Estimate): number | null {
  const directo = fcfAbsoluto(est.fcf);
  if (directo !== null) return directo;
  if (est.ev_fcf === null || !(est.ev_fcf > 0) || est.target_price === null
    || est.diluted_shares === null || !(est.diluted_shares > 0) || est.net_debt === null) return null;
  const fcfM = (est.target_price * est.diluted_shares + est.net_debt - (est.equity_adjustments ?? 0)) / est.ev_fcf;
  return Number.isFinite(fcfM) ? fcfM * 1_000_000 : null;
}

/**
 * Serie Warren años 1-3 completa desde todo lo que Warren guarda:
 * 1) sus estimaciones (por horizonte o por año fiscal, FCF directo o
 *    despejado de su EV/FCF), 2) años estimados propios no TIKR,
 * 3) la proyección de su informe (resumen_final proyeccion, fcf_m o
 *    fcf_accion x acciones), 4) la caja de su informe (fcf_reportado y
 *    sus tablas con fila FCF y columnas de años). Sin dato en ninguna
 *    fuente, —; no se inventa. Mixto es la media de Warren y TIKR solo
 *    cuando están los dos.
 */
export function serieWarrenDe(estimates: Estimate[], reportJson: unknown, today: string, years: YearRow[] = []): Serie {
  const out = serieVacia();
  const anioActual = Number(today.slice(0, 4));
  const indice = (anio: number | null) => (anio === null ? -1 : anio - anioActual - 1);
  const poner = (i: number, fcf: number | null, bpa?: number | null) => {
    if (i < 0 || i > 2) return;
    if (out.fcf[i] === null && fcf !== null) out.fcf[i] = fcf;
    if (out.bpa[i] === null && bpa !== undefined && bpa !== null) out.bpa[i] = bpa;
  };
  const warren = estimates.filter((e) => e.source === "warren")
    .sort((a, b) => (a.as_of ?? "").localeCompare(b.as_of ?? ""));
  for (const est of warren) {
    const porHorizonte = est.horizon_years >= 1 && est.horizon_years <= 3 ? est.horizon_years - 1 : -1;
    const porAnio = indice(anioDeEtiqueta(est.fiscal_label));
    // La estimación más reciente manda: se pisa lo anterior del mismo hueco.
    const i = porHorizonte >= 0 ? porHorizonte : porAnio;
    if (i >= 0 && i <= 2) {
      const fcf = fcfDeEstimacion(est);
      if (fcf !== null) out.fcf[i] = fcf;
      if (est.bpa !== null) out.bpa[i] = est.bpa;
    }
  }
  for (const y of years) {
    if (y.kind !== "estimado" || y.source.toUpperCase() === "TIKR") continue;
    poner(indice(y.fiscal_year ?? anioDeEtiqueta(y.fiscal_label)), y.fcf, y.bpa);
  }
  const acciones = [...warren].reverse().find((e) => e.diluted_shares !== null && e.diluted_shares > 0)?.diluted_shares ?? null;
  const resumen = resumenEstructurado(reportJson);
  for (const fila of resumen?.proyeccion ?? []) {
    const i = indice(anioDeEtiqueta(fila.anio));
    const fcf = fila.fcf_m !== null ? fila.fcf_m * 1_000_000
      : fila.fcf_accion !== null && acciones !== null ? fila.fcf_accion * acciones * 1_000_000 : null;
    poner(i, fcf);
  }
  const informe = informeDesenvuelto(reportJson);
  const caja = asReport(informe)?.caja;
  const factorCaja = factorUnidad(caja?.unidad);
  if (caja && factorCaja !== null) {
    (caja.anios ?? []).forEach((etiqueta, pos) => {
      const valor = caja.fcf_reportado?.[pos] ?? null;
      poner(indice(anioDeEtiqueta(etiqueta)), typeof valor === "number" ? valor * factorCaja : null);
    });
  }
  // Tablas del informe (caja y crecimiento): fila FCF, columnas de años.
  const tablas = [
    ...(caja?.tablas ?? []),
    ...(asReport(informe)?.valoracion?.crecimiento ? [asReport(informe)!.valoracion!.crecimiento!] : []),
  ];
  for (const tabla of tablas) {
    const columnas = tabla.columnas ?? [];
    const indices = columnas.map((c) => indice(anioDeEtiqueta(c)));
    if (!indices.some((i) => i >= 0 && i <= 2)) continue;
    const factor = factorUnidad(tabla.titulo) ?? factorCaja ?? 1_000_000;
    for (const fila of tabla.filas ?? []) {
      if (!Array.isArray(fila)) continue;
      const etiqueta = String(fila[0] ?? "").toLowerCase();
      if (!/\bfcf\b|flujo de caja libre/.test(etiqueta)) continue;
      if (/acci|margen|%|sbc|por acci/.test(etiqueta)) continue;
      fila.forEach((celda, pos) => {
        const valor = numeroCelda(celda);
        poner(indices[pos] ?? -1, valor === null ? null : valor * factor);
      });
    }
  }
  return out;
}
