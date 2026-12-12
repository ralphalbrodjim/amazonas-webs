import { esEstadoGuardado, type Instancia, type Plantilla } from "./planTareasModel";
import { supabase } from "./supabaseClient";

const PLANTILLAS = "id,owner_id,assistant_id,assistant_name,task_description,day_of_week,deadline_time,is_flexible,is_active,sort_order";
const INSTANCIAS = "id,template_id,week_start,deadline_at,custom_title,status,started_at,completed_at,updated_at,result_url,comments,created_at";

export type PlanCargado = {
  plantillas: Plantilla[];
  instancias: Instancia[];
  userId: string | null;
  error: string | null;
};

function texto(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function plantillaDe(row: Record<string, unknown>): Plantilla | null {
  const id = texto(row.id);
  const owner = texto(row.owner_id);
  const assistant = texto(row.assistant_id);
  const nombre = texto(row.assistant_name);
  const descripcion = texto(row.task_description);
  if (!id || !owner || !assistant || !nombre || !descripcion) return null;
  const dia = typeof row.day_of_week === "number" ? row.day_of_week : null;
  return {
    id,
    owner_id: owner,
    assistant_id: assistant,
    assistant_name: nombre,
    task_description: descripcion,
    day_of_week: dia,
    deadline_time: texto(row.deadline_time),
    is_flexible: row.is_flexible === true,
    is_active: row.is_active !== false,
    sort_order: Number(row.sort_order) || 0,
  };
}

function instanciaDe(row: Record<string, unknown>): Instancia | null {
  const id = texto(row.id);
  const templateId = texto(row.template_id);
  if (!id || !templateId || !esEstadoGuardado(row.status)) return null;
  return {
    id,
    template_id: templateId,
    week_start: texto(row.week_start),
    deadline_at: texto(row.deadline_at),
    custom_title: texto(row.custom_title),
    status: row.status,
    started_at: texto(row.started_at),
    completed_at: texto(row.completed_at),
    updated_at: texto(row.updated_at),
    result_url: texto(row.result_url),
    comments: texto(row.comments) ?? "",
    created_at: texto(row.created_at) ?? "",
  };
}

export async function cargarPlan(lunes: string): Promise<PlanCargado> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lunes)) return { plantillas: [], instancias: [], userId: null, error: "La semana no es válida." };
  const [plantillas, instancias, sesion] = await Promise.all([
    supabase.from("weekly_task_templates").select(PLANTILLAS).eq("is_active", true).order("is_flexible", { ascending: true }).order("day_of_week", { ascending: true, nullsFirst: false }).order("sort_order", { ascending: true }),
    supabase.from("weekly_task_instances").select(INSTANCIAS).or(`week_start.eq.${lunes},week_start.is.null`),
    supabase.auth.getSession(),
  ]);
  const error = plantillas.error?.message || instancias.error?.message || null;
  return {
    plantillas: ((plantillas.data ?? []) as Record<string, unknown>[]).flatMap((row) => {
      const item = plantillaDe(row);
      return item ? [item] : [];
    }),
    instancias: ((instancias.data ?? []) as Record<string, unknown>[]).flatMap((row) => {
      const item = instanciaDe(row);
      return item ? [item] : [];
    }),
    userId: sesion.data.session?.user.id ?? null,
    error,
  };
}

export async function guardarInstancia(id: string, cambios: Record<string, string | null>): Promise<string | null> {
  const { error } = await supabase.from("weekly_task_instances").update(cambios).eq("id", id);
  return error ? error.message : null;
}

export async function crearFlexible(fila: Record<string, string | null>): Promise<string | null> {
  const { error } = await supabase.from("weekly_task_instances").insert(fila);
  return error ? error.message : null;
}

/** Live updates from assistants. The caller refetches; the payload itself is not trusted. */
export function vigilarPlan(alCambiar: () => void): () => void {
  let pendiente = 0;
  const avisar = () => {
    window.clearTimeout(pendiente);
    pendiente = window.setTimeout(alCambiar, 200);
  };
  const canal = supabase
    .channel(`plan-semanal-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "weekly_task_instances" }, avisar)
    .on("postgres_changes", { event: "*", schema: "public", table: "weekly_task_templates" }, avisar)
    .subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") console.warn("plan-realtime", status);
    });
  return () => {
    window.clearTimeout(pendiente);
    void supabase.removeChannel(canal);
  };
}
