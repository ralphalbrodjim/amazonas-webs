function objeto(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!text) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}

function segura(value: string): string | null {
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function buscar(node: unknown, depth: number): string | null {
  if (!node || typeof node !== "object" || Array.isArray(node) || depth > 4) return null;
  const bag = node as Record<string, unknown>;
  if (typeof bag.excel_url === "string") {
    const url = segura(bag.excel_url);
    if (url) return url;
  }
  for (const key of ["report_json", "data", "payload"]) {
    const nested = buscar(objeto(bag[key]), depth + 1);
    if (nested) return nested;
  }
  return null;
}

/** http(s) workbook link from the company or its report, including data/payload. */
export function urlExcel(record: unknown): string | null {
  return buscar(objeto(record), 0);
}
