-- Skullcat Studio · la base del negocio
--
-- Cinco reglas viven aquí, donde nadie se las puede saltar:
--   1. El precio lo pone el servidor. La página manda qué quiere, no cuánto cuesta.
--   2. Un pedido se marca pagado solo con un pago aprobado, y un pago del proveedor solo cuenta una vez.
--   3. Los estados avanzan por su camino: nadie entrega algo que no se ha impreso.
--   4. Los gramos y las existencias solo se mueven con su renglón, y nunca bajan de cero.
--   5. El público ve el catálogo y el gato. Clientes, pedidos, costos y claves solo los ve el equipo,
--      y las claves de cobro, ni el equipo.
--
-- Dinero en centavos enteros. Fechas con zona.

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to anon, authenticated, service_role;

create type public.rol_equipo as enum ('dueno', 'taller');
create type public.estado_pedido as enum ('nuevo', 'pagado', 'en_cola', 'imprimiendo', 'acabados', 'listo', 'en_camino', 'entregado', 'cancelado');
create type public.forma_pago as enum ('mercadopago', 'transferencia', 'efectivo');
create type public.estado_pago as enum ('pendiente', 'en_revision', 'aprobado', 'rechazado', 'devuelto');
create type public.tipo_entrega as enum ('recoger', 'envio', 'mano');
create type public.estado_pieza as enum ('en_cola', 'imprimiendo', 'lista', 'fallo', 'cancelada');
create type public.origen_pedido as enum ('pagina', 'panel', 'bazar');

-- ── El equipo ───────────────────────────────────────────────────────────────────────────────
create table public.equipo (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) between 2 and 40),
  rol public.rol_equipo not null default 'taller',
  creado_en timestamptz not null default now()
);

create function privado.es_equipo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipo where id = (select auth.uid()))
$$;
create function privado.es_dueno() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipo where id = (select auth.uid()) and rol = 'dueno')
$$;
create function privado.exige_equipo() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not privado.es_equipo() then raise exception 'Solo el equipo puede hacer esto' using errcode = '42501'; end if;
end $$;

-- ── Ajustes: todo lo que cambia sin tocar código ────────────────────────────────────────────
create table public.ajustes (
  clave text primary key check (clave ~ '^[a-z_]{2,40}$'),
  valor jsonb not null,
  publico boolean not null default false,
  cambiado_en timestamptz not null default now()
);

-- ── Colores y rollos ────────────────────────────────────────────────────────────────────────
-- `numero` es el lugar del color en el motor y viaja en el código de cada lámpara: no se cambia.
create table public.colores (
  id text primary key check (id ~ '^[a-z0-9-]{2,30}$'),
  numero smallint not null unique check (numero between 0 and 31),
  nombre text not null,
  plastico text not null check (plastico ~ '^#[0-9a-fA-F]{6}$'),
  luz text not null check (luz ~ '^#[0-9a-fA-F]{6}$'),
  orilla text not null check (orilla ~ '^#[0-9a-fA-F]{6}$'),
  activo boolean not null default true
);

create table public.rollos (
  id bigint generated always as identity primary key,
  color_id text not null references public.colores (id),
  marca text not null default '',
  material text not null default 'PETG' check (material in ('PETG', 'PLA', 'TPU')),
  gramos numeric(7, 1) not null check (gramos > 0),
  quedan numeric(7, 1) not null,
  costo_centavos int not null default 0 check (costo_centavos >= 0),
  ranura smallint check (ranura between 1 and 4), -- cuál de los cuatro lugares de la impresora ocupa
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  constraint alcanza check (quedan >= 0 and quedan <= gramos)
);
create index rollos_color on public.rollos (color_id, quedan);
create unique index una_ranura on public.rollos (ranura) where ranura is not null and activo;

