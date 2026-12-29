export const CAPITAL_BASE_EUR = 95000;

function mixto(warren: number | null, tikr: number | null): number | null {
  if (warren === null || tikr === null || !(warren > 0) || !(tikr > 0)) return null;
  return (warren + tikr) / 2;
}

function yearTwoStored(target1: number | null, target3: number | null): number | null {
  if (target1 !== null && target3 !== null && target1 > 0 && target3 > 0) return Math.sqrt(target1 * target3);
  return null;
}

/** Out-of-pocket capital. A missing or invalid setting stays at 95.000 €. */
export function capitalConfigurado(value: unknown): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : CAPITAL_BASE_EUR;
}

/** Registered cost of the positions. The 95.000 € base is only the fallback. */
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

export function fechaMasAnos(iso: string, years: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]) + years, Number(match[2]) - 1, Number(match[3])));
  return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0") + "-" + String(date.getUTCDate()).padStart(2, "0");
}

export type Horizontes = { v1: number | null; v2: number | null; v3: number | null };

export type FotoObjetivo = {
  as_of: string;
  capital_aportado: number;
  valor_actual: number | null;
  mixto_1y: number | null;
  mixto_2y: number | null;
  mixto_3y: number | null;
  mixto_1y_on: string | null;
  mixto_2y_on: string | null;
  mixto_3y_on: string | null;
  tikr_1y: number | null;
  tikr_2y: number | null;
  tikr_3y: number | null;
  tikr_1y_on: string | null;
  tikr_2y_on: string | null;
  tikr_3y_on: string | null;
  warren_1y: number | null;
  warren_2y: number | null;
  warren_3y: number | null;
  warren_1y_on: string | null;
  warren_2y_on: string | null;
  warren_3y_on: string | null;
};

function fechasDe(asOf: string, row: Horizontes): [string | null, string | null, string | null] {
  return [row.v1 === null ? null : fechaMasAnos(asOf, 1), row.v2 === null ? null : fechaMasAnos(asOf, 2), row.v3 === null ? null : fechaMasAnos(asOf, 3)];
}

/** One history row. Target dates are counted from this snapshot's day. */
export function construirFoto(asOf: string, capital: number, valor: number | null, mixto: Horizontes, tikr: Horizontes, warren: Horizontes): FotoObjetivo {
  const [m1, m2, m3] = fechasDe(asOf, mixto);
  const [t1, t2, t3] = fechasDe(asOf, tikr);
  const [w1, w2, w3] = fechasDe(asOf, warren);
  return {
    as_of: asOf.slice(0, 10),
    capital_aportado: capital,
    valor_actual: valor,
    mixto_1y: mixto.v1, mixto_2y: mixto.v2, mixto_3y: mixto.v3,
    mixto_1y_on: m1, mixto_2y_on: m2, mixto_3y_on: m3,
    tikr_1y: tikr.v1, tikr_2y: tikr.v2, tikr_3y: tikr.v3,
    tikr_1y_on: t1, tikr_2y_on: t2, tikr_3y_on: t3,
    warren_1y: warren.v1, warren_2y: warren.v2, warren_3y: warren.v3,
    warren_1y_on: w1, warren_2y_on: w2, warren_3y_on: w3,
  };
}

/**
 * Cash that can be compared across days.
 * Missing or non-positive figures are ignored.
 * Before capital tracking was normalized, 2026-12-05 stored the portfolio NAV
 * (113648.95) in capital_aportado. A figure with cents at or above 100.000 €
 * is that legacy NAV, not a deposit, and must not move the objective path.
 */
function capitalAportadoComparable(capital: number | null | undefined): number | null {
  if (typeof capital !== "number" || !Number.isFinite(capital) || !(capital > 0)) return null;
  const cents = Math.abs(capital - Math.round(capital));
  if (cents > 0.001 && capital >= 100_000) return null;
  return capital;
}

