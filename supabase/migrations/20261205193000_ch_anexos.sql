-- Anexos de The Cambridge House. No aplicar desde el agente: lo ejecuta Alberto.
-- Los profesores amplían filas desde el editor SQL (no hay alta desde el navegador).

create table if not exists public.ch_anexos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  cuerpo text not null default '',
  url text,
  sort integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.ch_anexos enable row level security;
alter table public.ch_anexos force row level security;

drop policy if exists ch_anexos_read on public.ch_anexos;
create policy ch_anexos_read on public.ch_anexos
  for select to anon, authenticated
  using (published);

grant select on table public.ch_anexos to anon, authenticated;
