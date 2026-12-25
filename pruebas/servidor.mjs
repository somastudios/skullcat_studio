/* La página, las funciones, la base y Mercado Pago, juntos y sin red. Uso: node pruebas/servidor.mjs
   Lo que corre es el código de verdad: src/comun/datos/nube.js, nube-panel.js y supabase/functions. */
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import * as L from '../motor/index.js'
import { levanta } from '../herramientas/nube_de_prueba.mjs'

const N = await levanta()
globalThis.fetch = N.fetch
globalThis.location = { href: 'https://lamparas.ejemplo/index.html#taller', search: '' }
// el navegador manda el origen; aquí lo ponemos nosotros
const conOrigen = N.fetch
let ip = '10.0.0.1'
globalThis.fetch = (u, o = {}) => conOrigen(u, { ...o, headers: { ...Object.fromEntries(new Headers(o.headers)), origin: 'https://lamparas.ejemplo', 'x-forwarded-for': ip } })
const { pagina } = await import('../src/comun/datos/nube.js')
const { panel } = await import('../src/comun/datos/nube-panel.js')
const { mensaje, hoy, cola } = await import('../src/panel/logica.js')

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const falla = async (f, texto, que) => {
  try {
    const r = await f()
    bien(false, `${que} (pasó: ${JSON.stringify(r)?.slice(0, 90)})`)
  } catch (e) {
    bien(e.message.includes(texto), `${que}: «${e.message}»`)
  }
}
const q = async (s, ...v) => (await N.db.query(s, v)).rows
let tel = 3410001000
const pide = (x = {}) => pagina.pide({ llave: randomUUID(), cliente: { nombre: 'Persona de prueba', telefono: String(++tel) }, entrega: 'recoger', forma: 'mercadopago', partidas: [{ tipo: 'modelo', modelo_id: 'mod-04', color: 'naranja', cantidad: 1 }], ...x })
const caso = (t) => console.log('\n' + t)

caso('La tienda')
const T = await pagina.tienda()
bien(T.modelos.length === 5 && !JSON.stringify(T).includes('kiloFilamento'), 'abre con cinco modelos y sin decir lo privado')
await falla(() => pide(), 'no está disponible', 'sin clave puesta, no se cobra con tarjeta')

caso('Quien administra')
await q(`insert into public.ajustes (clave, publico, valor) values ('arranque', false, $1)`, JSON.stringify({ hash: createHash('sha256').update('GATO-2026').digest('hex') }))
await falla(() => panel.arranca({ correo: 'estudio@ejemplo.mx', clave: 'una-larga-2026', nombre: 'Estudio', codigo: 'otro' }), 'Ese código no es', 'un código equivocado no entra')
bien((await q('select count(*)::int as n from auth.users'))[0].n === 0, 'y no deja una cuenta colgada')
const yo = await panel.arranca({ correo: 'Estudio@ejemplo.mx ', clave: 'una-larga-2026', nombre: 'Estudio', codigo: 'gato-2026' })
bien(yo.rol === 'dueno', 'con el bueno entra y administra')
await falla(() => panel.entra('estudio@ejemplo.mx', 'no-es-esa-clave'), 'no van juntos', 'con otra contraseña no entra')
await panel.entra('estudio@ejemplo.mx', 'una-larga-2026')
let B = await panel.carga()
bien(B.modelos.length === 5 && B.colores.length >= 6 && B.disenos.length === 5 && B.cobros.length === 3 && !('clave_id' in B.cobros[0]), 'el panel carga todo, menos dónde está la clave')

