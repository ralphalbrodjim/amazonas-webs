-- Alberto's out-of-pocket capital. Ralph changes the value when Alberto adds money.
-- update public.app_state
-- set value = '90000'::jsonb, updated_at = now()
-- where site = 'warren' and key = 'warren-capital-aportado';

alter table public.app_state drop constraint if exists app_state_site_check;
alter table public.app_state add constraint app_state_site_check
  check (site = any (array['chef'::text, 'semana'::text, 'warren'::text]));

insert into public.app_state (site, key, value)
values ('warren', 'warren-capital-aportado', '85000'::jsonb)
on conflict (site, key) do nothing;
