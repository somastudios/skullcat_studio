/* Del botón Imprimir a la última capa, con una impresora de mentiras que habla igual que la Centauri 2.
   Uso: node pruebas/puente.mjs */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import * as L from '../motor/index.js'
import { levanta } from '../herramientas/nube_de_prueba.mjs'
import { Elegoo } from '../puente/elegoo.mjs'
import { Puente } from '../puente/puente.mjs'
import { simula } from '../puente/simulada.mjs'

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
const deVerdad = globalThis.fetch
const N = await levanta()
let sinRed = false
globalThis.fetch = (u, o) => (String(u).startsWith('http://127.0.0.1') ? deVerdad(u, o) : sinRed ? Promise.reject(new TypeError('fetch failed')) : N.fetch(u, o))
globalThis.location = { href: 'https://lamparas.ejemplo/', search: '' }
const { panel } = await import('../src/comun/datos/nube-panel.js')
const { cola } = await import('../src/panel/logica.js')

console.log('La impresora')
const I = await simula({ capasPorSegundo: 900 })
const conf = { ip: '127.0.0.1', codigo: I.codigo, puerto: I.puerto, web: I.web }
await falla(() => new Elegoo({ ...conf, codigo: 'mal' }).conecta(), 'código de acceso no es', 'con otro código lo dice claro')
await falla(() => new Elegoo({ ...conf, codigo: 'mal', serie: I.serie }).conecta(), 'código de acceso no es', 'también si ya sabe la serie')
await falla(() => new Elegoo({ ...conf, web: 9 }).conecta(), 'Solo LAN', 'si está cerrada, dice qué prender')
const e = await new Elegoo(conf).conecta()
bien((await e.estado()).como === 'libre' && e.serie === 'SIM0001', 'entra, se registra y la ve libre')
bien((await e.rollos()).length === 4, 've los cuatro lugares del CANVAS')
const grande = Buffer.alloc(3 * 1024 * 1024 + 77, 'a')
I.S.tira = 1
await e.sube('grande.gcode', grande)
bien(I.S.archivos.get('grande.gcode').equals(grande), 'sube 3 MB por pedazos, y si uno falla lo repite')
await falla(() => e.imprime('no-existe.gcode'), 'no quiso', 'si el archivo no está, no hace como que sí')
e.cierra()