caso('La clave de Mercado Pago')
await falla(() => panel.guardaClave('mercadopago', 'public-key-que-no-es', ''), 'Access Token', 'reconoce una clave que no es')
await panel.guardaClave('mercadopago', 'APP_USR-vencida-0000000000000009', '')
bien((await panel.pruebaClave('mercadopago')).dijo.includes('no aceptó'), 'si la clave no sirve, la prueba lo dice')
await panel.guardaClave('mercadopago', N.mp.clave, N.mp.firma)
bien((await panel.pruebaClave('mercadopago')).dijo === 'Contestó bien, es la cuenta TESTUSER7 y ya puede cobrar.', 'con la buena contesta, y arma un cobro de $10 que no se manda a nadie')
await panel.cobro('mercadopago', { activo: true })
await panel.cobro('transferencia', { activo: true, publico: { dice: 'x', banco: 'Banco', clabe: '032180000118359719', titular: 'Estudio' } })
B = await panel.carga()
const c = B.cobros.find((x) => x.forma === 'mercadopago')
bien(c.clave_termina === '0001' && !JSON.stringify(B).includes(N.mp.clave), 'del panel solo salen las últimas cuatro')

caso('El celular del estudio')
const { createECDH, createPublicKey, randomBytes, verify } = await import('node:crypto')
const ece = createRequire(import.meta.url)('http_ece')
const tel1 = createECDH('prime256v1')
tel1.generateKeys()
const sec1 = randomBytes(16)
const alta = (liga) => panel.prendeAviso({ endpoint: liga, keys: { p256dh: tel1.getPublicKey('base64url'), auth: sec1.toString('base64url') } })
const llaveA = await panel.llaveAvisos()
bien(Buffer.from(llaveA, 'base64url').length === 65 && (await panel.llaveAvisos()) === llaveA, 'el estudio tiene su firma, y siempre es la misma')
await alta('https://push.ejemplo/uno')
await alta('https://push.ejemplo/uno')
await alta('https://push.ejemplo/se-fue')
const abre = (c) => JSON.parse(ece.decrypt(c.cuerpo, { version: 'aes128gcm', privateKey: tel1, authSecret: sec1 }).toString())
await panel.pruebaAviso()
const a1 = N.celulares.pop()
bien(abre(a1).titulo === 'Así te vamos a avisar', 'llega cifrado, y solo ese teléfono lo puede leer')
{ // la firma la revisa el servicio que lo entrega
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(a1.cabeza.authorization)
  const [h, c, f] = jwt.split('.')
  const x = Buffer.from(k, 'base64url')
  const pub = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: x.subarray(1, 33).toString('base64url'), y: x.subarray(33).toString('base64url') } })
  const cl = JSON.parse(Buffer.from(c, 'base64url'))
  bien(verify('sha256', Buffer.from(`${h}.${c}`), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(f, 'base64url')) && cl.aud === 'https://push.ejemplo' && cl.exp * 1000 - Date.now() < 864e5, 'va firmado para ese servicio')
}
bien((await q('select count(*)::int as n from celulares'))[0].n === 1, 'el teléfono que ya no existe se quita solo')

caso('Un pedido')
const mia = L.resuelve(L.desdeLinea ? L.sanea({ linea: [[52, 0], [74, 60], [40, 130], [60, 190]], textura: 'costilla', colores: ['azul'] }) : null)
const costo = L.precio(mia, T.tarifas).centavos
const p1 = await pide({ entrega: 'envio', direccion: { calle: 'Calle 1', colonia: 'Centro', cp: '49000', ciudad: 'Ciudad Guzmán', estado: 'Jalisco' }, partidas: [{ tipo: 'medida', codigo: L.codifica(mia), nombre: 'La mía', cantidad: 2, precio: 1, costo: 1 }, { tipo: 'modelo', modelo_id: 'mod-04', color: 'naranja', cantidad: 1, precio: 1 }] })
bien((await q('select llego from pedidos where id = $1', p1.id))[0].llego === 'directo', 'cada pedido apunta de dónde llegó')
bien(p1.subtotal === costo * 2 + 40000, `el precio lo pone el servidor aunque la página mande $0.01: $${p1.subtotal / 100}`)
const pref = N.mp.cobros.at(-1)
bien(p1.cobro.url === 'https://mp.ejemplo/prueba' && pref.items[0].unit_price * 100 === p1.total && pref.items[0].currency_id === 'MXN', 'manda a pagar el total, en modo de prueba')
bien(pref.back_urls.success === `https://lamparas.ejemplo/sigue/?t=${p1.token}&pago=1` && pref.notification_url.endsWith('/functions/v1/aviso-pago'), 'regresa a la página del pedido y avisa al servidor')
const llave = randomUUID()
const dos = await Promise.all([1, 2, 3].map(() => pide({ llave, cliente: { nombre: 'Mil veces', telefono: '3417770000' } })))
bien(new Set(dos.map((x) => x.folio)).size === 1 && (await q('select count(*)::int as n from pedidos where llave = $1', llave))[0].n === 1, 'apretar tres veces hace un solo pedido')
await falla(() => pide({ partidas: [{ tipo: 'medida', codigo: 'SK2-basura', cantidad: 1 }] }), 'no se pudo calcular', 'un código inventado no pasa')
await falla(() => pide({ partidas: [{ tipo: 'modelo', modelo_id: 'mod-04', color: 'azul', cantidad: 1 }] }), 'no viene en ese color', 'ni un color que no hay')
await falla(() => pide({ regalo: { para: 'Mamá', mensaje: 'pinche foco' } }), 'no se puede poner', 'ni una dedicatoria con groserías')
await falla(() => pide({ entrega: 'envio' }), 'Falta la dirección', 'ni un envío sin dirección')
N.registro()

