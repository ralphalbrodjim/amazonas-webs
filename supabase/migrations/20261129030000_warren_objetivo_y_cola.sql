-- Extra capital on top of the 85.000 € base, and the analysis queue.
-- The website does not run this. Apply it once in the Supabase SQL editor as the owner.

create table if not exists public.warren_capital_extra (
  owner_id uuid primary key references public.warren_profile (user_id) on delete cascade,
  extra_eur numeric not null default 0 check (extra_eur >= 0),
  updated_at timestamptz not null default now()
);

alter table public.warren_capital_extra enable row level security;
alter table public.warren_capital_extra force row level security;
revoke all on table public.warren_capital_extra from public, anon;
grant select, insert, update, delete on table public.warren_capital_extra to authenticated;

drop policy if exists warren_capital_extra_all on public.warren_capital_extra;
create policy warren_capital_extra_all on public.warren_capital_extra
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create table if not exists public.warren_analysis_queue (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.warren_profile (user_id) on delete cascade,
  ticker text not null,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  unique (owner_id, ticker)
);

alter table public.warren_analysis_queue enable row level security;
alter table public.warren_analysis_queue force row level security;
revoke all on table public.warren_analysis_queue from public, anon;
grant select, insert, update, delete on table public.warren_analysis_queue to authenticated;

drop policy if exists warren_analysis_queue_all on public.warren_analysis_queue;
create policy warren_analysis_queue_all on public.warren_analysis_queue
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create index if not exists warren_analysis_queue_sort_idx
  on public.warren_analysis_queue (owner_id, sort, created_at);

create or replace function public.warren_drop_analysed_queue()
returns trigger
language plpgsql
security definer
set search_path to public
as $$
begin
  if coalesce(length(btrim(new.report_md)), 0) > 0
     or (new.report_json is not null and new.report_json::text not in ('null', '{}', '""')) then
    delete from public.warren_analysis_queue
    where owner_id = new.owner_id and upper(ticker) = upper(new.ticker);
  end if;
  return new;
end;
$$;

drop trigger if exists warren_drop_analysed_queue on public.warren_companies;
create trigger warren_drop_analysed_queue
  after insert or update of report_md, report_json, report_sent_on on public.warren_companies
  for each row execute function public.warren_drop_analysed_queue();

comment on table public.warren_capital_extra is 'Euros added on top of the fixed 85.000 € base. They scale targets and are not a return.';
comment on table public.warren_analysis_queue is 'Tickers waiting for a Warren analysis. The first two are next. A saved analysis removes the row.';
