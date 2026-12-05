export type AutorCola = "alberto" | "warren";

/** Missing or unknown authors stay Alberto. Only an explicit Warren insert is Warren. */
export function autorCola(value: unknown): AutorCola {
  return value === "warren" ? "warren" : "alberto";
}

/** New order after a drag or an arrow. Same index and out-of-range moves do nothing. */
export function moverCola<T>(rows: readonly T[], from: number, to: number): T[] | null {
  if (!Number.isInteger(from) || !Number.isInteger(to)) return null;
  if (from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) return null;
  const next = rows.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