caso('El pago')
const pago = (x) => ({ id: 9001, status: 'approved', status_detail: 'accredited', currency_id: 'MXN', external_reference: String(p1.id), transaction_amount: p1.total / 100, transaction_amount_refunded: 0, live_mode: false, ...x })
const estado = async () => (await q('select estado from pedidos where id = $1', p1.id))[0].estado
const falso = await N.mp.avisa(pago(), { firma: 'otro-secreto' })
bien(falso.estado === 401 && (await estado()) === 'nuevo', 'un aviso con firma falsa no paga nada')
const corto = await N.mp.avisa(pago({ id: 9002, transaction_amount: 1 }))
bien(corto.resultado === 'el monto no cuadra' && (await estado()) === 'nuevo', 'un pago de $1 tampoco')
const r1 = await N.mp.avisa(pago(), { veces: 3 })
bien((await estado()) === 'pagado' && r1.resultado === 'repetido' && (await q(`select count(*)::int as n from pagos where pedido_id = $1 and estado = 'aprobado'`, p1.id))[0].n === 1, 'el bueno paga, y si llega tres veces cuenta una')
bien((await N.mp.avisa(pago({ status: 'in_process' }))).resultado === 'llegó tarde' && (await estado()) === 'pagado', 'un aviso viejo no despaga')
{
  const c = N.celulares.splice(0)
  bien(c.length === 1 && abre(c[0]).titulo === `Cayó un pedido, $${(p1.total / 100).toLocaleString('es-MX')}` && abre(c[0]).liga === `#/pedidos/${p1.id}`, `el celular vibra una sola vez: «${c[0] && abre(c[0]).titulo}. ${c[0] && abre(c[0]).texto}»`)
}
const parte = await N.mp.avisa(pago({ transaction_amount_refunded: 100 }))
bien(parte.resultado === 'aprobado' && (await pagina.sigue(p1.token)).pagado === p1.total - 10000, 'si devuelven $100, el pago vale lo que quedó')
B = await panel.carga()
const P1 = B.pedidos.find((x) => x.id === p1.id)
await Promise.all([panel.devuelve(P1, 5000, 'Se rayó'), panel.devuelve(P1, 5000, 'Se rayó')])
bien((await pagina.sigue(p1.token)).pagado === p1.total - 15000 && N.mp.pagos.get('9001').transaction_amount_refunded === 150, 'devolver $50 desde el panel los regresa por Mercado Pago, y apretar dos veces no devuelve $100')
await falla(() => panel.devuelve(P1, p1.total * 2, 'De más'), 'Solo se puede devolver', 'no se devuelve más de lo que pagaron')
{ // la misma firma, revisada por el validador de Mercado Pago
  const { WebhookSignatureValidator } = createRequire(import.meta.url)('mercadopago')
  const { createHmac } = await import('node:crypto')
  const ts = '1766500000'
  const v1 = createHmac('sha256', N.mp.firma).update(`id:9001;request-id:abc;ts:${ts};`).digest('hex')
  let ok = true
  try { WebhookSignatureValidator.validate({ xSignature: `ts=${ts},v1=${v1}`, xRequestId: 'abc', dataId: '9001', secret: N.mp.firma }) } catch { ok = false }
  const { firmaBuena } = await import('../supabase/functions/_comun/mercadopago.ts')
  const req = new Request('https://x.mx', { headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'abc' } })
  bien(ok && (await firmaBuena(req, '9001', N.mp.firma)) && !(await firmaBuena(req, '9009', N.mp.firma)), 'nuestra revisión de la firma y la de su SDK dicen lo mismo')
}
N.mp.caido = true
const p2 = await pide()
bien(p2.folio && p2.cobro === null, 'si Mercado Pago está caído, el pedido se guarda')
N.mp.caido = false
bien((await pagina.paga(p2.token)).url === 'https://mp.ejemplo/prueba', 'y se paga después desde su página')
N.registro()

