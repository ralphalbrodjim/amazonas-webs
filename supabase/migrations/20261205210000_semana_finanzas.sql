-- Cola de finanzas de Mi semana. No aplicar desde el agente: lo ejecuta Alberto.
-- La web añade temas como Alberto. Warren inserta added_by = 'warren' y escribe informe.
-- Misma forma que public.semana_monograficos. Sin temas sembrados.

create table if not exists public.semana_finanzas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.warren_profile (user_id) on delete cascade,
  sort integer not null,
  titulo text not null check (length(btrim(titulo)) > 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_preparacion', 'informe_listo')),
  added_by text not null default 'alberto' check (added_by in ('alberto', 'warren')),
  fecha_deseada date,
  informe jsonb,
  created_at timestamptz not null default now()
);

alter table public.semana_finanzas enable row level security;
alter table public.semana_finanzas force row level security;
revoke all on table public.semana_finanzas from public, anon;
grant select, insert, update, delete on table public.semana_finanzas to authenticated;

drop policy if exists semana_finanzas_all on public.semana_finanzas;
create policy semana_finanzas_all on public.semana_finanzas
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create index if not exists semana_finanzas_sort_idx
  on public.semana_finanzas (owner_id, sort, created_at);

comment on table public.semana_finanzas is
  'Temas de Finanzas. Las posiciones 1 y 2 de la cola (estado distinto de informe_listo) son los próximos informes de la semana.';

comment on column public.semana_finanzas.fecha_deseada is
  'Día en que Alberto quiere el informe. Null se muestra como Sin fecha.';

comment on column public.semana_finanzas.added_by is
  'alberto si se añade desde la web. warren si lo inserta Warren.';

comment on column public.semana_finanzas.informe is
  'Informe de Warren. Null hasta que exista. Esquema: {"titulo":text,"fecha":"YYYY-MM-DD","resumen":text,"secciones":[{"titulo":text,"texto":text}],"fotos":[{"url":text,"pie":text,"fuente":text}],"enlaces":[{"titulo":text,"url":text}],"libros":[{"titulo":text,"autor":text,"anio":number|null,"enlace":text}],"peliculas":[{"titulo":text,"anio":number|null,"director":text,"enlace":text}],"documentales":[{"titulo":text,"anio":number|null,"director":text,"enlace":text}],"fuentes":[text]}';
