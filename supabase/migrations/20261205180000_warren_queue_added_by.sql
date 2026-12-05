-- Who put the ticker in the analysis queue.
-- The website writes alberto. An insert made by Warren sets warren.
-- Rows already stored stay alberto.

alter table public.warren_analysis_queue
  add column if not exists added_by text not null default 'alberto';

update public.warren_analysis_queue
set added_by = 'alberto'
where added_by is null or added_by not in ('alberto', 'warren');

alter table public.warren_analysis_queue
  drop constraint if exists warren_analysis_queue_added_by_check;

alter table public.warren_analysis_queue
  add constraint warren_analysis_queue_added_by_check
  check (added_by in ('alberto', 'warren'));

comment on column public.warren_analysis_queue.added_by is 'alberto when added from the website. warren when Warren inserts the row.';
