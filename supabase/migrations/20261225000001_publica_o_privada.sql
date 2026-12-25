-- Quien crea una lámpara decide si la ven los demás. Las públicas salen en la repisa, donde cualquiera le prende la luz a la que le gusta.
-- La que además se paga prende su lugar en el gato. El primer Skullcat arranca con las cinco que de verdad ha sacado el estudio.

alter table public.disenos add column publico boolean not null default true;
alter table public.disenos add column llave uuid not null default gen_random_uuid(); -- con esta, quien la hizo la puede volver a guardar
alter table public.disenos add column partida_id bigint references public.partidas on delete set null; -- la que salió de un pedido: solo quien lo tiene la guarda
alter table public.partidas add column publica boolean not null default false;
create index disenos_partida on public.disenos (partida_id) where partida_id is not null;
create index disenos_repisa on public.disenos (gustos desc, creado_en desc) where visible and publico and not del_estudio;
create index disenos_codigo on public.disenos (codigo) where publico;

-- ── El primer Skullcat: una luz por cada lámpara que existe ─────────────────────────────────
-- Las demás las inventó el sistema para que no se viera vacío. Solo se quitan las que nadie ha tocado
delete from public.disenos d where d.del_estudio and d.gustos = 0 and d.reportes = 0
  and not exists (select 1 from public.partidas x where x.luz_id = d.id or x.diseno_id = d.id)
  and not exists (select 1 from public.disenos h where h.padre = d.id)
  and d.nombre not in ('MOD 01 rosa', 'MOD 02 púrpura', 'MOD 03 azul', 'MOD 04 naranja', 'MOD 05 blanco');
update public.disenos set puesto = 100000 - puesto where del_estudio and puesto is not null and puesto < 50000;
update public.disenos d set puesto = q.n from (select id, row_number() over (order by nombre)::int as n from public.disenos where del_estudio and puesto is not null) q where q.id = d.id;

