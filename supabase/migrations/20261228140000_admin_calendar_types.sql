-- Métricas del admin: calendarios creados por tipo (en el periodo y en total).
create or replace function public.admin_calendar_types(p_days integer default 30)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days,30), 36500)));
begin
  if not public.is_admin() then return jsonb_build_object('error','forbidden'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('type', type, 'n', n, 'users', users, 'total', total) order by total desc, type) from (
    select type, count(*) as total,
      count(*) filter (where created_at >= since) as n,
      count(distinct owner_id) filter (where created_at >= since) as users
    from public.calendars group by type) t), '[]'::jsonb);
end $function$;

revoke all on function public.admin_calendar_types(integer) from public, anon;
grant execute on function public.admin_calendar_types(integer) to authenticated, service_role;
