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
  /** Objetivo a 1 año de su plantilla/informe; null si no consta comparable. */
  objetivo1: number | null;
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
  objetivo1: number | null = null,
): MuseDato => ({ ticker, estrellas, nota, veredicto, entrada, conservador, base, optimista, moneda, fecha, objetivo1 });

export const MUSE_DATOS: MuseDato[] = [
  D("META", 2, null, "Vigilar", 572, 576, 870, 1081, "$", "2026-12-20", 822.7),
  D("JD", null, null, "Mantener y vigilar", null, 31.5, 56.5, 74.3, "$", "2026-12-20", 30.3),
  D("CSU", 4.5, 84, "Mantener y acumular por fases", 2888.61, 2865, 4376, 5925, "CAD", "2026-12-31", 3488),
  D("GOOGL", 4, 82, "Compra-mantener", 314.86, 224, 483, 525, "$", "2026-12-21", 344.7),
  D("MSFT", 5, 86, "Compra-mantener", 460, 480, 728, 930, "$", "2026-12-21", 489.9),
  D("NVDA", 4, 80, "Compra-mantener", 190.7, 110, 291, 420, "$", "2026-12-21", 176.2),
  D("ORCL", 3, 62, "Mantener-compra pequeña", 177, 85, 216, 320, "$", "2026-12-21", 135.9),
  D("BKNG", 4, 78, "Compra-mantener", 191.84, 168, 282, 310, "$", "2026-12-21", 208.1),
  D("ZEG", 2, null, "Mantener y vigilar", 17.4, 17.17, 24.16, 29.57, "£", "2026-12-21", 16.6),
  D("AMZN", 4, 76, "Compra con tamaño", 321, 300, 422, 540, "$", "2026-12-22", 295.0),
  D("INTU", 4, 82, "Compra", 388, 360, 596, 760, "$", "2026-12-22", 439.3),
  D("AVGO", 4, 78, "Compra con tamaño", 408, 380, 615, 780, "$", "2026-12-31", 303.8),
  D("ASML", 5, 84, "Vigilar", 995, 1350, 1782, 2150, "€", "2026-12-31", 1375.5),
  D("UBER", 4, 76, "Compra con tamaño", 66, 60, 97, 128, "$", "2026-12-23", 55.1),
  D("NKE", 3, 62, "Vigilar", 27, 25, 36, 47, "$", "2026-12-23", 30.3),
  D("ACN", 4, 74, "Compra con tamaño moderado", 192, 245, 336, 395, "$", "2026-12-31", 295.0),
  D("UNH", 3.5, 71, "Compra con tamaño", 273, 350, 484, 590, "$", "2026-12-23", 363.9),
  D("CRM", 4, 78, "Compra", 232, 210, 304, 380, "$", "2026-12-23", 207.4),
  D("ADBE", 4, 78, "Compra con tamaño", 281, 230, 390, 480, "$", "2026-12-23", 274.7),
  D("WKL", 4, 78, "Compra / acumular", 81, 98, 158, 192, "€", "2026-12-23", 131.4),
  D("LULU", 3.5, 70, "Compra con tamaño moderado", 117, 75, 192, 240, "$", "2026-12-23", 156.9),
  D("MC", 4, 74, "Compra por fases", 348, 430, 617, 720, "€", "2026-12-23", 489.6),
  D("CMG", 4, 70, "Esperar precio", 29, 33, 49, 62, "$", "2026-12-23", 36.0),
  D("NOVO.B", 4, 78, "Compra con tamaño", 283, 340, 533, 620, "DKK", "2026-12-23", 450.8),
  D("DUOL", 4, 62, "Esperar", 149, 120, 197, 265, "$", "2026-12-23", 132.1),
  D("SPGI", 4, 72, "Esperar en calidad", 355, 450, 607, 720, "$", "2026-12-23", 496.3),
  D("RACE", 4.5, 65, "Esperar", 188, 310, 423, 515, "€", "2026-12-23", 369.7),
  D("IDR", 3, 66, "Vigilar", 67, 68, 102, 128, "€", "2026-12-23", 84.9),
  D("CPRT", 4, 72, "Vigilar", 27, 34, 48, 60, "$", "2026-12-23", 37.3),
  D("CRWD", 2, 42, "Esperar", 79, 83, 120, 167, "$", "2026-12-31", null),
  D("MAP", 3.5, 68, "Vigilar / acumular si baja", 3.7, 4, 5, 5.9, "€", "2026-12-26", 4.44),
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
  /** Objetivo a 1 año de su plantilla/informe. */
  target1: number | null;
  /** Ritmo anual hasta el base en 3 años. */
  cagr3: number | null;
  /** Objetivo 1a / precio hoy - 1. */
  cagr1: number | null;
  /** Potencial total hasta el base. */
  potencial: number | null;
};

/** CAGR 1a/3a calculados solo desde el objetivo base Muse y el precio de hoy. */
export function museCifras(dato: MuseDato, price: number | null): MuseCifras {
  if (price === null || !(price > 0) || !(dato.base > 0)) {
    return { target3: dato.base, target1: null, cagr3: null, cagr1: null, potencial: null };
  }
  // Objetivo 1a real de su plantilla (precio objetivo promedio del
  // primer año forecast; CSU: objetivo 1A de su informe; JD convertido
  // de RMB y ZEG de EUR). Nada de interpolar desde 2029.
  const cagr3 = (dato.base / price) ** (1 / 3) - 1;
  const target1 = dato.objetivo1;
  return {
    target3: dato.base,
    target1,
    cagr3,
    cagr1: target1 === null ? null : target1 / price - 1,
    potencial: dato.base / price - 1,
  };
}