caso('Transferencia')
const p3 = await pide({ forma: 'transferencia' })
bien(p3.banco.clabe === '032180000118359719', 'al pedir se enseña la CLABE')
await pagina.comprobante(p3.token, new Blob(['foto'], { type: 'image/png' }))
bien((await pagina.sigue(p3.token)).en_revision, 'manda la foto y queda en revisión')
bien(abre(N.celulares.pop()).titulo === 'Persona mandó su comprobante', 'y el celular del estudio se entera')
await falla(() => pagina.comprobante(p3.token, new Blob(['x'], { type: 'text/html' })), 'foto o un PDF', 'un archivo raro no sube')
B = await panel.carga()
const H = hoy(B)
bien(H.some((h) => h.tipo === 'comprobante' && h.pedido.id === p3.id), 'el panel pide revisarlo')
const g3 = B.pedidos.find((x) => x.id === p3.id).pagos[0]
bien((await panel.comprobanteUrl(g3.comprobante)).includes('token='), 'y abre la foto con una liga que se vence')
await panel.revisaComprobante(g3.id, true)
bien((await pagina.sigue(p3.token)).estado === 'pagado', 'aprobado, el pedido queda pagado')

caso('Lo último que queda')
await panel.modelo({ id: 'mod-05', existencias: 1 })
const R = await Promise.allSettled([1, 2].map(() => pide({ forma: 'transferencia', partidas: [{ tipo: 'modelo', modelo_id: 'mod-05', color: 'naranja', cantidad: 1 }] })))
bien(R.filter((x) => x.status === 'fulfilled').length === 1 && R.find((x) => x.status === 'rejected').reason.message.includes('Se acabó'), 'dos personas piden la última y solo una se la lleva')

