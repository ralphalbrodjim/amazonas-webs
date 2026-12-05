-- One row per owner and calendar day for the Objetivo screen.
-- The website writes it when the portfolio loads. The nightly price job
-- refreshes quotes; the next visit upserts that day's targets.

create table if not exists public.warren_objetivo_history (
  owner_id uuid not null references public.warren_profile (user_id) on delete cascade,
  as_of date not null,
  capital_aportado numeric not null,
  valor_actual numeric,
  mixto_1y numeric,
  mixto_2y numeric,
  mixto_3y numeric,
  mixto_1y_on date,
  mixto_2y_on date,
  mixto_3y_on date,
  tikr_1y numeric,
  tikr_2y numeric,
  tikr_3y numeric,
  tikr_1y_on date,
  tikr_2y_on date,
  tikr_3y_on date,
  warren_1y numeric,
  warren_2y numeric,
  warren_3y numeric,
  warren_1y_on date,
  warren_2y_on date,
  warren_3y_on date,
  updated_at timestamptz not null default now(),
  primary key (owner_id, as_of)
);

alter table public.warren_objetivo_history enable row level security;
alter table public.warren_objetivo_history force row level security;
revoke all on table public.warren_objetivo_history from public, anon;
grant select, insert, update, delete on table public.warren_objetivo_history to authenticated;

drop policy if exists warren_objetivo_history_all on public.warren_objetivo_history;
create policy warren_objetivo_history_all on public.warren_objetivo_history
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

comment on table public.warren_objetivo_history is 'Daily Objetivo snapshot: contributed capital, current value, and each method''s 1/2/3 year targets.';