-- ── El catálogo ─────────────────────────────────────────────────────────────────────────────
create table public.modelos (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  nombre text not null check (length(btrim(nombre)) between 2 and 60),
  dice text not null default '' check (length(dice) <= 200),
  codigo text, -- la lámpara en el lenguaje del motor; vacío si es un archivo hecho en otro programa
  diseno jsonb,
  centavos int not null check (centavos > 0),
  colores text[] not null default '{}',
  existencias int check (existencias >= 0), -- vacío: se imprime cuando la piden
  fotos text[] not null default '{}',
  archivo_stl text,
  archivo_glb text,
  gramos numeric(7, 1) check (gramos >= 0),
  minutos int check (minutos >= 0),
  activo boolean not null default true,
  orden int not null default 0,
  creado_en timestamptz not null default now(),
  constraint algo_que_ensenar check (diseno is not null or archivo_glb is not null or cardinality(fotos) > 0 or not activo)
);

-- ── Las lámparas de la gente: el gato de luz ────────────────────────────────────────────────
create table public.disenos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null,
  diseno jsonb not null,
  nombre text not null default '' check (length(nombre) <= 24),
  autor text not null default '' check (length(autor) <= 20),
  dedicatoria text not null default '' check (length(dedicatoria) <= 140),
  padre uuid references public.disenos (id) on delete set null,
  puesto int unique check (puesto between 1 and 100000), -- qué luz del gato prende; vacío si no se publicó
  del_estudio boolean not null default false,
  visible boolean not null default true,
  revisado boolean not null default false,
  gustos int not null default 0 check (gustos >= 0),
  reportes int not null default 0 check (reportes >= 0),
  creado_en timestamptz not null default now()
);
create index disenos_puesto on public.disenos (puesto) where visible and puesto is not null;
create index disenos_padre on public.disenos (padre);
create index disenos_por_revisar on public.disenos (creado_en) where not revisado or reportes > 0;

create table public.gustos (
  diseno_id uuid not null references public.disenos (id) on delete cascade,
  visitante text not null check (length(visitante) between 16 and 80),
  creado_en timestamptz not null default now(),
  primary key (diseno_id, visitante)
);
create table public.reportes (
  id bigint generated always as identity primary key,
  diseno_id uuid not null references public.disenos (id) on delete cascade,
  visitante text not null check (length(visitante) between 16 and 80),
  motivo text not null check (motivo in ('grosero', 'datos', 'copia', 'otro')),
  creado_en timestamptz not null default now(),
  unique (diseno_id, visitante)
);

-- ── Clientes y pedidos ──────────────────────────────────────────────────────────────────────
create table public.clientes (
  id bigint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 2 and 80),
  telefono text not null unique check (telefono ~ '^[0-9]{10}$'),
  correo text check (correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  avisos boolean not null default false, -- aceptó que le escriban de cosas que no son su pedido
  nota text not null default '' check (length(nota) <= 500),
  creado_en timestamptz not null default now()
);

create table public.pedidos (
  id bigint generated always as identity primary key,
  folio text generated always as ('SK-' || lpad(id::text, 4, '0')) stored unique,
  llave uuid not null unique, -- la pone la página: si el envío se repite, es el mismo pedido
  token uuid not null unique default gen_random_uuid(), -- la liga para seguirlo
  cliente_id bigint not null references public.clientes (id),
  estado public.estado_pedido not null default 'nuevo',
  origen public.origen_pedido not null default 'pagina',
  entrega public.tipo_entrega not null,
  direccion jsonb,
  forma public.forma_pago not null,
  subtotal_centavos int not null check (subtotal_centavos > 0),
  envio_centavos int not null default 0 check (envio_centavos >= 0),
  descuento_centavos int not null default 0 check (descuento_centavos >= 0),
  total_centavos int generated always as (subtotal_centavos + envio_centavos - descuento_centavos) stored,
  regalo jsonb, -- { para, mensaje }
  nota text not null default '' check (length(nota) <= 500),
  nota_taller text not null default '' check (length(nota_taller) <= 1000),
  prometido date,
  paqueteria text,
  guia text,
  motivo_cancelacion text,
  creado_en timestamptz not null default now(),
  cambiado_en timestamptz not null default now(),
  pagado_en timestamptz,
  listo_en timestamptz,
  entregado_en timestamptz,
  cancelado_en timestamptz,
  constraint envio_con_direccion check (entrega <> 'envio' or direccion is not null),
  constraint descuento_cabe check (descuento_centavos <= subtotal_centavos + envio_centavos)
);
create index pedidos_cliente on public.pedidos (cliente_id, creado_en desc);
create index pedidos_abiertos on public.pedidos (creado_en) where estado not in ('entregado', 'cancelado');
create index pedidos_por_fecha on public.pedidos (creado_en desc, id desc);

