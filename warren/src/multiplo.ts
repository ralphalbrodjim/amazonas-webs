export type Multiplo = {
  tipo: string;
  valor: number;
  implicito: boolean;
  interpolado: boolean;
};

export type MultiplosFuente = { y1: Multiplo | null; y2: Multiplo | null; y3: Multiplo | null };

export type MultiploInput = {
  base: string | null;
  today: string;
  warren1: number | null;
  tikr1: number | null;
  warren3: number | null;
  tikr3: number | null;
  y2warren: number | null;
  y2tikr: number | null;
  reportJson: unknown;
  listingCurrency?: string | null;
  warrenEstimates: { horizon_years: number; note?: string | null; per?: number | null; ev_fcf?: number | null; ev_ebitda?: number | null; ev_ebit?: number | null; bpa?: number | null }[];
  tikrYears: { period_end?: string | null; fiscal_label?: string | null; bpa: number | null; currency?: string | null; note?: string | null; kind?: string | null }[];
};

function finite(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function plusYears(iso: string, years: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]) + years, Number(match[2]) - 1, Number(match[3])));
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return date.getUTCFullYear() + "-" + month + "-" + day;
}

function dayDistance(left: string, right: string): number | null {
  const a = Date.parse(left.slice(0, 10) + "T00:00:00Z");
  const b = Date.parse(right.slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.abs(a - b) / 86400000;
}

function parseJson(value: unknown): Record<string, unknown> | null {
  let parsed = value;
  if (typeof parsed === "string") {
    try { parsed = JSON.parse(parsed) as unknown; } catch { return null; }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return parsed as Record<string, unknown>;
}

function mark(tipo: string, valor: number, implicito = false, interpolado = false): Multiplo {
  return { tipo, valor, implicito, interpolado };
}

/** Base scenario in report_json.valoracion: one exit multiple for the 1A and 3A prices. */
export function multiploValoracion(reportJson: unknown): { tipo: string; valor: number } | null {
  const root = parseJson(reportJson);
  const valoracion = root?.valoracion;
  if (!valoracion || typeof valoracion !== "object" || Array.isArray(valoracion)) return null;
  const crecimiento = (valoracion as { crecimiento?: unknown }).crecimiento;
  if (!crecimiento || typeof crecimiento !== "object" || Array.isArray(crecimiento)) return null;
  const block = crecimiento as { columnas?: unknown; filas?: unknown };
  const columns = Array.isArray(block.columnas) ? block.columnas.map((item) => String(item)) : [];
  const rows = Array.isArray(block.filas) ? block.filas : [];
  const multipleIndex = columns.findIndex((item) => item.toLowerCase() === "múltiplo" || item.toLowerCase() === "multiplo");
  const typeIndex = columns.findIndex((item) => item.toLowerCase() === "tipo");
  if (multipleIndex < 0) return null;
  const base = rows.find((row) => Array.isArray(row) && String(row[0]).toLowerCase() === "base");
  if (!Array.isArray(base)) return null;
  const valor = finite(typeof base[multipleIndex] === "number" ? base[multipleIndex] : Number(String(base[multipleIndex]).replace(",", ".")));
  const tipo = typeIndex >= 0 ? String(base[typeIndex] ?? "").trim() : "";
  if (valor === null || !tipo) return null;
  return { tipo, valor };
}

/** The parenthetical written on the stored Warren estimate, e.g. "PER 15x" or "P/(FCF−SBC) 15x". */
export function multiploNota(note: string | null | undefined): { tipo: string; valor: number } | null {
  if (!note) return null;
  const match = note.match(/método\s+\S+\s+\((.+?)\s+(\d+(?:[.,]\d+)?)x/i);
  if (!match) return null;
  const valor = finite(Number(match[2].replace(",", ".")));
  const tipo = match[1].trim();
  if (valor === null || !tipo) return null;
  return { tipo, valor };
}

function multiploCampos(row: MultiploInput["warrenEstimates"][number] | undefined): { tipo: string; valor: number } | null {
  if (!row) return null;
  const per = finite(row.per);
  if (per !== null) return { tipo: "PER", valor: per };
  const fcf = finite(row.ev_fcf);
  if (fcf !== null) return { tipo: "EV/FCF", valor: fcf };
  const ebitda = finite(row.ev_ebitda);
  if (ebitda !== null) return { tipo: "EV/EBITDA", valor: ebitda };
  const ebit = finite(row.ev_ebit);
  if (ebit !== null) return { tipo: "EV/EBIT", valor: ebit };
  return null;
}

function warrenDe(input: MultiploInput, horizon: 1 | 3, hasPrice: boolean): Multiplo | null {
  if (!hasPrice) return null;
  const fromReport = multiploValoracion(input.reportJson);
  if (fromReport) return mark(fromReport.tipo, fromReport.valor);
  const row = input.warrenEstimates.find((item) => item.horizon_years === horizon);
  const fromFields = multiploCampos(row);
  if (fromFields) return mark(fromFields.tipo, fromFields.valor);
  const fromNote = multiploNota(row?.note);
  if (fromNote) return mark(fromNote.tipo, fromNote.valor);
  return null;
}

function mismoTipo(left: string, right: string): boolean {
  const clean = (value: string) => value.toLowerCase().replace(/\s+/g, "");
  return clean(left) === clean(right) || (clean(left).startsWith("per") && clean(right).startsWith("per"));
}

function interpolar(left: Multiplo | null, right: Multiplo | null): Multiplo | null {
  if (!left || !right || !mismoTipo(left.tipo, right.tipo)) return null;
  if (Math.abs(left.valor - right.valor) < 1e-9) return mark(left.tipo, left.valor);
  return mark(left.tipo, Math.sqrt(left.valor * right.valor), false, true);
}

function bpaCercano(input: MultiploInput, years: number): number | null {
  const start = (input.base && /^\d{4}-\d{2}-\d{2}/.test(input.base) ? input.base : input.today).slice(0, 10);
  const horizon = plusYears(start, years);
  if (!horizon) return null;
  const listing = (input.listingCurrency ?? "").trim().toUpperCase();
  let best: { days: number; bpa: number } | null = null;
  for (const row of input.tikrYears) {
    const bpa = finite(row.bpa);
    if (bpa === null || !row.period_end) continue;
    const label = (row.fiscal_label ?? "").trim();
    if (/^(LTM|TTM)\b/i.test(label) || /(?:^|[^A-Z0-9])(?:[1-9]M|H[12]|Q[1-4])(?:$|[^A-Z0-9])/i.test(label)) continue;
    if (listing) {
      const note = row.note ?? "";
      const converted = /convertido(?:\s+de\s+(?:[0-9]+(?:[.,][0-9]+)?\s+)?[A-Z]{3})?\s+a\s+([A-Z]{3})/i.exec(note);
      const rowCcy = (row.currency ?? "").trim().toUpperCase().replace(/^RMB$/, "CNY");
      if (converted) {
        if (converted[1].toUpperCase() !== listing) continue;
      } else if (/\bpor ADS\b/i.test(note) && listing === "USD") {
        // BPA already stored per ADS in the listing currency.
      } else if (rowCcy && rowCcy !== listing) {
        continue;
      }
    }
    const days = dayDistance(row.period_end, horizon);
    if (days === null || days > 200) continue;
    if (!best || days < best.days) best = { days, bpa };
  }
  return best?.bpa ?? null;
}

function implicito(price: number | null, bpa: number | null): Multiplo | null {
  if (price === null || bpa === null || !(price > 0) || !(bpa > 0)) return null;
  return mark("PER", price / bpa, true);
}

function media(left: Multiplo | null, right: Multiplo | null): Multiplo | null {
  if (!left || !right || !mismoTipo(left.tipo, right.tipo)) return null;
  const tipo = left.tipo.toLowerCase().startsWith("per") ? "PER" : left.tipo;
  return mark(tipo, (left.valor + right.valor) / 2, false, left.interpolado || right.interpolado);
}

export function textoMultiplo(item: Multiplo | null): string {
  if (!item) return "";
  const near = Math.abs(item.valor - Math.round(item.valor)) < 0.05;
  const text = item.valor.toLocaleString("es-ES", { minimumFractionDigits: near ? 0 : 1, maximumFractionDigits: 1 });
  const name = item.implicito ? item.tipo + " implícito" : item.tipo;
  return name + " " + text + "x" + (item.interpolado ? " interp." : "");
}

/** Multiples for the three sources. Missing inputs stay empty. */
export function multiplosDe(input: MultiploInput): { warren: MultiplosFuente; tikr: MultiplosFuente; mixto: MultiplosFuente; nota: string } {
  const warren1 = warrenDe(input, 1, finite(input.warren1) !== null);
  const warren3 = warrenDe(input, 3, finite(input.warren3) !== null);
  const warren2 = finite(input.y2warren) === null ? null : interpolar(warren1, warren3);
  const tikr1 = implicito(finite(input.tikr1), bpaCercano(input, 1));
  const tikr3 = implicito(finite(input.tikr3), bpaCercano(input, 3));
  const tikr2price = finite(input.y2tikr);
  const tikr2 = tikr2price === null ? null : (implicito(tikr2price, bpaCercano(input, 2)) ?? interpolar(tikr1, tikr3));
  const warren = { y1: warren1, y2: warren2, y3: warren3 };
  const tikr = { y1: tikr1, y2: tikr2, y3: tikr3 };
  const mixto = { y1: media(warren1, tikr1), y2: media(warren2, tikr2), y3: media(warren3, tikr3) };
  const bits: string[] = [];
  const salida = warren1 ?? warren3;
  if (salida) bits.push("Warren: " + textoMultiplo(salida) + ".");
  if (tikr1 || tikr2 || tikr3) bits.push("TIKR: PER implícito = objetivo / BPA consenso de ese ejercicio.");
  if (mixto.y1 || mixto.y2 || mixto.y3) bits.push("Mixto: media de los dos, si el tipo coincide.");
  return { warren, tikr, mixto, nota: bits.join(" ") };
}
