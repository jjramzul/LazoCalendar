-- Regalo único: un calendario de un solo regalo (type = 'unico'). Aplicada en producción el 2026-12-28.
-- Comparte los cupos con los calendarios y tiene precio propio: US$1.99. La función wompi (v9) ya cobra con este precio.
alter table public.calendars drop constraint calendars_type_check;
alter table public.calendars add constraint calendars_type_check
  check (type in ('adviento','cumpleanos','personalizado','unico'));

-- create_calendar es larga y solo cambian la lista de tipos y la cantidad: se parte de la definición viva para no pisar nada más.
do $$
declare d text := pg_get_functiondef('public.create_calendar(text,text,text,text,date,text,integer,boolean,boolean,text,integer)'::regprocedure); n text;
begin
  n := replace(d, $a$p_type not in ('adviento','cumpleanos','personalizado')$a$, $a$p_type not in ('adviento','cumpleanos','personalizado','unico')$a$);
  if n = d then raise exception 'create_calendar cambió: no encontré la lista de tipos'; end if;
  d := n;
  n := replace(d, $a$  if p_gift_count < 1 or$a$, $a$  if p_type = 'unico' and p_gift_count <> 1 then raise exception 'cantidad invalida'; end if;
  if p_gift_count < 1 or$a$);
  if n = d then raise exception 'create_calendar cambió: no encontré la cantidad'; end if;
  execute n;
end $$;

insert into public.app_config (key, value) values ('single_gift_price_usd_cents', '199') on conflict (key) do nothing;

-- quote_calendar recibe además qué se va a desbloquear. Sin p_code cotiza un calendario, como antes.
do $$
declare d text := pg_get_functiondef('public.quote_calendar(text)'::regprocedure); n text;
begin
  n := replace(d, $a$quote_calendar(p_coupon text DEFAULT NULL::text)$a$, $a$quote_calendar(p_coupon text DEFAULT NULL::text, p_code text DEFAULT NULL::text)$a$);
  if n = d then raise exception 'quote_calendar cambió: parámetros'; end if;
  d := n;
  n := replace(d, $a$ppct int := 0;
begin$a$, $a$ppct int := 0; v_type text;
begin$a$);
  if n = d then raise exception 'quote_calendar cambió: variables'; end if;
  d := n;
  n := replace(d, $a$  select value::int into price from public.app_config where key='calendar_price_usd_cents';$a$,
    $a$  if p_code is not null then
    select type into v_type from public.calendars where gift_code = upper(regexp_replace(p_code,'\s','','g')) and owner_id = uid;
  end if;
  select value::int into price from public.app_config where key = case when v_type = 'unico' then 'single_gift_price_usd_cents' else 'calendar_price_usd_cents' end;$a$);
  if n = d then raise exception 'quote_calendar cambió: precio'; end if;
  d := n;
  n := replace(d, $a$'promo_percent',ppct)$a$, $a$'promo_percent',ppct,'type',v_type)$a$);
  if n = d then raise exception 'quote_calendar cambió: respuesta'; end if;
  drop function public.quote_calendar(text);
  execute n;
  revoke all on function public.quote_calendar(text, text) from public, anon;
  grant execute on function public.quote_calendar(text, text) to authenticated, service_role;

  d := pg_get_functiondef('public.buy_calendar(text,text)'::regprocedure);
  n := replace(d, 'public.quote_calendar(v_code)', 'public.quote_calendar(v_code, p_code)');
  if n = d then raise exception 'buy_calendar cambió: cotización'; end if;
  execute n;
end $$;
