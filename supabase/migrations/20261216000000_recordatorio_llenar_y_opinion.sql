-- Dos mejoras. Solo agrega objetos nuevos: no cambia tablas ni funciones existentes.
--  1) Recordatorio al creador el día antes de que se abra un regalo vacío (Edge Function remind-fill).
--  2) Una sola pregunta de opinión al creador dentro de la app.

-- ========== 1) Recordatorio de regalo vacío ==========

-- Un aviso por regalo, como máximo. También sirve de "candado" para que dos corridas no lo manden dos veces.
create table if not exists public.fill_reminders (
  gift_id uuid primary key references public.gifts(id) on delete cascade,
  sent_at timestamptz not null default now()
);
alter table public.fill_reminders enable row level security; -- sin políticas: solo service role

-- Misma regla que isFilled() en src/components/Panel.tsx (lo que el panel marca como "Falta llenar").
create or replace function public._gift_filled(g public.gifts)
returns boolean
language sql
immutable
set search_path to 'public'
as $$
  select case
    when g.kind in ('foto', 'audio') then jsonb_typeof(g.content->'media') = 'array' and jsonb_array_length(g.content->'media') > 0
    when g.kind in ('spotify', 'video') then coalesce(g.content->>'url', '') <> ''
    else length(trim(g.body)) > 0
  end
$$;

-- Regalos vacíos que se abren en las próximas 24 h, de calendarios con avisos activados
-- y que no están abandonados (tienen al menos un regalo lleno).
create or replace function public.gifts_to_fill()
returns table(gift_id uuid, "position" int, unlock_at timestamptz, calendar_id uuid, gift_code text, title text, to_name text, timezone text, owner_id uuid, recovery_email text)
language sql
security definer
set search_path to 'public'
as $$
  select g.id, g.position, public._unlock_at(c, g.position), c.id, c.gift_code, c.title, c.to_name, c.timezone, c.owner_id, c.recovery_email
  from public.calendars c
  join public.gifts g on g.calendar_id = c.id
  where c.notify_email
    and public._unlock_at(c, g.position) > now()
    and public._unlock_at(c, g.position) <= now() + interval '24 hours'
    and not public._gift_filled(g)
    and not exists (select 1 from public.fill_reminders r where r.gift_id = g.id)
    and exists (select 1 from public.gifts g2 where g2.calendar_id = c.id and public._gift_filled(g2))
  order by c.id, g.position
  limit 100
$$;
revoke all on function public.gifts_to_fill() from public, anon, authenticated;

-- ========== 2) Pregunta de opinión al creador ==========

create table if not exists public.creator_feedback (
  id bigint generated always as identity primary key,
  calendar_id uuid not null references public.calendars(id) on delete cascade,
  user_id uuid,
  trigger text not null check (trigger in ('share', 'reaction')),
  score smallint check (score between 0 and 10), -- null = la cerró sin responder
  created_at timestamptz not null default now()
);
create unique index if not exists creator_feedback_calendar_uniq on public.creator_feedback (calendar_id);
alter table public.creator_feedback enable row level security; -- sin políticas: se escribe solo por RPC

-- Solo el creador: dueño con sesión o quien tiene la contraseña del calendario (misma regla que editar).
create or replace function public.submit_feedback(p_code text, p_password text, p_trigger text, p_score int)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $$
declare c public.calendars; v text;
begin
  if p_trigger not in ('share', 'reaction') then return jsonb_build_object('error', 'bad_trigger'); end if;
  if p_score is not null and (p_score < 0 or p_score > 10) then return jsonb_build_object('error', 'bad_score'); end if;
  select * into c from public.calendars where gift_code = upper(regexp_replace(p_code, '\s', '', 'g'));
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  v := public._auth(c, p_password);
  if v <> 'ok' then return jsonb_build_object('error', 'bad_password'); end if;
  insert into public.creator_feedback (calendar_id, user_id, trigger, score)
  values (c.id, auth.uid(), p_trigger, p_score)
  on conflict (calendar_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.submit_feedback(text, text, text, int) to anon, authenticated;

-- ========== Cron (correr aparte, cambiando <ANON_KEY> por la misma clave que usa remind-share-hourly) ==========
-- select cron.schedule('remind-fill-hourly', '17 * * * *', $$
--   select net.http_post(
--     url := 'https://idwglmhxqlswjfisarbc.supabase.co/functions/v1/remind-fill',
--     headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer <ANON_KEY>'),
--     body := '{}'::jsonb)
-- $$);
