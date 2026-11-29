/** Columns of Tu semana. Days are the rows. Cultura is kept in storage but not listed here. */
export const AGENDA_FILAS = [
  { id: "deporte", icono: "🏃", nombre: "Deporte" },
  { id: "ingles", icono: "🎓", nombre: "Inglés" },
  { id: "cocina", icono: "🍳", nombre: "Cocina" },
  { id: "otros", icono: "📝", nombre: "Otros" },
] as const;

export type FilaId = (typeof AGENDA_FILAS)[number]["id"];

export const LABORABLES = [
  { id: "lunes", label: "Lunes" },
  { id: "martes", label: "Martes" },
  { id: "miercoles", label: "Miércoles" },
  { id: "jueves", label: "Jueves" },
  { id: "viernes", label: "Viernes" },
  { id: "sabado", label: "Sábado" },
  { id: "domingo", label: "Domingo" },
] as const;

export type DiaId = (typeof LABORABLES)[number]["id"];

export type WeekGrid = Record<string, Partial<Record<DiaId, string>>>;

/** Old columns stay in the saved object so a later edit does not wipe them. */
const FILA_IDS = new Set<string>(AGENDA_FILAS.map((fila) => fila.id));
const STORED_FILA_IDS = new Set<string>([...FILA_IDS, "gimnasio", "run", "cultura"]);
const DIA_IDS = new Set<string>(LABORABLES.map((dia) => dia.id));

function joinDeporte(gimnasio: string | undefined, run: string | undefined): string | undefined {
  const parts: string[] = [];
  for (const part of [gimnasio, run]) {
    const text = part?.trim();
    if (!text || parts.includes(text)) continue;
    parts.push(text);
  }
  return parts.length ? parts.join(" · ") : undefined;
}

/** ISO week of a calendar day, for example 2026-11-09 → 2026-W46. */
export function isoWeekId(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const target = new Date(date.getTime());
  const dayNr = (date.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const thursday = target.getTime();
  target.setUTCMonth(0, 1);
  if (target.getUTCDay() !== 4) target.setUTCMonth(0, 1 + ((4 - target.getUTCDay()) + 7) % 7);
  const week = 1 + Math.ceil((thursday - target.getTime()) / 604800000);
  const year = new Date(thursday).getUTCFullYear();
  return year + "-W" + String(week).padStart(2, "0");
}

export function weekStorageKey(monday: string): string {
  return "agenda-semana-" + isoWeekId(monday);
}

/** Monday of an ISO week id, for example 2026-W46 → 2026-11-09. */
export function mondayOfIsoWeek(weekId: string): string | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekId);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (week < 1 || week > 53) return null;
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (week - 1) * 7);
  const iso = monday.toISOString().slice(0, 10);
  return isoWeekId(iso) === weekId ? iso : null;
}

export function shiftMonth(mes: string, delta: number): string {
  const [year, month] = mes.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}

export function parseWeekGrid(value: unknown): WeekGrid {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const grid: WeekGrid = {};
  for (const [fila, row] of Object.entries(value as Record<string, unknown>)) {
    if (!STORED_FILA_IDS.has(fila) || !row || typeof row !== "object" || Array.isArray(row)) continue;
    const cells: Partial<Record<DiaId, string>> = {};
    for (const [dia, text] of Object.entries(row as Record<string, unknown>)) {
      if (!DIA_IDS.has(dia) || typeof text !== "string") continue;
      cells[dia as DiaId] = text;
    }
    if (Object.keys(cells).length) grid[fila] = cells;
  }
  const deporte: Partial<Record<DiaId, string>> = { ...grid.deporte };
  let migrated = false;
  for (const dia of LABORABLES) {
    if (Object.prototype.hasOwnProperty.call(deporte, dia.id)) continue;
    const joined = joinDeporte(grid.gimnasio?.[dia.id], grid.run?.[dia.id]);
    if (joined === undefined) continue;
    deporte[dia.id] = joined;
    migrated = true;
  }
  if (migrated || Object.keys(deporte).length) grid.deporte = deporte;
  return grid;
}

