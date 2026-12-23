-- Lo que se puede hacer. Tres puertas: el público, el servidor (funciones Edge) y el equipo.

create function privado.ajuste(p_clave text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select valor from public.ajustes where clave = p_clave
$$;

create function privado.pesos(p_centavos bigint) returns text
language sql immutable set search_path = '' as $$
  select '$' || replace(to_char(p_centavos / 100.0, 'FM999,999,990.00'), '.00', '')
$$;

/* Deja pasar `tope` veces por ventana de `segundos`. */
create function privado.limita(p_clave text, p_tope int, p_segundos int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_inicio timestamptz := to_timestamp(floor(extract(epoch from now()) / p_segundos) * p_segundos); v_n int;
begin
  insert into privado.ventanas as v (clave, inicio, n) values (p_clave, v_inicio, 1)
  on conflict (clave, inicio) do update set n = v.n + 1 returning v.n into v_n;
  if v_n = 1 then delete from privado.ventanas where inicio < now() - interval '2 days'; end if;
  if v_n > p_tope then raise exception 'Muchos intentos seguidos, espera un poco' using errcode = 'P0429'; end if;
end $$;

/* De dónde viene la llamada, para los límites. Se guarda revuelta: sirve para contar, no para saber quién es. */
create function privado.origen() returns text
language sql stable set search_path = '' as $$
  select left(encode(sha256(convert_to(coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'sin-ip'), 'UTF8')), 'hex'), 20)
  from (select nullif(current_setting('request.headers', true), '')::json as h) x
$$;
/* El mismo freno, para el servidor. */
create function public.frena(p_clave text, p_tope int, p_segundos int) returns void
language sql security definer set search_path = '' as $$ select privado.limita(p_clave, p_tope, p_segundos) $$;

create function privado.semana() returns timestamptz
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City'
$$;

-- ═══ El público ═════════════════════════════════════════════════════════════════════════════
/* Todo lo que la página necesita para abrir, en una sola llamada. */
create function public.tienda() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'negocio', privado.ajuste('negocio'),
    'tarifas', privado.ajuste('tarifas'),
    'envio', privado.ajuste('envio'),
    'tiempos', privado.ajuste('tiempos'),
    'textos', privado.ajuste('textos'),
    'gato', jsonb_build_object(
      'credito_pct', coalesce((privado.ajuste('gato') ->> 'credito_pct')::int, 0),
      'van', (select count(*) from public.disenos where visible and puesto is not null)),
    'semana', (
      select jsonb_build_object('tope', t.tope, 'quedan', greatest(0, t.tope - (
        select coalesce(sum(x.cantidad), 0)::int from public.partidas x join public.pedidos p on p.id = x.pedido_id
        where p.creado_en >= privado.semana() and p.estado <> 'cancelado' and not x.de_existencia)))
      from (select (privado.ajuste('capacidad') ->> 'por_semana')::int as tope) t where t.tope is not null),
    'cobros', (select coalesce(jsonb_agg(jsonb_build_object('forma', forma, 'modo', modo, 'dice', publico ->> 'dice') order by forma), '[]') from public.cobros where activo),
    'colores', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'numero', numero, 'nombre', nombre, 'plastico', plastico, 'luz', luz, 'orilla', orilla, 'activo', activo) order by numero), '[]') from public.colores),
    'modelos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'dice', dice, 'codigo', codigo, 'centavos', centavos, 'colores', colores, 'existencias', existencias, 'fotos', fotos, 'glb', archivo_glb) order by orden, id), '[]') from public.modelos where activo)
  )
$$;

/* Las luces del gato, por orden de llegada. */
create function public.gato(p_desde int default 0, p_limite int default 1000) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'p', d.puesto, 'n', d.nombre, 'a', d.autor, 'c', d.codigo, 'g', d.gustos, 'e', d.del_estudio) order by d.puesto), '[]')
  from (select * from public.disenos where visible and puesto > p_desde order by puesto limit least(greatest(p_limite, 1), 1000)) d
$$;

create function public.lampara(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'puesto', d.puesto, 'nombre', d.nombre, 'autor', d.autor, 'dedicatoria', d.dedicatoria, 'codigo', d.codigo, 'gustos', d.gustos,
    'estudio', d.del_estudio, 'creado_en', d.creado_en,
    'padre', (select jsonb_build_object('id', p.id, 'nombre', p.nombre, 'autor', p.autor) from public.disenos p where p.id = d.padre and p.visible and p.puesto is not null),
    'hijas', (select count(*) from public.disenos h where h.padre = d.id and h.visible and h.puesto is not null))
  from public.disenos d where d.id = p_id and d.visible
$$;

