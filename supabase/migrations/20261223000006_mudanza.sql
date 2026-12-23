-- Traer a los clientes que ya había en otro lado (el archivo de clientes de Shopify, o una lista).
-- No pisa a quien ya está: solo llena lo que faltaba. Quien no aceptó mensajes allá, aquí tampoco.
create function public.trae_clientes(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_nuevos int; v_ya int; v_total int;
begin
  if not privado.es_dueno() then raise exception 'Solo quien administra puede traer clientes' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) > 5000 then raise exception 'Trae de 5,000 en 5,000' using errcode = 'P0422'; end if;
  create temp table llegan on commit drop as
    select distinct on (tel) tel, nombre, correo, avisos, nota from (
      select privado.telefono(x ->> 'telefono') as tel, left(btrim(coalesce(x ->> 'nombre', '')), 80) as nombre, nullif(left(btrim(coalesce(x ->> 'correo', '')), 120), '') as correo,
        coalesce((x ->> 'avisos')::boolean, false) as avisos, left(btrim(coalesce(x ->> 'nota', '')), 300) as nota
      from jsonb_array_elements(p) x) q
    where tel ~ '^[0-9]{10}$' and tel !~ '^(.)\1{9}$' and length(nombre) >= 2
    order by tel, avisos desc;
  select count(*) into v_total from llegan;
  select count(*) into v_ya from llegan l join public.clientes c on c.telefono = l.tel;
  insert into public.clientes as c (nombre, telefono, correo, avisos, nota) select nombre, tel, correo, avisos, nota from llegan
  on conflict (telefono) do update set correo = coalesce(c.correo, excluded.correo), nota = case when c.nota = '' then excluded.nota else c.nota end;
  v_nuevos := v_total - v_ya;
  return jsonb_build_object('nuevos', v_nuevos, 'ya', v_ya, 'sin_telefono', jsonb_array_length(p) - v_total);
end $$;
revoke all on function public.trae_clientes(jsonb) from public, anon, authenticated;
grant execute on function public.trae_clientes(jsonb) to authenticated;
