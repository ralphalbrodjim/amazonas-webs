export type NewsFilter = "todos" | "filing" | "press" | "x_post";

const RANK: Record<string, number> = { filing: 0, press: 1, x_post: 2, noticia: 3, comentario: 4, idea: 5 };

export function newsDay(item: { published_at?: string | null; published_on: string }): string {
  if (item.published_at) {
    const date = new Date(item.published_at);
    if (Number.isFinite(date.getTime())) {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
    }
  }
  return item.published_on.slice(0, 10);
}

export function newsVisible<T extends { hidden?: boolean | null; active?: boolean | null }>(items: T[]): T[] {
  return items.filter((item) => item.hidden !== true && item.active !== false);
}

export function newsGroups<T extends { published_at?: string | null; published_on: string; kind: string; ticker?: string | null; hidden?: boolean | null; active?: boolean | null }>(
  items: T[],
  ticker: string,
  kind: NewsFilter,
): { day: string; items: T[] }[] {
  const wanted = ticker.trim().toUpperCase();
  const rows = newsVisible(items).filter((item) => {
    if (kind !== "todos" && item.kind !== kind) return false;
    if (wanted && (item.ticker ?? "").toUpperCase() !== wanted) return false;
    return true;
  });
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const day = newsDay(row);
    groups.set(day, [...(groups.get(day) ?? []), row]);
  }
  return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([day, list]) => ({
    day,
    items: list.sort((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9) || (b.published_at ?? b.published_on).localeCompare(a.published_at ?? a.published_on)),
  }));
}


const ECONOMY_TICKERS = new Set([
  "", "ECONOMIA", "ECONOMÍA", "MERCADO", "MERCADOS", "MACRO", "BOLSA",
  "EUROPA", "EEUU", "EE. UU.", "USA", "ESPANA", "ESPAÑA", "MUNDO",
]);

type RevistaNews = {
  published_at?: string | null;
  published_on: string;
  created_at?: string | null;
  kind: string;
  ticker?: string | null;
  hidden?: boolean | null;
  active?: boolean | null;
  meta?: Record<string, unknown> | null;
};

/** Economía general / periódicos: sin ticker de empresa o marcada como macro/mercado. */
export function isEconomyNews(item: RevistaNews): boolean {
  const ticker = (item.ticker ?? "").trim().toUpperCase();
  if (ECONOMY_TICKERS.has(ticker)) return true;
  const meta = item.meta ?? {};
  const tag = String(meta.categoria ?? meta.category ?? meta.tema ?? meta.seccion ?? meta.section ?? "")
    .trim().toLowerCase();
  return ["economia", "economía", "mercado", "mercados", "macro", "bolsa"].includes(tag);
}

export function newsOriginLabel(item: RevistaNews): string {
  if (item.kind === "filing") return "Empresa";
  if (item.kind === "x_post") return "Internet · X";
  return isEconomyNews(item) ? "Periódico / internet" : "Internet";
}

/**
 * Revista de portada: mezcla noticias de empresas con economía de
 * periódicos/internet para que unas no tapen a las otras. La primera
 * sigue siendo la más reciente de todas (manda en el aviso sin leer).
 */
export function revistaNews<T extends RevistaNews>(items: T[], limit = 10, today?: string): T[] {
  const cutoff = today ? new Date(today + "T12:00:00Z").getTime() - 6 * 86400000 : null;
  const sorted = newsVisible(items)
    .filter((item) => item.kind !== "comentario" && item.kind !== "idea")
    .filter((item) => cutoff === null || new Date(newsDay(item) + "T12:00:00Z").getTime() >= cutoff)
    .slice()
    .sort((a, b) =>
      (b.published_at ?? b.published_on).localeCompare(a.published_at ?? a.published_on) ||
      (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  const empresas = sorted.filter((item) => !isEconomyNews(item));
  const economia = sorted.filter((item) => isEconomyNews(item));
  const pools = sorted.length && isEconomyNews(sorted[0]) ? [economia, empresas] : [empresas, economia];
  const out: T[] = [];
  while (out.length < limit && (pools[0].length || pools[1].length)) {
    for (const pool of pools) {
      const next = pool.shift();
      if (next) out.push(next);
      if (out.length >= limit) break;
    }
  }
  return out;
}
