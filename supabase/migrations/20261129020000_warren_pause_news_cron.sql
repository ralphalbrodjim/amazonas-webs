-- Pause the weekday 08:15 Madrid SEC news detector. Do not delete warren_news or the job rows.
-- Sunday Radar incremental stays active: warren-radar-1700-utc and warren-radar-1800-utc.
-- Health no longer expects the news jobs. The price pair it used to name
-- (warren-prices-0600-utc / 0700-utc) is not installed; the live jobs are 2030 and 2130 UTC.

-- Already paused in this project with cron.alter_job (jobid 5 and 6).
-- The migration role cannot update cron.job; a postgres session can.
do $$
begin
  update cron.job
  set active = false
  where jobname in ('warren-news-0615-utc', 'warren-news-0715-utc');
exception
  when insufficient_privilege then
    raise notice 'cron.job: sin permiso en este rol; pausar con cron.alter_job como postgres';
end $$;

create or replace function public.warren_run_health_check()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions', 'vault', 'cron'
as $function$
declare
  v_owner uuid;
  caller_ok boolean := false;
  is_cron boolean;
  checks jsonb := '[]'::jsonb;
  v_pass int := 0;
  v_fail int := 0;
  v_warn int := 0;
  v_ok boolean;
  v_msg text;
  v_n int;