caso('El taller')
await panel.rollo({ color_id: 'naranja', gramos: 1000, ranura: 1, costo_centavos: 38000, material: 'PETG', marca: 'Prueba' })
B = await panel.carga()
const rollo = B.rollos[0]
await panel.pasaA(p3.id, 'en_cola')
B = await panel.carga()
const C = cola(B)
bien(C.piezas.length === 2 && C.grupos.length === 2, 'la pantalla y la base entran a la cola')
await panel.empieza(C.piezas[0].id, rollo.id)
await falla(() => panel.empieza(C.piezas[1].id, null), 'otra pieza', 'solo se imprime una a la vez')
await panel.termina(C.piezas[0].id)
B = await panel.carga()
bien(B.rollos[0].quedan < 1000 && B.movimientos.length === 1, `se descontó solo: quedan ${B.rollos[0].quedan} g`)
for (const z of cola(B).piezas) (await panel.empieza(z.id, null), await panel.termina(z.id))
await panel.pasaA(p3.id, 'listo')
B = await panel.carga()
const P3 = B.pedidos.find((x) => x.id === p3.id)
const m = mensaje(B, 'listo', P3, 'https://lamparas.ejemplo/')
await panel.mensaje({ cliente_id: P3.cliente_id, pedido_id: P3.id, tipo: 'listo', texto: m.texto })
await panel.pasaA(p3.id, 'entregado')
bien((await pagina.sigue(p3.token)).estado === 'entregado', `y se entrega. Le dijimos: «${m.texto}»`)
await panel.gasto({ concepto: 'Focos', centavos: 12000, categoria: 'focos' })
await panel.ajusta('capacidad', { por_semana: 8 })
await panel.ajusta('impresora', { ...B.ajustes.impresora, cama: 200, cuelga: 60 })
const T2 = await pagina.tienda()
bien(T2.semana.tope === 8 && T2.topes.cama === 200, 'lo que se cambia en Ajustes sale en la página')
L.ponTopes(T2.topes)
bien(L.TOPES.radioMax === 100 && L.TOPES.encima === 0.4, 'con otra impresora, cambian los topes de la lámpara')
L.ponTopes({ cama: 240, alto_max: 245, cuelga: 50 })
await panel.ajusta('impresora', { ...B.ajustes.impresora, cama: 240, cuelga: 50 })
const v = await panel.pedidoAMano({ llave: randomUUID(), origen: 'bazar', cliente: { nombre: 'Venta de mostrador', telefono: '0000000000' }, entrega: 'mano', forma: 'efectivo', partidas: [{ tipo: 'modelo', modelo_id: 'mod-04', colores: ['naranja'], codigo: null, cantidad: 1, gramos: 1, minutos: 1, costo: 1, piezas: [] }], cobrado: 40000, entregado: true })
bien(v.estado === 'entregado', 'una venta de bazar se cobra y se entrega en un paso')

caso('Alguien más del equipo')
await panel.invita({ nombre: 'Taller', correo: 'taller@ejemplo.mx', clave: 'otra-larga-2026', rol: 'taller' })
await panel.sal()
const t = await panel.entra('taller@ejemplo.mx', 'otra-larga-2026')
bien(t.rol === 'taller' && (await panel.carga()).pedidos.length > 3, 'entra y ve los pedidos')
await falla(() => panel.guardaClave('mercadopago', N.mp.clave, ''), 'Solo quien administra', 'no puede cambiar la clave de cobro')
await panel.ajusta('tarifas', {}).then(() => 0, () => 0)
bien((await pagina.tienda()).tarifas.tamanos.length === 3, 'ni los precios')
await falla(() => panel.invita({ nombre: 'Otra', correo: 'otra@ejemplo.mx', clave: 'otra-larga-2026' }), 'Solo quien administra', 'ni meter gente')
await panel.sal()
bien((await panel.sesion()) === null, 'y al salir ya no hay sesión')
const anon = await (await fetch(N.url + '/rest/v1/pedidos?select=*', { headers: { apikey: 'x' } })).json()
bien(anon.code === '42501', 'sin cuenta no se ve ningún pedido')

caso('La impresora')
await panel.entra('estudio@ejemplo.mx', 'una-larga-2026')
await panel.pasaA(p1.id, 'en_cola')
B = await panel.carga()
const z1 = cola(B).piezas.find((z) => z.pedido.id === p1.id && !z.colores.includes('base'))
await falla(() => panel.imprime(z1.id, null), 'no contesta', 'sin puente no manda nada')
const clave = await panel.creaPuente('')
const late = (accion, x = {}, k = clave) => fetch(N.url + '/functions/v1/puente', { method: 'POST', headers: { 'x-puente': k }, body: JSON.stringify({ accion, ...x }) }).then(async (r) => ({ s: r.status, d: await r.json() }))
bien((await late('late', {}, 'puente_' + '0'.repeat(64))).s === 401, 'una clave inventada no entra')
bien((await late('late', { estado: { boquilla: 24 } })).d === null, 'el puente late y no hay nada que hacer')
await panel.imprime(z1.id, null)
const o = (await late('late')).d
bien(o.tipo === 'imprimir' && L.descifra(o.codigo), `le toca ${o.nombre} de ${o.folio}, con su código`)
bien((await late('late')).d === null, 'y no se la vuelve a dar')
await late('cuenta', { orden: o.orden, estado: 'imprimiendo', capa: 120, capas: 700 })
B = await panel.carga()
bien(cola(B).viva.capa === 120 && (await pagina.sigue(p1.token)).partidas.some((x) => x.capa === 120), 'la capa 120 se ve en el panel y en la página de quien la pidió')
await late('cuenta', { orden: o.orden, estado: 'terminada' })
bien(!cola(await panel.carga()).viva, 'al terminar queda libre')

