-- Se corre sin internet: node herramientas/sql_lab.mjs supabase/migrations --pruebas pruebas/base.sql
-- Vault no existe en el laboratorio: aquí va uno de mentiras, con las mismas puertas.
create schema if not exists vault;
create table if not exists vault.secrets (id uuid primary key default gen_random_uuid(), name text, secret text);
create or replace view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create or replace function vault.create_secret(s text, n text default null, d text default '') returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
create or replace function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
insert into auth.users (id, email) values (soma.id('duena'), 'duena@ejemplo.mx'), (soma.id('taller'), 'taller@ejemplo.mx'), (soma.id('vecino'), 'vecino@ejemplo.mx') on conflict do nothing;
insert into public.equipo (id, nombre, rol) values (soma.id('duena'), 'Dirección', 'dueno'), (soma.id('taller'), 'Taller', 'taller');
update public.cobros set activo = true where forma in ('transferencia', 'mercadopago');
update public.cobros set publico = '{"dice":"Transferencia","banco":"Banco","clabe":"012345678901234567","titular":"Estudio"}' where forma = 'transferencia';
insert into public.rollos (color_id, gramos, quedan, costo_centavos, ranura) values ('naranja', 1000, 900, 38000, 1), ('blanco', 1000, 60, 38000, 2);
create table public.apuntes (k text primary key, v text);
grant all on public.apuntes to anon, authenticated, service_role;
alter table public.apuntes enable row level security;
create policy t on public.apuntes for all using (true) with check (true);
create function soma.pedido(p_llave int, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('llave', ('00000000-0000-0000-0000-' || lpad(p_llave::text, 12, '0')), 'cliente', jsonb_build_object('nombre', 'Persona de prueba', 'telefono', '341 000 ' || lpad(p_llave::text, 4, '0')),
    'entrega', 'recoger', 'forma', 'transferencia', 'partidas', jsonb_build_array(jsonb_build_object('tipo', 'modelo', 'modelo_id', 'mod-05', 'colores', jsonb_build_array('naranja'), 'gramos', 200, 'minutos', 300, 'costo', 21000,
      'piezas', jsonb_build_array(jsonb_build_object('nombre', 'Pantalla', 'colores', jsonb_build_array('naranja'), 'gramos', 200, 'minutos', 300, 'capas', 850))))) || p_extra
$$;

-- ═══ El público ═══
-- como: anonimo
-- prueba: la tienda se abre con cinco modelos y sin decir lo privado
-- espera: 5|false
select jsonb_array_length(t -> 'modelos') || '|' || (t::text ~ 'kiloFilamento|clave|012345678901234567') from public.tienda() t;
-- prueba: si llega dañada, la página contesta lo mismo que las letras chicas
-- espera: true
select (public.tienda() -> 'textos' ->> 'dudas') like '%Te hacemos otra o te regresamos tu dinero, tú escoges.%';

-- prueba: el primer Skullcat arranca con las cinco que ha sacado el estudio, en orden
-- espera: 5|1 2 3 4 5|MOD 01 rosa|true
select jsonb_array_length(g) || '|' || (select string_agg(q ->> 'p', ' ') from jsonb_array_elements(g) q) || '|' || (g -> 0 ->> 'n') || '|' || (g -> 0 ->> 'e') from public.gato() g;
-- falla: el público no ve clientes
-- error: 42501
select * from public.clientes;
-- falla: ni pedidos
-- error: 42501
select * from public.pedidos;
-- falla: ni ajustes por la puerta de atrás
-- error: 42501
select * from public.ajustes;
-- falla: ni cómo se cobra
-- error: 42501
select * from public.cobros;
-- falla: no puede crear un pedido sin pasar por el servidor
-- error: 42501
select public.crea_pedido(soma.pedido(1));
-- falla: ni leer una clave de cobro
-- error: 42501
select public.lee_clave('mercadopago');
-- falla: ni declararse pagado
-- error: 42501
select public.registra_pago(1, 'mercadopago', 'x', 'aprobado', 1, 'real', 'x', '{}');
-- falla: ni meterse al equipo
-- error: 42501
select public.mete_al_equipo(soma.id('vecino'), 'Colado', 'dueno');
-- falla: ni tocar las funciones de adentro
-- error: 42501
select privado.crea(soma.pedido(1));

-- como: vecino
-- prueba: alguien con cuenta pero fuera del equipo no ve nada
-- espera: 0
select (select count(*) from public.clientes) + (select count(*) from public.pedidos) + (select count(*) from public.ajustes) + (select count(*) from public.modelos) + (select count(*) from public.cobros);
-- falla: ni puede mover un pedido
-- error: 42501
select public.pasa_a(1, 'en_cola');
-- falla: ni apuntar un gasto
-- error: 42501
insert into public.gastos (concepto, centavos) values ('colado', 100);

-- ═══ Pedir ═══
-- como: service
-- prueba: el precio lo pone la base aunque manden otro
-- espera: SK-0001|45000|nuevo
select (r ->> 'folio') || '|' || (r ->> 'total') || '|' || (r ->> 'estado') from public.crea_pedido(soma.pedido(1, '{"total":1,"descuento":44000}')) r;
-- prueba: si el envío se repite, es el mismo pedido
-- espera: SK-0001
select r ->> 'folio' from public.crea_pedido(soma.pedido(1)) r;
-- prueba: con envío se cobra el envío
-- espera: 60000
select r ->> 'total' from public.crea_pedido(soma.pedido(2, '{"entrega":"envio","direccion":{"calle":"Reforma 10","cp":"49000"}}')) r;
-- prueba: desde mil pesos el envío es gratis
-- espera: 135000
select r ->> 'total' from public.crea_pedido(jsonb_set(soma.pedido(3, '{"entrega":"envio","direccion":{"calle":"Reforma 10","cp":"49000"}}'), '{partidas,0,cantidad}', '3')) r;
-- prueba: tres lámparas forman tres piezas en la cola
-- espera: 3
select count(*) from public.piezas z join public.partidas x on x.id = z.partida_id join public.pedidos p on p.id = x.pedido_id where p.folio = 'SK-0003';
-- falla: envío sin dirección no se vale
-- error: P0422
select public.crea_pedido(soma.pedido(4, '{"entrega":"envio"}'));
-- falla: ni un color que no existe en ese modelo
-- error: P0422
select public.crea_pedido(jsonb_set(soma.pedido(4), '{partidas,0,colores,0}', '"azul"'));
-- falla: ni un teléfono a medias
-- error: P0422
select public.crea_pedido(jsonb_set(soma.pedido(4), '{cliente,telefono}', '"341"'));
-- falla: ni cantidades negativas
-- error: P0422
select public.crea_pedido(jsonb_set(soma.pedido(4), '{partidas,0,cantidad}', '-1'));
-- falla: ni una lámpara a la medida sin código de verdad
-- error: P0422
select public.crea_pedido(jsonb_set(soma.pedido(4), '{partidas}', '[{"tipo":"medida","precio":55000,"codigo":"hola","colores":["rosa"]}]'));
-- prueba: a la medida entra con su código y su precio calculado en el servidor
-- espera: 110000
select r ->> 'total' from public.crea_pedido(jsonb_set(soma.pedido(5), '{partidas}', '[{"tipo":"medida","precio":55000,"cantidad":2,"codigo":"SK2-ABC","nombre":"La de mi buró","colores":["rosa"],"diseno":{"a":1},"piezas":[{"nombre":"Pieza A","colores":["rosa"],"gramos":80,"minutos":90,"capas":400},{"nombre":"Pieza B","colores":["rosa"],"gramos":70,"minutos":80,"capas":300}]}]')) r;

-- como: admin
update public.modelos set existencias = 2 where id = 'mod-02';
insert into public.apuntes select 'token1', token::text from public.pedidos where folio = 'SK-0001';
-- como: service
-- prueba: lo que hay en el estante se aparta
-- espera: 0
do $$ begin perform public.crea_pedido(jsonb_set(soma.pedido(6), '{partidas}', '[{"tipo":"modelo","modelo_id":"mod-02","colores":["azul"],"cantidad":2}]')); end $$;
select existencias from public.modelos where id = 'mod-02';
-- falla: el siguiente ya no alcanza
-- error: P0409
select public.crea_pedido(jsonb_set(soma.pedido(7), '{partidas}', '[{"tipo":"modelo","modelo_id":"mod-02","colores":["azul"],"cantidad":1}]'));

-- ═══ Seguir ═══
-- como: anonimo
-- prueba: con la liga se ve el pedido, sin teléfono ni dirección
-- espera: SK-0001|Persona|false
select (s ->> 'folio') || '|' || (s ->> 'nombre') || '|' || (s::text ~ '3410000001|telefono|calle') from public.seguir((select v::uuid from public.apuntes where k = 'token1')) s;
-- prueba: con una liga inventada no se ve nada
-- espera: true
select public.seguir(gen_random_uuid()) is null;

-- ═══ Cobrar ═══
-- como: service
-- prueba: el aviso de pago marca el pedido
-- espera: pagado
do $$ begin perform public.registra_pago(2, 'mercadopago', 'mp-1', 'aprobado', 60000, 'prueba', 'ev-1', '{}'); end $$;
select estado from public.pedidos where id = 2;
-- prueba: el mismo aviso otra vez no cuenta
-- espera: repetido
select public.registra_pago(2, 'mercadopago', 'mp-1', 'aprobado', 60000, 'prueba', 'ev-1', '{}');
-- prueba: un aviso viejo que llega tarde no regresa el pago
-- espera: llegó tarde|aprobado
select r || '|' || (select estado from public.pagos where proveedor_id = 'mp-1') from public.registra_pago(2, 'mercadopago', 'mp-1', 'pendiente', 60000, 'prueba', 'ev-2', '{}') r;
-- prueba: un pago por menos no marca nada
-- espera: el monto no cuadra|nuevo
select r || '|' || (select estado from public.pedidos where id = 3) from public.registra_pago(3, 'mercadopago', 'mp-2', 'aprobado', 100, 'prueba', 'ev-3', '{}') r;
-- prueba: el aviso puede llegar antes que nada y de un pedido que no existe
-- espera: sin pedido
select public.registra_pago(999, 'mercadopago', 'mp-3', 'aprobado', 100, 'prueba', 'ev-4', '{}');
-- prueba: la clave se guarda cifrada y solo se ven sus últimos cuatro
-- espera: 1234
do $$ begin perform public.guarda_clave('mercadopago', 'APP_USR-secreto-1234', 'firma-abc'); end $$;
select clave_termina from public.cobros where forma = 'mercadopago';
-- prueba: el servidor sí la puede leer
-- espera: APP_USR-secreto-1234|firma-abc
select (c ->> 'clave') || '|' || (c ->> 'firma') from public.lee_clave('mercadopago') c;
-- prueba: el cliente deja su comprobante
-- espera: en_revision
do $$ begin perform public.deja_comprobante((select v::uuid from public.apuntes where k = 'token1'), 'comprobantes/x.jpg'); end $$;
select estado from public.pagos where pedido_id = 1;

-- como: duena
-- falla: ni quien administra puede leer en qué cajón está la clave
-- error: 42501
select clave_id from public.cobros;
-- falla: ni la clave
-- error: 42501
select public.lee_clave('mercadopago');
-- prueba: aprueba el comprobante y el pedido queda pagado
-- espera: pagado
do $$ begin perform public.revisa_comprobante((select id from public.pagos where pedido_id = 1), true); end $$;
select estado from public.pedidos where id = 1;
-- falla: aprobarlo dos veces no se puede
-- error: P0409
select public.revisa_comprobante((select id from public.pagos where pedido_id = 1), true);
-- falla: no se cobra de más
-- error: P0422
select public.cobra(1, 100, 'efectivo');

-- ═══ Imprimir ═══
-- como: taller
-- falla: nadie entrega algo que no se ha impreso
-- error: P0409
select public.pasa_a(1, 'entregado');
-- prueba: pasa a la cola
-- espera: en_cola
do $$ begin perform public.pasa_a(1, 'en_cola'); end $$;
select estado from public.pedidos where id = 1;
-- falla: no se puede marcar listo con piezas pendientes
-- error: P0409
select public.pasa_a(1, 'listo');
-- falla: un rollo que no alcanza no arranca
-- error: P0409
select public.empieza_pieza((select z.id from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = 1), 2);
-- prueba: empieza y el pedido se entera
-- espera: imprimiendo
do $$ begin perform public.empieza_pieza((select z.id from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = 1), 1); end $$;
select estado from public.pedidos where id = 1;
-- prueba: si falla se apunta lo tirado y se forma otra
-- espera: 850.0|2
do $$ begin perform public.falla_pieza((select z.id from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = 1 and z.estado = 'imprimiendo'), 50, 'se despegó'); end $$;
select (select quedan from public.rollos where id = 1) || '|' || max(z.intento) from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = 1;
-- prueba: al terminar baja el filamento y el pedido pasa a acabados
-- espera: 650.0|acabados
do $$ declare z bigint := (select q.id from public.piezas q join public.partidas x on x.id = q.partida_id where x.pedido_id = 1 and q.estado = 'en_cola'); begin perform public.empieza_pieza(z, 1); perform public.termina_pieza(z); end $$;
select (select quedan from public.rollos where id = 1) || '|' || (select estado from public.pedidos where id = 1);
-- prueba: listo y entregado, con su historial completo
-- espera: entregado|true
do $$ begin perform public.pasa_a(1, 'listo'); perform public.pasa_a(1, 'entregado'); end $$;
select estado || '|' || (select count(*) >= 8 from public.historial where pedido_id = 1) from public.pedidos where id = 1;
-- prueba: cancelar regresa lo apartado al estante
-- espera: 2
do $$ begin perform public.pasa_a((select id from public.pedidos where llave = '00000000-0000-0000-0000-000000000006'), 'cancelado', 'Se arrepintió'); end $$;
select existencias from public.modelos where id = 'mod-02';
-- falla: cancelar sin decir por qué no se vale
-- error: P0422
select public.pasa_a(2, 'cancelado');
-- falla: el taller no cambia los ajustes
-- error: 42501
insert into public.ajustes (clave, valor) values ('otro', '{}');
-- prueba: ni puede prender una forma de cobro
-- espera: true
update public.cobros set activo = false where forma = 'efectivo';
select activo from public.cobros where forma = 'efectivo';
-- falla: el filamento no se corrige por fuera
-- error: 42501
update public.rollos set quedan = 1000 where id = 1;
-- prueba: se ajusta con su renglón
-- espera: 700.0|ajuste
do $$ begin perform public.ajusta_rollo(1, 700, 'lo pesé'); end $$;
select (select quedan from public.rollos where id = 1) || '|' || (select tipo from public.rollo_movimientos order by id desc limit 1);
-- prueba: una venta de bazar queda cobrada y entregada en un paso, y baja del estante
-- espera: entregado|1
do $$ begin perform public.pedido_a_mano(jsonb_set(soma.pedido(20), '{partidas}', '[{"tipo":"modelo","modelo_id":"mod-02","colores":["azul"],"cantidad":1}]') || '{"origen":"bazar","entrega":"mano","forma":"efectivo","cobrado":30000,"entregado":true}'); end $$;
select (select estado from public.pedidos where llave = '00000000-0000-0000-0000-000000000020') || '|' || (select existencias from public.modelos where id = 'mod-02');

-- ═══ La impresora ═══
-- falla: sin puente encendido no se manda nada
-- error: P0409
select public.manda_imprimir(1, 1, true);
-- falla: solo quien administra da de alta la computadora
-- error: 42501
select public.crea_puente('Compu');
-- como: duena
insert into public.apuntes select 'puente', public.crea_puente('Compu del taller');
-- como: service
-- prueba: el puente late y todavía no tiene nada que hacer
-- espera: true
select public.puente_late((select v from public.apuntes where k = 'puente'), '{"cama":24}') is null;
-- falla: un puente que nadie dio de alta no entra
-- error: 42501
select public.puente_late('puente_falso', '{}');
-- como: taller
do $$ begin perform public.pasa_a(2, 'en_cola'); end $$;
-- falla: nunca arranca sin confirmar la cama
-- error: P0422
select public.manda_imprimir((select z.id from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = 2), 1, false);
-- prueba: con la cama limpia, sí
-- espera: pedida
do $$ begin perform public.manda_imprimir((select z.id from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = 2), 1, true); end $$;
select estado from public.ordenes;
-- como: service
-- prueba: el puente se la lleva con su código y su ranura
-- espera: SK-0002|1
select (o ->> 'folio') || '|' || (o #>> '{ranuras,naranja}') from public.puente_late((select v from public.apuntes where k = 'puente'), '{}') o;
-- prueba: cuenta por qué capa va
-- espera: 400
do $$ begin perform public.puente_cuenta((select v from public.apuntes where k = 'puente'), 1, 'imprimiendo', 400, 850); end $$;
select capa from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = 2;
-- prueba: y al terminar cierra todo solo
-- espera: acabados|terminada
do $$ begin perform public.puente_cuenta((select v from public.apuntes where k = 'puente'), 1, 'terminada', 850, 850); end $$;
select (select estado from public.pedidos where id = 2) || '|' || (select estado from public.ordenes where id = 1);

-- ═══ Imprimir lo que sea ═══
-- como: taller
-- falla: una suelta tampoco arranca sin confirmar la cama
-- error: P0422
select public.imprime_ya('{"codigo":"SK2-ABCDEF-1","titulo":"La que mandaron","piezas":[{"nombre":"Pantalla","colores":["naranja"],"gramos":90,"minutos":220,"capas":900}]}');
-- prueba: con dos clics arranca la pantalla de una lámpara que no es de ningún pedido, y su base se queda formada
-- espera: true|imprimiendo|en_cola
insert into public.apuntes select 'suelta', public.imprime_ya('{"cama_limpia":true,"rollo":1,"modelo":"mod-05","codigo":"SK2-ABCDEF-1","titulo":"La que mandaron","piezas":[{"nombre":"Pantalla","colores":["naranja"],"gramos":90,"minutos":220,"capas":900},{"nombre":"Base","colores":["base"],"gramos":60,"minutos":95,"capas":250}]}')::text;
select ((select v from public.apuntes where k = 'suelta')::jsonb ->> 'puente') || '|' || string_agg(estado::text, '|' order by id) from public.piezas where partida_id is null;
-- falla: con una en la cama no se manda otra
-- error: P0409
select public.imprime_ya('{"cama_limpia":true,"codigo":"SK2-ABCDEF-2","titulo":"Otra","piezas":[{"nombre":"Pantalla","colores":["rosa"],"gramos":90,"minutos":220,"capas":900}]}');
-- prueba: pero sí se puede dejar formada
-- espera: 2
do $$ begin perform public.imprime_ya('{"forma":true,"codigo":"SK2-ABCDEF-2","titulo":"Otra","piezas":[{"nombre":"Pantalla","colores":["rosa"],"gramos":90,"minutos":220,"capas":900}]}'); end $$;
select count(*) from public.piezas where partida_id is null and estado = 'en_cola';
-- como: service
-- prueba: el puente se lleva la suelta con su código, su ranura y su material
-- espera: SUELTA|SK2-ABCDEF-1|1|PETG|La que mandaron
select (o ->> 'folio') || '|' || (o ->> 'codigo') || '|' || (o #>> '{ranuras,naranja}') || '|' || (o ->> 'material') || '|' || (o ->> 'titulo') from public.puente_late((select v from public.apuntes where k = 'puente'), '{}') o;
-- prueba: al terminar, dice qué salió y qué sigue
-- espera: Pantalla|La que mandaron|Base
do $$ begin perform public.puente_cuenta((select v from public.apuntes where k = 'puente'), (select max(id) from public.ordenes), 'terminada', 900, 900); end $$;
select (q ->> 'nombre') || '|' || (q ->> 'titulo') || '|' || (q ->> 'sigue') from public.que_salio((select max(id) from public.ordenes)) q;
-- como: taller
-- prueba: la base sigue con un solo botón, y al salir completa suma una al estante
-- espera: imprimiendo|1
update public.modelos set existencias = 0 where id = 'mod-05';
do $$ begin perform public.imprime_ya(jsonb_build_object('cama_limpia', true, 'pieza', (select id from public.piezas where partida_id is null and nombre = 'Base' and estado = 'en_cola'))); end $$;
insert into public.apuntes select 'base', estado::text from public.piezas where partida_id is null and nombre = 'Base';
do $$ begin perform public.termina_pieza((select id from public.piezas where partida_id is null and nombre = 'Base')); end $$;
select (select v from public.apuntes where k = 'base') || '|' || existencias from public.modelos where id = 'mod-05';
-- como: taller
update public.modelos set existencias = null where id = 'mod-05';
-- prueba: una suelta que falla se forma otra vez con todo y su código
-- espera: 2|SK2-ABCDEF-2
do $$ begin
  perform public.imprime_ya(jsonb_build_object('cama_limpia', true, 'pieza', (select id from public.piezas where titulo = 'Otra' and estado = 'en_cola')));
  perform public.falla_pieza((select id from public.piezas where titulo = 'Otra' and estado = 'imprimiendo'), 10, 'Se despegó');
end $$;
select intento || '|' || codigo from public.piezas where titulo = 'Otra' and estado = 'en_cola';
-- prueba: y si ya no la quieren, se quita de la cola
-- espera: 0
do $$ begin perform public.quita_suelta((select id from public.piezas where titulo = 'Otra' and estado = 'en_cola')); end $$;
select count(*) from public.piezas where partida_id is null and estado = 'en_cola';
-- falla: una pieza suelta sin código no entra
-- error: P0422
select public.imprime_ya('{"cama_limpia":true,"titulo":"Nada"}');
-- como: anonimo
-- falla: nadie de afuera puede mandar a imprimir
-- error: 42501
select public.imprime_ya('{"cama_limpia":true,"codigo":"SK2-ABCDEF-1","titulo":"x","piezas":[{"nombre":"Pantalla","colores":["naranja"],"gramos":1,"minutos":1,"capas":1}]}');
-- como: service
do $$ begin perform public.crea_pedido(soma.pedido(77, '{"forma":"efectivo"}'), 'otra-ip'); end $$;
-- como: taller
-- prueba: un pedido en efectivo que acaba de caer se imprime con esos mismos dos clics
-- espera: imprimiendo|imprimiendo
do $$ begin perform public.imprime_ya(jsonb_build_object('cama_limpia', true, 'pedido', (select max(id) from public.pedidos))); end $$;
select p.estado || '|' || (select z.estado from public.piezas z join public.partidas x on x.id = z.partida_id where x.pedido_id = p.id order by z.id limit 1) from public.pedidos p where p.id = (select max(id) from public.pedidos);
do $$ begin perform public.termina_pieza((select id from public.piezas where estado = 'imprimiendo')); end $$;
-- como: service
do $$ begin perform public.crea_pedido(soma.pedido(78), 'otra-ip'); end $$;
-- como: taller
-- falla: y uno sin pagar todavía no
-- error: P0409
select public.imprime_ya(jsonb_build_object('cama_limpia', true, 'pedido', (select max(id) from public.pedidos)));
do $$ begin perform public.pasa_a((select max(id) from public.pedidos), 'cancelado', 'Era de prueba'); end $$;

-- ═══ Lo grabado ═══
-- como: service
do $$ declare q jsonb := soma.pedido(79, '{"forma":"efectivo"}'); begin
  perform public.crea_pedido(jsonb_set(q, '{partidas,0}', (q #> '{partidas,0}') || '{"tipo":"medida","modelo_id":null,"publica":false,"precio":45000,"nombre":"La grosera","codigo":"SK2-ABCDEF-9","diseno":{"sin_ensenar":true}}'), 'otra-ip');
end $$;
insert into public.apuntes select 'token grosero', token::text from public.pedidos order by id desc limit 1;
insert into public.apuntes select 'partida grosera', max(id)::text from public.partidas;
-- como: anonimo
-- falla: una con groserías grabadas no se vuelve pública ni con la liga de su pedido
-- error: P0422
select public.ensena((select v::uuid from public.apuntes where k = 'token grosero'), (select v::bigint from public.apuntes where k = 'partida grosera'), true);
-- como: taller
do $$ begin perform public.pasa_a((select max(id) from public.pedidos), 'cancelado', 'Era de prueba'); end $$;

-- ═══ Las dudas ═══
-- como: anonimo
-- prueba: la página dice cómo volver a ver un pedido, una sola vez
-- espera: 5|1
select jsonb_array_length(t -> 'textos' -> 'dudas') || '|' || (select count(*) from jsonb_array_elements(t -> 'textos' -> 'dudas') d where d ->> 'p' = '¿Cómo veo mi pedido?') from public.tienda() t;

-- ═══ El gato y la repisa ═══
-- como: service
insert into public.apuntes select k, r ->> k from public.publica('{"codigo":"SK2-X","diseno":{"a":1},"nombre":"Mía","autor":"Yo"}') r, unnest(array['id', 'llave']) k;
-- como: anonimo
-- prueba: la que se hace pública sale en la repisa, pero todavía no prende nada en el gato
-- espera: 1|Mía|Yo|apagada|5
select (r ->> 'hay') || '|' || (r #>> '{lamparas,0,n}') || '|' || (r #>> '{lamparas,0,a}') || '|' || coalesce(r #>> '{lamparas,0,p}', 'apagada') || '|' || jsonb_array_length(public.gato()) from public.repisa() r;
-- prueba: la repisa no enseña la llave de nadie
-- espera: false
select public.repisa()::text like '%' || (select v from public.apuntes where k = 'llave') || '%' or public.repisa()::text like '%llave%';
-- prueba: cualquiera le prende la luz a la que le gusta, una vez, y la puede apagar
-- espera: 1|0|1
select (public.me_gusta(v::uuid, 'visitante-numero-uno') ->> 'gustos') || '|' || (public.me_gusta(v::uuid, 'visitante-numero-uno') ->> 'gustos') || '|' || (public.me_gusta(v::uuid, 'visitante-numero-dos') ->> 'gustos') from public.apuntes where k = 'id';
-- falla: con otra llave nadie la esconde
-- error: P0409
select public.esconde((select v::uuid from public.apuntes where k = 'id'), gen_random_uuid());
-- como: service
-- prueba: pedir la que dibujaste, sin pagar, no prende nada
-- espera: 5
select public.crea_pedido(jsonb_set(soma.pedido(40), '{partidas}', '[{"tipo":"medida","precio":55000,"codigo":"SK2-LUZ","nombre":"La de mi buró","colores":["rosa"],"diseno":{"a":1},"publica":true},{"tipo":"medida","precio":55000,"codigo":"SK2-SECRETA","nombre":"Secreta","colores":["rosa"],"diseno":{"a":2}}]') || '{"apodo":"  Nube  "}', 'lab-gato');
select jsonb_array_length(public.gato());
-- como: admin
-- prueba: en cuanto se paga, la pública prende la que sigue con el apodo de quien la compró. La privada no sale en ningún lado
-- espera: 6|Nube|La de mi buró|6|2
update public.pedidos set estado = 'pagado' where id = (select pedido_id from public.partidas where codigo = 'SK2-LUZ');
insert into public.apuntes select 'luz', luz_id::text from public.partidas where codigo = 'SK2-LUZ';
select d.puesto || '|' || d.autor || '|' || d.nombre || '|' || jsonb_array_length(public.gato()) || '|' || (public.repisa() ->> 'hay') from public.partidas x join public.disenos d on d.id = x.luz_id where x.codigo = 'SK2-LUZ';
insert into public.apuntes select 'token', token::text from public.pedidos where id = (select pedido_id from public.partidas where codigo = 'SK2-LUZ');
insert into public.apuntes select 'secreta', id::text from public.partidas where codigo = 'SK2-SECRETA';
insert into public.apuntes select 'mia', id::text from public.partidas where codigo = 'SK2-LUZ';
-- como: anonimo
-- prueba: quien sigue su pedido sabe qué luz le tocó y cuál guardó
-- espera: 6|true|nada|false
select (x #>> '{partidas,0,luz}') || '|' || (x #>> '{partidas,0,publica}') || '|' || coalesce(x #>> '{partidas,1,luz}', 'nada') || '|' || (x #>> '{partidas,1,publica}') from public.seguir((select v::uuid from public.apuntes where k = 'token')) x;
-- prueba: desde su pedido puede cambiar de opinión y enseñar la que había guardado
-- espera: 7
do $$ begin perform public.ensena((select v::uuid from public.apuntes where k = 'token'), (select v::bigint from public.apuntes where k = 'secreta'), true); end $$;
select public.seguir((select v::uuid from public.apuntes where k = 'token')) #>> '{partidas,1,luz}';
-- prueba: o guardar la que ya estaba prendida, y su lugar queda libre
-- espera: nada|6|2
do $$ begin perform public.ensena((select v::uuid from public.apuntes where k = 'token'), (select v::bigint from public.apuntes where k = 'mia'), false); end $$;
select coalesce(public.seguir((select v::uuid from public.apuntes where k = 'token')) #>> '{partidas,0,luz}', 'nada') || '|' || jsonb_array_length(public.gato()) || '|' || (public.repisa() ->> 'hay');
-- falla: con la liga de otro pedido no se toca
-- error: P0404
select public.ensena(gen_random_uuid(), (select v::bigint from public.apuntes where k = 'mia'), true);
-- como: service
select public.crea_pedido(jsonb_set(soma.pedido(41), '{partidas}', '[{"tipo":"medida","precio":55000,"codigo":"SK2-X","nombre":"Mía","colores":["rosa"],"diseno":{"a":1}}]'), 'lab-gato');
select public.crea_pedido(jsonb_set(soma.pedido(42), '{partidas}', '[{"tipo":"medida","precio":55000,"codigo":"SK2-X","nombre":"Mía","colores":["rosa"],"diseno":{"a":1}}]'), 'lab-gato');
-- como: admin
-- prueba: quien se lleva una de la repisa le prende su luz a quien la hizo, y si otra persona pide la misma no se repite
-- espera: 1|6|Yo|7
update public.pedidos set estado = 'pagado' where id in (select pedido_id from public.partidas where codigo = 'SK2-X');
select (select count(*) from public.disenos where codigo = 'SK2-X') || '|' || puesto || '|' || autor || '|' || jsonb_array_length(public.gato()) from public.disenos where codigo = 'SK2-X';
-- como: anonimo
-- falla: la que ya prendió su luz no se esconde desde la repisa
-- error: P0409
select public.esconde((select v::uuid from public.apuntes where k = 'id'), (select v::uuid from public.apuntes where k = 'llave'));
-- como: admin
-- prueba: una lámpara de catálogo no prende luces
-- espera: 0
select count(*) from public.partidas where tipo = 'modelo' and luz_id is not null;
-- como: anonimo
-- prueba: con tres reportes se esconde sola, del gato y de la repisa
-- espera: 6|1
do $$ declare q text; begin foreach q in array array['persona-que-reporta-1', 'persona-que-reporta-2', 'persona-que-reporta-3', 'persona-que-reporta-3'] loop perform public.reportar((select v::uuid from public.apuntes where k = 'id'), q, 'grosero'); end loop; end $$;
select jsonb_array_length(public.gato()) || '|' || (public.repisa() ->> 'hay');
-- como: taller
-- prueba: el estudio la ve, la revisa y la regresa
-- espera: 7|2
update public.disenos set visible = true, revisado = true where codigo = 'SK2-X';
select jsonb_array_length(public.gato()) || '|' || (public.repisa() ->> 'hay');
-- como: admin
-- prueba: si el pedido se cancela suelta su luz, y la toma quien sigue
-- espera: 6|7
update public.pedidos set estado = 'cancelado' where id = (select pedido_id from public.partidas where codigo = 'SK2-SECRETA');
select jsonb_array_length(public.gato()) || '|' || privado.siguiente_luz();
-- prueba: lleno el primer Skullcat, la que sigue es la 730
-- espera: 730
insert into public.disenos (codigo, diseno, puesto) select 'SK2-LLENO', '{}', n from generate_series(7, 729) n;
select privado.siguiente_luz();
-- prueba: y al vaciarlo todo queda como estaba
-- espera: 7
delete from public.disenos where codigo = 'SK2-LLENO';
select privado.siguiente_luz();

-- ═══ Volver a tu pedido ═══
-- como: service
select public.crea_pedido(jsonb_set(soma.pedido(43), '{partidas}', jsonb_build_array(jsonb_build_object('tipo', 'medida', 'precio', 55000, 'codigo', 'SK2-X', 'nombre', 'Mía', 'colores', '["rosa"]'::jsonb, 'diseno', '{"a":1}'::jsonb, 'diseno_id', (select v from public.apuntes where k = 'id')))), 'lab-gato');
-- como: admin
insert into public.apuntes select k, v from (select p.token::text as t, x.id::text as x from public.partidas x join public.pedidos p on p.id = x.pedido_id where x.codigo = 'SK2-X' and x.diseno_id is not null) q, lateral (values ('token-otro', q.t), ('partida-otro', q.x)) e (k, v);
insert into public.apuntes select k, v from (select p.token::text as t, x.id::text as x from public.partidas x join public.pedidos p on p.id = x.pedido_id where x.codigo = 'SK2-X' and x.luz_id is not null) q, lateral (values ('token-mio', q.t), ('partida-mia', q.x)) e (k, v);
-- como: anonimo
-- prueba: quien escogió una de la repisa no decide por quien la dibujó
-- espera: nada
select coalesce(public.seguir((select v::uuid from public.apuntes where k = 'token-otro')) #>> '{partidas,0,publica}', 'nada');
-- falla: ni la esconde desde su pedido
-- error: P0403
select public.ensena((select v::uuid from public.apuntes where k = 'token-otro'), (select v::bigint from public.apuntes where k = 'partida-otro'), false);
-- prueba: sin la llave de cuando la puso en la repisa, desde un pedido no se esconde la de nadie
-- espera: true
do $$ begin perform public.ensena((select v::uuid from public.apuntes where k = 'token-mio'), (select v::bigint from public.apuntes where k = 'partida-mia'), false); end $$;
select exists (select 1 from jsonb_array_elements(public.repisa() -> 'lamparas') l where l ->> 'c' = 'SK2-X');
-- prueba: con su llave sí, y se va también del gato
-- espera: false|false
do $$ begin perform public.ensena((select v::uuid from public.apuntes where k = 'token-mio'), (select v::bigint from public.apuntes where k = 'partida-mia'), false, (select v::uuid from public.apuntes where k = 'llave')); end $$;
select exists (select 1 from jsonb_array_elements(public.repisa() -> 'lamparas') l where l ->> 'c' = 'SK2-X') || '|' || exists (select 1 from jsonb_array_elements(public.gato()) l where l ->> 'c' = 'SK2-X');
-- prueba: si cambia de opinión regresa la misma, con los gustos que ya tenía
-- espera: 1|true
do $$ begin perform public.ensena((select v::uuid from public.apuntes where k = 'token-mio'), (select v::bigint from public.apuntes where k = 'partida-mia'), true, (select v::uuid from public.apuntes where k = 'llave')); end $$;
select (select l ->> 'g' from jsonb_array_elements(public.repisa() -> 'lamparas') l where l ->> 'c' = 'SK2-X') || '|' || exists (select 1 from jsonb_array_elements(public.gato()) l where l ->> 'c' = 'SK2-X');
-- como: anonimo
-- prueba: con el folio y el WhatsApp con que se pidió, escritos como sea, regresa a su pedido
-- espera: true|true
select (public.busca_pedido((select 'sk-' || lpad(id::text, 4, '0') from (select substr(public.seguir(v::uuid) ->> 'folio', 4)::int as id from public.apuntes where k = 'token') q), '+52 341 000 0040')::text = (select v from public.apuntes where k = 'token')) || '|' ||
  (public.busca_pedido((select ltrim(substr(public.seguir(v::uuid) ->> 'folio', 4), '0') from public.apuntes where k = 'token'), '3410000040')::text = (select v from public.apuntes where k = 'token'));
-- prueba: con otro teléfono no lo encuentra
-- espera: nada
select coalesce(public.busca_pedido((select public.seguir(v::uuid) ->> 'folio' from public.apuntes where k = 'token'), '3410000041')::text, 'nada');
-- falla: y quien los va probando se topa con el freno
-- error: P0429
select count(public.busca_pedido('SK-0002', '341999' || lpad(i::text, 4, '0'))) from generate_series(1, 12) i;

-- ═══ Quién entra ═══
-- como: admin
insert into public.ajustes (clave, valor) values ('arranque', jsonb_build_object('hash', encode(sha256(convert_to('CLAVE-UNICA', 'UTF8')), 'hex')));
-- como: service
-- falla: si ya hay quien administre, el código de arranque no sirve
-- error: P0409
select public.arranca(soma.id('vecino'), 'Colado', 'clave-unica');
-- como: admin
delete from public.equipo where rol = 'dueno';
-- como: service
-- falla: con otro código tampoco
-- error: P0403
select public.arranca(soma.id('vecino'), 'Colado', 'otra');
-- prueba: con el bueno sí, y se gasta
-- espera: dueno|0
do $$ begin perform public.arranca(soma.id('duena'), 'Dirección', 'clave-unica'); end $$;
select (select rol from public.equipo where id = soma.id('duena')) || '|' || (select count(*) from public.ajustes where clave = 'arranque');

-- ═══ Lo que se vence ═══
-- como: admin
update public.pedidos set creado_en = now() - interval '3 days' where estado = 'nuevo';
-- como: taller
-- prueba: los que no se pagaron a tiempo se cancelan solos
-- espera: 0
do $$ begin perform public.pone_al_dia(); end $$;
select count(*) from public.pedidos where estado = 'nuevo';

-- ═══ Avisos al celular ═══
-- como: taller
-- prueba: cada quien da de alta su celular
insert into public.celulares (liga, llave, secreto) values ('https://push.ejemplo/a', repeat('A', 87), repeat('b', 22));
-- espera: 1
select count(*) from public.celulares;
-- falla: pero no se pueden leer sus llaves
-- error: 42501
select llave from public.celulares;
-- falla: ni dar de alta el de otra persona
-- error: 42501
insert into public.celulares (equipo_id, liga, llave, secreto) values (soma.id('duena'), 'https://push.ejemplo/b', repeat('A', 87), repeat('b', 22));
-- falla: ni leer la firma del estudio
-- error: 42501
select public.lee_avisos();
-- como: duena
-- prueba: nadie ve el celular de los demás
-- espera: 0
select count(*) from public.celulares;
-- como: anonimo
-- falla: y sin cuenta, nada
-- error: 42501
select * from public.celulares;

-- ═══ La mudanza ═══
-- como: duena
-- prueba: trae clientes sin repetir ni pisar
-- espera: 1|1|2
select (r ->> 'nuevos') || '|' || (r ->> 'ya') || '|' || (r ->> 'sin_telefono') from (select public.trae_clientes('[{"nombre":"Nueva Persona","telefono":"+52 341 777 0001","avisos":true},{"nombre":"Repetida","telefono":"3410000001"},{"nombre":"Sin","telefono":""},{"nombre":"X","telefono":"3417770002"}]') as r) q;
-- espera: Nueva Persona|true
select nombre || '|' || avisos from public.clientes where telefono = '3417770001';
-- como: taller
-- falla: solo quien administra
-- error: 42501
select public.trae_clientes('[]');

-- ═══ De dónde llegan ═══
-- como: anonimo
-- prueba: la página cuenta pasos, y lo que no conoce no lo apunta
do $$ begin perform public.pasa('entra', 'instagram'); perform public.pasa('entra', 'instagram'); perform public.pasa('dibuja', 'instagram'); perform public.pasa('entra', 'cafe-central'); perform public.pasa('brinca', 'instagram'); perform public.pasa(null, null); end $$;
-- falla: pero no puede leer las cuentas
-- error: 42501
select * from public.visitas;
-- falla: ni las ligas del estudio
-- error: 42501
select * from public.ligas;
-- como: vecino
-- prueba: alguien de fuera del equipo ve la cuenta vacía
-- espera: {}
select public.afluencia(date '2020-01-01');
-- como: taller
-- prueba: el equipo la ve sumada, y un nombre inventado cae en «otro»
-- espera: 2|1|1
select (a -> 'instagram' ->> 'entra') || '|' || (a -> 'instagram' ->> 'dibuja') || '|' || (a -> 'otro' ->> 'entra') from public.afluencia(date '2020-01-01') a;
-- prueba: en cuanto la liga existe, se reconoce
insert into public.ligas (clave, nombre) values ('cafe-central', 'Café Central');
-- falla: no se puede usar el nombre de un lugar que ya se cuenta solo
-- error: 42501
insert into public.ligas (clave, nombre) values ('instagram', 'Otro');
-- falla: ni uno con espacios
-- error: 23514
insert into public.ligas (clave, nombre) values ('Café Central', 'Café');
-- falla: ni inflar las cuentas a mano
-- error: 42501
insert into public.visitas (dia, de, paso, n) values (current_date, 'instagram', 'entra', 999);
-- como: service
-- prueba: el pedido guarda de dónde llegó, y repetirlo no lo cambia
-- espera: cafe-central
do $$ begin perform public.pasa('entra', 'cafe-central'); perform public.crea_pedido(soma.pedido(71, '{"llego":"cafe-central"}')); perform public.crea_pedido(soma.pedido(71, '{"llego":"instagram"}')); end $$;
select llego from public.pedidos where llave = '00000000-0000-0000-0000-000000000071';
-- prueba: sin decir nada, llegó directo; con basura, de otro lado
-- espera: directo|otro
do $$ begin perform public.crea_pedido(soma.pedido(72)); perform public.crea_pedido(soma.pedido(73, '{"llego":"<script>"}')); end $$;
select string_agg(llego, '|' order by llave) from public.pedidos where llave in ('00000000-0000-0000-0000-000000000072', '00000000-0000-0000-0000-000000000073');

-- ═══ El respaldo ═══
-- como: taller
-- falla: el taller no se lleva la lista de clientes
-- error: 42501
select public.respaldo();
-- como: anonimo
-- falla: el público menos
-- error: 42501
select public.respaldo();
-- como: duena
-- prueba: quien administra baja todo, sin claves ni códigos
-- espera: 16|true|false
select (select count(*) from jsonb_object_keys(r -> 'tablas')) || '|' || (jsonb_array_length(r -> 'tablas' -> 'pedidos') = (select count(*) from public.pedidos)) || '|' || (r::text ~* 'clave_hash|arranque|secreto|access') from public.respaldo() r;
