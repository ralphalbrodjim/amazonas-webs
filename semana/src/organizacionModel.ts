export const DIAS = [
  { id: "lunes", label: "Lunes" },
  { id: "martes", label: "Martes" },
  { id: "miercoles", label: "Miércoles" },
  { id: "jueves", label: "Jueves" },
  { id: "viernes", label: "Viernes" },
  { id: "sabado", label: "Sábado" },
  { id: "domingo", label: "Domingo" },
] as const;

export type DiaId = (typeof DIAS)[number]["id"];

export const JEFES = [
  { id: "ralph", icono: "🏛️", nombre: "Ralph", corto: "Ralph", area: "Dirección" },
  { id: "warren", icono: "💼", nombre: "Warren", corto: "Warren", area: "Inversión" },
  { id: "martinez", icono: "🐔", nombre: "Señorita Martínez", corto: "Martínez", area: "Pollos Hermanos" },
  { id: "chef", icono: "🍳", nombre: "El Chef de Antracita", corto: "Chef", area: "Cocina" },
  { id: "ateneo", icono: "🎭", nombre: "Don Ateneo", corto: "Ateneo", area: "Cultura" },
  { id: "rocky", icono: "🏃", nombre: "Rocky", corto: "Rocky", area: "Running/Gym" },
  { id: "edward", icono: "🎓", nombre: "Sir Edward", corto: "Edward", area: "Inglés · Cambridge House" },
  { id: "vito", icono: "🏛️", nombre: "Don Vito", corto: "Vito", area: "Eficiencia" },
] as const;

export type JefeId = (typeof JEFES)[number]["id"];

export type TareaFija = { agente: JefeId; dia: DiaId; hora: string; tarea: string };

export const TAREAS_FIJAS: TareaFija[] = [
  { agente: "warren", dia: "miercoles", hora: "09:00", tarea: "Corte Notas 1 y 2 (análisis)" },
  { agente: "warren", dia: "miercoles", hora: "21:30", tarea: "Informe semanal (tras cierre de bolsa)" },
];

export function tareasFijas(agente: JefeId, dia: DiaId): TareaFija[] {
  return TAREAS_FIJAS.filter((item) => item.agente === agente && item.dia === dia);
}

export type OrganizacionCelda = {
  id: string;
  jefe: JefeId;
  dia: DiaId;
  texto: string;
};

const JEFE_IDS = new Set<string>(JEFES.map((jefe) => jefe.id));
const DIA_IDS = new Set<string>(DIAS.map((dia) => dia.id));

function texto(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Cells of kind organizacion_semana. Unknown jefes, including Kaito, are ignored. */
export function celdasOrganizacion(rows: { kind: string; id: string; data: unknown; sort?: number }[]): OrganizacionCelda[] {
  return rows
    .filter((row) => row.kind === "organizacion_semana")
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id.localeCompare(b.id))
    .flatMap((row) => {
      if (!row.data || typeof row.data !== "object") return [];
      const data = row.data as Record<string, unknown>;
      const jefe = texto(data.jefe);
      const dia = texto(data.dia);
      if (!JEFE_IDS.has(jefe) || !DIA_IDS.has(dia)) return [];
      return [{ id: row.id, jefe: jefe as JefeId, dia: dia as DiaId, texto: texto(data.texto) }];
    });
}

export function textoCelda(celdas: OrganizacionCelda[], jefe: JefeId, dia: DiaId): string {
  const found = celdas.filter((celda) => celda.jefe === jefe && celda.dia === dia);
  return found.length ? found[found.length - 1].texto : "";
}