/** Undefined when Alberto has not written that cell. An empty string is his text and blocks the plan. */
export function textoUsuario(grid: WeekGrid, fila: string, dia: DiaId): string | undefined {
  const row = grid[fila];
  if (!row || !Object.prototype.hasOwnProperty.call(row, dia)) return undefined;
  return row[dia] ?? "";
}

export function textoVisible(grid: WeekGrid, fila: string, dia: DiaId, sugerido: string): string {
  const propio = textoUsuario(grid, fila, dia);
  return propio === undefined ? sugerido : propio;
}

export function conCelda(grid: WeekGrid, fila: string, dia: DiaId, texto: string): WeekGrid {
  return { ...grid, [fila]: { ...grid[fila], [dia]: texto } };
}

export const HORAS_OPCIONES = [0, 0.5, 1, 1.5] as const;
export type Horas = (typeof HORAS_OPCIONES)[number];
export type HorasMap = Partial<Record<FilaId, Partial<Record<DiaId, Horas>>>>;

function asHoras(value: unknown): Horas | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(",", ".")) : NaN;
  if (number === 0 || number === 0.5 || number === 1 || number === 1.5) return number;
  return null;
}

function readHoras(raw: unknown): HorasMap | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const horas: HorasMap = {};
  for (const [fila, row] of Object.entries(raw as Record<string, unknown>)) {
    if (!FILA_IDS.has(fila) || !row || typeof row !== "object" || Array.isArray(row)) continue;
    const days: Partial<Record<DiaId, Horas>> = {};
    for (const [dia, flag] of Object.entries(row as Record<string, unknown>)) {
      const hours = asHoras(flag);
      if (!DIA_IDS.has(dia) || hours === null || hours === 0) continue;
      days[dia as DiaId] = hours;
    }
    if (Object.keys(days).length) horas[fila as FilaId] = days;
  }
  return horas;
}

/** Hours per cell. A week saved before this control used `hecho: true`, which becomes 1 h. */
export function parseHoras(value: unknown): HorasMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as { horas?: unknown; hecho?: unknown };
  if (record.horas && typeof record.horas === "object") return readHoras(record.horas) ?? {};
  const raw = record.hecho;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const horas: HorasMap = {};
  for (const [fila, row] of Object.entries(raw as Record<string, unknown>)) {
    if (!FILA_IDS.has(fila) || !row || typeof row !== "object" || Array.isArray(row)) continue;
    const days: Partial<Record<DiaId, Horas>> = {};
    for (const [dia, flag] of Object.entries(row as Record<string, unknown>)) {
      if (!DIA_IDS.has(dia) || flag !== true) continue;
      days[dia as DiaId] = 1;
    }
    if (Object.keys(days).length) horas[fila as FilaId] = days;
  }
  return horas;
}

export function horasDe(horas: HorasMap, fila: FilaId, dia: DiaId): Horas {
  return horas[fila]?.[dia] ?? 0;
}

export function conHoras(horas: HorasMap, fila: FilaId, dia: DiaId, value: Horas): HorasMap {
  const row = { ...horas[fila] };
  if (value > 0) row[dia] = value;
  else delete row[dia];
  const next: HorasMap = { ...horas, [fila]: row };
  if (!Object.keys(row).length) delete next[fila];
  return next;
}

export function etiquetaHoras(value: Horas): string {
  if (value === 0.5) return "0,5 h";
  if (value === 1.5) return "1,5 h";
  return value + " h";
}

export function totalHoras(horas: HorasMap): number {
  let sum = 0;
  for (const row of Object.values(horas)) {
    if (!row) continue;
    for (const value of Object.values(row)) if (typeof value === "number") sum += value;
  }
  return sum;
}

export function formatoHoras(value: number): string {
  const text = value.toLocaleString("es-ES", { maximumFractionDigits: 1 });
  return text + " h";
}

