-- Imprimir lo que sea con una sola orden: la lámpara de un pedido, una del catálogo, la que alguien mandó por mensaje.
-- Una pieza puede ser de un pedido o andar suelta: en ese caso trae su propio código y su nombre.

alter table public.piezas alter column partida_id drop not null;
alter table public.piezas
  add column codigo text check (codigo ~ '^SK[12]-[0-9A-Z-]+$' and length(codigo) <= 900),
  add column titulo text check (length(btrim(titulo)) between 1 and 60),
  add column lote uuid, -- las que se mandaron juntas: la pantalla y su base
  add column modelo_id text references public.modelos (id) on delete set null, -- si es para el estante, de cuál
  add constraint de_un_pedido_o_suelta check ((partida_id is null) = (codigo is not null and titulo is not null and lote is not null));
create index piezas_lote on public.piezas (lote) where lote is not null;
create index piezas_modelo on public.piezas (modelo_id) where modelo_id is not null;
comment on column public.piezas.codigo is 'Solo en las sueltas: la lámpara, sin pasar por un pedido';
comment on column public.piezas.titulo is 'Solo en las sueltas: cómo se llama en la cola';
comment on column public.piezas.lote is 'Solo en las sueltas: la pantalla y su base comparten lote';
comment on column public.piezas.modelo_id is 'Solo en las sueltas: al salir completa, suma una al estante de este modelo';