create table public.partidas (
  id bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos (id) on delete cascade,
  tipo text not null check (tipo in ('modelo', 'medida')),
  modelo_id text references public.modelos (id),
  diseno_id uuid references public.disenos (id) on delete set null, -- de cuál del gato salió
  nombre text not null,
  codigo text,
  diseno jsonb,
  colores text[] not null default '{}',
  cantidad smallint not null default 1 check (cantidad between 1 and 20),
  precio_centavos int not null check (precio_centavos >= 0), -- congelado: subir el precio no cambia lo ya pedido
  costo_centavos int not null default 0 check (costo_centavos >= 0),
  gramos numeric(7, 1) not null default 0,
  minutos int not null default 0,
  de_existencia boolean not null default false,
  constraint modelo_o_medida check ((tipo = 'modelo') = (modelo_id is not null)),
  constraint medida_con_codigo check (tipo = 'modelo' or codigo is not null)
);
create index partidas_pedido on public.partidas (pedido_id);
create index partidas_modelo on public.partidas (modelo_id);
create index partidas_diseno on public.partidas (diseno_id);

-- Lo que sale de la impresora. Una lámpara puede ser una pieza o varias.
create table public.piezas (
  id bigint generated always as identity primary key,
  partida_id bigint not null references public.partidas (id) on delete cascade,
  nombre text not null,
  colores text[] not null default '{}',
  gramos numeric(7, 1) not null default 0 check (gramos >= 0),
  minutos int not null default 0 check (minutos >= 0),
  capas int not null default 0 check (capas >= 0),
  capa int not null default 0 check (capa >= 0),
  estado public.estado_pieza not null default 'en_cola',
  intento smallint not null default 1,
  rollo_id bigint references public.rollos (id),
  nota text not null default '',
  empezo_en timestamptz,
  termino_en timestamptz,
  creado_en timestamptz not null default now()
);
create index piezas_partida on public.piezas (partida_id);
create unique index una_pieza_a_la_vez on public.piezas ((true)) where estado = 'imprimiendo'; -- hay una impresora
create index piezas_rollo on public.piezas (rollo_id);
create index piezas_vivas on public.piezas (creado_en) where estado in ('en_cola', 'imprimiendo');

-- El libro del filamento: solo se agrega.
create table public.rollo_movimientos (
  id bigint generated always as identity primary key,
  rollo_id bigint not null references public.rollos (id) on delete cascade,
  pieza_id bigint references public.piezas (id) on delete set null,
  tipo text not null check (tipo in ('impresion', 'falla', 'ajuste')),
  gramos numeric(7, 1) not null check (gramos <> 0), -- negativo: se gastó
  nota text not null default '',
  hecho_por uuid default auth.uid(),
  creado_en timestamptz not null default now()
);
create index rollo_movimientos_rollo on public.rollo_movimientos (rollo_id, creado_en desc);
create index rollo_movimientos_pieza on public.rollo_movimientos (pieza_id);

-- ── Dinero ──────────────────────────────────────────────────────────────────────────────────
create table public.pagos (
  id bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos (id),
  forma public.forma_pago not null,
  estado public.estado_pago not null default 'pendiente',
  centavos int not null check (centavos <> 0), -- negativo: devolución
  proveedor_id text, -- el número del pago en Mercado Pago
  comprobante text, -- dónde quedó la foto de la transferencia
  nota text not null default '',
  modo text not null default 'real' check (modo in ('prueba', 'real')),
  creado_en timestamptz not null default now(),
  aprobado_en timestamptz,
  aprobado_por uuid,
  constraint devolucion_con_nota check (centavos > 0 or length(btrim(nota)) > 2)
);
create index pagos_pedido on public.pagos (pedido_id);
create unique index un_pago_por_aviso on public.pagos (forma, proveedor_id) where proveedor_id is not null;
create index pagos_por_revisar on public.pagos (creado_en) where estado = 'en_revision';

-- Todo lo que avisa el proveedor, tal cual llegó. El mismo aviso dos veces deja un renglón.
create table public.avisos_pago (
  id bigint generated always as identity primary key,
  forma public.forma_pago not null,
  evento text not null,
  cuerpo jsonb not null,
  resultado text,
  creado_en timestamptz not null default now(),
  unique (forma, evento)
);

