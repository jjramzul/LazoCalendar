-- Estilo de la app elegido en el admin (Navidad, Año Nuevo…). Se guarda en app_config, junto al precio.
-- El código de la app decide qué estilos existen; si aquí hay uno que no conoce, usa el navideño.
insert into public.app_config (key, value) values ('app_theme', 'navidad') on conflict (key) do nothing;

create or replace function public.active_theme()
returns text
language sql
stable security definer
set search_path to 'public'
as $function$
  select coalesce((select value from public.app_config where key = 'app_theme'), 'navidad')
$function$;

create or replace function public.admin_set_theme(p_theme text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare old text;
begin
  if not public.is_admin() then return jsonb_build_object('error','forbidden'); end if;
  if p_theme is null or p_theme !~ '^[a-z0-9-]{2,40}$' then return jsonb_build_object('error','bad_theme'); end if;
  select value into old from public.app_config where key = 'app_theme';
  insert into public.app_config (key, value) values ('app_theme', p_theme) on conflict (key) do update set value = excluded.value;
  insert into public.admin_log (user_id, action, detail) values (auth.uid(), 'theme_change', jsonb_build_object('from', old, 'to', p_theme));
  return jsonb_build_object('ok', true);
end $function$;

revoke all on function public.active_theme() from public;
grant execute on function public.active_theme() to anon, authenticated, service_role;
revoke all on function public.admin_set_theme(text) from public, anon;
grant execute on function public.admin_set_theme(text) to authenticated, service_role;
