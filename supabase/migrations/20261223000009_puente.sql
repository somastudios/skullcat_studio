-- El puente pregunta si su orden sigue viva antes de arrancar la máquina, y se entera de los colores que dio de alta el estudio.

-- Ahora contesta: true si la orden seguía viva, false si alguien ya la canceló. Con false, no se imprime.
drop function public.puente_cuenta(text, bigint, text, int, int, text);
create function public.puente_cuenta(p_clave text, p_orden bigint, p_estado text, p_capa int default null, p_capas int default null, p_dice text default '') returns boolean
language plpgsql security definer set search_path = '' as $$
declare v uuid := privado.puente(p_clave); o public.ordenes;
begin
  if v is null then raise exception 'Ese puente no está dado de alta' using errcode = '42501'; end if;
  update public.ordenes set estado = p_estado, dice = coalesce(p_dice, '') where id = p_orden and estado in ('tomada', 'imprimiendo') returning * into o;
  if not found then return false; end if;
  if p_capa is not null then update public.piezas set capa = least(p_capa, coalesce(nullif(p_capas, 0), capas)), capas = coalesce(nullif(p_capas, 0), capas) where id = o.pieza_id and estado = 'imprimiendo'; end if;
  if p_estado = 'terminada' then perform privado.cierra_pieza(o.pieza_id); end if;
  if p_estado = 'error' then insert into public.historial (pedido_id, que, detalle, quien) select x.pedido_id, 'impresora', coalesce(p_dice, ''), null from public.piezas z join public.partidas x on x.id = z.partida_id where z.id = o.pieza_id; end if;
  return true;
end $$;

create or replace function public.puente_late(p_clave text, p_estado jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v uuid := privado.puente(p_clave); o record;
begin
  if v is null then raise exception 'Ese puente no está dado de alta' using errcode = '42501'; end if;
  update public.puentes set visto_en = now(), estado = coalesce(p_estado, '{}') where id = v;
  select q.id, q.tipo, q.pieza_id into o from public.ordenes q where q.estado = 'pedida' and q.creado_en > now() - interval '30 minutes' order by (q.tipo = 'imprimir'), q.id limit 1 for update skip locked;
  if not found then return null; end if;
  update public.ordenes set estado = case when o.tipo = 'imprimir' then 'tomada' else 'terminada' end where id = o.id;
  return (select jsonb_build_object('orden', o.id, 'tipo', o.tipo, 'pieza', z.id, 'nombre', z.nombre, 'colores', z.colores, 'folio', p.folio, 'codigo', x.codigo, 'colores_partida', x.colores,
      'ranuras', (select jsonb_object_agg(r.color_id, r.ranura) from public.rollos r where r.activo and r.ranura is not null and r.color_id = any (z.colores)),
      'catalogo', (select jsonb_agg(to_jsonb(c)) from public.colores c))
    from public.piezas z join public.partidas x on x.id = z.partida_id join public.pedidos p on p.id = x.pedido_id where z.id = o.pieza_id);
end $$;

revoke all on function public.puente_cuenta(text, bigint, text, int, int, text), public.puente_late(text, jsonb) from public, anon, authenticated;
grant execute on function public.puente_cuenta(text, bigint, text, int, int, text), public.puente_late(text, jsonb) to service_role;