/** Anchor close plus net cash added since that day. The deposit itself is not a gain. */
function valorAnclaConAportacion(valorAncla: number, capitalAncla: number | null | undefined, capitalActual: number | null | undefined): number {
  const desde = capitalAportadoComparable(capitalAncla);
  const hasta = capitalAportadoComparable(capitalActual);
  if (desde === null || hasta === null) return valorAncla;
  return valorAncla + (hasta - desde);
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

/** Total gain the 3-year target implies from the point zero: (objetivo 3 años / punto cero) − 1. */
export function pctTotalObjetivo(valorInicio: number | null, objetivo3: number | null): number | null {
  if (valorInicio === null || objetivo3 === null || !(valorInicio > 0) || !Number.isFinite(objetivo3)) return null;
  return objetivo3 / valorInicio - 1;
}

/**
 * Money to earn from the point zero to reach a tranche budget (e.g. Año 1),
 * in euros and as a percentage of the point zero. Same base as the 3-year
 * total, so the summary cards read consistently. Negative when the tranche
 * budget sits below the point zero (Warren Año 1).
 */
export function gananciaObjetivo(valorInicio: number | null, objetivo: number | null): { euros: number | null; pct: number | null } {
  if (valorInicio === null || objetivo === null || !(valorInicio > 0) || !Number.isFinite(objetivo)) return { euros: null, pct: null };
  return { euros: objetivo - valorInicio, pct: objetivo / valorInicio - 1 };
}

/** (valor actual / objetivo hoy) − 1. Missing when the plan has no positive value. */
export function desvioObjetivo(actual: number | null, objetivoHoy: number | null): number | null {
  if (actual === null || objetivoHoy === null || !(objetivoHoy > 0) || !Number.isFinite(actual)) return null;
  return actual / objetivoHoy - 1;
}

const OBJETIVOS: (keyof FotoObjetivo)[] = [
  "mixto_1y", "mixto_2y", "mixto_3y",
  "tikr_1y", "tikr_2y", "tikr_3y",
  "warren_1y", "warren_2y", "warren_3y",
];

function mismoImporte(left: number | null, right: number | null): boolean {
  if (left === null || right === null) return left === right;
  return Math.round(left * 100) === Math.round(right * 100);
}

/** True when every method's 1, 2 and 3 year euro targets match. */
export function objetivosIguales(left: FotoObjetivo, right: FotoObjetivo): boolean {
  return OBJETIVOS.every((key) => mismoImporte(left[key] as number | null, right[key] as number | null));
}

/** Baseline, each later row whose targets differ from the last shown row, and the newest row. */
export function filasParaHistorico(rows: FotoObjetivo[]): FotoObjetivo[] {
  const ordered = rows.slice().sort((a, b) => a.as_of < b.as_of ? -1 : a.as_of > b.as_of ? 1 : 0);
  if (ordered.length <= 1) return ordered;
  const kept: FotoObjetivo[] = [ordered[0]];
  for (let index = 1; index < ordered.length - 1; index += 1) {
    if (!objetivosIguales(ordered[index], kept[kept.length - 1])) kept.push(ordered[index]);
  }
  const newest = ordered[ordered.length - 1];
  if (kept[kept.length - 1].as_of !== newest.as_of) kept.push(newest);
  return kept;
}

/**
 * Deviation of one stored day, with exactly the Dashboard calculation:
 * the fixed point zero (2026-12-23 · 144.641 €) walking to that day's
 * year 1, 2 and 3 totals dated from the point zero, never from the first
 * saved row or from the row's own day. Anchoring to the first saved row
 * (2026-12-05 · 123.082 €) put 2026-12-22 at +15,9 % while the Dashboard
 * had it in line at 0,0 %. Before the point zero the plan value is the
 * point zero itself, so those rows read as distance to the point zero.
 * Only net cash added or withdrawn since then adjusts the start, so a
 * deposit is not part of the deviation.
 */
export function desvioDeFila(row: FotoObjetivo, metodo: "mixto" | "tikr" | "warren"): number | null {
  const total = (year: 1 | 2 | 3): number | null => {
    const value = row[metodo + "_" + year + "y" as keyof FotoObjetivo];
    return typeof value === "number" && value > 0 ? value : null;
  };
  const totales = { v1: total(1), v2: total(2), v3: total(3) };
  if (totales.v1 === null && totales.v2 === null && totales.v3 === null) return null;
  return variacionRespectoObjetivo(row.valor_actual, arranqueObjetivo(row.capital_aportado), row.as_of, totales).desvio;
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

export type VariacionObjetivo = {
  desvio: number | null;
  euros: number | null;
  objetivoHoy: number | null;
};

/**
 * Fixed point zero of the 3-year plan, set on 2026-12-23 at that day's
 * portfolio value. It does not move: "Objetivo hoy" is always measured from
 * this start towards the year 1, 2 and 3 tranches (2027, 2028 and 2029),
 * never re-anchored to the previous close, which would put every method
 * back in line every morning. Only net cash added or withdrawn since then
 * adjusts the start value, so a deposit is not counted as a gain.
 */
export const PUNTO_CERO_OBJETIVO = { fecha: "2026-12-23", valor: 144641, capital: 95000 } as const;

export function arranqueObjetivo(capitalHoy?: number | null): { fecha: string; valor: number } {
  return {
    fecha: PUNTO_CERO_OBJETIVO.fecha,
    valor: valorAnclaConAportacion(PUNTO_CERO_OBJETIVO.valor, PUNTO_CERO_OBJETIVO.capital, capitalHoy),
  };
}

/**
 * Variation versus the plan for one source.
 * Same knots as the objective screen: year 1, 2 and 3 totals dated from the fixed point zero,
 * then desvioObjetivo(actual, objetivoEnFecha(...)). Euros are actual − objetivo hoy.
 */
export function variacionRespectoObjetivo(
  actual: number | null,
  inicio: { fecha: string; valor: number },
  today: string,
  totales: { v1: number | null; v2: number | null; v3: number | null },
): VariacionObjetivo {
  const knots = [totales.v1, totales.v2, totales.v3]
    .map((value, index) => value === null ? null : { iso: fechaMasAnos(inicio.fecha, index + 1), value })
    .filter((point): point is { iso: string; value: number } => point !== null);
  const objetivoHoy = actual === null ? null : objetivoEnFecha(inicio.fecha, inicio.valor, today, knots);
  const desvio = desvioObjetivo(actual, objetivoHoy);
  const euros = actual !== null && objetivoHoy !== null ? actual - objetivoHoy : null;
  return { desvio, euros, objetivoHoy };
}

export type TramoObjetivo = {
  kind: "inicio" | "hoy" | "ano";
  label: string;
  iso: string;
  value: number | null;
};

/**
 * The dated tranches behind "Objetivo hoy" for one method.
 * The plan starts at the fixed point zero (`inicio`, 2026-12-23) and walks
 * in a straight line to the 1, 2 and 3 year totals, dated from that start.
 * On the point-zero day "Objetivo hoy" is the point zero itself for every
 * method; from then on each method adds its own daily drift towards its
 * year-1 tranche and the deviation accumulates instead of resetting.
 */
export function tramosObjetivo(
  inicio: { fecha: string; valor: number },
  today: string,
  totales: { v1: number | null; v2: number | null; v3: number | null },
): TramoObjetivo[] {
  const knots = [totales.v1, totales.v2, totales.v3]
    .map((value, index) => value === null ? null : { iso: fechaMasAnos(inicio.fecha, index + 1), value })
    .filter((point): point is { iso: string; value: number } => point !== null);
  return [
    { kind: "inicio", label: "Punto cero", iso: inicio.fecha.slice(0, 10), value: inicio.valor },
    { kind: "hoy", label: "Objetivo hoy", iso: today.slice(0, 10), value: knots.length === 0 ? null : objetivoEnFecha(inicio.fecha, inicio.valor, today, knots) },
    ...[totales.v1, totales.v2, totales.v3].map((value, index): TramoObjetivo => ({
      kind: "ano",
      label: "Año " + (index + 1),
      iso: fechaMasAnos(inicio.fecha, index + 1),
      value,
    })),
  ];
}

/**
 * Patrimonio: objetivo de cada mes = bolsa (plan mixto) + ahorro aportado.
 * Ahorro de Alberto desde enero de 2027: 700 € al mes, más 4.000 € extra
 * en marzo y 1.500 € extra en julio y en diciembre (15.400 € al año).
 * El ahorro se suma tal cual, sin revalorizarlo: es dinero nuevo que entra,
 * no rentabilidad de la bolsa.
 */
export const AHORRO_PATRIMONIO = {
  desde: "2027-01",
  mensual: 700,
  extraMarzo: 4000,
  extraJulio: 1500,
  extraDiciembre: 1500,
} as const;

/** Aportación de un mes concreto (1-12): 700 € y el extra si toca. */
export function aportacionPatrimonioMes(mes: number): number {
  const extra = mes === 3 ? AHORRO_PATRIMONIO.extraMarzo
    : mes === 7 ? AHORRO_PATRIMONIO.extraJulio
    : mes === 12 ? AHORRO_PATRIMONIO.extraDiciembre
    : 0;
  return AHORRO_PATRIMONIO.mensual + extra;
}

/** Ahorro acumulado desde enero de 2027 hasta ese mes incluido. Antes, 0. */
export function ahorroPatrimonioAcumulado(iso: string): number {
  const match = /^(\d{4})-(\d{2})/.exec(iso);
  if (!match) return 0;
  const [desdeAno, desdeMes] = AHORRO_PATRIMONIO.desde.split("-").map(Number);
  let ano = desdeAno;
  let mes = desdeMes;
  const hastaAno = Number(match[1]);
  const hastaMes = Number(match[2]);
  let total = 0;
  while (ano < hastaAno || (ano === hastaAno && mes <= hastaMes)) {
    total += aportacionPatrimonioMes(mes);
    mes += 1;
    if (mes > 12) { mes = 1; ano += 1; }
  }
  return total;
}

export type MesPatrimonio = {
  iso: string;
  aportacion: number;
  ahorroAcumulado: number;
  bolsaMixta: number | null;
  objetivo: number | null;
  /** Realidad que Alberto irá dictando mes a mes; hasta entonces, sin real. */
  realBolsa: number | null;
  /** Aportación real del mes: en cero hasta que Alberto la diga. */
  aportacionReal: number;
  /** Aportaciones reales acumuladas hasta este mes incluido. */
  aportacionRealAcumulada: number;
  /** Líquido total que suma al real: banco + IBKR (6.000 € al cierre de dic 2026). */
  liquido: number;
  /** Líquido en el banco que suma al real. */
  liquidoBanco: number;
  /** Efectivo en IBKR que suma al real. */
  liquidoIbkr: number;
  /** Líquido teórico que suma al teórico (6.000 € cada mes). */
  liquidoTeorico: number;
  /** Patrimonio real = real bolsa + líquido + aportaciones reales acumuladas; null sin real. */
  patrimonioReal: number | null;
  /** Variación real del mes: en cero hasta que Alberto la diga. */
  variacion: number;
  /** Patrimonio real menos patrimonio teórico; null hasta que haya ambos. */
  diferencia: number | null;
  /** Esa diferencia en % sobre el patrimonio teórico. */
  diferenciaPct: number | null;
};

/**
 * Realidad de 2027, mes a mes ("2027-01", "2027-02", ...). Alberto la irá
 * diciendo y se mete aquí; los meses que no estén van con real sin poner,
 * aportaciones en cero y variaciones en cero.
 */
/**
 * Líquido real de Alberto, separado en banco e IBKR: arriba suma como un
 * solo líquido. Reparto dictado por Alberto el 2026-12-29: banco 6.000 €
 * e IBKR 200 €, total 6.200 €.
 */
export const LIQUIDO_BANCO = 6000;
export const LIQUIDO_IBKR = 200;
export const LIQUIDO_PATRIMONIO = LIQUIDO_BANCO + LIQUIDO_IBKR;

/** Teórico de diciembre de 2026, como lo dictó Alberto: bolsa 146.000 €. */
export const BOLSA_TEORICA_DIC_2026 = 146000;

/** Líquido teórico: 6.000 €, suma al patrimonio teórico de cada mes. */
export const LIQUIDO_TEORICO_PATRIMONIO = 6000;

/** Patrimonio teórico de dic 2026: bolsa 146.000 € + líquido 6.000 €. */
export const TEORICO_DIC_2026 = BOLSA_TEORICA_DIC_2026 + LIQUIDO_TEORICO_PATRIMONIO;

export const REALIDAD_PATRIMONIO_2027: Record<string, { realBolsa: number | null; aportacionReal: number; variacion: number }> = {};

/**
 * Objetivo de patrimonio mes a mes, solo 2027 (enero a diciembre), como
 * pidió Alberto: nada de 2028/2029 en esta tabla. El día 23 de cada mes
 * para casar con el punto cero (23/12/2026) y con el tramo Año 1 del
 * plan mixto (23/12/2027). La realidad de cada mes sale de
 * REALIDAD_PATRIMONIO_2027; sin dato, real sin poner y aportaciones y
 * variaciones en cero.
 */
export function objetivoPatrimonioMensual(
  inicio: { fecha: string; valor: number },
  totalesMixto: { v1: number | null; v2: number | null; v3: number | null },
  meses = 12,
): MesPatrimonio[] {
  const knots = [totalesMixto.v1, totalesMixto.v2, totalesMixto.v3]
    .map((value, index) => value === null ? null : { iso: fechaMasAnos(inicio.fecha, index + 1), value })
    .filter((point): point is { iso: string; value: number } => point !== null);
  const [desdeAno, desdeMes] = AHORRO_PATRIMONIO.desde.split("-").map(Number);
  const rows: MesPatrimonio[] = [];
  let aportacionRealAcumulada = 0;
  for (let i = 0; i < meses; i += 1) {
    const mesIndex = desdeMes - 1 + i;
    const ano = desdeAno + Math.floor(mesIndex / 12);
    const mes = (mesIndex % 12) + 1;
    const iso = ano + "-" + String(mes).padStart(2, "0") + "-23";
    const bolsaMixta = knots.length === 0 ? null : objetivoEnFecha(inicio.fecha, inicio.valor, iso, knots);
    const ahorroAcumulado = ahorroPatrimonioAcumulado(iso);
    const realidad = REALIDAD_PATRIMONIO_2027[iso.slice(0, 7)];
    const liquidoTeorico = LIQUIDO_TEORICO_PATRIMONIO;
    const objetivo = bolsaMixta === null ? null : bolsaMixta + ahorroAcumulado + liquidoTeorico;
    const realBolsa = realidad?.realBolsa ?? null;
    aportacionRealAcumulada += realidad?.aportacionReal ?? 0;
    const patrimonioReal = realBolsa === null ? null : realBolsa + LIQUIDO_PATRIMONIO + aportacionRealAcumulada;
    const diferencia = patrimonioReal === null || objetivo === null ? null : patrimonioReal - objetivo;
    rows.push({
      iso,
      aportacion: aportacionPatrimonioMes(mes),
      ahorroAcumulado,
      bolsaMixta,
      objetivo,
      realBolsa,
      aportacionReal: realidad?.aportacionReal ?? 0,
      aportacionRealAcumulada,
      liquido: LIQUIDO_PATRIMONIO,
      liquidoBanco: LIQUIDO_BANCO,
      liquidoIbkr: LIQUIDO_IBKR,
      liquidoTeorico,
      patrimonioReal,
      variacion: realidad?.variacion ?? 0,
      diferencia,
      diferenciaPct: diferencia === null || objetivo === null || objetivo === 0 ? null : (diferencia / objetivo) * 100,
    });
  }
  return rows;
}

export type ObjetivoPatrimonioHoy = {
  iso: string;
  objetivo: number;
  desdeIso: string;
  hastaIso: string;
  /** 0 en el hito anterior, 1 en el siguiente. */
  fraccion: number;
};

/**
 * Objetivo teórico de hoy, prorrateado por días: interpolación lineal entre
 * el hito anterior y el siguiente. Los hitos son el punto cero
 * (23/12/2026) y el día 23 de cada mes de 2027, los mismos de la tabla,
 * así que el ahorro del mes también entra poco a poco, día a día, en vez
 * de contar entero desde el día 1. Antes del punto cero se queda en la
 * partida y después del último hito, en el objetivo de dic 2027.
 */
export function objetivoPatrimonioProrrateado(
  inicio: { fecha: string; valor: number },
  meses: MesPatrimonio[],
  today: string,
): ObjetivoPatrimonioHoy | null {
  const stamp = (iso: string) => Date.parse(iso.slice(0, 10) + "T00:00:00Z");
  const puntos = [
    { iso: inicio.fecha.slice(0, 10), objetivo: (inicio.valor + LIQUIDO_TEORICO_PATRIMONIO) as number | null },
    ...meses.map((mes) => ({ iso: mes.iso, objetivo: mes.objetivo })),
  ].sort((a, b) => stamp(a.iso) - stamp(b.iso));
  const hoy = stamp(today);
  if (!Number.isFinite(hoy) || puntos.length === 0) return null;
  const primero = puntos[0];
  const ultimo = puntos[puntos.length - 1];
  if (primero.objetivo === null || ultimo.objetivo === null) return null;
  if (hoy <= stamp(primero.iso)) {
    return { iso: today.slice(0, 10), objetivo: primero.objetivo, desdeIso: primero.iso, hastaIso: primero.iso, fraccion: 0 };
  }
  if (hoy >= stamp(ultimo.iso)) {
    return { iso: today.slice(0, 10), objetivo: ultimo.objetivo, desdeIso: ultimo.iso, hastaIso: ultimo.iso, fraccion: 1 };
  }
  for (let i = 1; i < puntos.length; i += 1) {
    const desde = puntos[i - 1];
    const hasta = puntos[i];
    if (hoy <= stamp(hasta.iso)) {
      if (desde.objetivo === null || hasta.objetivo === null) return null;
      const span = stamp(hasta.iso) - stamp(desde.iso);
      const fraccion = span <= 0 ? 1 : (hoy - stamp(desde.iso)) / span;
      return {
        iso: today.slice(0, 10),
        objetivo: desde.objetivo + (hasta.objetivo - desde.objetivo) * fraccion,
        desdeIso: desde.iso,
        hastaIso: hasta.iso,
        fraccion,
      };
    }
  }
  return null;
}

export type VariacionPatrimonioHoy = {
  /** Patrimonio real de hoy: bolsa actual + líquido real. */
  realHoy: number | null;
  /** Objetivo teórico de hoy, prorrateado por días. */
  prorataHoy: ObjetivoPatrimonioHoy | null;
  /** Real menos prorata, en euros; positivo = por delante. */
  variacionHoy: number | null;
  /** Esa variación en % sobre la prorata (puntos porcentuales). */
  variacionHoyPct: number | null;
};

/**
 * Variación del patrimonio de hoy frente al objetivo prorrateado: la misma
 * cifra que muestra la banda «Variación hoy» de Patrimonio y el % pequeñito
 * junto a la casita en la tarjeta principal. Una sola fórmula para que
 * ambas superficies digan siempre lo mismo.
 */
export function variacionPatrimonioHoy(
  actual: number | null,
  inicio: { fecha: string; valor: number },
  meses: MesPatrimonio[],
  today: string,
): VariacionPatrimonioHoy {
  const realHoy = actual === null ? null : actual + LIQUIDO_PATRIMONIO;
  const prorataHoy = objetivoPatrimonioProrrateado(inicio, meses, today);
  const variacionHoy = realHoy === null || prorataHoy === null ? null : realHoy - prorataHoy.objetivo;
  const variacionHoyPct = variacionHoy === null || prorataHoy === null || prorataHoy.objetivo === 0
    ? null
    : (variacionHoy / prorataHoy.objetivo) * 100;
  return { realHoy, prorataHoy, variacionHoy, variacionHoyPct };
}
