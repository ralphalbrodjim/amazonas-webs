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

/**
 * Serie Warren años 1-3: primero sus estimaciones por horizonte y, si
 * el FCF no consta ahí, la proyección de su informe (resumen_final
 * proyeccion fcf_m por año, o caja fcf_reportado con unidad clara).
 * Sin dato en ninguna, —; no se inventa. Mixto es la media de Warren
 * y TIKR solo cuando están los dos.
 */
export function serieWarrenDe(estimates: Estimate[], reportJson: unknown, today: string): Serie {
  const out = serieVacia();
  for (const h of [1, 2, 3]) {
    const est = estimates
      .filter((e) => e.source === "warren" && e.horizon_years === h)
      .sort((a, b) => (a.as_of ?? "").localeCompare(b.as_of ?? ""))
      .at(-1);
    if (est) { out.fcf[h - 1] = fcfAbsoluto(est.fcf); out.bpa[h - 1] = est.bpa; }
  }
  const anioActual = Number(today.slice(0, 4));
  const indice = (anio: number) => anio - anioActual - 1;
  const resumen = resumenEstructurado(reportJson);
  for (const fila of resumen?.proyeccion ?? []) {
    const anio = Number(String(fila.anio).match(/\d{4}/)?.[0]);
    const i = indice(anio);
    if (i >= 0 && i < 3 && out.fcf[i] === null && fila.fcf_m !== null) out.fcf[i] = fila.fcf_m * 1_000_000;
  }
  const caja = asReport(reportJson)?.caja;
  const unidad = (caja?.unidad ?? "").toLowerCase();
  const factor = /miles de millones|bn|\bb\b/.test(unidad) ? 1_000_000_000
    : /millon|millón|\bm\b|mm/.test(unidad) ? 1_000_000 : null;
  if (caja && factor !== null) {
    (caja.anios ?? []).forEach((etiqueta, pos) => {
      const anio = Number(String(etiqueta ?? "").match(/\d{4}/)?.[0]);
      const i = indice(anio);
      const valor = caja.fcf_reportado?.[pos] ?? null;
      if (i >= 0 && i < 3 && out.fcf[i] === null && typeof valor === "number") out.fcf[i] = valor * factor;
    });
  }
  return out;
}
