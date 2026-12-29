-- Panel admin: «pagados», «ingresos» y «% que pagó» cuentan solo ventas reales. Aplicada en producción el 2026-12-29.
-- Venta real = compra pagada, no simulada, cobrada por Wompi con más de USD 0 y de alguien que no es admin.
-- Los Wrapped desbloqueados sin cobro (el gratis por cuenta o un cupón al 100 %) se cuentan aparte como «compartidos gratis»,
-- y las compras de admins como «de prueba». No cambia nada de cómo se desbloquea para los usuarios.

create or replace function public._venta_real(p public.purchases) returns boolean
 language sql stable security definer set search_path to 'public'
as $f$
  select p.status = 'paid' and not p.simulated and p.paid_cents > 0 and p.provider = 'wompi'
     and not exists (select 1 from public.admins a where a.user_id = p.user_id)
$f$;
revoke all on function public._venta_real(public.purchases) from public, anon, authenticated;

create or replace function public.admin_wrapped_metrics(p_days integer default 30)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days,30), 36500)));
begin
  if not public.is_admin() then return jsonb_build_object('error','forbidden'); end if;
  return jsonb_build_object(
    'since', since,
    'total', (select count(*) from public.wraps),
    'created', (select count(*) from public.wraps where created_at >= since),
    'creators', (select count(distinct owner_id) from public.wraps where created_at >= since),
    'creators_all', (select count(distinct owner_id) from public.wraps),
    'drafts', (select count(*) from public.wraps where status = 'borrador'),
    'paid_all', (select count(*) from public.wraps w join public.purchases p on p.id = w.purchase_id where w.status = 'pagado' and public._venta_real(p)),
    'paid', (select count(*) from public.wraps w join public.purchases p on p.id = w.purchase_id where w.status = 'pagado' and public._venta_real(p) and w.paid_at >= since),
    'paid_cohort', (select count(*) from public.wraps w join public.purchases p on p.id = w.purchase_id where w.status = 'pagado' and public._venta_real(p) and w.created_at >= since),
    'revenue', (select jsonb_build_object('n', count(*), 'cents', coalesce(sum(paid_cents),0))
                from public.purchases p where kind = 'wrapped' and public._venta_real(p) and created_at >= since),
    'revenue_all', (select jsonb_build_object('n', count(*), 'cents', coalesce(sum(paid_cents),0))
                from public.purchases p where kind = 'wrapped' and public._venta_real(p)),
    -- Desbloqueados sin cobro por alguien que no es admin: el gratis por cuenta o un cupón al 100 %.
    'free', (select count(*) from public.wraps w join public.purchases p on p.id = w.purchase_id
             where w.status = 'pagado' and p.paid_cents = 0 and w.paid_at >= since
               and not exists (select 1 from public.admins a where a.user_id = p.user_id)),
    'free_coupon', (select count(*) from public.wraps w join public.purchases p on p.id = w.purchase_id
             where w.status = 'pagado' and p.paid_cents = 0 and p.coupon_code is not null and w.paid_at >= since
               and not exists (select 1 from public.admins a where a.user_id = p.user_id)),
    'tests', (select count(*) from public.wraps w join public.purchases p on p.id = w.purchase_id
             where w.status = 'pagado' and w.paid_at >= since
               and exists (select 1 from public.admins a where a.user_id = p.user_id)),
    'content', jsonb_build_object(
      'chat', (select count(*) from public.wraps where created_at >= since and data ? 'chat'),
      'photo', (select count(*) from public.wraps where created_at >= since and data ? 'photoPath'),
      'song', (select count(*) from public.wraps where created_at >= since and data ? 'song'),
      'letter', (select count(*) from public.wraps where created_at >= since and data ? 'letter'),
      'moments', (select count(*) from public.wraps where created_at >= since and jsonb_array_length(coalesce(data->'moments','[]'::jsonb)) > 0)
    ),
    'opens', (select count(*) from public.wrap_opens where opened_at >= since),
    'opened_wraps', (select count(distinct wrap_id) from public.wrap_opens where opened_at >= since),
    'opens_all', (select count(*) from public.wrap_opens),
    'by_coupon', coalesce((select jsonb_agg(x order by (x->>'n')::int desc) from (
        select jsonb_build_object('coupon', coalesce(coupon_code, 'sin cupón'), 'percent', max(percent), 'n', count(*), 'cents', coalesce(sum(paid_cents),0)) as x
        from public.purchases p where kind = 'wrapped' and public._venta_real(p) and created_at >= since
        group by coalesce(coupon_code, 'sin cupón')) s), '[]'::jsonb),
    'by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'created', c, 'paid', p, 'free', f) order by d) from (
        select d, sum(c) as c, sum(p) as p, sum(f) as f from (
          select (created_at at time zone 'America/Bogota')::date as d, 1 as c, 0 as p, 0 as f from public.wraps where created_at >= since
          union all
          select (w.paid_at at time zone 'America/Bogota')::date, 0,
                 case when public._venta_real(pu) then 1 else 0 end,
                 case when pu.paid_cents = 0 and not exists (select 1 from public.admins a where a.user_id = pu.user_id) then 1 else 0 end
          from public.wraps w join public.purchases pu on pu.id = w.purchase_id
          where w.status = 'pagado' and w.paid_at >= since) u
        group by d) t), '[]'::jsonb)
  );
