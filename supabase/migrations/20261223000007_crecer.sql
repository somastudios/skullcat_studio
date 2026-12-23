-- De dónde llega la gente, y un respaldo de todo.

-- ── Ligas con nombre: una para cada lugar donde se enseña una lámpara ──
create table public.ligas (
  clave text primary key check (clave ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(clave) between 2 and 40),
  nombre text not null check (length(btrim(nombre)) between 2 and 60),
  creada_en timestamptz not null default now()
);
-- ── Cuántas veces pasó cada cosa, por día y por lugar. Son cuentas: aquí no hay personas ──
create table public.visitas (
  dia date not null,
  de text not null,
  paso text not null check (paso in ('entra', 'dibuja', 'abre')),
  n int not null default 1 check (n > 0),
  primary key (dia, de, paso)
);
alter table public.pedidos add column llego text check (length(llego) <= 40);

/* Los lugares que la página reconoce sola. Los demás son ligas que hizo el estudio. */
create function privado.puertas() returns text[]
language sql immutable set search_path = '' as $$
  select array['directo', 'instagram', 'facebook', 'tiktok', 'whatsapp', 'buscador', 'historia', 'etiqueta', 'seguimiento', 'regalo', 'duo', 'soma', 'otro']
$$;
/* Un lugar conocido, u 'otro'. Así nadie llena la tabla de basura inventando nombres. */
create function privado.puerta(p text) returns text
language sql stable security definer set search_path = '' as $$
  select case when coalesce(p, '') = '' then 'directo'
    when p = any (privado.puertas()) or exists (select 1 from public.ligas l where l.clave = p) then p
    else 'otro' end
$$;

alter table public.ligas enable row level security;
alter table public.visitas enable row level security;
revoke all on public.ligas, public.visitas from anon, authenticated;
grant select, insert, delete on public.ligas to authenticated;
grant update (nombre) on public.ligas to authenticated;
grant select on public.visitas to authenticated;
create policy "el equipo ve" on public.ligas for select to authenticated using ((select privado.es_equipo()));
create policy "el equipo hace ligas" on public.ligas for insert to authenticated with check ((select privado.es_equipo()) and clave <> all (privado.puertas()));
create policy "el equipo les cambia el nombre" on public.ligas for update to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
create policy "los duenos quitan ligas" on public.ligas for delete to authenticated using ((select privado.es_dueno()));
create policy "el equipo ve" on public.visitas for select to authenticated using ((select privado.es_equipo()));

/* La página cuenta un paso. No pregunta quién es ni lo guarda. */
create function public.pasa(p_paso text, p_de text default 'directo') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_paso is null or p_paso not in ('entra', 'dibuja', 'abre') then return; end if;
  perform privado.limita('pasa:' || privado.origen(), 60, 600);
  insert into public.visitas as v (dia, de, paso) values ((now() at time zone 'America/Mexico_City')::date, privado.puerta(p_de), p_paso)
  on conflict (dia, de, paso) do update set n = v.n + 1;
end $$;

/* Lo contado desde un día, ya sumado: {"instagram": {"entra": 40, "dibuja": 21}}. Los permisos los pone la tabla. */
create function public.afluencia(p_desde date) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(de, pasos), '{}') from (
    select de, jsonb_object_agg(paso, n) as pasos from (select de, paso, sum(n)::int as n from public.visitas where dia >= p_desde group by de, paso) q group by de) r
$$;

/* El pedido ahora también dice de dónde llegó. */
create or replace function public.crea_pedido(p jsonb, p_origen text default 'sin-ip') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.pedidos;
begin
  perform privado.limita('pedido:' || p_origen, 12, 3600);
  v := privado.crea(p || '{"origen":"pagina"}');
  update public.pedidos set llego = privado.puerta(p ->> 'llego') where id = v.id and llego is null;
  return privado.para_quien_pide(v);
end $$;

-- ── El respaldo: todo lo del negocio en un solo archivo. Sin claves, sin códigos y sin celulares ──
create function public.respaldo() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.es_dueno() then raise exception 'Solo quien administra puede bajar el respaldo' using errcode = '42501'; end if;
  return jsonb_build_object('de', 'Skullcat Studio', 'version', 1, 'hecho_en', now(), 'tablas', jsonb_build_object(
    'ajustes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.clave), '[]') from public.ajustes t where t.clave <> 'arranque'),
    'colores', (select coalesce(jsonb_agg(to_jsonb(t) order by t.numero), '[]') from public.colores t),
    'modelos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.modelos t),
    'rollos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.rollos t),
    'disenos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.creado_en, t.id), '[]') from public.disenos t),
    'clientes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.clientes t),
    'pedidos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.pedidos t),
    'partidas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.partidas t),
    'piezas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.piezas t),
    'rollo_movimientos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.rollo_movimientos t),
    'pagos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.pagos t),
    'historial', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.historial t),
    'mensajes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.mensajes t),
    'gastos', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.gastos t),
    'ligas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.clave), '[]') from public.ligas t),
    'visitas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.dia, t.de, t.paso), '[]') from public.visitas t)));
end $$;

revoke all on function privado.puertas(), privado.puerta(text), public.pasa(text, text), public.afluencia(date), public.respaldo() from public, anon, authenticated;
grant execute on function privado.puertas() to authenticated; -- la usa la regla de las ligas
grant select, insert, update, delete on public.ligas, public.visitas to service_role;
grant execute on function public.pasa(text, text) to anon, authenticated;
grant execute on function public.afluencia(date), public.respaldo() to authenticated;