begin
  is_cron := current_user in ('postgres', 'supabase_admin');
  if is_cron then
    select user_id into v_owner from public.warren_profile order by created_at limit 1;
    caller_ok := v_owner is not null;
  else
    if auth.uid() is null then
      raise exception 'Warren health: autenticación requerida';
    end if;
    select user_id into v_owner from public.warren_profile
    where user_id = auth.uid() and role = 'owner';
    caller_ok := v_owner is not null;
  end if;
  if not caller_ok then
    raise exception 'Warren health: solo el owner';
  end if;

  -- A) Crons that should still run. News is paused on purpose and is not in this list.
  select count(*) into v_n from cron.job
  where jobname in (
    'warren-prices-2030-utc','warren-prices-2130-utc',
    'warren-radar-1700-utc','warren-radar-1800-utc'
  ) and active;
  v_ok := v_n = 4;
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','crons_active','ok',v_ok,'level', case when v_ok then 'pass' else 'fail' end,
    'msg', format('Crons warren activos: %s/4', v_n)
  ));

  select (c.currency = 'GBP' and c.quote_unit = '1' and q.currency = 'GBP' and q.price < 1000)
  into v_ok
  from public.warren_companies c
  join lateral (
    select * from public.warren_quotes qq where qq.company_id = c.id
    order by price_date desc, fetched_at desc limit 1
  ) q on true
  where c.ticker = 'ZEG' and c.owner_id = v_owner;
  v_ok := coalesce(v_ok, false);
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','zeg_gbp','ok',v_ok,'level', case when v_ok then 'pass' else 'fail' end,
    'msg', case when v_ok then 'ZEG en GBP (no GBX), unidad 1' else 'ZEG moneda/unidad incorrecta' end
  ));

  select (c.currency = 'CAD' and q.currency = 'CAD')
  into v_ok
  from public.warren_companies c
  join lateral (
    select * from public.warren_quotes qq where qq.company_id = c.id
    order by price_date desc, fetched_at desc limit 1
  ) q on true
  where c.ticker = 'CSU' and c.owner_id = v_owner;
  v_ok := coalesce(v_ok, false);
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','csu_cad','ok',v_ok,'level', case when v_ok then 'pass' else 'fail' end,
    'msg', case when v_ok then 'CSU en CAD' else 'CSU moneda incorrecta o sin precio' end
  ));

  select count(*) into v_n from public.warren_estimates e
  join public.warren_companies c on c.id = e.company_id
  where c.owner_id = v_owner and e.source = 'tikr';
  v_ok := v_n = 0;
  if v_ok then v_pass := v_pass + 1; v_msg := 'Sin TIKR: Mixto/consenso = Pendiente (correcto)';
  else v_warn := v_warn + 1; v_ok := true; v_msg := format('Hay %s filas TIKR', v_n);
  end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','tikr_pending','ok',true,'level', case when v_n = 0 then 'pass' else 'warn' end,
    'msg', v_msg
  ));

  select count(*) into v_n from public.warren_radar
  where owner_id = v_owner and cagr_3a is null and pending_reason is null;
  v_ok := v_n = 0;
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','radar_pending_labeled','ok',v_ok,'level', case when v_ok then 'pass' else 'fail' end,
    'msg', case when v_ok then 'Radar sin CAGR lleva pending_reason' else format('%s filas sin CAGR ni motivo', v_n) end
  ));

  select count(*) into v_n from (
    select content_hash from public.warren_news
    where owner_id = v_owner and content_hash is not null and coalesce(active, true)
    group by owner_id, content_hash having count(*) > 1
  ) d;
  v_ok := v_n = 0;
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','news_dedup','ok',v_ok,'level', case when v_ok then 'pass' else 'fail' end,
    'msg', case when v_ok then 'Sin duplicados content_hash' else format('%s hashes duplicados', v_n) end
  ));

  select count(distinct kind) into v_n from public.warren_sync_runs where owner_id = v_owner;
  v_ok := v_n >= 3;
  if v_ok then v_pass := v_pass + 1; else v_warn := v_warn + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','sync_kinds','ok',v_ok,'level', case when v_ok then 'pass' else 'warn' end,
    'msg', format('Kinds en sync_runs: %s (esperado ≥3: prices/news/radar)', v_n)
  ));

  select (q.price > 0 and q.price_date is not null)
  into v_ok
  from public.warren_companies c
  join lateral (
    select * from public.warren_quotes qq where qq.company_id = c.id
    order by price_date desc, fetched_at desc limit 1
  ) q on true
  where c.ticker = 'MSFT' and c.owner_id = v_owner;
  v_ok := coalesce(v_ok, false);
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','msft_last_valid','ok',v_ok,'level', case when v_ok then 'pass' else 'fail' end,
    'msg', case when v_ok then 'MSFT conserva último cierre válido (>0)' else 'MSFT sin precio válido' end
  ));

  select not has_function_privilege('anon', 'public.warren_run_price_sync(text)', 'EXECUTE')
     and not has_function_privilege('anon', 'public.warren_run_news_detect(text)', 'EXECUTE')
     and not has_function_privilege('anon', 'public.warren_run_radar_sync(text)', 'EXECUTE')
  into v_ok;
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','anon_rpc_revoked','ok',v_ok,'level', case when v_ok then 'pass' else 'fail' end,
    'msg', case when v_ok then 'anon sin EXECUTE en RPCs warren' else 'anon aún puede ejecutar algún RPC' end
  ));

  select coalesce(sum(cost_eur),0) = 0 into v_ok
  from public.warren_sync_runs
  where owner_id = v_owner
    and started_at >= date_trunc('month', timezone('Europe/Madrid', now())) at time zone 'Europe/Madrid';
  if v_ok then v_pass := v_pass + 1; else v_warn := v_warn + 1; end if;
  checks := checks || jsonb_build_array(jsonb_build_object(
    'id','cost_month_zero','ok',v_ok,'level', case when v_ok then 'pass' else 'warn' end,
    'msg', case when v_ok then 'cost_eur del mes = 0' else 'Hay coste >0 este mes' end
  ));

  return jsonb_build_object(
    'pass', v_pass,
    'fail', v_fail,
    'warn', v_warn,
    'checks', checks,
    'at', now(),
    'madrid', timezone('Europe/Madrid', now())
  );
end;
$function$;

create or replace function public.warren_ops_dashboard()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions', 'vault', 'cron'
as $function$
declare
  v_owner uuid;
  caller_ok boolean := false;
  is_cron boolean;
  v_last jsonb;
  v_crons jsonb;
  v_cost jsonb;
  v_pending jsonb;
  v_backups jsonb;
  v_recipes jsonb;
  v_health jsonb;
  v_month date := date_trunc('month', timezone('Europe/Madrid', now()))::date;
  v_spent numeric;
  v_tokens bigint;
  v_budget numeric;
