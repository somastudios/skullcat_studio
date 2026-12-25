-- El gato se prende con lámparas compradas: la que dibujaste agarra su luz en cuanto se paga, y si el pedido se cancela la suelta.
-- El sello tiene 729 luces. Al llenarse, la 730 ya es la primera del segundo Skullcat, y el primero se queda como está.

alter table public.pedidos add column apodo text not null default '' check (length(apodo) <= 20); -- con qué nombre sale su luz
alter table public.partidas add column luz_id uuid references public.disenos (id) on delete set null; -- la luz que prendió esta lámpara
create index partidas_luz on public.partidas (luz_id);

/* El primer lugar libre: si alguien canceló, el suyo lo toma quien sigue y al gato no le quedan huecos. */
create function privado.siguiente_luz() returns int
language sql stable security definer set search_path = '' as $$
  select min(n)::int from generate_series(1, (select coalesce(max(puesto), 0) + 1 from public.disenos)) n
  where not exists (select 1 from public.disenos d where d.puesto = n)
$$;

/* Desde la página ya no se prende nada: lo que se publica ahí es para mandarlo por liga. El estudio sí puede poner las suyas. */
create or replace function privado.prende_luz(p jsonb, p_estudio boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.disenos;
begin
  perform pg_advisory_xact_lock(7291); -- los lugares se reparten de uno en uno
  insert into public.disenos (codigo, diseno, nombre, autor, dedicatoria, padre, del_estudio, revisado, puesto)
  values (p ->> 'codigo', p -> 'diseno', left(btrim(coalesce(p ->> 'nombre', '')), 24), case when p_estudio then 'Skullcat Studio' else left(btrim(coalesce(p ->> 'autor', '')), 20) end, left(btrim(coalesce(p ->> 'dedicatoria', '')), 140),
    (select id from public.disenos where id = (p ->> 'padre')::uuid), p_estudio, p_estudio, case when p_estudio and coalesce((p ->> 'al_gato')::boolean, true) then privado.siguiente_luz() end)
  returning * into v;
  return jsonb_build_object('id', v.id, 'puesto', v.puesto);
end $$;

create function privado.luces_del_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare x public.partidas; v uuid;
begin
  if new.estado is not distinct from old.estado then return null; end if;
  if new.estado = 'cancelado' then
    update public.disenos set puesto = null, visible = false where id in (select luz_id from public.partidas where pedido_id = new.id);
    return null;
  end if;
  if new.pagado_en is null and new.estado <> 'entregado' then return null; end if; -- en efectivo se paga al entregar
  perform pg_advisory_xact_lock(7291); -- los lugares se reparten de uno en uno
  for x in select * from public.partidas where pedido_id = new.id and tipo = 'medida' and luz_id is null order by id loop
    insert into public.disenos (codigo, diseno, nombre, autor, padre, puesto)
    values (x.codigo, coalesce(x.diseno, '{}'), left(x.nombre, 24), new.apodo, x.diseno_id, privado.siguiente_luz()) returning id into v;
    update public.partidas set luz_id = v where id = x.id;
  end loop;
  return null;
end $$;
create trigger luces_del_pedido after update on public.pedidos for each row execute function privado.luces_del_pedido();

/* El pedido trae el apodo de quien compra. */
create or replace function public.crea_pedido(p jsonb, p_origen text default 'sin-ip') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.pedidos;
begin
  perform privado.limita('pedido:' || p_origen, 12, 3600);
  v := privado.crea(p || '{"origen":"pagina"}');
  update public.pedidos set llego = privado.puerta(p ->> 'llego'), apodo = left(btrim(coalesce(p ->> 'apodo', '')), 20) where id = v.id and llego is null;
  return privado.para_quien_pide(v);
end $$;

/* Lo que ve quien tiene la liga de su pedido. Sin teléfono ni dirección: las ligas se comparten. */
create or replace function public.seguir(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'folio', p.folio, 'estado', p.estado, 'entrega', p.entrega, 'nombre', split_part(c.nombre, ' ', 1),
    'subtotal', p.subtotal_centavos, 'envio', p.envio_centavos, 'descuento', p.descuento_centavos, 'total', p.total_centavos,
    'pagado', (select coalesce(sum(g.centavos), 0) from public.pagos g where g.pedido_id = p.id and g.estado = 'aprobado'),
    'en_revision', exists (select 1 from public.pagos g where g.pedido_id = p.id and g.estado = 'en_revision'),
    'forma', p.forma,
    'banco', case when p.forma = 'transferencia' and p.estado = 'nuevo' then (select k.publico from public.cobros k where k.forma = 'transferencia' and k.activo) end,
    'prometido', p.prometido, 'paqueteria', p.paqueteria, 'guia', p.guia, 'regalo', p.regalo is not null,
    'creado_en', p.creado_en, 'pagado_en', p.pagado_en, 'listo_en', p.listo_en, 'entregado_en', p.entregado_en,
    'partidas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', x.nombre, 'codigo', x.codigo, 'colores', x.colores, 'cantidad', x.cantidad, 'precio', x.precio_centavos, 'modelo', x.modelo_id, 'luz', (select d.puesto from public.disenos d where d.id = x.luz_id and d.visible),
      'capas', z.capas, 'capa', z.capa, 'piezas', z.n, 'listas', z.listas, 'imprimiendo', z.imprimiendo) order by x.id), '[]')
      from public.partidas x
      left join lateral (select sum(q.capas) as capas, sum(q.capa) as capa, count(*) as n, count(*) filter (where q.estado = 'lista') as listas, bool_or(q.estado = 'imprimiendo') as imprimiendo
        from public.piezas q where q.partida_id = x.id and q.estado in ('en_cola', 'imprimiendo', 'lista')) z on true
      where x.pedido_id = p.id))
  from public.pedidos p join public.clientes c on c.id = p.cliente_id where p.token = p_token
$$;
