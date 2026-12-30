import { earningsOf, etiquetaOroMixto1a, fechaInformeResultados, fechasResultado, oroOrden, resultadoDe, trackedCompanies, ultimoResultadoDe, type Listed, type Resultado } from "./detalle-model";
import { cagr3, carteraFuenteTargets, priceReturn, type CarteraFuente } from "./math";
import { museCifras, museDato, type MuseDato } from "./muse-datos";

/** Fuentes del Listado: las tres de siempre más Muse, que no entra en el Mixto. */
export type ListadoFuente = CarteraFuente | "muse";
import type { Bundle, NewsItem, RadarItem } from "./types";
import { companyView } from "./view";

export function radarDeListado(rows: RadarItem[], companyId: string | null, ticker: string): RadarItem | null {
  return (companyId ? rows.find((row) => row.company_id === companyId) : undefined) ?? rows.find((row) => row.ticker.toUpperCase() === ticker.toUpperCase()) ?? null;
}

/** Last results date already presented, with the same fallbacks as resultadoDeListado. */
export function ultimoResultadoDeListado(
  bundle: Bundle,
  news: NewsItem[],
  company: Listed["company"],
  ticker: string,
  today: string,
): string | null {
  const earned = company ? earningsOf(bundle.earnings, company.id) : null;
  const avisos = news.filter((item) => (item.ticker ?? "").toUpperCase() === ticker.toUpperCase());
  return ultimoResultadoDe({
    today,
    nextDate: earned?.next_date,
    reportDate: fechaInformeResultados(earned),
    pastDates: fechasResultado(avisos),
  });
}

/** Same spot price the Listado uses: stored quote when the company exists, otherwise the radar figure. */
export function precioDeListado(
  bundle: Bundle,
  company: Listed["company"],
  item: RadarItem | null,
  today: string,
): { price: number | null; priceDate: string | null; currency: string | null } {
  const view = company ? companyView(bundle, company.id, "warren", today) : null;
  const price = view ? view.price : (typeof item?.price === "number" ? item.price : null);
  const currency = view?.priceCurrency ?? item?.price_currency ?? company?.currency ?? null;
  return { price, priceDate: view?.priceDate ?? null, currency };
}

/** Next results date with the same stored date, report date and 8-K fallback as the Listado. */
export function resultadoDeListado(
  bundle: Bundle,
  news: NewsItem[],
  company: Listed["company"],
  ticker: string,
  today: string,
): Resultado | null {
  const earned = company ? earningsOf(bundle.earnings, company.id) : null;
  const avisos = news.filter((item) => (item.ticker ?? "").toUpperCase() === ticker.toUpperCase());
  return resultadoDe({
    today,
    nextDate: earned?.next_date,
    reportDate: fechaInformeResultados(earned),
    pastDates: fechasResultado(avisos),
  });
}

export type CifrasListado = Listed & {
  price: number | null;
  priceDate: string | null;
  currency: string | null;
  target1: number | null;
  target3: number | null;
  cagr3: number | null;
  cagr1: number | null;
  mixto1: number | null;
  oro: string | null;
  oroPct: number | null;
  muse: MuseDato | null;
  musePotencial: number | null;
};

/** CAGR, Mixto 1A and gold mark with the same targets and price as the Listado. */
export function cifrasDeListado(bundle: Bundle, radar: RadarItem[], today: string, fuente: ListadoFuente): CifrasListado[] {
  return trackedCompanies(bundle.companies, radar).map((row) => {
    const item = radarDeListado(radar, row.company?.id ?? null, row.ticker);
    const mixto = carteraFuenteTargets("mixto", item?.target_1a ?? null, item?.target_1a_tikr ?? null, item?.target_3a ?? null, item?.target_3a_tikr ?? null);
    const { price, priceDate, currency } = precioDeListado(bundle, row.company, item, today);
    const muse = museDato(row.ticker);
    if (fuente === "muse") {
      // Vista Muse: todo desde los informes de Polvorón, sin Warren ni TIKR.
      const cifras = muse ? museCifras(muse, price) : null;
      return {
        ...row,
        price,
        priceDate,
        currency,
        target1: cifras?.target1 ?? null,
        target3: cifras?.target3 ?? null,
        cagr3: cifras?.cagr3 ?? null,
        cagr1: cifras?.cagr1 ?? null,
        mixto1: mixto.target1,
        oro: etiquetaOroMixto1a(mixto.target1, price),
        oroPct: oroOrden(mixto.target1, price),
        muse,
        musePotencial: cifras?.potencial ?? null,
      };
    }
    const picked = carteraFuenteTargets(fuente, item?.target_1a ?? null, item?.target_1a_tikr ?? null, item?.target_3a ?? null, item?.target_3a_tikr ?? null);
    return {
      ...row,
      price,
      priceDate,
      currency,
      target1: picked.target1,
      target3: picked.target3,
      cagr3: cagr3(picked.target3, price),
      cagr1: priceReturn(picked.target1, price),
      mixto1: mixto.target1,
      oro: etiquetaOroMixto1a(mixto.target1, price),
      oroPct: oroOrden(mixto.target1, price),
      muse,
      musePotencial: muse ? museCifras(muse, price).potencial : null,
    };
  });
}
