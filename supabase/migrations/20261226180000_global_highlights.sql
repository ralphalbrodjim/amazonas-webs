-- Subrayados y favoritos globales. La tabla ya existe en el proyecto remoto;
-- este archivo deja el mismo esquema en las migraciones locales.

create table if not exists public.global_highlights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  app_id text not null,
  app_name text not null,
  document_id text not null,
  document_name text not null,
  document_version text,
  document_url text not null,
  highlighted_text text not null,
  highlight_color text not null default 'yellow' check (highlight_color in ('yellow', 'green', 'blue', 'pink')),
  personal_comment text,
  page_number integer,
  text_anchor jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.global_highlights enable row level security;
alter table public.global_highlights force row level security;

revoke all on table public.global_highlights from public, anon;
grant select, insert, update, delete on table public.global_highlights to authenticated;

drop policy if exists global_highlights_select_own on public.global_highlights;
create policy global_highlights_select_own on public.global_highlights
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists global_highlights_insert_own on public.global_highlights;
create policy global_highlights_insert_own on public.global_highlights
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists global_highlights_update_own on public.global_highlights;
create policy global_highlights_update_own on public.global_highlights
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists global_highlights_delete_own on public.global_highlights;
create policy global_highlights_delete_own on public.global_highlights
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create index if not exists idx_global_highlights_user_created
  on public.global_highlights (user_id, created_at desc);

create index if not exists idx_global_highlights_user_doc
  on public.global_highlights (user_id, app_id, document_id);

create or replace function public.set_global_highlights_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_global_highlights_updated_at on public.global_highlights;
create trigger trg_global_highlights_updated_at
  before update on public.global_highlights
  for each row execute function public.set_global_highlights_updated_at();

comment on table public.global_highlights is
  'Centralized user highlights and personal comments across all applications, displayed in Mi Semana -> Favoritos.';
