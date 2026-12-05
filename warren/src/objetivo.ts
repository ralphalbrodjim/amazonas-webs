export const CAPITAL_BASE_EUR = 85000;

function mixto(warren: number | null, tikr: number | null): number | null {
  if (warren === null || tikr === null || !(warren > 0) || !(tikr > 0)) return null;
  return (warren + tikr) / 2;
}

function yearTwoStored(target1: number | null, target3: number | null): number | null {
  if (target1 !== null && target3 !== null && target1 > 0 && target3 > 0) return Math.sqrt(target1 * target3);
  return null;
}

/** Registered cost of the positions. The 85.000 € base is only the fallback. */
export function capitalRegistrado(costs: (number | null)[]): number {
  let sum = 0;
  let any = false;
  for (const cost of costs) {
    if (cost !== null && Number.isFinite(cost) && cost > 0) {
      sum += cost;
      any = true;
    }
  }
  return any ? sum : CAPITAL_BASE_EUR;
}

/** Where the plan says the portfolio should be on `today`, starting from today's value on the update date. */
export function objetivoEnFecha(startIso: string, startValue: number, today: string, points: { iso: string; value: number }[]): number {
  const stamp = (iso: string) => Date.parse(iso.slice(0, 10) + "T00:00:00Z");
  const knots = [{ t: stamp(startIso), v: startValue }, ...points.map((point) => ({ t: stamp(point.iso), v: point.value }))]
    .filter((point) => Number.isFinite(point.t) && Number.isFinite(point.v))
    .sort((a, b) => a.t - b.t);
  if (knots.length === 0) return startValue;
  const now = stamp(today);
  if (!Number.isFinite(now) || now <= knots[0].t) return knots[0].v;
  for (let index = 1; index < knots.length; index += 1) {
    if (now <= knots[index].t) {
      const span = knots[index].t - knots[index - 1].t;
      if (span <= 0) return knots[index].v;
      const fraction = (now - knots[index - 1].t) / span;
      return knots[index - 1].v + (knots[index].v - knots[index - 1].v) * fraction;
    }
  }
  return knots[knots.length - 1].v;
}

/** Gain versus money put in. The contribution itself is not a return. */
export function rentabilidadSobreCapital(valorHoy: number | null, capital: number): number | null {
  if (valorHoy === null || !(capital > 0)) return null;
  return (valorHoy - capital) / capital;
}

export function pctDelObjetivo(valorHoy: number | null, objetivo: number | null): number | null {
  if (valorHoy === null || objetivo === null || !(objetivo > 0)) return null;
  return valorHoy / objetivo;
}

export type PosicionObjetivo = {
  ahora: number | null;
  warren1: number | null;
  tikr1: number | null;
  warren3: number | null;
  tikr3: number | null;
};

export type FuenteId = "warren" | "tikr" | "mixto";

function precio(row: PosicionObjetivo, fuente: FuenteId, year: 1 | 2 | 3): number | null {
  const y1 = fuente === "warren" ? row.warren1 : fuente === "tikr" ? row.tikr1 : mixto(row.warren1, row.tikr1);
  const y3 = fuente === "warren" ? row.warren3 : fuente === "tikr" ? row.tikr3 : mixto(row.warren3, row.tikr3);
  if (year === 1) return y1 !== null && y1 > 0 ? y1 : null;
  if (year === 3) return y3 !== null && y3 > 0 ? y3 : null;
  return yearTwoStored(y1, y3);
}

/** Growth of the valued positions. A missing target stays out of both sums. */
export function crecimientoFuente(rows: PosicionObjetivo[], fuente: FuenteId, year: 1 | 2 | 3): { ratio: number | null; usados: number; pendientes: number } {
  let ahora = 0;
  let futuro = 0;
  let usados = 0;
  let pendientes = 0;
  for (const row of rows) {
    const future = precio(row, fuente, year);
    if (row.ahora === null || !(row.ahora > 0) || future === null) {
      pendientes += 1;
      continue;
    }
    ahora += row.ahora;
    futuro += future;
    usados += 1;
  }
  if (!(ahora > 0) || !(futuro > 0)) return { ratio: null, usados, pendientes };
  return { ratio: futuro / ahora, usados, pendientes };
}

/** Target euros for the contributed capital, using the portfolio's real growth ratio. */
export function objetivoCapital(ratio: number | null, capital: number): number | null {
  if (ratio === null || !(ratio > 0) || !(capital > 0)) return null;
  return capital * ratio;
}

export function valorEnPrecio(shares: number | null, price: number | null, currency: string, unitsPerEur: number | null): number | null {
  if (shares === null || price === null) return null;
  const amount = shares * price;
  if (currency === "EUR") return amount;
  if (unitsPerEur === null || !(unitsPerEur > 0)) return null;
  return amount / unitsPerEur;
}
