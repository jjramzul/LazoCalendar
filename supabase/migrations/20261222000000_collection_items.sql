-- Colección de regalos recibidos ("Mi estantería"): días sueltos, calendarios completos y Wrapped.
create table public.collection_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('day','calendar','wrapped')),
  ref text not null check (char_length(ref) between 1 and 80),          -- código del calendario o slug del Wrapped
  position integer check (position is null or position >= 1),            -- solo para kind = 'day'
  title text not null default '' check (char_length(title) <= 120),
  from_name text check (from_name is null or char_length(from_name) <= 40),
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind = 'day') = (position is not null))
);
create unique index collection_items_unique on public.collection_items (user_id, kind, ref, coalesce(position, 0));
create index collection_items_user on public.collection_items (user_id, created_at desc);
alter table public.collection_items enable row level security;
create policy "own select" on public.collection_items for select to authenticated using (user_id = auth.uid());
create policy "own insert" on public.collection_items for insert to authenticated with check (user_id = auth.uid());
create policy "own update" on public.collection_items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own delete" on public.collection_items for delete to authenticated using (user_id = auth.uid());
revoke all on public.collection_items from anon;
