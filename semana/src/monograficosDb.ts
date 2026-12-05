import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../../shared/supabase.config";
import { autorTema, estadoTema, leerInforme, type EstadoTema, type Tema } from "./monograficosModel";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

function faltaTabla(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const text = (error.code ?? "") + " " + (error.message ?? "");
  return /PGRST205|42P01|does not exist|schema cache|Could not find the table/i.test(text);
}

function fila(row: Record<string, unknown>): Tema {
  return {
    id: String(row.id),
    sort: Number(row.sort) || 0,
    titulo: String(row.titulo ?? ""),
    estado: estadoTema(row.estado),
    added_by: autorTema(row.added_by),
    fecha_deseada: typeof row.fecha_deseada === "string" ? row.fecha_deseada : null,
    informe: leerInforme(row.informe),
    created_at: typeof row.created_at === "string" ? row.created_at : "",
  };
}

export async function sesionMonograficos(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function entrarMonograficos(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? error.message : null;
}

export async function loadTemas(): Promise<{ rows: Tema[]; missing: boolean; error: string | null }> {
  const { data, error } = await supabase.from("semana_monograficos").select("id,sort,titulo,estado,added_by,fecha_deseada,informe,created_at").order("sort").order("created_at");
  if (error) return faltaTabla(error) ? { rows: [], missing: true, error: null } : { rows: [], missing: false, error: error.message };
  return { rows: (data ?? []).map((row) => fila(row as Record<string, unknown>)), missing: false, error: null };
}

export async function addTema(titulo: string): Promise<string | null> {
  const owner = await sesionMonograficos();
  if (!owner) return "Hay que entrar para guardar la cola.";
  const limpio = titulo.trim();
  if (!limpio) return "Escribe un tema.";
  const { data: top } = await supabase.from("semana_monograficos").select("sort").eq("owner_id", owner).order("sort", { ascending: false }).limit(1);
  const sort = (Number(top?.[0]?.sort) || 0) + 1;
  const { error } = await supabase.from("semana_monograficos").insert({ owner_id: owner, titulo: limpio, sort, estado: "pendiente", added_by: "alberto", fecha_deseada: null, informe: null });
  return error ? error.message : null;
}

export async function saveTemaOrder(rows: { id: string }[]): Promise<string | null> {
  for (let index = 0; index < rows.length; index += 1) {
    const { error } = await supabase.from("semana_monograficos").update({ sort: index + 1 }).eq("id", rows[index].id);
    if (error) return error.message;
  }
  return null;
}

export async function saveFechaDeseada(id: string, fecha: string | null): Promise<string | null> {
  const { error } = await supabase.from("semana_monograficos").update({ fecha_deseada: fecha }).eq("id", id);
  return error ? error.message : null;
}

export async function saveEstadoTema(id: string, estado: EstadoTema): Promise<string | null> {
  const { error } = await supabase.from("semana_monograficos").update({ estado }).eq("id", id);
  return error ? error.message : null;
}

export async function removeTema(id: string): Promise<string | null> {
  const { error } = await supabase.from("semana_monograficos").delete().eq("id", id);
  return error ? error.message : null;
}
