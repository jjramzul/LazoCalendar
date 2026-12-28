-- Uno gratis por cuenta, sea calendario, regalo único o Wrapped. Va después de 20261228170000_regalo_unico.sql. Aplicada en producción el 2026-12-28.
-- Calendario y regalo único lo usan al crearse; el Wrapped, al desbloquearse.
-- Quien ya creó su calendario gratis ya lo usó. Los cupos comprados (max_calendars) siguen valiendo solo para calendarios y regalos únicos.

create or replace function public._free_used(p_uid uuid) returns integer
 language sql stable security definer set search_path to 'public'
as $f$
  select (select count(*) from public.calendars where owner_id = p_uid and paid_at is not null and purchase_id is null)::int
       + (select count(*) from public.purchases where user_id = p_uid and kind = 'wrapped' and fulfilled_at is not null and paid_cents = 0 and coupon_code is null)::int
$f$;
revoke all on function public._free_used(uuid) from public, anon, authenticated;

create or replace function pg_temp.parche(p_fn regprocedure, p_from text, p_to text) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(p_fn);
begin
  if position(p_from in d) = 0 then raise exception '% cambió: no encuentro «%»', p_fn, left(p_from, 60); end if;
  execute replace(d, p_from, p_to);
end $f$;

do $$
declare
  cc regprocedure := 'public.create_calendar(text,text,text,text,date,text,integer,boolean,boolean,text,integer)';
  mc regprocedure := 'public.my_calendars()';
  wq regprocedure := 'public.wrap_quote(uuid,text)';
  wb regprocedure := 'public.wrap_buy_free(uuid,text)';
begin
  perform pg_temp.parche(cc, 'select max_calendars into lim from public.profiles where user_id = uid;', 'select max_calendars into lim from public.profiles where user_id = uid for update;');
  perform pg_temp.parche(cc, 'if cnt_paid < lim then', 'if public._free_used(uid) < lim then');

  perform pg_temp.parche(mc, $a$greatest(lim - paid, 0)$a$, $a$greatest(lim - public._free_used(uid), 0), 'free_available', public._free_used(uid) = 0$a$);

  -- El descuento «por haber creado un calendario» sigue siendo solo por calendarios.
  perform pg_temp.parche(wq, 'from public.calendars where owner_id = uid)', $a$from public.calendars where owner_id = uid and type <> 'unico')$a$);
  -- Con el gratis disponible no se cobra ni se gasta un cupón.
  perform pg_temp.parche(wq, $a$  base := case when has_cal$a$, $a$  if public._free_used(uid) = 0 then
    return jsonb_build_object('price',price,'final',0,'percent',100,'has_calendar',has_cal,'coupon',null,'promo_percent',0,'currency','USD','wrap_id',w.id,'free_gift',true);
  end if;
  base := case when has_cal$a$);

  -- El bloqueo del perfil evita usar el gratis dos veces a la vez.
  perform pg_temp.parche(wb, '  if v_code is not null then perform 1', $a$  insert into public.profiles(user_id) values (uid) on conflict do nothing;
  perform 1 from public.profiles where user_id = uid for update;
  if v_code is not null then perform 1$a$);
  perform pg_temp.parche(wb, $a$  insert into public.purchases(user_id,kind,wrap_id,price_cents,percent,coupon_code,paid_cents,status,simulated,currency)$a$, $a$  v_code := q->>'coupon';
  insert into public.purchases(user_id,kind,wrap_id,price_cents,percent,coupon_code,paid_cents,status,simulated,currency,receipt_sent_at)$a$);
  perform pg_temp.parche(wb, $a$'pending',false,'USD')$a$, $a$'pending',false,'USD', case when (q->>'free_gift')::boolean then now() end)$a$);
end $$;
