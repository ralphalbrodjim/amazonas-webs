import type { GlobalHighlight } from "./types";

export function matchesHighlightQuery(row: Pick<GlobalHighlight, "highlighted_text" | "document_name" | "app_name" | "personal_comment">, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [row.highlighted_text, row.document_name, row.app_name, row.personal_comment ?? ""].some((value) => value.toLowerCase().includes(q));
}

export function formatHighlightDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" }).format(date).replace(".", "");
}
