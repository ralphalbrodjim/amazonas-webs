function plano(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

/** Keeps the report's own words. A long paragraph stops at a sentence, without new text. */
function corto(value: string): string {
  if (value.length <= 420) return value;
  const slice = value.slice(0, 420);
  const end = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
  return (end >= 80 ? slice.slice(0, end + 1) : slice).trim();
}

function guardado(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const bag = value as Record<string, unknown>;
  for (const key of ["resumen_final", "resumen"]) {
    const text = plano(bag[key]);
    if (text) return text;
  }
  const cierre = bag.cierre;
  if (cierre && typeof cierre === "object" && !Array.isArray(cierre)) {
    const text = plano((cierre as Record<string, unknown>).resumen);
    if (text) return text;
  }
  return "";
}

function conclusion(source: string | null): string {
  if (!source) return "";
  const match = source.replace(/\r/g, "").match(/Conclusi[oó]n:\s*([\s\S]*?)(?:\n\s*\n|$)/i);
  return match ? plano(match[1]) : "";
}

function campo(value: unknown, path: string[]): unknown {
  let current = value;
  for (const key of path) {
    if (!current || typeof current !== "object" || Array.isArray(current)) return null;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function objeto(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!text) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}

export type FilaProyeccion = { anio: string; fcf_m: number | null; fcf_accion: number | null };
export type FilaEscenario = { nombre: string; multiplo: number | null; hoy: number | null; p2027: number | null; p2028: number | null; p2029: number | null };
export type FilaRentabilidad = { escenario: string; precio_2029: number | null; ganancia_accion: number | null; rentabilidad_pct: number | null };
export type ResumenEstructurado = {
  precio_actual: number | null;
  moneda: string | null;
  fcf_normalizado_m: number | null;
  fcf_accion: number | null;
  crecimiento_fcf_pct: number | null;
  proyeccion: FilaProyeccion[];
  escenarios: FilaEscenario[];
  rentabilidad: FilaRentabilidad[];
  hipotesis: string[];
};

const CLAVES_RESUMEN = ["precio_actual", "moneda", "fcf_normalizado_m", "fcf_accion", "crecimiento_fcf_pct", "proyeccion", "escenarios", "rentabilidad", "hipotesis"];
const ORDEN_ESCENARIO = ["bajista", "central", "optimista"];

function numero(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/\s/g, "").replace(/%$/g, "").replace(/x$/i, "");
  if (!text) return null;
  const europeo = /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(text) || /^-?\d+,\d+$/.test(text);
  const parsed = europeo ? Number(text.replace(/\./g, "").replace(",", ".")) : Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function texto(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function pareceResumen(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return CLAVES_RESUMEN.some((key) => key in value);
}

function buscarResumen(node: unknown, depth: number): Record<string, unknown> | null {
  if (!node || typeof node !== "object" || Array.isArray(node) || depth > 3) return null;
  const bag = node as Record<string, unknown>;
  const direct = objeto(bag.resumen_final);
  if (pareceResumen(direct)) return direct;
  for (const key of ["data", "payload"]) {
    const nested = buscarResumen(bag[key], depth + 1);
    if (nested) return nested;
  }
  return null;
}

function filas<T>(value: unknown, map: (row: Record<string, unknown>) => T): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => row && typeof row === "object" && !Array.isArray(row) ? [map(row as Record<string, unknown>)] : []);
}

function porEscenario<T extends { nombre?: string; escenario?: string }>(rows: T[], key: "nombre" | "escenario"): T[] {
  return rows.slice().sort((a, b) => {
    const left = ORDEN_ESCENARIO.indexOf(texto(a[key]).toLowerCase());
    const right = ORDEN_ESCENARIO.indexOf(texto(b[key]).toLowerCase());
    return (left === -1 ? 99 : left) - (right === -1 ? 99 : right);
  });
}

/** Structured valuation block. Missing when the report has no `resumen_final` object. */
export function resumenEstructurado(reportJson: unknown): ResumenEstructurado | null {
  const found = buscarResumen(objeto(reportJson), 0);
  if (!found) return null;
  const datos: ResumenEstructurado = {
    precio_actual: numero(found.precio_actual),
    moneda: texto(found.moneda) || null,
    fcf_normalizado_m: numero(found.fcf_normalizado_m),
    fcf_accion: numero(found.fcf_accion),
    crecimiento_fcf_pct: numero(found.crecimiento_fcf_pct),
    proyeccion: filas(found.proyeccion, (row) => {
      const fcfCrudo = numero(row.fcf_m ?? row.fcf_mm ?? row.fcf);
      return {
        anio: texto(row.anio ?? row["año"] ?? row.year ?? row.ejercicio ?? row.periodo),
        fcf_m: fcfCrudo === null ? null : Math.abs(fcfCrudo) >= 1_000_000 ? fcfCrudo / 1_000_000 : fcfCrudo,
        fcf_accion: numero(row.fcf_accion ?? row.fcf_por_accion ?? row.fcf_share),
      };
    }).filter((row) => row.anio),
    escenarios: porEscenario(filas(found.escenarios, (row) => ({
      nombre: texto(row.nombre).toLowerCase(),
      multiplo: numero(row.multiplo),
      hoy: numero(row.hoy),
      p2027: numero(row.p2027),
      p2028: numero(row.p2028),
      p2029: numero(row.p2029),
    })), "nombre"),
    rentabilidad: porEscenario(filas(found.rentabilidad, (row) => ({
      escenario: texto(row.escenario).toLowerCase(),
      precio_2029: numero(row.precio_2029),
      ganancia_accion: numero(row.ganancia_accion),
      rentabilidad_pct: numero(row.rentabilidad_pct),
    })), "escenario"),
    hipotesis: Array.isArray(found.hipotesis) ? found.hipotesis.map(texto).filter(Boolean) : [],
  };
  const hay = datos.precio_actual !== null || datos.fcf_normalizado_m !== null || datos.fcf_accion !== null || datos.crecimiento_fcf_pct !== null || datos.proyeccion.length > 0 || datos.escenarios.length > 0 || datos.rentabilidad.length > 0 || datos.hipotesis.length > 0;
  return hay ? datos : null;
}

/** Short closing summary from text the report already contains. Empty when there is nothing to repeat. */
export function resumenFinal(reportJson: unknown, markdown: string | null): string | null {
  const doc = objeto(reportJson);
  const stored = guardado(doc);
  if (stored) return corto(stored);
  const veredicto = plano(campo(doc, ["dashboard", "veredicto", "texto"]));
  if (veredicto) return corto(veredicto);
  const desdeCarta = conclusion(markdown);
  if (desdeCarta) return corto(desdeCarta);
  const titulo = plano(campo(doc, ["cierre", "decision", "titulo"]));
  const decision = plano(campo(doc, ["cierre", "decision", "texto"]));
  const junto = [titulo, decision].filter(Boolean).join(" ");
  return junto ? corto(junto) : null;
}
