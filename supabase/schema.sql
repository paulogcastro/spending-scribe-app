-- DinDin Flow — Schema inicial para armazenamento por usuário com RLS
-- Cole este script no SQL Editor do Supabase e clique em "Run".

create table if not exists public.user_finance_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  cycle_state jsonb,
  cycle_planning jsonb,
  expense_domain jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_finance_data enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.user_finance_data to authenticated;

drop policy if exists "Users can read own finance data" on public.user_finance_data;
create policy "Users can read own finance data"
  on public.user_finance_data
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own finance data" on public.user_finance_data;
create policy "Users can insert own finance data"
  on public.user_finance_data
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own finance data" on public.user_finance_data;
create policy "Users can update own finance data"
  on public.user_finance_data
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own finance data" on public.user_finance_data;
create policy "Users can delete own finance data"
  on public.user_finance_data
  for delete
  using (auth.uid() = user_id);

create or replace function public.set_user_finance_data_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_finance_data_updated_at on public.user_finance_data;
create trigger trg_user_finance_data_updated_at
  before insert or update on public.user_finance_data
  for each row
  execute function public.set_user_finance_data_updated_at();
