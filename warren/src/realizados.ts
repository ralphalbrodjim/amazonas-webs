export type TipoRealizado = "venta" | "dividendo";

export type Realizado = {
  id: string;
  anio: number;
  trimestre: string;
  empresa: string;
  beneficioEur: number;
  tipo: TipoRealizado;
};

export function tipoDe(empresa: string): TipoRealizado {
  return /div\.\s*$/i.test(empresa.trim()) ? "dividendo" : "venta";
}

export function nombreEmpresa(empresa: string): string {
  return empresa.replace(/\s+div\.\s*$/i, "").trim();
}

export function euroCentimos(value: number): string {
  const cents = Math.round(value * 100);
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const frac = String(abs % 100).padStart(2, "0");
  return (negative ? "-" : "") + whole + "," + frac + " €";
}

export function centimos(rows: Realizado[]): number {
  return rows.reduce((sum, row) => sum + Math.round(row.beneficioEur * 100), 0);
}

/** Share of the grand total, one Spanish decimal: 51,8 %. */
export function pesoTexto(parte: number, total: number): string {
  const base = Math.round(total * 100);
  if (!(base > 0) || !Number.isFinite(parte)) return "—";
  const value = (Math.round(parte * 100) / base) * 100;
  return value.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %";
}

function trimestreNumero(value: string): number {
  const parsed = Number(value.replace(/\D/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function ordenPorFecha(rows: Realizado[]): Realizado[] {
  return rows.slice().sort((a, b) => (b.anio - a.anio) || (trimestreNumero(b.trimestre) - trimestreNumero(a.trimestre)) || a.empresa.localeCompare(b.empresa, "es"));
}

export type AnioRealizado = { anio: number; total: number; trimestres: { trimestre: string; venta: number; dividendo: number }[] };

export function porAnio(rows: Realizado[]): AnioRealizado[] {
  const years = new Map<number, Map<string, { venta: number; dividendo: number }>>();
  for (const row of rows) {
    let quarters = years.get(row.anio);
    if (!quarters) years.set(row.anio, quarters = new Map());
    const current = quarters.get(row.trimestre) ?? { venta: 0, dividendo: 0 };
    current[row.tipo] += row.beneficioEur;
    quarters.set(row.trimestre, current);
  }
  return [...years.keys()].sort((a, b) => a - b).map((anio) => {
    const quarters = years.get(anio) ?? new Map();
    const trimestres = [...quarters.keys()].sort((a, b) => trimestreNumero(a) - trimestreNumero(b)).map((trimestre) => {
      const bag = quarters.get(trimestre) ?? { venta: 0, dividendo: 0 };
      return { trimestre, venta: bag.venta, dividendo: bag.dividendo };
    });
    const total = trimestres.reduce((sum, quarter) => sum + quarter.venta + quarter.dividendo, 0);
    return { anio, total, trimestres };
  });
}

export type EmpresaRealizada = { nombre: string; venta: number; dividendo: number; total: number };

export function porEmpresa(rows: Realizado[]): EmpresaRealizada[] {
  const groups = new Map<string, { venta: number; dividendo: number }>();
  for (const row of rows) {
    const nombre = nombreEmpresa(row.empresa);
    const current = groups.get(nombre) ?? { venta: 0, dividendo: 0 };
    current[row.tipo] += row.beneficioEur;
    groups.set(nombre, current);
  }
  return [...groups.entries()].map(([nombre, bag]) => ({ nombre, venta: bag.venta, dividendo: bag.dividendo, total: bag.venta + bag.dividendo }))
    .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es"));
}

/** Companies for one selected year; null means every year. */
export function porEmpresaDeAnio(rows: Realizado[], anio: number | null): EmpresaRealizada[] {
  return porEmpresa(anio === null ? rows : rows.filter((row) => row.anio === anio));
}

export function sumaTipo(rows: Realizado[], tipo: TipoRealizado): number {
  return centimos(rows.filter((row) => row.tipo === tipo)) / 100;
}

export type ClaveRentabilidad = "ibkrPct" | "sp500Pct" | "nasdaqPct";

export type RentabilidadAnual = {
  year: number;
  ibkrPct: number | null;
  sp500Pct: number | null;
  nasdaqPct: number | null;
  closed: boolean;
};

/** Compound annual growth of percent returns. One closed year is enough. Null when a series has no rate. */
export function cagr(rates: readonly number[]): number | null {
  if (rates.length < 1) return null;
  if (rates.length === 1) return Number.isFinite(rates[0]) ? rates[0] : null;
  let product = 1;
  for (const rate of rates) {
    if (!Number.isFinite(rate)) return null;
    product *= 1 + rate / 100;
  }
  if (product < 0) return null;
  const value = (Math.pow(product, 1 / rates.length) - 1) * 100;
  return Number.isFinite(value) ? value : null;
}

export function tasasCerradas(rows: readonly RentabilidadAnual[], clave: ClaveRentabilidad): number[] {
  return rows
    .filter((row) => row.closed)
    .sort((a, b) => a.year - b.year)
    .map((row) => row[clave])
    .filter((value): value is number => value !== null && Number.isFinite(value));
}

export function cagrDe(rows: readonly RentabilidadAnual[], clave: ClaveRentabilidad): number | null {
  return cagr(tasasCerradas(rows, clave));
}

/** Closed years that actually contribute a return to at least one column. */
export function aniosCerrados(rows: readonly RentabilidadAnual[]): number[] {
  return rows
    .filter((row) => row.closed && [row.ibkrPct, row.sp500Pct, row.nasdaqPct].some((value) => value !== null && Number.isFinite(value)))
    .map((row) => row.year)
    .sort((a, b) => a - b);
}

export function tituloCagr(rows: readonly RentabilidadAnual[]): string {
  const years = aniosCerrados(rows);
  if (years.length === 0) return "CAGR";
  const first = years[0];
  const last = years[years.length - 1];
  return first === last ? "CAGR (" + first + ")" : "CAGR (" + first + "\u2013" + last + ")";
}

export function aniosVisibles(realizados: readonly number[], rentabilidades: readonly number[]): number[] {
  const years = new Set<number>();
  for (const year of [...realizados, ...rentabilidades]) {
    if (Number.isInteger(year)) years.add(year);
  }
  return [...years].sort((a, b) => a - b);
}

/** Realized cash over initial capital, in percent. Null when the capital is missing. */
export function rentabilidadTotal(realizado: number, inversion: number): number | null {
  if (!Number.isFinite(realizado) || !Number.isFinite(inversion) || !(inversion > 0)) return null;
  return (realizado / inversion) * 100;
}

/** One Spanish decimal. Null stays an em dash and is never shown as 0 %. */
export function pctPuntos(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "\u2014";
  const tenths = Math.round(Math.abs(value) * 10);
  const text = Math.floor(tenths / 10).toLocaleString("es-ES") + "," + String(tenths % 10);
  if (tenths === 0) return "0,0 %";
  return (value < 0 ? "-" : "+") + text + " %";
}

export function textoPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "";
  return String(Math.round(value * 10000) / 10000).replace(".", ",");
}

/** Empty means unknown. A lone minus or any other fragment is not a number. */
export function parsePctInput(text: string): { ok: true; value: number | null } | { ok: false } {
  const trimmed = text.trim().replace(/%/g, "").replace(/\s/g, "");
  if (trimmed === "" || trimmed === "\u2014") return { ok: true, value: null };
  const normalized = trimmed.replace(",", ".");
  if (!/^[+-]?\d+(\.\d+)?$/.test(normalized)) return { ok: false };
  const value = Number(normalized);
  return Number.isFinite(value) ? { ok: true, value } : { ok: false };
}
