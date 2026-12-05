-- Cola de monográficos de Mi semana. No aplicar desde el agente: lo ejecuta Alberto.
-- La web añade temas como Alberto. Don Ateneo inserta added_by = 'ateneo' y escribe informe.

create table if not exists public.semana_monograficos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.warren_profile (user_id) on delete cascade,
  sort integer not null,
  titulo text not null check (length(btrim(titulo)) > 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_preparacion', 'informe_listo')),
  added_by text not null default 'alberto' check (added_by in ('alberto', 'ateneo')),
  fecha_deseada date,
  informe jsonb,
  created_at timestamptz not null default now()
);

alter table public.semana_monograficos enable row level security;
alter table public.semana_monograficos force row level security;
revoke all on table public.semana_monograficos from public, anon;
grant select, insert, update, delete on table public.semana_monograficos to authenticated;

drop policy if exists semana_monograficos_all on public.semana_monograficos;
create policy semana_monograficos_all on public.semana_monograficos
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create index if not exists semana_monograficos_sort_idx
  on public.semana_monograficos (owner_id, sort, created_at);

comment on table public.semana_monograficos is
  'Temas de Monográficos. Las posiciones 1 y 2 de la cola (estado distinto de informe_listo) son los próximos informes de la semana.';

comment on column public.semana_monograficos.fecha_deseada is
  'Día en que Alberto quiere el informe. Null se muestra como Sin fecha.';

comment on column public.semana_monograficos.added_by is
  'alberto si se añade desde la web. ateneo si lo inserta Don Ateneo.';

comment on column public.semana_monograficos.informe is
  'Informe de Don Ateneo. Null hasta que exista. Esquema: {"titulo":text,"fecha":"YYYY-MM-DD","resumen":text,"secciones":[{"titulo":text,"texto":text}],"fotos":[{"url":text,"pie":text,"fuente":text}],"enlaces":[{"titulo":text,"url":text}],"libros":[{"titulo":text,"autor":text,"anio":number|null,"enlace":text}],"peliculas":[{"titulo":text,"anio":number|null,"director":text,"enlace":text}],"documentales":[{"titulo":text,"anio":number|null,"director":text,"enlace":text}],"fuentes":[text]}';

insert into public.semana_monograficos (owner_id, sort, titulo, estado, added_by, fecha_deseada, informe)
select p.user_id, v.sort, v.titulo, 'pendiente', 'alberto', null, null
from public.warren_profile p
cross join (values
  (1, 'Historia de Japón'),
  (2, 'Budismo en el mundo')
) as v(sort, titulo)
where not exists (
  select 1 from public.semana_monograficos m
  where m.owner_id = p.user_id and m.titulo = v.titulo
);