begin
  is_cron := current_user in ('postgres', 'supabase_admin');
  if is_cron then
    select user_id into v_owner from public.warren_profile order by created_at limit 1;
    caller_ok := v_owner is not null;
  else
    if auth.uid() is null then
      raise exception 'Warren ops: autenticación requerida';
    end if;
    select user_id into v_owner from public.warren_profile
    where user_id = auth.uid() and role = 'owner';
    caller_ok := v_owner is not null;
  end if;
  if not caller_ok then
    raise exception 'Warren ops: solo el owner';
  end if;

  select coalesce(jsonb_agg(x order by x->>'kind'), '[]'::jsonb)
  into v_last
  from (
    select distinct on (kind)
      jsonb_build_object(
        'kind', kind,
        'id', id,
        'started_at', started_at,
        'finished_at', finished_at,
        'trigger', trigger,
        'status', status,
        'ok', prices_ok,
        'fail', prices_fail,
        'fx_ok', fx_ok,
        'tokens_in', tokens_in,
        'tokens_out', tokens_out,
        'cost_eur', cost_eur,
        'error', error,
        'ai_tokens_detail', detail->>'ai_tokens'
      ) as x
    from public.warren_sync_runs
    where owner_id = v_owner
    order by kind, started_at desc
  ) s;

  select coalesce(jsonb_agg(jsonb_build_object(
      'jobname', jobname,
      'schedule', schedule,
      'active', active
    ) order by jobname), '[]'::jsonb)
  into v_crons
  from cron.job
  where jobname like 'warren%';

  select coalesce(sum(cost_eur),0), coalesce(sum(tokens_in + tokens_out),0)
  into v_spent, v_tokens
  from public.warren_sync_runs
  where owner_id = v_owner
    and started_at >= (v_month::timestamp at time zone 'Europe/Madrid');

  select budget_eur into v_budget from public.warren_cost_budget where month_start = v_month;
  v_budget := coalesce(v_budget, 0);

  v_cost := jsonb_build_object(
    'month_start', v_month,
    'budget_eur', v_budget,
    'spent_eur', v_spent,
    'tokens', v_tokens,
    'remaining_eur', v_budget - v_spent,
    'note', 'Solo gratis. IA X mar/jue pendiente de medir tras primeras corridas.'
  );

  select coalesce(jsonb_agg(jsonb_build_object(
      'ticker', ticker,
      'reason', coalesce(pending_reason, 'Pendiente')
    ) order by sort), '[]'::jsonb)
  into v_pending
  from public.warren_radar
  where owner_id = v_owner and pending_reason is not null;

  select coalesce(jsonb_agg(jsonb_build_object('table', t) order by t), '[]'::jsonb)
  into v_backups
  from (
    select tablename as t from pg_tables
    where schemaname = 'public' and tablename like 'warren_%bak_%'
    union
    select tablename from pg_tables
    where schemaname = 'public' and tablename like 'warren_%snap_%'
  ) b;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'title', title, 'kind', kind, 'sql_text', sql_text, 'sort', sort
    ) order by sort), '[]'::jsonb)
  into v_recipes
  from public.warren_ops_recipes;

  v_health := public.warren_run_health_check();

  return jsonb_build_object(
    'last_by_kind', v_last,
    'crons', v_crons,
    'cost', v_cost,
    'radar_pending', v_pending,
    'backups', v_backups,
    'rollback_recipes', v_recipes,
    'health', v_health,
    'skipped_admin_buttons', jsonb_build_array(
      'Actualizar precios (manual) — Alberto lo quitó',
      'Modificar precio / saveManualPrice',
      'Añadir candidata en Radar',
      'Añadir noticia / nota / idea',
      'Nueva entrada cartera virtual',
      'Actualizar análisis (Grok) — sin botón libre; solo rutina mar/jue con presupuesto'
    ),
    'next_tasks', jsonb_build_array(
      jsonb_build_object('when','laborables 08:00 Madrid','what','precios Alpha Vantage + FX ECB'),
      jsonb_build_object('when','domingo 19:00 Madrid','what','Radar incremental'),
      jsonb_build_object('when','martes y jueves','what','X + resumen IA (medir coste real)'),
      jsonb_build_object('when','lunes 08:30 Madrid','what','fundamentals Edge (Pendiente service_role en Vault)')
    ),
    'generated_at', now()
  );
end;
$function$;
