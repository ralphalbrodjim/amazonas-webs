-- Lectura pública de Monográficos y Finanzas en Mi semana.
-- La política SELECT de anon ya puede existir en el proyecto remoto.
-- PostgREST también exige GRANT SELECT. INSERT, UPDATE y DELETE siguen
-- reservados al dueño autenticado (owner_id = auth.uid()).

grant select on table public.semana_monograficos to anon;
grant select on table public.semana_finanzas to anon;

drop policy if exists semana_monograficos_anon_select on public.semana_monograficos;
create policy semana_monograficos_anon_select
  on public.semana_monograficos
  for select
  to anon
  using (true);

drop policy if exists semana_finanzas_anon_select on public.semana_finanzas;
create policy semana_finanzas_anon_select
  on public.semana_finanzas
  for select
  to anon
  using (true);
