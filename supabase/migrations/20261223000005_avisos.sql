-- Avisos al celular del equipo, los topes de la impresora en la tienda, y el peso real de las bases.

-- ── Celulares que quieren enterarse ─────────────────────────────────────────────────────────
create table public.celulares (
  id bigint generated always as identity primary key,
  equipo_id uuid not null default auth.uid() references public.equipo (id) on delete cascade,
  liga text not null unique check (liga ~ '^https://' and length(liga) < 1000), -- a dónde se le avisa, la da el navegador
  llave text not null check (length(llave) between 80 and 100),
  secreto text not null check (length(secreto) between 16 and 40),
  creado_en timestamptz not null default now()
);
create index celulares_equipo on public.celulares (equipo_id);
alter table public.celulares enable row level security;
revoke all on public.celulares from anon, authenticated;
grant select (id, equipo_id, liga, creado_en), insert (liga, llave, secreto), delete on public.celulares to authenticated;
grant select, insert, update, delete on public.celulares to service_role;
create policy "cada quien ve los suyos" on public.celulares for select to authenticated using (equipo_id = (select auth.uid()) and (select privado.es_equipo()));
create policy "cada quien da de alta el suyo" on public.celulares for insert to authenticated with check (equipo_id = (select auth.uid()) and (select privado.es_equipo()));
create policy "cada quien quita el suyo" on public.celulares for delete to authenticated using (equipo_id = (select auth.uid()));

/* La firma con la que se mandan los avisos. Se hace sola la primera vez y la parte secreta se queda en Vault. */
create table privado.firma_avisos (
  uno boolean primary key default true check (uno),
  publica text not null,
  secreto_id uuid not null
);
alter table privado.firma_avisos enable row level security;
create policy "nadie" on privado.firma_avisos for select to authenticated using (false);

create function public.guarda_firma_avisos(p_publica text, p_privada text) returns text
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  perform pg_advisory_xact_lock(7293);
  select publica into v from privado.firma_avisos;
  if v is null then
    insert into privado.firma_avisos (publica, secreto_id) values (p_publica, vault.create_secret(p_privada, 'firma_avisos_' || gen_random_uuid(), 'Firma de los avisos al celular'));
    v := p_publica;
  end if;
  return v;
end $$;
create function public.lee_avisos(p_solo uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return jsonb_build_object(
    'publica', (select publica from privado.firma_avisos),
    'privada', (select s.decrypted_secret from vault.decrypted_secrets s join privado.firma_avisos f on f.secreto_id = s.id),
    'celulares', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'liga', c.liga, 'llave', c.llave, 'secreto', c.secreto)), '[]') from public.celulares c where p_solo is null or c.equipo_id = p_solo));
end $$;
revoke all on function public.guarda_firma_avisos(text, text), public.lee_avisos(uuid) from public, anon, authenticated;
grant execute on function public.guarda_firma_avisos(text, text), public.lee_avisos(uuid) to service_role;

-- ── La tienda también dice qué tan grande puede ser una lámpara ─────────────────────────────
create or replace function public.tienda() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'negocio', privado.ajuste('negocio'),
    'tarifas', privado.ajuste('tarifas'),
    'envio', privado.ajuste('envio'),
    'tiempos', privado.ajuste('tiempos'),
    'textos', privado.ajuste('textos'),
    'topes', (select jsonb_build_object('cama', i -> 'cama', 'alto_max', i -> 'alto_max', 'cuelga', i -> 'cuelga') from (select privado.ajuste('impresora') as i) q),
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

-- El peso y el tiempo de las cinco, ya con la base medida en el laminador
update public.modelos m set gramos = v.gramos, minutos = v.minutos
from (values ('mod-01', 140.5, 165), ('mod-02', 196.5, 215), ('mod-03', 163.1, 180), ('mod-04', 151.2, 170), ('mod-05', 282.0, 363)) v(id, gramos, minutos) where m.id = v.id;