console.log('Del panel a la impresora')
await N.db.query(`insert into public.ajustes (clave, publico, valor) values ('arranque', false, jsonb_build_object('hash', encode(sha256('X'::bytea), 'hex')))`)
await panel.arranca({ correo: 'a@b.mx', clave: 'una-larga-2026', nombre: 'Estudio', codigo: 'x' })
for (const [c, r] of [['naranja', 1], ['blanco', 3]]) await panel.rollo({ color_id: c, gramos: 1000, ranura: r })
const d = L.resuelve(L.sanea({ linea: [[52, 0], [70, 50], [44, 110], [56, 150]], textura: 'lisa', colores: ['naranja', 'blanco'] }))
const p = await panel.pedidoAMano({ llave: randomUUID(), cliente: { nombre: 'Prueba', telefono: '3410001111' }, entrega: 'recoger', forma: 'efectivo', cobrado: 1, partidas: [{ tipo: 'medida', nombre: 'Dos colores', codigo: L.codifica(d), diseno: d, colores: d.colores, cantidad: 1, precio: 60000, ...L.partida(d) }] })
await panel.pasaA(p.id, 'en_cola')
const carpeta = mkdtempSync(path.join(tmpdir(), 'puente-'))
const dichos = []
const P = new Puente({ nube: N.url, clave: await panel.creaPuente(''), impresora: conf, carpeta, cada: 60, aguanta: 5 }, (t) => dichos.push(t))
bien((await P.vuelta()) === null, 'sin órdenes, el puente solo late')
{
  const piezas = cola(await panel.carga()).piezas
  const pantalla = piezas.find((z) => !z.colores.includes('base'))
  await panel.imprime(pantalla.id, null)
  const capas = []
  const ojo = setInterval(async () => capas.push((await N.db.query('select capa from public.piezas where id = $1', [pantalla.id])).rows[0].capa), 120)
  await P.vuelta()
  clearInterval(ojo)
  const o = I.S.ordenes.find((x) => x.que === 'imprime' && x.filename.startsWith('SK-'))
  bien(I.S.archivos.get(o.filename).length > 50000, `escribió y mandó ${o.filename}, ${Math.round(I.S.archivos.get(o.filename).length / 1024)} KB`)
  bien(JSON.stringify(o.config.slot_map) === '[{"t":0,"canvas_id":0,"tray_id":0},{"t":1,"canvas_id":0,"tray_id":2}]', 'le dijo en qué ranura está cada color')
  bien(new Set(capas).size > 2, `las capas fueron llegando: ${[...new Set(capas)].slice(0, 6).join(', ')}…`)
  let B = await panel.carga()
  bien(!cola(B).viva && B.pedidos[0].estado === 'imprimiendo', 'al terminar, la pieza queda lista y falta la base')
  // la base, y se va el internet dos veces: justo antes de arrancar y a media impresión
  const base = cola(B).piezas[0]
  await panel.imprime(base.id, null)
  I.vacia()
  const antes = [I.S.archivos.size, I.S.ordenes.filter((x) => x.que === 'imprime').length]
  let caidas = 0
  const cortes = setInterval(() => {
    if (sinRed || !(caidas === 0 ? I.S.archivos.size > antes[0] : caidas === 1 && I.S.ordenes.filter((x) => x.que === 'imprime').length > antes[1])) return
    caidas++
    sinRed = true
    setTimeout(() => (sinRed = false), 500)
  }, 4)
  await P.vuelta()
  clearInterval(cortes)
  sinRed = false
  B = await panel.carga()
  bien(caidas === 2 && B.pedidos[0].estado === 'acabados', 'se fue el internet antes de arrancar y otra vez a la mitad, y aun así el pedido pasó solo a acabados')

  console.log('Una que mandaron por mensaje')
  const suya = L.codifica(L.sanea({ linea: [[50, 0], [74, 60], [46, 120], [60, 160]], textura: 'rombos', colores: ['naranja'], base: 'patas' }))
  const suyas = L.partida(L.descifra(suya), B.ajustes.costos).piezas
  I.vacia()
  const r1 = B.rollos.find((r) => r.color_id === 'naranja')
  const y = await panel.imprimeYa({ cama_limpia: true, rollo: r1.id, codigo: suya, titulo: 'La de Rena', piezas: suyas })
  bien(y.puente === true, 'con el puente prendido, dos clics la mandan a la impresora')
  await P.vuelta()
  B = await panel.carga()
  const suelta = [...I.S.archivos.keys()].at(-1)
  bien(suelta.startsWith('SUELTA-Pantalla') && !cola(B).viva && B.sueltas.length === 1 && B.sueltas[0].nombre === 'Base', `salió ${suelta} y falta su base`)
  bien(B.rollos.find((r) => r.id === r1.id).quedan < r1.quedan, 'su filamento se descontó del rollo')
  // la base sale de lo que se escoja: aquí, del blanco que está en la ranura 3
  I.vacia()
  await panel.imprimeYa({ cama_limpia: true, rollo: B.rollos.find((r) => r.color_id === 'blanco').id, pieza: B.sueltas[0].id })
  await P.vuelta()
  B = await panel.carga()
  const ob = I.S.ordenes.filter((x) => x.que === 'imprime').at(-1)
  bien(B.sueltas.length === 0 && JSON.stringify(ob.config.slot_map) === '[{"t":0,"canvas_id":0,"tray_id":2}]', 'y la base sale con otro clic, del rollo que escogiste')
  I.vacia()

  console.log('Cuando algo sale mal')
  const otra = await panel.pedidoAMano({ llave: randomUUID(), cliente: { nombre: 'Prueba', telefono: '3410001111' }, entrega: 'recoger', forma: 'efectivo', cobrado: 1, partidas: [{ tipo: 'medida', nombre: 'Otra', codigo: L.codifica(L.sanea({ ...d, colores: ['naranja'] })), colores: ['naranja'], cantidad: 1, precio: 60000, ...L.partida(L.sanea({ ...d, colores: ['naranja'] })) }] })
  await panel.pasaA(otra.id, 'en_cola')
  const z = cola(await panel.carga()).piezas[0]
  Object.assign(I.S, { como: 2, sub: 2075, capas: 1e9 })
  await panel.imprime(z.id, null)
  await P.vuelta()
  B = await panel.carga()
  bien(B.ordenes[0]?.estado === 'error' && B.ordenes[0].dice.includes('no está libre'), `ocupada, no la toca: «${B.ordenes[0]?.dice}»`)
  await panel.falla(z.id, 0, 'No empezó')
  I.vacia()
  I.S.fallaEn = 30
  const z2 = cola(await panel.carga()).piezas[0]
  await panel.imprime(z2.id, null)
  await P.vuelta()
  B = await panel.carga()
  bien(B.ordenes[0].dice.includes('falla'), `la falla de la máquina llega al panel: «${B.ordenes[0].dice}»`)
  await panel.falla(z2.id, 20, 'Se despegó')
  I.vacia()
  const z3 = cola(await panel.carga()).piezas[0]
  bien(z3.intento === 3, 'y se vuelve a formar sola, intento 3')
  I.S.lenta = true
  await panel.imprime(z3.id, null)
  const vuelta = P.vuelta()
  while (I.S.sub !== 2075) await new Promise((r) => setTimeout(r, 30))
  await panel.ordena(z3.id, 'detener')
  await vuelta
  B = await panel.carga()
  bien(I.S.ordenes.some((x) => x.que === 'detiene') && I.S.sub === 2504 && cola(B).viva?.id === z3.id && B.ordenes[0].dice.includes('detuvo'), 'Detener desde el panel detiene la máquina, y no la cuenta como hecha')
  await panel.falla(z3.id, 5, 'La detuvimos')

  console.log('Se arrepienten mientras se prepara')
  const arranques = () => I.S.ordenes.filter((x) => x.que === 'imprime').length
  // `hace` pasa justo cuando ya se escribió y se está subiendo, que es lo más tarde que se puede
  const enLoUltimo = (hace) => {
    const sube = Elegoo.prototype.sube
    Elegoo.prototype.sube = async function (...a) {
      Elegoo.prototype.sube = sube
      await hace()
      return sube.apply(this, a)
    }
  }
  I.vacia()
  const z5 = cola(await panel.carga()).piezas[0]
  await panel.imprime(z5.id, null)
  let eran = arranques()
  enLoUltimo(() => panel.ordena(z5.id, 'detener'))
  await P.vuelta()
  B = await panel.carga()
  bien(arranques() === eran && B.ordenes[0].dice.includes('antes de empezar'), `con «Detener», la máquina ni arranca: «${B.ordenes[0].dice}»`)
  await panel.falla(z5.id, 0, 'Nos arrepentimos')
  const z6 = cola(await panel.carga()).piezas[0]
  await panel.imprime(z6.id, null)
  eran = arranques()
  enLoUltimo(() => panel.falla(z6.id, 0, 'No era esa'))
  await P.vuelta()
  bien(arranques() === eran && /se canceló antes de empezar/.test(dichos.at(-1)), `con «Falló», tampoco: «${dichos.at(-1)}»`)
  const z7 = cola(await panel.carga()).piezas[0]
  await panel.imprime(z7.id, null)
  eran = arranques()
  enLoUltimo(() => { sinRed = true; setTimeout(() => (sinRed = false), 1800) }) // más de lo que insiste
  await P.vuelta()
  sinRed = false
  bien(arranques() === eran, 'y si el internet no regresa, no arranca sin ese último sí')
  await panel.falla(z7.id, 0, 'Sin internet')

  const muchas = Array.from({ length: 60 }, (_, i) => L.resuelve(L.desdeLinea([[30, 0], [110, 6 + i], [30, 12 + i], [112, 60], [28, 66], [100, 130], [104, 134], [20, 138]]))).find((x) => !L.directo(x))
  P.c.laminador = '/no/hay'
  const sinEl = muchas ? await P.escribe({ codigo: L.codifica(muchas), nombre: 'Pieza A' }, 'x').then(() => '', (e) => e.message) : 'ElegooSlicer'
  delete P.c.laminador
  bien(/ElegooSlicer/.test(sinEl), 'si una va en varias piezas y no hay ElegooSlicer, dice que hace falta')

  console.log('Un color que dio de alta el estudio')
  await N.db.query(`insert into public.colores (id, numero, nombre, plastico, luz, orilla) values ('verde', (select max(numero) + 1 from public.colores), 'Verde', '#4c8f5a', '#7be08a', '#1f5a2c')`)
  L.agregaColores((await panel.carga()).colores)
  const codigoVerde = L.codifica(L.sanea({ ...d, colores: ['verde'] }))
  L.COLORES.length = 6 // el puente es otro programa: todavía no sabe que existe
  const v = await panel.pedidoAMano({ llave: randomUUID(), cliente: { nombre: 'Prueba', telefono: '3410001111' }, entrega: 'recoger', forma: 'efectivo', cobrado: 1, partidas: [{ tipo: 'medida', nombre: 'Verde', codigo: codigoVerde, colores: ['verde'], cantidad: 1, precio: 60000, ...L.partida(L.sanea({ ...d, colores: ['naranja'] })) }] })
  await panel.pasaA(v.id, 'en_cola')
  const zv = (await panel.carga()).pedidos.find((x) => x.id === v.id).partidas[0].piezas.find((x) => !x.colores.includes('base'))
  I.vacia()
  await panel.imprime(zv.id, null)
  eran = arranques()
  I.S.lenta = false
  await P.vuelta()
  I.S.lenta = true
  bien(arranques() === eran + 1 && L.COLORES.some((c) => c.id === 'verde'), 'también se imprime')

  console.log('Se va la luz')
  I.vacia()
  const z4 = cola(await panel.carga()).piezas[0]
  await panel.imprime(z4.id, null)
  const uno = P.vuelta().catch(() => {})
  while (I.S.sub !== 2075) await new Promise((r) => setTimeout(r, 30))
  P.sigue = null // el primer puente se muere a media pieza
  P.cuenta = () => new Promise(() => {})
  P.i.cierra()
  void uno
  I.S.lenta = false
  const P2 = new Puente(P.c, () => {})
  await P2.retoma()
  P2.i?.cierra()
  B = await panel.carga()
  bien(B.pedidos.find((x) => x.id === otra.id).partidas[0].piezas.at(-1).estado !== 'imprimiendo' && !cola(B).viva, 'al volver a abrirlo, retoma la pieza y la termina')
}
// quien no se registra o tarda, no se queda colgado
I.cierra()
P.i?.cierra()
await falla(() => new Elegoo(conf).conecta(), '', 'apagada, avisa y no se queda esperando')
rmSync(carpeta, { recursive: true, force: true })
console.log(mal ? `${mal} fallaron` : 'Todo pasó.')
process.exit(mal ? 1 : 0)
