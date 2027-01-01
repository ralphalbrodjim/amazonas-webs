-- Programación diaria de The Cambridge House.
-- No aplicar desde el agente: lo ejecuta Alberto en el editor SQL.
-- Sir Edward escribe y actualiza filas (SQL o service_role).
-- Alberto, con sesión abierta, lee su plan y marca el estado.

create table if not exists public.ch_programacion (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.ch_profiles (user_id) on delete cascade,
  fecha date not null,
  franja text not null default '',
  orden smallint not null default 0,
  titulo text not null,
  instrucciones text not null default '',
  duracion_min integer,
  profesor text not null,
  estado text not null default 'pendiente',
  url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  hecha_at timestamptz,
  constraint ch_programacion_titulo_chk check (length(trim(titulo)) > 0),
  constraint ch_programacion_duracion_chk check (duracion_min is null or duracion_min > 0),
  constraint ch_programacion_profesor_chk check (profesor in ('Emma', 'James', 'Sarah', 'Oliver', 'Richard', 'Sir Edward')),
  constraint ch_programacion_estado_chk check (estado in ('pendiente', 'en_curso', 'hecha', 'omitida')),
  constraint ch_programacion_url_chk check (url is null or url ~* '^https?://')
);

comment on table public.ch_programacion is
  'Plan diario de Alberto. Una fila es una tarea de un día y una franja. Sir Edward la escribe; Alberto marca el estado.';

create index if not exists ch_programacion_user_fecha_idx
  on public.ch_programacion (user_id, fecha, orden);

create or replace function public.ch_programacion_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.estado = 'hecha' and old.estado is distinct from 'hecha' then
      new.hecha_at := now();
    elsif new.estado is distinct from 'hecha' then
      new.hecha_at := null;
    end if;
    -- Desde el navegador Alberto solo cambia el estado. El plan lo edita Sir Edward.
    if current_user = 'authenticated' then
      new.user_id := old.user_id;
      new.fecha := old.fecha;
      new.franja := old.franja;
      new.orden := old.orden;
      new.titulo := old.titulo;
      new.instrucciones := old.instrucciones;
      new.duracion_min := old.duracion_min;
      new.profesor := old.profesor;
      new.url := old.url;
      new.created_at := old.created_at;
    end if;
  elsif tg_op = 'INSERT' then
    if new.estado = 'hecha' and new.hecha_at is null then
      new.hecha_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ch_programacion_guard on public.ch_programacion;
create trigger ch_programacion_guard
before insert or update on public.ch_programacion
for each row execute function public.ch_programacion_guard();

alter table public.ch_programacion enable row level security;
alter table public.ch_programacion force row level security;

revoke all on table public.ch_programacion from public, anon, authenticated;
grant select, insert, update, delete on table public.ch_programacion to service_role;
grant select, update on table public.ch_programacion to authenticated;

drop policy if exists ch_programacion_select on public.ch_programacion;
create policy ch_programacion_select on public.ch_programacion
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists ch_programacion_update on public.ch_programacion;
create policy ch_programacion_update on public.ch_programacion
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