-- ── Prender una luz ─────────────────────────────────────────────────────────────────────────
create or replace function privado.prende_luz(p jsonb, p_estudio boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.disenos;
begin
  perform pg_advisory_xact_lock(7291); -- los lugares se reparten de uno en uno
  insert into public.disenos (codigo, diseno, nombre, autor, dedicatoria, padre, del_estudio, revisado, puesto)
  values (p ->> 'codigo', p -> 'diseno', left(btrim(coalesce(p ->> 'nombre', '')), 24), case when p_estudio then 'Skullcat Studio' else left(btrim(coalesce(p ->> 'autor', '')), 20) end, left(btrim(coalesce(p ->> 'dedicatoria', '')), 140),
    (select id from public.disenos where id = (p ->> 'padre')::uuid), p_estudio, p_estudio, case when p_estudio and coalesce((p ->> 'al_gato')::boolean, true) then privado.siguiente_luz() end)
  returning * into v;
  return jsonb_build_object('id', v.id, 'puesto', v.puesto) || case when p_estudio then '{}' else jsonb_build_object('llave', v.llave) end;
end $$;

/* Lo de una partida pagada. Si esa lámpara ya estaba en la repisa, se prende esa misma: en el gato no hay dos iguales. */
create function privado.prende_partida(x public.partidas, p_apodo text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.disenos;
begin
  if x.tipo <> 'medida' or x.luz_id is not null then return; end if;
  perform pg_advisory_xact_lock(7291);
  select * into v from public.disenos where codigo = x.codigo and publico and visible and not del_estudio order by puesto nulls last, creado_en limit 1 for update;
  if found then
    if v.puesto is not null then return; end if; -- ya tiene su luz
    update public.disenos set puesto = privado.siguiente_luz() where id = v.id;
  elsif x.publica then
    insert into public.disenos (codigo, diseno, nombre, autor, padre, puesto, partida_id)
    values (x.codigo, coalesce(x.diseno, '{}'), left(x.nombre, 24), p_apodo, x.diseno_id, privado.siguiente_luz(), x.id) returning * into v;
  else return; end if;
  update public.partidas set luz_id = v.id where id = x.id;
end $$;

create or replace function privado.luces_del_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare x public.partidas;
begin
  if new.estado is not distinct from old.estado then return null; end if;
  if new.estado = 'cancelado' then -- suelta la luz; si quien la hizo la quiere enseñar, se queda en la repisa
    update public.disenos set puesto = null where id in (select luz_id from public.partidas where pedido_id = new.id);
    update public.partidas set luz_id = null where pedido_id = new.id;
    return null;
  end if;
  if new.pagado_en is null and new.estado <> 'entregado' then return null; end if; -- en efectivo se paga al entregar
  for x in select * from public.partidas where pedido_id = new.id and tipo = 'medida' and luz_id is null order by id loop
    perform privado.prende_partida(x, new.apodo);
  end loop;
  return null;
end $$;

/* El pedido dice con qué apodo sale y cuáles son públicas. */
create or replace function public.crea_pedido(p jsonb, p_origen text default 'sin-ip') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.pedidos;
begin
  perform privado.limita('pedido:' || p_origen, 12, 3600);
  v := privado.crea(p || '{"origen":"pagina"}');
  update public.pedidos set llego = privado.puerta(p ->> 'llego'), apodo = left(btrim(coalesce(p ->> 'apodo', '')), 20) where id = v.id and llego is null;
  update public.partidas x set publica = true from (
    select q.id from (select id, row_number() over (order by id) as n from public.partidas where pedido_id = v.id) q
    join (select n, t from jsonb_array_elements(p -> 'partidas') with ordinality as e (t, n)) e on e.n = q.n and (e.t ->> 'publica')::boolean) s
  where s.id = x.id and x.tipo = 'medida' and v.estado = 'nuevo';
  return privado.para_quien_pide(v);
end $$;

/* La que alguien escogió de la repisa no es suya: ni la esconde ni la vuelve a enseñar. */
create function privado.es_de_otro(x public.partidas) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.disenos d where d.id = x.diseno_id and d.codigo = x.codigo)
$$;
revoke all on function privado.es_de_otro(public.partidas) from public, anon, authenticated;

/* Con la liga de su pedido, quien la dibujó cambia de opinión. Si la había puesto antes en la repisa, trae además la llave de esa vez. */
create function public.ensena(p_token uuid, p_partida bigint, p_si boolean, p_llave uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.pedidos; x public.partidas;
begin
  perform privado.limita('ensena:' || privado.origen(), 30, 3600);
  select * into v from public.pedidos where token = p_token;
  select * into x from public.partidas where id = p_partida and pedido_id = v.id and tipo = 'medida' for update;
  if x.id is null then raise exception 'Esa lámpara no es de este pedido' using errcode = 'P0404'; end if;
  if v.estado = 'cancelado' then raise exception 'Ese pedido se canceló' using errcode = 'P0409'; end if;
  if privado.es_de_otro(x) then raise exception 'Esa lámpara la dibujó otra persona' using errcode = 'P0403'; end if;
  update public.partidas set publica = p_si where id = x.id returning * into x;
  if p_si then
    update public.disenos set publico = true where codigo = x.codigo and not del_estudio and (partida_id = x.id or llave = p_llave); -- la misma de antes, con los gustos que ya tenía
    if v.pagado_en is not null or v.estado = 'entregado' then perform privado.prende_partida(x, v.apodo); end if;
    return;
  end if;
  -- deja libre su lugar, y lo toma quien sigue
  update public.partidas set luz_id = null where luz_id in (select id from public.disenos where codigo = x.codigo and (partida_id = x.id or llave = p_llave));
  update public.disenos set puesto = null, publico = false where codigo = x.codigo and not del_estudio and (partida_id = x.id or llave = p_llave);
end $$;

-- ── La repisa ───────────────────────────────────────────────────────────────────────────────
create function public.repisa(p_orden text default 'gustos', p_salta int default 0, p_limite int default 24) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'hay', (select count(*) from public.disenos where visible and publico and not del_estudio),
    'lamparas', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'n', d.nombre, 'a', d.autor, 'c', d.codigo, 'g', d.gustos, 'p', d.puesto) order by d.orden), '[]')
      from (select *, row_number() over (order by case when p_orden = 'nuevas' then 0 else gustos end desc, creado_en desc, id) as orden
        from public.disenos where visible and publico and not del_estudio order by orden offset greatest(p_salta, 0) limit least(greatest(p_limite, 1), 60)) d))
$$;
/* Quien la hizo la vuelve a guardar. Si ya prendió su luz en el gato, eso se cambia desde su pedido. */
create function public.esconde(p_id uuid, p_llave uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.limita('esconde:' || privado.origen(), 30, 3600);
  update public.disenos set publico = false where id = p_id and llave = p_llave and puesto is null and not del_estudio;
  if found then return; end if;
  if exists (select 1 from public.disenos where id = p_id and llave = p_llave and puesto is not null) then raise exception 'Esa ya prendió su luz en el Skullcat, se guarda desde la página de su pedido' using errcode = 'P0409'; end if;
  raise exception 'Esa lámpara no se puede guardar desde aquí' using errcode = 'P0409';
end $$;

create or replace function public.gato(p_desde int default 0, p_limite int default 1000) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'p', d.puesto, 'n', d.nombre, 'a', d.autor, 'c', d.codigo, 'g', d.gustos, 'e', d.del_estudio) order by d.puesto), '[]')
  from (select * from public.disenos where visible and publico and puesto > p_desde order by puesto limit least(greatest(p_limite, 1), 1000)) d
$$;
create or replace function public.lampara(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'puesto', d.puesto, 'nombre', d.nombre, 'autor', d.autor, 'dedicatoria', d.dedicatoria, 'codigo', d.codigo, 'gustos', d.gustos,
    'estudio', d.del_estudio, 'creado_en', d.creado_en,
    'padre', (select jsonb_build_object('id', p.id, 'nombre', p.nombre, 'autor', p.autor) from public.disenos p where p.id = d.padre and p.visible and p.publico),
    'hijas', (select count(*) from public.disenos h where h.padre = d.id and h.visible and h.publico))
  from public.disenos d where d.id = p_id and d.visible and d.publico
