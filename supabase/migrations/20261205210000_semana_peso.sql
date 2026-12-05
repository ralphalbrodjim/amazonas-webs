-- Alberto's weigh-ins. Ralph adds another object to entradas.
-- site semana, key semana-peso, value: {"objetivo_kg":82.5,"entradas":[{"fecha":"2026-12-05","kg":86}]}

insert into public.app_state (site, key, value)
values ('semana', 'semana-peso', '{"objetivo_kg":82.5,"entradas":[{"fecha":"2026-12-05","kg":86}]}'::jsonb)
on conflict (site, key) do nothing;
