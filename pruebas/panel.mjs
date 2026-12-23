/* Lo que piensa el panel, con el negocio de ejemplo. Uso: node pruebas/panel.mjs */
const guardado = {}
globalThis.localStorage = { getItem: (k) => guardado[k] ?? null, setItem: (k, v) => (guardado[k] = v) }
const { panel, pagina } = await import('../src/comun/datos/local.js')
const G = await import('../src/panel/logica.js')
let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
const falla = async (f, texto, que) => {
  try {
    await f()
    bien(false, que)
  } catch (e) {
    bien(e.message.includes(texto), `${que}: «${e.message}»`)
  }
}
let b = await panel.carga()
const H = G.hoy(b)
const C = G.cola(b)
console.log('Hoy:', H.map((h) => h.tipo + (h.manda ? ':' + h.manda : '')).join(', '))
console.log('Cola:', C.grupos.map((g) => `${g.clave}(${g.piezas.length}${g.puesto ? ', puesto' : ''})`).join(' '))
console.log(G.lectura(b, H, C))
bien(H[0].tipo === 'comprobante', 'lo primero es el comprobante que espera')
bien(H.some((h) => h.tipo === 'revisa'), 'hay un dibujo por revisar')
bien(!H.some((h) => h.tipo === 'imprime'), 'con la impresora ocupada no pide empezar otra')
bien(C.piezas.every((z, i, a) => !i || z.empieza >= a[i - 1].termina), 'las horas de la cola no se enciman')
bien(new Set(C.grupos.map((g) => g.clave)).size === C.grupos.length, 'cada color se imprime de corrido')
const m = G.cuentas(b, new Date(Date.now() - 100 * 864e5))
bien(m.ventas > 0 && m.gana > 0 && m.gana < m.ventas, `ganancia calculada: $${m.gana / 100} de $${m.ventas / 100}`)
// el camino completo de un pedido
const p = b.pedidos.find((x) => x.estado === 'pagado')
await falla(() => panel.pasaA(p.id, 'entregado'), 'no puede pasar', 'no se entrega lo que no se imprimió')
await panel.pasaA(p.id, 'en_cola')
await falla(() => panel.pasaA(p.id, 'listo'), 'piezas sin imprimir', 'no queda lista con piezas pendientes')
const viva = b.pedidos.flatMap((x) => x.partidas.flatMap((q) => q.piezas)).find((z) => z.estado === 'imprimiendo')
await panel.termina(viva.id)
for (;;) {
  b = await panel.carga()
  const z = b.pedidos.find((x) => x.id === p.id).partidas[0].piezas.find((k) => k.estado === 'en_cola')
  if (!z) break
  await panel.empieza(z.id, null)
  await panel.termina(z.id)
}
b = await panel.carga()
bien(b.pedidos.find((x) => x.id === p.id).estado === 'acabados', 'al salir la última pieza pasa sola a acabados')
await panel.pasaA(p.id, 'listo')
b = await panel.carga()
const w = G.mensaje(b, 'listo', b.pedidos.find((x) => x.id === p.id), 'https://ejemplo.mx/')
bien(w.liga.startsWith('https://wa.me/52341') && !w.texto.includes('{'), `el mensaje sale escrito: «${w.texto}»`)
await panel.mensaje({ cliente_id: p.cliente_id, pedido_id: p.id, tipo: 'listo', texto: w.texto })
b = await panel.carga()
bien(!G.hoy(b).some((h) => h.pedido?.id === p.id && h.manda === 'listo'), 'ya avisado, deja de pedirlo')
await falla(() => panel.cobra(p.id, 100, 'efectivo'), 'Faltan', 'no se cobra de más')
await falla(() => panel.pasaA(b.pedidos[0].id, 'cancelado', ''), 'por qué', 'cancelar pide una razón')
// lo que ve la impresora contra lo que dice el panel
const conPuente = { ...b, puentes: [{ estado: { rollos: [{ ranura: 1, hay: true, color: '#EA6A2C' }, { ranura: 2, hay: false }, { ranura: 3, hay: true, color: '#101010' }, { ranura: 4, hay: true, color: '#F4F0E8' }] } }] }
const raras = G.ranurasRaras(conPuente)
bien(raras.length === 2 && raras[0].dice.includes('vacía') && raras[1].dice.includes('otro color'), `cacha un rollo mal puesto: «${raras.map((r) => r.dice).join(' ')}»`)
const cancelado = { ...b.pedidos[0], estado: 'cancelado', motivo_cancelacion: 'No se pagó a tiempo', pagos: [{ estado: 'aprobado', centavos: 30000 }] }
bien(G.hoy({ ...b, pedidos: [cancelado] })[0]?.tipo === 'devuelve', 'si se cancela algo ya pagado, pide regresar el dinero')
// la mudanza desde Shopify
const { clientesDe } = await import('../src/panel/mudanza.js')
const { readFileSync } = await import('node:fs')
const Mu = clientesDe(readFileSync(new URL('./clientes-shopify.csv', import.meta.url), 'utf8'))
bien(Mu.length === 3 && Mu[0].nombre === 'María "Mary" López' && Mu[0].telefono.endsWith('3411112233') && Mu[0].avisos && Mu[0].nota.includes('2 veces'), `lee el archivo de Shopify: ${Mu[0].nombre}. ${Mu[0].nota}`)
const tr = await panel.traeClientes(Mu)
bien(tr.nuevos === 2 && tr.sin_telefono === 1 && (await panel.traeClientes(Mu)).ya === 2, 'trae a quien tiene teléfono, y dos veces no lo repite')
bien(clientesDe('hola') === null, 'un archivo que no es, lo dice')
// de dónde llegan
const { puerta } = await import('../src/comun/puerta.js')
const { pagina: pag } = await import('../src/comun/datos/local.js')
b = await panel.carga()
const todo = new Date(2020, 0, 1)
const antesDe = G.deDonde(b, todo, await panel.afluencia('2020-01-01'))
await panel.liga({ clave: 'bazar-de-enero', nombre: 'Bazar de enero' })
for (const p of ['entra', 'entra', 'dibuja']) await pag.pasa(p, 'bazar-de-enero')
await pag.pasa('entra', 'cualquier-cosa')
b = await panel.carga()
const Dd = G.deDonde(b, todo, await panel.afluencia('2020-01-01'))
const be = Dd.filas.find((f) => f.clave === 'bazar-de-enero')
bien(be.entra === 2 && be.dibuja === 1 && be.nombre === 'Bazar de enero' && Dd.filas.find((f) => f.clave === 'otro').entra === 1, 'cada liga lleva su cuenta, y lo desconocido cae en «Otra página»')
bien(Dd.total.entra === antesDe.total.entra + 3 && Dd.filas.reduce((s, f) => s + f.pide, 0) === b.pedidos.filter((p) => p.estado !== 'cancelado').length, 'las cuentas cuadran con los pedidos')
bien(/Lo que más vende es/.test(G.lecturaDeLlegada(Dd.filas, Dd.total)), `lo lee en una frase: «${G.lecturaDeLlegada(Dd.filas, Dd.total)}»`)
bien(/poca gente/.test(G.lecturaDeLlegada([], { entra: 5, dibuja: 1, pide: 0 })) && /Todavía no hay/.test(G.lecturaDeLlegada([], { entra: 0, dibuja: 0, pide: 0 })), 'con poca gente no saca conclusiones')
bien((await panel.liga({ clave: 'instagram', nombre: 'x' }).catch((e) => e.message)) === 'Eso ya existe.', 'una liga no puede tapar un lugar que ya se cuenta')
const Q = (t) => new URLSearchParams(t)
bien(puerta(Q('de=cafe')) === 'cafe' && puerta(Q('de=<b>')) === null && puerta(Q('d=SK2')) === 'regalo' && puerta(Q('duo=SK2')) === 'duo', 'reconoce la liga, el regalo y el «entre dos»')
bien(puerta(Q(''), 'https://l.instagram.com/x') === 'instagram' && puerta(Q(''), 'https://www.google.com.mx/') === 'buscador' && puerta(Q(''), 'https://otro.mx/') === 'otro' && puerta(Q(''), 'https://yo.mx/a', '', 'yo.mx') === null, 'y de qué sitio viene quien no trae liga')
bien(puerta(Q(''), '', 'Mozilla/5.0 (iPhone) Instagram 300.0') === 'instagram', 'también adentro de la app de Instagram, que no dice de dónde viene')
// el respaldo
const Re = await panel.respaldo()
bien(Re.tablas.pedidos.length === b.pedidos.length && Re.tablas.clientes.length === b.clientes.length, `el respaldo trae los ${b.pedidos.length} pedidos y los ${b.clientes.length} clientes`)
const conCopia = (hecho) => G.hoy({ ...b, yo: { rol: 'dueno' }, ajustes: { ...b.ajustes, respaldo: hecho && { hecho } } }).some((x) => x.tipo === 'respaldo')
bien(conCopia(null) && conCopia(new Date(Date.now() - 31 * 864e5).toISOString()) && !conCopia(new Date().toISOString()) && !G.hoy({ ...b, yo: { rol: 'taller' }, ajustes: { ...b.ajustes, respaldo: null } }).some((x) => x.tipo === 'respaldo'), 'cada mes recuerda bajarlo, y solo a quien administra')
// existencias
await panel.modelo({ id: 'mod-02', existencias: 1 })
const v = await panel.pedidoAMano({ origen: 'bazar', cliente: { nombre: 'Bazar', telefono: '3410009999' }, entrega: 'mano', forma: 'efectivo', partidas: [{ tipo: 'modelo', modelo_id: 'mod-02', color: 'azul', cantidad: 1 }], cobrado: 30000, entregado: true })
b = await panel.carga()
bien(b.pedidos.find((x) => x.id === v.id).estado === 'entregado' && b.modelos.find((x) => x.id === 'mod-02').existencias === 0, 'una venta de bazar cobra, entrega y baja del estante en un paso')
await falla(() => pagina.pide({ llave: 'x', cliente: { nombre: 'Otra', telefono: '3410008888' }, entrega: 'recoger', forma: 'efectivo', partidas: [{ tipo: 'modelo', modelo_id: 'mod-02', color: 'azul', cantidad: 1 }] }), 'Se acabó', 'la página ya no la vende')
bien(G.propuestas(3).every((x) => x.d.linea.length > 2), 'propone diez lámparas para la semana')
console.log(mal ? `${mal} fallaron` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