export type MesCuenta = {
  mes: string;
  deporte: number;
  ingles: number;
  cocina: number;
  otros: number;
  total: number;
};

function diaSiguiente(iso: string, delta: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

function mesVacio(mes: string): MesCuenta {
  return { mes, deporte: 0, ingles: 0, cocina: 0, otros: 0, total: 0 };
}

/** Each weekday keeps the month of its own date, so a week that crosses months is split. */
export function horasPorMes(weeks: { key: string; value: unknown }[]): MesCuenta[] {
  const totals = new Map<string, MesCuenta>();
  for (const week of weeks) {
    const weekId = week.key.startsWith("agenda-semana-") ? week.key.slice("agenda-semana-".length) : week.key;
    const monday = mondayOfIsoWeek(weekId);
    if (!monday) continue;
    const horas = parseHoras(week.value);
    for (let index = 0; index < LABORABLES.length; index += 1) {
      const dia = LABORABLES[index].id;
      const mes = diaSiguiente(monday, index).slice(0, 7);
      let row = totals.get(mes);
      if (!row) totals.set(mes, row = mesVacio(mes));
      for (const fila of AGENDA_FILAS) {
        const hours = horasDe(horas, fila.id, dia);
        row[fila.id] += hours;
        row.total += hours;
      }
    }
  }
  return [...totals.values()].sort((a, b) => a.mes.localeCompare(b.mes));
}

export function cuentaMes(rows: MesCuenta[], mes: string): MesCuenta {
  return rows.find((row) => row.mes === mes) ?? mesVacio(mes);
}

/** Text cells plus the hours, ready to store as one week in app_state. A zero is omitted. */
export function semanaGuardada(grid: WeekGrid, horas: HorasMap): Record<string, unknown> {
  const saved: Record<string, unknown> = { ...grid };
  if (Object.keys(horas).length) saved.horas = horas;
  return saved;
}

/** Cultura is recognised so a plan item is not dropped into Otro, but the grid does not show that column. */
export const METAS = [
  { id: "deporte" as const, nombre: "Deporte", icono: "🏃", horas: 5, color: "#3DDC97" },
  { id: "ingles" as const, nombre: "Inglés", icono: "🎓", horas: 4, color: "#8B7CFF" },
  { id: "cocina" as const, nombre: "Cocinar", icono: "🍳", horas: 3, color: "#FFB020" },
];

/** 10 XP for every logged half hour. A new level every 100 XP. */
export const XP_POR_MEDIA = 10;
export const XP_NIVEL = 100;

export type Periodo = "semana" | "mes" | "ano";
export type DiaRegistro = { fecha: string; deporte: number; ingles: number; cocina: number; total: number };

/** Days that have logged hours. Days without a number are omitted. */
export function diasConHoras(weeks: { key: string; value: unknown }[]): DiaRegistro[] {
  const rows: DiaRegistro[] = [];
  for (const week of weeks) {
    const weekId = week.key.startsWith("agenda-semana-") ? week.key.slice("agenda-semana-".length) : week.key;
    const monday = mondayOfIsoWeek(weekId);
    if (!monday) continue;
    const horas = parseHoras(week.value);
    LABORABLES.forEach((dia, index) => {
      const fecha = diaSiguiente(monday, index);
      const deporte = horasDe(horas, "deporte", dia.id);
      const ingles = horasDe(horas, "ingles", dia.id);
      const cocina = horasDe(horas, "cocina", dia.id);
      const otros = horasDe(horas, "otros", dia.id);
      const total = deporte + ingles + cocina + otros;
      if (total > 0) rows.push({ fecha, deporte, ingles, cocina, total });
    });
  }
  return rows.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function horasPeriodo(dias: DiaRegistro[], hoy: string, periodo: Periodo): { deporte: number; ingles: number; cocina: number } {
  const week = isoWeekId(hoy);
  const mes = hoy.slice(0, 7);
  const ano = hoy.slice(0, 4);
  const dentro = (fecha: string) => periodo === "semana" ? isoWeekId(fecha) === week : periodo === "mes" ? fecha.startsWith(mes) : fecha.startsWith(ano);
  const total = { deporte: 0, ingles: 0, cocina: 0 };
  for (const dia of dias) {
    if (!dentro(dia.fecha)) continue;
    total.deporte += dia.deporte;
    total.ingles += dia.ingles;
    total.cocina += dia.cocina;
  }
  return total;
}

export function xpDe(horas: number): number {
  if (!Number.isFinite(horas) || horas <= 0) return 0;
  return Math.round((horas / 0.5) * XP_POR_MEDIA);
}

export function nivelDe(xp: number): { nivel: number; dentro: number; falta: number } {
  const safe = xp > 0 ? xp : 0;
  const nivel = Math.floor(safe / XP_NIVEL) + 1;
  return { nivel, dentro: safe % XP_NIVEL, falta: XP_NIVEL - (safe % XP_NIVEL) };
}

/** Longest run of consecutive logged days in the stored history. */
export function rachaRecord(fechas: string[]): number {
  const sorted = [...new Set(fechas)].sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const fecha of sorted) {
    run = prev && diaSiguiente(prev, 1) === fecha ? run + 1 : 1;
    if (run > best) best = run;
    prev = fecha;
  }
  return best;
}

/** The closest unfinished weekly goal, or a perfect-week line when all three are met. */
export function mensajeSemana(horas: { deporte: number; ingles: number; cocina: number }): string {
  const pendientes = METAS
    .map((meta) => ({ nombre: meta.nombre, falta: meta.horas - horas[meta.id] }))
    .filter((meta) => meta.falta > 0.001)
    .sort((a, b) => a.falta - b.falta);
  if (pendientes.length === 0) return "¡Semana perfecta! Los tres objetivos están cerrados.";
  const falta = pendientes[0].falta.toLocaleString("es-ES", { maximumFractionDigits: 1 });
  return "¡Te faltan " + falta + " h de " + pendientes[0].nombre.toLowerCase() + " para cerrar la semana!";
}

/** Seven days of the week that contains hoy, including days with no hours. */
export function barrasSemana(dias: DiaRegistro[], hoy: string): DiaRegistro[] {
  const monday = mondayOfIsoWeek(isoWeekId(hoy));
  if (!monday) return [];
  const byDate = new Map(dias.map((dia) => [dia.fecha, dia]));
  return LABORABLES.map((_, index) => {
    const fecha = diaSiguiente(monday, index);
    return byDate.get(fecha) ?? { fecha, deporte: 0, ingles: 0, cocina: 0, total: 0 };
  });
}

/** Consecutive logged days ending today, or yesterday if today has no hours yet. */
export function rachaDias(fechas: string[], hoy: string): number {
  const set = new Set(fechas);
  let cursor = set.has(hoy) ? hoy : diaSiguiente(hoy, -1);
  if (!set.has(cursor)) return 0;
  let count = 0;
  while (set.has(cursor)) {
    count += 1;
    cursor = diaSiguiente(cursor, -1);
  }
  return count;
}

export function filaDe(tipo: string): FilaId | "cultura" {
  const text = tipo.toLowerCase();
  if (text.includes("gimnas") || text.includes("run") || text.includes("deporte") || text.includes("correr")) return "deporte";
  if (text.includes("ingles") || text.includes("inglés")) return "ingles";
  if (text.includes("cultur") || text.includes("teatro") || text.includes("pelíc") || text.includes("pelic") || text.includes("expos")) return "cultura";
  if (text.includes("cocin") || text.includes("chef") || text.includes("comida") || text.includes("restaur")) return "cocina";
  return "otros";
}

export type PlanItem = { fecha: string; fila: FilaId; texto: string };

export function sugerido(items: PlanItem[], fecha: string, fila: FilaId): string {
  const lines = items.filter((item) => item.fecha === fecha && item.fila === fila && item.texto.trim()).map((item) => item.texto.trim());
  return [...new Set(lines)].join("\n");
}
