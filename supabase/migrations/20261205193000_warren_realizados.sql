-- Realized gains. Ralph inserts the next rows. The website only reads them.

create table if not exists public.warren_realizados (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.warren_profile (user_id) on delete cascade,
  anio integer not null,
  trimestre text not null,
  empresa text not null,
  beneficio_eur numeric not null,
  tipo text not null check (tipo in ('venta', 'dividendo')),
  created_at timestamptz not null default now()
);

alter table public.warren_realizados enable row level security;
alter table public.warren_realizados force row level security;
revoke all on table public.warren_realizados from public, anon;
grant select, insert, update, delete on table public.warren_realizados to authenticated;

drop policy if exists warren_realizados_all on public.warren_realizados;
create policy warren_realizados_all on public.warren_realizados
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

comment on table public.warren_realizados is 'Realized gains. A company name ending in Div. is a dividend. Ralph adds later rows.';

insert into public.warren_realizados (owner_id, anio, trimestre, empresa, beneficio_eur, tipo)
select p.user_id, v.anio, v.trimestre, v.empresa, v.beneficio, case when v.empresa like '%Div.' then 'dividendo' else 'venta' end
from public.warren_profile p
cross join (values
  (2024, '4T', 'Broadcom', 720.08),
  (2025, '1T', 'Sap', 88.53),
  (2025, '1T', 'Fortinet', 257.74),
  (2025, '1T', 'Monclair', 96.24),
  (2025, '1T', 'Walmart', 42.21),
  (2025, '2T', 'Broadcom', 365.25),
  (2025, '2T', 'Nike', 56.46),
  (2025, '2T', 'AXP', 182.58),
  (2025, '3T', 'Mastercard', 71.78),
  (2025, '3T', 'Baba', 201.71),
  (2025, '4T', 'TMO', 235.95),
  (2025, '4T', 'Qualcomm', 164.08),
  (2025, '4T', 'Fortinet', 236),
  (2025, '4T', 'Asml', 6143.82),
  (2025, '4T', 'Google', 2331.93),
  (2026, '1T', 'UNH', 61.17),
  (2026, '2T', 'GNLG', 23.09),
  (2026, '2T', 'Zegona', 5018.65),
  (2026, '2T', 'Duolingo', 103.53),
  (2026, '2T', 'Zegona', 3960.3),
  (2026, '2T', 'Duolingo', 431.87),
  (2026, '1T', 'Zegona Div.', 3720)
) as v(anio, trimestre, empresa, beneficio)
where p.role = 'owner'
  and not exists (select 1 from public.warren_realizados);
