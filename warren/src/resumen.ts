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
