import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../supabase.config";
import { refreshHighlightSession, readHighlightSession } from "./session";
import { isHighlightColor, type GlobalHighlight, type HighlightColor, type HighlightDoc, type TextAnchor } from "./types";

const SELECT = "id,user_id,app_id,app_name,document_id,document_name,document_version,document_url,highlighted_text,highlight_color,personal_comment,page_number,text_anchor,created_at,updated_at";

type Listener = () => void;
const listeners = new Set<Listener>();

export function onHighlightsChanged(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function notify() {
  for (const fn of listeners) fn();
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("global-highlights-changed"));
}

function asHighlight(row: Record<string, unknown>): GlobalHighlight | null {
  if (typeof row.id !== "string" || typeof row.highlighted_text !== "string") return null;
  const color = isHighlightColor(row.highlight_color) ? row.highlight_color : "yellow";
  return {
    id: row.id,
    user_id: String(row.user_id ?? ""),
    app_id: String(row.app_id ?? ""),
    app_name: String(row.app_name ?? ""),
    document_id: String(row.document_id ?? ""),
    document_name: String(row.document_name ?? ""),
    document_version: typeof row.document_version === "string" ? row.document_version : null,
    document_url: String(row.document_url ?? ""),
    highlighted_text: row.highlighted_text,
    highlight_color: color,
    personal_comment: typeof row.personal_comment === "string" ? row.personal_comment : null,
    page_number: typeof row.page_number === "number" ? row.page_number : null,
    text_anchor: row.text_anchor && typeof row.text_anchor === "object" ? row.text_anchor as TextAnchor : null,
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

async function rest(path: string, init: RequestInit = {}): Promise<{ data: unknown; error: string | null; status: number }> {
  const session = await refreshHighlightSession();
  if (!session) return { data: null, error: "Hay que iniciar sesión para guardar favoritos.", status: 401 };
  const headers = new Headers(init.headers);
  headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
  headers.set("Authorization", "Bearer " + session.accessToken);
  headers.set("Content-Type", "application/json");
  if (!headers.has("Prefer")) headers.set("Prefer", "return=representation");
  const res = await fetch(SUPABASE_URL + path, { ...init, headers });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = { message: text }; }
  }
  if (!res.ok) {
    const row = data && typeof data === "object" ? data as Record<string, unknown> : {};
    return { data: null, error: String(row.message || row.error || res.statusText), status: res.status };
  }
  return { data, error: null, status: res.status };
}

export async function listHighlights(options?: { appId?: string; documentId?: string; limit?: number; offset?: number }): Promise<{ rows: GlobalHighlight[]; error: string | null }> {
  if (!readHighlightSession()) return { rows: [], error: "Hay que iniciar sesión para ver favoritos." };
  const params = new URLSearchParams();
  params.set("select", SELECT);
  params.set("order", "created_at.desc");
  if (options?.appId) params.set("app_id", "eq." + options.appId);
  if (options?.documentId) params.set("document_id", "eq." + options.documentId);
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.offset) params.set("offset", String(options.offset));
  const result = await rest("/rest/v1/global_highlights?" + params.toString());
  if (result.error) return { rows: [], error: result.error };
  const rows = Array.isArray(result.data) ? result.data.flatMap((row) => {
    const item = row && typeof row === "object" ? asHighlight(row as Record<string, unknown>) : null;
    return item ? [item] : [];
  }) : [];
  return { rows, error: null };
}

export async function getHighlight(id: string): Promise<{ row: GlobalHighlight | null; error: string | null }> {
  const result = await rest("/rest/v1/global_highlights?id=eq." + encodeURIComponent(id) + "&select=" + SELECT);
  if (result.error) return { row: null, error: result.error };
  const first = Array.isArray(result.data) ? result.data[0] : null;
  return { row: first && typeof first === "object" ? asHighlight(first as Record<string, unknown>) : null, error: null };
}

export async function createHighlight(input: HighlightDoc & { text: string; color: HighlightColor; comment?: string | null; anchor?: TextAnchor | null }): Promise<{ row: GlobalHighlight | null; error: string | null }> {
  const session = await refreshHighlightSession();
  if (!session) return { row: null, error: "Hay que iniciar sesión para guardar favoritos." };
  const body = {
    user_id: session.userId,
    app_id: input.appId,
    app_name: input.appName,
    document_id: input.documentId,
    document_name: input.documentName,
    document_version: input.documentVersion ?? null,
    document_url: input.documentUrl,
    highlighted_text: input.text,
    highlight_color: input.color,
    personal_comment: input.comment?.trim() ? input.comment.trim() : null,
    page_number: input.pageNumber ?? input.anchor?.page ?? null,
    text_anchor: input.anchor ?? null,
  };
  const result = await rest("/rest/v1/global_highlights", { method: "POST", body: JSON.stringify(body) });
  if (result.error) return { row: null, error: result.error };
  const first = Array.isArray(result.data) ? result.data[0] : result.data;
  notify();
  return { row: first && typeof first === "object" ? asHighlight(first as Record<string, unknown>) : null, error: null };
}

export async function updateHighlight(id: string, patch: { color?: HighlightColor; comment?: string | null }): Promise<{ row: GlobalHighlight | null; error: string | null }> {
  const body: Record<string, unknown> = {};
  if (patch.color) body.highlight_color = patch.color;
  if (patch.comment !== undefined) body.personal_comment = patch.comment && patch.comment.trim() ? patch.comment.trim() : null;
  const result = await rest("/rest/v1/global_highlights?id=eq." + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify(body) });
  if (result.error) return { row: null, error: result.error };
  const first = Array.isArray(result.data) ? result.data[0] : result.data;
  notify();
  return { row: first && typeof first === "object" ? asHighlight(first as Record<string, unknown>) : null, error: null };
}

export async function deleteHighlight(id: string): Promise<string | null> {
  const result = await rest("/rest/v1/global_highlights?id=eq." + encodeURIComponent(id), { method: "DELETE" });
  if (result.error) return result.error;
  notify();
  return null;
}

export { formatHighlightDate, matchesHighlightQuery } from "./format";

export function highlightOpenUrl(row: GlobalHighlight): string {
  try {
    const url = new URL(row.document_url, typeof location === "undefined" ? "https://example.invalid/" : location.href);
    url.searchParams.set("highlight", row.id);
    return url.pathname + url.search + url.hash;
  } catch {
    const join = row.document_url.includes("?") ? "&" : "?";
    return row.document_url + join + "highlight=" + encodeURIComponent(row.id);
  }
}
