import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../supabase.config";
import type { HighlightSession } from "./types";

const PROJECT_REF = "njspskcisrwmtmbcbdny";
const SB_KEY = "sb-" + PROJECT_REF + "-auth-token";
const CH_KEY = "ch-auth";

type Listener = (session: HighlightSession | null) => void;
const listeners = new Set<Listener>();

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function fromRecord(value: unknown): HighlightSession | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const nested = row.currentSession && typeof row.currentSession === "object" ? row.currentSession as Record<string, unknown> : row;
  const access = typeof nested.access_token === "string" ? nested.access_token : null;
  const user = nested.user && typeof nested.user === "object" ? nested.user as Record<string, unknown> : null;
  const userId = typeof user?.id === "string" ? user.id : typeof nested.user_id === "string" ? nested.user_id : null;
  if (!access || !userId) return null;
  const expires = typeof nested.expires_at === "number" ? nested.expires_at : null;
  return {
    accessToken: access,
    refreshToken: typeof nested.refresh_token === "string" ? nested.refresh_token : null,
    userId,
    email: typeof user?.email === "string" ? user.email : null,
    expiresAt: expires,
  };
}

export function readHighlightSession(): HighlightSession | null {
  if (typeof localStorage === "undefined") return null;
  const supabase = fromRecord(parseJson(localStorage.getItem(SB_KEY)));
  if (supabase) return supabase;
  return fromRecord(parseJson(localStorage.getItem(CH_KEY)));
}

function persistSession(payload: Record<string, unknown>) {
  const packed = {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    expires_at: payload.expires_at,
    expires_in: payload.expires_in,
    token_type: payload.token_type ?? "bearer",
    user: payload.user,
  };
  localStorage.setItem(SB_KEY, JSON.stringify(packed));
  localStorage.setItem(CH_KEY, JSON.stringify(packed));
}

function emit() {
  const session = readHighlightSession();
  for (const fn of listeners) fn(session);
}

export function onHighlightSession(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export async function refreshHighlightSession(): Promise<HighlightSession | null> {
  const current = readHighlightSession();
  if (!current) return null;
  const soon = current.expiresAt !== null && current.expiresAt * 1000 < Date.now() + 20000;
  if (!soon) return current;
  if (!current.refreshToken) return current;
  const res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: current.refreshToken }),
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok || typeof data.access_token !== "string") return current;
  persistSession(data);
  emit();
  return readHighlightSession();
}

export async function signInHighlight(email: string, password: string): Promise<string | null> {
  const res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok || typeof data.access_token !== "string") {
    const message = String(data.error_description || data.msg || data.message || "No se pudo entrar");
    return /invalid login/i.test(message) ? "Correo o contraseña incorrectos." : message;
  }
  persistSession(data);
  emit();
  return null;
}

export async function signOutHighlight(): Promise<void> {
  const current = readHighlightSession();
  if (current) {
    await fetch(SUPABASE_URL + "/auth/v1/logout", {
      method: "POST",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + current.accessToken },
    }).catch(() => undefined);
  }
  localStorage.removeItem(SB_KEY);
  localStorage.removeItem(CH_KEY);
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", () => emit());
}
