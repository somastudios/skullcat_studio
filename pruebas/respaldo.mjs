/* Un respaldo solo sirve si se puede regresar. Aquí se llena un negocio, se baja su respaldo, se mete en una base nueva
   y se revisa que quedó idéntico y que sigue trabajando. Uso: node pruebas/respaldo.mjs */
import { readdirSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { cargarPGlite, ENTORNO, prepararMigracion } from '../herramientas/sql_lab.mjs'
import { aSQL } from '../herramientas/restaura.mjs'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const DUENA = '11111111-1111-4111-8111-111111111111'
const VAULT = `create schema if not exists vault;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text, secret text);
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(s text, n text default null, d text default '') returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;`

const { PGlite, extensions } = await cargarPGlite()
async function nueva() {
  const db = await PGlite.create({ extensions })
  await db.exec(ENTORNO)
  await db.exec(VAULT)
  const dir = new URL('../supabase/migrations/', import.meta.url)
  for (const f of readdirSync(dir).sort()) await db.exec(prepararMigracion(readFileSync(new URL(f, dir), 'utf8'), [], f))
  await db.exec(`reset role; insert into auth.users (id, email) values ('${DUENA}', 'estudio@ejemplo.mx'); insert into public.equipo (id, nombre, rol) values ('${DUENA}', 'Dirección', 'dueno')`)
  return db
}
const como = (db, rol, sql, v = []) => db.transaction(async (tx) => {
  await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: rol, sub: rol === 'authenticated' ? DUENA : undefined })])
  await tx.exec(`set local role ${rol}`)
  return (await tx.query(sql, v)).rows
})
const uno = async (...a) => Object.values((await como(...a))[0])[0]
const pedido = (n, mas = {}) => JSON.stringify({
  llave: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, cliente: { nombre: `Persona ${n}, "la de la ñ"`, telefono: `34100000${String(n).padStart(2, '0')}`, avisos: n % 2 === 0 }, entrega: 'recoger', forma: 'efectivo', llego: 'cafe-central',
  partidas: [{ tipo: 'medida', codigo: 'SK2-PRUEBA', nombre: `Ñandú $${n}`, diseno: { linea: [[52, 0, 0]] }, colores: ['naranja', 'blanco'], cantidad: 1, precio: 64000, costo: 21000, gramos: 180.5, minutos: 300, piezas: [{ nombre: 'Pantalla', colores: ['naranja'], gramos: 150, minutos: 280, capas: 800 }, { nombre: 'Base', colores: ['base'], gramos: 30.5, minutos: 20, capas: 100 }] }],
  ...mas,
})

console.log('Un negocio con de todo')
const A = await nueva()
await como(A, 'authenticated', `insert into public.ligas (clave, nombre) values ('cafe-central', 'Café Central')`)
await como(A, 'anon', `select public.pasa('entra', 'cafe-central')`)
await como(A, 'authenticated', `insert into public.rollos (color_id, gramos, quedan, costo_centavos, ranura) values ('naranja', 1000, 900, 38000, 1)`)
for (let n = 1; n <= 6; n++) await como(A, 'service_role', `select public.crea_pedido($1)`, [pedido(n)])
await como(A, 'authenticated', `select public.cobra(1, 64000, 'efectivo', '')`)
await como(A, 'authenticated', `select public.pasa_a(1, 'en_cola', null)`)
await como(A, 'authenticated', `select public.empieza_pieza(1, 1)`)
await como(A, 'authenticated', `select public.falla_pieza(1, 40, 'se despegó')`)
await como(A, 'authenticated', `select public.pasa_a(2, 'cancelado', 'se arrepintió')`)
await como(A, 'authenticated', `insert into public.gastos (concepto, centavos, categoria) values ('Focos', 45000, 'focos')`)
await como(A, 'authenticated', `insert into public.mensajes (cliente_id, pedido_id, tipo, texto) values (1, 1, 'recibido', 'Hola $r$ ''qué tal''')`)
const r = await uno(A, 'authenticated', 'select public.respaldo()')
const cuantos = Object.values(r.tablas).reduce((s, f) => s + f.length, 0)
bien(r.tablas.pedidos.length === 6 && r.tablas.rollo_movimientos.length > 0, `el respaldo trae ${cuantos} renglones de ${Object.keys(r.tablas).length} tablas, ${Math.round(JSON.stringify(r).length / 1024)} KB`)

console.log('Se mete en una base nueva')
const B = await nueva()
const sql = aSQL(JSON.parse(JSON.stringify(r)))
await B.exec(sql)
const r2 = await uno(B, 'authenticated', 'select public.respaldo()')
const distintas = Object.keys(r.tablas).filter((t) => !isDeepStrictEqual(r.tablas[t], r2.tablas[t]))
bien(!distintas.length, 'quedó idéntico, renglón por renglón' + (distintas.length ? `, menos ${distintas}` : ''))

console.log('Y sigue trabajando')
const siete = await uno(B, 'service_role', `select public.crea_pedido($1)`, [pedido(7)])
bien(siete.folio === 'SK-0007', `el siguiente pedido es el ${siete.folio}`)
bien((await uno(B, 'authenticated', `select count(*)::int from public.historial where pedido_id = 7`)) === 1, 'las cuentas automáticas siguen prendidas')
await como(B, 'authenticated', `select public.pasa_a(7, 'en_cola', null)`)
bien((await uno(B, 'authenticated', `select estado::text from public.pedidos where id = 7`)) === 'en_cola', 'y el pedido camina')
const otra = await B.exec(sql).then(() => null, (e) => e.message)
await B.exec('rollback').catch(() => {})
bien(/ya tiene pedidos/.test(otra || ''), 'meterlo dos veces no se puede: «' + otra + '»')
bien((await uno(B, 'authenticated', `select count(*)::int from public.pedidos`)) === 7, 'y no tocó nada')
let raro = ''
try { aSQL({ version: 1, tablas: { 'pedidos; drop table x': [] } }) } catch (e) { raro = e.message }
bien(/Tabla rara/.test(raro), 'un archivo mañoso no pasa')
console.log(mal ? `${mal} fallaron` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