caso('El gato')
await falla(() => pagina.publica({ codigo: L.codifica(mia), nombre: 'La pendeja' }), 'no se puede poner', 'una grosería no prende una luz')
const l1 = await pagina.publica({ codigo: L.codifica(mia), nombre: 'La mía', autor: 'Alguien' })
const R1 = await pagina.repisa()
bien(l1.llave && !l1.puesto && R1.hay === 1 && R1.lamparas[0].n === 'La mía', 'la que se hace pública sale en la repisa, sin prender nada en el gato')
const g = await pagina.gusta(l1.id, 'visitante-0000000001')
bien(g.gustos === 1 && (await pagina.gusta(l1.id, 'visitante-0000000001')).gustos === 0, 'cualquiera le prende la luz a la que le gusta, y la puede apagar')
await falla(() => pagina.esconde(l1.id, crypto.randomUUID()), 'no se puede guardar', 'nadie más la esconde')
await pagina.esconde(l1.id, l1.llave)
bien((await pagina.repisa()).hay === 0, 'quien la hizo la vuelve a guardar')
const antes = await pagina.gato()
bien(antes.length === 5 && antes.every((x) => x.e), 'las que se pagaron sin decir que eran públicas no salen en ningún lado')
const pp = await pide({ forma: 'efectivo', cliente: { nombre: 'Persona que dibuja', telefono: '3415550199' }, apodo: 'Toro', partidas: [{ tipo: 'medida', codigo: L.codifica({ ...mia, giro: 33 }), nombre: 'La pública', cantidad: 1, publica: true }] })
await panel.cobra(pp.id, pp.total, 'efectivo')
const suya = (await pagina.gato()).find((x) => !x.e)
bien(suya?.p === 6 && suya.a === 'Toro' && (await pagina.sigue(pp.token)).partidas[0].luz === 6, 'la pública y pagada prende la luz 6, con su apodo')
await pagina.ensena(pp.token, (await pagina.sigue(pp.token)).partidas[0].id, false)
bien((await pagina.gato()).length === 5 && (await pagina.repisa()).hay === 0, 'y desde su pedido la puede guardar')
bien((await pagina.busca(pp.folio.toLowerCase(), '+52 341 555 0199')) === pp.token && (await pagina.busca(pp.folio, '3415550100')) === null, 'desde otro celular encuentra su pedido con el folio y su WhatsApp, y con otro número no')
await panel.publicaDelEstudio({ codigo: L.codifica(mia), diseno: mia, nombre: 'La de la semana' })
bien((await pagina.gato()).length === antes.length + 1, 'el estudio también pone las suyas')

caso('Alguien insistente')
ip = '10.9.9.9'
let n = 0
let dijo = ''
for (let i = 0; i < 16 && !dijo; i++) await pide({ forma: 'transferencia' }).then(() => n++, (e) => (dijo = e.message))
bien(n === 12 && dijo.includes('Muchos intentos'), `después de ${n} pedidos por hora lo frena: «${dijo}»`)
const rotos = N.registro()
bien(!rotos.length, `el servidor no tronó en nada${rotos.length ? ': ' + rotos.join(' | ') : ''}`)
console.log(mal ? `\n${mal} fallaron` : '\nTodo pasó.')
process.exit(mal ? 1 : 0)
