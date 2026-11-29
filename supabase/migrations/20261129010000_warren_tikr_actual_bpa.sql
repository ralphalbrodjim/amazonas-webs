-- Allow a stored TIKR actual EPS (LTM, or the last closed year) next to the consensus rows.
-- kind stays 'estimado' for consensus. Actual rows use kind 'real'.
-- The website does not run this. Apply it once in the Supabase SQL editor before loading BPA.

alter table public.warren_financial_years drop constraint if exists warren_financial_years_kind_check;
alter table public.warren_financial_years
  add constraint warren_financial_years_kind_check
  check (kind = any (array['historico'::text, 'estimado'::text, 'real'::text]));

comment on column public.warren_financial_years.kind is
  'historico = reported SEC or Excel. estimado = consensus. real = TIKR actual EPS (LTM or last closed FY).';