$$;
create or replace function public.me_gusta(p_id uuid, p_visitante text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_puesto boolean; v_n int; v_quien text := encode(sha256(convert_to(p_visitante, 'UTF8')), 'hex');
begin
  if length(coalesce(p_visitante, '')) not between 16 and 80 then raise exception 'Falta quién' using errcode = 'P0422'; end if;
  perform privado.limita('gusto:' || privado.origen(), 60, 600);
  if not exists (select 1 from public.disenos where id = p_id and visible and publico) then raise exception 'Esa lámpara ya no está' using errcode = 'P0404'; end if;
  delete from public.gustos where diseno_id = p_id and visitante = v_quien;
  v_puesto := not found;
  if v_puesto then insert into public.gustos (diseno_id, visitante) values (p_id, v_quien) on conflict do nothing; end if;
  select gustos into v_n from public.disenos where id = p_id;
  return jsonb_build_object('gustos', v_n, 'puesto', v_puesto);
end $$;

-- ── Volver a tu pedido ──────────────────────────────────────────────────────────────────────
/* Desde otro celular: con el folio y el WhatsApp con que se pidió. Regresa la liga secreta solo si los dos son del mismo pedido, y con freno:
   por quien pregunta y por folio, para que nadie los vaya probando. */
create function public.busca_pedido(p_folio text, p_telefono text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; v_folio text := upper(regexp_replace(coalesce(p_folio, ''), '\s', '', 'g'));
begin
  perform privado.limita('busca:' || privado.origen(), 10, 3600);
  if v_folio ~ '^[0-9]{1,6}$' then v_folio := 'SK-' || lpad(v_folio, 4, '0'); end if;
  perform privado.limita('busca:' || left(v_folio, 20), 10, 3600);
  select p.token into v from public.pedidos p join public.clientes c on c.id = p.cliente_id
  where p.folio = v_folio and c.telefono = privado.telefono(p_telefono);
  return v; -- si no lo encuentra regresa nada en lugar de fallar: un error desharía también la cuenta del freno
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
    'partidas', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'publica', case when x.tipo = 'medida' and not privado.es_de_otro(x) then x.publica end, 'nombre', x.nombre, 'codigo', x.codigo, 'colores', x.colores, 'cantidad', x.cantidad, 'precio', x.precio_centavos, 'modelo', x.modelo_id, 'luz', (select d.puesto from public.disenos d where d.id = x.luz_id and d.visible),
      'capas', z.capas, 'capa', z.capa, 'piezas', z.n, 'listas', z.listas, 'imprimiendo', z.imprimiendo) order by x.id), '[]')
      from public.partidas x
      left join lateral (select sum(q.capas) as capas, sum(q.capa) as capa, count(*) as n, count(*) filter (where q.estado = 'lista') as listas, bool_or(q.estado = 'imprimiendo') as imprimiendo
        from public.piezas q where q.partida_id = x.id and q.estado in ('en_cola', 'imprimiendo', 'lista')) z on true
      where x.pedido_id = p.id))
  from public.pedidos p join public.clientes c on c.id = p.cliente_id where p.token = p_token
$$;

revoke all on function privado.prende_partida(public.partidas, text) from public, anon, authenticated;
revoke all on function public.ensena(uuid, bigint, boolean, uuid), public.repisa(text, int, int), public.esconde(uuid, uuid), public.busca_pedido(text, text) from public;
grant execute on function public.ensena(uuid, bigint, boolean, uuid), public.repisa(text, int, int), public.esconde(uuid, uuid), public.busca_pedido(text, text) to anon, authenticated;

-- ── Las dudas de la página: cómo se vuelve a un pedido, y qué se le hace a un dibujo. Si el estudio ya cambió la suya, se queda como la dejó ──
update public.ajustes set valor = jsonb_set(valor, '{dudas}', (
  select jsonb_agg(case when d ->> 'r' = 'Se imprime raro. Si hace falta la hacemos en piezas y la armamos, la forma no se toca.'
    then jsonb_set(d, '{r}', to_jsonb('Se imprime raro. Nomás le quitamos el temblor del dedo y le dejamos lugar al foco.'::text)) else d end order by i)
  from jsonb_array_elements(valor -> 'dudas') with ordinality as t(d, i))
  || jsonb_build_array(jsonb_build_object('p', '¿Cómo veo mi pedido?', 'r', 'La página se acuerda: toca la cajita de arriba y te dice cómo va. Desde otro celular, toca «Ver mi pedido» hasta abajo y pon tu folio y tu WhatsApp.')))
where clave = 'textos' and jsonb_typeof(valor -> 'dudas') = 'array' and jsonb_array_length(valor -> 'dudas') > 0;