/* Prende o apaga un «me gusta». Uno por persona. Regresa cuántos lleva y si quedó puesto. */
create function public.me_gusta(p_id uuid, p_visitante text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_puesto boolean; v_n int; v_quien text := encode(sha256(convert_to(p_visitante, 'UTF8')), 'hex');
begin
  if length(coalesce(p_visitante, '')) not between 16 and 80 then raise exception 'Falta quién' using errcode = 'P0422'; end if;
  perform privado.limita('gusto:' || privado.origen(), 60, 600);
  if not exists (select 1 from public.disenos where id = p_id and visible and puesto is not null) then raise exception 'Esa lámpara ya no está' using errcode = 'P0404'; end if;
  delete from public.gustos where diseno_id = p_id and visitante = v_quien;
  v_puesto := not found;
  if v_puesto then insert into public.gustos (diseno_id, visitante) values (p_id, v_quien) on conflict do nothing; end if;
  select gustos into v_n from public.disenos where id = p_id;
  return jsonb_build_object('gustos', v_n, 'puesto', v_puesto);
end $$;

create function public.reportar(p_id uuid, p_visitante text, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(coalesce(p_visitante, '')) not between 16 and 80 then raise exception 'Falta quién' using errcode = 'P0422'; end if;
  perform privado.limita('reporte:' || privado.origen(), 10, 3600);
  insert into public.reportes (diseno_id, visitante, motivo)
  values (p_id, encode(sha256(convert_to(p_visitante, 'UTF8')), 'hex'), p_motivo) on conflict do nothing;
end $$;

/* Lo que ve quien tiene la liga de su pedido. Sin teléfono ni dirección: las ligas se comparten. */
create function public.seguir(p_token uuid) returns jsonb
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
    'partidas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', x.nombre, 'codigo', x.codigo, 'colores', x.colores, 'cantidad', x.cantidad, 'precio', x.precio_centavos, 'modelo', x.modelo_id,
      'capas', z.capas, 'capa', z.capa, 'piezas', z.n, 'listas', z.listas, 'imprimiendo', z.imprimiendo) order by x.id), '[]')
      from public.partidas x
      left join lateral (select sum(q.capas) as capas, sum(q.capa) as capa, count(*) as n, count(*) filter (where q.estado = 'lista') as listas, bool_or(q.estado = 'imprimiendo') as imprimiendo
        from public.piezas q where q.partida_id = x.id and q.estado in ('en_cola', 'imprimiendo', 'lista')) z on true
      where x.pedido_id = p.id))
  from public.pedidos p join public.clientes c on c.id = p.cliente_id where p.token = p_token
$$;

-- ═══ Los pedidos ════════════════════════════════════════════════════════════════════════════
create function privado.telefono(p text) returns text
language sql immutable set search_path = '' as $$
  select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10)
$$;

