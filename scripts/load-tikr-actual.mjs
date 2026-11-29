#!/usr/bin/env node
// Turns a TIKR actual-EPS file into SQL. It does not log in to TIKR and does not insert anything.
//
// There is no TIKR importer in this repo and no TIKR secret in Vault (only alphavantage_api_key).
// The consensus rows dated 2026-11-14 were loaded by hand (sync trigger tikr_load_20261114).
//
// 1. Apply supabase/migrations/20261129010000_warren_tikr_actual_bpa.sql in the Supabase SQL editor.
// 2. From the paid TIKR session Alberto already uses, save one JSON file. Each object:
//      { "ticker": "ADBE", "bpa": 16.7, "fiscal_label": "LTM", "as_of": "2026-11-14", "period_end": "2026-09-30" }
//    fiscal_label is LTM or TTM, or FY2025 / 2025 for the last closed year. Do not put estimates here.
// 3. node scripts/load-tikr-actual.mjs ruta/al/fichero.json
// 4. Paste the printed SQL into the Supabase SQL editor while logged in as the Warren owner.

import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Falta el JSON de TIKR. Ejemplo: node scripts/load-tikr-actual.mjs tikr-actual.json");
  process.exit(1);
}

const rows = JSON.parse(readFileSync(file, "utf8"));
if (!Array.isArray(rows) || rows.length === 0) {
  console.error("El fichero tiene que ser una lista con al menos una empresa.");
  process.exit(1);
}

const values = rows.map((row, index) => {
  const ticker = String(row.ticker ?? "").trim().toUpperCase();
  const bpa = Number(row.bpa);
  const label = String(row.fiscal_label ?? "").trim();
  const asOf = String(row.as_of ?? "").slice(0, 10);
  const periodEnd = row.period_end ? String(row.period_end).slice(0, 10) : null;
  if (!ticker || !Number.isFinite(bpa) || !(bpa > 0) || !/^(LTM|TTM|(FY)?\d{4})$/i.test(label) || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    console.error("Fila " + (index + 1) + " incompleta. Hace falta ticker, bpa > 0, fiscal_label LTM/FY y as_of.");
    process.exit(1);
  }
  const sqlLabel = label.toUpperCase() === "TTM" ? "LTM" : label.toUpperCase();
  const end = periodEnd && /^\d{4}-\d{2}-\d{2}$/.test(periodEnd) ? "date '" + periodEnd + "'" : "null";
  return `  ('${ticker}', '${sqlLabel}', ${bpa}, date '${asOf}', ${end})`;
});

console.log(`-- BPA real de TIKR. Nada de esto se inventa: sale del JSON que pasaste.
insert into public.warren_financial_years
  (company_id, fiscal_label, fiscal_year, kind, bpa, currency, source, as_of, period_end, data_type, note)
select c.id, v.fiscal_label,
       case when v.fiscal_label = 'LTM' then null else nullif(regexp_replace(v.fiscal_label, '\\D', '', 'g'), '')::int end,
       'real', v.bpa, c.currency, 'TIKR', v.as_of, v.period_end, 'actual',
       case when v.fiscal_label = 'LTM' then 'TIKR LTM' else 'TIKR ' || v.fiscal_label end
from (values
${values.join(",\n")}
) as v(ticker, fiscal_label, bpa, as_of, period_end)
join public.warren_companies c on upper(c.ticker) = v.ticker
on conflict (company_id, fiscal_label, source) do update
set kind = excluded.kind, bpa = excluded.bpa, as_of = excluded.as_of, period_end = excluded.period_end,
    data_type = excluded.data_type, note = excluded.note, updated_at = now();
`);