end $function$;

create or replace function public.admin_metrics(p_days integer default 30)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days,30), 36500)));
begin
  if not public.is_admin() then return jsonb_build_object('error','forbidden'); end if;
  return jsonb_build_object(
    'since', since,
    'users', (select count(*) from public.profiles),
    'users_marketing', (select count(*) from public.profiles where marketing_consent),
    'calendars', (select count(*) from public.calendars),
    'paid', (select jsonb_build_object('n', count(*), 'cents', coalesce(sum(paid_cents),0)) from public.purchases p where public._venta_real(p) and created_at >= since),
    'paid_all', (select jsonb_build_object('n', count(*), 'cents', coalesce(sum(paid_cents),0)) from public.purchases p where public._venta_real(p)),
    'by_promo', coalesce((select jsonb_agg(x order by x->>'starts_at' desc) from (
        select jsonb_build_object('name', p.name, 'percent', p.percent, 'starts_at', p.starts_at, 'ends_at', p.ends_at,
          'n', count(pu.id), 'cents', coalesce(sum(pu.paid_cents),0)) as x
        from public.promotions p
        left join public.purchases pu on public._venta_real(pu) and pu.created_at >= p.starts_at and pu.created_at < p.ends_at
        group by p.id) s), '[]'::jsonb),
    'by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'n', n, 'cents', c) order by d) from (
        select (created_at at time zone 'America/Bogota')::date as d, count(*) as n, coalesce(sum(paid_cents),0) as c
        from public.purchases p where public._venta_real(p) and created_at >= since group by 1) t), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('event', event, 'place', place, 'tpl', tpl, 'n', n, 'users', u) order by event, place, tpl) from (
        select event, place, tpl, count(*) as n, count(distinct user_id) as u from public.upsell_events where created_at >= since group by 1,2,3) e), '[]'::jsonb),
    'emails', coalesce((select jsonb_agg(jsonb_build_object('campaign', campaign, 'n', n)) from (
        select campaign, count(*) as n from public.promo_emails group by 1) m), '[]'::jsonb)
  );
end $function$;

create or replace function public.admin_funnel(p_days integer default 30)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days,30), 36500)));
begin
  if not public.is_admin() then return jsonb_build_object('error','forbidden'); end if;
  return jsonb_build_object(
    'wrap_created', (select count(*) from wraps where created_at >= since),
    'wrap_edited', (select count(*) from wraps where created_at >= since and coalesce(data->'names'->>1,'') <> ''),
    'wrap_price_view', (select count(distinct wrap_id) from wrap_events where event='price_view' and wrap_id is not null and created_at >= since),
    'wrap_price_view_users', (select count(distinct owner_id) from wrap_events where event='price_view' and created_at >= since),
    'wrap_paid', (select count(*) from wraps w join purchases p on p.id = w.purchase_id where w.created_at >= since and w.status = 'pagado' and public._venta_real(p)),
    'wrap_free', (select count(*) from wraps w join purchases p on p.id = w.purchase_id where w.created_at >= since and w.status = 'pagado' and p.paid_cents = 0
                    and not exists (select 1 from admins a where a.user_id = p.user_id)),
    'chat_fail', (select count(*) from wrap_events where event='chat_parse_fail' and created_at >= since),
    'cal_created', (select count(*) from calendars where created_at >= since),
    'cal_extra_unpaid', (select count(*) from calendars c where created_at >= since and paid_at is null and exists (select 1 from calendars c0 where c0.owner_id = c.owner_id and c0.created_at < c.created_at)),
    -- Antes contaba todo calendario con paid_at, y el gratis de cada cuenta también lo tiene.
    'cal_extra_paid', (select count(*) from calendars c where c.created_at >= since
                        and exists (select 1 from purchases p where (p.id = c.purchase_id or p.calendar_id = c.id) and public._venta_real(p))),
    'cal_extra_owners', (select count(distinct owner_id) from calendars c where created_at >= since and exists (select 1 from calendars c0 where c0.owner_id = c.owner_id and c0.created_at < c.created_at))
  );
end $function$;