-- Cómo se cobra. La clave no está aquí: vive cifrada en Vault y esta tabla solo sabe en qué cajón.
create table public.cobros (
  forma public.forma_pago primary key,
  activo boolean not null default false,
  modo text not null default 'prueba' check (modo in ('prueba', 'real')),
  publico jsonb not null default '{}', -- lo que sí ve el cliente: banco, CLABE, titular, instrucciones
  clave_id uuid,
  firma_id uuid,
  clave_termina text check (length(clave_termina) = 4),
  clave_desde timestamptz,
  probada_en timestamptz,
  prueba_dijo text
);

create table public.gastos (
  id bigint generated always as identity primary key,
  concepto text not null check (length(btrim(concepto)) between 2 and 80),
  centavos int not null check (centavos > 0),
  categoria text not null default 'otro' check (categoria in ('filamento', 'focos', 'empaque', 'envios', 'maquina', 'publicidad', 'otro')),
  fecha date not null default (now() at time zone 'America/Mexico_City')::date,
  creado_en timestamptz not null default now()
);
create index gastos_fecha on public.gastos (fecha desc);

-- ── Lo que pasó y lo que se dijo ────────────────────────────────────────────────────────────
create table public.historial (
  id bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos (id) on delete cascade,
  que text not null,
  detalle text not null default '',
  quien uuid default auth.uid(),
  creado_en timestamptz not null default now()
);
create index historial_pedido on public.historial (pedido_id, id);

create table public.mensajes (
  id bigint generated always as identity primary key,
  cliente_id bigint not null references public.clientes (id) on delete cascade,
  pedido_id bigint references public.pedidos (id) on delete cascade,
  tipo text not null,
  texto text not null check (length(texto) <= 2000),
  creado_en timestamptz not null default now()
);
create index mensajes_cliente on public.mensajes (cliente_id, creado_en desc);
create index mensajes_pedido on public.mensajes (pedido_id);

-- ── El puente con la impresora ──────────────────────────────────────────────────────────────
create table public.puentes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default 'Computadora del estudio',
  clave_hash text not null unique,
  visto_en timestamptz,
  estado jsonb not null default '{}', -- temperatura, avance y qué rollos trae puestos
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create table public.ordenes (
  id bigint generated always as identity primary key,
  pieza_id bigint not null references public.piezas (id) on delete cascade,
  tipo text not null default 'imprimir' check (tipo in ('imprimir', 'pausar', 'detener')),
  estado text not null default 'pedida' check (estado in ('pedida', 'tomada', 'imprimiendo', 'terminada', 'error', 'cancelada')),
  cama_limpia boolean not null, -- alguien lo confirmó en ese momento
  pedida_por uuid default auth.uid(),
  dice text not null default '',
  creado_en timestamptz not null default now(),
  cambiado_en timestamptz not null default now(),
  constraint nunca_sola check (tipo <> 'imprimir' or cama_limpia)
);
create index ordenes_pieza on public.ordenes (pieza_id);
create unique index una_impresion_a_la_vez on public.ordenes ((true)) where tipo = 'imprimir' and estado in ('pedida', 'tomada', 'imprimiendo');

-- Contra quien aprieta el botón mil veces
create table privado.ventanas (
  clave text not null,
  inicio timestamptz not null,
  n int not null default 0,
  primary key (clave, inicio)
);

-- ── Lo que se cuida solo ────────────────────────────────────────────────────────────────────
create function privado.mueve_rollo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.rollos set quedan = greatest(0, least(gramos, quedan + new.gramos)) where id = new.rollo_id;
  return new;
end $$;
create trigger mueve_rollo after insert on public.rollo_movimientos for each row execute function privado.mueve_rollo();

create function privado.no_se_corrige() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Esto no se edita ni se borra, agrega un ajuste' using errcode = 'P0403';
end $$;
create trigger no_se_corrige before update on public.rollo_movimientos for each row execute function privado.no_se_corrige();

