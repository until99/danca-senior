-- Rode no SQL Editor do Supabase (uma vez).
create table if not exists public.app_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_state enable row level security;

insert into storage.buckets (id, name, public) values ('dancas','dancas', false)
on conflict (id) do nothing;

create policy "state_all" on public.app_state for all to authenticated
  using (true) with check (true);

create policy "files_all" on storage.objects for all to authenticated
  using (bucket_id = 'dancas') with check (bucket_id = 'dancas');
