/** Yearly euros already summed by Mi cartera. Actual is the gain versus cost; each later year is the step from the previous portfolio value. */
export type CarteraYearly = {
  actual: number | null;
  y1: number | null;
  y2: number | null;
  y3: number | null;
  cost: number;
  v0: number;
  v1: number;
  v2: number;
};

export type CarteraBar = {
  label: string;
  euros: number | null;
  ratio: number | null;
  hint?: string;
};

export type CarteraPoint = { label: string; euros: number | null; ratio: number | null };

export type CarteraChartModel = {
  bars: CarteraBar[];
  value: CarteraPoint[];
  pnl: CarteraPoint[];
};

function step(left: number | null, right: number | null): number | null {
  if (left === null || right === null || !Number.isFinite(left) || !Number.isFinite(right)) return null;
  return left + right;
}

function ratio(euros: number | null, base: number): number | null {
  if (euros === null || !Number.isFinite(euros) || !(base > 0)) return null;
  return euros / base;
}

/** Whole euros with a thousands dot and the euro sign: 122.352 €. A signed gain keeps the plus. */
export function euroSigno(value: number | null, signed = false): string {
  if (value === null || !Number.isFinite(value)) return "N/D";
  const rounded = Math.round(value);
  const body = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = rounded < 0 ? "-" : signed && rounded > 0 ? "+" : "";
  return sign + body + " €";
}

export function carteraChart(yearly: CarteraYearly): CarteraChartModel {
  const v3 = step(yearly.v2, yearly.y3);
  const pnl0 = yearly.actual;
  const pnl1 = step(pnl0, yearly.y1);
  const pnl2 = step(pnl1, yearly.y2);
  const pnl3 = step(pnl2, yearly.y3);
  return {
    bars: [
      { label: "Actual", euros: yearly.actual, ratio: ratio(yearly.actual, yearly.cost) },
      { label: "Año 1", euros: yearly.y1, ratio: ratio(yearly.y1, yearly.v0) },
      { label: "Año 2", euros: yearly.y2, ratio: ratio(yearly.y2, yearly.v1), hint: "Año 2 interpolado entre 1A y 3A" },
      { label: "Año 3", euros: yearly.y3, ratio: ratio(yearly.y3, yearly.v2) },
    ],
    value: [
      { label: "Hoy", euros: yearly.v0, ratio: null },
      { label: "Año 1", euros: yearly.v1, ratio: null },
      { label: "Año 2", euros: yearly.v2, ratio: null },
      { label: "Año 3", euros: v3, ratio: null },
    ],
    pnl: [
      { label: "Hoy", euros: pnl0, ratio: ratio(pnl0, yearly.cost) },
      { label: "Año 1", euros: pnl1, ratio: ratio(pnl1, yearly.cost) },
      { label: "Año 2", euros: pnl2, ratio: ratio(pnl2, yearly.cost) },
      { label: "Año 3", euros: pnl3, ratio: ratio(pnl3, yearly.cost) },
    ],
  };
}
