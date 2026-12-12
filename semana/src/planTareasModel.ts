export type EstadoGuardado = "pendiente" | "en_curso" | "completada" | "no_asignada";
export type EstadoVisible = EstadoGuardado | "fuera_de_plazo";

export type Plantilla = {
  id: string;
  owner_id: string;
  assistant_id: string;
  assistant_name: string;
  task_description: string;
  day_of_week: number | null;
  deadline_time: string | null;
  is_flexible: boolean;
  is_active: boolean;
  sort_order: number;
};

export type Instancia = {
  id: string;
  template_id: string;
  week_start: string | null;
  deadline_at: string | null;
  custom_title: string | null;
  status: EstadoGuardado;
  started_at: string | null;
  completed_at: string | null;
  updated_at: string | null;
  result_url: string | null;
  comments: string;
  created_at: string;
};

export type FilaTarea = {
  key: string;
  templateId: string;
  instanceId: string | null;
  assistantId: string;
  assistantName: string;
  hora: string;
  titulo: string;
  almacenado: EstadoGuardado | null;
  visible: EstadoVisible;
  actualizacion: string;
  tieneActualizacion: boolean;
  resultUrl: string;
  resultHref: string | null;
  comments: string;
  flexible: boolean;
  vacia: boolean;
};

export type GrupoDia = {
  id: number;
  label: string;
  tone: "lunes" | "martes" | "miercoles" | "jueves" | "viernes" | "sabado" | "domingo";
  filas: FilaTarea[];
};

export const ESTADOS: Record<EstadoVisible, { label: string; color: string }> = {
  completada: { label: "Completada", color: "#16A34A" },
  en_curso: { label: "En curso", color: "#2563EB" },
  pendiente: { label: "Pendiente", color: "#F59E0B" },
  no_asignada: { label: "No asignada", color: "#94A3B8" },
  fuera_de_plazo: { label: "Fuera de plazo", color: "#DC2626" },
};

const DIAS: GrupoDia[] = [
  { id: 1, label: "Lunes", tone: "lunes", filas: [] },
  { id: 2, label: "Martes", tone: "martes", filas: [] },
  { id: 3, label: "Miércoles", tone: "miercoles", filas: [] },
  { id: 4, label: "Jueves", tone: "jueves", filas: [] },
  { id: 5, label: "Viernes", tone: "viernes", filas: [] },
  { id: 6, label: "Sábado", tone: "sabado", filas: [] },
  { id: 7, label: "Domingo", tone: "domingo", filas: [] },
];

const GUARDADOS: EstadoGuardado[] = ["pendiente", "en_curso", "completada", "no_asignada"];

export function esEstadoGuardado(value: unknown): value is EstadoGuardado {
  return typeof value === "string" && GUARDADOS.includes(value as EstadoGuardado);
}

/** Monday YYYY-MM-DD of the Madrid calendar week that contains `now`. */
export function madridMonday(now = new Date()): string {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [y, m, d] = iso.split("-").map(Number);
  const sunday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const index = (sunday + 6) % 7;
  return new Date(Date.UTC(y, m - 1, d - index)).toISOString().slice(0, 10);
}

export function horaLimite(value: string | null): string {
  if (!value) return "";
  const match = /^(\d{2}):(\d{2})/.exec(value);
  return match ? `${match[1]}:${match[2]}` : "";
}

export function formatActualizacion(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const day = pick("day");
  const month = pick("month");
  const year = pick("year");
  const hour = pick("hour");
  const minute = pick("minute");
  if (!day || !month || !year || hour === "" || !minute) return "—";
  return `${day}/${month}/${year} – ${hour}:${minute}`;
}

/** Overdue is display-only: stored pendiente/en curso past deadline_at. */
export function estadoVisible(status: EstadoGuardado, deadlineAt: string | null, now: Date): EstadoVisible {
  if (status !== "pendiente" && status !== "en_curso") return status;
  if (!deadlineAt) return status;
  const deadline = new Date(deadlineAt).getTime();
  if (Number.isNaN(deadline)) return status;
  return now.getTime() > deadline ? "fuera_de_plazo" : status;
}

export function enlaceSeguro(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    return null;
  }
  return null;
}

export function compararTareas(a: { deadline_time: string | null; sort_order: number }, b: { deadline_time: string | null; sort_order: number }): number {
  const horaA = horaLimite(a.deadline_time);
  const horaB = horaLimite(b.deadline_time);
  if (horaA !== horaB) return horaA < horaB ? -1 : 1;
  return a.sort_order - b.sort_order;
}

function tituloFlexible(instancia: Instancia, plantilla: Plantilla): string {
  const propio = instancia.custom_title?.trim();
  return propio || plantilla.task_description;
}