-- El camino de un pedido
create function privado.camino_pedido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado is distinct from old.estado then
    if (old.estado, new.estado) not in (
      ('nuevo', 'pagado'), ('nuevo', 'en_cola'), ('nuevo', 'cancelado'),
      ('pagado', 'en_cola'), ('pagado', 'listo'), ('pagado', 'cancelado'),
      ('en_cola', 'imprimiendo'), ('en_cola', 'acabados'), ('en_cola', 'listo'), ('en_cola', 'cancelado'),
      ('imprimiendo', 'acabados'), ('imprimiendo', 'en_cola'), ('imprimiendo', 'cancelado'),
      ('acabados', 'listo'), ('acabados', 'imprimiendo'), ('acabados', 'en_cola'), ('acabados', 'cancelado'),
      ('listo', 'en_camino'), ('listo', 'entregado'), ('listo', 'acabados'), ('listo', 'cancelado'),
      ('en_camino', 'entregado'), ('en_camino', 'listo')
    ) then
      raise exception 'Un pedido en "%" no puede pasar a "%"', old.estado, new.estado using errcode = 'P0409';
    end if;
    if new.estado = 'pagado' then new.pagado_en := coalesce(new.pagado_en, now()); end if;
    if new.estado = 'listo' then new.listo_en := now(); end if;
    if new.estado = 'entregado' then new.entregado_en := now(); end if;
    if new.estado = 'cancelado' then new.cancelado_en := now(); end if;
  end if;
  new.cambiado_en := now();
  return new;
end $$;
create trigger camino_pedido before update on public.pedidos for each row execute function privado.camino_pedido();

create function privado.apunta_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.historial (pedido_id, que) values (new.id, 'nuevo');
  elsif new.estado is distinct from old.estado then
    insert into public.historial (pedido_id, que, detalle) values (new.id, new.estado::text, coalesce(new.motivo_cancelacion, ''));
  end if;
  return null;
end $$;
create trigger apunta_pedido after insert or update on public.pedidos for each row execute function privado.apunta_pedido();

-- El camino de una pieza
create function privado.camino_pieza() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado is distinct from old.estado then
    if (old.estado, new.estado) not in (
      ('en_cola', 'imprimiendo'), ('en_cola', 'lista'), ('en_cola', 'cancelada'),
      ('imprimiendo', 'lista'), ('imprimiendo', 'fallo'), ('imprimiendo', 'en_cola'), ('imprimiendo', 'cancelada')
    ) then
      raise exception 'Una pieza en "%" no puede pasar a "%"', old.estado, new.estado using errcode = 'P0409';
    end if;
    if new.estado = 'imprimiendo' then new.empezo_en := now(); end if;
    if new.estado in ('lista', 'fallo') then new.termino_en := now(); end if;
    if new.estado = 'lista' then new.capa := new.capas; end if;
  end if;
  return new;
end $$;
create trigger camino_pieza before update on public.piezas for each row execute function privado.camino_pieza();

-- Los «me gusta» y los reportes se cuentan solos
create function privado.cuenta_gusto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then update public.disenos set gustos = gustos + 1 where id = new.diseno_id;
  else update public.disenos set gustos = greatest(0, gustos - 1) where id = old.diseno_id; end if;
  return null;
end $$;
create trigger cuenta_gusto after insert or delete on public.gustos for each row execute function privado.cuenta_gusto();
create function privado.cuenta_reporte() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- con tres reportes se esconde hasta que el estudio la vea
  update public.disenos set reportes = reportes + 1, visible = visible and (reportes + 1 < 3 or del_estudio) where id = new.diseno_id;
  return null;
end $$;
create trigger cuenta_reporte after insert on public.reportes for each row execute function privado.cuenta_reporte();

create function privado.marca_cambio() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.cambiado_en := now();
  return new;
end $$;
create trigger marca_cambio before update on public.ajustes for each row execute function privado.marca_cambio();
create trigger marca_cambio before update on public.ordenes for each row execute function privado.marca_cambio();

