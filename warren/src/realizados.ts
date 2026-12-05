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

export function sumaTipo(rows: Realizado[], tipo: TipoRealizado): number {
  return centimos(rows.filter((row) => row.tipo === tipo)) / 100;
}
