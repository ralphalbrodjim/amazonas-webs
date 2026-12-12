-- Lectura del plan semanal para quien no es el owner.
-- Las tablas weekly_task_* ya existen en producción: no se recrean.
-- La escritura sigue en las policies *_owner_all (owner_id = auth.uid()).

do $$
begin
  if to_regclass('public.weekly_task_templates') is not null then
    execute 'drop policy if exists weekly_task_templates_read on public.weekly_task_templates';
    execute 'create policy weekly_task_templates_read on public.weekly_task_templates for select to anon, authenticated using (true)';
  end if;
  if to_regclass('public.weekly_task_instances') is not null then
    execute 'drop policy if exists weekly_task_instances_read on public.weekly_task_instances';
    execute 'create policy weekly_task_instances_read on public.weekly_task_instances for select to anon, authenticated using (true)';
  end if;
end $$;
