-- Estantería compartible: la decoración de cada persona se guarda en su cuenta y, si ella lo activa, se puede ver con un link.
create table public.shelf_shares (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),   -- link: /e/<code>
  enabled boolean not null default false,                                                         -- el link solo funciona si está activado
  display_name text check (display_name is null or char_length(display_name) <= 60),
  gifts integer not null default 0 check (gifts between 0 and 500),                               -- solo la cantidad, nunca qué regalos
  layout jsonb not null default '{}'::jsonb check (octet_length(layout::text) <= 60000),
  updated_at timestamptz not null default now()
);
alter table public.shelf_shares enable row level security;
create policy "own select" on public.shelf_shares for select to authenticated using (user_id = auth.uid());
create policy "own insert" on public.shelf_shares for insert to authenticated with check (user_id = auth.uid());
create policy "own update" on public.shelf_shares for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own delete" on public.shelf_shares for delete to authenticated using (user_id = auth.uid());
revoke all on public.shelf_shares from anon;

-- Lectura pública: solo con el código y solo si está activada. Devuelve nombre, decoración y cantidad de regalos; nada más.
create or replace function public.get_shelf(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', display_name, 'layout', layout, 'gifts', gifts)
  from public.shelf_shares
  where code = p_code and enabled
  limit 1;
$$;
revoke all on function public.get_shelf(text) from public;
grant execute on function public.get_shelf(text) to anon, authenticated;
