/** Agenda cells: one record per date and activity. Old week hours stay in the same object. */

export const INICIO = "2026-12-01";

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

export const ACTIVIDADES = [
  { id: "run", nombre: "Run", unidad: "km", paso: 0.5, max: 15, metaMes: 40 },
  { id: "gym", nombre: "Gym", unidad: "min", paso: 15, max: 120, metaMes: 720 },
  { id: "ingles", nombre: "Inglés", unidad: "min", paso: 15, max: 120, metaMes: 960 },
  { id: "abdominales", nombre: "Abdominales", unidad: "reps", paso: 10, max: 150, metaMes: 400 },
  { id: "cocinar", nombre: "Cocinar", unidad: "min", paso: 15, max: 120, metaMes: 720 },
] as const;

export type ActividadId = (typeof ACTIVIDADES)[number]["id"];
export type ColumnaId = ActividadId | "otros";

export type CeldaPlan = {
  dia: string;
  valor_planificado: number | string | null;
  realizada: boolean;
  confirmado_at: string | null;
};

const DIA_IDS = new Set<string>(DIAS.map((dia) => dia.id));

export function desplazar(iso: string, delta: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

export function lunesDe(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const index = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
  return desplazar(iso, -index);
}

export function diasEnMes(iso: string): number {
  const [year, month] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function opciones(paso: number, max: number): number[] {
  const values: number[] = [];
  for (let value = 0; value <= max + 1e-9; value += paso) values.push(Math.round(value * 10) / 10);
  return values;
}

export function actividadDe(id: ActividadId) {
  const found = ACTIVIDADES.find((item) => item.id === id);
  if (!found) throw new Error(id);
  return found;
}

/** Sum of (monthly target / days in that day's month). Days before December 2026 do not count. */
export function objetivoDe(id: ActividadId, fechas: string[]): number {
  const meta = actividadDe(id).metaMes;
  return fechas.reduce((sum, fecha) => fecha < INICIO ? sum : sum + meta / diasEnMes(fecha), 0);
}

export function objetivoAnio(id: ActividadId, year: number): number {
  const meta = actividadDe(id).metaMes;
  if (year < 2026) return 0;
  if (year === 2026) return meta;
  return meta * 12;
}

function numero(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(",", ".")) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function horasDeFila(raw: unknown, fila: string, dia: DiaId): number {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return 0;
  const bag = raw as { horas?: unknown; hecho?: unknown };
  const horas = bag.horas && typeof bag.horas === "object" ? (bag.horas as Record<string, unknown>)[fila] : null;
  if (horas && typeof horas === "object" && !Array.isArray(horas)) {
    const value = numero((horas as Record<string, unknown>)[dia]);
    if (value !== null && value > 0) return value;
  }
  const hecho = bag.hecho && typeof bag.hecho === "object" ? (bag.hecho as Record<string, unknown>)[fila] : null;
  if (hecho && typeof hecho === "object" && (hecho as Record<string, unknown>)[dia] === true) return 1;
  return 0;
}

function textoAntiguo(raw: unknown, fila: string, dia: DiaId): string {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "";
  const row = (raw as Record<string, unknown>)[fila];
  if (!row || typeof row !== "object" || Array.isArray(row)) return "";
  const text = (row as Record<string, unknown>)[dia];
  return typeof text === "string" ? text : "";
}

function vacia(fecha: string): CeldaPlan {
  return { dia: fecha, valor_planificado: null, realizada: false, confirmado_at: null };
}

function leerGuardada(raw: unknown, fecha: string, id: ColumnaId): CeldaPlan | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const celdas = (raw as Record<string, unknown>).celdas;
  if (!celdas || typeof celdas !== "object" || Array.isArray(celdas)) return null;
  const day = (celdas as Record<string, unknown>)[fecha];
  if (!day || typeof day !== "object" || Array.isArray(day) || !Object.prototype.hasOwnProperty.call(day, id)) return null;
  const cell = (day as Record<string, unknown>)[id];
  if (!cell || typeof cell !== "object" || Array.isArray(cell)) return null;
  const bag = cell as Record<string, unknown>;
  const planned = typeof bag.valor_planificado === "string" ? bag.valor_planificado : numero(bag.valor_planificado);
  return {
    dia: fecha,
    valor_planificado: planned === "" ? null : planned,
    realizada: bag.realizada === true,
    confirmado_at: typeof bag.confirmado_at === "string" ? bag.confirmado_at : null,
  };
}

function legado(raw: unknown, monday: string, fecha: string, id: ColumnaId): CeldaPlan {
  const index = Math.round((Date.parse(fecha + "T00:00:00Z") - Date.parse(monday + "T00:00:00Z")) / 86400000);
  const dia = DIAS[index]?.id;
  if (!dia || !DIA_IDS.has(dia)) return vacia(fecha);
  if (id === "otros") {
    const text = textoAntiguo(raw, "otros", dia).trim();
    return { dia: fecha, valor_planificado: text || null, realizada: false, confirmado_at: null };
  }
  const hours = id === "gym" ? horasDeFila(raw, "deporte", dia) : id === "cocinar" ? horasDeFila(raw, "cocina", dia) : id === "ingles" ? horasDeFila(raw, "ingles", dia) : 0;
  const minutes = hours > 0 ? Math.round(hours * 60) : 0;
  return { dia: fecha, valor_planificado: minutes > 0 ? minutes : null, realizada: false, confirmado_at: null };
}

export function celdaDe(raw: unknown, monday: string, fecha: string, id: ColumnaId): CeldaPlan {
  return leerGuardada(raw, fecha, id) ?? legado(raw, monday, fecha, id);
}

function base(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? { ...(raw as Record<string, unknown>) } : {};
}

export function guardarCelda(raw: unknown, fecha: string, id: ColumnaId, next: CeldaPlan): Record<string, unknown> {
  const saved = base(raw);
  const celdas = saved.celdas && typeof saved.celdas === "object" && !Array.isArray(saved.celdas) ? { ...(saved.celdas as Record<string, unknown>) } : {};
  const day = celdas[fecha] && typeof celdas[fecha] === "object" && !Array.isArray(celdas[fecha]) ? { ...(celdas[fecha] as Record<string, unknown>) } : {};
  day[id] = { dia: fecha, valor_planificado: next.valor_planificado, realizada: next.realizada, confirmado_at: next.confirmado_at };
  celdas[fecha] = day;
  saved.celdas = celdas;
  return saved;
}

export function ponerPlan(raw: unknown, monday: string, fecha: string, id: ColumnaId, valor: number | string | null): Record<string, unknown> {
  const current = celdaDe(raw, monday, fecha, id);
  return guardarCelda(raw, fecha, id, { ...current, dia: fecha, valor_planificado: valor });
}

export function ponerHecho(raw: unknown, monday: string, fecha: string, id: ColumnaId, hecha: boolean, ahora: string): Record<string, unknown> {
  const current = celdaDe(raw, monday, fecha, id);
  return guardarCelda(raw, fecha, id, { ...current, dia: fecha, realizada: hecha, confirmado_at: hecha ? ahora : null });
}

export function planNumero(celda: CeldaPlan): number {
  return typeof celda.valor_planificado === "number" && celda.valor_planificado > 0 ? celda.valor_planificado : 0;
}

export function tienePlan(celda: CeldaPlan): boolean {
  if (typeof celda.valor_planificado === "number") return celda.valor_planificado > 0;
  return typeof celda.valor_planificado === "string" && celda.valor_planificado.trim().length > 0;
}

export function hechoNumero(celda: CeldaPlan): number {
  return celda.realizada ? planNumero(celda) : 0;
}

export function sumaHecha(raws: { monday: string; value: unknown }[], id: ActividadId, fechas: Set<string>): number {
  let total = 0;
  for (const week of raws) {
    for (const fecha of fechas) {
      if (lunesDe(fecha) !== week.monday) continue;
      total += hechoNumero(celdaDe(week.value, week.monday, fecha, id));
    }
  }
  return total;
}

export function fechasEntre(desde: string, hasta: string): string[] {
  const days: string[] = [];
  for (let day = desde; day <= hasta; day = desplazar(day, 1)) days.push(day);
  return days;
}

export function fechasDelMes(mes: string): string[] {
  const [year, month] = mes.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const from = mes + "-01";
  const to = mes + "-" + String(last).padStart(2, "0");
  return fechasEntre(from < INICIO ? INICIO : from, to).filter((day) => day >= INICIO && day.slice(0, 7) === mes);
}

export function ratio(hecho: number, objetivo: number): number {
  if (!(objetivo > 0)) return 0;
  return hecho / objetivo;
}

export function cumplimiento(hechos: number[], objetivos: number[]): number {
  const parts = objetivos.map((objetivo, index) => objetivo > 0 ? Math.min(1, (hechos[index] ?? 0) / objetivo) : 0);
  const used = parts.filter((_, index) => objetivos[index] > 0);
  if (used.length === 0) return 0;
  return used.reduce((sum, value) => sum + value, 0) / used.length;
}

export function etiqueta(porcentaje: number): string {
  if (porcentaje >= 80) return "Muy bien";
  if (porcentaje >= 50) return "Bien";
  return "A por ello";
}

/** Up to 160 points, plus up to 20% extra when the done value passes the target (max 192). */
export function puntosActividad(hecho: number, objetivo: number): number {
  if (!(objetivo > 0) || hecho <= 0) return 0;
  return 160 * Math.min(hecho / objetivo, 1.2);
}

export function puntosDe(raws: { monday: string; value: unknown }[], fechas: string[]): { puntos: number; objetivo: number } {
  const valid = fechas.filter((fecha) => fecha >= INICIO);
  const weeks = new Map<string, string[]>();
  for (const fecha of valid) {
    const monday = lunesDe(fecha);
    const list = weeks.get(monday) ?? [];
    list.push(fecha);
    weeks.set(monday, list);
  }
  let puntos = 0;
  for (const [monday, days] of weeks) {
    const raw = raws.find((week) => week.monday === monday)?.value;
    const hechos = ACTIVIDADES.map((item) => days.reduce((sum, fecha) => sum + hechoNumero(celdaDe(raw, monday, fecha, item.id)), 0));
    const objetivos = ACTIVIDADES.map((item) => objetivoDe(item.id, days));
    puntos += hechos.reduce((sum, hecho, index) => sum + puntosActividad(hecho, objetivos[index]), 0);
    const diasHechos = days.filter((fecha) => ACTIVIDADES.some((item) => celdaDe(raw, monday, fecha, item.id).realizada) || celdaDe(raw, monday, fecha, "otros").realizada).length;
    puntos += diasHechos * 10;
    if (ACTIVIDADES.every((item, index) => objetivos[index] > 0 && hechos[index] + 1e-9 >= objetivos[index])) puntos += 50;
  }
  return { puntos, objetivo: (800 * valid.length) / 7 };
}

export function formatoCantidad(id: ActividadId, value: number): string {
  const digits = id === "run" ? 1 : 0;
  return value.toLocaleString("es-ES", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
