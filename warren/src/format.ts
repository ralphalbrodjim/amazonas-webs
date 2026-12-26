export function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Statement figures are stored in currency units. Billions stay readable in the year table; BPA does not use this. */
export function fmtCompact(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/D";
  const abs = Math.abs(value);
  const scale = abs >= 1_000_000_000 ? 1_000_000_000 : abs >= 1_000_000 ? 1_000_000 : null;
  if (scale === null) return fmt(value);
  const text = (abs / scale).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (value < 0 ? "-" : "") + text + (scale === 1_000_000_000 ? " B" : " M");
}

export function fmt(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "N/D";
  return value.toLocaleString("es-ES", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Euros with a thousands dot even below 10.000: 1.234 EUR. Decimals stay when digits > 0. */
export function eur(value: number | null | undefined, digits = 0): string {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return "N/D";
  const negative = number < 0;
  const [whole, frac] = Math.abs(number).toFixed(digits).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (negative ? "-" : "") + grouped + (frac ? "," + frac : "") + " EUR";
}

/** Signed compact euros for narrow cards, no decimals: +18K€, -3K€, +500€. */
export function euroKSigno(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 1000) return sign + Math.round(abs).toLocaleString("es-ES") + "€";
  const text = Math.round(abs / 1000).toLocaleString("es-ES");
  return sign + text + "K€";
}

export function pct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/D";
  const text = (value * 100).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (value > 0 ? "+" : "") + text + " %";
}

/** Signed percent with two decimals for the Histórico heat table: +54,50 %, -14,90 %. */
export function pct2(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/D";
  const text = (value * 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (value > 0 ? "+" : "") + text + " %";
}

/** Signed percent without decimals for narrow cards: +12 %, -2 %, 0 %. */
export function pctEntero(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/D";
  const rounded = Math.round(value * 100);
  if (rounded === 0) return "0 %";
  const text = rounded.toLocaleString("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  return (rounded > 0 ? "+" : "") + text + " %";
}

export function fecha(iso: string | null): string {
  if (!iso) return "N/D";
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return "N/D";
  return `${day}/${month}/${year}`;
}

export function fechaCorta(iso: string | null): string {
  if (!iso) return "N/D";
  const [, month, day] = iso.slice(0, 10).split("-");
  if (!month || !day) return "N/D";
  return `${day}/${month}`;
}

/** The date that appears most often. Undefined when the list is empty; null when the usual value is a missing date. Ties keep the first date in the list. */
export function mostCommonDate(dates: (string | null)[]): string | null | undefined {
  if (dates.length === 0) return undefined;
  const counts = new Map<string, number>();
  for (const date of dates) counts.set(date ?? "", (counts.get(date ?? "") ?? 0) + 1);
  let best = "";
  let bestCount = 0;
  for (const date of dates) {
    const key = date ?? "";
    const count = counts.get(key) ?? 0;
    if (count > bestCount) { best = key; bestCount = count; }
  }
  return best === "" ? null : best;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function simboloMoneda(currency: string | null | undefined): string {
  const code = (currency ?? "").trim().toUpperCase();
  if (code === "USD" || code === "$" || code === "US$") return "$";
  if (code === "EUR" || code === "€") return "€";
  if (code === "GBP" || code === "£") return "£";
  return code;
}

/** Compact target price with its currency: 245 $ or 82,5 €. Missing figures stay as an em dash. */
export function precioObjetivo(value: number | null, currency: string | null | undefined): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const digits = Math.abs(value - Math.round(value)) < 1e-9 ? 0 : 1;
  const negative = value < 0;
  const [whole, frac] = Math.abs(value).toFixed(digits).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const text = (negative ? "-" : "") + grouped + (frac ? "," + frac : "");
  const symbol = simboloMoneda(currency);
  return symbol ? text + " " + symbol : text;
}

/** Compact earnings date: 28 ene. Missing or invalid dates stay as an em dash. */
export function fechaResultadoCorta(iso: string | null | undefined): string {
  if (!iso) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return "—";
  const month = MESES[Number(match[2]) - 1];
  const day = Number(match[3]);
  if (!month || !day) return "—";
  return day + " " + month;
}

/** Madrid calendar day as 09nov. */
export function fechaDiaMes(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit",
  }).formatToParts(date).map((part) => [part.type, part.value]));
  const month = MESES[Number(parts.month) - 1];
  return parts.day && month ? `${parts.day}${month}` : null;
}

function partesMadrid(iso: string): Record<string, string> | null {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  return Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((part) => [part.type, part.value]));
}

export function fechaHoraMadrid(iso: string | null): string | null {
  if (!iso) return null;
  const parts = partesMadrid(iso);
  if (!parts) return null;
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return `${parts.day}/${parts.month}/${parts.year} ${hour}:${parts.minute}`;
}

/** Home card stamp in Madrid: 08 dic 2026 · 18:53 */
export function fechaActualizado(iso: string | null): string | null {
  if (!iso) return null;
  const parts = partesMadrid(iso);
  if (!parts) return null;
  const month = MESES[Number(parts.month) - 1];
  const hour = parts.hour === "24" ? "00" : parts.hour;
  if (!parts.day || !month || !parts.year || !hour || !parts.minute) return null;
  return `${parts.day} ${month} ${parts.year} · ${hour}:${parts.minute}`;
}

export function madridToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function parseInput(value: string): number | null {
  const parsed = Number(value.replace(",", ".").trim());
  return Number.isFinite(parsed) ? parsed : null;
}