-- ── Permisos ────────────────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['equipo', 'ajustes', 'colores', 'rollos', 'modelos', 'disenos', 'gustos', 'reportes', 'clientes', 'pedidos', 'partidas', 'piezas',
    'rollo_movimientos', 'pagos', 'avisos_pago', 'cobros', 'gastos', 'historial', 'mensajes', 'puentes', 'ordenes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
alter table privado.ventanas enable row level security;

-- El equipo lee todo, menos los cajones de las claves
grant select on public.equipo, public.ajustes, public.colores, public.rollos, public.modelos, public.disenos, public.reportes, public.clientes, public.pedidos,
  public.partidas, public.piezas, public.rollo_movimientos, public.pagos, public.avisos_pago, public.gastos, public.historial, public.mensajes, public.ordenes to authenticated;
grant select (forma, activo, modo, publico, clave_termina, clave_desde, probada_en, prueba_dijo) on public.cobros to authenticated;
grant select (id, nombre, visto_en, estado, activo, creado_en) on public.puentes to authenticated;

create policy "el equipo ve al equipo" on public.equipo for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.ajustes for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.colores for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.rollos for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.modelos for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.disenos for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.reportes for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.clientes for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.pedidos for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.partidas for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.piezas for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.rollo_movimientos for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.pagos for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.avisos_pago for select to authenticated using ((select privado.es_dueno()));
create policy "el equipo ve" on public.cobros for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.gastos for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.historial for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.mensajes for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.puentes for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo ve" on public.ordenes for select to authenticated using ((select privado.es_equipo()));
-- `gustos` y las ventanas no los lee nadie: solo las funciones.
create policy "nadie" on public.gustos for select to authenticated using (false);
create policy "nadie" on privado.ventanas for select to authenticated using (false);

-- Lo que el equipo edita directo, porque ahí no hay más regla que ser del equipo
grant insert, update, delete on public.gastos to authenticated;
create policy "el equipo apunta gastos" on public.gastos for insert to authenticated with check ((select privado.es_equipo()));
create policy "el equipo corrige gastos" on public.gastos for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
create policy "el equipo borra gastos" on public.gastos for delete to authenticated using ((select privado.es_equipo()));

grant insert, update on public.modelos to authenticated;
create policy "el equipo sube modelos" on public.modelos for insert to authenticated with check ((select privado.es_equipo()));
create policy "el equipo cambia modelos" on public.modelos for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));

grant insert on public.rollos to authenticated;
grant update (color_id, marca, material, costo_centavos, ranura, activo) on public.rollos to authenticated; -- lo que queda solo cambia con un movimiento
create policy "el equipo mete rollos" on public.rollos for insert to authenticated with check ((select privado.es_equipo()));
create policy "el equipo cambia rollos" on public.rollos for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
grant insert on public.rollo_movimientos to authenticated;
create policy "el equipo ajusta rollos" on public.rollo_movimientos for insert to authenticated with check ((select privado.es_equipo()) and tipo = 'ajuste');

grant insert, update on public.colores to authenticated;
create policy "el equipo agrega colores" on public.colores for insert to authenticated with check ((select privado.es_equipo()));
create policy "el equipo cambia colores" on public.colores for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));

grant update (visible, revisado, del_estudio, nombre) on public.disenos to authenticated;
create policy "el equipo modera" on public.disenos for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));

grant update (nombre, correo, avisos, nota) on public.clientes to authenticated;
create policy "el equipo corrige clientes" on public.clientes for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));

grant update (nota_taller, prometido, paqueteria, guia) on public.pedidos to authenticated;
create policy "el equipo anota pedidos" on public.pedidos for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));

grant insert on public.mensajes to authenticated;
create policy "el equipo apunta mensajes" on public.mensajes for insert to authenticated with check ((select privado.es_equipo()));

grant insert, update on public.ajustes to authenticated;
create policy "los duenos agregan ajustes" on public.ajustes for insert to authenticated with check ((select privado.es_dueno()));
create policy "los duenos cambian ajustes" on public.ajustes for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));

grant update (activo, modo, publico) on public.cobros to authenticated;
create policy "los duenos deciden como cobrar" on public.cobros for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));

grant update (rol, nombre), delete on public.equipo to authenticated;
create policy "los duenos manejan al equipo" on public.equipo for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
create policy "los duenos sacan del equipo" on public.equipo for delete to authenticated using ((select privado.es_dueno()) and id <> (select auth.uid()));

grant update (activo, nombre) on public.puentes to authenticated;
create policy "los duenos apagan puentes" on public.puentes for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
