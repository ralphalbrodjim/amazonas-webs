import { etiquetaOroMixto1a, oroOrden, trackedCompanies, type Listed } from "./detalle-model";
import { cagr3, carteraFuenteTargets, priceReturn, type CarteraFuente } from "./math";
import type { Bundle, RadarItem } from "./types";
import { companyView } from "./view";

export function radarDeListado(rows: RadarItem[], companyId: string | null, ticker: string): RadarItem | null {
  return (companyId ? rows.find((row) => row.company_id === companyId) : undefined) ?? rows.find((row) => row.ticker.toUpperCase() === ticker.toUpperCase()) ?? null;
}

/** Same spot price the Listado uses: stored quote when the company exists, otherwise the radar figure. */
export function precioDeListado(
  bundle: Bundle,
  company: Listed["company"],
  item: RadarItem | null,
  today: string,
): { price: number | null; priceDate: string | null } {
  const view = company ? companyView(bundle, company.id, "warren", today) : null;
  const price = view ? view.price : (typeof item?.price === "number" ? item.price : null);
  return { price, priceDate: view?.priceDate ?? null };
}

export type CifrasListado = Listed & {
  price: number | null;
  priceDate: string | null;
  cagr3: number | null;
  cagr1: number | null;
  mixto1: number | null;
  oro: string | null;
  oroPct: number | null;
};

/** CAGR, Mixto 1A and gold mark with the same targets and price as the Listado. */
export function cifrasDeListado(bundle: Bundle, radar: RadarItem[], today: string, fuente: CarteraFuente): CifrasListado[] {
  return trackedCompanies(bundle.companies, radar).map((row) => {
    const item = radarDeListado(radar, row.company?.id ?? null, row.ticker);
    const picked = carteraFuenteTargets(fuente, item?.target_1a ?? null, item?.target_1a_tikr ?? null, item?.target_3a ?? null, item?.target_3a_tikr ?? null);
    const mixto = carteraFuenteTargets("mixto", item?.target_1a ?? null, item?.target_1a_tikr ?? null, item?.target_3a ?? null, item?.target_3a_tikr ?? null);
    const { price, priceDate } = precioDeListado(bundle, row.company, item, today);
    return {
      ...row,
      price,
      priceDate,
      cagr3: cagr3(picked.target3, price),
      cagr1: priceReturn(picked.target1, price),
      mixto1: mixto.target1,
      oro: etiquetaOroMixto1a(mixto.target1, price),
      oroPct: oroOrden(mixto.target1, price),
    };
  });
}
