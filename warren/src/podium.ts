/**
 * Puntos de los informes de Polvorón (sobre 100), a 23/12/2026.
 * Es la nota de cada informe propio; al actualizar un informe, se cambia aquí.
 */
export const PUNTOS_POLVORON: Record<string, number> = {
  MSFT: 86,
  ASML: 84,
  GOOGL: 82,
  INTU: 82,
  NVDA: 80,
  AVGO: 78,
  BKNG: 78,
  ADBE: 78,
  WKL: 78,
  CRM: 78,
  "NOVO.B": 78,
  NOVO: 78,
  UBER: 76,
  ACN: 76,
  AMZN: 76,
  MC: 74,
  SPGI: 72,
  CPRT: 72,
  UNH: 71,
  LULU: 70,
  CMG: 70,
  IDR: 66,
  RACE: 65,
  NKE: 62,
  DUOL: 62,
  ORCL: 62,
};

/** Dominio oficial para el logo (favicon) de cada empresa. */
export const DOMINIO_EMPRESA: Record<string, string> = {
  META: "meta.com",
  MSFT: "microsoft.com",
  GOOGL: "google.com",
  GOOG: "google.com",
  AMZN: "amazon.com",
  NVDA: "nvidia.com",
  ORCL: "oracle.com",
  JD: "jd.com",
  BKNG: "booking.com",
  INTU: "intuit.com",
  ADBE: "adobe.com",
  WKL: "wolterskluwer.com",
  LULU: "lululemon.com",
  MC: "lvmh.com",
  CMG: "chipotle.com",
  "NOVO.B": "novonordisk.com",
  NOVO: "novonordisk.com",
  DUOL: "duolingo.com",
  CSU: "csisoftware.com",
  ZEG: "zegona.com",
  IDR: "indracompany.com",
  CPRT: "copart.com",
  AVGO: "broadcom.com",
  ASML: "asml.com",
  UBER: "uber.com",
  NKE: "nike.com",
  ACN: "accenture.com",
  UNH: "unitedhealthgroup.com",
  CRM: "salesforce.com",
  SPGI: "spglobal.com",
  RACE: "ferrari.com",
};

export function logoEmpresa(ticker: string): string | null {
  const dominio = DOMINIO_EMPRESA[ticker.toUpperCase()];
  return dominio ? "https://www.google.com/s2/favicons?domain=" + dominio + "&sz=128" : null;
}

export type FilaPodium = {
  ticker: string;
  name: string;
  puntos: number;
  cagr3: number | null;
  cagr1: number | null;
  companyTicker: string | null;
};

/** Las 3 empresas con más puntos de Polvorón, de mayor a menor (desempate por ticker). */
export function podiumPolvoron(
  rows: { ticker: string; name: string; cagr3: number | null; cagr1: number | null; company: { ticker: string } | null }[],
): FilaPodium[] {
  return rows
    .map((row) => {
      const puntos = PUNTOS_POLVORON[row.ticker.toUpperCase()];
      return puntos === undefined
        ? null
        : { ticker: row.ticker, name: row.name, puntos, cagr3: row.cagr3, cagr1: row.cagr1, companyTicker: row.company?.ticker ?? null };
    })
    .filter((row): row is FilaPodium => row !== null)
    .sort((a, b) => b.puntos - a.puntos || a.ticker.localeCompare(b.ticker))
    .slice(0, 3);
}