/* Lo pagado de un pedido alcanza para empezar: pasa solo a «pagado». */
create function privado.revisa_pagado(p_pedido bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.pedidos; v_pagado int; v_pide int;
begin
  select * into p from public.pedidos where id = p_pedido for update;
  if p.estado <> 'nuevo' then return; end if;
  select coalesce(sum(centavos), 0) into v_pagado from public.pagos where pedido_id = p_pedido and estado = 'aprobado';
  v_pide := ceil(p.total_centavos * coalesce((privado.ajuste('cobro') ->> 'anticipo_pct')::int, 100) / 100.0);
  if v_pagado >= v_pide then update public.pedidos set estado = 'pagado' where id = p_pedido; end if;
end $$;

/* Regresa al estante lo que se había apartado. */
create function privado.regresa_existencias(p_pedido bigint) returns void
language sql security definer set search_path = '' as $$
  update public.modelos m set existencias = m.existencias + x.n
  from (select modelo_id, sum(cantidad)::int as n from public.partidas where pedido_id = p_pedido and de_existencia group by 1) x
  where m.id = x.modelo_id and m.existencias is not null
$$;

/* Los que nadie pagó a tiempo sueltan lo que tenían apartado. */
create function privado.vence() returns int
language plpgsql security definer set search_path = '' as $$
declare v_horas int := (privado.ajuste('cobro') ->> 'horas_apartado')::int; r record; v_n int := 0;
begin
  if v_horas is null then return 0; end if;
  for r in select p.id from public.pedidos p where p.estado = 'nuevo' and p.forma <> 'efectivo' and p.creado_en < now() - make_interval(hours => v_horas)
    and not exists (select 1 from public.pagos g where g.pedido_id = p.id and g.estado in ('en_revision', 'aprobado')) order by p.id for update skip locked loop
    update public.pedidos set estado = 'cancelado', motivo_cancelacion = 'No se pagó a tiempo' where id = r.id;
    perform privado.regresa_existencias(r.id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

/* El corazón de un pedido. Lo llaman el servidor (con lo que calculó del código) y el panel.
   El precio de un modelo sale de aquí; el de una lámpara a la medida, de quien llama, que nunca es la página. */
create function privado.crea(p jsonb) returns public.pedidos
language plpgsql security definer set search_path = '' as $$
declare
  v public.pedidos; v_cliente bigint; v_tel text := privado.telefono(p #>> '{cliente,telefono}'); v_envio jsonb := privado.ajuste('envio');
  v_entrega public.tipo_entrega := (p ->> 'entrega')::public.tipo_entrega; v_sub int := 0; v_env int := 0; x jsonb; q jsonb; m public.modelos; v_partida bigint; v_precio int; v_cantidad int; v_origen public.origen_pedido := coalesce(p ->> 'origen', 'pagina')::public.origen_pedido;
  v_de_estante boolean;
begin
  select * into v from public.pedidos where llave = (p ->> 'llave')::uuid;
  if found then return v; end if;
  perform privado.vence();
  if v_tel !~ '^[0-9]{10}$' or (v_origen = 'pagina' and v_tel ~ '^(.)\1{9}$') then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'P0422'; end if;
  if p ->> 'forma' = 'efectivo' and v_entrega = 'envio' then raise exception 'En efectivo solo si pasas por ella' using errcode = 'P0422'; end if;
  if length(btrim(coalesce(p #>> '{cliente,nombre}', ''))) < 2 then raise exception 'Falta tu nombre' using errcode = 'P0422'; end if;
  if jsonb_typeof(p -> 'partidas') is distinct from 'array' or jsonb_array_length(p -> 'partidas') not between 1 and 12 then raise exception 'Un pedido lleva de 1 a 12 lámparas distintas' using errcode = 'P0422'; end if;
  if v_entrega = 'envio' and length(btrim(coalesce(p #>> '{direccion,calle}', ''))) < 4 then raise exception 'Falta la dirección' using errcode = 'P0422'; end if;
  if v_origen = 'pagina' and not exists (select 1 from public.cobros where forma = (p ->> 'forma')::public.forma_pago and activo) then
    raise exception 'Esa forma de pago no está disponible' using errcode = 'P0422';
  end if;

  insert into public.clientes as c (nombre, telefono, correo, avisos) values (btrim(p #>> '{cliente,nombre}'), v_tel, nullif(btrim(coalesce(p #>> '{cliente,correo}', '')), ''), coalesce((p #>> '{cliente,avisos}')::boolean, false))
  on conflict (telefono) do update set correo = coalesce(excluded.correo, c.correo), avisos = c.avisos or excluded.avisos returning c.id into v_cliente;
  if v_origen = 'pagina' and (select count(*) from public.pedidos where cliente_id = v_cliente and estado = 'nuevo' and creado_en > now() - interval '1 day') >= 5 then
    raise exception 'Ya hay varios pedidos sin pagar con ese teléfono' using errcode = 'P0429';
  end if;

  insert into public.pedidos (llave, cliente_id, origen, entrega, direccion, forma, subtotal_centavos, regalo, nota, prometido)
  values ((p ->> 'llave')::uuid, v_cliente, v_origen, v_entrega, case when v_entrega = 'envio' then p -> 'direccion' end, (p ->> 'forma')::public.forma_pago, 1, nullif(p -> 'regalo', 'null'), left(coalesce(btrim(p ->> 'nota'), ''), 500),
    (now() at time zone 'America/Mexico_City')::date + coalesce((privado.ajuste('tiempos') ->> 'max')::int, 10) * 7 / 5)
  on conflict (llave) do nothing returning * into v;
  if v.id is null then -- el mismo envío llegó dos veces a la vez
    select * into v from public.pedidos where llave = (p ->> 'llave')::uuid;
    return v;
  end if;

  for x in select * from jsonb_array_elements(p -> 'partidas') loop
    v_cantidad := coalesce((x ->> 'cantidad')::int, 1);
    if v_cantidad not between 1 and 20 then raise exception 'De una misma lámpara, máximo 20' using errcode = 'P0422'; end if;
    v_de_estante := false;
    if x ->> 'tipo' = 'modelo' then
      select * into m from public.modelos where id = x ->> 'modelo_id' and activo for update;
      if not found then raise exception 'Esa lámpara ya no está a la venta' using errcode = 'P0409'; end if;
      if not (x #>> '{colores,0}' = any (m.colores)) then raise exception '% no viene en ese color', m.nombre using errcode = 'P0422'; end if;
      if m.existencias is not null then
        if m.existencias < v_cantidad then raise exception '%', case when m.existencias = 0 then 'Se acabó la ' || m.nombre else 'De la ' || m.nombre || case when m.existencias = 1 then ' queda una' else ' quedan ' || m.existencias end end using errcode = 'P0409'; end if;
        update public.modelos set existencias = existencias - v_cantidad where id = m.id;
        v_de_estante := true;
      end if;
      v_precio := m.centavos;
    elsif x ->> 'tipo' = 'medida' then
      v_precio := (x ->> 'precio')::int;
      if coalesce(v_precio, 0) <= 0 or coalesce(x ->> 'codigo', '') !~ '^SK[12]-' then raise exception 'Esa lámpara no se pudo calcular' using errcode = 'P0422'; end if;
    else raise exception 'No sé qué lámpara es' using errcode = 'P0422'; end if;

    insert into public.partidas (pedido_id, tipo, modelo_id, diseno_id, nombre, codigo, diseno, colores, cantidad, precio_centavos, costo_centavos, gramos, minutos, de_existencia)
    values (v.id, x ->> 'tipo', case when x ->> 'tipo' = 'modelo' then m.id end, (select d.id from public.disenos d where d.id = (x ->> 'diseno_id')::uuid),
      case when x ->> 'tipo' = 'modelo' then m.nombre else coalesce(nullif(btrim(left(x ->> 'nombre', 24)), ''), 'Sin nombre') end,
      coalesce(x ->> 'codigo', m.codigo), x -> 'diseno', array(select jsonb_array_elements_text(x -> 'colores')), v_cantidad, v_precio,
      coalesce((x ->> 'costo')::int, 0), coalesce((x ->> 'gramos')::numeric, 0), coalesce((x ->> 'minutos')::int, 0), v_de_estante)
    returning id into v_partida;
    v_sub := v_sub + v_precio * v_cantidad;
    if not v_de_estante then
      for q in select * from jsonb_array_elements(coalesce(nullif(x -> 'piezas', 'null'), '[]')) loop
        insert into public.piezas (partida_id, nombre, colores, gramos, minutos, capas, estado)
        select v_partida, q ->> 'nombre' || case when v_cantidad > 1 then ' (' || n || ' de ' || v_cantidad || ')' else '' end, array(select jsonb_array_elements_text(q -> 'colores')),
          coalesce((q ->> 'gramos')::numeric, 0), coalesce((q ->> 'minutos')::int, 0), coalesce((q ->> 'capas')::int, 0), 'en_cola'
        from generate_series(1, v_cantidad) n;
      end loop;
    end if;
  end loop;

  if v_entrega = 'envio' then
    v_env := case when v_sub >= coalesce((v_envio ->> 'gratis_desde')::int, 2147483647) then 0 else coalesce((v_envio ->> 'centavos')::int, 0) end;
  end if;
  update public.pedidos set subtotal_centavos = v_sub, envio_centavos = v_env, descuento_centavos = case when v_origen = 'pagina' then 0 else least(coalesce((p ->> 'descuento')::int, 0), v_sub) end where id = v.id returning * into v;
  return v;
end $$;

create function privado.para_quien_pide(v public.pedidos) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', v.id, 'folio', v.folio, 'token', v.token, 'total', v.total_centavos, 'subtotal', v.subtotal_centavos, 'envio', v.envio_centavos, 'forma', v.forma, 'estado', v.estado,
    'banco', case when v.forma = 'transferencia' then (select publico from public.cobros where forma = 'transferencia') end)
$$;

/* Desde la página, por medio del servidor, que ya volvió a calcular cada lámpara. */
create function public.crea_pedido(p jsonb, p_origen text default 'sin-ip') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.limita('pedido:' || p_origen, 12, 3600);
  return privado.para_quien_pide(privado.crea(p || '{"origen":"pagina"}'));
end $$;

/* Desde el panel: alguien pidió por mensaje o en un bazar. */
create function public.pedido_a_mano(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.pedidos;
begin
  perform privado.exige_equipo();
  v := privado.crea(p || jsonb_build_object('origen', case when p ->> 'origen' = 'bazar' then 'bazar' else 'panel' end));
  if coalesce((p ->> 'cobrado')::int, 0) > 0 and v.estado = 'nuevo' then
    insert into public.pagos (pedido_id, forma, estado, centavos, nota, aprobado_en, aprobado_por) values (v.id, v.forma, 'aprobado', (p ->> 'cobrado')::int, 'Cobrado en persona', now(), auth.uid());
    perform privado.revisa_pagado(v.id);
  end if;
  if (p ->> 'entregado')::boolean then -- salió del estante a la mano del cliente
    update public.pedidos set estado = 'pagado' where id = v.id and estado = 'nuevo';
    update public.piezas set estado = 'cancelada' where partida_id in (select id from public.partidas where pedido_id = v.id) and estado = 'en_cola';
    update public.pedidos set estado = 'listo' where id = v.id;
    update public.pedidos set estado = 'entregado' where id = v.id;
  end if;
  select * into v from public.pedidos where id = v.id;
  return privado.para_quien_pide(v);
end $$;

-- ── Cobrar ──────────────────────────────────────────────────────────────────────────────────
/* Lo que confirmó el proveedor, ya revisado por el servidor (firma, monto y moneda).
   Puede llegar dos veces, tarde o en desorden: solo cuenta una vez y nunca regresa un pago aprobado a pendiente. */
create function public.registra_pago(p_pedido bigint, p_forma public.forma_pago, p_proveedor_id text, p_estado public.estado_pago, p_centavos int, p_modo text, p_evento text, p_cuerpo jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_total int; v_antes public.estado_pago; v_id bigint;
begin
  insert into public.avisos_pago (forma, evento, cuerpo) values (p_forma, p_evento, coalesce(p_cuerpo, '{}')) on conflict do nothing;
  if not found then return 'repetido'; end if;
  select total_centavos into v_total from public.pedidos where id = p_pedido for update;
  if not found then
    update public.avisos_pago set resultado = 'sin pedido' where forma = p_forma and evento = p_evento;
    return 'sin pedido';
  end if;
  select id, estado into v_id, v_antes from public.pagos where forma = p_forma and proveedor_id = p_proveedor_id for update;
  if v_antes is distinct from 'aprobado' and p_estado = 'aprobado' and p_centavos < ceil(v_total * coalesce((privado.ajuste('cobro') ->> 'anticipo_pct')::int, 100) / 100.0) then
    update public.avisos_pago set resultado = 'el monto no cuadra' where forma = p_forma and evento = p_evento;
    insert into public.historial (pedido_id, que, detalle, quien) values (p_pedido, 'pago_raro', 'Llegó un pago de ' || privado.pesos(p_centavos) || ' y se esperaban ' || privado.pesos(v_total), null);
    return 'el monto no cuadra';
  end if;
  if v_id is null then
    insert into public.pagos (pedido_id, forma, estado, centavos, proveedor_id, modo, aprobado_en) values (p_pedido, p_forma, p_estado, p_centavos, p_proveedor_id, p_modo, case when p_estado = 'aprobado' then now() end) returning id into v_id;
  elsif v_antes = 'aprobado' and p_estado in ('pendiente', 'en_revision', 'rechazado') then
    update public.avisos_pago set resultado = 'llegó tarde' where forma = p_forma and evento = p_evento;
    return 'llegó tarde';
  else -- si devolvieron una parte, el pago vale lo que quedó
    update public.pagos set estado = p_estado, centavos = case when p_estado = 'aprobado' then p_centavos else centavos end, aprobado_en = case when p_estado = 'aprobado' then coalesce(aprobado_en, now()) else aprobado_en end where id = v_id;
  end if;
  if p_estado is distinct from v_antes then insert into public.historial (pedido_id, que, detalle, quien) values (p_pedido, 'pago_' || p_estado, '', null); end if;
  perform privado.revisa_pagado(p_pedido);
  update public.avisos_pago set resultado = p_estado::text where forma = p_forma and evento = p_evento;
  return p_estado::text;
end $$;

/* El cliente mandó la foto de su transferencia. */
create function public.deja_comprobante(p_token uuid, p_ruta text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.pedidos;
begin
  select * into v from public.pedidos where token = p_token for update;
  if not found or v.estado <> 'nuevo' or v.forma <> 'transferencia' then raise exception 'Ese pedido no espera un comprobante' using errcode = 'P0409'; end if;
  if (select count(*) from public.pagos where pedido_id = v.id and estado = 'en_revision') >= 3 then raise exception 'Ya tenemos tus comprobantes, los estamos revisando' using errcode = 'P0429'; end if;
  insert into public.pagos (pedido_id, forma, estado, centavos, comprobante) values (v.id, 'transferencia', 'en_revision', v.total_centavos, p_ruta);
  insert into public.historial (pedido_id, que, quien) values (v.id, 'comprobante', null);
end $$;

create function public.revisa_comprobante(p_pago bigint, p_si boolean, p_nota text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare g public.pagos;
begin
  perform privado.exige_equipo();
  update public.pagos set estado = case when p_si then 'aprobado' else 'rechazado' end::public.estado_pago, nota = coalesce(p_nota, ''), aprobado_en = case when p_si then now() end, aprobado_por = auth.uid()
  where id = p_pago and estado = 'en_revision' returning * into g;
  if not found then raise exception 'Ese comprobante ya se había revisado' using errcode = 'P0409'; end if;
  insert into public.historial (pedido_id, que, detalle) values (g.pedido_id, case when p_si then 'pago_aprobado' else 'pago_rechazado' end, coalesce(p_nota, ''));
  perform privado.revisa_pagado(g.pedido_id);
end $$;

create function public.cobra(p_pedido bigint, p_centavos int, p_forma public.forma_pago, p_nota text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_total int; v_pagado int;
begin
  perform privado.exige_equipo();
  select total_centavos into v_total from public.pedidos where id = p_pedido and estado <> 'cancelado' for update;
  if not found then raise exception 'Ese pedido no se puede cobrar' using errcode = 'P0409'; end if;
  select coalesce(sum(centavos), 0) into v_pagado from public.pagos where pedido_id = p_pedido and estado = 'aprobado';
  if p_centavos <= 0 or v_pagado + p_centavos > v_total then raise exception 'Faltan % por cobrar', privado.pesos(v_total - v_pagado) using errcode = 'P0422'; end if;
  insert into public.pagos (pedido_id, forma, estado, centavos, nota, aprobado_en, aprobado_por) values (p_pedido, p_forma, 'aprobado', p_centavos, coalesce(p_nota, ''), now(), auth.uid());
  insert into public.historial (pedido_id, que, detalle) values (p_pedido, 'cobrado', p_forma::text);
  perform privado.revisa_pagado(p_pedido);
end $$;

create function public.devuelve(p_pedido bigint, p_centavos int, p_nota text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_pagado int; v_forma public.forma_pago;
begin
  perform privado.exige_equipo();
  select forma into v_forma from public.pedidos where id = p_pedido for update;
  select coalesce(sum(centavos), 0) into v_pagado from public.pagos where pedido_id = p_pedido and estado = 'aprobado';
  if p_centavos <= 0 or p_centavos > v_pagado then raise exception 'Solo se puede devolver lo que se pagó, %', privado.pesos(v_pagado) using errcode = 'P0422'; end if;
  insert into public.pagos (pedido_id, forma, estado, centavos, nota, aprobado_en, aprobado_por) values (p_pedido, v_forma, 'aprobado', -p_centavos, p_nota, now(), auth.uid());
  insert into public.historial (pedido_id, que, detalle) values (p_pedido, 'devuelto', p_nota);
end $$;

-- ── Mover un pedido ─────────────────────────────────────────────────────────────────────────
create function public.pasa_a(p_pedido bigint, p_estado public.estado_pedido, p_motivo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_antes public.estado_pedido; v_piezas int;
begin
  perform privado.exige_equipo();
  select estado into v_antes from public.pedidos where id = p_pedido for update;
  if not found then raise exception 'Ese pedido no existe' using errcode = 'P0404'; end if;
  if v_antes = p_estado then raise exception 'Ese pedido ya está así' using errcode = 'P0409'; end if;
  if p_estado = 'cancelado' then
    if length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Falta por qué se cancela' using errcode = 'P0422'; end if;
    update public.pedidos set estado = 'cancelado', motivo_cancelacion = btrim(p_motivo) where id = p_pedido;
    update public.piezas set estado = 'cancelada' where partida_id in (select id from public.partidas where pedido_id = p_pedido) and estado in ('en_cola', 'imprimiendo');
    perform privado.regresa_existencias(p_pedido);
    return;
  end if;
  if p_estado = 'en_cola' then
    select count(*) into v_piezas from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = p_pedido and z.estado in ('en_cola', 'imprimiendo');
    if v_piezas = 0 then -- nada que imprimir: todo salió del estante
      update public.pedidos set estado = 'en_cola' where id = p_pedido;
      update public.pedidos set estado = 'listo' where id = p_pedido;
      return;
    end if;
  end if;
  if p_estado in ('listo', 'acabados') and exists (select 1 from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = p_pedido and z.estado in ('en_cola', 'imprimiendo')) then
    raise exception 'Todavía hay piezas sin imprimir' using errcode = 'P0409';
  end if;
  update public.pedidos set estado = p_estado where id = p_pedido;
end $$;

create function public.empieza_pieza(p_pieza bigint, p_rollo bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_pedido bigint; v_estado public.estado_pedido; z public.piezas; r public.rollos;
begin
  perform privado.exige_equipo();
  select x.pedido_id into v_pedido from public.piezas q join public.partidas x on x.id = q.partida_id where q.id = p_pieza;
  select estado into v_estado from public.pedidos where id = v_pedido for update;
  if v_estado not in ('en_cola', 'imprimiendo', 'acabados') then raise exception 'Ese pedido todavía no está en la cola' using errcode = 'P0409'; end if;
  if exists (select 1 from public.piezas where estado = 'imprimiendo') then raise exception 'La impresora todavía tiene otra pieza, dinos primero cómo salió' using errcode = 'P0409'; end if;
  select * into z from public.piezas where id = p_pieza for update;
  if p_rollo is not null then
    select * into r from public.rollos where id = p_rollo and activo;
    if not found then raise exception 'Ese rollo ya no está' using errcode = 'P0404'; end if;
    if r.quedan < z.gramos then raise exception 'A ese rollo le quedan % g y la pieza lleva %', round(r.quedan), round(z.gramos) using errcode = 'P0409'; end if;
  end if;
  update public.piezas set estado = 'imprimiendo', rollo_id = p_rollo, capa = 0 where id = p_pieza;
  if v_estado <> 'imprimiendo' then update public.pedidos set estado = 'imprimiendo' where id = v_pedido; end if;
end $$;

create function privado.cierra_pieza(p_pieza bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare z public.piezas; v_pedido bigint;
begin
  update public.piezas set estado = 'lista' where id = p_pieza and estado in ('imprimiendo', 'en_cola') returning * into z;
  if not found then raise exception 'Esa pieza ya no está imprimiéndose' using errcode = 'P0409'; end if;
  if z.rollo_id is not null and z.gramos > 0 then insert into public.rollo_movimientos (rollo_id, pieza_id, tipo, gramos) values (z.rollo_id, z.id, 'impresion', -z.gramos); end if;
  update public.ordenes set estado = 'terminada' where pieza_id = z.id and estado in ('pedida', 'tomada', 'imprimiendo');
  select pedido_id into v_pedido from public.partidas where id = z.partida_id;
  perform 1 from public.pedidos where id = v_pedido for update;
  if not exists (select 1 from public.piezas q join public.partidas x on x.id = q.partida_id where x.pedido_id = v_pedido and q.estado in ('en_cola', 'imprimiendo')) then
    update public.pedidos set estado = 'acabados' where id = v_pedido and estado in ('en_cola', 'imprimiendo');
  end if;
end $$;
create function public.termina_pieza(p_pieza bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  perform privado.cierra_pieza(p_pieza);
end $$;

/* Falló: se apunta lo que se tiró y se forma otra igual. */
create function public.falla_pieza(p_pieza bigint, p_gramos numeric, p_nota text default '') returns bigint
language plpgsql security definer set search_path = '' as $$
declare z public.piezas; v_nueva bigint;
begin
  perform privado.exige_equipo();
  update public.piezas set estado = 'fallo', nota = coalesce(p_nota, '') where id = p_pieza and estado = 'imprimiendo' returning * into z;
  if not found then raise exception 'Esa pieza no se está imprimiendo' using errcode = 'P0409'; end if;
  if z.rollo_id is not null and p_gramos > 0 then insert into public.rollo_movimientos (rollo_id, pieza_id, tipo, gramos, nota) values (z.rollo_id, z.id, 'falla', -least(p_gramos, z.gramos), coalesce(p_nota, '')); end if;
  update public.ordenes set estado = 'cancelada' where pieza_id = z.id and estado in ('pedida', 'tomada', 'imprimiendo');
  insert into public.piezas (partida_id, nombre, colores, gramos, minutos, capas, intento) values (z.partida_id, z.nombre, z.colores, z.gramos, z.minutos, z.capas, z.intento + 1) returning id into v_nueva;
  insert into public.historial (pedido_id, que, detalle) select pedido_id, 'fallo', z.nombre from public.partidas where id = z.partida_id;
  return v_nueva;
end $$;

create function public.ajusta_rollo(p_rollo bigint, p_quedan numeric, p_nota text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v numeric; v_cabe numeric;
begin
  perform privado.exige_equipo();
  select quedan, gramos into v, v_cabe from public.rollos where id = p_rollo for update;
  if not found then raise exception 'Ese rollo no existe' using errcode = 'P0404'; end if;
  if p_quedan < 0 or p_quedan > v_cabe then raise exception 'A ese rollo le caben de 0 a % g', round(v_cabe) using errcode = 'P0422'; end if;
  if p_quedan <> v then insert into public.rollo_movimientos (rollo_id, tipo, gramos, nota) values (p_rollo, 'ajuste', p_quedan - v, coalesce(p_nota, '')); end if;
end $$;

create function public.pone_existencias(p_modelo text, p_cuantas int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  update public.modelos set existencias = p_cuantas where id = p_modelo;
end $$;

/* Lo primero que corre el panel al abrir. */
create function public.pone_al_dia() returns int
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  return privado.vence();
end $$;

-- ═══ El gato: publicar ══════════════════════════════════════════════════════════════════════
create function privado.prende_luz(p jsonb, p_estudio boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.disenos;
begin
  perform pg_advisory_xact_lock(7291); -- los lugares se reparten de uno en uno
  insert into public.disenos (codigo, diseno, nombre, autor, dedicatoria, padre, del_estudio, revisado, puesto)
  values (p ->> 'codigo', p -> 'diseno', left(btrim(coalesce(p ->> 'nombre', '')), 24), case when p_estudio then 'Skullcat Studio' else left(btrim(coalesce(p ->> 'autor', '')), 20) end, left(btrim(coalesce(p ->> 'dedicatoria', '')), 140),
    (select id from public.disenos where id = (p ->> 'padre')::uuid), p_estudio, p_estudio, case when coalesce((p ->> 'al_gato')::boolean, true) then (select coalesce(max(puesto), 0) + 1 from public.disenos) end)
  returning * into v;
  return jsonb_build_object('id', v.id, 'puesto', v.puesto);
end $$;
/* Desde la página: el servidor ya revisó que el código sea de una lámpara y que el texto se pueda leer en voz alta. */
create function public.publica(p jsonb, p_origen text default 'sin-ip') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.limita('publica:' || p_origen, 8, 3600);
  return privado.prende_luz(p, false);
end $$;
/* Desde el panel, la lámpara de la semana. */
create function public.publica_del_estudio(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  return privado.prende_luz(p, true);
end $$;

-- ═══ Claves de cobro ════════════════════════════════════════════════════════════════════════
/* Entran una vez, se guardan cifradas en Vault y no vuelven a salir a ninguna pantalla. */
create function public.guarda_clave(p_forma public.forma_pago, p_clave text, p_firma text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.cobros;
begin
  insert into public.cobros (forma) values (p_forma) on conflict do nothing;
  select * into c from public.cobros where forma = p_forma for update;
  if c.clave_id is null then c.clave_id := vault.create_secret(p_clave, 'cobro_' || p_forma || '_' || gen_random_uuid(), 'Clave de cobro');
  else perform vault.update_secret(c.clave_id, p_clave); end if;
  if p_firma is not null then
    if c.firma_id is null then c.firma_id := vault.create_secret(p_firma, 'firma_' || p_forma || '_' || gen_random_uuid(), 'Firma de avisos');
    else perform vault.update_secret(c.firma_id, p_firma); end if;
  end if;
  update public.cobros set clave_id = c.clave_id, firma_id = c.firma_id, clave_termina = right(p_clave, 4), clave_desde = now(), probada_en = null, prueba_dijo = null where forma = p_forma;
end $$;
create function public.lee_clave(p_forma public.forma_pago) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.cobros; v_clave text; v_firma text;
begin
  select * into c from public.cobros where forma = p_forma;
  if c.clave_id is not null then select decrypted_secret into v_clave from vault.decrypted_secrets where id = c.clave_id; end if;
  if c.firma_id is not null then select decrypted_secret into v_firma from vault.decrypted_secrets where id = c.firma_id; end if;
  return jsonb_build_object('clave', v_clave, 'firma', v_firma, 'modo', c.modo, 'activo', c.activo);
end $$;
create function public.quita_clave(p_forma public.forma_pago) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.cobros;
begin
  select * into c from public.cobros where forma = p_forma for update;
  update public.cobros set clave_id = null, firma_id = null, clave_termina = null, clave_desde = null, probada_en = null, prueba_dijo = null, activo = false, modo = 'prueba' where forma = p_forma;
  delete from vault.secrets where id in (c.clave_id, c.firma_id);
end $$;
create function public.apunta_prueba(p_forma public.forma_pago, p_dijo text) returns void
language sql security definer set search_path = '' as $$
  update public.cobros set probada_en = now(), prueba_dijo = p_dijo where forma = p_forma
$$;

-- ═══ Quién entra ════════════════════════════════════════════════════════════════════════════
/* La primera persona entra con un código que solo sirve una vez. */
create function public.arranca(p_usuario uuid, p_nombre text, p_codigo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(7292);
  if exists (select 1 from public.equipo where rol = 'dueno') then raise exception 'El panel ya tiene dueño' using errcode = 'P0409'; end if;
  if privado.ajuste('arranque') ->> 'hash' is distinct from encode(sha256(convert_to(upper(btrim(p_codigo)), 'UTF8')), 'hex') then raise exception 'Ese código no es' using errcode = 'P0403'; end if;
  insert into public.equipo (id, nombre, rol) values (p_usuario, p_nombre, 'dueno');
  delete from public.ajustes where clave = 'arranque';
end $$;
create function public.mete_al_equipo(p_usuario uuid, p_nombre text, p_rol public.rol_equipo) returns void
language sql security definer set search_path = '' as $$
  insert into public.equipo (id, nombre, rol) values (p_usuario, p_nombre, p_rol) on conflict (id) do update set nombre = excluded.nombre, rol = excluded.rol
$$;

-- ═══ La impresora ═══════════════════════════════════════════════════════════════════════════
/* El botón Imprimir. Nunca arranca sin que alguien diga que la cama está limpia. */
create function public.manda_imprimir(p_pieza bigint, p_rollo bigint, p_cama_limpia boolean) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  perform privado.exige_equipo();
  if p_cama_limpia is not true then raise exception 'Primero revisa que la cama esté limpia' using errcode = 'P0422'; end if;
  if not exists (select 1 from public.puentes where activo and visto_en > now() - interval '2 minutes') then raise exception 'La computadora del estudio no contesta, revisa que el puente esté abierto' using errcode = 'P0409'; end if;
  perform public.empieza_pieza(p_pieza, p_rollo);
  begin
    insert into public.ordenes (pieza_id, cama_limpia) values (p_pieza, true) returning id into v;
  exception when unique_violation then raise exception 'La impresora ya tiene otra pieza' using errcode = 'P0409';
  end;
  return v;
end $$;
create function public.ordena(p_pieza bigint, p_tipo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exige_equipo();
  insert into public.ordenes (pieza_id, tipo, cama_limpia) values (p_pieza, p_tipo, false);
end $$;

create function privado.puente(p_clave text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.puentes where clave_hash = encode(sha256(convert_to(p_clave, 'UTF8')), 'hex') and activo
$$;
create function public.crea_puente(p_nombre text) returns text
language plpgsql security definer set search_path = '' as $$
declare v text := 'puente_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not privado.es_dueno() then raise exception 'Solo quien administra puede dar de alta una computadora' using errcode = '42501'; end if;
  update public.puentes set activo = false where activo;
  insert into public.puentes (nombre, clave_hash) values (coalesce(nullif(btrim(p_nombre), ''), 'Computadora del estudio'), encode(sha256(convert_to(v, 'UTF8')), 'hex'));
  return v; -- se enseña una sola vez
end $$;

/* El puente late, cuenta cómo va y se lleva lo que sigue. Él pregunta: nunca se abre una puerta hacia el estudio. */
create function public.puente_late(p_clave text, p_estado jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v uuid := privado.puente(p_clave); o record;
begin
  if v is null then raise exception 'Ese puente no está dado de alta' using errcode = '42501'; end if;
  update public.puentes set visto_en = now(), estado = coalesce(p_estado, '{}') where id = v;
  select q.id, q.tipo, q.pieza_id into o from public.ordenes q where q.estado = 'pedida' and q.creado_en > now() - interval '30 minutes' order by (q.tipo = 'imprimir'), q.id limit 1 for update skip locked;
  if not found then return null; end if;
  update public.ordenes set estado = case when o.tipo = 'imprimir' then 'tomada' else 'terminada' end where id = o.id;
  return (select jsonb_build_object('orden', o.id, 'tipo', o.tipo, 'pieza', z.id, 'nombre', z.nombre, 'colores', z.colores, 'folio', p.folio, 'codigo', x.codigo, 'colores_partida', x.colores,
      'ranuras', (select jsonb_object_agg(r.color_id, r.ranura) from public.rollos r where r.activo and r.ranura is not null and r.color_id = any (z.colores)))
    from public.piezas z join public.partidas x on x.id = z.partida_id join public.pedidos p on p.id = x.pedido_id where z.id = o.pieza_id);
end $$;
create function public.puente_cuenta(p_clave text, p_orden bigint, p_estado text, p_capa int default null, p_capas int default null, p_dice text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := privado.puente(p_clave); o public.ordenes;
begin
  if v is null then raise exception 'Ese puente no está dado de alta' using errcode = '42501'; end if;
  update public.ordenes set estado = p_estado, dice = coalesce(p_dice, '') where id = p_orden and estado in ('tomada', 'imprimiendo') returning * into o;
  if not found then return; end if;
  if p_capa is not null then update public.piezas set capa = least(p_capa, coalesce(nullif(p_capas, 0), capas)), capas = coalesce(nullif(p_capas, 0), capas) where id = o.pieza_id and estado = 'imprimiendo'; end if;
  if p_estado = 'terminada' then perform privado.cierra_pieza(o.pieza_id); end if;
  if p_estado = 'error' then insert into public.historial (pedido_id, que, detalle, quien) select x.pedido_id, 'impresora', coalesce(p_dice, ''), null from public.piezas z join public.partidas x on x.id = z.partida_id where z.id = o.pieza_id; end if;
end $$;

-- ═══ Quién puede tocar qué puerta ═══════════════════════════════════════════════════════════
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'privado') and p.prokind = 'f'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
  end loop;
end $$;
grant execute on function public.tienda(), public.gato(int, int), public.lampara(uuid), public.me_gusta(uuid, text), public.reportar(uuid, text, text), public.seguir(uuid) to anon, authenticated;
grant execute on function public.frena(text, int, int), public.crea_pedido(jsonb, text), public.registra_pago(bigint, public.forma_pago, text, public.estado_pago, int, text, text, jsonb), public.deja_comprobante(uuid, text), public.publica(jsonb, text),
  public.guarda_clave(public.forma_pago, text, text), public.lee_clave(public.forma_pago), public.quita_clave(public.forma_pago), public.apunta_prueba(public.forma_pago, text),
  public.arranca(uuid, text, text), public.mete_al_equipo(uuid, text, public.rol_equipo), public.puente_late(text, jsonb), public.puente_cuenta(text, bigint, text, int, int, text) to service_role;
grant execute on function public.pedido_a_mano(jsonb), public.revisa_comprobante(bigint, boolean, text), public.cobra(bigint, int, public.forma_pago, text), public.devuelve(bigint, int, text), public.pasa_a(bigint, public.estado_pedido, text),
  public.empieza_pieza(bigint, bigint), public.termina_pieza(bigint), public.falla_pieza(bigint, numeric, text), public.ajusta_rollo(bigint, numeric, text), public.pone_existencias(text, int), public.pone_al_dia(),
  public.manda_imprimir(bigint, bigint, boolean), public.ordena(bigint, text), public.crea_puente(text), public.publica_del_estudio(jsonb) to authenticated;
grant execute on function privado.es_equipo(), privado.es_dueno() to authenticated, anon;
grant select, insert, update, delete on all tables in schema public to service_role;