create or replace function public.empieza_pieza(p_pieza bigint, p_rollo bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_pedido bigint; v_estado public.estado_pedido; z public.piezas; r public.rollos;
begin
  perform privado.exige_equipo();
  select x.pedido_id into v_pedido from public.piezas q join public.partidas x on x.id = q.partida_id where q.id = p_pieza;
  if v_pedido is not null then
    select estado into v_estado from public.pedidos where id = v_pedido for update;
    if v_estado not in ('en_cola', 'imprimiendo', 'acabados') then raise exception 'Ese pedido todavía no está en la cola' using errcode = 'P0409'; end if;
  end if;
  if exists (select 1 from public.piezas where estado = 'imprimiendo') then raise exception 'La impresora todavía tiene otra pieza, dinos primero cómo salió' using errcode = 'P0409'; end if;
  select * into z from public.piezas where id = p_pieza for update;
  if not found then raise exception 'Esa pieza no existe' using errcode = 'P0404'; end if;
  if p_rollo is not null then
    select * into r from public.rollos where id = p_rollo and activo;
    if not found then raise exception 'Ese rollo ya no está' using errcode = 'P0404'; end if;
    if r.quedan < z.gramos then raise exception 'A ese rollo le quedan % g y la pieza lleva %', round(r.quedan), round(z.gramos) using errcode = 'P0409'; end if;
  end if;
  update public.piezas set estado = 'imprimiendo', rollo_id = p_rollo, capa = 0 where id = p_pieza;
  if v_pedido is not null and v_estado <> 'imprimiendo' then update public.pedidos set estado = 'imprimiendo' where id = v_pedido; end if;
end $$;

create or replace function privado.cierra_pieza(p_pieza bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare z public.piezas; v_pedido bigint;
begin
  update public.piezas set estado = 'lista' where id = p_pieza and estado in ('imprimiendo', 'en_cola') returning * into z;
  if not found then raise exception 'Esa pieza ya no está imprimiéndose' using errcode = 'P0409'; end if;
  if z.rollo_id is not null and z.gramos > 0 then insert into public.rollo_movimientos (rollo_id, pieza_id, tipo, gramos) values (z.rollo_id, z.id, 'impresion', -z.gramos); end if;
  update public.ordenes set estado = 'terminada' where pieza_id = z.id and estado in ('pedida', 'tomada', 'imprimiendo');
  if z.partida_id is null then
    -- salió completa: si era para el estante, ya hay una más
    if z.modelo_id is not null and not exists (select 1 from public.piezas where lote = z.lote and estado in ('en_cola', 'imprimiendo')) then
      update public.modelos set existencias = existencias + 1 where id = z.modelo_id and existencias is not null;
    end if;
    return;
  end if;
  select pedido_id into v_pedido from public.partidas where id = z.partida_id;
  perform 1 from public.pedidos where id = v_pedido for update;
  if not exists (select 1 from public.piezas q join public.partidas x on x.id = q.partida_id where x.pedido_id = v_pedido and q.estado in ('en_cola', 'imprimiendo')) then
    update public.pedidos set estado = 'acabados' where id = v_pedido and estado in ('en_cola', 'imprimiendo');
  end if;
end $$;

create or replace function public.falla_pieza(p_pieza bigint, p_gramos numeric, p_nota text default '') returns bigint
language plpgsql security definer set search_path = '' as $$
declare z public.piezas; v_nueva bigint;
begin
  perform privado.exige_equipo();
  update public.piezas set estado = 'fallo', nota = coalesce(p_nota, '') where id = p_pieza and estado = 'imprimiendo' returning * into z;
  if not found then raise exception 'Esa pieza no se está imprimiendo' using errcode = 'P0409'; end if;
  if z.rollo_id is not null and p_gramos > 0 then insert into public.rollo_movimientos (rollo_id, pieza_id, tipo, gramos, nota) values (z.rollo_id, z.id, 'falla', -least(p_gramos, z.gramos), coalesce(p_nota, '')); end if;
  update public.ordenes set estado = 'cancelada' where pieza_id = z.id and estado in ('pedida', 'tomada', 'imprimiendo');
  insert into public.piezas (partida_id, nombre, colores, gramos, minutos, capas, intento, codigo, titulo, lote, modelo_id)
    values (z.partida_id, z.nombre, z.colores, z.gramos, z.minutos, z.capas, z.intento + 1, z.codigo, z.titulo, z.lote, z.modelo_id) returning id into v_nueva;
  insert into public.historial (pedido_id, que, detalle) select pedido_id, 'fallo', z.nombre from public.partidas where id = z.partida_id;
  return v_nueva;
end $$;

/* Los dos clics. El primero abre la hoja y el segundo es este: dice que la cama está limpia y arranca.
   { cama_limpia, rollo, sale?, y una de estas: pieza | pedido | codigo + titulo + piezas [+ modelo] }
   `sale` es la que se acaba de sacar de la cama. `forma`: nomás se pone en la cola, porque la impresora está ocupada. */
create function public.imprime_ya(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_pieza bigint := nullif(p ->> 'pieza', '')::bigint; v_pedido bigint := nullif(p ->> 'pedido', '')::bigint; v_rollo bigint := nullif(p ->> 'rollo', '')::bigint;
  v_forma boolean := coalesce((p ->> 'forma')::boolean, false); v_lote uuid; v_viva boolean; v_estado public.estado_pedido; v_pago public.forma_pago;
begin
  perform privado.exige_equipo();
  if not v_forma and (p ->> 'cama_limpia')::boolean is not true then raise exception 'Primero revisa que la cama esté limpia' using errcode = 'P0422'; end if;
  if nullif(p ->> 'sale', '') is not null and exists (select 1 from public.piezas where id = (p ->> 'sale')::bigint and estado = 'imprimiendo') then
    perform privado.cierra_pieza((p ->> 'sale')::bigint);
  end if;

  if v_pieza is null and v_pedido is null then
    if jsonb_typeof(p -> 'piezas') is distinct from 'array' or jsonb_array_length(p -> 'piezas') not between 1 and 20 then raise exception 'Falta decir qué se imprime' using errcode = 'P0422'; end if;
    v_lote := gen_random_uuid();
    insert into public.piezas (nombre, colores, gramos, minutos, capas, codigo, titulo, lote, modelo_id)
      select left(btrim(z ->> 'nombre'), 60), array(select jsonb_array_elements_text(z -> 'colores')), (z ->> 'gramos')::numeric, (z ->> 'minutos')::int, (z ->> 'capas')::int,
        p ->> 'codigo', coalesce(nullif(left(btrim(p ->> 'titulo'), 60), ''), 'Lámpara suelta'), v_lote, (select id from public.modelos where id = p ->> 'modelo')
      from jsonb_array_elements(p -> 'piezas') with ordinality as q (z, n) order by n;
    select id into v_pieza from public.piezas where lote = v_lote order by id limit 1;
  else
    if v_pedido is null then select x.pedido_id into v_pedido from public.piezas z join public.partidas x on x.id = z.partida_id where z.id = v_pieza; end if;
    if v_pedido is not null then
      select estado, forma into v_estado, v_pago from public.pedidos where id = v_pedido for update;
      if not found then raise exception 'Ese pedido no existe' using errcode = 'P0404'; end if;
      if v_estado = 'nuevo' and v_pago <> 'efectivo' then raise exception 'Ese pedido todavía no está pagado' using errcode = 'P0409'; end if;
      if v_estado in ('nuevo', 'pagado') then perform public.pasa_a(v_pedido, 'en_cola'); end if;
      if v_pieza is null then
        select z.id into v_pieza from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = v_pedido and z.estado = 'en_cola' order by x.id, z.id limit 1;
        if v_pieza is null then raise exception 'Ese pedido ya no tiene nada por imprimir' using errcode = 'P0409'; end if;
      end if;
    end if;
  end if;
  if v_forma then return jsonb_build_object('pieza', v_pieza, 'puente', false, 'formada', true); end if;

  -- con el puente abierto se manda sola; si no, se apunta como que alguien la puso a mano
  select exists (select 1 from public.puentes where activo and visto_en > now() - interval '2 minutes') into v_viva;
  if v_viva then perform public.manda_imprimir(v_pieza, v_rollo, true);
  else perform public.empieza_pieza(v_pieza, v_rollo); end if;
  return jsonb_build_object('pieza', v_pieza, 'puente', v_viva);
end $$;

/* Una suelta que todavía no empieza se puede quitar de la cola. Las de un pedido se van con su pedido. */
create function public.quita_suelta(p_pieza bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  update public.piezas set estado = 'cancelada' where id = p_pieza and partida_id is null and estado = 'en_cola';
  if not found then raise exception 'Esa pieza ya no se puede quitar' using errcode = 'P0409'; end if;
end $$;

-- Lo que se lleva el puente: ahora también las sueltas, de qué material es el rollo y, si va en un solo color, el rollo que se escogió.
create or replace function public.puente_late(p_clave text, p_estado jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v uuid := privado.puente(p_clave); o record;
begin
  if v is null then raise exception 'Ese puente no está dado de alta' using errcode = '42501'; end if;
  update public.puentes set visto_en = now(), estado = coalesce(p_estado, '{}') where id = v;
  select q.id, q.tipo, q.pieza_id into o from public.ordenes q where q.estado = 'pedida' and q.creado_en > now() - interval '30 minutes' order by (q.tipo = 'imprimir'), q.id limit 1 for update skip locked;
  if not found then return null; end if;
  update public.ordenes set estado = case when o.tipo = 'imprimir' then 'tomada' else 'terminada' end where id = o.id;
  return (select jsonb_build_object('orden', o.id, 'tipo', o.tipo, 'pieza', z.id, 'nombre', z.nombre, 'colores', z.colores, 'folio', coalesce(p.folio, 'SUELTA'), 'titulo', coalesce(x.nombre, z.titulo),
      'codigo', coalesce(x.codigo, z.codigo), 'colores_partida', coalesce(x.colores, z.colores), 'material', r.material,
      'ranuras', case when r.ranura is not null and cardinality(z.colores) = 1 then jsonb_build_object(z.colores[1], r.ranura)
        else (select jsonb_object_agg(k.color_id, k.ranura) from public.rollos k where k.activo and k.ranura is not null and k.color_id = any (z.colores)) end,
      'catalogo', (select jsonb_agg(to_jsonb(c)) from public.colores c))
    from public.piezas z left join public.partidas x on x.id = z.partida_id left join public.pedidos p on p.id = x.pedido_id left join public.rollos r on r.id = z.rollo_id where z.id = o.pieza_id);
end $$;

/* Para el aviso al celular: qué salió y qué sigue de lo mismo. */
create function public.que_salio(p_orden bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', z.nombre, 'titulo', coalesce(x.nombre, z.titulo), 'dice', o.dice,
    'sigue', (select q.nombre from public.piezas q left join public.partidas y on y.id = q.partida_id where q.estado = 'en_cola' and (q.lote = z.lote or y.pedido_id = x.pedido_id) order by q.id limit 1))
  from public.ordenes o join public.piezas z on z.id = o.pieza_id left join public.partidas x on x.id = z.partida_id where o.id = p_orden
$$;

revoke all on function public.imprime_ya(jsonb), public.quita_suelta(bigint), public.que_salio(bigint) from public, anon, authenticated;
grant execute on function public.imprime_ya(jsonb), public.quita_suelta(bigint) to authenticated;
grant execute on function public.que_salio(bigint) to service_role;

-- ── Lo que lleva grabado ───────────────────────────────────────────────────────────────
/* Una lámpara puede decir lo que su dueño quiera, pero con groserías no sale en la repisa. Quien la lee y la marca es el servidor, que
   sabe descifrar el código. Aquí se cuida que nadie se la salte después, desde la liga de su pedido. */
create function privado.solo_las_que_se_pueden_ver() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.publica and coalesce((new.diseno ->> 'sin_ensenar')::boolean, false) then
    raise exception 'Con lo que lleva grabado no puede ser pública. Déjala privada y te la hacemos igual.' using errcode = 'P0422';
  end if;
  return new;
end $$;
create trigger solo_las_que_se_pueden_ver before insert or update of publica, diseno on public.partidas for each row execute function privado.solo_las_que_se_pueden_ver();