function filaDe(plantilla: Plantilla, instancia: Instancia | null, titulo: string, ahora: Date, flexible: boolean, sinEstado: EstadoGuardado): FilaTarea {
  const almacenado = instancia?.status ?? (instancia ? "pendiente" : sinEstado);
  const visible = instancia
    ? estadoVisible(instancia.status, instancia.deadline_at, ahora)
    : sinEstado;
  return {
    key: instancia?.id ?? `tpl-${plantilla.id}`,
    templateId: plantilla.id,
    instanceId: instancia?.id ?? null,
    assistantId: plantilla.assistant_id,
    assistantName: plantilla.assistant_name,
    hora: horaLimite(plantilla.deadline_time),
    titulo,
    almacenado: instancia ? almacenado : (flexible ? "no_asignada" : null),
    visible,
    actualizacion: formatActualizacion(instancia?.updated_at ?? null),
    tieneActualizacion: Boolean(instancia?.updated_at),
    resultUrl: instancia?.result_url ?? "",
    resultHref: enlaceSeguro(instancia?.result_url ?? null),
    comments: instancia?.comments ?? "",
    flexible,
    vacia: false,
  };
}

function instanciasDe(plantillaId: string, instancias: Instancia[], weekStart: string | null): Instancia[] {
  return instancias
    .filter((item) => item.template_id === plantillaId && item.week_start === weekStart)
    .sort((a, b) => a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id < b.id ? -1 : 1);
}

export function filasSemana(plantillas: Plantilla[], instancias: Instancia[], lunes: string, ahora: Date): GrupoDia[] {
  const fijas = plantillas.filter((item) => item.is_active && !item.is_flexible && item.day_of_week !== null && item.day_of_week >= 1 && item.day_of_week <= 7);
  return DIAS.map((dia) => {
    const tareas = fijas.filter((item) => item.day_of_week === dia.id).sort(compararTareas);
    const filas: FilaTarea[] = [];
    for (const plantilla of tareas) {
      const encontradas = instanciasDe(plantilla.id, instancias, lunes);
      if (encontradas.length === 0) {
        filas.push(filaDe(plantilla, null, plantilla.task_description, ahora, false, "pendiente"));
      } else {
        for (const instancia of encontradas) filas.push(filaDe(plantilla, instancia, plantilla.task_description, ahora, false, "pendiente"));
      }
    }
    if (filas.length === 0) {
      filas.push({
        key: `vacio-${dia.id}`,
        templateId: "",
        instanceId: null,
        assistantId: "",
        assistantName: "",
        hora: "",
        titulo: "Sin tareas",
        almacenado: null,
        visible: "pendiente",
        actualizacion: "—",
        tieneActualizacion: false,
        resultUrl: "",
        resultHref: null,
        comments: "",
        flexible: false,
        vacia: true,
      });
    }
    return { ...dia, filas };
  });
}

export function filasFlexibles(plantillas: Plantilla[], instancias: Instancia[], ahora: Date): FilaTarea[] {
  const flexibles = plantillas.filter((item) => item.is_active && item.is_flexible).sort((a, b) => a.sort_order - b.sort_order);
  const filas: FilaTarea[] = [];
  for (const plantilla of flexibles) {
    const encontradas = instanciasDe(plantilla.id, instancias, null);
    if (encontradas.length === 0) {
      filas.push(filaDe(plantilla, null, plantilla.task_description, ahora, true, "no_asignada"));
    } else {
      for (const instancia of encontradas) {
        filas.push(filaDe(plantilla, instancia, tituloFlexible(instancia, plantilla), ahora, true, "no_asignada"));
      }
    }
  }
  return filas;
}

export function cambiosInstancia(previo: EstadoGuardado, patch: { status: EstadoGuardado; comments: string; resultUrl: string }, ahora: string): { cambios: Record<string, string | null>; error: string | null } {
  const trimmed = patch.resultUrl.trim();
  let resultUrl: string | null = null;
  if (trimmed) {
    resultUrl = enlaceSeguro(trimmed);
    if (!resultUrl) return { cambios: {}, error: "El enlace tiene que empezar por http:// o https://." };
  }
  const cambios: Record<string, string | null> = {
    status: patch.status,
    comments: patch.comments.trim() || null,
    result_url: resultUrl,
    updated_at: ahora,
  };
  if (patch.status === "en_curso" && previo !== "en_curso") cambios.started_at = ahora;
  if (patch.status === "completada" && previo !== "completada") cambios.completed_at = ahora;
  return { cambios, error: null };
}

export function nuevaFlexible(templateId: string, titulo: string, status: "pendiente" | "en_curso", ahora: string): { fila: Record<string, string | null>; error: string | null } {
  const limpio = titulo.trim();
  if (!limpio) return { fila: {}, error: "Escribe la descripción de la tarea." };
  return {
    fila: {
      template_id: templateId,
      week_start: null,
      custom_title: limpio,
      status,
      updated_at: ahora,
      started_at: status === "en_curso" ? ahora : null,
    },
    error: null,
  };
}
