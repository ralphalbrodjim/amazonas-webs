/**
 * Vista Muse del Listado: todos los datos salen de los informes/plantillas de
 * Polvorón (Drive, diciembre de 2026), sin mezclar Warren ni TIKR.
 * Escenarios = precio dic-2029E conservador/base/optimista de cada informe.
 * Entrada = precio de entrada al 15 % anual de cada informe (null si el
 * informe no la publica). El Mixto no usa nada de este módulo.
 */

export type MuseDato = {
  ticker: string;
  estrellas: number | null;
  nota: number | null;
  veredicto: string;
  entrada: number | null;
  conservador: number;
  base: number;
  optimista: number;
  moneda: string;
  fecha: string;
};

const D = (
  ticker: string,
  estrellas: number | null,
  nota: number | null,
  veredicto: string,
  entrada: number | null,
  conservador: number,
  base: number,
  optimista: number,
  moneda: string,
  fecha: string,
): MuseDato => ({ ticker, estrellas, nota, veredicto, entrada, conservador, base, optimista, moneda, fecha });

export const MUSE_DATOS: MuseDato[] = [
  D("META", 2, null, "Vigilar", 572, 576, 870, 1081, "$", "2026-12-20"),
  D("JD", null, null, "Mantener y vigilar", null, 31.5, 56.5, 74.3, "$", "2026-12-20"),
  D("CSU", 2, null, "Mantener y vigilar", null, 2921, 3546, 4172, "CAD", "2026-12-20"),
  D("GOOGL", 4, 82, "Compra-mantener", 314.86, 224, 483, 525, "$", "2026-12-21"),
  D("MSFT", 5, 86, "Compra-mantener", 460, 480, 728, 930, "$", "2026-12-21"),
  D("NVDA", 4, 80, "Compra-mantener", 190.7, 110, 291, 420, "$", "2026-12-21"),
  D("ORCL", 3, 62, "Mantener-compra pequeña", 177, 85, 216, 320, "$", "2026-12-21"),
  D("BKNG", 4, 78, "Compra-mantener", 191.84, 168, 282, 310, "$", "2026-12-21"),
  D("ZEG", 2, null, "Mantener y vigilar", 17.4, 17.17, 24.16, 29.57, "£", "2026-12-21"),
  D("AMZN", 4, 76, "Compra con tamaño", 321, 300, 422, 540, "$", "2026-12-22"),
  D("INTU", 4, 82, "Compra", 388, 360, 596, 760, "$", "2026-12-22"),
  D("AVGO", 4, 78, "Compra con tamaño", 408, 380, 615, 780, "$", "2026-12-22"),
  D("ASML", 5, 84, "Vigilar", 995, 1350, 1781, 2150, "€", "2026-12-22"),
  D("UBER", 4, 76, "Compra con tamaño", 66, 60, 97, 128, "$", "2026-12-23"),
  D("NKE", 3, 62, "Vigilar", 27, 25, 36, 47, "$", "2026-12-23"),
  D("ACN", 4, 76, "Compra con tamaño moderado", 192, 245, 337, 395, "$", "2026-12-23"),
  D("UNH", 3.5, 71, "Compra con tamaño", 273, 350, 484, 590, "$", "2026-12-23"),
  D("CRM", 4, 78, "Compra", 232, 210, 304, 380, "$", "2026-12-23"),
  D("ADBE", 4, 78, "Compra con tamaño", 281, 230, 390, 480, "$", "2026-12-23"),
  D("WKL", 4, 78, "Compra / acumular", 81, 98, 158, 192, "€", "2026-12-23"),
  D("LULU", 3.5, 70, "Compra con tamaño moderado", 117, 75, 192, 240, "$", "2026-12-23"),
  D("MC", 4, 74, "Compra por fases", 348, 430, 617, 720, "€", "2026-12-23"),
  D("CMG", 4, 70, "Esperar precio", 29, 33, 49, 62, "$", "2026-12-23"),
  D("NOVO.B", 4, 78, "Compra con tamaño", 283, 340, 533, 620, "DKK", "2026-12-23"),
  D("DUOL", 4, 62, "Esperar", 149, 120, 197, 265, "$", "2026-12-23"),
  D("SPGI", 4, 72, "Esperar en calidad", 355, 450, 607, 720, "$", "2026-12-23"),
  D("RACE", 4.5, 65, "Esperar", 188, 310, 423, 515, "€", "2026-12-23"),
  D("IDR", 3, 66, "Vigilar", 67, 68, 102, 128, "€", "2026-12-23"),
  D("CPRT", 4, 72, "Vigilar", 27, 34, 48, 60, "$", "2026-12-23"),
  D("MAP", 3.5, 68, "Vigilar / acumular si baja", 3.7, 4, 5, 5.9, "€", "2026-12-26"),
];

const ALIAS: Record<string, string> = {
  GOOG: "GOOGL",
  FB: "META",
  NOVO: "NOVO.B",
  "NOVO-B": "NOVO.B",
  MAPFRE: "MAP",
};

export function museDato(ticker: string): MuseDato | null {
  const key = ticker.trim().toUpperCase();
  const wanted = ALIAS[key] ?? key;
  return MUSE_DATOS.find((row) => row.ticker === wanted) ?? null;
}

export type MuseCifras = {
  /** Objetivo base dic-2029E del informe. */
  target3: number;
  /** Objetivo a 1 año interpolado geométricamente hasta el base. */
  target1: number | null;
  /** Ritmo anual hasta el base en 3 años. */
  cagr3: number | null;
  /** Ritmo anual implícito el primer año hasta el base (interpolado). */
  cagr1: number | null;
  /** Potencial total hasta el base. */
  potencial: number | null;
};

/** CAGR 1a/3a calculados solo desde el objetivo base Muse y el precio de hoy. */
export function museCifras(dato: MuseDato, price: number | null): MuseCifras {
  if (price === null || !(price > 0) || !(dato.base > 0)) {
    return { target3: dato.base, target1: null, cagr3: null, cagr1: null, potencial: null };
  }
  // Sin objetivo 1a propio en el informe: el 1a se interpola
  // geométricamente desde el base dic-2029, así que CAGR 1a
  // (objetivo 1a / precio - 1) y CAGR 3a ((base / precio)^(1/3) - 1)
  // salen iguales por construcción, como Alphabet +19,64 % / +19,64 %.
  const cagr3 = (dato.base / price) ** (1 / 3) - 1;
  const target1 = price * (1 + cagr3);
  return {
    target3: dato.base,
    target1,
    cagr3,
    cagr1: target1 / price - 1,
    potencial: dato.base / price - 1,
  };
}
